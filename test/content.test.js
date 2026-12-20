import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

test("startup waits for site policy and storage changes update site layouts", async () => {
  const errors = [];
  const context = { URL, console: { error: (...args) => errors.push(args) } };
  context.globalThis = context;
  vm.runInNewContext(await readFile(new URL("../src/content/core.js", import.meta.url), "utf8"), context);
  const core = context.RosewashCore;
  const applied = [];
  let refreshes = 0;
  const bannerStates = [];
  context.RosewashBanners = { createController: () => ({
    setEnabled: (enabled) => bannerStates.push(enabled), disconnect() {}
  }) };
  const attributes = new Set();
  const properties = new Map();
  const root = {
    hasAttribute: (name) => attributes.has(name),
    toggleAttribute: (name, on) => on ? attributes.add(name) : attributes.delete(name),
    style: {
      setProperty: (name, value) => properties.set(name, value),
      removeProperty: (name) => properties.delete(name)
    }
  };
  const events = {};
  context.document = {
    documentElement: root,
    addEventListener: (name, fn) => { events[name] = fn; },
    dispatchEvent() {}
  };
  context.window = {
    location: { hostname: "x.com" },
    matchMedia: () => ({ matches: false, addEventListener() {} }),
    addEventListener() {}
  };
  context.window.top = context.window;
  context.CustomEvent = class {};
  context.RosewashCore = { ...core, createEngine: () => ({
    apply: (settings) => applied.push(settings), refresh() { refreshes++; }, stats: () => ({})
  }) };
  let releaseStorage;
  let storageChanged;
  let messageReceived;
  let pendingRead;
  const sent = [];
  let raw = { defaultEnabled: false, xCompactLayout: true, xAutoExpandReplies: true, xHideAds: true, hideTopBanners: true };
  const initialRead = new Promise((resolve) => { releaseStorage = resolve; });
  let loaded = false;
  context.chrome = {
    runtime: {
      id: "test",
      getURL: (path) => `chrome-extension://test/${path}`,
      sendMessage: async (message) => { sent.push(message); },
      onMessage: { addListener: (fn) => { messageReceived = fn; } }
    },
    storage: {
      sync: { get: () => pendingRead || (loaded ? Promise.resolve(raw) : initialRead) },
      onChanged: { addListener: (fn) => { storageChanged = fn; } }
    }
  };
  vm.runInNewContext(await readFile(new URL("../src/content/content.js", import.meta.url), "utf8"), context);
  events.DOMContentLoaded();
  assert.equal(applied.length, 0);
  assert.equal(attributes.size, 0);
  loaded = true;
  releaseStorage(raw);
  await new Promise(setImmediate);
  assert.equal(applied.length, 1);
  assert.equal(applied[0].defaultEnabled, false);
  assert.equal(bannerStates.at(-1), true);
  assert.equal(attributes.has("data-rosewash-x-compact"), false);
  assert.equal(attributes.has("data-rosewash-x-expand-replies"), false);
  assert.equal(attributes.has("data-rosewash-x-hide-ads"), true);
  raw = { ...raw, enabledHosts: ["x.com"], xSingleColumnWidth: 680 };
  storageChanged({ enabledHosts: { newValue: ["x.com"] } }, "sync");
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-x-compact"), true);
  assert.equal(attributes.has("data-rosewash-x-expand-replies"), true);
  assert.equal(properties.get("--rosewash-x-single"), "680px");
  raw = { ...raw, xAutoExpandReplies: false };
  storageChanged({ xAutoExpandReplies: { newValue: false } }, "sync");
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-x-expand-replies"), false);
  raw = { ...raw, xAutoExpandReplies: true };
  storageChanged({ xAutoExpandReplies: { newValue: true } }, "sync");
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-x-expand-replies"), true);
  raw = { ...raw, disabledHosts: ["x.com"] };
  storageChanged({ disabledHosts: { newValue: ["x.com"] } }, "sync");
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-x-compact"), false);
  assert.equal(attributes.has("data-rosewash-x-expand-replies"), false);
  assert.equal(attributes.has("data-rosewash-x-hide-ads"), true);
  assert.equal(properties.has("--rosewash-x-single"), false);
  assert.equal(bannerStates.at(-1), true); // Global cleanup is independent of site theme rules.

  for (const change of [
    { xHideAds: false },
    { xHideAds: true, enabled: false }
  ]) {
    raw = { ...raw, ...change };
    storageChanged(Object.fromEntries(Object.entries(change).map(([key, newValue]) => [key, { newValue }])), "sync");
    await new Promise(setImmediate);
    assert.equal(attributes.has("data-rosewash-x-hide-ads"), false);
  }

  raw = { ...raw, hideTopBanners: false, enabled: true };
  storageChanged({ hideTopBanners: { newValue: false } }, "sync");
  await new Promise(setImmediate);
  assert.equal(bannerStates.at(-1), false);
  assert.equal(attributes.has("data-rosewash-x-hide-ads"), true);

  // A notification reads current storage, even if a delayed sender includes an old snapshot.
  let releaseOldRead;
  pendingRead = new Promise((resolve) => { releaseOldRead = resolve; });
  storageChanged({ disabledHosts: { newValue: ["x.com"] } }, "sync");
  const outdated = raw;
  const latest = { ...raw, disabledHosts: [], enabledHosts: ["x.com"], xSingleColumnWidth: 760 };
  raw = latest;
  pendingRead = Promise.resolve(raw);
  let response;
  assert.equal(messageReceived({ type: "rosewash:settings-updated", settings: outdated }, {}, (value) => {
    response = value;
  }), true);
  assert.equal(response, undefined);
  await new Promise(setImmediate);
  assert.equal(response.ok, true);
  assert.equal(attributes.has("data-rosewash-x-compact"), true);
  assert.equal(properties.get("--rosewash-x-single"), "760px");
  releaseOldRead(outdated);
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-x-compact"), true);
  assert.equal(applied.at(-1).disabledHosts.length, 0);

  // A storage outage must not permanently disconnect a live content script.
  pendingRead = Promise.reject(new Error("Storage temporarily unavailable"));
  const reapply = () => new Promise((resolve) => {
    messageReceived({ type: "rosewash:reapply" }, {}, resolve);
  });
  assert.equal((await reapply()).ok, false);
  assert.equal(errors.length, 1);
  const beforeRecovery = refreshes;
  pendingRead = Promise.resolve(latest);
  assert.equal((await reapply()).ok, true);
  assert.equal(refreshes, beforeRecovery + 1);
  assert.equal(applied.at(-1).xSingleColumnWidth, 760);

  // The arXiv overlay follows site/global policy independently of color tinting.
  context.window.location.hostname = "arxiv.org";
  raw = { ...raw, defaultEnabled: true, arxivLayout: true, arxivColumnWidth: 720, colorOverridesEnabled: false };
  pendingRead = Promise.resolve(raw);
  storageChanged({ arxivLayout: { newValue: true } }, "sync");
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-arxiv-layout"), true);
  assert.equal(attributes.has("data-rosewash-x-hide-ads"), false);
  assert.equal(properties.get("--rosewash-arxiv-column"), "720px");
  for (const change of [
    { arxivLayout: false },
    { arxivLayout: true, disabledHosts: ["arxiv.org"] },
    { disabledHosts: [], enabled: false }
  ]) {
    raw = { ...raw, ...change };
    pendingRead = Promise.resolve(raw);
    storageChanged(Object.fromEntries(Object.entries(change).map(([key, newValue]) => [key, { newValue }])), "sync");
    await new Promise(setImmediate);
    assert.equal(attributes.has("data-rosewash-arxiv-layout"), false);
    assert.equal(properties.has("--rosewash-arxiv-column"), false);
  }
  context.window.location.hostname = "www.youtube.com";
  // The YouTube grid stays available when its palette tinting is blocked.
  raw = { ...raw, enabled: true, disabledHosts: ["youtube.com"], youtubeLayout: true };
  pendingRead = Promise.resolve(raw);
  storageChanged({ youtubeLayout: { newValue: true } }, "sync");
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-youtube-layout"), true);
  for (const change of [
    { youtubeLayout: false },
    { youtubeLayout: true, enabled: false }
  ]) {
    raw = { ...raw, ...change };
    pendingRead = Promise.resolve(raw);
    storageChanged(Object.fromEntries(Object.entries(change).map(([key, newValue]) => [key, { newValue }])), "sync");
    await new Promise(setImmediate);
    assert.equal(attributes.has("data-rosewash-youtube-layout"), false);
  }
  context.window.location.hostname = "x.com";
  raw = latest;

  // Overlapping storage reads must also finish in change order, not read order.
  pendingRead = new Promise((resolve) => { releaseOldRead = resolve; });
  storageChanged({ enabledHosts: { newValue: [] } }, "sync");
  raw = { ...raw, disabledHosts: ["x.com"] };
  pendingRead = Promise.resolve(raw);
  storageChanged({ disabledHosts: { newValue: ["x.com"] } }, "sync");
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-x-compact"), false);
  releaseOldRead(latest);
  await new Promise(setImmediate);
  assert.equal(attributes.has("data-rosewash-x-compact"), false);
  assert.equal(sent.length, 0);

  // A preview frame owns its layout even when the extension reapplies its theme.
  context.window.top = {};
  context.window.location.hostname = "";
  attributes.add("data-rosewash-x-compact");
  attributes.add("data-rosewash-arxiv-layout");
  properties.set("--rosewash-x-single", "680px");
  const count = applied.length;
  events.visibilitychange();
  assert.equal(applied.length, count + 1);
  assert.ok(attributes.has("data-rosewash-x-compact"));
  assert.ok(attributes.has("data-rosewash-arxiv-layout"));
  assert.equal(properties.get("--rosewash-x-single"), "680px");
});

