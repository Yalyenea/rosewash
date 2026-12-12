import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

async function replyRuntime({ path = "/", rows = [], legacyCells = [], autoExpand = false } = {}) {
  const navigation = new EventTarget();
  const location = { pathname: path };
  const timers = new Map();
  let timerId = 0;
  let onNewPosts;
  let onSettings;
  let replyAttributes;
  const context = {
    document: {
      documentElement: {
        hasAttribute(name) {
          assert.equal(name, "data-rosewash-x-expand-replies");
          return autoExpand;
        }
      },
      querySelectorAll(selector) {
        if (selector.startsWith("[data-testid='primaryColumn'] section[role='region']")) {
          for (const [index, cell] of legacyCells.entries()) cell.nextElementSibling = legacyCells[index + 1];
          return legacyCells.flatMap((cell) => cell.permalinks || []);
        }
        assert.equal(selector, "main article a[aria-current='page'][href]");
        for (const [index, row] of rows.entries()) row.nextElementSibling = rows[index + 1];
        return rows.flatMap((row) => row.currentLinks);
      }
    },
    Node: { ELEMENT_NODE: 1 },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(_target, options) {
        if (options.childList) {
          onNewPosts = this.callback;
          replyAttributes = new Set(options.attributeFilter);
        } else {
          onSettings = this.callback;
        }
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
  function deliver(record) {
    onNewPosts?.([record]);
    for (const [id, callback] of timers) {
      timers.delete(id);
      callback();
    }
  }
  return {
    addPost(post) {
      deliver({ type: "childList", addedNodes: [post] });
    },
    changePostAttribute(target, name) {
      if (replyAttributes.has(name)) deliver({ type: "attributes", target });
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
  const replyLink = {
    pathname,
    matches: (selector) => selector.includes("[role='link'][data-href]"),
    getAttribute() { return this.pathname; }
  };
  const post = {
    nodeType: 1,
    matches: (selector) => selector.startsWith("article, "),
    closest: (selector) => selector === "li" ? row : null,
    parentElement: replyLink,
    querySelectorAll(selector) {
      assert.equal(selector, ".text-body.whitespace-pre-wrap > button[type='button'][lang][class~='text-[length:inherit]']");
      return buttons;
    }
  };
  const link = {
    pathname,
    matches: (selector) => selector.includes("a[aria-current='page'][href]"),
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

function legacyCell(post = null, sectionHeading = false) {
  return {
    matches: (selector) => selector === "[data-testid='cellInnerDiv']",
    querySelector: (selector) => selector === "article[data-testid='tweet']" ? post : sectionHeading
  };
}

function legacyPost(id) {
  const post = {
    nodeType: 1,
    matches: (selector) => selector.startsWith("article, "),
    querySelectorAll(selector) {
      if (selector === "a[href*='/status/']:has(time):not([role='link'] *)") return [permalink];
      assert.equal(selector, "button[data-testid='tweet-text-show-more-link']:not([role='link'] *)");
      return buttons;
    }
  };
  const cell = legacyCell(post);
  const permalink = {
    pathname: `/reader/status/${id}`,
    matches: (selector) => selector.includes("a[href*='/status/']:has(time)"),
    closest: (selector) => selector === "article" ? post : cell.matches(selector) ? cell : null
  };
  cell.permalinks = [permalink];
  const button = { clicks: 0, closest: () => post, click() { this.clicks++; } };
  const buttons = [button];
  return { post, cell, permalink, button, buttons };
}

test("expands only conversation replies in legacy X after the current post", async () => {
  const ancestor = legacyPost("10");
  const detail = legacyPost("20");
  const reply = legacyPost("30");
  const quote = legacyPost("40");
  const suggested = legacyPost("50");
  reply.buttons.push(quote.button);

  const legacyCells = [ancestor.cell, detail.cell, legacyCell(), reply.cell, legacyCell(null, true), suggested.cell];
  const runtime = await replyRuntime({ path: "/reader/status/20", legacyCells, autoExpand: true });
  assert.deepEqual([ancestor, detail, reply, quote, suggested].map(({ button }) => button.clicks), [0, 0, 1, 0, 0]);

  const added = legacyPost("60");
  legacyCells.splice(4, 0, added.cell);
  runtime.addPost(added.post);
  assert.equal(reply.button.clicks, 1);
  assert.equal(added.button.clicks, 1);

  reply.permalink.pathname = "/reader/status/70";
  runtime.changePostAttribute(reply.permalink, "href");
  runtime.changePostAttribute(reply.permalink, "href");
  assert.equal(reply.button.clicks, 2);
  assert.equal(suggested.button.clicks, 0);
});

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

test("expands replies when X updates an existing current-post link or recycles a row in place", async () => {
  const detail = truncatedPost("20", true);
  const reply = truncatedPost("30");
  detail.row.currentLinks.length = 0;
  const runtime = await replyRuntime({ path: "/home", rows: [detail.row, reply.row], autoExpand: true });
  runtime.navigate("/reader/status/20");
  assert.equal(reply.button.clicks, 0);

  detail.row.currentLinks.push(detail.link);
  runtime.changePostAttribute(detail.link, "aria-current");
  assert.equal(reply.button.clicks, 1);

  const replyLink = reply.post.parentElement;
  replyLink.pathname = "/reader/status/40";
  runtime.changePostAttribute(replyLink, "data-href");
  runtime.changePostAttribute(replyLink, "data-href");
  assert.equal(reply.button.clicks, 2);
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
  const grid = css.match(/div:has\(> div > div > \[data-rail-overflow\]\)\s*\{([^}]*)\}/)?.[1];

  assert.ok(shell);
  assert.ok(grid);
  assert.match(shell, /--x-sidebar-wide:\s*0 !important/);
  assert.match(shell, /max-width:\s*none !important/);
  assert.match(grid, /grid-template-columns:\s*var\(--rosewash-x-rail\) minmax\(0, 1fr\) !important/);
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
  assert.match(rule, /grid-template-columns:\s*minmax\(0, 1fr\) !important/);
  assert.match(rule, /inline-size:\s*min\(var\(--x-main-column-width\), calc\(100% - 24px\)\) !important/);
  assert.match(rule, /margin-inline:\s*auto !important/);
  assert.match(rule, /--x-main-column-width:\s*var\(--rosewash-x-single\) !important/);
  assert.match(rule, /--x-timeline-max-width:\s*var\(--x-main-column-width\) !important/);
});

test("keeps the compact single-column layout from 720px", async () => {
  const css = await readFile(new URL("../src/sites/x.css", import.meta.url), "utf8");

  assert.match(css, /@media \(min-width: 720px\)/);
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
