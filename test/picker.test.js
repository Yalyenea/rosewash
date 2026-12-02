import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";

const source = readFileSync(new URL("../src/content/picker.js", import.meta.url), "utf8");
const coreSource = readFileSync(new URL("../src/content/core.js", import.meta.url), "utf8");
const core = vm.runInNewContext(coreSource + "; RosewashCore");

function picker({ holdRead = false, failRead = false, touch = false, pickerRuleForElement = () => "pick: #target" } = {}) {
  const listeners = new Map();
  const overlays = new Set();
  let controls, parts;
  let receive, releaseRead, releaseSave;
  let writes = 0;
  const document = {
    activeElement: { isConnected: true, focus() { document.activeElement = this; } },
    documentElement: { append(host) { overlays.add(host); } },
    createElement() {
      parts = Object.fromEntries([".box", ".tip", ".selector", ".hint", ".actions"]
        .map((key) => [key, { style: {}, classList: { add() {} } }]));
      controls = Object.fromEntries([".cancel", ".ignore"].map((key) => [key, {
        disabled: key === ".ignore",
        addEventListener(_type, listener) { this.click = listener; }
      }]));
      return {
        style: { setProperty() {} }, setAttribute() {},
        attachShadow: () => ({ querySelector: (key) => parts[key] || controls[key] }),
        focus() { document.activeElement = this; },
        remove() { overlays.delete(this); }
      };
    }
  };
  const window = {
    focus() {}, matchMedia: (query) => ({ matches: touch && query.includes("pointer: coarse") }),
    addEventListener(type, listener) {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type).add(listener);
    },
    removeEventListener(type, listener) { listeners.get(type)?.delete(listener); }
  };
  window.top = window;
  vm.runInNewContext(source, {
    window, document,
    RosewashCore: {
      plainSettings: (value) => value,
      paletteForTheme: () => ({}), resolveSettingsThemeKey: () => "test",
      pickerRuleForElement
    },
    chrome: {
      storage: { sync: { async get() {
        if (holdRead) await new Promise((resolve) => { releaseRead = resolve; });
        if (failRead) throw new Error("Storage unavailable");
        return {};
      } } },
      runtime: {
        id: "rosewash", onMessage: { addListener(listener) { receive = listener; } },
        async sendMessage() { writes++; return new Promise((resolve) => { releaseSave = resolve; }); }
      }
    }
  });
  const event = (values = {}) => ({ preventDefault() {}, stopImmediatePropagation() {}, ...values });
  const emit = (type, values) => Promise.all([...(listeners.get(type) || [])].map((listener) => listener(event(values))));
  return {
    document, overlays, listeners,
    start: () => new Promise((resolve) => receive({ type: "rosewash:start-picker" }, { id: "rosewash" }, resolve)),
    escape: () => emit("keydown", { key: "Escape" }),
    click: (element) => emit("click", { composedPath: () => [element] }),
    point: (element) => emit("pointermove", { composedPath: () => [element] }),
    control: (key) => controls[key],
    hint: () => parts[".hint"].textContent,
    clickControl(key) {
      const controlEvent = event({ target: [...overlays][0] });
      for (const listener of listeners.get("click")) listener(controlEvent);
      controls[key].click(controlEvent);
    },
    releaseRead: () => releaseRead(), releaseSave: () => releaseSave({ ok: false, error: "Save failed" }),
    finishSave: () => releaseSave({ ok: true }),
    writes: () => writes
  };
}

test("picker takes focus from an iframe and Esc removes interception without saving", async () => {
  const ui = picker();
  const previous = ui.document.activeElement;
  assert.equal((await ui.start()).ok, true);
  assert.notEqual(ui.document.activeElement, previous);
  assert.equal(ui.overlays.size, 1);
  await ui.escape();
  assert.equal(ui.overlays.size, 0);
  assert.equal(ui.document.activeElement, previous);
  assert.equal([...ui.listeners.values()].every((items) => items.size === 0), true);
  assert.equal(ui.writes(), 0);
  assert.equal((await ui.start()).ok, true);
  await ui.escape();
  assert.equal(ui.overlays.size, 0);
});

