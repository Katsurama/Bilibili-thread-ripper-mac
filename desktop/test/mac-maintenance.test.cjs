"use strict";
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const script = fs.readFileSync(path.join(__dirname, "../../install-mac.sh"), "utf8");

test("the client version record uses the client's own algorithm: C locale + ctime.toString() md5", () => {
  // A changed app-update.yml ctime makes the client treat itself as reinstalled (settings reset,
  // hot update re-downloaded). install-mac.sh writes back the same value the client computes, so
  // it must stay byte-for-byte the client's: the C locale (the timezone name follows LANG) and
  // Date.ctime.toString() hashed with md5 as hex.
  assert.match(script, /LC_ALL=C LANG=C ELECTRON_RUN_AS_NODE=1/);
  assert.match(script, /require\("fs"\)\.statSync\(process\.argv\[1\]\)\.ctime\.toString\(\)/);
  assert.match(script, /require\("crypto"\)\.createHash\("md5"\)\.update\(s\)\.digest\("hex"\)/);
});

// maintain.cjs against a fake Electron: the update check reads only this repository's mac-version.json.
function updateCheck(macVersion, installedMac) {
  const os = require("node:os"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "btr-maintain-"));
  fs.copyFileSync(path.join(__dirname, "../../payload/maintain.cjs"), path.join(dir, "maintain.cjs"));
  fs.writeFileSync(path.join(dir, "installed.json"), JSON.stringify({ version: "2026.10.19.1-d1", macVersion: installedMac }));
  const requested = [], handlers = {};
  const net = { request({ url }) {
    requested.push(url.replace(/\?.*/, ""));
    const listeners = {};
    const request = { on: (type, fn) => { listeners[type] = fn; }, abort() {}, end() {
      const body = url.includes("mac-version.json") ? JSON.stringify({ schema: 1, version: macVersion }) : JSON.stringify({ schema: 1, version: "2099.1.1.1-d1" });
      const response = { statusCode: 200, on(type, fn) { if (type === "data") setImmediate(() => fn(Buffer.from(body))); if (type === "end") setImmediate(() => setImmediate(fn)); } };
      setImmediate(() => listeners.response(response));
    } };
    return request;
  } };
  const electron = { app: { once() {}, quit() {} }, ipcMain: { handle: (name, fn) => { handlers[name] = fn; } }, dialog: {}, BrowserWindow: {}, net, shell: {} };
  require(path.join(dir, "maintain.cjs")).register(electron);
  const frame = { url: "https://bilipc.bilibili.com/index.html" };
  const event = { senderFrame: frame, sender: { mainFrame: frame, isDestroyed: () => false } };
  return handlers["btr-desktop:update-check"](event).then(result => ({ result, requested }));
}

test("a new upstream BTR release alone is not offered: the BTR code ships with this repository", async () => {
  const { result, requested } = await updateCheck("2026.10.22.5", "2026.10.22.5");
  assert.equal(result.state, "current");
  assert.deepEqual(requested, ["https://raw.githubusercontent.com/Katsurama/Bilibili-thread-ripper-mac/main/mac-version.json"]);
});

test("a higher mac-version.json is offered, a lower one (a stale CDN copy) is not", async () => {
  assert.equal((await updateCheck("2026.10.22.6", "2026.10.22.5")).result.state, "available");
  assert.match((await updateCheck("2026.10.22.6", "2026.10.22.5")).result.message, /macOS 移植 2026\.10\.22\.6（当前 2026\.10\.22\.5）/);
  assert.equal((await updateCheck("2026.10.22.4", "2026.10.22.5")).result.state, "current");
});

