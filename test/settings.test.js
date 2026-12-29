import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
const settle = () => new Promise(setImmediate);
const plain = (value) => JSON.parse(JSON.stringify(value));

test("the global banner switch is off by default and lives in Settings", async () => {
  assert.doesNotMatch(source("popup.html"), /hide-top-banners/);
  const ui = await settingsUI("options");
  assert.equal(ui.element("#hide-top-banners").checked, false);
  ui.element("#hide-top-banners").checked = true;
  await ui.change("#hide-top-banners");
  await ui.done();
  assert.equal(ui.raw().hideTopBanners, true);
  await ui.storage.set({ hideTopBanners: false });
  await settle();
  assert.equal(ui.element("#hide-top-banners").checked, false);
});

test("Settings lists a scoped picker path and removes only that rule", async () => {
  const scoped = "pick: #reader >>> #pane >>> .comment";
  const key = "ignored:example.com";
  const ui = await settingsUI("options", { [key]: ["#legacy", scoped] });
  const site = ui.element("#ignored-list").children[0];
  assert.equal(site.children[0].textContent, "example.com");
  const rows = site.children[1].children;
  assert.deepEqual(rows.map((row) => row.children[0].textContent), ["#legacy", scoped]);
  await rows[1].children[1].emit("click");
  await ui.done();
  assert.deepEqual(ui.raw()[key], ["#legacy"]);
});

test("custom palettes can be copied, edited, switched in the popup and deleted independently", async () => {
  const ui = await settingsUI("options", { presetLight: "github" });
  const submit = () => ui.element("#palette-editor-form").emit("submit", { preventDefault() {} });
  await ui.element("#new-light-palette").emit("click");
  assert.equal(ui.element("#palette-source").value, "github");
  ui.element("#palette-name").value = "Morning";
  const base = ui.element("#palette-color-fields").children[0].children[1].children[1];
  base.value = "#efe";
  await base.emit("input");
  await submit();
  const first = ui.raw().presetLight;
  assert.match(first, /^custom-/);
  assert.equal(ui.raw()[`palette:${first}`].colors.base, "#eeffee");

  await ui.element("#new-light-palette").emit("click");
  assert.equal(ui.element("#palette-source").value, first);
  ui.element("#palette-name").value = "Notebook";
  await submit();
  const second = ui.raw().presetLight;
  assert.notEqual(first, second);
  const customs = ui.element("#custom-light-list");
  assert.equal(customs.children.at(-1), ui.element("#new-light-palette"));
  const cards = () => customs.querySelectorAll(".custom-palette-card");
  assert.equal(cards().length, 2);
  await cards()[0].children[1].emit("click");
  ui.element("#palette-name").value = "Morning paper";
  await submit();
  assert.equal(ui.raw().presetLight, second);
  assert.equal(ui.element("#theme-rail").getAttribute("aria-valuetext"), "Notebook");

  const popup = await settingsUI("popup", ui.raw());
  const light = popup.element("#preset-light");
  assert.deepEqual(light.children.map(group => group.label), ["Built-in", "Custom"]);
  assert.deepEqual(light.children[1].children.map(option => option.text), ["Morning paper", "Notebook"]);
  assert.equal(popup.element("#preset-dark").children.length, 1);
  light.value = first;
  await popup.change("#preset-light");
  assert.equal(popup.raw().presetLight, first);

  await cards()[1].children[1].emit("click");
  await ui.element("#palette-delete").emit("click");
  await submit();
  assert.equal(ui.raw().presetLight, "rose-pine");
  assert.equal(ui.raw()[`palette:${second}`], undefined);
  assert.equal(ui.raw()[`palette:${first}`].label, "Morning paper");
});
function deferred() {
  let resolve;
  const promise = new Promise((done) => { resolve = done; });
  return { promise, resolve };
}

