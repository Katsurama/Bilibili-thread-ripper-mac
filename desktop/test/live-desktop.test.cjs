"use strict";
// The desktop side of live acceleration: dist/live.js in a live frame (the switch, its saved
// state and the settings it hands live-hook.js), and the main-process injection in bootstrap.cjs.
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const LIVE = fs.readFileSync(path.join(__dirname, "../dist/live.js"), "utf8");
const BOOTSTRAP = fs.readFileSync(path.join(__dirname, "../../payload/bootstrap.cjs"), "utf8");

// A small stand-in for the live player page: the quality menu, localStorage and postMessage.
function livePage({ saved, href = "https://live.bilibili.com/blanc/1?liteVersion=true" } = {}) {
  const listeners = { message: [], storage: [] }, store = new Map(saved === undefined ? [] : [["BTR_Desktop.live.v1", saved]]);
  const posted = [], copied = [], watch = { observing: 0, timers: 0 };
  const nodes = [];
  class Node {
    constructor(tag) { this.tagName = tag; this.children = []; this.parent = null; this.attrs = {}; this.classList = { set: new Set(), toggle: (c, on) => on ? this.classList.set.add(c) : this.classList.set.delete(c), contains: c => this.classList.set.has(c) }; this.style = {}; this.hidden = false; this.textContent = ""; this.listeners = {}; nodes.push(this); }
    set className(value) { this.classList.set = new Set(String(value).split(/\s+/).filter(Boolean)); }
    get className() { return [...this.classList.set].join(" "); }
    set innerHTML(_value) {}
    get firstChild() { return this.children[0] || null; }
    get nextSibling() { if (!this.parent) return null; const i = this.parent.children.indexOf(this); return i >= 0 ? this.parent.children[i + 1] || null : null; }
    get isConnected() { for (let n = this; n; n = n.parent) if (n === doc.documentElement) return true; return false; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    click() { for (const fn of this.listeners.click || []) fn({ stopPropagation() {} }); }
    append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } }
    prepend(...kids) { for (const k of kids.reverse()) { k.remove(); k.parent = this; this.children.unshift(k); } }
    remove() { if (this.parent) { this.parent.children = this.parent.children.filter(k => k !== this); this.parent = null; } }
  }
  const doc = { documentElement: new Node("html"), head: new Node("head"), createElement: tag => new Node(tag), querySelector: sel => sel === ".quality-wrap .panel" ? panel : sel === ".quality-wrap .selected-qn" ? label : null };
  doc.documentElement.append(doc.head);
  const panel = new Node("div"), label = new Node("div");
  doc.documentElement.append(panel, label);
  const window = {
    location: new URL(href), document: doc, URL, console, Promise, setTimeout, clearTimeout, setInterval: () => (watch.timers += 1, 7), clearInterval: id => { if (id === 7) watch.timers -= 1; },
    MutationObserver: class { observe() { watch.observing += 1; } disconnect() { watch.observing -= 1; } },
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)) },
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    postMessage(data) { posted.push(data); for (const fn of listeners.message || []) fn({ source: window, data }); },
    fetch: async () => ({ ok: true }), AbortController, DOMException, Headers, Response, Request, performance: { now: () => 0, timeOrigin: 0 },
    navigator: { userAgent: "test", language: "zh-CN", clipboard: { writeText: async text => { copied.push(text); } } }, innerWidth: 800, innerHeight: 600
  };
  window.globalThis = window; window.window = window;
  vm.runInContext(LIVE, vm.createContext(window), { filename: "live.js" });
  const settings = () => posted.filter(m => m?.type === "settings").map(m => m.payload.liveEnabled);
  const row = nodes.find(n => n.classList.contains("btr-live-row"));
  const tag = nodes.find(n => n.classList.contains("btr-live-tag"));
  return { window, store, settings, row, tag, panel, label, copied, watch, copy: nodes.find(n => n.classList.contains("btr-live-copy")), fireStorage: () => (listeners.storage || []).forEach(fn => fn({ key: "BTR_Desktop.live.v1" })), firePagehide: () => (listeners.pagehide || []).forEach(fn => fn()) };
}

