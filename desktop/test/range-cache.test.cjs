"use strict";
const { test } = require("node:test"), assert = require("node:assert/strict"), fs = require("node:fs"), path = require("node:path"), vm = require("node:vm");
const SHARED = path.join(__dirname, "../shared");

function setup() {
  const peerCalls = [];
  let networkRequests = 0;
  const video = {
    currentTime: 0, buffered: { length: 0 }, readyState: 4, videoWidth: 1920, videoHeight: 1080,
    requestVideoFrameCallback() { return 0; }, cancelVideoFrameCallback() {}, addEventListener() {}
  };
  const dash = {
    getVideoElement: () => video,
    on() {}, off() {}, getQualityFor: () => 80,
    setUseNC(value) { peerCalls.push(["nc", value]); },
    setUseP2P(value) { peerCalls.push(["p2p", value]); }
  };
  const wrapper = {
    getCorePlayer: () => dash, fire() {}, getQualityChangedData: () => ({}),
    components: { ncDisableStrategy: { isUseNC: true, isUseP2P: false } }
  };
  const context = {
    URL, AbortController, DOMException, Headers, Response, Request, Event, ProgressEvent: Event,
    Promise, Uint8Array, setTimeout, clearTimeout, queueMicrotask, performance, console,
    location: { href: "https://bilipc.bilibili.com/player.html" },
    player: { __core: () => wrapper, getQuality: () => ({ nowQ: 80, newQ: 80, realQ: 80 }) },
    XMLHttpRequest: class { open() {} send() {} abort() {} setRequestHeader() {} getResponseHeader() { return null; } getAllResponseHeaders() { return ""; } },
    fetch: async (_url, init = {}) => {
      networkRequests += 1;
      const range = /bytes=(\d+)-(\d+)/.exec(new Headers(init.headers || {}).get("range") || "");
      const start = Number(range[1]), end = Number(range[2]), bytes = new Uint8Array(end - start + 1);
      for (let i = 0; i < bytes.length; i++) bytes[i] = (start + i) % 251;
      return new Response(bytes, { status: 206, headers: { "Content-Range": `bytes ${start}-${end}/4194304`, "Content-Length": String(bytes.length) } });
    }
  };
  context.globalThis = context;
  for (const file of ["range-core.js", "cdn-resolver.js", "idm-downloader.js", "native-range-transport.js"]) {
    vm.runInContext(fs.readFileSync(path.join(SHARED, file), "utf8"), vm.createContext(context), { filename: file });
  }
  const url = "https://upos-sz-mirrorali.bilivideo.com/upgcxcode/00/00/1/123-1-30080.m4s?deadline=9";
  const transport = context.__BILI_NATIVE_RANGE_PLAYER_FACTORY__.createNativePlayer({
    container: { querySelector: () => video },
    playinfo: { data: { dash: { video: [{ id: 80, baseUrl: url, mimeType: "video/mp4" }], audio: [] } } },
    getSettings: () => ({ enabled: true, mode: "mainland", concurrency: 4, autoConcurrency: false })
  });
  return { context, transport, peerCalls, getNetworkRequests: () => networkRequests, url };
}

test("native-range-transport caches delivered ranges across hosts/paths and disables NC/P2P while attached", async () => {
  const { context, transport, peerCalls, getNetworkRequests, url } = setup();
  const fetchRange = async (targetUrl, start, end) => {
    const res = await context.fetch(targetUrl, { headers: { Range: `bytes=${start}-${end}` } });
    const bytes = new Uint8Array(await res.arrayBuffer());
    assert.equal(bytes.length, end - start + 1);
    assert.ok(bytes.every((v, i) => v === (start + i) % 251));
    return bytes;
  };
  await fetchRange(url, 0, 131071);
  const afterFirst = getNetworkRequests();
  assert.ok(afterFirst > 0);
  assert.deepEqual(peerCalls.slice(0, 2), [["nc", false], ["p2p", false]]);
  assert.equal(transport.getDebug().peerLoading, "off, Bilibili had NC true P2P false");

  // Repeat same range on another host and /v1/resource prefix: 0 network requests.
  const altHost = "https://xy1.mcdn.bilivideo.cn:4483/v1/resource/upgcxcode/00/00/1/123-1-30080.m4s?e=1";
  await fetchRange(altHost, 0, 131071);
  assert.equal(getNetworkRequests(), afterFirst, "cross-host prefix repeat hits memory cache");
  assert.equal(transport.getDebug().memoryRanges, 1);
  assert.equal(transport.getDebug().memoryRangeBytes, 131072);

  // Overlapping tail adds only uncovered bytes; combined range reads from memory.
  await fetchRange(url, 65536, 262143);
  const afterOverlap = getNetworkRequests();
  assert.ok(afterOverlap > afterFirst);
  assert.equal(transport.getDebug().memoryBytes, 262144);
  await fetchRange(url, 0, 262143);
  assert.equal(getNetworkRequests(), afterOverlap);
  assert.equal(transport.getDebug().memoryRanges, 2);

  // Uncached tail triggers network.
  await fetchRange(url, 0, 327679);
  assert.ok(getNetworkRequests() > afterOverlap);

  // Destroying clears memory and restores NC/P2P to Bilibili's original choice.
  transport.destroy();
  assert.equal(transport.getDebug().memoryBytes, 0);
  assert.deepEqual(peerCalls.slice(-2), [["nc", true], ["p2p", false]]);
});