async function settingsUI(page, initial = {}, browser = "chrome", fontList = [], url = "https://example.com/", incognito = false) {
  const elements = new Map();
  const radios = [];
  class Element {
    constructor() {
      this.value = "";
      this._checked = false;
      this.disabled = false;
      this.validity = { valid: true };
      this.options = [];
      this.children = [];
      this.dataset = {};
      this.attributes = {};
      this.listeners = {};
      this.style = { setProperty() {} };
      this.classList = { toggle() {}, remove() {} };
    }
    get checked() { return this._checked; }
    set checked(value) {
      if (value && radios.includes(this)) for (const radio of radios) radio._checked = false;
      this._checked = value;
    }
    addEventListener(name, listener) { (this.listeners[name] ||= []).push(listener); }
    emit(name, event = {}) { return Promise.all((this.listeners[name] || []).map((listener) => listener(event))); }
    setAttribute(name, value) { this.attributes[name] = value; }
    getAttribute(name) { return this.attributes[name]; }
    replaceWith(next) { if (next.id) elements.set(`#${this.id}`, next); }
    removeAttribute(name) { delete this.attributes[name]; }
    replaceChildren(...children) {
      this.options = this.children = children;
      for (const child of children) child.parentElement = this;
    }
    add(option) { this.options.push(option); }
    appendChild(child) { child.parentElement = this; this.children.push(child); }
    before(...siblings) {
      const parent = this.parentElement;
      for (const sibling of siblings) sibling.parentElement = parent;
      parent.children.splice(parent.children.indexOf(this), 0, ...siblings);
    }
    remove() {
      const siblings = this.parentElement.children;
      siblings.splice(siblings.indexOf(this), 1);
      this.parentElement = null;
    }
    querySelectorAll(selector) {
      return this.children.flatMap(child => [
        ...(selector === `.${child.className}` || (selector === "[data-preset]" && child.dataset?.preset) ? [child] : []),
        ...(child.querySelectorAll?.(selector) || [])
      ]);
    }
    querySelector(selector) { return this.querySelectorAll(selector)[0] ?? null; }
    showModal() { this.open = true; }
    close() { this.open = false; }
    select() {}
    setCustomValidity(message) { this.validity.valid = !message; }
    reportValidity() { return true; }
    focus() { document.activeElement = this; }
    blur() { document.activeElement = null; return this.emit("blur"); }
    scrollIntoView() {}
    contains(child) { return this === child || this.children.some((item) => item.contains?.(child)); }
    getBoundingClientRect() { return { top: 240, bottom: 274 }; }
    dispatchEvent(event) { this.emit(event.type, event); }
  }
  const element = (id) => {
    if (!elements.has(id)) {
      const next = new Element();
      next.id = id.replace(/^#/, "");
      elements.set(id, next);
    }
    return elements.get(id);
  };
  if (page === "options") {
    const railTip = new Element();
    railTip.className = "rail-tip";
    element("#theme-rail").appendChild(railTip);
    for (const variant of ["light", "dark"]) {
      element(`#custom-${variant}-list`).appendChild(element(`#new-${variant}-palette`));
    }
  }
  const appearanceButtons = ["auto", "light", "dark"].map((appearance) => {
    const button = element(`button-${appearance}`);
    button.dataset.appearance = appearance;
    const radio = element(`radio-${appearance}`);
    radio.value = appearance;
    radios.push(radio);
    return button;
  });
  const changed = [];
  const messages = [];
  const writes = [];
  const requests = [];
  const openedTabs = [];
  const windowListeners = new Map();
  const timers = new Map();
  let timerId = 0;
  let messageListener;
  let closed = false;
  let raw = plain(initial);
  let nextRead;
  let nextWrite;
  let nextBroadcast;
  const storage = {
    async get() {
      const snapshot = plain(raw);
      if (nextRead) {
        const hold = nextRead;
        nextRead = null;
        await hold.promise;
      }
      return snapshot;
    },
    async set(values) {
      writes.push(plain(values));
      if (nextWrite) {
        const hold = nextWrite;
        nextWrite = null;
        await hold.promise;
      }
      const changes = Object.fromEntries(Object.entries(values).filter(([key, value]) =>
        JSON.stringify(raw[key]) !== JSON.stringify(value)).map(([key, newValue]) => [key, { newValue }]));
      raw = { ...raw, ...plain(values) };
      if (Object.keys(changes).length) for (const listener of changed) listener(changes, "sync");
    },
    async remove(keys) {
      const changes = {};
      for (const key of keys) if (key in raw) { changes[key] = { oldValue: raw[key] }; delete raw[key]; }
      if (Object.keys(changes).length) for (const listener of changed) listener(changes, "sync");
    }
  };
  const document = {
    documentElement: new Element(), fonts: { add() {}, delete() {} },
    addEventListener() {}, createElement: () => new Element(),
    querySelectorAll: (query) => query === "[data-appearance]" ? appearanceButtons : query === "input[name='appearance']" ? radios : [],
    querySelector(query) {
      if (query === "input[name='appearance']:checked") return radios.find((radio) => radio.checked);
      if (query.startsWith("input[name='appearance'][value=")) return element(`radio-${query.match(/value='([^']+)'/)[1]}`);
      return element(query);
    }
  };
  const tabs = {
    async create(details) { openedTabs.push(details); },
    async get(id) {
      if (id !== 1) throw new Error("Tab not found");
      return { id, url, incognito };
    },
    async query(query) {
      if (!query.active && nextBroadcast) {
        const hold = nextBroadcast;
        nextBroadcast = null;
        await hold.promise;
      }
      return [await this.get(1)];
    },
    async sendMessage(_id, message) { messages.push(plain(message)); }
  };
  const runtime = {
    id: "test-extension",
    getURL: (path) => `${browser === "firefox" ? "moz-extension" : "chrome-extension"}://test-extension/${path}`,
    onMessage: { addListener: (listener) => { messageListener = listener; } },
    onStartup: { addListener() {} },
    onInstalled: { addListener() {} }
  };
  const backgroundContext = vm.createContext({
    URL, console,
    chrome: {
      runtime, tabs: { ...tabs, onUpdated: { addListener() {} } },
      storage: { sync: storage, onChanged: { addListener() {} } },
      action: { setIcon: (_details, callback) => { callback(); } },
      commands: { onCommand: { addListener() {} } }
    }
  });
  backgroundContext.importScripts = () => vm.runInContext(source("src/content/core.js"), backgroundContext);
  vm.runInContext(source("src/background/background.js"), backgroundContext);
  const context = vm.createContext({
    URL, console, document, Event, crypto, navigator: { userAgent: browser === "edge" ? "Edg/150.0" : "Firefox/150.0" },
    Option: class { constructor(label, value) { this.text = label; this.value = value; } },
    window: {
      innerHeight: 800,
      matchMedia: () => ({ matches: false, addEventListener() {} }),
      addEventListener(name, listener) {
        if (!windowListeners.has(name)) windowListeners.set(name, []);
        windowListeners.get(name).push(listener);
      },
      clearTimeout(id) { timers.delete(id); },
      setTimeout(callback, delay) {
        timers.set(++timerId, { callback, delay });
        return timerId;
      },
      FontFace: class { constructor(family) { this.family = family; } async load() { return this; } }
    },
    chrome: {
      storage: { sync: storage, onChanged: { addListener: (listener) => changed.push(listener) } },
      commands: { getAll: async () => [] },
      ...(browser === "firefox" ? {} : { fontSettings: { getFontList: async () => fontList } }),
      runtime: { getURL: runtime.getURL, sendMessage(message) {
        requests.push(plain(message));
        return new Promise((resolve) => messageListener(plain(message), {
          id: runtime.id, url: runtime.getURL(`${page}.html`)
        }, (response) => { if (!closed) resolve(plain(response)); }));
      } },
      tabs
    }
  });
  const editorScripts = page === "options" ? ["src/options/palette-editor.js"] : [];
  for (const path of ["src/content/core.js", "src/settings/fonts.js", ...editorScripts, `src/${page}/${page}.js`]) {
    vm.runInContext(source(path), context);
  }
  await settle();
  return {
    element, messages, writes, storage, requests, openedTabs,
    change: (query = "#enabled") => element(query).emit("change"),
    emitWindow: (name) => (windowListeners.get(name) || []).forEach((listener) => listener()),
    async advanceTimers(delay) {
      for (const [id, timer] of [...timers]) {
        if (timer.delay > delay) continue;
        timers.delete(id);
        await timer.callback();
      }
    },
    raw: () => plain(raw),
    close() { closed = true; changed.length = 0; },
    done: () => vm.runInContext("settingsQueue", backgroundContext),
    holdRead() { return (nextRead = deferred()); },
    holdWrite() { return (nextWrite = deferred()); },
    holdBroadcast() { return (nextBroadcast = deferred()); }
  };
}

test("options saves the independent reply expansion switch", async () => {
  const ui = await settingsUI("options", { xCompactLayout: false });
  const toggle = ui.element("#x-auto-expand-replies");
  assert.equal(toggle.checked, false);
  toggle.checked = true;
  await ui.change("#x-auto-expand-replies");
  await ui.done();
  assert.equal(ui.raw().xAutoExpandReplies, true);
  assert.equal(ui.raw().xCompactLayout, false);
  toggle.checked = false;
  await ui.change("#x-auto-expand-replies");
  await ui.done();
  assert.equal(ui.raw().xAutoExpandReplies, false);
});

test("options saves the independent Bilibili video description expansion switch", async () => {
  const ui = await settingsUI("options", { bilibiliLayout: false });
  const toggle = ui.element("#bilibili-auto-expand-desc");
  assert.equal(toggle.checked, false);
  toggle.checked = true;
  await ui.change("#bilibili-auto-expand-desc");
  await ui.done();
  assert.equal(ui.raw().bilibiliAutoExpandDesc, true);
  assert.equal(ui.raw().bilibiliLayout, false);
  toggle.checked = false;
  await ui.change("#bilibili-auto-expand-desc");
  await ui.done();
  assert.equal(ui.raw().bilibiliAutoExpandDesc, false);
});

test("X ad hiding is saved through either interface and the popup only offers it on X", async () => {
  const options = await settingsUI("options");
  const toggle = options.element("#x-hide-ads");
  assert.equal(toggle.checked, false);
  toggle.checked = true;
  await options.change("#x-hide-ads");
  await options.done();
  assert.equal(options.raw().xHideAds, true);
  assert.equal(options.raw().xCompactLayout, false);

  const popup = await settingsUI("popup", options.raw(), "chrome", [], "https://x.com/home");
  assert.equal(popup.element("#x-hide-ads-row").hidden, false);
  assert.equal(popup.element("#x-hide-ads").checked, true);
  popup.element("#x-hide-ads").checked = false;
  await popup.change("#x-hide-ads");
  await popup.done();
  assert.equal(popup.raw().xHideAds, false);
  assert.equal((await settingsUI("popup")).element("#x-hide-ads-row").hidden, true);
});

test("YouTube grid layout persists through options and the popup", async () => {
  const options = await settingsUI("options");
  assert.equal(options.element("#youtube-layout").checked, false);
  options.element("#youtube-layout").checked = true;
  await options.change("#youtube-layout");
  await options.done();
  assert.equal(options.raw().youtubeLayout, true);
  const popup = await settingsUI("popup", options.raw());
  assert.equal(popup.element("#youtube-layout").checked, true);
  popup.element("#youtube-layout").checked = false;
  await popup.change("#youtube-layout");
  await popup.done();
  assert.equal(popup.raw().youtubeLayout, false);
});

test("arXiv width and layout persist through the shared settings queue", async () => {
  const options = await settingsUI("options");
  assert.equal(options.element("#arxiv-column-width").disabled, true);
  assert.equal(options.element("#arxiv-column-width").value, "1");
  options.element("#arxiv-layout").checked = true;
  await options.change("#arxiv-layout");
  assert.equal(options.element("#arxiv-column-width").disabled, false);
  options.element("#arxiv-column-width").value = "2";
  await options.change("#arxiv-column-width");
  await options.done();
  assert.equal(options.raw().arxivColumnWidth, 840);
  const popup = await settingsUI("popup", options.raw());
  assert.equal(popup.element("#arxiv-layout").checked, true);
  popup.element("#arxiv-layout").checked = false;
  await popup.change("#arxiv-layout");
  await popup.done();
  assert.equal(popup.raw().arxivLayout, false);
  assert.equal(popup.raw().arxivColumnWidth, 840);
  await options.storage.set({ arxivLayout: false });
  await settle();
  assert.equal(options.element("#arxiv-column-width").disabled, true);
});

test("options follows storage changes made outside the page", async () => {
  const ui = await settingsUI("options", { enabled: true });
  await ui.storage.set({ enabled: false, disabledHosts: ["example.com"] });
  await settle();
  assert.equal(ui.element("#enabled").checked, false);
  assert.equal(ui.element("#disabled-hosts").value, "example.com");
});

test("options discards a storage read that completes after a newer read", async () => {
  const ui = await settingsUI("options");
  const oldRead = ui.holdRead();
  await ui.storage.set({ appearance: "dark" });
  await ui.storage.set({ appearance: "light" });
  await settle();
  oldRead.resolve();
  await settle();
  assert.equal(ui.element("radio-light").checked, true);
});

test("focused host edits preserve external additions and removals across autosaves", async () => {
  const ui = await settingsUI("options", { disabledHosts: ["alpha.test", "old.test"] });
  const input = ui.element("#disabled-hosts");
  input.focus();
  await ui.storage.set({ disabledHosts: ["alpha.test", "external.test"] });
  await settle();
  input.value += "\ngamma.test";
  await input.emit("input");
  await ui.advanceTimers(350);
  assert.deepEqual(ui.raw().disabledHosts, ["alpha.test", "external.test", "gamma.test"]);
  input.value += "\ndelta.test";
  await input.emit("input");
  await ui.advanceTimers(350);
  await input.blur();
  assert.equal(input.value, "alpha.test\ndelta.test\nexternal.test\ngamma.test");
});

test("popup persists subsequent edits without waiting for an earlier broadcast", async () => {
  const ui = await settingsUI("popup", { appearance: "auto" });
  const held = ui.holdBroadcast();
  const dark = ui.element("button-dark").emit("click");
  await settle();
  const light = ui.element("button-light").emit("click");
  ui.element("#enabled").checked = false;
  const paused = ui.element("#enabled").emit("change");
  await settle();
  assert.equal(ui.raw().appearance, "light");
  assert.equal(ui.element("button-light").attributes["aria-pressed"], "true");
  assert.equal(ui.element("#enabled").checked, false);
  held.resolve();
  await Promise.all([dark, light, paused]);
  assert.equal(ui.writes[0].appearance, "dark");
  // Later saves write only the keys they change.
  assert.deepEqual(ui.writes.slice(1), [{ appearance: "light" }, { enabled: false }]);
  assert.equal(ui.raw().appearance, "light");
  assert.equal(ui.raw().enabled, false);
  assert.ok(ui.messages.every((message) => message.type === "rosewash:settings-updated" && !message.settings));
});

test("popup font switch controls only this site and ignores the removed Sync setting", async () => {
  const ui = await settingsUI("popup", {
    customFontsEnabled: true, fontEnglish: "Georgia", syncSiteControls: true, fontDisabledHosts: ["example.com"]
  });
  const toggle = ui.element("#custom-fonts-enabled");
  assert.equal(toggle.checked, false);
  toggle.checked = true;
  await ui.change("#custom-fonts-enabled");
  await ui.done();
  assert.equal(ui.raw().customFontsEnabled, true);
  assert.deepEqual(ui.raw().fontDisabledHosts, []);
  assert.equal(ui.raw().fontEnglish, "Georgia");
  const reopened = await settingsUI("popup", ui.raw());
  assert.equal(reopened.element("#custom-fonts-enabled").checked, true);
  reopened.element("#custom-fonts-enabled").checked = false;
  await reopened.change("#custom-fonts-enabled");
  await reopened.done();
  assert.deepEqual(reopened.raw().fontDisabledHosts, ["example.com"]);
  assert.deepEqual(reopened.raw().disabledHosts, []);
});

test("global font changes gate the popup without rewriting its site rule", async () => {
  const ui = await settingsUI("popup", {
    disabledHosts: ["example.com"], fontEnabledHosts: ["example.com"], fontDisabledHosts: []
  });
  const fonts = ui.element("#custom-fonts-enabled");
  const note = ui.element("#fonts-off-note");
  assert.equal(fonts.checked, false);
  assert.equal(fonts.disabled, true);
  assert.equal(note.hidden, false);
  assert.equal(ui.element("#pick-element").disabled, true);
  await ui.change("#custom-fonts-enabled");
  assert.equal(ui.requests.length, 0);

  await ui.storage.set({ customFontsEnabled: true });
  await settle();
  assert.equal(fonts.checked, true);
  assert.equal(fonts.disabled, false);
  assert.equal(note.hidden, true);
  assert.equal(ui.element("#pick-element").disabled, false);
  fonts.checked = false;
  await ui.change("#custom-fonts-enabled");
  await ui.done();
  await ui.storage.set({ customFontsEnabled: false });
  await settle();
  await ui.storage.set({ customFontsEnabled: true });
  await settle();
  assert.equal(fonts.disabled, false);
  assert.equal(fonts.checked, false);
  assert.deepEqual(ui.raw().fontDisabledHosts, ["example.com"]);
});

test("popup sends all edits to the background before closing during a pending save", async () => {
  const ui = await settingsUI("popup", { appearance: "auto", enabled: true });
  const write = ui.holdWrite();
  ui.element("button-dark").emit("click");
  await settle();
  ui.element("#enabled").checked = false;
  ui.element("#enabled").emit("change");
  assert.equal(ui.requests.length, 2);
  ui.close();
  write.resolve();
  await ui.done();
  assert.equal(ui.raw().appearance, "dark");
  assert.equal(ui.raw().enabled, false);
  assert.equal(ui.writes[0].appearance, "dark");
  assert.deepEqual(ui.writes[1], { enabled: false });
});

test("popup discards a storage read that predates local edits", async () => {
  const ui = await settingsUI("popup", { appearance: "auto" });
  const held = ui.holdRead();
  await ui.storage.set({ appearance: "dark", fontEnglish: "Georgia" });
  const light = ui.element("button-light").emit("click");
  ui.element("#enabled").checked = false;
  const paused = ui.element("#enabled").emit("change");
  held.resolve();
  await Promise.all([light, paused]);
  assert.equal(ui.raw().appearance, "light");
  assert.equal(ui.raw().enabled, false);
  assert.equal(ui.raw().fontEnglish, "Georgia");
  assert.equal(ui.element("button-light").attributes["aria-pressed"], "true");
});

test("popup keeps pending edits when the preceding write emits onChanged", async () => {
  const ui = await settingsUI("popup", { appearance: "auto" });
  const write = ui.holdWrite();
  const broadcast = ui.holdBroadcast();
  const dark = ui.element("button-dark").emit("click");
  await settle();
  const light = ui.element("button-light").emit("click");
  write.resolve();
  await settle();
  assert.equal(ui.raw().appearance, "light");
  assert.equal(ui.element("button-light").attributes["aria-pressed"], "true");
  broadcast.resolve();
  await Promise.all([dark, light]);
  assert.equal(ui.raw().appearance, "light");
});

test("classic popup site button toggles explicit policy without changing other sites", async () => {
  const ui = await settingsUI("popup", { defaultEnabled: false, disabledHosts: ["other.com"] });
  assert.equal(ui.element("#site-toggle").textContent, "Blocked");
  await ui.element("#site-toggle").emit("click");
  await ui.done();
  await settle();
  assert.deepEqual(ui.raw().enabledHosts, ["example.com"]);
  assert.deepEqual(ui.raw().disabledHosts, ["other.com"]);
  assert.equal(ui.element("#site-toggle").textContent, "Allowed");
  await ui.element("#site-toggle").emit("click");
  await ui.done();
  await settle();
  assert.deepEqual(ui.raw().enabledHosts, []);
  assert.deepEqual(ui.raw().disabledHosts, ["example.com", "other.com"]);
  assert.equal(ui.element("#site-toggle").textContent, "Blocked");
});

test("popup can toggle local file rules and retains them when reopened", async () => {
  const ui = await settingsUI("popup", {}, "chrome", [], "file:///tmp/page.html");
  assert.equal(ui.element("#host").textContent, "file://");
  assert.equal(ui.element("#site-toggle").disabled, false);
  assert.equal(ui.element("#site-toggle").textContent, "Allowed");
  await ui.element("#site-toggle").emit("click");
  await ui.done();
  await settle();
  assert.deepEqual(ui.raw().disabledHosts, ["file://"]);
  const reopened = await settingsUI("popup", ui.raw(), "chrome", [], "file:///tmp/other.html");
  assert.equal(reopened.element("#site-toggle").textContent, "Blocked");
  await reopened.element("#site-toggle").emit("click");
  await reopened.done();
  assert.deepEqual(reopened.raw().disabledHosts, []);
  assert.deepEqual(reopened.raw().enabledHosts, ["file://"]);
});

test("classic popup reports global pause and disables site toggling and picking", async () => {
  const ui = await settingsUI("popup", { enabled: false });
  assert.equal(ui.element("#site-toggle").textContent, "Paused");
  assert.equal(ui.element("#site-toggle").disabled, true);
  assert.equal(ui.element("#pick-element").disabled, true);
  await ui.element("#site-toggle").emit("click");
  assert.equal(ui.requests.length, 0);
});

test("private popup shows saved site choices and keeps global preferences editable", async () => {
  const ui = await settingsUI("popup", { customFontsEnabled: true, disabledHosts: ["example.com"], fontDisabledHosts: [] },
    "chrome", [], "https://example.com/private", true);
  assert.equal(ui.element("#site-toggle").textContent, "Blocked");
  assert.equal(ui.element("#custom-fonts-enabled").checked, true);
  assert.equal(ui.element("#site-status").hidden, false);
  assert.match(ui.element("#site-status").textContent, /private/);
  for (const [id, event] of [["#site-toggle", "click"], ["#custom-fonts-enabled", "change"], ["#pick-element", "click"]]) {
    assert.equal(ui.element(id).disabled, true);
    await ui.element(id).emit(event);
  }
  assert.equal(ui.requests.length, 0);
  assert.equal(ui.messages.length, 0);
  await ui.element("button-dark").emit("click");
  assert.equal(ui.raw().appearance, "dark");
});

test("popup Site and Fonts keep independent rules through repeated toggles", async () => {
  const ui = await settingsUI("popup", { customFontsEnabled: true });
  await ui.element("#site-toggle").emit("click");
  await ui.done();
  await settle();
  assert.deepEqual(ui.raw().disabledHosts, ["example.com"]);
  assert.deepEqual(ui.raw().fontDisabledHosts, []);
  assert.equal(ui.element("#custom-fonts-enabled").checked, true);
  assert.equal(ui.element("#pick-element").disabled, false);
  ui.element("#custom-fonts-enabled").checked = false;
  await ui.change("#custom-fonts-enabled");
  await ui.done();
  await settle();
  assert.deepEqual(ui.raw().fontDisabledHosts, ["example.com"]);
  assert.equal(ui.element("#pick-element").disabled, true);
  await ui.element("#site-toggle").emit("click");
  await ui.done();
  await settle();
  assert.deepEqual(ui.raw().fontDisabledHosts, ["example.com"]);
  await ui.element("#site-toggle").emit("click");
  await ui.done();
  await settle();
  assert.deepEqual(ui.raw().disabledHosts, ["example.com"]);
  assert.deepEqual(ui.raw().fontDisabledHosts, ["example.com"]);
  assert.equal(ui.element("#custom-fonts-enabled").checked, false);
  assert.equal(ui.element("#site-toggle").title, "Toggle theme on this site");
});

test("options preserves independent font rules when saving", async () => {
  const ui = await settingsUI("options", {
    disabledHosts: ["theme.com"], fontDisabledHosts: ["font.com"]
  });
  ui.element("#enabled").checked = false;
  await ui.change();
  await ui.done();
  assert.deepEqual(ui.raw().disabledHosts, ["theme.com"]);
  assert.deepEqual(ui.raw().fontDisabledHosts, ["font.com"]);
});

test("options saves only edited fields and retains settings changed by another UI", async () => {
  const ui = await settingsUI("options", { enabled: true, disabledHosts: [] });
  await ui.storage.set({ disabledHosts: ["example.com"], enabledHosts: ["other.com"], appearance: "dark", fontEnglish: "Georgia" });
  ui.element("#enabled").checked = false;
  await ui.change();
  assert.equal(ui.raw().enabled, false);
  assert.deepEqual(ui.raw().disabledHosts, ["example.com"]);
  assert.deepEqual(ui.raw().enabledHosts, ["other.com"]);
  assert.equal(ui.raw().appearance, "dark");
  assert.equal(ui.raw().fontEnglish, "Georgia");
});

test("options dispatches rapid reversals before closing while an earlier save is pending", async () => {
  const ui = await settingsUI("options", { enabled: true });
  const held = ui.holdWrite();
  ui.element("#enabled").checked = false;
  ui.change();
  await settle();
  ui.element("#enabled").checked = true;
  ui.change();
  assert.equal(ui.requests.length, 2);
  ui.close();
  held.resolve();
  await ui.done();
  assert.deepEqual(ui.writes.map((settings) => settings.enabled), [false, true]);
  assert.equal(ui.raw().enabled, true);
});

test("options flushes pending domain input when leaving the page", async () => {
  const ui = await settingsUI("options");
  ui.element("#disabled-hosts").value = "later.com";
  await ui.element("#disabled-hosts").emit("input");
  assert.equal(ui.requests.length, 0);
  ui.emitWindow("pagehide");
  assert.equal(ui.requests.length, 1);
  ui.close();
  await ui.done();
  assert.deepEqual(ui.raw().disabledHosts, ["later.com"]);
});

test("options merges host additions and removals with external rule changes", async () => {
  const ui = await settingsUI("options", { disabledHosts: ["remove.com", "unchanged.com"], enabledHosts: ["old.com"] });
  await ui.storage.set({ disabledHosts: ["external.com", "remove.com"], enabledHosts: ["external-on.com", "old.com"] });
  ui.element("#disabled-hosts").value = "unchanged.com\nadded.com";
  ui.element("#enabled-hosts").value = "new.com";
  await ui.change();
  assert.deepEqual(ui.raw().disabledHosts, ["added.com", "external.com"]);
  assert.deepEqual(ui.raw().enabledHosts, ["external-on.com", "new.com"]);
  assert.equal(ui.element("#disabled-hosts").value, "added.com\nexternal.com");
  await ui.storage.set({ disabledHosts: ["added.com", "external.com", "later.com"] });
  ui.element("#enabled").checked = false;
  await ui.change();
  assert.deepEqual(ui.raw().disabledHosts, ["added.com", "external.com", "later.com"]);
});

test("options retains edits made while saving and writes them on the next save", async () => {
  const ui = await settingsUI("options", { enabled: true });
  const held = ui.holdRead();
  ui.element("#enabled").checked = false;
  const saving = ui.change();
  ui.element("#disabled-hosts").value = "later.com";
  ui.element("#disabled-hosts").emit("input");
  held.resolve();
  await saving;
  assert.equal(ui.element("#disabled-hosts").value, "later.com");
  assert.deepEqual(ui.raw().disabledHosts, []);
  await ui.change("#disabled-hosts");
  assert.deepEqual(ui.raw().disabledHosts, ["later.com"]);
});

for (const [selected, opposite] of [["enabledHosts", "disabledHosts"], ["disabledHosts", "enabledHosts"]]) {
  test(`options local ${selected} additions replace an external opposite rule`, async () => {
    const ui = await settingsUI("options", { enabledHosts: [], disabledHosts: [] });
    await ui.storage.set({
      enabledHosts: ["external-on.com"], disabledHosts: ["external-off.com"],
      [opposite]: ["example.com", opposite === "enabledHosts" ? "external-on.com" : "external-off.com"]
    });
    ui.element(selected === "enabledHosts" ? "#enabled-hosts" : "#disabled-hosts").value = "example.com";
    await ui.change();
    assert.deepEqual(ui.raw()[selected], ["example.com", selected === "enabledHosts" ? "external-on.com" : "external-off.com"]);
    assert.deepEqual(ui.raw()[opposite], [opposite === "enabledHosts" ? "external-on.com" : "external-off.com"]);
  });
}

test("options gives disabled precedence for explicit additions while preserving untouched conflicts", async () => {
  const ui = await settingsUI("options", {
    disabledHosts: ["existing-off.com", "untouched.com"], enabledHosts: ["untouched.com"]
  });
  await ui.storage.set({
    disabledHosts: ["existing-off.com", "external-off.com", "untouched.com"],
    enabledHosts: ["external-on.com", "untouched.com"]
  });
  ui.element("#disabled-hosts").value = "existing-off.com\nuntouched.com\nboth.com";
  ui.element("#enabled-hosts").value = "untouched.com\nexisting-off.com\nboth.com\nnew-on.com";
  await ui.change();
  assert.deepEqual(ui.raw().disabledHosts, ["both.com", "existing-off.com", "external-off.com", "untouched.com"]);
  assert.deepEqual(ui.raw().enabledHosts, ["external-on.com", "new-on.com", "untouched.com"]);
});

for (const page of ["popup", "options"]) {
  test(`${page} preserves legacy theme migration when saving an unrelated field`, async () => {
    const ui = await settingsUI(page, { mode: "moon", preset: "rose-pine" });
    ui.element("#enabled").checked = false;
    await ui.element("#enabled").emit("change");
    assert.equal(ui.raw().appearance, "dark");
    assert.equal(ui.raw().presetLight, "rose-pine");
    assert.equal(ui.raw().presetDark, "rose-pine");
    assert.equal("mode" in ui.raw(), false);
    assert.equal("preset" in ui.raw(), false);
  });
}

test("options saves image dimming with its brightness", async () => {
  const options = await settingsUI("options", {});
  options.element("#dim-images").checked = true;
  options.element("#image-brightness").value = "2";
  await options.element("#dim-images").emit("change");
  assert.equal(options.raw().dimImages, true);
  assert.equal(options.raw().imageBrightness, 90);
});

test("options saves color and font overrides independently without losing palettes", async () => {
  const ui = await settingsUI("options", { customFontsEnabled: true, fontEnglish: "Georgia", presetDark: "tokyo-night" });
  assert.equal(ui.element("#color-overrides-enabled").checked, true);
  ui.element("#color-overrides-enabled").checked = false;
  await ui.change("#color-overrides-enabled");
  assert.equal(ui.raw().colorOverridesEnabled, false);
  assert.equal(ui.raw().customFontsEnabled, true);
  assert.equal(ui.raw().fontEnglish, "Georgia");
  assert.equal(ui.raw().presetDark, "tokyo-night");
  const reopened = await settingsUI("options", ui.raw());
  assert.equal(reopened.element("#color-overrides-enabled").checked, false);
});

test("font search filters names without saving and commits only the chosen result", async () => {
  const ui = await settingsUI("options", { customFontsEnabled: true, fontEnglish: "Unavailable font" }, "chrome", [
    { fontId: "Georgia", displayName: "Georgia" },
    { fontId: "Arial", displayName: "Arial" },
    { fontId: "PingFangSC-Regular", displayName: "苹方 简体" }
  ]);
  const input = ui.element("#font-english");
  const [, trigger, panel] = input.parentElement.children;
  const [search, list, empty] = panel.children;
  assert.match(trigger.textContent, /Unavailable font/);
  await trigger.emit("click");
  search.value = "pInGfAnG";
  await search.emit("input");
  assert.deepEqual(list.children.map((option) => option.textContent), ["苹方 简体"]);
  assert.equal(input.value, "Unavailable font");
  assert.equal(ui.requests.length, 0);
  search.value = "no-such-font";
  await search.emit("input");
  assert.equal(empty.hidden, false);
  await search.emit("keydown", { key: "Enter", preventDefault() {} });
  assert.equal(ui.requests.length, 0);
  search.value = "georgia";
  await search.emit("input");
  await search.emit("keydown", { key: "Enter", preventDefault() {} });
  await ui.done();
  assert.equal(ui.raw().fontEnglish, "Georgia");
  assert.equal(trigger.textContent, "Georgia");
  assert.equal(panel.hidden, true);
  await trigger.emit("click");
  await search.emit("keydown", { key: "Escape", preventDefault() {} });
  assert.equal(panel.hidden, true);
  ui.element("#custom-fonts-enabled").checked = false;
  await ui.change("#custom-fonts-enabled");
  assert.equal(trigger.disabled, true);
});

test("Firefox manual font names save through the shared queue and remain editable after reload", async () => {
  const ui = await settingsUI("options", { customFontsEnabled: true, fontEnglish: "Georgia" }, "firefox");
  assert.equal(ui.element("#font-english").type, "text");
  assert.equal(ui.element("#font-english").value, "Georgia");
  assert.equal(ui.element("#font-english").disabled, false);
  assert.match(ui.element("#font-list-status").textContent, /installed font name/);
  ui.element("#font-english").value = "Times New Roman";
  await ui.change("#font-english");
  assert.equal(ui.raw().fontEnglish, "Times New Roman");
  const reopened = await settingsUI("options", ui.raw(), "firefox");
  assert.equal(reopened.element("#font-english").value, "Times New Roman");
  reopened.element("#custom-fonts-enabled").checked = false;
  await reopened.change("#custom-fonts-enabled");
  assert.equal(reopened.element("#font-english").disabled, true);
});

test("Firefox font autosave preserves a space before the next word", async () => {
  const ui = await settingsUI("options", { customFontsEnabled: true }, "firefox");
  const font = ui.element("#font-english");
  font.focus();
  font.value = "Times ";
  await font.emit("input");
  await ui.advanceTimers(350);
  assert.equal(ui.raw().fontEnglish, "Times");
  assert.equal(font.value, "Times ");
  font.value += "New Roman ";
  await font.emit("input");
  await ui.advanceTimers(350);
  await font.blur();
  assert.equal(ui.raw().fontEnglish, "Times New Roman");
  assert.equal(font.value, "Times New Roman");
});

test("shortcut controls open Edge settings and explain Firefox's privileged-page restriction", async () => {
  const edge = await settingsUI("options", {}, "edge");
  await edge.element("#edit-shortcut").emit("click");
  assert.equal(edge.openedTabs[0].url, "edge://extensions/shortcuts");
  const firefox = await settingsUI("options", {}, "firefox");
  await firefox.element("#edit-shortcut").emit("click");
  assert.equal(firefox.openedTabs.length, 0);
  assert.match(firefox.element("#shortcut-help").textContent, /about:addons/);
});

test("Zhihu auto-read saves independently of the reading layout", async () => {
  const ui = await settingsUI("options", { zhihuArticleLayout: false });
  const toggle = ui.element("#zhihu-auto-read");
  assert.equal(toggle.checked, false);
  toggle.checked = true;
  await ui.change("#zhihu-auto-read");
  await ui.done();
  assert.equal(ui.raw().zhihuAutoRead, true);
  assert.equal(ui.raw().zhihuArticleLayout, false);
});