test("switched on in the settings, live acceleration starts on; the switch in the quality menu turns it off and is remembered", () => {
  const page = livePage();
  assert.equal(page.panel.children[0], page.row, "the switch is the first row of the quality menu");
  assert.equal(page.label.children[0], page.tag, "the BTR tag sits in front of the quality");
  assert.deepEqual(page.settings(), [true], "live-hook.js is told it is on");
  assert.equal(page.row.getAttribute("aria-checked"), "true");
  assert.equal(page.window.__biliThreadRipperLiveInstalled, true, "live-hook.js is installed in the frame");
  page.row.click();
  assert.deepEqual(page.settings(), [true, false]);
  assert.equal(page.store.get("BTR_Desktop.live.v1"), JSON.stringify({ enabled: false }));
  assert.equal(page.tag.hidden, true, "no tag while off");
});

test("a switch turned off stays off in a new live room, and another window's change is followed", () => {
  const page = livePage({ saved: JSON.stringify({ enabled: false }) });
  assert.deepEqual(page.settings(), [false]);
  page.store.set("BTR_Desktop.live.v1", JSON.stringify({ enabled: true }));
  page.fireStorage();
  assert.deepEqual(page.settings(), [false, true]);
  assert.equal(page.row.getAttribute("aria-checked"), "true");
});

test("switched off in the settings, an open room stops and loses its switch; switched on again, it comes back", () => {
  const page = livePage();
  page.window.__BTR_LIVE_ALLOW__(false);
  assert.deepEqual(page.settings(), [true, false]);
  assert.equal(page.panel.children.includes(page.row), false);
  assert.equal(page.label.children.includes(page.tag), false);
  page.window.__BTR_LIVE_ALLOW__(true);
  assert.deepEqual(page.settings(), [true, false, true]);
  assert.equal(page.panel.children[0], page.row);
});

test("switched off in the settings, the room stops watching the page; switched on, it watches again", () => {
  const page = livePage();
  assert.deepEqual(page.watch, { observing: 1, timers: 1 });
  page.window.__BTR_LIVE_ALLOW__(false);
  page.window.__BTR_LIVE_ALLOW__(false);
  assert.deepEqual(page.watch, { observing: 0, timers: 0 }, "no observer or timer left running while off");
  page.window.__BTR_LIVE_ALLOW__(true);
  assert.deepEqual(page.watch, { observing: 1, timers: 1 });
  page.firePagehide();
  page.window.__BTR_LIVE_ALLOW__(true);
  assert.deepEqual(page.watch, { observing: 0, timers: 0 }, "a page that has gone is not watched again");
});

test("Space or Enter on the live switch toggles it without reaching the player's shortcuts", () => {
  const page = livePage();
  let stopped = 0;
  for (const fn of page.row.listeners.keydown || []) fn({ key: " ", preventDefault() {}, stopPropagation() { stopped += 1; } });
  assert.equal(stopped, 1);
  assert.deepEqual(page.settings(), [true, false]);
});

test("the live bundle leaves pages outside live.bilibili.com alone", () => {
  const page = livePage({ href: "https://bilipc.bilibili.com/player.html" });
  assert.equal(page.row, undefined);
  assert.equal(page.window.__biliThreadRipperLiveInstalled, undefined);
});

test("the live bundle runs once per document", () => {
  const page = livePage();
  vm.runInContext(LIVE, vm.createContext(page.window));
  assert.deepEqual(page.settings(), [true], "a second run sends nothing and adds no second switch");
  assert.equal(page.panel.children.filter(n => n === page.row).length, 1);
});

