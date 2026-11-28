import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

async function replyRuntime({ path = "/", rows = [], autoExpand = false } = {}) {
  const navigation = new EventTarget();
  const location = { pathname: path };
  const timers = new Map();
  let timerId = 0;
  let onNewPosts;
  let onSettings;
  const context = {
    document: {
      documentElement: {
        hasAttribute(name) {
          assert.equal(name, "data-rosewash-x-expand-replies");
          return autoExpand;
        }
      },
      querySelectorAll(selector) {
        assert.equal(selector, "main article a[aria-current='page'][href]");
        for (const [index, row] of rows.entries()) row.nextElementSibling = rows[index + 1];
        return rows.flatMap((row) => row.currentLinks);
      }
    },
    Node: { ELEMENT_NODE: 1 },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(_target, options) {
        if (options.attributeFilter) onSettings = this.callback;
        else onNewPosts = this.callback;
      }
      disconnect() { onNewPosts = undefined; }
    },
    window: {
      location, navigation,
      setTimeout(callback) { timers.set(++timerId, callback); return timerId; },
      clearTimeout(id) { timers.delete(id); }
    }
  };

  vm.runInNewContext(await readFile(new URL("../src/sites/x.js", import.meta.url), "utf8"), context);
  return {
    addPost(post) {
      onNewPosts?.([{ addedNodes: [post] }]);
      for (const [id, callback] of timers) {
        timers.delete(id);
        callback();
      }
    },
    navigate(path) {
      location.pathname = path;
      navigation.dispatchEvent(new Event("currententrychange"));
    },
    setAutoExpand(value) {
      autoExpand = value;
      onSettings();
    }
  };
}

function truncatedPost(id, detail = false) {
  const pathname = "/reader/status/" + id;
  const post = {
    nodeType: 1,
    matches: (selector) => selector.startsWith("article, "),
    closest: (selector) => selector === "li" ? row : null,
    parentElement: { getAttribute: () => pathname },
    querySelectorAll(selector) {
      assert.equal(selector, ".text-body.whitespace-pre-wrap > button[type='button'][lang][class~='text-[length:inherit]']");
      return buttons;
    }
  };
  const link = {
    pathname,
    closest: (selector) => selector === "article" ? post : null
  };
  const articles = detail ? [] : [post];
  const row = {
    parentElement: { tagName: "UL" },
    currentLinks: detail ? [link] : [],
    querySelectorAll(selector) {
      assert.equal(selector, ":scope > div > [role='link'][data-href] > article");
      return articles;
    }
  };
  const button = { clicks: 0, closest: () => post, click() { this.clicks++; } };
  const buttons = [button];
  return { row, post, articles, button, buttons, link };
}

test("expands text in replies after the detail post and skips ancestors and quotes", async () => {
  const ancestor = truncatedPost("10");
  const detail = truncatedPost("20", true);
  const reply = truncatedPost("30");
  const chainedReply = truncatedPost("31");
  const quote = truncatedPost("20", true);
  reply.articles.push(chainedReply.post);
  reply.buttons.push(quote.button);
  ancestor.row.currentLinks.push({ ...quote.link, closest: () => quote.post });

  const rows = [ancestor.row, detail.row, reply.row];
  const runtime = await replyRuntime({ path: "/reader/status/20", rows, autoExpand: true });
  assert.deepEqual([ancestor, detail, reply, chainedReply, quote].map(({ button }) => button.clicks), [0, 0, 1, 1, 0]);

  // Added replies expand without re-clicking a button that is still loading.
  const added = truncatedPost("40");
  rows.push(added.row);
  runtime.addPost(added.post);
  assert.equal(reply.button.clicks, 1);
  assert.equal(added.button.clicks, 1);

  runtime.setAutoExpand(false);
  const paused = truncatedPost("50");
  rows.push(paused.row);
  runtime.addPost(paused.post);
  assert.equal(paused.button.clicks, 0);

  runtime.setAutoExpand(true);
  assert.equal(paused.button.clicks, 1);
});

test("waits for the detail post to mount and follows in-page navigation", async () => {
  const reply = truncatedPost("30");
  const rows = [reply.row];
  const runtime = await replyRuntime({ path: "/home", rows, autoExpand: true });
  assert.equal(reply.button.clicks, 0);
  runtime.navigate("/reader/status/20");
  assert.equal(reply.button.clicks, 0);

  const detail = truncatedPost("20", true);
  rows.unshift(detail.row);
  runtime.addPost(detail.post);
  assert.equal(reply.button.clicks, 1);

  const recycled = truncatedPost("40");
  recycled.buttons[0] = reply.button;
  reply.button.closest = () => recycled.post;
  rows[1] = recycled.row;
  runtime.addPost(recycled.post);
  assert.equal(reply.button.clicks, 2);

  const homePost = truncatedPost("50");
  rows.push(homePost.row);
  runtime.navigate("/home");
  runtime.addPost(homePost.post);
  assert.equal(homePost.button.clicks, 0);
  runtime.navigate("/reader/status/20/photo/1");
  assert.equal(homePost.button.clicks, 0);
});

test("auto-expand uses its own setting without a layout or viewport requirement", async () => {
  const detail = truncatedPost("20", true);
  const reply = truncatedPost("30");
  const runtime = await replyRuntime({ path: "/reader/status/20", rows: [detail.row, reply.row] });
  assert.equal(reply.button.clicks, 0);
  runtime.setAutoExpand(true);
  assert.equal(reply.button.clicks, 1);
});

