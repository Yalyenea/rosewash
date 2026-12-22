import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const coreSource = await readFile(new URL("../src/content/core.js", import.meta.url), "utf8");
const backgroundSource = await readFile(new URL("../src/background/background.js", import.meta.url), "utf8");
const flush = () => new Promise(setImmediate);

function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

function background({ url = "https://x.com/home", incognito = false, messageError = false, beforeSet, notify,
  firefox = false, commands = true, theme = firefox, prefersDark = false, beforeIcon, iconError } = {}) {
  const writes = [];
  const messages = [];
  const errors = [];
  let stored = {};
  let commandListener;
  let messageListener;
  let writeAttempts = 0;
  const icons = [];
  const reads = [];
  let tabUpdated;
  let storageChanged;
  const extensionUrl = `${firefox ? "moz-extension" : "chrome-extension"}://test/`;
  const context = { URL, console: { error: (...args) => errors.push(args) } };
  const themeCalls = [];
  let dark = prefersDark;
  if (theme) context.matchMedia = () => ({ matches: dark });
  context.globalThis = context;
  context.importScripts = () => vm.runInNewContext(coreSource, context);
  if (firefox) {
    vm.runInNewContext(coreSource, context);
    delete context.importScripts;
  }
  context.chrome = {
    runtime: {
      id: "test",
      getURL: (path) => extensionUrl + path,
      onMessage: { addListener: (fn) => { messageListener = fn; } },
      onStartup: { addListener() {} },
      onInstalled: { addListener() {} }
    },
    action: { setIcon(details, callback) {
      icons.push(structuredClone(details));
      const complete = Promise.resolve(beforeIcon?.()).then(() => {
        const message = typeof iconError === "function" ? iconError(details) : iconError;
        let checked = false;
        Object.defineProperty(context.chrome.runtime, "lastError", {
          configurable: true,
          get() { checked = true; return message ? { message } : undefined; }
        });
        try {
          callback?.();
          if (message && !checked) errors.push([`Unchecked runtime.lastError: ${message}`]);
        } finally {
          delete context.chrome.runtime.lastError;
        }
      });
      // Chromium's path-loading binding can fulfill the Promise while leaving
      // the native lastError unchecked. Model that boundary, not just rejection.
      return callback ? undefined : complete;
    } },
    ...(commands && { commands: { onCommand: { addListener: (fn) => { commandListener = fn; } } } }),
    tabs: {
      onUpdated: { addListener: (fn) => { tabUpdated = fn; } },
      query: async () => [{ id: 1, url, incognito }],
      get: async (id) => {
        if (id !== 1) throw new Error("Tab not found");
        return { id, url, incognito };
      },
      sendMessage: async (tabId, message) => {
        messages.push({ tabId, message: structuredClone(message) });
        if (messageError) throw new Error("No receiver");
        if (notify) await notify();
        return { ok: true };
      }
    },
    storage: { onChanged: { addListener: (fn) => { storageChanged = fn; } }, sync: {
      get: async (keys) => { reads.push(keys); return structuredClone(stored); },
      set: async (next) => {
        await flush();
        if (beforeSet) await beforeSet(++writeAttempts);
        stored = { ...stored, ...structuredClone(next) };
        writes.push(structuredClone(stored));
      },
      remove: async (keys) => { for (const key of keys) delete stored[key]; }
    } }
  };
  if (theme) {
    context.chrome.theme = {
      update: async (value) => { themeCalls.push({ update: structuredClone(value) }); },
      reset: async () => { themeCalls.push({ reset: true }); }
    };
  }
  vm.runInNewContext(backgroundSource, context);
  const sender = { id: "test", url: extensionUrl + "popup.html" };
  return {
    writes, messages, errors, icons, reads, themeCalls,
    setPrefersDark: (value) => { dark = value; },
    command: (tab, name = "toggle-current-site") => commandListener(name, tab),
    tabUpdated: (tab, changeInfo) => tabUpdated(tab.id, changeInfo, tab),
    storageChanged: (changes = { disabledHosts: {} }) => storageChanged(changes, "sync"),
    store: (next) => { stored = structuredClone(next); },
    receiveFrom: (message, from) => new Promise((resolve) => {
      if (!messageListener(message, from, resolve)) resolve(null);
    }),
    receive: (message, sendResponse) => messageListener(message, sender, sendResponse),
    send: (message) => new Promise((resolve) => messageListener(message, sender, resolve)),
    done: () => vm.runInNewContext("settingsQueue", context)
  };
}