// bootstrap.cjs against a fake Electron: which frames get live.js, and when.
function runBootstrap() {
  const handlers = {}, ran = [], contentsHandlers = {}, ipc = {};
  const frame = url => ({ url, isDestroyed: () => false, executeJavaScript(code) { ran.push([new URL(url).pathname, code === "/* live */" ? "live.js" : code]); return Promise.resolve(); }, on(type, fn) { this[type] = fn; } });
  const blanc = frame("https://live.bilibili.com/blanc/1?liteVersion=true"), top = frame("https://live.bilibili.com/desktop/1"), other = frame("https://bilipc.bilibili.com/index.html");
  const contents = { on: (type, fn) => { contentsHandlers[type] = fn; }, mainFrame: { framesInSubtree: [top, blanc, other] } };
  const electron = {
    app: { on: (type, fn) => { handlers[type] = fn; }, whenReady: () => new Promise(() => {}) },
    session: {}, webFrameMain: { fromId: (_p, id) => [top, blanc, other][id] },
    webContents: { getAllWebContents: () => [contents] },
    ipcMain: { handle: (name, fn) => { ipc[name] = fn; } }
  };
  const dir = fs.mkdtempSync(path.join(require("node:os").tmpdir(), "btr-live-"));
  fs.writeFileSync(path.join(dir, "live.js"), "/* live */");
  fs.writeFileSync(path.join(dir, "maintain.cjs"), "exports.register = () => {}; exports.trusted = event => event.trusted === true;");
  const req = name => name === "electron" ? electron : name === "./maintain.cjs" ? require(path.join(dir, "maintain.cjs")) : require(name);
  vm.runInNewContext(`(function (require, __dirname, global, console) {${BOOTSTRAP}\n})`, { URL, Error })(req, dir, {}, { error() {} });
  handlers["web-contents-created"]({}, contents);
  const settle = () => new Promise(resolve => setImmediate(resolve));
  return { contentsHandlers, blanc, ran, ipc, settle };
}

test("bootstrap injects nothing into live rooms until 直播加速（实验性） is on", async () => {
  const { contentsHandlers, ran, settle } = runBootstrap();
  contentsHandlers["dom-ready"]();
  await settle();
  assert.deepEqual(ran, []);
});

test("switched on, live.js goes to the live.bilibili.com frames, including the player iframe, and nothing else", async () => {
  const { contentsHandlers, blanc, ran, ipc, settle } = runBootstrap();
  assert.throws(() => ipc["btr-desktop:live-config"]({ trusted: false }, true), /Untrusted/, "only the client pages may switch it");
  ipc["btr-desktop:live-config"]({ trusted: true }, true);
  await settle();
  assert.deepEqual(ran, [["/desktop/1", "live.js"], ["/blanc/1", "live.js"], ["/desktop/1", "globalThis.__BTR_LIVE_ALLOW__?.(true)"], ["/blanc/1", "globalThis.__BTR_LIVE_ALLOW__?.(true)"]], "rooms already open get it at once");
  ran.length = 0;
  contentsHandlers["frame-created"]({}, { frame: blanc });
  blanc["dom-ready"]();
  contentsHandlers["did-frame-finish-load"]({}, false, 1, 2);
  await settle();
  assert.deepEqual(ran.filter(([, code]) => code === "live.js"), [["/blanc/1", "live.js"]], "the client page is never offered live.js");
  ran.length = 0;
  ipc["btr-desktop:live-config"]({ trusted: true }, false);
  await settle();
  assert.deepEqual(ran, [["/desktop/1", "globalThis.__BTR_LIVE_ALLOW__?.(false)"], ["/blanc/1", "globalThis.__BTR_LIVE_ALLOW__?.(false)"]], "switched off, open rooms are told to stop");
  ran.length = 0;
  contentsHandlers["dom-ready"]();
  await settle();
  assert.deepEqual(ran, [], "and new rooms get nothing");
});

test("复制诊断信息 in the live quality menu copies the live module's state as an English report", async () => {
  const page = livePage();
  assert.equal(page.panel.children[2], page.copy, "after the switch and its status line");
  page.copy.click();
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(page.copy.textContent, "已复制");
  assert.match(page.copied[0], /^BTR diagnostics \(format 1\)/);
  assert.match(page.copied[0], /^== Live \(top\) ==\nstate +waiting$/m, "the live module's own state is in it");
  assert.equal(/[^\x00-\x7f]/.test(page.copied[0]), false, "plain English text");
});

