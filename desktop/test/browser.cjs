"use strict";
const fs = require("node:fs"), path = require("node:path"), http = require("node:http"), assert = require("node:assert/strict");
// Not part of npm test: needs playwright-core (NODE_PATH) and a Chromium browser (BTR_TEST_BROWSER).
// The upstream desktop test, without what belongs to its floating settings panel.
const { chromium } = require("playwright-core");
const root = path.resolve(__dirname, "..");
const html = '<html><head><script src="/desktop.js"></script></head><body><div class="app_settings"><div class="settings_content"><div class="settings_content--item login-item">Account</div><div class="settings_content--item theme-item"><h4>常规设置</h4></div></div><nav class="settings_catalog"><button>常规设置</button></nav></div></body></html>';
const server = http.createServer((req, res) => { res.setHeader("Content-Type", req.url === "/desktop.js" ? "text/javascript; charset=utf-8" : "text/html; charset=utf-8"); res.end(req.url === "/desktop.js" ? fs.readFileSync(path.join(root, "dist/desktop.js")) : html); });
(async () => {
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const browser = await chromium.launch({ executablePath: process.env.BTR_TEST_BROWSER || "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge", headless: true });
  const origin = `http://127.0.0.1:${server.address().port}`;
  try {
    const context = await browser.newContext(), page = await context.newPage(); const errors = [];
    page.on("pageerror", error => { errors.push(error.message); console.error("PAGE ERROR", error.message); });
    let requestCount = 0, failure = false, deadHost = "";
    const hostHits = new Map();
    await context.route(/https:\/\/.*\.bilivideo\.com\//, async route => {
      requestCount++;
      const host = new URL(route.request().url()).hostname;
      hostHits.set(host, (hostHits.get(host) || 0) + 1);
      const match = /bytes=(\d+)-(\d+)/.exec(route.request().headers().range || "");
      if (!match) return route.fulfill({ status: 200, body: "native" });
      // A dead node answers without sending a single media byte.
      if (host === deadHost) return route.fulfill({ status: 503, headers: { "Access-Control-Allow-Origin": "*" }, body: "" });
      if (failure && !route.request().headers()["x-btr-native-fallback"]) return route.fulfill({ status: 503, body: "failed" });
      const start = Number(match[1]), end = Number(match[2]), bytes = Buffer.alloc(end - start + 1);
      for (let i = 0; i < bytes.length; i++) bytes[i] = (start + i) % 251;
      if (route.request().url().includes("slow")) await new Promise(resolve => setTimeout(resolve, 150));
      await route.fulfill({ status: 206, headers: { "Content-Range": `bytes ${start}-${end}/8388608`, "Content-Length": String(bytes.length), "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "Content-Range,Content-Length", "Content-Type": "video/mp4" }, body: bytes });
    });
    await page.goto(origin);
    await context.grantPermissions(["clipboard-read", "clipboard-write"], { origin });
    const second = await context.newPage(); await second.goto(origin);
    await page.bringToFront();
    // Settings view: mounts into .app_settings, dims controls when disabled, toggles all/none custom hosts, and requires two clicks to reset.
    await page.locator("#btr-desktop-settings").waitFor();
    await page.locator("#btr-desktop-nav").waitFor();
    await page.locator('#btr-desktop-settings [data-setting="enabled"]').uncheck();
    assert.equal(await page.locator("#btr-desktop-settings .btr-video-controls.btr-disabled").count(), 1);
    assert.equal(await page.locator("#btr-desktop-settings .btr-disabled-note").isVisible(), true);
    await page.locator('#btr-desktop-settings [data-setting="enabled"]').check();
    assert.equal(await page.locator("#btr-desktop-settings .btr-video-controls.btr-disabled").count(), 0);
    await page.locator('#btr-desktop-settings [data-mode="custom"]').click();
    assert.equal(await page.locator("#btr-desktop-host-toggle").textContent(), "一键全选");
    await page.locator("#btr-desktop-host-toggle").click();
    assert.equal(await page.locator("#btr-desktop-settings .btr-custom-count").textContent(), "已选 13 个服务器（最多 32 个）");
    assert.equal(await page.locator("#btr-desktop-host-toggle").textContent(), "一键清空");
    await page.locator("#btr-desktop-host-toggle").click();
    assert.equal(await page.locator("#btr-desktop-settings .btr-custom-count").textContent(), "已选 0 个服务器（最多 32 个）");
    assert.equal(await page.locator("#btr-desktop-host-toggle").textContent(), "一键全选");
    await page.locator("#btr-desktop-host").fill("cn-gdfs-ct-01-01.bilivideo.com");
    await page.locator("#btr-desktop-host-add").click();
    assert.equal(await page.locator("#btr-desktop-settings .btr-manual-host").count(), 1);
    assert.equal(await page.locator("#btr-desktop-reset").textContent(), "恢复默认");
    await page.locator("#btr-desktop-reset").click();
    assert.equal(await page.locator("#btr-desktop-reset").textContent(), "确认恢复默认");
    assert.equal(await page.evaluate(() => __BTR_DESKTOP__.getSettings().mode), "custom");
    await page.locator("#btr-desktop-reset").click();
    assert.equal(await page.locator("#btr-desktop-reset").textContent(), "恢复默认");
    assert.deepEqual(await page.evaluate(() => { const s = __BTR_DESKTOP__.getSettings(); return [s.mode, s.customHosts.length, s.enabled]; }), ["mainland", 0, true]);
    console.log("PASS settings view: disable state, custom CDN select-all/clear, manual host add, two-step reset");
    // The client's menu as BTR finds it: its own 视频比例 row (the rows BTR copies), then 其他设置.
    const clientMenu = '<div class="bpx-player-ctrl-setting-aspect"><div class="bpx-player-ctrl-setting-aspect-title" data-i18n="videoAspectRatio">视频比例</div><div class="bpx-player-ctrl-setting-aspect-content bui bui-radio bui-dark"><div class="bui-area"><div class="bui-radio-wrap bui-radio-button"><div class="bui-radio-group" style="margin: 0 -4px;"><label class="bui-radio-item" style="margin: 0 4px;"><input type="radio" class="bui-radio-input" value="0:0" name="bui-radio2" checked><span class="bui-radio-label">自动</span></label><label class="bui-radio-item" style="margin: 0 4px;"><input type="radio" class="bui-radio-input" value="4:3" name="bui-radio2"><span class="bui-radio-label">4:3</span></label></div></div></div></div></div><div class="bpx-player-ctrl-setting-others">其他设置</div>';
    await page.evaluate(html => {
      const menu = document.createElement("div"); menu.className = "bpx-player-ctrl-setting-menu-right";
      menu.innerHTML = html; document.body.append(menu);
    }, clientMenu);
    await page.locator("#btr-desktop-player-settings").waitFor();
    // macOS: one folded line in the menu, showing the current choices; they open under it.
    assert.equal(await page.locator("#btr-desktop-player-settings .bui-radio-group").first().isVisible(), false);
    assert.match(await page.locator("#btr-desktop-player-settings summary").textContent(), /^线程撕裂者.*CDN · 自动线程$/);
    await page.locator("#btr-desktop-player-settings summary").click();
    assert.equal(await page.locator("#btr-desktop-player-settings + .bpx-player-ctrl-setting-others").count(), 1);
    // The rows are the client's own: its markup and spacing, BTR's titles and choices, the client's row untouched.
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll("#btr-desktop-player-settings .bpx-player-ctrl-setting-aspect")].map(row => [row.querySelector(".bpx-player-ctrl-setting-aspect-title").textContent, row.querySelector("[data-i18n]"), row.querySelector(".bui-radio-group").getAttribute("style"), row.querySelector(".bui-radio-item").getAttribute("style")])),
      [["加速", null, "margin: 0 -4px;", "margin: 0 4px;"], ["CDN", null, "margin: 0 -4px;", "margin: 0 4px;"], ["并发线程", null, "margin: 0 -4px;", "margin: 0 4px;"], ["诊断", null, "margin: 0 -4px;", "margin: 0 4px;"]]);
    assert.deepEqual(await page.evaluate(() => [...document.querySelectorAll('[name="bui-radio2"]')].map(input => input.checked)), [true, false]);
    assert.equal(await page.locator('[name="btr-desktop-player-enabled"][value="on"]').isChecked(), true);
    await page.locator('[name="btr-desktop-player-enabled"][value="off"]').check();
    await second.waitForFunction(() => __BTR_DESKTOP__.getSettings().enabled === false);
    assert.equal(await page.locator("#btr-desktop-player-settings summary span").textContent(), "已关闭");
    await page.locator('[name="btr-desktop-player-enabled"][value="on"]').check();
    await second.waitForFunction(() => __BTR_DESKTOP__.getSettings().enabled === true);
    // The player menu shows 自动 first and checked; a number switches it off.
    assert.equal(await page.locator('[name="btr-desktop-player-concurrency"]').first().getAttribute("value"), "auto");
    assert.equal(await page.locator('[name="btr-desktop-player-concurrency"][value="auto"]').isChecked(), true);
    await page.locator('[name="btr-desktop-player-concurrency"][value="64"]').check();
    await second.waitForFunction(() => __BTR_DESKTOP__.getSettings().concurrency === 64 && __BTR_DESKTOP__.getSettings().autoConcurrency === false);

    await page.locator('[name="btr-desktop-player-concurrency"][value="auto"]').check();
    await second.waitForFunction(() => __BTR_DESKTOP__.getSettings().autoConcurrency === true && __BTR_DESKTOP__.getSettings().concurrency === 64);
    await page.locator('[name="btr-desktop-player-concurrency"][value="64"]').check();
    await second.waitForFunction(() => __BTR_DESKTOP__.getSettings().autoConcurrency === false);
    await page.locator('[name="btr-desktop-player-mode"][value="overseas"]').check();
    await second.waitForFunction(() => __BTR_DESKTOP__.getSettings().mode === "overseas");
    await page.evaluate(html => { const old=document.querySelector('.bpx-player-ctrl-setting-menu-right'); const next=old.cloneNode(false); next.innerHTML=html; old.replaceWith(next); }, clientMenu);
    await page.locator('[name="btr-desktop-player-concurrency"][value="64"]').waitFor();
    assert.equal(await page.locator('[name="btr-desktop-player-concurrency"][value="64"]').isChecked(), true);
    assert.equal(await page.locator('[name="btr-desktop-player-mode"][value="overseas"]').isChecked(), true);
    await page.evaluate(() => __BTR_DESKTOP__.setSettings({concurrency:16,mode:"mainland"}));
    console.log("PASS native player CDN/thread settings persist, synchronize and remount after switching");
    // 自动线程数 in the client: a new video or a seek opens with 16 threads, its own video
    // element stalls once playing has started, and the count goes up (the shared downloader
    // reads it for every range). Off, nothing changes the controller; a stall before the first
    // frame is startup, not a stall.
    const autoSignals = await page.evaluate(async () => {
      const auto = __BILI_IDM_DOWNLOADER_FACTORY__.autoConcurrency;
      auto.reset();
      __BTR_DESKTOP__.setSettings({ autoConcurrency: false, concurrency: 16 });
      const video = document.createElement("video"); document.body.append(video);
      let paused = false; Object.defineProperty(video, "paused", { get: () => paused });
      const listeners = {};
      window.biliPlayer = { getManifest: () => ({ bvid: "BVauto", cid: 7 }), mediaElement: () => video, on: (name, fn) => { listeners[name] = fn; } };
      // src/page-hook.js looks for the player every 150 ms.
      while (!listeners.Player_Dispose) await new Promise(r => setTimeout(r, 50));
      const threads = () => __BTR_DESKTOP__.getSettings().autoConcurrency ? __BTR_DESKTOP__.getStatus().stats.autoThreads : __BTR_DESKTOP__.getSettings().concurrency;
      const stall = () => video.dispatchEvent(new Event("waiting"));
      const until = async (condition, ms) => { const end = performance.now() + ms; while (performance.now() < end && !condition()) { stall(); await new Promise(r => setTimeout(r, 100)); } return condition(); };
      __BTR_DESKTOP__.setSettings({ autoConcurrency: false, concurrency: 16 });
      video.dispatchEvent(new Event("playing"));
      await until(() => false, 3000);
      const whenOff = { level: auto.threads(), transport: threads() };
      __BTR_DESKTOP__.setSettings({ autoConcurrency: true });
      video.dispatchEvent(new Event("seeking"));
      await until(() => false, 600);
      const beforeFirstFrame = auto.threads();
      video.dispatchEvent(new Event("playing"));
      const stepped = await until(() => auto.threads() > 16, 4000);
      const result = { whenOff, beforeFirstFrame, stepped, level: auto.threads(), transport: threads(), status: __BTR_DESKTOP__.getStatus().autoThreads?.threads };
      window.biliPlayer = undefined; listeners.Player_Dispose?.(); video.remove();
      __BTR_DESKTOP__.setSettings({ autoConcurrency: false, concurrency: 16 });
      return result;
    });
    assert.deepEqual(autoSignals.whenOff, { level: 8, transport: 16 }, "switched off, a stall must not change anything");
    assert.equal(autoSignals.beforeFirstFrame, 16, "a seek opens with 16 threads, and waiting before the first frame is startup, not a stall");
    assert.equal(autoSignals.stepped, true);
    assert.equal(autoSignals.transport, autoSignals.level, "the status shows the controller's count");
    assert.equal(autoSignals.status, autoSignals.level);
    console.log("PASS automatic threads: a seek opens with 16, the client's video element stalls, the count steps up to", autoSignals.level, "; off or before the first frame nothing changes");
    // The compatibility mode (src/page-hook.js and the shared native-range-transport.js): the
    // client's player, biliPlayer, with the playback core the browser version reads from
    // window.player, and the addresses the client gives it.
    const address = name => `https://upos-sz-mirrorali.bilivideo.com/upgcxcode/${name}.m4s`;
    // episode: the client's playview answer for an episode, the addresses under video_info;
    // "drm" marks it protected.
    const setPlayer = (tab, key, names, withCore = true, episode = "") => tab.evaluate(async ({ key, names, withCore, episode }) => {
      window.__closePlayer?.();
      const [bvid, cid] = key.split(":");
      const video = document.createElement("video"); document.body.append(video);
      window.__peerLog = [];
      const dash = { getVideoElement: () => video, on() {}, off() {}, getQualityFor: () => 0, setUseNC(v) { window.__peerLog.push(["nc", v]); }, setUseP2P(v) { window.__peerLog.push(["p2p", v]); } };
      const wrapper = { getCorePlayer: () => dash, fire() {}, getQualityChangedData: () => ({}), components: { ncDisableStrategy: { isUseNC: true, isUseP2P: false } } };
      const listeners = {}; let core = withCore;
      const player = window.biliPlayer = { getManifest: () => ({ bvid, cid: Number(cid) }), mediaElement: () => video, on: (name, fn) => { listeners[name] = fn; }, __core: () => (core ? wrapper : null), getQuality: () => ({ nowQ: 80, newQ: 80, realQ: 80 }) };
      const url = name => `https://upos-sz-mirrorali.bilivideo.com/upgcxcode/${name}.m4s`;
      window.__setCore = on => { core = on; };
      window.__closePlayer = () => { if (window.biliPlayer === player) window.biliPlayer = undefined; listeners.Player_Dispose?.(); video.remove(); window.__closePlayer = null; };
      // src/page-hook.js finds the player within 150 ms; then the client gives it the addresses.
      while (!listeners.Player_PlayUrl_Done) await new Promise(r => setTimeout(r, 30));
      const files = {
        video: names.filter(name => !name.startsWith("a-")).map(name => ({ id: 80, baseUrl: url(name), backupUrl: [url(name).replace("mirrorali", "mirrorcos")] })),
        audio: names.filter(name => name.startsWith("a-")).map(name => ({ id: 30280, baseUrl: url(name) })) };
      const raw = episode ? { code: 0, result: { arc: { cid: Number(cid) }, play_video_type: "ogv", video_info: { dash: files, is_drm: episode === "drm", is_preview: false } } } : { data: { dash: files } };
      listeners.Player_PlayUrl_Done({ detail: { raw } });
    }, { key, names, withCore, episode });
    const accelerated = tab => tab.evaluate(() => __BTR_DESKTOP__.getStatus().stats.acceleratedRequests);
    await setPlayer(page, "BVcompat:1", ["a", "b", "slow", "reused", "a-sound"]);
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().takeover === "compat");
    const fetchResult = await page.evaluate(async () => {
      const response = await fetch("https://upos-sz-mirrorali.bilivideo.com/upgcxcode/a.m4s", { headers: { Range: "bytes=0-1048575" } });
      const bytes = new Uint8Array(await response.arrayBuffer());
      return { ok: bytes.every((n, i) => n === i % 251), length: bytes.length, status: response.status, range: response.headers.get("content-range"), url: response.url, stats: __BTR_DESKTOP__.getStatus().stats };
    });
    assert.deepEqual([fetchResult.ok, fetchResult.length, fetchResult.status, fetchResult.range, fetchResult.url], [true, 1048576, 206, "bytes 0-1048575/8388608", address("a")]);
    assert.equal(fetchResult.stats.acceleratedRequests, 1); assert.ok(fetchResult.stats.parallelSubrequests > 1);
    console.log("PASS compatibility mode takes the client's player; the shared downloader splits and recombines 1 MiB byte-exactly in", fetchResult.stats.parallelSubrequests, "pieces");
    const xhr = await page.evaluate(() => new Promise((resolve, reject) => {
      const x = new XMLHttpRequest(); const states = [], events = [];
      x.open("GET", "https://upos-sz-mirrorali.bilivideo.com/upgcxcode/b.m4s"); x.responseType = "arraybuffer"; x.setRequestHeader("Range", "bytes=1000-525287");
      x.onreadystatechange = () => { states.push(x.readyState); if (x.readyState === 2) events.push(x.getResponseHeader("content-range")); };
      x.onerror = reject; x.onload = () => resolve({ bytes: new Uint8Array(x.response).every((v,i) => v === (i + 1000) % 251), status: x.status, states, events, url: x.responseURL }); x.send();
    }));
    assert.equal(xhr.bytes, true); assert.equal(xhr.status, 206); assert.equal(xhr.url, address("b"));
    assert.deepEqual(xhr.states.filter((state, i, all) => state !== all[i - 1]), [2, 3, 4]); assert.equal(xhr.events[0], "bytes 1000-525287/8388608");
    const reuse = await page.evaluate(() => new Promise((resolve,reject) => {
      const x = new XMLHttpRequest(); let loads = 0;
      x.open("GET", "https://upos-sz-mirrorali.bilivideo.com/upgcxcode/slow.m4s"); x.responseType="arraybuffer"; x.setRequestHeader("Range", "bytes=0-1048575"); x.send();
      x.open("GET", "https://upos-sz-mirrorali.bilivideo.com/upgcxcode/reused.m4s"); x.responseType="arraybuffer"; x.setRequestHeader("Range", "bytes=0-1023");
      x.onerror=reject; x.onload=()=>{loads++;setTimeout(()=>resolve({loads,length:x.response.byteLength}),250)}; x.send();
    })); assert.deepEqual(reuse,{loads:1,length:1024});
    // An address the client was not given for this video is left to the client.
    const other = await page.evaluate(async () => {
      const before = __BTR_DESKTOP__.getStatus().stats.acceleratedRequests;
      const response = await fetch("https://upos-sz-mirrorali.bilivideo.com/upgcxcode/not-this-video.m4s", { headers: { Range: "bytes=0-1023" } });
      await response.arrayBuffer();
      return { status: response.status, accelerated: __BTR_DESKTOP__.getStatus().stats.acceleratedRequests - before };
    });
    assert.deepEqual(other, { status: 206, accelerated: 0 });
    console.log("PASS XHR events, headers, status and data; a reused XHR never delivers the old request; another video's address goes to the client untouched");
    // The panel's 运行状态 and 复制诊断信息 read src/page-hook.js, as in the browser version.
    const published = await page.evaluate(() => new Promise(resolve => {
      addEventListener("message", function listen(event) {
        if (event.data?.channel !== "__BILI_RANGE_ACCELERATOR_V1__" || event.data.type !== "stats") return;
        removeEventListener("message", listen); resolve(event.data.payload);
      });
      postMessage({ channel: "__BILI_RANGE_ACCELERATOR_V1__", type: "get-stats" }, "*");
    }));
    assert.equal(published.architecture, "native-player-range-transport"); assert.equal(published.acceleratedRequests, 3); assert.equal(typeof published.activeThreads, "number"); assert.equal(typeof published.totalSpeedBps, "number");
    // macOS: the button is in the player's menu, under the 线程撕裂者 line.
    await page.evaluate(() => navigator.clipboard.writeText(""));
    await page.locator('#btr-desktop-player-settings label:has([name="btr-desktop-player-diagnostics"][value="copy"])').click();
    let copied = "";
    for (let i = 0; i < 50 && !copied; i++) { copied = await page.evaluate(() => navigator.clipboard.readText()); if (!copied) await page.waitForTimeout(100); }
    assert.equal(await page.locator('#btr-desktop-player-settings label:has([name="btr-desktop-player-diagnostics"][value="copy"])').textContent(), "已复制");
    assert.equal(await page.locator('[name="btr-desktop-player-diagnostics"][value="copy"]').isChecked(), false);
    const version = JSON.parse(fs.readFileSync(path.join(root, "desktop.json"))).version;
    assert.ok(copied.startsWith(`BTR diagnostics (format 1) | BTR ${version} stable | `), copied.slice(0, 200));
    for (const part of ["== Summary ==", "== Environment ==", "== Settings ==", "== Downloads ==", "== Events ==", "== End =="]) assert.ok(copied.includes(part), `the copy lacks ${part}`);
    assert.match(copied, new RegExp(`^btr +${version.replace(/\./g, "\\.")} stable \\(desktop\\)`, "m"));
    assert.match(copied, /^engine +compat \(setting compat\)/m);
    assert.match(copied, /^manager +none/m);
    assert.match(copied, /^ *\d+\.\d{3} +INFO +page +.*took over: BVcompat:1 \(compat\)/m);
    assert.match(copied, /^video +\d+ started, \d+ ok\b/m);
    const notAscii = copied.split("\n").find(line => /[^\x00-\x7f]/.test(line));
    assert.equal(notAscii, undefined, `the copy is not plain English text: ${notAscii}`);
    console.log("PASS 运行状态 and 复制诊断信息: the browser version's report, in English, engine compat, host desktop");
    // BTR 统计信息 is the browser version's panel (shared/stats-panel.js). The client's player
    // has the web player's container and menu of a right click: the entry is added to that
    // menu and a press on it opens the panel over the player.
    const statistics = await page.evaluate(async () => {
      const wait = ms => new Promise(resolve => setTimeout(resolve, ms));
      const box = document.createElement("div");
      box.className = "bpx-player-container";
      box.style.cssText = "position:relative;width:960px;height:540px";
      box.innerHTML = '<div class="bpx-player-video-area" style="position:absolute;inset:0"></div><ul class="bpx-player-contextmenu" style="position:absolute;top:100px;left:100px"><li>视频统计信息</li></ul>';
      document.body.append(box);
      const available = __BILI_STATS_PANEL__.available();
      box.querySelector(".bpx-player-video-area").dispatchEvent(new MouseEvent("contextmenu", { bubbles: true }));
      await wait(200);
      const entry = box.querySelector("[data-btr-stats]");
      const entries = [...box.querySelectorAll(".bpx-player-contextmenu li")].map(item => item.textContent);
      entry?.dispatchEvent(new MouseEvent("mousedown", { bubbles: true, button: 0 }));
      await wait(1300);
      const host = document.getElementById("__bilibili_thread_ripper_stats__");
      const rows = host ? Object.fromEntries([...host.shadowRoot.querySelectorAll(".row")].filter(row => !row.hidden && row.querySelector(".name").textContent)
        .map(row => [row.querySelector(".name").textContent.replace(":", ""), row.querySelector(".text").textContent])) : null;
      const parent = host?.parentElement.className;
      host?.shadowRoot.querySelector(".close").click();
      const closed = !document.getElementById("__bilibili_thread_ripper_stats__");
      box.remove();
      return { available, entries, rows, parent, closed, gone: __BILI_STATS_PANEL__.available() };
    });
    assert.deepEqual(statistics.entries, ["视频统计信息", "BTR 统计信息"]);
    assert.equal(statistics.parent, "bpx-player-video-area");
    assert.equal(statistics.rows["接管方式"], "兼容模式", JSON.stringify(statistics.rows));
    assert.match(statistics.rows["下载速度"], /^\d+(\.\d)? [KM]B\/s$/);
    assert.match(statistics.rows["加速"], /^\d+ 次$/);
    assert.match(statistics.rows["线程"], /^\d+( \/ \d+)?$/);
    assert.deepEqual([statistics.available, statistics.closed, statistics.gone], [true, true, false]);
    console.log("PASS BTR 统计信息: the entry in the menu of a right click opens the shared panel over the client's player, in the compatibility mode");
    // The 诊断 row's 统计信息 button in the player menu opens and closes the same panel.
    await page.evaluate(() => {
      const box = document.createElement("div");
      box.id = "btr-stats-test-box";
      box.className = "bpx-player-container";
      box.innerHTML = '<div class="bpx-player-video-area"></div>';
      document.body.append(box);
    });
    await page.locator('#btr-desktop-player-settings label:has([name="btr-desktop-player-diagnostics"][value="stats"])').click();
    assert.equal(await page.locator("#__bilibili_thread_ripper_stats__").count(), 1);
    assert.equal(await page.locator('[name="btr-desktop-player-diagnostics"][value="stats"]').isChecked(), false);
    await page.locator('#btr-desktop-player-settings label:has([name="btr-desktop-player-diagnostics"][value="stats"])').click();
    assert.equal(await page.locator("#__bilibili_thread_ripper_stats__").count(), 0);
    await page.evaluate(() => document.getElementById("btr-stats-test-box")?.remove());
    // Backward seek / repeat range hits the per-video byte cache with 0 network requests, and NC/P2P were disabled.
    const peerLog = await page.evaluate(() => window.__peerLog);
    assert.ok(peerLog.some(([kind, val]) => kind === "nc" && val === false));
    assert.ok(peerLog.some(([kind, val]) => kind === "p2p" && val === false));
    const requestsBeforeCacheHit = requestCount;
    const cachedRepeat = await page.evaluate(async () => {
      const response = await fetch("https://upos-sz-mirrorcos.bilivideo.com/upgcxcode/a.m4s", { headers: { Range: "bytes=0-1048575" } });
      const bytes = new Uint8Array(await response.arrayBuffer());
      const player = JSON.parse(__biliThreadRipperDebug.report()).player;
      return { ok: bytes.every((n, i) => n === i % 251), length: bytes.length, memoryRanges: player.memoryRanges, peerLoading: player.peerLoading };
    });
    assert.deepEqual(cachedRepeat, { ok: true, length: 1048576, memoryRanges: 1, peerLoading: "off, Bilibili had NC true P2P false" });
    assert.equal(requestCount, requestsBeforeCacheHit, "cached backward-seek repeat sends 0 network requests");
    console.log("PASS range cache answers backward-seek repeat in-memory with 0 network requests, and NC/P2P are disabled");
    // Another video cancels what the old one was still downloading, without a stale delivery.
    const abort = await page.evaluate(async () => {
      const promise = fetch("https://upos-sz-mirrorali.bilivideo.com/upgcxcode/slow.m4s", { headers: { Range: "bytes=0-1048575" } }).then(() => "stale", e => e.name);
      await new Promise(r => setTimeout(r, 20));
      window.__closePlayer();
      return promise;
    }); assert.equal(abort, "AbortError");
    assert.equal(await page.evaluate(() => __BTR_DESKTOP__.getStatus().takeover), "native");
    // The stopped player's timeline stays in the diagnostic copy, in the browser version's shape.
    const previous = await page.evaluate(() => JSON.parse(__biliThreadRipperDebug.report()).previousPlayer);
    assert.equal(previous.route, "BVcompat:1"); assert.ok(previous.timeline.some(event => event.what === "native transport attached"));
    console.log("PASS closing or switching the video cancels old requests without stale delivery");
    // Two empty replies ban a node for this video; the next video starts clean.
    // Good nodes answer a little later, so the dead reply is not cancelled by a faster copy.
    deadHost = "upos-sz-mirrorhw.bilivideo.com";
    await setPlayer(page, "BVban:1", [...Array.from({ length: 10 }, (_, i) => `slow-ban-${i}`), ...Array.from({ length: 3 }, (_, i) => `slow-after-ban-${i}`)]);
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().takeover === "compat");
    const banned = await page.evaluate(async () => {
      for (let i = 0; i < 10 && !__BTR_DESKTOP__.getStatus().bannedHosts.length; i++) {
        const response = await fetch(`https://upos-sz-mirrorali.bilivideo.com/upgcxcode/slow-ban-${i}.m4s`, { headers: { Range: "bytes=0-1048575" } });
        if ((await response.arrayBuffer()).byteLength !== 1048576) throw Error("wrong length");
      }
      return __BTR_DESKTOP__.getStatus().bannedHosts;
    });
    assert.deepEqual(banned, [deadHost]);
    await page.waitForTimeout(300);
    const deadBefore = hostHits.get(deadHost), acceleratedBefore = await accelerated(page);
    const afterBan = await page.evaluate(async () => {
      let bytes = 0;
      for (let i = 0; i < 3; i++) bytes += (await (await fetch(`https://upos-sz-mirrorali.bilivideo.com/upgcxcode/slow-after-ban-${i}.m4s`, { headers: { Range: "bytes=0-1048575" } })).arrayBuffer()).byteLength;
      return bytes;
    });
    assert.equal(afterBan, 3 * 1048576); assert.equal(await accelerated(page) - acceleratedBefore, 3);
    assert.equal(hostHits.get(deadHost), deadBefore, "a banned node must not be asked again in the same video");
    await setPlayer(page, "BVban:2", ["slow-ban-next"]);
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().route === "BVban:2");
    assert.deepEqual(await page.evaluate(() => __BTR_DESKTOP__.getStatus().bannedHosts), []);
    deadHost = "";
    console.log("PASS a node with two 0 KiB replies is banned for the current video, skipped afterwards and restored on the next video");
    // Custom mode asks only the picked servers, not even the one the client named. Going back
    // to another mode applies to the next request of the same video.
    const picked = ["upos-sz-mirrorcos.bilivideo.com", "cn-gdfs-ct-01-01.bilivideo.com"];
    await setPlayer(page, "BVcustom:1", ["custom", "custom-empty"]);
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().takeover === "compat");
    await page.waitForTimeout(300);
    const hitsSince = before => [...hostHits].filter(([host, count]) => count > (before.get(host) || 0)).map(([host]) => host).sort();
    let before = new Map(hostHits), acceleratedCustom = await accelerated(page);
    const custom = await page.evaluate(async hosts => {
      __BTR_DESKTOP__.setSettings({ mode: "custom", customHosts: hosts });
      let bytes = 0;
      for (const range of ["0-1048575", "1048576-2097151", "2097152-3145727"]) bytes += (await (await fetch("https://upos-sz-mirrorali.bilivideo.com/upgcxcode/custom.m4s", { headers: { Range: `bytes=${range}` } })).arrayBuffer()).byteLength;
      return bytes;
    }, picked);
    assert.equal(custom, 3 * 1048576); assert.equal(await accelerated(page) - acceleratedCustom, 3);
    await page.waitForTimeout(300);
    assert.deepEqual(hitsSince(before), [...picked].sort());
    before = new Map(hostHits);
    const back = await page.evaluate(async () => {
      __BTR_DESKTOP__.setSettings({ mode: "mainland" });
      return (await (await fetch("https://upos-sz-mirrorali.bilivideo.com/upgcxcode/custom.m4s", { headers: { Range: "bytes=3145728-4194303" } })).arrayBuffer()).byteLength;
    });
    assert.equal(back, 1048576);
    await page.waitForTimeout(300);
    assert.ok(hitsSince(before).some(host => !picked.includes(host)), "mainland mode must use its own nodes again");
    assert.ok(!hitsSince(before).includes(picked[1]), "a typed server must not be asked outside the custom mode");
    // Custom mode without any server works like the mainland mode.
    before = new Map(hostHits); acceleratedCustom = await accelerated(page);
    const empty = await page.evaluate(async () => {
      __BTR_DESKTOP__.setSettings({ mode: "custom", customHosts: [] });
      const length = (await (await fetch("https://upos-sz-mirrorali.bilivideo.com/upgcxcode/custom-empty.m4s", { headers: { Range: "bytes=0-1048575" } })).arrayBuffer()).byteLength;
      __BTR_DESKTOP__.setSettings({ mode: "mainland" });
      return length;
    });
    assert.equal(empty, 1048576); assert.equal(await accelerated(page) - acceleratedCustom, 1);
    await page.waitForTimeout(300);
    assert.ok(hitsSince(before).length > 1);
    console.log("PASS custom CDN asks only the picked servers; a mode change applies to the next request; no server picked works like mainland");
    // A range that fails goes back to the client's player, which asks for it again by itself,
    // as Bilibili's player does in the browser.
    failure = true;
    const refused = await page.evaluate(async () => {
      const result = await fetch("https://upos-sz-mirrorali.bilivideo.com/upgcxcode/custom.m4s", { headers: { Range: "bytes=4194304-4198399" } }).then(() => "delivered", error => error.name || "error");
      return { result, status: __BTR_DESKTOP__.getStatus() };
    });
    failure = false;
    assert.notEqual(refused.result, "delivered"); assert.equal(refused.status.takeover, "compat"); assert.ok(refused.status.stats.lastError);
    console.log("PASS a failed range is refused to the client's player, which retries it; the takeover stays");
    // Without the playback core nothing is taken over and the client downloads by itself; the
    // core showing up later is enough. Switched off, BTR leaves the client alone.
    const untouched = async (name, range = "bytes=0-1023") => {
      const count = await accelerated(page);
      const status = await page.evaluate(async ({ url, range }) => { const response = await fetch(url, { headers: { Range: range } }); await response.arrayBuffer(); return response.status; }, { url: address(name), range });
      return { status, accelerated: await accelerated(page) - count };
    };
    await setPlayer(page, "BVnocore:1", ["nocore"], false);
    await page.waitForTimeout(400);
    assert.deepEqual(await page.evaluate(() => { const s = __BTR_DESKTOP__.getStatus(); return [s.route, s.takeover, s.stats.playerState]; }), ["BVnocore:1", "native", "waiting"]);
    assert.deepEqual(await untouched("nocore"), { status: 206, accelerated: 0 });
    await page.evaluate(() => window.__setCore(true));
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().takeover === "compat");
    assert.deepEqual(await untouched("nocore", "bytes=1024-2047"), { status: 206, accelerated: 1 });
    await page.evaluate(() => __BTR_DESKTOP__.setSettings({ enabled: false }));
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().takeover === "native" && __BTR_DESKTOP__.getStatus().stats.playerState === "disabled");
    assert.deepEqual(await untouched("nocore", "bytes=2048-3071"), { status: 206, accelerated: 0 });
    await page.evaluate(() => __BTR_DESKTOP__.setSettings({ enabled: true }));
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().takeover === "compat");
    await page.evaluate(() => window.__closePlayer());
    console.log("PASS without the playback core, or switched off, the client downloads by itself; the core showing up later is taken over");
    // An episode (番剧、电影): the client gives the playview answer, the addresses under
    // video_info. A protected one stays with the client, as in the browser version.
    await setPlayer(page, "ep-1:11", ["episode", "a-episode"], true, "ok");
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().takeover === "compat");
    assert.deepEqual(await untouched("episode"), { status: 206, accelerated: 1 });
    await setPlayer(page, "ep-2:12", ["drm"], true, "drm");
    await page.waitForFunction(() => __BTR_DESKTOP__.getStatus().route === "ep-2:12");
    await page.waitForTimeout(400);
    assert.equal(await page.evaluate(() => __BTR_DESKTOP__.getStatus().takeover), "native");
    assert.deepEqual(await untouched("drm"), { status: 206, accelerated: 0 });
    assert.ok((await page.evaluate(() => JSON.parse(__biliThreadRipperDebug.report()).page)).some(event => event.what === "episode not taken over" && event.detail === "DRM protected"));
    await page.evaluate(() => window.__closePlayer());
    console.log("PASS an episode's addresses under video_info are taken over; a DRM episode stays with the client");
    assert.deepEqual(errors, []);
    console.log("PASS no browser script errors; CDN requests", requestCount);
    // Settings saved by 0.9.1.1 move once to the new defaults; other choices are kept. What
    // later versions no longer have (the Debug switches, the test build's transportMode) is
    // dropped: the client only has the compatibility mode.
    const legacy = await browser.newContext();
    await legacy.addInitScript(() => {
      if (sessionStorage.getItem("btr-seeded")) return;
      sessionStorage.setItem("btr-seeded", "1");
      localStorage.setItem("BTR_Desktop.settings.v1", JSON.stringify({ enabled: true, concurrency: 32, mode: "overseas", debugNotices: true, errorNotices: true, debugCategories: { download: false }, transportMode: "legacy", autoCheckUpdates: false }));
    });
    const old = await legacy.newPage(); old.on("pageerror", error => errors.push(error.message));
    await old.goto(origin);
    const migrated = await old.evaluate(() => ({ settings: __BTR_DESKTOP__.getSettings(), stored: JSON.parse(localStorage.getItem("BTR_Desktop.settings.v1")) }));
    assert.deepEqual([migrated.settings.mode, migrated.settings.concurrency, migrated.settings.takeover, migrated.settings.autoCheckUpdates, migrated.stored.revision, migrated.stored.concurrency],
      ["mainland", 8, "compat", false, 2, 8]);
    for (const key of ["debugNotices", "errorNotices", "debugCategories", "transportMode"]) assert.equal(key in migrated.settings || key in migrated.stored, false, key);
    await old.evaluate(() => __BTR_DESKTOP__.setSettings({ concurrency: 16, takeover: "full", transportMode: "semi" }));
    await old.reload();
    assert.deepEqual(await old.evaluate(() => { const next = __BTR_DESKTOP__.getSettings(); return [next.concurrency, next.mode, next.takeover, "transportMode" in next]; }), [16, "mainland", "compat", false]);
    await legacy.close();
    assert.deepEqual(errors, []);
    console.log("PASS old settings move once to mainland CDN and 8 threads; later choices are kept; retired settings are dropped and the takeover stays compat");
    // 0.9.3.0: a piece that stops midway is finished by another node from where it stopped.
    // One node sends 70 % of every larger request and then hangs. The client's XHR must still
    // get exact bytes, and its progress must never go backwards or past the end while pieces
    // are resumed, copied and cancelled underneath.
    const stalling = await browser.newContext();
    await stalling.route(/https:\/\/.*\.bilivideo\.com\//, async route => {
      const match = /bytes=(\d+)-(\d+)/.exec(route.request().headers().range || "");
      if (!match) return route.fulfill({ status: 200, body: "native" });
      const start = Number(match[1]), end = Number(match[2]), bytes = Buffer.alloc(end - start + 1);
      for (let i = 0; i < bytes.length; i++) bytes[i] = (start + i) % 251;
      await route.fulfill({ status: 206, headers: { "Content-Range": `bytes ${start}-${end}/8388608`, "Content-Length": String(bytes.length), "Access-Control-Allow-Origin": "*", "Access-Control-Expose-Headers": "Content-Range,Content-Length", "Content-Type": "video/mp4" }, body: bytes });
    });
    await stalling.addInitScript(() => {
      const realFetch = window.fetch.bind(window);
      window.__stallLog = [];
      window.fetch = (input, init = {}) => {
        const url = String(typeof input === "string" || input instanceof URL ? input : input.url);
        const match = /bytes=(\d+)-(\d+)/.exec(new Headers(init.headers || {}).get("range") || "");
        if (!match) return realFetch(input, init);
        const start = Number(match[1]), end = Number(match[2]), length = end - start + 1;
        // A request for the rest of a piece the stalling node left unfinished.
        if (window.__stallLog.some(item => item.end === end && start > item.start)) window.__tails = (window.__tails || 0) + 1;
        if (new URL(url).hostname !== "upos-sz-mirrorhw.bilivideo.com" || length < 65536) return realFetch(input, init);
        window.__stallLog.push({ start, end });
        const stop = Math.floor(length * 0.7);
        let sent = 0;
        const body = new ReadableStream({
          pull(controller) {
            if (sent >= stop) return new Promise((_resolve, reject) => init.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")), { once: true }));
            const size = Math.min(16384, stop - sent), chunk = new Uint8Array(size);
            for (let i = 0; i < size; i++) chunk[i] = (start + sent + i) % 251;
            sent += size;
            controller.enqueue(chunk);
          }
        });
        return Promise.resolve(new Response(body, { status: 206, headers: { "Content-Range": `bytes ${start}-${end}/8388608`, "Content-Type": "video/mp4" } }));
      };
    });
    const stalled = await stalling.newPage(); stalled.on("pageerror", error => errors.push(error.message));
    await stalled.goto(origin);
    await stalled.evaluate(() => __BTR_DESKTOP__.setSettings({ autoConcurrency: false, concurrency: 32 }));
    // Three ranges in a row of one file, as the client asks for a video: the first is a start
    // (the head is raced on every node), the next two are ordinary downloads. Each carries
    // another signature, as after Bilibili renews the addresses, so the node list starts
    // without a speed record and the stalling node gets ordinary pieces too.
    await setPlayer(stalled, "BVstall:1", ["stall"]);
    await stalled.waitForFunction(() => __BTR_DESKTOP__.getStatus().takeover === "compat");
    const resumed = await stalled.evaluate(() => new Promise((resolve, reject) => {
      const started = performance.now();
      const run = (index, results) => {
        const x = new XMLHttpRequest(), loaded = [];
        x.open("GET", `https://upos-sz-mirrorali.bilivideo.com/upgcxcode/stall.m4s?upsig=${index}`); x.responseType = "arraybuffer";
        const first = index * 2097152; x.setRequestHeader("Range", `bytes=${first}-${first + 2097151}`);
        x.onprogress = event => loaded.push(event.loaded);
        x.onerror = reject;
        x.onload = () => {
          results.push({ exact: new Uint8Array(x.response).every((v, i) => v === (first + i) % 251), length: x.response.byteLength, status: x.status, loaded });
          if (index < 2) run(index + 1, results);
          else resolve({ results, ms: performance.now() - started, stallRequests: window.__stallLog.length, tails: window.__tails || 0, stats: __BTR_DESKTOP__.getStatus().stats });
        };
        x.send();
      };
      run(0, []);
    }));
    for (const item of resumed.results) {
      assert.equal(item.exact, true); assert.equal(item.length, 2097152); assert.equal(item.status, 206);
      assert.ok(item.loaded.length > 1, "progress was reported while the pieces arrived");
      assert.ok(item.loaded.every((value, i) => value <= 2097152 && (i === 0 || value >= item.loaded[i - 1])), `progress only moves forward: ${item.loaded.slice(-6).join(",")}`);
    }
    assert.ok(resumed.stallRequests > 0, "the stalling node was used");
    assert.ok(resumed.tails > 0, "an unfinished piece was completed from where it stopped, not downloaded again");
    assert.equal(resumed.stats.acceleratedRequests, 3, "every range was delivered by BTR, none given back to the client");
    assert.ok(resumed.ms < 15000, `three 2 MiB ranges with a stalling node took ${Math.round(resumed.ms)} ms`);
    await stalling.close();
    assert.deepEqual(errors, []);
    console.log("PASS a node that stalls midway: exact bytes, all delivered by BTR, XHR progress never goes backwards;", resumed.stallRequests, "stalled requests,", resumed.tails, "resumed,", Math.round(resumed.ms), "ms");
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