function edit(settings, baseline = {}) {
  return { type: "rosewash:edit-settings", baseline, settings };
}

test("shortcut persists each rapid toggle and notifies the command's tab without snapshots", async () => {
  const runtime = background();
  const tab = { id: 7, url: "https://www.zhihu.com/question/123" };
  runtime.command(tab);
  runtime.command(tab);
  await runtime.done();
  assert.equal(runtime.writes.length, 2);
  assert.deepEqual(runtime.writes.map((settings) => settings.disabledHosts), [["www.zhihu.com"], []]);
  assert.deepEqual(runtime.writes[1].enabledHosts, ["www.zhihu.com"]);
  assert.deepEqual(runtime.messages, [
    { tabId: 7, message: { type: "rosewash:settings-updated" } },
    { tabId: 7, message: { type: "rosewash:settings-updated" } }
  ]);
});

test("Firefox event pages load without importScripts and accept settings from moz-extension pages", async () => {
  const runtime = background({ firefox: true });
  const response = await runtime.send(edit({ appearance: "dark" }));
  assert.equal(response.ok, true);
  assert.equal(response.settings.appearance, "dark");
  runtime.command({ id: 7, url: "https://www.zhihu.com/question/123" });
  await runtime.done();
  assert.deepEqual(runtime.writes.at(-1).disabledHosts, ["www.zhihu.com"]);
});

test("Firefox Android saves settings without commands or theme APIs", async () => {
  const runtime = background({ firefox: true, commands: false, theme: false });
  const response = await runtime.send(edit({ appearance: "dark" }));
  assert.equal(response.ok, true);
  assert.equal(runtime.writes.at(-1).appearance, "dark");
  await flush();
  assert.deepEqual(runtime.messages, [{ tabId: 1, message: { type: "rosewash:settings-updated" } }]);
});

test("shortcut ignores protected pages", async () => {
  const runtime = background({ url: "chrome://extensions/" });
  runtime.command();
  await runtime.done();
  assert.equal(runtime.writes.length, 0);
  assert.equal(runtime.messages.length, 0);
});

test("private site shortcuts, popup rules and picker saves leave no browsing data in storage", async () => {
  const url = "https://private.example/visited";
  const runtime = background({ url, incognito: true });
  const tab = { id: 1, url, incognito: true };
  runtime.command(tab);
  runtime.command();
  await runtime.done();
  for (const feature of ["theme", "fonts"]) {
    const response = await runtime.send({
      type: "rosewash:set-host-policy", tabId: 1, host: "private.example", feature, policy: "off", incognito: false
    });
    assert.equal(response.ok, false);
  }
  const saved = await runtime.receiveFrom({ type: "rosewash:ignore-element", selector: "#profile" },
    { id: "test", tab, frameId: 0, url });
  assert.equal(saved.ok, false);
  assert.equal(runtime.writes.length, 0);
  assert.equal(runtime.messages.length, 0);
});

test("site edits stay bound to the original tab and host when tabs close or navigate", async () => {
  const runtime = background();
  for (const [tabId, host] of [[2, "x.com"], [1, "previous.example"]]) {
    const result = await runtime.send({ type: "rosewash:set-host-policy", host, tabId, feature: "theme", policy: "off" });
    assert.equal(result.ok, false);
  }
  assert.equal(runtime.writes.length, 0);
});

test("only regular Settings can edit host lists or picker rules through the general settings message", async () => {
  const runtime = background();
  const editRules = edit({ disabledHosts: ["manual.example"], ignoredElements: { "manual.example": ["#card"] } });
  assert.equal((await runtime.send(editRules)).ok, false);
  const sender = { id: "test", url: "chrome-extension://test/options.html#sites", tab: { id: 5, incognito: true } };
  assert.equal((await runtime.receiveFrom(editRules, sender)).ok, false);
  assert.equal(runtime.writes.length, 0);
  sender.tab.incognito = false;
  assert.equal((await runtime.receiveFrom(editRules, sender)).ok, true);
  assert.deepEqual(runtime.writes[0].disabledHosts, ["manual.example"]);
  assert.deepEqual(runtime.writes[0]["ignored:manual.example"], ["#card"]);
});