test("Esc during picker startup prevents the overlay appearing after storage resolves", async () => {
  const ui = picker({ holdRead: true });
  const started = ui.start();
  await ui.escape();
  ui.releaseRead();
  await started;
  assert.equal(ui.overlays.size, 0);
  assert.equal(ui.writes(), 0);
});

test("Esc during a save stays closed when the pending save fails", async () => {
  const ui = picker();
  await ui.start();
  await ui.point({ nodeType: 1, getBoundingClientRect: () => ({}), getRootNode: () => ({}) });
  const saving = ui.click();
  await ui.escape();
  ui.releaseSave();
  await saving;
  assert.equal(ui.overlays.size, 0);
  assert.equal(ui.writes(), 1);
});

test("picker reports storage startup failure and releases its listeners", async () => {
  const ui = picker({ failRead: true });
  const response = await ui.start();
  assert.equal(response.ok, false);
  assert.equal(response.error, "Storage unavailable");
  assert.equal([...ui.listeners.values()].every((items) => items.size === 0), true);
});

test("picker records each shadow host and distinguishes direct siblings", () => {
  const doc = {};
  const root = { nodeType: 11, host: null, children: [] };
  const nested = { nodeType: 11, host: null, children: [] };
  function node(tree, id) {
    return { tagName: "DIV", nodeType: 1, id, ownerDocument: doc, getAttribute: () => null,
      parentNode: tree, getRootNode: () => tree };
  }
  root.host = node(doc, "outer");
  nested.host = node(root, "inner");
  const target = node(nested, "");
  nested.children = [node(nested, ""), target];
  doc.querySelectorAll = (part) => part === "#outer" ? [root.host] : [];
  root.querySelectorAll = (part) => part === "#inner" ? [nested.host] : [];
  nested.querySelectorAll = (part) => part === "div:nth-of-type(2)" ? [target] : [];
  assert.equal(core.pickerRuleForElement(root.host), "pick: #outer");
  assert.equal(core.pickerRuleForElement(target), "pick: #outer >>> #inner >>> div:nth-of-type(2)");
  nested.querySelectorAll = () => nested.children;
  assert.throws(() => core.pickerRuleForElement(target), /identify/);
});

test("an oversized picker selection explains the failure without sending or closing", async () => {
  const ui = picker({ pickerRuleForElement: core.pickerRuleForElement });
  const doc = {};
  const target = { tagName: "DIV", nodeType: 1, id: "a".repeat(301), ownerDocument: doc,
    getRootNode: () => doc, getBoundingClientRect: () => ({}) };
  doc.querySelectorAll = () => [target];
  await ui.start();
  await ui.point(target);
  assert.match(ui.hint(), /300 characters/);
  await ui.click();
  assert.match(ui.hint(), /300 characters/);
  assert.equal(ui.writes(), 0);
  assert.equal(ui.overlays.size, 1);
  await ui.escape();
});

test("picker storage preserves prototype-named hosts through edits and deletions", () => {
  for (const host of ["constructor", "__proto__"]) {
    const original = core.plainSettings({});
    const edited = core.addIgnoredSelector(host, "pick: #target", original);
    const saved = core.mergeSettingsEdits(original, original, edited);
    assert.deepEqual(Array.from(saved.ignoredElements[host]), ["pick: #target"]);
    const cleared = core.mergeSettingsEdits(saved, saved, core.clearIgnoredSelectors(host, saved));
    assert.deepEqual(Array.from(core.ignoredSelectorsForHost(host, cleared)), []);
  }
});

test("touch selection previews without saving and offers confirmation and cancellation", async () => {
  const ui = picker({ touch: true });
  const element = { nodeType: 1, getBoundingClientRect: () => ({}), getRootNode: () => ({}) };
  await ui.start();
  await ui.point(element);
  assert.equal(ui.control(".ignore").disabled, true);
  await ui.click(element);
  assert.equal(ui.control(".ignore").disabled, false);
  assert.equal(ui.writes(), 0);
  ui.clickControl(".cancel");
  assert.equal(ui.overlays.size, 0);
  assert.equal(ui.writes(), 0);

  await ui.start();
  await ui.click(element);
  ui.clickControl(".ignore");
  assert.equal(ui.control(".ignore").disabled, true);
  assert.equal(ui.writes(), 1);
  ui.finishSave();
  await new Promise(setImmediate);
  assert.equal(ui.overlays.size, 0);
});