test("updating downloads from the public address, so no SSH key is asked for, and a failed download is reported", () => {
  assert.match(script, /git -C "\$HERE" pull --ff-only -q "\$SELF_URL" main; then exec .* --pulled; fi\n\s+exec .* --pull-failed/);
  assert.match(script, /if \[ -n "\$PULL_FAILED" \]; then\n\s+say "注意：没能从 GitHub 拉到最新版本[\s\S]*?\n\s+exit 1\n\s+fi/);
});

// install-mac.sh uninstall against a made-up client: it replaces a whole application, so it is run for real.
// An official client's app.asar: package.json and an index.js, nothing else.
function officialAsar(version) {
  const body = Buffer.from('"use strict";\n'), pkg = Buffer.from(JSON.stringify({ name: "bilibili", version, main: "index.js" }));
  const header = Buffer.from(JSON.stringify({ files: { "package.json": { size: pkg.length, offset: "0" }, "index.js": { size: body.length, offset: String(pkg.length) } } }));
  const padded = Math.ceil((header.length + 4) / 4) * 4, prefix = Buffer.alloc(12 + padded);
  prefix.writeUInt32LE(4, 0); prefix.writeUInt32LE(padded + 4, 4); prefix.writeUInt32LE(padded, 8); prefix.writeUInt32LE(header.length, 12); header.copy(prefix, 16);
  return Buffer.concat([prefix, pkg, body]);
}

// A real, signed bundle around a copy of /usr/bin/true, so codesign and the integrity record run for real.
// It has a helper app inside, signed with the hardened runtime like the official helpers: signing the client
// again with --deep would drop that flag and change the helper's bytes, which the tests look for.
function signedClient(app, version) {
  const { execFileSync } = require("node:child_process");
  const official = officialAsar(version), asar = path.join(app, "Contents/Resources/app.asar");
  const helperApp = path.join(app, "Contents/Frameworks/bilibili Helper.app"), helper = path.join(helperApp, "Contents/MacOS/bilibili Helper");
  fs.mkdirSync(path.join(app, "Contents/Resources"), { recursive: true }); fs.mkdirSync(path.join(app, "Contents/MacOS"));
  fs.mkdirSync(path.dirname(helper), { recursive: true });
  fs.copyFileSync("/usr/bin/true", helper);
  fs.writeFileSync(path.join(helperApp, "Contents/Info.plist"), '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.bilibili.bilibiliPC.helper</string><key>CFBundleExecutable</key><string>bilibili Helper</string><key>CFBundlePackageType</key><string>APPL</string></dict></plist>\n');
  execFileSync("codesign", ["--force", "--options", "runtime", "--sign", "-", helperApp], { stdio: "pipe" });
  fs.copyFileSync("/usr/bin/true", path.join(app, "Contents/MacOS/bilibili"));
  fs.writeFileSync(path.join(app, "Contents/Info.plist"), `<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.bilibili.bilibiliPC</string><key>CFBundleExecutable</key><string>bilibili</string><key>CFBundlePackageType</key><string>APPL</string><key>CFBundleShortVersionString</key><string>${version}</string><key>ElectronAsarIntegrity</key><dict><key>Resources/app.asar</key><dict><key>algorithm</key><string>SHA256</string><key>hash</key><string>0</string></dict></dict></dict></plist>\n`);
  fs.writeFileSync(asar, official);
  execFileSync("codesign", ["--force", "--options", "runtime", "--sign", "-", app], { stdio: "pipe" });
  return { official, asar, helper };
}

// Every file and link under a bundle, with its contents, to compare a client with the one it was before.
function tree(root) {
  const out = {};
  const walk = dir => {
    for (const name of fs.readdirSync(dir).sort()) {
      const full = path.join(dir, name), rel = path.relative(root, full), stat = fs.lstatSync(full);
      if (stat.isSymbolicLink()) out[rel] = "-> " + fs.readlinkSync(full);
      else if (stat.isDirectory()) walk(full);
      else out[rel] = fs.readFileSync(full).toString("base64");
    }
  };
  walk(root);
  return out;
}

// macOS only: the script uses PlistBuddy, ditto and xattr.
function fakeClient() {
  const os = require("node:os"), { execFileSync } = require("node:child_process");
  const repo = path.resolve(__dirname, "../.."), dir = fs.mkdtempSync(path.join(os.tmpdir(), "btr-uninstall-"));
  const app = path.join(dir, "Applications/哔哩哔哩.app"), data = path.join(dir, "data"), backup = path.join(data, "backup/哔哩哔哩.app");
  const official = officialAsar("1.17.3");
  for (const root of [app, backup]) {
    fs.mkdirSync(path.join(root, "Contents/Resources"), { recursive: true }); fs.mkdirSync(path.join(root, "Contents/MacOS"));
    fs.writeFileSync(path.join(root, "Contents/Info.plist"), '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.bilibili.bilibiliPC</string><key>CFBundleShortVersionString</key><string>1.17.3</string></dict></plist>\n');
    fs.writeFileSync(path.join(root, "Contents/Resources/app.asar"), official);
  }
  fs.writeFileSync(path.join(data, ".btr-mac-data"), ""); // the script only deletes inside a folder it marked as its own
  const asar = path.join(app, "Contents/Resources/app.asar");
  execFileSync("python3", ["-I", path.join(repo, "btr_mac.py"), "patch", path.join(backup, "Contents/Resources/app.asar"), path.join(repo, "desktop/dist/desktop.js"), asar, repo]);
  const env = { ...process.env, BTR_APP: app, BTR_DATA: data, BTR_CLIENT_RESOURCE: path.join(dir, "resource") };
  const uninstall = () => execFileSync("/bin/bash", [path.join(repo, "install-mac.sh"), "uninstall"], { env, stdio: "pipe", encoding: "utf8" });
  return { dir, app, asar, data, official, uninstall };
}

test("uninstall puts the backup back in place of the client and removes BTR's own files", { skip: process.platform !== "darwin" }, () => {
  const client = fakeClient();
  assert.notDeepEqual(fs.readFileSync(client.asar), client.official);
  client.uninstall();
  assert.deepEqual(fs.readFileSync(client.asar), client.official);
  assert.deepEqual(fs.readdirSync(path.dirname(client.app)), ["哔哩哔哩.app"], "no restore copy or old client left beside it");
  assert.ok(!fs.existsSync(client.data), "backup and data removed");
  fs.rmSync(client.dir, { recursive: true });
});

test("uninstall changes nothing when it cannot tell whether the client has BTR", { skip: process.platform !== "darwin" }, () => {
  const client = fakeClient();
  fs.writeFileSync(client.asar, "not an asar");
  assert.throws(client.uninstall, error => /读不出当前客户端的状态/.test(error.stderr));
  assert.equal(fs.readFileSync(client.asar, "utf8"), "not an asar");
  assert.ok(fs.existsSync(path.join(client.data, "backup")), "the backup is kept");
  fs.rmSync(client.dir, { recursive: true });
});

test("uninstall puts the client back where it was when the restored copy cannot be moved in", { skip: process.platform !== "darwin" }, () => {
  const client = fakeClient(), bin = path.join(client.dir, "bin");
  // A mv that refuses only the move of the restored copy into place.
  fs.mkdirSync(bin);
  fs.writeFileSync(path.join(bin, "mv"), '#!/bin/bash\ncase "$1" in *.btr-restore.app) exit 1 ;; esac\nexec /bin/mv "$@"\n', { mode: 0o755 });
  const patched = fs.readFileSync(client.asar);
  const { execFileSync } = require("node:child_process");
  const env = { ...process.env, PATH: `${bin}:${process.env.PATH}`, BTR_APP: client.app, BTR_DATA: client.data, BTR_CLIENT_RESOURCE: path.join(client.dir, "resource") };
  assert.throws(() => execFileSync("/bin/bash", [path.resolve(__dirname, "../../install-mac.sh"), "uninstall"], { env, stdio: "pipe", encoding: "utf8" }),
    error => /还原失败，客户端没有改动/.test(error.stderr));
  assert.deepEqual(fs.readFileSync(client.asar), patched, "the client is back in place, unchanged");
  assert.deepEqual(fs.readdirSync(path.dirname(client.app)), ["哔哩哔哩.app"], "no hidden old client or restore copy left beside it");
  assert.ok(fs.existsSync(path.join(client.data, "backup")), "the backup is kept");
  fs.rmSync(client.dir, { recursive: true });
});

// What a new user gets: only the files git tracks (as `git clone` gives them), as they are now in the working copy,
// installed into a made-up official client (signedClient), then uninstalled.
test("a fresh download installs into an official client and uninstalls back to it", { skip: process.platform !== "darwin" }, () => {
  const os = require("node:os"), { execFileSync, execSync } = require("node:child_process");
  const repo = path.resolve(__dirname, "../.."), dir = fs.mkdtempSync(path.join(os.tmpdir(), "btr-install-"));
  const clone = path.join(dir, "btr-mac"), app = path.join(dir, "Applications/哔哩哔哩.app"), data = path.join(dir, "data");
  fs.mkdirSync(clone);
  execSync(`git -C "${repo}" ls-files -z | (cd "${repo}" && xargs -0 tar -cf -) | tar -x -C "${clone}"`);
  const { official, asar, helper } = signedClient(app, "1.20.0"), before = tree(app);
  const env = { ...process.env, BTR_APP: app, BTR_DATA: data, BTR_CLIENT_RESOURCE: path.join(dir, "resource") };
  const run = (...args) => execFileSync("/bin/bash", [path.join(clone, "install-mac.sh"), ...args], { env, stdio: "pipe", encoding: "utf8" });
  // --pulled: the files are already the ones under test; without it the script first pulls main from GitHub.
  run("install", "--pulled");
  assert.deepEqual(Object.keys(tree(path.join(data, "backup/哔哩哔哩.app"))).sort(),
    ["Contents/Info.plist", "Contents/MacOS/bilibili", "Contents/Resources/app.asar", "Contents/_CodeSignature/CodeResources"],
    "the backup holds only the files the install changes");
  assert.equal(fs.readFileSync(helper).toString("base64"), before["Contents/Frameworks/bilibili Helper.app/Contents/MacOS/bilibili Helper"],
    "only the outer bundle is signed again: the helper keeps its own signature");
  const status = JSON.parse(run("status").split("\n")[0]).installed;
  assert.equal(status.version, JSON.parse(fs.readFileSync(path.join(repo, "desktop/desktop.json"))).version);
  assert.equal(status.macVersion, JSON.parse(fs.readFileSync(path.join(repo, "mac-version.json"))).version);
  const patched = fs.readFileSync(asar);
  assert.ok(patched.includes("native-range-transport.js") && patched.includes("btr-desktop:copy-text"), "the client carries the bundle and the main-process handlers");
  execFileSync("codesign", ["--verify", "--deep", app], { stdio: "pipe" });
  assert.equal(execFileSync("/usr/libexec/PlistBuddy", ["-c", "Print :ElectronAsarIntegrity:Resources/app.asar:hash", path.join(app, "Contents/Info.plist")], { encoding: "utf8" }).trim(),
    execFileSync("python3", ["-I", path.join(clone, "btr_mac.py"), "header-hash", asar], { encoding: "utf8" }).trim(), "the integrity record matches the patched app.asar");
  run("install", "--pulled"); // again, as an update does
  run("uninstall");
  assert.deepEqual(fs.readFileSync(asar), official);
  assert.deepEqual(tree(app), before, "every file is the official one again, signatures included");
  execFileSync("codesign", ["--verify", "--deep", "--strict", app], { stdio: "pipe" });
  assert.deepEqual(fs.readdirSync(path.dirname(app)), ["哔哩哔哩.app"], "no restore copy or old client left beside it");
  assert.ok(!fs.existsSync(data), "backup and data removed");
  fs.rmSync(dir, { recursive: true });
});

// Before 2026.12.1.1 the backup was the whole client and the install signed everything inside again (--deep).
// The next install or update puts the whole client back from that backup, keeps only the small one, and installs again.
test("an old whole-client backup is swapped for the small one, with the helpers' own signatures put back", { skip: process.platform !== "darwin" }, () => {
  const os = require("node:os"), { execFileSync } = require("node:child_process");
  const repo = path.resolve(__dirname, "../.."), dir = fs.mkdtempSync(path.join(os.tmpdir(), "btr-migrate-"));
  const app = path.join(dir, "Applications/哔哩哔哩.app"), data = path.join(dir, "data"), backup = path.join(data, "backup/哔哩哔哩.app");
  const { asar, helper } = signedClient(app, "1.20.0"), before = tree(app);
  // What an older install-mac.sh left: a copy of the whole client, and the client patched and signed with --deep.
  fs.mkdirSync(path.dirname(backup), { recursive: true }); fs.writeFileSync(path.join(data, ".btr-mac-data"), "");
  execFileSync("ditto", [app, backup]);
  execFileSync("python3", ["-I", path.join(repo, "btr_mac.py"), "patch", path.join(backup, "Contents/Resources/app.asar"), path.join(repo, "desktop/dist/desktop.js"), asar, repo]);
  const hash = execFileSync("python3", ["-I", path.join(repo, "btr_mac.py"), "header-hash", asar], { encoding: "utf8" }).trim();
  execFileSync("/usr/libexec/PlistBuddy", ["-c", `Set :ElectronAsarIntegrity:Resources/app.asar:hash ${hash}`, path.join(app, "Contents/Info.plist")]);
  execFileSync("codesign", ["--force", "--deep", "--sign", "-", app], { stdio: "pipe" });
  const key = "Contents/Frameworks/bilibili Helper.app/Contents/MacOS/bilibili Helper";
  assert.notEqual(fs.readFileSync(helper).toString("base64"), before[key], "the old install changed the helper");

  const env = { ...process.env, BTR_APP: app, BTR_DATA: data, BTR_CLIENT_RESOURCE: path.join(dir, "resource") };
  const run = (...args) => execFileSync("/bin/bash", [path.join(repo, "install-mac.sh"), ...args], { env, stdio: "pipe", encoding: "utf8" });
  run("install", "--pulled");
  assert.ok(!fs.existsSync(path.join(backup, "Contents/Frameworks")), "the whole-client backup is gone");
  assert.ok(fs.existsSync(path.join(backup, "Contents/Resources/app.asar")), "the small backup is in its place");
  assert.equal(fs.readFileSync(helper).toString("base64"), before[key], "the helper is the official one again");
  assert.ok(JSON.parse(run("status").split("\n")[0]).installed, "and BTR is installed");
  execFileSync("codesign", ["--verify", "--deep", app], { stdio: "pipe" });
  assert.deepEqual(fs.readdirSync(path.dirname(app)), ["哔哩哔哩.app"], "no restore copy or old client left beside it");
  run("uninstall");
  assert.deepEqual(tree(app), before, "uninstall gets the official client back from the small backup");
  fs.rmSync(dir, { recursive: true });
});

// The two places that delete: an old backup once the official client has moved on, and BTR copies
// in the client's own cache on uninstall. A wrong answer from asar_installed must stop them.
test("a newer official client replaces the old backup; BTR copies in the client cache are put back on uninstall", { skip: process.platform !== "darwin" }, () => {
  const os = require("node:os"), { execFileSync } = require("node:child_process");
  const repo = path.resolve(__dirname, "../.."), dir = fs.mkdtempSync(path.join(os.tmpdir(), "btr-backup-"));
  const app = path.join(dir, "Applications/哔哩哔哩.app"), data = path.join(dir, "data"), resource = path.join(dir, "resource");
  const backup = path.join(data, "backup/哔哩哔哩.app"), stale = path.join(dir, "stale.app");
  const plistVersion = root => execFileSync("/usr/libexec/PlistBuddy", ["-c", "Print CFBundleShortVersionString", path.join(root, "Contents/Info.plist")], { encoding: "utf8" }).trim();
  const oldBackup = root => {
    fs.mkdirSync(path.join(root, "Contents/Resources"), { recursive: true });
    fs.writeFileSync(path.join(root, "Contents/Info.plist"), '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleShortVersionString</key><string>1.17.3</string></dict></plist>\n');
    fs.writeFileSync(path.join(root, "Contents/Resources/app.asar"), officialAsar("1.17.3"));
  };
  const { official, asar } = signedClient(app, "1.20.0");
  oldBackup(backup); fs.writeFileSync(path.join(data, ".btr-mac-data"), "");
  const env = { ...process.env, BTR_APP: app, BTR_DATA: data, BTR_CLIENT_RESOURCE: resource };
  const run = (...args) => execFileSync("/bin/bash", [path.join(repo, "install-mac.sh"), ...args], { env, stdio: "pipe", encoding: "utf8" });

  run("install", "--pulled");
  assert.equal(plistVersion(backup), "1.20.0", "the 1.17.3 backup was replaced");
  assert.deepEqual(fs.readFileSync(path.join(backup, "Contents/Resources/app.asar")), official, "by the official 1.20.0 client, not a patched one");

  // The client has BTR and the backup is of another version: nothing official is left to back up.
  fs.renameSync(backup, path.join(dir, "kept.app")); oldBackup(backup);
  assert.throws(() => run("install", "--pulled"), error => /已含 BTR/.test(error.stderr));
  assert.equal(plistVersion(backup), "1.17.3", "the backup is kept");
  fs.rmSync(backup, { recursive: true }); fs.renameSync(path.join(dir, "kept.app"), backup);

  // The client cache: a BTR copy of this version, one of an older version, and an official copy.
  fs.mkdirSync(resource);
  fs.copyFileSync(asar, path.join(resource, "same.asar"));
  oldBackup(stale);
  execFileSync("python3", ["-I", path.join(repo, "btr_mac.py"), "patch", path.join(stale, "Contents/Resources/app.asar"), path.join(repo, "desktop/dist/desktop.js"), path.join(resource, "older.asar"), repo]);
  fs.writeFileSync(path.join(resource, "official.asar"), officialAsar("1.17.3"));
  run("uninstall");
  assert.deepEqual(fs.readFileSync(asar), official);
  assert.deepEqual(fs.readFileSync(path.join(resource, "same.asar")), official, "same version: the official app.asar");
  assert.ok(!fs.existsSync(path.join(resource, "older.asar")), "other version: removed, the client fetches it again");
  assert.deepEqual(fs.readFileSync(path.join(resource, "official.asar")), officialAsar("1.17.3"), "copies without BTR are left alone");
  fs.rmSync(dir, { recursive: true });
});

// The important-update dialog: maintain.cjs with a fake Electron whose dialog answers 稍后.
function launch(manifest, installedMac, autoEnabled) {
  const os = require("node:os"), dir = fs.mkdtempSync(path.join(os.tmpdir(), "btr-critical-"));
  fs.copyFileSync(path.join(__dirname, "../../payload/maintain.cjs"), path.join(dir, "maintain.cjs"));
  fs.writeFileSync(path.join(dir, "installed.json"), JSON.stringify({ version: "2026.10.19.1-d1", macVersion: installedMac }));
  const dialogs = [], sent = [], handlers = {};
  const net = { request() {
    const listeners = {};
    return { on: (type, fn) => { listeners[type] = fn; }, abort() {}, end() {
      const body = JSON.stringify(manifest);
      setImmediate(() => listeners.response({ statusCode: 200, on(type, fn) { if (type === "data") setImmediate(() => fn(Buffer.from(body))); if (type === "end") setImmediate(() => setImmediate(fn)); } }));
    } };
  } };
  const electron = {
    app: { once() {}, quit() {} }, ipcMain: { handle: (name, fn) => { handlers[name] = fn; } }, net, shell: {},
    BrowserWindow: { fromWebContents: () => null },
    dialog: { showMessageBox: async options => { dialogs.push(options); return { response: 1 }; } }
  };
  require(path.join(dir, "maintain.cjs")).register(electron);
  const frame = { url: "https://bilipc.bilibili.com/index.html" };
  const event = { senderFrame: frame, sender: { mainFrame: frame, isDestroyed: () => false, send: (_channel, value) => sent.push(value) } };
  handlers["btr-desktop:auto-config"](event, { enabled: autoEnabled });
  return new Promise(resolve => setTimeout(() => resolve({ dialogs, sent }), 2200));
}

test("an installed version below minVersion gets one dialog with the notice, even with auto check off", { timeout: 10000 }, async () => {
  const manifest = { schema: 1, version: "2026.10.22.7", minVersion: "2026.10.22.7", changelog: ["仓库地址已更换\u0007", "修复了一个安全问题", 3] };
  for (const autoEnabled of [true, false]) {
    const { dialogs } = await launch(manifest, "2026.10.22.6", autoEnabled);
    assert.equal(dialogs.length, 1, `auto check ${autoEnabled ? "on" : "off"}: one dialog per launch`);
    assert.match(dialogs[0].message, /2026\.10\.22\.7/);
    assert.match(dialogs[0].title, /BTR Desktop for macOS/, "the plugin names itself: the dialog sits over Bilibili's window");
    assert.match(dialogs[0].detail, /^这条提醒来自 BTR Desktop for macOS 插件/);
    assert.match(dialogs[0].detail, /\n\n更新内容：\n· 仓库地址已更换\n· 修复了一个安全问题$/, "the changelog closes the dialog, as plain text lines; control characters and non-strings dropped");
    assert.deepEqual(dialogs[0].buttons, ["现在更新", "稍后"]);
  }
});

test("an ordinary update, or a version already at minVersion, gets no dialog", { timeout: 10000 }, async () => {
  assert.equal((await launch({ schema: 1, version: "2026.10.22.7" }, "2026.10.22.6", true)).dialogs.length, 0);
  assert.equal((await launch({ schema: 1, version: "2026.10.22.8", minVersion: "2026.10.22.7" }, "2026.10.22.7", true)).dialogs.length, 0);
});

// preload.cjs with a made-up page and Electron: the clipboard fallback of 复制诊断信息.
test("the main process writes the clipboard only right after a real click in BTR's player menu", async () => {
  const vm = require("node:vm"), invoked = [], posted = [], listeners = { message: [], click: [] };
  const source = fs.readFileSync(path.join(__dirname, "../../payload/preload.cjs"), "utf8").replace("__BTR_MAC_INFO__", "{}").replace("__BTR_BUNDLE__", '""');
  const window = { addEventListener: (type, fn) => (listeners[type] ||= []).push(fn), postMessage: data => posted.push(data) };
  const document = { addEventListener: (type, fn) => (listeners[type] ||= []).push(fn), documentElement: {}, head: { appendChild() {} }, getElementById: () => null, createElement: () => ({ remove() {} }) };
  vm.runInNewContext(source, { window, document, location: { origin: "https://bilipc.bilibili.com", pathname: "/player.html" }, process: { isMainFrame: true }, Date, Promise,
    MutationObserver: class { observe() {} disconnect() {} }, require: () => ({ ipcRenderer: { on() {}, invoke: async (name, text) => { invoked.push([name, text]); return true; } } }) });
  const ask = async id => { for (const fn of listeners.message) fn({ source: window, data: { channel: "__BTR_DESKTOP_UPDATE__", type: "copy", id, text: "report" } }); await new Promise(resolve => setTimeout(resolve, 5)); };
  const click = (isTrusted, inside) => { for (const fn of listeners.click) fn({ isTrusted, target: { closest: selector => inside && selector === "#btr-desktop-player-settings" ? {} : null } }); };
  await ask(1); click(false, true); await ask(2); click(true, false); await ask(3);
  assert.deepEqual(invoked, [], "a script alone, a scripted click, or a click elsewhere copies nothing");
  click(true, true); await ask(4); await ask(5);
  assert.deepEqual(invoked, [["btr-desktop:copy-text", "report"]], "one copy per real click");
  assert.deepEqual(posted.filter(m => m.type === "copied").map(m => [m.id, m.ok]), [[1, false], [2, false], [3, false], [4, true], [5, false]]);
});

test("maintain.cjs trusted() rejects destroyed senders without throwing", () => {
  const { trusted } = require("../../payload/maintain.cjs");
  const frame = { url: "https://bilipc.bilibili.com/index.html" };
  assert.equal(trusted({ senderFrame: frame, sender: { mainFrame: frame, isDestroyed: () => false } }), true);
  assert.equal(trusted({ senderFrame: frame, sender: { get mainFrame() { throw new TypeError("Object has been destroyed"); }, isDestroyed: () => true } }), false);
});

test("settings.resetSettings() restores defaults and notifies live frames when liveEnabled changes", () => {
  const vm = require("node:vm");
  const store = new Map(), posted = [];
  const context = vm.createContext({
    URL, console,
    location: { origin: "https://bilipc.bilibili.com", pathname: "/index.html" },
    localStorage: { getItem: k => store.has(k) ? store.get(k) : null, setItem: (k, v) => store.set(k, String(v)) },
    addEventListener() {},
    postMessage(data) { posted.push(data); }
  });
  context.globalThis = context;
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../shared/range-core.js"), "utf8"), context);
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/settings.js"), "utf8"), context);
  const api = context.__BTR_DESKTOP__;
  api.setSettings({ enabled: false, mode: "overseas", concurrency: 64, autoConcurrency: false, liveEnabled: true, customHosts: ["upos-sz-mirrorcos.bilivideo.com"] });
  posted.length = 0;
  const reset = api.resetSettings();
  assert.equal(reset.enabled, true);
  assert.equal(reset.mode, "mainland");
  assert.equal(reset.concurrency, 8);
  assert.equal(reset.autoConcurrency, true);
  assert.equal(reset.liveEnabled, false);
  assert.deepEqual(Array.from(reset.customHosts), []);
  assert.equal(posted.some(m => m.type === "live-config" && m.enabled === false), true);
});

test("player-settings.js falls back to main-process copy postMessage when navigator.clipboard is missing", async () => {
  const vm = require("node:vm");
  const posted = [], listeners = {};
  class MockEl {
    constructor(tag) { this.tagName = tag; this.children = []; this.dataset = {}; this.style = {}; this.listeners = {}; this.textContent = ""; this.value = ""; }
    get firstChild() { return this.children[0] || null; }
    get firstElementChild() { return this.children[0] || null; }
    get parentElement() { return this._parent || null; }
    get isConnected() { return true; }
    setAttribute() {}
    removeAttribute() {}
    addEventListener(type, fn) { (this.listeners[type] ||= []).push(fn); }
    append(...kids) { for (const k of kids) { if (typeof k === "object") { k._parent = this; this.children.push(k); } } }
    insertBefore(node) { node._parent = this; this.children.unshift(node); }
    replaceChildren(...kids) { this.children = []; this.append(...kids); }
    remove() {}
    cloneNode() {
      const copy = new MockEl(this.tagName); copy.className = this.className; copy.value = this.value;
      for (const c of this.children) { const cc = c.cloneNode(); cc._parent = copy; copy.children.push(cc); }
      return copy;
    }
    closest(sel) { return sel === ".bui-radio-item" ? this._closestItem || this._parent || null : null; }
    querySelector(sel) {
      if (sel === ".bpx-player-ctrl-setting-menu-right") return target;
      if (sel === ":scope > .bpx-player-ctrl-setting-aspect") return template;
      if (sel === ".bui-radio-group .bui-radio-item") return this.querySelector(".bui-radio-group")?.querySelector(".bui-radio-item") || null;
      if (sel === ".bui-radio-text" || sel === ".bui-radio-label") return this.children.find(c => c.className === "bui-radio-label") || null;
      if (sel === "[class*=title]") return this.children.find(c => c.className === "title") || null;
      const cls = sel.startsWith(".") ? sel.slice(1) : "";
      const queue = [...this.children];
      while (queue.length) {
        const node = queue.shift();
        if (cls ? node.className === cls : node.tagName === sel) return node;
        queue.push(...(node.children || []));
      }
      return null;
    }
    querySelectorAll(sel) {
      if (sel === "[data-btr-setting]") {
        const out = [];
        const walk = n => { if (n.dataset?.btrSetting) out.push(n); for (const c of n.children || []) walk(c); };
        walk(this); return out;
      }
      return [];
    }
  }
  const titleEl = new MockEl("div"); titleEl.className = "title";
  const groupEl = new MockEl("div"); groupEl.className = "bui-radio-group";
  const sampleItem = new MockEl("label"); sampleItem.className = "bui-radio-item";
  const sampleInput = new MockEl("input"); const sampleCaption = new MockEl("span"); sampleCaption.className = "bui-radio-label";
  sampleItem.append(sampleInput, sampleCaption); groupEl.append(sampleItem);
  const template = new MockEl("div"); template.append(titleEl, groupEl);
  const target = new MockEl("div");
  const doc = {
    documentElement: new MockEl("html"), head: new MockEl("head"),
    createElement: tag => new MockEl(tag), getElementById: () => null,
    querySelector: sel => sel === ".bpx-player-ctrl-setting-menu-right" ? target : null
  };
  const win = {
    location: { origin: "https://bilipc.bilibili.com", pathname: "/player.html" },
    document: doc, navigator: {}, performance: { timeOrigin: 0, now: () => 0 },
    innerWidth: 800, innerHeight: 600,
    MutationObserver: class { observe() {} disconnect() {} },
    requestAnimationFrame: fn => fn(),
    setTimeout, clearTimeout, HTMLInputElement: MockEl,
    addEventListener: (t, fn) => (listeners[t] ||= []).push(fn),
    removeEventListener: (t, fn) => { listeners[t] = (listeners[t] || []).filter(x => x !== fn); },
    postMessage() {},
    __BTR_DESKTOP__: { version: "1.0.0", getSettings: () => ({ enabled: true, mode: "mainland", concurrency: 8, autoConcurrency: true }), onSettings(fn) { fn({ enabled: true, mode: "mainland", concurrency: 8, autoConcurrency: true }); return () => {}; } },
    __BTR_DIAGNOSTIC_REPORT__: { render: () => "report-text" },
    __biliThreadRipperDebug: { report: () => "{}", getStats: () => ({}) }
  };
  const ctx = vm.createContext(win);
  const vmRoot = vm.runInContext("globalThis", ctx);
  win.postMessage = data => {
    posted.push(data);
    if (data.type === "copy") {
      for (const fn of listeners.message || []) fn({ source: vmRoot, data: { channel: "__BTR_DESKTOP_UPDATE__", type: "copied", id: data.id, ok: true } });
    }
  };
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/player-settings.js"), "utf8"), ctx);
  const panel = target.children[0];
  const copyInput = panel.querySelectorAll("[data-btr-setting]").find(i => i.dataset.btrSetting === "diagnostics" && i.value === "copy");
  copyInput.checked = true;
  for (const fn of panel.listeners.change || []) fn({ target: copyInput });
  await new Promise(resolve => setTimeout(resolve, 20));
  assert.equal(posted.some(m => m.type === "copy" && m.text === "report-text"), true);
  assert.equal(copyInput._parent.children.find(c => c.className === "bui-radio-label").textContent, "已复制");
});

test("page-hook.js clears stale playinfo on route change and Player_Dispose, and keeps the video's error in the diagnostics", () => {
  const vm = require("node:vm");
  const takeovers = [];
  let currentCid = 101, handlers = {}, noticesCurrent = null;
  const fakeVideo = { isConnected: true, addEventListener() {}, buffered: { length: 0 } };
  const playerObj = {
    getManifest: () => ({ bvid: "BV1xx", cid: currentCid }),
    mediaElement: () => fakeVideo,
    on: (ev, fn) => { (handlers[ev] ||= []).push(fn); },
    getQuality: () => ({ nowQ: 80, newQ: 80, realQ: 80 })
  };
  const noopFactory = {
    createBanList: () => ({ hosts: () => [], reset() {} }),
    createDownloader: () => ({ applySettings() {} }),
    autoConcurrency: { newSession() {}, subscribe() {}, status: () => null, threads: () => 8 }
  };
  const timers = [];
  const win = {
    location: { origin: "https://bilipc.bilibili.com", pathname: "/player.html" },
    performance: { now: () => 100, timeOrigin: 0 },
    document: { visibilityState: "visible" },
    biliPlayer: playerObj,
    addEventListener() {},
    postMessage() {},
    AbortController,
    setTimeout, clearTimeout,
    setInterval: fn => { timers.push(fn); return timers.length; },
    clearInterval() {},
    __BTR_DESKTOP__: {
      version: "2026.11.15.1-d1", adapterRevision: 1,
      getSettings: () => ({ enabled: true, mode: "mainland", concurrency: 8, autoConcurrency: true, customHosts: [] }),
      onSettings(fn) { fn({ enabled: true, mode: "mainland", concurrency: 8, autoConcurrency: true, customHosts: [] }); return () => {}; }
    },
    __BILI_CDN_RESOLVER_FACTORY__: noopFactory,
    __BILI_IDM_DOWNLOADER_FACTORY__: noopFactory,
    __BTR_RUNTIME_NOTICES__: { configure() {}, attach(_video, _route, _session, isCurrent) { noticesCurrent = isCurrent; }, detach() {} },
    __BILI_NATIVE_RANGE_PLAYER_FACTORY__: {
      supports: () => true,
      createNativePlayer(opts) {
        takeovers.push({ cid: currentCid, playinfo: opts.playinfo, onState: opts.onState });
        return { video: fakeVideo, transportActive: true, applySettings() {}, updatePlayinfo() {}, destroy() {} };
      }
    }
  };
  const ctx = vm.createContext(win);
  ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/page-hook.js"), "utf8"), ctx);
  const scan = timers[0];
  scan();
  const playinfo1 = { dash: { video: [{ id: 80, baseUrl: "https://a.bilivideo.com/101.m4s" }] } };
  for (const fn of handlers.Player_PlayUrl_Done || []) fn({ detail: playinfo1 });
  assert.equal(takeovers.length, 1);
  assert.equal(takeovers[0].playinfo, playinfo1);
  // The transport reports the video's error before the notices hear the event; it must still count.
  takeovers[0].onState({ playerState: "error" });
  assert.equal(noticesCurrent(), true, "the video's error event is still recorded");
  takeovers[0].onState({ playerState: "native-fallback" });
  assert.equal(noticesCurrent(), false);

  // Switch to cid 202 before new playinfo arrives: must NOT take over with playinfo1.
  currentCid = 202;
  scan();
  assert.equal(takeovers.length, 1);
  const playinfo2 = { dash: { video: [{ id: 80, baseUrl: "https://a.bilivideo.com/202.m4s" }] } };
  for (const fn of handlers.Player_PlayUrl_Done || []) fn({ detail: playinfo2 });
  assert.equal(takeovers.length, 2);
  assert.equal(takeovers[1].playinfo, playinfo2);

  // Dispose must also clear playinfo so re-entering without new playinfo does not reuse playinfo2.
  for (const fn of handlers.Player_Dispose || []) fn();
  scan();
  assert.equal(takeovers.length, 2);
});

test("install-mac.sh detects running client literally even with parentheses in path, and recovers from broken backup", { skip: process.platform !== "darwin" }, () => {
  const os = require("node:os"), { execFileSync } = require("node:child_process");
  const repo = path.resolve(__dirname, "../.."), dir = fs.mkdtempSync(path.join(os.tmpdir(), "btr-edge-"));
  const app = path.join(dir, "Applications/哔哩哔哩 (1.20).app"), data = path.join(dir, "data"), backup = path.join(data, "backup/哔哩哔哩 (1.20).app");
  const bin = path.join(dir, "bin");
  fs.mkdirSync(bin);
  fs.mkdirSync(path.join(app, "Contents/Resources"), { recursive: true });
  fs.mkdirSync(path.join(app, "Contents/MacOS"), { recursive: true });
  fs.writeFileSync(path.join(app, "Contents/Info.plist"), '<?xml version="1.0" encoding="UTF-8"?>\n<plist version="1.0"><dict><key>CFBundleIdentifier</key><string>com.bilibili.bilibiliPC</string><key>CFBundleExecutable</key><string>bilibili</string><key>CFBundleShortVersionString</key><string>1.20.0</string></dict></plist>\n');
  fs.writeFileSync(path.join(app, "Contents/Resources/app.asar"), officialAsar("1.20.0"));
  fs.copyFileSync("/usr/bin/true", path.join(app, "Contents/MacOS/bilibili"));
  fs.mkdirSync(backup, { recursive: true }); // broken empty backup directory without Info.plist
  fs.writeFileSync(path.join(data, ".btr-mac-data"), "");

  // Fake ps reporting the running app path with parentheses.
  fs.writeFileSync(path.join(bin, "ps"), `#!/bin/bash\nprintf '%s/Contents/MacOS/bilibili\\n' ${JSON.stringify(app)}\n`, { mode: 0o755 });
  const envRunning = { ...process.env, PATH: `${bin}:${process.env.PATH}`, BTR_APP: app, BTR_DATA: data, BTR_CLIENT_RESOURCE: path.join(dir, "resource") };
  assert.throws(() => execFileSync("/bin/bash", [path.join(repo, "install-mac.sh"), "install", "--pulled"], { env: envRunning, stdio: "pipe", encoding: "utf8" }),
    error => /请先完全退出哔哩哔哩客户端/.test(error.stderr));

  // Without fake ps, broken backup is replaced cleanly when client has no BTR.
  const envClean = { ...process.env, BTR_APP: app, BTR_DATA: data, BTR_CLIENT_RESOURCE: path.join(dir, "resource") };
  const output = execFileSync("/bin/bash", [path.join(repo, "install-mac.sh"), "install", "--pulled"], { env: envClean, encoding: "utf8" });
  assert.match(output, /发现残缺的旧备份，将重新备份/);
  assert.equal(JSON.parse(execFileSync("python3", ["-I", path.join(repo, "btr_mac.py"), "status", path.join(app, "Contents/Resources/app.asar")], { encoding: "utf8" })).installed.platform, "darwin");
  fs.rmSync(dir, { recursive: true });
});

test("bootstrap.cjs injects live.js only into live.bilibili.com frames when enabled and prevents async race on disable", async () => {
  const os = require("node:os"), Module = require("node:module");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "btr-boot-"));
  const bootPath = path.join(dir, "bootstrap.cjs"), maintPath = path.join(dir, "maintain.cjs");
  fs.copyFileSync(path.join(__dirname, "../../payload/bootstrap.cjs"), bootPath);
  fs.writeFileSync(maintPath, '"use strict"; module.exports = { register() {}, trusted: e => Boolean(e?.trusted) };');
  fs.writeFileSync(path.join(dir, "live.js"), "/*LIVE*/");
  fs.writeFileSync(path.join(dir, "installed.json"), JSON.stringify({ macVersion: "2026.12.3.1" }));

  const ipcHandlers = {}, appListeners = {}, wcListeners = {};
  let resolveFirstExec = null;
  const liveExecuted = [], otherExecuted = [];
  const liveFrame = {
    url: "https://live.bilibili.com/blanc/123",
    isDestroyed: () => false,
    on(ev, fn) { (this._ev ||= {})[ev] = fn; },
    executeJavaScript(code) {
      liveExecuted.push(code);
      if (liveExecuted.length === 1) return new Promise(r => { resolveFirstExec = r; });
      return Promise.resolve();
    }
  };
  const otherFrame = {
    url: "https://www.bilibili.com/video/BV1xx",
    isDestroyed: () => false,
    on() {},
    executeJavaScript(code) { otherExecuted.push(code); return Promise.resolve(); }
  };
  const fakeContents = {
    mainFrame: { framesInSubtree: [otherFrame, liveFrame] },
    on(ev, fn) { (wcListeners[ev] ||= []).push(fn); }
  };
  const fakeElectron = {
    app: { on(ev, fn) { (appListeners[ev] ||= []).push(fn); }, whenReady: () => Promise.resolve() },
    session: { defaultSession: { getPreloads: () => [], setPreloads() {} } },
    ipcMain: { handle(name, fn) { ipcHandlers[name] = fn; } },
    webContents: { getAllWebContents: () => [fakeContents] },
    webFrameMain: { fromId: () => liveFrame }
  };

  const origLoad = Module._load;
  delete global.__btrMacBootstrap;
  delete require.cache[require.resolve(bootPath)];
  Module._load = function (request, parent, isMain) {
    if (request === "electron") return fakeElectron;
    return origLoad.apply(this, arguments);
  };
  try {
    require(bootPath);
    // Second require is a no-op (guard).
    require(bootPath);
    assert.equal(appListeners["session-created"].length, 1);

    // Untrusted / invalid IPC calls throw.
    assert.throws(() => ipcHandlers["btr-desktop:live-config"]({ trusted: false }, true), /Untrusted/);
    assert.throws(() => ipcHandlers["btr-desktop:live-config"]({ trusted: true }, "yes"), /Untrusted/);

    // Enable live acceleration: starts injecting live.js with macVersion prefix into liveFrame only.
    ipcHandlers["btr-desktop:live-config"]({ trusted: true }, true);
    assert.equal(otherExecuted.length, 0);
    assert.equal(liveExecuted.length, 1);
    assert.match(liveExecuted[0], /^globalThis\.__BTR_MAC_VERSION__="2026\.12\.3\.1";\n\/\*LIVE\*\/$/);

    // Disable before first executeJavaScript resolves: must send false and must NOT send true afterward.
    ipcHandlers["btr-desktop:live-config"]({ trusted: true }, false);
    assert.equal(liveExecuted[1], "globalThis.__BTR_LIVE_ALLOW__?.(false)");
    resolveFirstExec();
    await new Promise(r => setImmediate(r));
    assert.equal(liveExecuted.length, 2);
  } finally {
    Module._load = origLoad;
    delete global.__btrMacBootstrap;
    delete require.cache[require.resolve(bootPath)];
    delete require.cache[require.resolve(maintPath)];
    fs.rmSync(dir, { recursive: true });
  }
});