test("shortcut toggles local files and updates the toolbar icon", async () => {
  const url = "file:///tmp/page.html";
  const runtime = background({ url });
  runtime.store({ disabledHosts: ["other.com"], fontDisabledHosts: [] });
  for (const [expected, icon] of [[true, "-off"], [false, ""]]) {
    runtime.command();
    await runtime.done();
    assert.equal(runtime.writes.at(-1).disabledHosts.includes("file://"), expected);
    assert.equal(runtime.writes.at(-1).disabledHosts.includes("other.com"), true);
    assert.deepEqual(runtime.writes.at(-1).fontDisabledHosts, []);
    runtime.storageChanged();
    await flush();
    await flush();
    assert.equal(runtime.icons.at(-1).path[16], `/icons/icon${icon}-16.png`);
  }
  assert.deepEqual(runtime.writes.at(-1).enabledHosts, ["file://"]);
  assert.equal(runtime.messages.length, 2);
});

test("a tab without a content script still retains its shortcut preference", async () => {
  const runtime = background({ messageError: true });
  runtime.command();
  await runtime.done();
  assert.deepEqual(runtime.writes[0].disabledHosts, ["x.com"]);
});

test("accepted popup saves finish in order after the sender closes without consuming replies", async () => {
  const firstWrite = deferred();
  const runtime = background({ beforeSet: (attempt) => attempt === 1 ? firstWrite.promise : undefined });
  // A closed popup has no receiver for the callback's return value or response.
  const closedPopupResponse = () => {};
  assert.equal(runtime.receive(edit({ appearance: "dark" }), closedPopupResponse), true);
  assert.equal(runtime.receive(edit({ xCompactLayout: true }), closedPopupResponse), true);
  await flush();
  assert.equal(runtime.writes.length, 0);
  firstWrite.resolve();
  await runtime.done();
  assert.equal(runtime.writes.length, 2);
  assert.equal(runtime.writes[0].appearance, "dark");
  assert.equal(runtime.writes[0].xCompactLayout, false);
  assert.equal(runtime.writes[1].appearance, "dark");
  assert.equal(runtime.writes[1].xCompactLayout, true);
});

test("unanswered tab notifications do not delay another save or its acknowledgement", async () => {
  const notification = deferred();
  const runtime = background({ notify: () => notification.promise });
  const first = await runtime.send(edit({ appearance: "dark" }));
  assert.equal(first.ok, true);
  await flush();
  assert.equal(runtime.messages.length, 1);
  const second = await runtime.send(edit({ xCompactLayout: true }));
  assert.equal(second.ok, true);
  assert.equal(runtime.writes.length, 2);
  assert.equal(second.settings.appearance, "dark");
  assert.equal(second.settings.xCompactLayout, true);
  notification.resolve();
  await flush();
});

test("popup edits and shortcuts share a queue and preserve each other's settings", async () => {
  const runtime = background();
  const popupSave = runtime.send(edit({ appearance: "dark" }));
  runtime.command({ id: 7, url: "https://x.com/home" });
  const nextPopupSave = runtime.send(edit({ xSingleColumnWidth: 680 }));
  await runtime.done();
  assert.equal((await popupSave).ok, true);
  assert.equal((await nextPopupSave).ok, true);
  assert.equal(runtime.writes.length, 3);
  assert.equal(runtime.writes[0].appearance, "dark");
  assert.deepEqual(runtime.writes[1].disabledHosts, ["x.com"]);
  assert.equal(runtime.writes[1].appearance, "dark");
  assert.deepEqual(runtime.writes[2].disabledHosts, ["x.com"]);
  assert.equal(runtime.writes[2].appearance, "dark");
  assert.equal(runtime.writes[2].xSingleColumnWidth, 680);
});

test("a failed save responds with its error and does not block the next save", async () => {
  const runtime = background({ beforeSet: (attempt) => {
    if (attempt === 1) throw new Error("Storage write failed");
  } });
  const failed = runtime.send(edit({ appearance: "dark" }));
  const next = runtime.send(edit({ xCompactLayout: true }));
  assert.deepEqual(structuredClone(await failed), { ok: false, error: "Storage write failed" });
  const response = await next;
  await runtime.done();
  assert.equal(response.ok, true);
  assert.equal(runtime.writes.length, 1);
  assert.equal(runtime.writes[0].appearance, "auto");
  assert.equal(runtime.writes[0].xCompactLayout, true);
  assert.equal(runtime.errors.length, 1);
  assert.equal(runtime.messages.length, 1);
});