test("uses X's icon-only navigation in the compact rail", async () => {
  const css = await readFile(new URL("../src/sites/x.css", import.meta.url), "utf8");
  const shell = css.match(/body > div:has\(> div > div > div > \[data-rail-overflow\]\)\s*\{([^}]*)\}/)?.[1];
  const rail = css.match(/div:has\(> div > \[data-rail-overflow\]\)\s*\{([^}]*)\}/)?.[1];

  assert.ok(shell);
  assert.ok(rail);
  assert.match(shell, /--x-sidebar-wide:\s*0 !important/);
  assert.match(shell, /max-width:\s*none !important/);
  assert.match(rail, /flex:\s*0 0 var\(--rosewash-x-rail\) !important/);
});

test("leaves X timelines, wheel behavior, and thread pages native", async () => {
  const css = await readFile(new URL("../src/sites/x.css", import.meta.url), "utf8");
  const runtime = await readFile(new URL("../src/sites/x.js", import.meta.url), "utf8");

  assert.doesNotMatch(runtime, /data-rosewash-x-home/);
  assert.doesNotMatch(runtime, /data-rosewash-x-timeline/);
  assert.doesNotMatch(runtime, /data-rosewash-x-cell/);
  assert.doesNotMatch(runtime, /data-rosewash-x-detail/);
  assert.doesNotMatch(runtime, /function layoutHome/);
  assert.doesNotMatch(runtime, /function layoutDetail/);
  assert.doesNotMatch(runtime, /addEventListener\("wheel"/);
  assert.doesNotMatch(runtime, /event\.preventDefault\(\)/);
  assert.doesNotMatch(runtime, /window\.addEventListener\("scroll"/);
  assert.doesNotMatch(css, /data-rosewash-x-home/);
  assert.doesNotMatch(css, /data-rosewash-x-timeline/);
  assert.doesNotMatch(css, /data-rosewash-x-cell/);
  assert.doesNotMatch(css, /data-rosewash-x-detail/);
  assert.doesNotMatch(css, /@media \(min-width: 1280px\)/);
  assert.doesNotMatch(css, /animation-timeline:\s*scroll/);
});

test("centers the X grid and applies the selected width to the timeline", async () => {
  const css = await readFile(new URL("../src/sites/x.css", import.meta.url), "utf8");
  const rule = css.match(
    /html\[data-rosewash-x-compact\]\s+div:has\(> div > \[data-rail-overflow\]\) \+ div:has\(> main \+ aside\) \{([^}]*)\}/
  )?.[1];

  assert.ok(rule);
  assert.match(rule, /flex:\s*0 0 var\(--rosewash-x-column\) !important/);
  assert.match(rule, /grid-template-columns:\s*minmax\(0, 1fr\) !important/);
  assert.match(rule, /margin-inline-start:\s*var\(--rosewash-x-column-offset\) !important/);
  assert.match(css, /--rosewash-x-column-offset:\s*max\(\s*12px,\s*calc\(\(100vw - var\(--rosewash-x-column\)\) \/ 2 - var\(--rosewash-x-rail\)\)\s*\)/);
  assert.match(rule, /--x-main-column-width:\s*var\(--rosewash-x-column\) !important/);
  assert.match(rule, /--x-timeline-max-width:\s*var\(--x-main-column-width\) !important/);
});

test("keeps the compact single-column layout from 720px", async () => {
  const css = await readFile(new URL("../src/sites/x.css", import.meta.url), "utf8");

  assert.match(css, /@media \(min-width: 720px\)/);
  assert.match(
    css,
    /--rosewash-x-column:\s*min\(\s*var\(--rosewash-x-single\),\s*calc\(100vw - var\(--rosewash-x-rail\) - 24px\)\s*\)/
  );
});

test("hides the X sidebar and dock in compact mode", async () => {
  const css = await readFile(new URL("../src/sites/x.css", import.meta.url), "utf8");
  const rule = css.match(
    /html\[data-rosewash-x-compact\]\s+div:has\(> div > \[data-rail-overflow\]\) \+ div > main \+ aside,\s+html\[data-rosewash-x-compact\] \[data-slot="xds-dock"\]\s*\{([^}]*)\}/
  )?.[1];

  assert.ok(rule);
  assert.match(rule, /display:\s*none !important/);
  assert.doesNotMatch(css, /inset-inline-start:\s*calc\([^)]*--rosewash-x-single/);
});

test("exposes snapped X single-column widths in settings", async () => {
  const html = await readFile(new URL("../options.html", import.meta.url), "utf8");
  const options = await readFile(new URL("../src/options/options.js", import.meta.url), "utf8");
  const content = await readFile(new URL("../src/content/content.js", import.meta.url), "utf8");
  const input = html.match(/<input id="x-single-column-width"[^>]+>/)?.[0];

  assert.ok(input);
  assert.match(input, /type="range"/);
  assert.match(input, /min="0"/);
  assert.match(input, /max="3"/);
  assert.match(input, /step="1"/);
  assert.match(options, /core\.X_SINGLE_COLUMN_WIDTHS\[Number\(xSingleWidthInput\.value\)\]/);
  assert.match(content, /`\$\{settings\.xSingleColumnWidth\}px`/);
  assert.match(content, /X_SINGLE_WIDTH_PROPERTY/);
});