test("diagnostics include __BTR_MAC_VERSION__ alongside base version in player-settings and live-ui", async () => {
  const vm = require("node:vm");
  let capturedVod = null, capturedLive = null;
  class El {
    constructor(t) { this.tagName = t; this.children = []; this.dataset = {}; this.style = {}; this.listeners = {}; this.classList = { toggle() {}, add() {}, remove() {} }; }
    get firstChild() { return this.children[0] || null; }
    get nextSibling() { return null; }
    get firstElementChild() { return this.children[0] || null; }
    get parentElement() { return this._p || null; }
    get isConnected() { return true; }
    setAttribute() {} removeAttribute() {}
    addEventListener(t, fn) { (this.listeners[t] ||= []).push(fn); }
    append(...kids) { for (const k of kids) { if (typeof k === "object") { k._p = this; this.children.push(k); } } }
    prepend(...kids) { for (const k of kids.reverse()) { if (typeof k === "object") { k._p = this; this.children.unshift(k); } } }
    insertBefore(n) { n._p = this; this.children.unshift(n); }
    replaceChildren(...kids) { this.children = []; this.append(...kids); }
    remove() {}
    closest(s) { return s === ".bui-radio-item" ? this._p || null : null; }
    cloneNode() { const c = new El(this.tagName); c.className = this.className; for (const k of this.children) { const ck = k.cloneNode(); ck._p = c; c.children.push(ck); } return c; }
    querySelector(s) {
      if (s === ".bui-radio-group .bui-radio-item") return this.querySelector(".bui-radio-group")?.querySelector(".bui-radio-item") || null;
      if (s === ".bui-radio-text" || s === ".bui-radio-label") return this.children.find(c => c.className === "bui-radio-label") || null;
      if (s === "[class*=title]") return this.children.find(c => c.className === "title") || null;
      const cls = s.startsWith(".") ? s.slice(1) : "";
      const q = [...this.children];
      while (q.length) { const n = q.shift(); if (cls ? n.className === cls : n.tagName === s) return n; q.push(...(n.children || [])); }
      return null;
    }
    querySelectorAll(s) {
      if (s === "[data-btr-setting]") { const out = []; const w = n => { if (n.dataset?.btrSetting) out.push(n); for (const c of n.children || []) w(c); }; w(this); return out; }
      return [];
    }
  }
  const titleEl = new El("div"); titleEl.className = "title";
  const groupEl = new El("div"); groupEl.className = "bui-radio-group";
  const itemEl = new El("label"); itemEl.className = "bui-radio-item";
  const capEl = new El("span"); capEl.className = "bui-radio-label";
  itemEl.append(new El("input"), capEl); groupEl.append(itemEl);
  const tpl = new El("div"); tpl.append(titleEl, groupEl);
  const target = new El("div");
  target.querySelector = s => s === ":scope > .bpx-player-ctrl-setting-aspect" ? tpl : El.prototype.querySelector.call(target, s);

  const vodCtx = vm.createContext({
    __BTR_MAC_VERSION__: "2026.12.3.1",
    location: { origin: "https://bilipc.bilibili.com", pathname: "/player.html" },
    document: { documentElement: new El("html"), head: new El("head"), createElement: t => new El(t), querySelector: s => s === ".bpx-player-ctrl-setting-menu-right" ? target : null },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    performance: { timeOrigin: 0, now: () => 0 }, innerWidth: 800, innerHeight: 600,
    MutationObserver: class { observe() {} disconnect() {} }, requestAnimationFrame: fn => fn(),
    setTimeout, clearTimeout, HTMLInputElement: El, addEventListener() {}, removeEventListener() {}, postMessage() {},
    __BTR_DESKTOP__: { version: "2026.11.15.1-d1", getSettings: () => ({ enabled: true, mode: "mainland", concurrency: 8, autoConcurrency: true }), onSettings: () => () => {} },
    __BTR_DIAGNOSTIC_REPORT__: { render: d => { capturedVod = d; return "ok"; } },
    __biliThreadRipperDebug: { report: () => "{}", getStats: () => ({}) }
  });
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/player-settings.js"), "utf8"), vodCtx);
  const copyVod = target.children[0].querySelectorAll("[data-btr-setting]").find(i => i.dataset.btrSetting === "diagnostics" && i.value === "copy");
  copyVod.checked = true;
  for (const fn of target.children[0].listeners.change || []) fn({ target: copyVod });
  await new Promise(r => setImmediate(r));
  assert.equal(capturedVod?.btr?.version, "2026.12.3.1 (base 2026.11.15.1-d1)");

  const created = [];
  const liveCtx = vm.createContext({
    __BTR_MAC_VERSION__: "2026.12.3.1", __BTR_TEST_ALLOW_LIVE__: true,
    location: { origin: "https://live.bilibili.com", hostname: "live.bilibili.com", pathname: "/123" },
    document: { documentElement: new El("html"), head: new El("head"), createElement: t => { const e = new El(t); created.push(e); return e; }, querySelector: () => null },
    navigator: { clipboard: { writeText: () => Promise.resolve() } },
    localStorage: { getItem: () => null, setItem() {} },
    performance: { timeOrigin: 0, now: () => 0 }, innerWidth: 800, innerHeight: 600,
    MutationObserver: class { observe() {} disconnect() {} },
    setInterval: () => 1, clearInterval() {}, setTimeout, clearTimeout, addEventListener() {}, postMessage() {},
    __BTR_DIAGNOSTIC_REPORT__: { render: d => { capturedLive = d; return "ok"; } },
    __biliThreadRipperLiveDebug: { getStats: () => ({ version: "2026.11.15.1-d1" }) }
  });
  liveCtx.globalThis = liveCtx;
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../src/live-ui.js"), "utf8"), liveCtx);
  const copyBtn = created.find(e => e.className === "btr-live-copy");
  for (const fn of copyBtn.listeners.click || []) fn({ stopPropagation() {} });
  await new Promise(r => setImmediate(r));
  assert.equal(capturedLive?.btr?.version, "2026.12.3.1 (base 2026.11.15.1-d1)");
});

test("the desktop diagnostics do not mark the compatibility mode as a changed setting", () => {
  const vm = require("node:vm");
  const ctx = vm.createContext({ console });
  ctx.globalThis = ctx;
  vm.runInContext(fs.readFileSync(path.join(__dirname, "../shared/diagnostic-report.js"), "utf8"), ctx);
  const takeoverLine = host => ctx.__BTR_DIAGNOSTIC_REPORT__.render({ capturedAt: 0, timeOrigin: 0, now: 0, btr: { version: "x", host }, settings: { enabled: true, takeover: "compat" } })
    .split("\n").find(line => /^\s*takeover\b/.test(line));
  assert.match(takeoverLine("desktop"), /compat$/);
  assert.match(takeoverLine("userscript"), /compat \*$/, "the browser version's default stays full");
});
