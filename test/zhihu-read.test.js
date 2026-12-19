import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../src/sites/zhihu-read.js", import.meta.url), "utf8");
const flush = () => new Promise(resolve => setImmediate(resolve));

function runtime(respond) {
  const document = Object.assign(new EventTarget(), { hidden: false, cookie: "" });
  const marked = new Set();
  document.querySelector = selector => ({
    setAttribute() { marked.add(selector); },
    removeAttribute() { marked.delete(selector); }
  });
  document.querySelectorAll = () => [];
  const calls = [];
  let timer;
  const context = vm.createContext({
    document, chrome: { runtime: { id: "test" } }, AbortController, URL, console,
    setTimeout(fn, delay) { timer = { fn, delay }; },
    clearTimeout() { timer = null; },
    async fetch(url, options) {
      const path = url.replace("https://www.zhihu.com/api/v4/", "");
      calls.push({ path, ...options });
      return { ok: true, json: () => respond(path) };
    }
  });
  vm.runInContext(source, context);
  return { document, calls, marked, timer: () => timer, ...context.RosewashZhihuRead };
}

test("marks only unread notification groups and unread conversations across pages", async () => {
  const run = runtime(path => {
    if (path.startsWith("me?")) return {
      default_notifications_count: 1, vote_thank_notifications_count: 2,
      messages_count: 2, available_message_types: ["common", "stranger"]
    };
    if (path === "inbox") return {
      data: [{ id: "seen", unread_count: 0 }],
      paging: { next: "https://www.zhihu.com/api/v4/inbox?after_id=1" }
    };
    return { data: [{ participant: { id: path }, unread_count: 1 }], paging: { is_end: true } };
  });
  run.setEnabled(true);
  await flush();
  assert.equal(run.marked.size, 2);
  const writes = run.calls.filter(call => call.method !== "GET");
  assert.deepEqual(writes.map(call => [call.method, call.path]), [
    ["POST", "notifications/v2/default/actions/readall"],
    ["POST", "notifications/v2/vote_thank/actions/readall"],
    ["PUT", "messages/read/inbox%3Fafter_id%3D1"],
    ["PUT", "messages/read/stranger_inbox"]
  ]);
});

test("clears multiple unread messages from one sender without fetching another page", async () => {
  const run = runtime(path => path.startsWith("me?")
    ? { messages_count: 2, available_message_types: ["common"] }
    : {
      data: [{ id: "thread", participant: { id: "-42" }, unread_count: 2 }],
      paging: { is_end: false, next: "https://www.zhihu.com/api/v4/inbox?offset=20" }
    });
  run.setEnabled(true);
  await flush();
  assert.equal(run.calls.length, 3);
  assert.equal(run.calls[2].path, "messages/read/-42");
  assert.equal(run.marked.size, 1);
});

test("checks again when visible and cancels pending work on disable", async () => {
  const run = runtime(() => ({}));
  run.setEnabled(true);
  await flush();
  assert.equal(run.timer().delay, 60000);
  run.timer().fn();
  await flush();
  assert.equal(run.calls.length, 2);
  run.document.hidden = true;
  run.document.dispatchEvent(new Event("visibilitychange"));
  assert.equal(run.timer(), null);
  run.document.hidden = false;
  run.document.dispatchEvent(new Event("visibilitychange"));
  run.setEnabled(false);
  await flush();
  assert.equal(run.calls.length, 3);
  assert.equal(run.calls.at(-1).signal.aborted, true);
  assert.equal(run.timer(), null);
});

test("leaves the message badge visible if the inbox has no matching unread conversations", async () => {
  const run = runtime(path => path.startsWith("me?")
    ? { messages_count: 1, available_message_types: ["common"] }
    : { data: [], paging: { is_end: true } });
  run.setEnabled(true);
  await flush();
  assert.equal(run.calls.length, 2);
  assert.equal(run.marked.size, 0);
});