test("live-ui restores status and copy rows if partially detached while row remains first", () => {
  const page = livePage();
  const [, status, copy] = page.panel.children;
  status.remove();
  copy.remove();
  assert.equal(page.panel.children.length, 1);
  page.window.__BTR_LIVE_ALLOW__(true);
  assert.deepEqual(page.panel.children.slice(0, 3), [page.row, status, copy]);
});

test("live-ui falls back to execCommand when navigator.clipboard is missing and cleans up on pagehide", async () => {
  const listeners = { message: [], storage: [], pagehide: [] };
  const execCopied = [];
  let disconnected = false, clearedInterval = false;
  class Node {
    constructor(tag) { this.tagName = tag; this.children = []; this.parent = null; this.attrs = {}; this.classList = { set: new Set(), toggle: (c, on) => on ? this.classList.set.add(c) : this.classList.set.delete(c), contains: c => this.classList.set.has(c) }; this.style = {}; this.hidden = false; this.textContent = ""; this.listeners = {}; }
    set className(value) { this.classList.set = new Set(String(value).split(/\s+/).filter(Boolean)); }
    get className() { return [...this.classList.set].join(" "); }
    set innerHTML(_value) {}
    get firstChild() { return this.children[0] || null; }
    get nextSibling() { if (!this.parent) return null; const i = this.parent.children.indexOf(this); return i >= 0 ? this.parent.children[i + 1] || null : null; }
    get isConnected() { return true; }
    setAttribute(k, v) { this.attrs[k] = String(v); }
    getAttribute(k) { return this.attrs[k] ?? null; }
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    select() {}
    append(...kids) { for (const k of kids) { k.parent = this; this.children.push(k); } }
    prepend(...kids) { for (const k of kids.reverse()) { k.remove(); k.parent = this; this.children.unshift(k); } }
    remove() { if (this.parent) { this.parent.children = this.parent.children.filter(k => k !== this); this.parent = null; } }
  }
  const panel = new Node("div"), label = new Node("div"), docEl = new Node("html");
  docEl.append(new Node("head"), panel, label);
  const doc = {
    documentElement: docEl, head: docEl.children[0],
    createElement: tag => new Node(tag),
    querySelector: sel => sel === ".quality-wrap .panel" ? panel : sel === ".quality-wrap .selected-qn" ? label : null,
    execCommand: cmd => { if (cmd === "copy") { execCopied.push(docEl.children.at(-1).value); return true; } return false; }
  };
  const win = {
    location: new URL("https://live.bilibili.com/blanc/1"), document: doc, URL, console, Promise, setTimeout, clearTimeout,
    setInterval: () => 42, clearInterval: id => { if (id === 42) clearedInterval = true; },
    MutationObserver: class { observe() {} disconnect() { disconnected = true; } },
    localStorage: { getItem: () => null, setItem() {} },
    addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    postMessage(data) { for (const fn of listeners.message || []) fn({ source: win, data }); },
    fetch: async () => ({ ok: true }), AbortController, DOMException, Headers, Response, Request,
    performance: { now: () => 0, timeOrigin: 0 },
    navigator: { userAgent: "test", language: "zh-CN" }, innerWidth: 800, innerHeight: 600
  };
  win.globalThis = win; win.window = win;
  vm.runInContext(LIVE, vm.createContext(win), { filename: "live.js" });
  const copyBtn = panel.children[2];
  assert.equal(copyBtn.getAttribute("role"), "button");
  for (const fn of copyBtn.listeners.keydown || []) fn({ key: "Enter", preventDefault() {}, stopPropagation() {} });
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(copyBtn.textContent, "已复制");
  assert.match(execCopied[0], /^BTR diagnostics \(format 1\)/);
  for (const fn of listeners.pagehide) fn();
  assert.equal(disconnected, true);
  assert.equal(clearedInterval, true);
});