test("Firefox top frames wake the background when the system scheme changes", async () => {
  const context = { URL, console };
  context.RosewashBanners = { createController: () => ({ setEnabled() {}, disconnect() {} }) };
  context.globalThis = context;
  vm.runInNewContext(await readFile(new URL("../src/content/core.js", import.meta.url), "utf8"), context);
  const core = context.RosewashCore;
  const sent = [];
  const schemeListeners = [];
  context.document = {
    documentElement: {
      hasAttribute: () => false,
      toggleAttribute() {},
      removeAttribute() {},
      style: { setProperty() {}, removeProperty() {} }
    },
    addEventListener() {},
    dispatchEvent() {}
  };
  context.window = {
    location: { hostname: "example.com" },
    matchMedia: () => ({
      matches: false,
      addEventListener: (name, fn) => { if (name === "change") schemeListeners.push(fn); },
      removeEventListener() {}
    }),
    addEventListener() {}
  };
  context.window.top = context.window;
  context.CustomEvent = class {};
  context.RosewashCore = { ...core, createEngine: () => ({
    apply() {}, refresh() {}, stats: () => ({}), disconnect() {}
  }) };
  context.chrome = {
    runtime: {
      id: "test",
      getURL: (path) => `moz-extension://test/${path}`,
      sendMessage: async (message) => { sent.push(structuredClone(message)); },
      onMessage: { addListener() {} }
    },
    storage: {
      sync: { get: async () => ({}) },
      onChanged: { addListener() {} }
    }
  };
  vm.runInNewContext(await readFile(new URL("../src/content/content.js", import.meta.url), "utf8"), context);
  for (const listener of schemeListeners) listener();
  await new Promise(setImmediate);
  assert.deepEqual(sent, [{ type: "rosewash:color-scheme-changed" }]);
});