test("global shortcut pauses and resumes Rosewash and notifies every tab", async () => {
  const runtime = background();
  runtime.command(undefined, "toggle-enabled");
  runtime.command(undefined, "toggle-enabled");
  await runtime.done();
  assert.deepEqual(runtime.writes.map((settings) => settings.enabled), [false, true]);
  await flush();
  assert.equal(runtime.messages.length, 2);
});

test("popup Refresh reapplies only the tab it was opened on", async () => {
  const runtime = background();
  assert.equal((await runtime.send({ type: "rosewash:reapply", tabId: 9 })).ok, true);
  await flush();
  assert.deepEqual(runtime.messages, [{ tabId: 9, message: { type: "rosewash:reapply" } }]);
  const unavailable = background({ messageError: true });
  assert.equal((await unavailable.send({ type: "rosewash:reapply", tabId: 9 })).ok, false);
});

test("picker saves take the site from the sender's top-frame tab", async () => {
  const runtime = background();
  const tab = { id: 4, url: "https://news.example.com/story" };
  const selector = "#comments > div.card";
  const saved = await runtime.receiveFrom({ type: "rosewash:ignore-element", selector, host: "evil.com" },
    { id: "test", tab, frameId: 0, url: tab.url });
  assert.equal(saved.ok, true);
  assert.deepEqual(runtime.writes.at(-1)["ignored:news.example.com"], [selector]);
  assert.equal(runtime.writes.at(-1).ignoredElements, undefined);
  const rejected = await runtime.receiveFrom({ type: "rosewash:ignore-element", selector: "x".repeat(301) },
    { id: "test", tab, frameId: 0, url: tab.url });
  assert.equal(rejected.ok, false);
  assert.match(rejected.error, /300 characters/);
  for (const sender of [{ id: "test", tab, frameId: 3 }, { id: "other", tab, frameId: 0 }]) {
    assert.equal(await runtime.receiveFrom({ type: "rosewash:ignore-element", selector: "p" }, sender), null);
  }
  assert.equal(runtime.writes.length, 1);
});

test("Firefox keeps the browser frame on the resolved palette", async () => {
  const runtime = background({ firefox: true, prefersDark: true });
  runtime.store({ appearance: "dark" });
  runtime.storageChanged();
  await flush();
  const darkTheme = runtime.themeCalls.at(-1).update;
  assert.equal(darkTheme.colors.frame, "#232136");
  assert.equal(darkTheme.colors.toolbar, "#232136");
  assert.deepEqual(darkTheme.properties, { color_scheme: "dark", content_color_scheme: "system" });
  runtime.store({ enabled: false });
  runtime.storageChanged();
  await flush();
  assert.deepEqual(runtime.themeCalls.at(-1), { reset: true });
  runtime.store({ presetLight: "light", appearance: "light" });
  runtime.storageChanged();
  await flush();
  assert.equal(runtime.themeCalls.length, 2);
  assert.equal(await runtime.receiveFrom(
    { type: "rosewash:color-scheme-changed" }, { id: "other", url: "https://example.com/" }
  ), null);
  await flush();
  assert.equal(runtime.themeCalls.length, 2);
  runtime.store({ presetLight: "rose-pine", appearance: "auto" });
  runtime.setPrefersDark(false);
  assert.equal(await runtime.receiveFrom(
    { type: "rosewash:color-scheme-changed" }, { id: "test", url: "https://example.com/" }
  ), null);
  await flush();
  const lightTheme = runtime.themeCalls.at(-1).update;
  assert.equal(lightTheme.colors.frame, "#faf4ed");
  assert.equal(lightTheme.properties.color_scheme, "light");
  assert.equal(runtime.themeCalls.length, 3);
});

test("Firefox updates the frame when a selected custom palette changes in place", async () => {
  const runtime = background({ firefox: true });
  const id = "custom-00000000-0000-4000-8000-000000000001";
  const colors = { base: "#f0f0f0", surface: "#ffffff", overlay: "#eeeeee", text: "#333333", muted: "#777777", link: "#2266aa" };
  const palette = { label: "Paper", variant: "light", colors, accents: Array(8).fill("#eeeeee") };
  const stored = { presetLight: id, [`palette:${id}`]: palette };
  for (const text of ["#333333", "#226644"]) {
    colors.text = text;
    runtime.store(stored);
    runtime.storageChanged();
    await flush();
    assert.equal(runtime.themeCalls.at(-1).update.colors.tab_text, text);
  }
  assert.equal(runtime.themeCalls.length, 2);
});

test("navigation starts gray and reuses site rules across pages until a policy changes", async () => {
  const manifest = JSON.parse(await readFile(new URL("../manifest.json", import.meta.url), "utf8"));
  for (const [size, path] of Object.entries(manifest.action.default_icon)) {
    assert.equal(path, `icons/icon-off-${size}.png`);
  }
  const runtime = background({ url: "https://example.org/news/" });
  runtime.store({ disabledHosts: ["example.org"] });
  for (const path of ["blog", "news"]) {
    runtime.tabUpdated({ id: 1, url: `https://example.org/${path}/` }, { status: "loading" });
    await flush();
  }
  runtime.storageChanged({ fontDisabledHosts: {} });
  await flush();
  assert.equal(runtime.reads.length, 1);
  assert.deepEqual(runtime.icons.map(icon => icon.path[16]), ["/icons/icon-off-16.png", "/icons/icon-off-16.png"]);
  runtime.store({});
  runtime.storageChanged({ disabledHosts: {} });
  await flush();
  assert.equal(runtime.icons.at(-1).path[16], "/icons/icon-16.png");
});

test("toolbar icon is gray when the tab's site is off, paused, or protected", async () => {
  const runtime = background();
  // Independent font permissions must not mask the site's theme-off indicator.
  runtime.store({ disabledHosts: ["blocked.com"], customFontsEnabled: true, fontDisabledHosts: [] });
  const icon = async (url) => {
    runtime.tabUpdated({ id: 9, url }, { url });
    await flush();
    await flush();
    return runtime.icons.at(-1).path[16];
  };
  assert.equal(await icon("https://example.com/"), "/icons/icon-16.png");
  assert.equal(await icon("https://docs.blocked.com/"), "/icons/icon-off-16.png");
  assert.equal(await icon("chrome://extensions/"), "/icons/icon-off-16.png");
  runtime.store({ enabled: false });
  runtime.storageChanged({ enabled: {} });
  assert.equal(await icon("https://example.com/"), "/icons/icon-off-16.png");
});

test("site policy saves update the toolbar icon while custom fonts stay enabled", async () => {
  const runtime = background();
  runtime.store({ customFontsEnabled: true, fontDisabledHosts: [], fontEnabledHosts: [] });
  for (const [policy, expected] of [["off", "off"], ["on", "on"]]) {
    const response = await runtime.send({
      type: "rosewash:set-host-policy", tabId: 1, host: "x.com", policy, feature: "theme"
    });
    assert.equal(response.ok, true);
    assert.equal(response.settings.customFontsEnabled, true);
    assert.deepEqual(Array.from(response.settings.fontDisabledHosts), []);
    runtime.storageChanged();
    await flush();
    assert.deepEqual(runtime.icons.at(-1), {
      tabId: 1,
      path: Object.fromEntries([16, 32, 48, 128].map((size) =>
        [size, `/icons/icon${expected === "off" ? "-off" : ""}-${size}.png`]))
    });
  }
});

test("a tab closing while its icon loads consumes lastError and other tabs still update", async () => {
  const iconReady = deferred();
  const closed = new Set();
  const runtime = background({
    beforeIcon: () => iconReady.promise,
    iconError: ({ tabId }) => closed.has(tabId) ? `No tab with id: ${tabId}.` : undefined
  });
  runtime.tabUpdated({ id: 7, url: "https://example.com/" }, { status: "loading" });
  await flush();
  assert.equal(runtime.icons.length, 1);
  closed.add(7);
  iconReady.resolve();
  await flush();
  runtime.tabUpdated({ id: 8, url: "https://x.com/" }, { status: "loading" });
  await flush();
  assert.equal(runtime.icons.at(-1).tabId, 8);
  assert.deepEqual(runtime.errors, []);
});

test("unexpected icon failures remain visible without an unchecked callback error", async () => {
  const runtime = background({ iconError: "Failed to decode icon" });
  runtime.tabUpdated({ id: 7, url: "https://example.com/" }, { status: "loading" });
  await flush();
  assert.equal(runtime.errors.length, 1);
  assert.equal(runtime.errors[0][0], "Could not update Rosewash icons:");
  assert.equal(runtime.errors[0][1].message, "Failed to decode icon");
});
