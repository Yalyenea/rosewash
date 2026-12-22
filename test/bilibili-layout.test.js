import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const runtimeSource = await readFile(new URL("../src/sites/bilibili.js", import.meta.url), "utf8");
const layoutAttribute = "data-rosewash-bilibili-layout";
const expandDescAttribute = "data-rosewash-bilibili-expand-desc";
const commentPanelAttribute = "data-rosewash-bilibili-comment-panel";
const pageAttributes = [
  "data-rosewash-bilibili-dynamic",
  "data-rosewash-bilibili-home",
  "data-rosewash-bilibili-read",
  "data-rosewash-bilibili-video"
];

function layoutRuntime({ host = "www.bilibili.com", path = "/", enabled = true, expandDesc = false, ready = true } = {}) {
  const attributes = new Set([
    ...(enabled ? [layoutAttribute] : []),
    ...(expandDesc ? [expandDescAttribute] : [])
  ]);
  const properties = new Map();
  const document = new EventTarget();
  const root = {
    hasAttribute: (name) => attributes.has(name),
    toggleAttribute: (name, active) => active ? attributes.add(name) : attributes.delete(name),
    removeAttribute: (name) => attributes.delete(name),
    style: {
      getPropertyValue: (name) => properties.get(name) || "",
      setProperty: (name, value) => properties.set(name, value),
      removeProperty: (name) => properties.delete(name)
    }
  };
  document.documentElement = root;
  const location = { hostname: host, pathname: path };
  const navigation = new EventTarget();
  const entries = [path];
  let index = 0;
  function commit() {
    location.pathname = entries[index];
    navigation.dispatchEvent(new Event("currententrychange"));
  }
  const pageHistory = {
    pushState(_data, _unused, url) {
      entries.splice(++index, entries.length, url);
      commit();
    },
    replaceState(_data, _unused, url) {
      entries[index] = url;
      commit();
    },
    back() { index--; commit(); },
    forward() { index++; commit(); }
  };
  const timers = new Map();
  const mutationObservers = new Map();
  const resizeTargets = new Set();
  let timerId = 0;
  let resized;
  const contentBounds = { left: 804, bottom: 400, width: 390 };
  const leftBounds = { left: 24, top: 80 };
  let collection = null;
  let rightContentPresent = true;
  let playerScreen = "normal";
  let playerPresent = true;
  const bodyClasses = new Set();
  document.body = {
    classList: {
      contains: (name) => bodyClasses.has(name),
      add: (name) => bodyClasses.add(name),
      remove: (name) => bodyClasses.delete(name)
    }
  };
  document.fullscreenElement = null;
  const playerContainer = {
    getAttribute: (name) => (name === "data-screen" ? playerScreen : null)
  };
  const rightContent = {
    getBoundingClientRect: () => contentBounds,
    querySelector: (selector) => selector === ".video-pod" ? collection : null
  };
  const leftColumn = {
    children: [],
    getBoundingClientRect: () => leftBounds,
    appendChild(node) {
      node.parentNode?.children?.splice(node.parentNode.children.indexOf(node), 1);
      node.parentNode = leftColumn;
      node.nextSibling = null;
      leftColumn.children.push(node);
    }
  };
  function mutation(target, attributeChange = false) {
    for (const [observer, records] of mutationObservers) {
      if (records.some((observed) => observed.target === target && observed.attributeChange === attributeChange)) {
        observer.callback();
      }
    }
  }
  function resize(target) {
    if (resizeTargets.has(target)) resized();
  }
  function createComment() {
    return Object.assign(new EventTarget(), {
      id: "commentapp", parentNode: null, nextSibling: null,
      querySelector(selector) { return selector === "bili-comments" ? this.comments : null; }
    });
  }
  let commentNode = createComment();
  const tagNode = { id: "tags", parentNode: null, nextSibling: null };
  leftColumn.appendChild(commentNode);
  leftColumn.appendChild(tagNode);
  commentNode.nextSibling = tagNode;
  let descNode = null;
  document.querySelector = (selector) => {
    if (!ready) return null;
    if (selector === "#commentapp") return commentNode;
    if (selector === ".left-container") return leftColumn;
    if (selector === ".right-container-inner" && rightContentPresent) return rightContent;
    if (selector === "#v_desc") return descNode;
    if ((selector === "#bilibili-player .bpx-player-container" || selector === ".bpx-player-container") && playerPresent) {
      return playerContainer;
    }
    return null;
  };
  document.createElement = (tagName) => {
    const attributes = new Map();
    return Object.assign(new EventTarget(), {
      tagName,
      parentNode: null,
      getAttribute: (name) => attributes.get(name) ?? null,
      setAttribute: (name, value) => attributes.set(name, value),
      remove() {
        const children = this.parentNode.children;
        children.splice(children.indexOf(this), 1);
        this.parentNode = null;
      }
    });
  };
  const window = Object.assign(new EventTarget(), {
    location, navigation, history: { ...pageHistory }, innerWidth: 1280, innerHeight: 900,
    setTimeout(callback) { timers.set(++timerId, callback); return timerId; },
    clearTimeout(id) { timers.delete(id); }
  });
  let scrollEvents = 0;
  window.addEventListener("scroll", () => scrollEvents++);
  class FakeCSSStyleSheet {
    replaceSync(text) { this.text = text; }
  }
  vm.runInNewContext(runtimeSource, {
    document, window, Event, CSSStyleSheet: FakeCSSStyleSheet,
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target, options) {
        if (options.attributeFilter && target === root) {
          assert.deepEqual(Array.from(options.attributeFilter), [layoutAttribute, expandDescAttribute]);
        }
        const records = mutationObservers.get(this) || [];
        records.push({ target, attributeChange: Boolean(options.attributeFilter) });
        mutationObservers.set(this, records);
      }
      disconnect() { mutationObservers.delete(this); }
    },
    ResizeObserver: class {
      constructor(callback) { resized = callback; }
      observe(target) { resizeTargets.add(target); }
      disconnect() { resizeTargets.clear(); }
    }
  });
  return {
    location,
    pageHistory,
    leftColumn,
    get commentNode() { return commentNode; },
    get commentPanelActive() { return attributes.has(commentPanelAttribute); },
    get scrollEvents() { return scrollEvents; },
    properties,
    resizeRightContent(bounds) {
      Object.assign(contentBounds, bounds);
      resize(rightContent);
    },
    setLeftBounds(bounds) {
      Object.assign(leftBounds, bounds);
      resize(leftColumn);
    },
    setPlayerScreen(mode) {
      playerScreen = mode;
      mutation(playerContainer, true);
    },
    setWebFullscreen(active) {
      if (active) bodyClasses.add("webscreen-fix");
      else bodyClasses.delete("webscreen-fix");
      mutation(document.body, true);
    },
    setNativeFullscreen(active) {
      document.fullscreenElement = active ? playerContainer : null;
      document.dispatchEvent(new Event("fullscreenchange"));
    },
    scrollWindow() {
      window.dispatchEvent(new Event("scroll"));
    },
    setRightContentPresent(value) {
      rightContentPresent = value;
      mutation(root);
    },
    replaceComment() {
      const previous = commentNode;
      const index = leftColumn.children.indexOf(previous);
      previous.parentNode = null;
      commentNode = createComment();
      commentNode.parentNode = leftColumn;
      leftColumn.children[index] = commentNode;
      mutation(root);
      return previous;
    },
    mountComments() {
      const comments = { shadowRoot: null };
      commentNode.comments = comments;
      mutation(root);
      return comments;
    },
    defineComments(comments) {
      let header;
      let threads = [];
      let threadQueries = 0;
      comments.shadowRoot = {
        querySelector: (selector) => selector === "bili-comments-header-renderer" ? header : null,
        querySelectorAll(selector) {
          if (selector === "bili-comment-thread-renderer") {
            threadQueries++;
            return threads;
          }
          return [];
        }
      };
      resize(comments);
      return {
        get threadQueries() { return threadQueries; },
        setThreads(nextThreads) {
          threads = nextThreads;
          mutation(comments.shadowRoot);
        },
        replaceHeader() {
          header = { shadowRoot: null };
          const host = header;
          mutation(comments.shadowRoot);
          return host;
        },
        defineHeader(host) {
          const shadowRoot = {
            children: [],
            append(node) {
              node.parentNode = this;
              this.children.push(node);
            }
          };
          host.shadowRoot = shadowRoot;
          resize(host);
          return shadowRoot;
        }
      };
    },
    replaceCollection() {
      const actions = {
        children: [],
        prepend(node) {
          node.parentNode = this;
          this.children.unshift(node);
        }
      };
      const current = { getBoundingClientRect: () => ({ top: 300, bottom: 330 }) };
      const list = {
        scrollTop: 0,
        getBoundingClientRect: () => ({ top: 100, bottom: 250 }),
        querySelector: (selector) => selector === ".pod-item:has(.active)" ? current : null
      };
      collection = {
        querySelector(selector) {
          if (selector === ".video-pod__header > .header-top > .right") return actions;
          if (selector === ".video-pod__list") return list;
          return null;
        }
      };
      mutation(root);
      return { actions, list };
    },
    setReady(value) {
      ready = value;
      mutation(root);
    },
    flush() {
      for (const [id, callback] of timers) {
        timers.delete(id);
        callback();
      }
    },
    setExpandDesc(active, viaObserver = false) {
      root.toggleAttribute(expandDescAttribute, active);
      if (viaObserver) mutation(root, true);
      else document.dispatchEvent(new Event("rosewash:bilibili-layout-change"));
    },
    setDesc({ collapsed = true, hydrated = true } = {}) {
      let clicks = 0;
      const basic = { style: { height: collapsed ? "84px" : "auto" } };
      const button = {
        textContent: collapsed ? "展开更多" : "收起",
        click() {
          clicks++;
          if (!hydrated) return;
          const nextExpanded = this.textContent.includes("展开");
          this.textContent = nextExpanded ? "收起" : "展开更多";
          basic.style.height = nextExpanded ? "auto" : "84px";
        }
      };
      descNode = {
        querySelector: (selector) => {
          if (selector === ".toggle-btn") return button;
          if (selector === ".basic-desc-info") return basic;
          return null;
        }
      };
      mutation(root);
      return {
        button,
        basic,
        get clicks() { return clicks; },
        hydrate() {
          hydrated = true;
          mutation(root);
        }
      };
    },
    setEnabled(active, viaObserver = false) {
      root.toggleAttribute(layoutAttribute, active);
      if (viaObserver) mutation(root, true);
      else document.dispatchEvent(new Event("rosewash:bilibili-layout-change"));
    },
    assertKind(kind) {
      assert.deepEqual(pageAttributes.filter((attribute) => attributes.has(attribute)),
        kind ? [`data-rosewash-bilibili-${kind}`] : []);
    }
  };
}

test("updates Bilibili route markers across home, video, read, and dynamic pages", () => {
  const runtime = layoutRuntime();
  runtime.assertKind("home");
  runtime.pageHistory.pushState(null, "", "/video/BV1xx411c7mD");
  runtime.flush();
  runtime.assertKind("video");
  assert.equal(runtime.commentNode.parentNode, runtime.leftColumn);
  runtime.pageHistory.replaceState(null, "", "/read/cv123456");
  runtime.flush();
  runtime.assertKind("read");
  assert.equal(runtime.commentNode.parentNode, runtime.leftColumn);
  assert.equal(runtime.leftColumn.children[0], runtime.commentNode);
  runtime.pageHistory.pushState(null, "", "/opus/987654321");
  runtime.flush();
  runtime.assertKind("read");
  runtime.pageHistory.pushState(null, "", "/v/popular/all");
  runtime.flush();
  runtime.assertKind("dynamic");
  runtime.pageHistory.pushState(null, "", "/anime");
  runtime.flush();
  runtime.assertKind("");

  const dynamicHost = layoutRuntime({ host: "t.bilibili.com", path: "/" });
  dynamicHost.assertKind("dynamic");
  dynamicHost.setEnabled(false);
  dynamicHost.assertKind("");
  dynamicHost.setEnabled(true, true);
  dynamicHost.assertKind("dynamic");
});

test("positions comments beside the player without reconnecting them and clears offsets when disabled", () => {
  const runtime = layoutRuntime({ path: "/video/BV1xx411c7mD" });
  const comment = runtime.commentNode;
  const top = "--rosewash-bilibili-comment-top";
  assert.equal(runtime.commentPanelActive, true);
  assert.equal(runtime.properties.get(top), "418px");
  assert.equal(runtime.properties.get("--rosewash-bilibili-comment-x"), "804px");
  assert.equal(runtime.properties.get("--rosewash-bilibili-comment-width"), "390px");
  assert.equal(runtime.properties.get("--rosewash-bilibili-comment-height"), "466px");
  assert.equal(comment.parentNode, runtime.leftColumn);

  runtime.resizeRightContent({ bottom: 600, width: 320 });
  runtime.flush();
  assert.equal(runtime.properties.get(top), "618px");
  assert.equal(runtime.properties.get("--rosewash-bilibili-comment-height"), "266px");
  assert.equal(runtime.properties.get("--rosewash-bilibili-comment-width"), "320px");
  // Repeated notifications keep the viewport's independent comment area stable.
  runtime.resizeRightContent({});
  runtime.flush();
  assert.equal(runtime.properties.get(top), "618px");
  runtime.setEnabled(false);
  assert.equal(runtime.commentPanelActive, false);
  assert.equal(runtime.properties.size, 0);
  assert.equal(comment.parentNode, runtime.leftColumn);
  runtime.setEnabled(true);
  assert.equal(runtime.commentNode, comment);
  assert.equal(comment.parentNode, runtime.leftColumn);
  assert.equal(runtime.properties.get(top), "618px");
});

test("handles delayed video containers and comments replaced by the site", () => {
  const runtime = layoutRuntime({ path: "/video/BV1xx411c7mD", ready: false });
  assert.equal(runtime.commentPanelActive, false);
  assert.equal(runtime.properties.size, 0);
  runtime.setReady(true);
  runtime.flush();
  assert.equal(runtime.properties.get("--rosewash-bilibili-comment-top"), "418px");

  const previous = runtime.replaceComment();
  runtime.flush();
  assert.notEqual(runtime.commentNode, previous);
  assert.equal(previous.parentNode, null);
  assert.equal(runtime.commentNode.parentNode, runtime.leftColumn);
  assert.equal(runtime.properties.get("--rosewash-bilibili-comment-top"), "418px");
});

test("keeps comments in native flow when the side panel cannot fit or its anchor is replaced", async () => {
  const runtime = layoutRuntime({ path: "/video/BV1xx411c7mD" });
  const comments = runtime.defineComments(runtime.mountComments());
  const header = comments.defineHeader(comments.replaceHeader());
  runtime.flush();
  assert.equal(runtime.commentPanelActive, true);
  assert.equal(header.children.length, 1);

  runtime.resizeRightContent({ bottom: 900 });
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
  assert.equal(runtime.properties.size, 0);
  assert.equal(header.children.length, 0);
  runtime.commentNode.dispatchEvent(new Event("scroll"));
  assert.equal(runtime.scrollEvents, 0);

  runtime.resizeRightContent({ bottom: 400, left: 1000 });
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
  runtime.resizeRightContent({ left: 804 });
  runtime.flush();
  assert.equal(runtime.commentPanelActive, true);
  assert.equal(header.children.length, 1);

  runtime.pageHistory.pushState(null, "", "/video/BV1yy411c7mD");
  runtime.setRightContentPresent(false);
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
  assert.equal(runtime.properties.size, 0);
  assert.equal(runtime.commentNode.parentNode, runtime.leftColumn);
  runtime.setRightContentPresent(true);
  runtime.flush();
  assert.equal(runtime.commentPanelActive, true);

  const css = await readFile(new URL("../src/sites/bilibili.css", import.meta.url), "utf8");
  assert.match(css, new RegExp(`\\[${commentPanelAttribute}\\] \\.left-container #commentapp \\{\\s*position: fixed`));
});

test("updates and removes layout controls as Bilibili replaces the video components", () => {
  const runtime = layoutRuntime({ path: "/video/BV1xx411c7mD" });
  const collection = runtime.replaceCollection();
  runtime.flush();
  assert.equal(collection.actions.children.length, 0);

  const commentsHost = runtime.mountComments();
  runtime.flush();
  const comments = runtime.defineComments(commentsHost);
  runtime.flush();

  const firstHost = comments.replaceHeader();
  runtime.flush();
  const header = comments.defineHeader(firstHost);
  runtime.flush();
  assert.deepEqual(header.children.map((element) => element.tagName), ["style"]);

  const [toggle] = collection.actions.children;
  assert.equal(toggle.type, "button");
  assert.equal(toggle.getAttribute("aria-expanded"), "false");
  toggle.dispatchEvent(new Event("click"));
  assert.equal(toggle.getAttribute("aria-expanded"), "true");
  assert.equal(collection.list.scrollTop, 200);
  toggle.dispatchEvent(new Event("click"));
  assert.equal(toggle.getAttribute("aria-expanded"), "false");

  const nextHost = comments.replaceHeader();
  runtime.flush();
  const nextHeader = comments.defineHeader(nextHost);
  const nextCollection = runtime.replaceCollection();
  runtime.flush();
  assert.equal(header.children.length, 0);
  assert.equal(collection.actions.children.length, 0);
  assert.equal(nextHeader.children.length, 1);
  assert.equal(nextCollection.actions.children.length, 1);

  runtime.setEnabled(false);
  assert.equal(nextHeader.children.length, 0);
  assert.equal(nextCollection.actions.children.length, 0);
});

test("notifies Bilibili's page loader when comments scroll and removes old listeners", () => {
  const runtime = layoutRuntime({ path: "/video/BV1xx411c7mD" });
  runtime.commentNode.dispatchEvent(new Event("scroll"));
  assert.equal(runtime.scrollEvents, 1);
  runtime.flush();

  const previous = runtime.replaceComment();
  runtime.flush();
  previous.dispatchEvent(new Event("scroll"));
  assert.equal(runtime.scrollEvents, 1);
  runtime.commentNode.dispatchEvent(new Event("scroll"));
  assert.equal(runtime.scrollEvents, 2);

  runtime.setEnabled(false);
  runtime.commentNode.dispatchEvent(new Event("scroll"));
  assert.equal(runtime.scrollEvents, 2);
});

test("preserves Bilibili categories and video selectors while hiding selected service entries and promotions", async () => {
  const css = await readFile(new URL("../src/sites/bilibili.css", import.meta.url), "utf8");
  const videoRule = css.match(/html\[data-rosewash-bilibili-video\] :is\(([\s\S]*?)\) \{\s*display:\s*none !important;/)?.[1];
  const homeRule = css.match(/html\[data-rosewash-bilibili-home\] :is\(([\s\S]*?)\) \{\s*display:\s*none !important;/)?.[1];

  assert.ok(videoRule);
  assert.match(videoRule, /\.recommend-list-v1/);
  assert.match(videoRule, /\.rec-list/);
  assert.match(videoRule, /\.pop-live-small-mode/);
  assert.match(videoRule, /\.video-card-ad-small/);
  assert.doesNotMatch(videoRule, /\.up-panel-container|#multi_page|\.video-pod/);

  assert.ok(homeRule);
  assert.match(homeRule, /\.bili-header__banner/);
  assert.doesNotMatch(homeRule, /\.bili-header__channel/);
  assert.match(homeRule, /\.bili-feed4 > \.header-channel/);
  assert.match(homeRule, /\.fixed-channel-shim/);
  assert.match(homeRule, /\.recommended-swipe/);
  for (const link of ["show.bilibili.com", "manga.bilibili.com", "/match/", "app.bilibili.com"]) {
    assert.ok(css.includes(link));
  }
  assert.match(css, /\.left-entry__item:has\(> a:is\(/);
  assert.match(css, /\.bili-header \.vip-entry/);
  assert.match(css, /\.bili-header \.game-download-notify-entry-wrap/);
  assert.doesNotMatch(css, /\.bili-header \.left-loc-entry/);
  assert.match(css, /\.bili-header \.vip-login-tip/);
});

test("exposes Bilibili layout controls in popup and settings", async () => {
  const popupHtml = await readFile(new URL("../popup.html", import.meta.url), "utf8");
  const optionsHtml = await readFile(new URL("../options.html", import.meta.url), "utf8");
  const options = await readFile(new URL("../src/options/options.js", import.meta.url), "utf8");
  const content = await readFile(new URL("../src/content/content.js", import.meta.url), "utf8");

  assert.match(popupHtml, /id="bilibili-layout-row"/);
  assert.match(optionsHtml, /id="bilibili-layout"/);
  assert.match(optionsHtml, /id="bilibili-auto-expand-desc"/);
  assert.match(optionsHtml, /id="bilibili-column-width"/);
  assert.match(options, /core\.BILIBILI_COLUMN_WIDTHS\[Number\(bilibiliWidthInput\.value\)\]/);
  assert.match(content, /core\.isBilibiliHost\(host\)/);
  assert.match(content, /`\$\{settings\.bilibiliColumnWidth\}px`/);
});

test("auto-expands Bilibili video descriptions independently of layout and respects manual collapse", () => {
  const runtime = layoutRuntime({ path: "/video/BV1xx411c7mD", enabled: false, expandDesc: true });
  runtime.assertKind("");

  // Before hydration, clicking does not mark the route expanded; after hydration it succeeds once.
  const desc = runtime.setDesc({ collapsed: true, hydrated: false });
  runtime.flush();
  assert.equal(desc.clicks, 1);
  assert.equal(desc.button.textContent, "展开更多");

  desc.hydrate();
  runtime.flush();
  assert.equal(desc.clicks, 2);
  assert.equal(desc.button.textContent, "收起");
  assert.equal(desc.basic.style.height, "auto");

  // Manual collapse on the same video is not overridden.
  desc.button.click();
  assert.equal(desc.button.textContent, "展开更多");
  runtime.flush();
  assert.equal(desc.button.textContent, "展开更多");
  assert.equal(desc.clicks, 3);

  // Navigating to another video auto-expands the new video's description.
  runtime.pageHistory.pushState(null, "", "/video/BV1yy411c7mD");
  const nextDesc = runtime.setDesc({ collapsed: true, hydrated: true });
  runtime.flush();
  assert.equal(nextDesc.clicks, 1);
  assert.equal(nextDesc.button.textContent, "收起");

  // Disabling then re-enabling expands a collapsed description on the current video.
  runtime.setExpandDesc(false);
  nextDesc.button.click();
  assert.equal(nextDesc.button.textContent, "展开更多");
  runtime.setExpandDesc(true, true);
  assert.equal(nextDesc.button.textContent, "收起");
});

test("exits the fixed comment panel for widescreen, fullscreen, mini-player, stacked columns, and tiny gaps", () => {
  const runtime = layoutRuntime({ path: "/video/BV1xx411c7mD" });
  assert.equal(runtime.commentPanelActive, true);

  // Widescreen / web fullscreen / native fullscreen / mini player disable the sidebar panel.
  for (const mode of ["wide", "web", "full", "mini"]) {
    runtime.setPlayerScreen(mode);
    runtime.flush();
    assert.equal(runtime.commentPanelActive, false, `mode ${mode} should clear comment panel`);
    runtime.setPlayerScreen("normal");
    runtime.flush();
    assert.equal(runtime.commentPanelActive, true, `returning from ${mode} should restore comment panel`);
  }

  runtime.setWebFullscreen(true);
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
  runtime.setWebFullscreen(false);
  runtime.flush();
  assert.equal(runtime.commentPanelActive, true);

  runtime.setNativeFullscreen(true);
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
  runtime.setNativeFullscreen(false);
  runtime.flush();
  assert.equal(runtime.commentPanelActive, true);

  // Reject tiny unusable panel heights/widths and stacked single-column layouts.
  runtime.resizeRightContent({ bottom: 720 }); // height = 900 - 738 - 16 = 146 < 200
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
  runtime.resizeRightContent({ bottom: 400, width: 240 }); // width < 260
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
  runtime.resizeRightContent({ width: 390 });
  runtime.flush();
  assert.equal(runtime.commentPanelActive, true);

  runtime.setLeftBounds({ width: 0, right: 0 });
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
  runtime.setLeftBounds({ width: 760, right: 784 });
  runtime.flush();
  assert.equal(runtime.commentPanelActive, true);
  runtime.setLeftBounds({ width: 800, right: 824 }); // overlaps right column left: 804
  runtime.flush();
  assert.equal(runtime.commentPanelActive, false);
});

test("reconciles compact comment shadow stylesheets and skips shadow traversal on pure window scroll", () => {
  const runtime = layoutRuntime({ path: "/video/BV1xx411c7mD" });
  const commentsHost = runtime.mountComments();
  runtime.flush();
  const comments = runtime.defineComments(commentsHost);
  runtime.flush();

  const makeThread = () => {
    const baseSheet = { native: true };
    const actionsShadow = { adoptedStyleSheets: [baseSheet] };
    const commentShadow = {
      adoptedStyleSheets: [baseSheet],
      querySelector: (s) => (s === "bili-comment-action-buttons-renderer" ? { shadowRoot: actionsShadow } : null)
    };
    const threadShadow = {
      adoptedStyleSheets: [baseSheet],
      querySelector: (s) => (s === "bili-comment-renderer" ? { shadowRoot: commentShadow } : null)
    };
    return { shadowRoot: threadShadow, commentShadow, actionsShadow, baseSheet };
  };

  const first = makeThread();
  comments.setThreads([first]);
  runtime.flush();
  assert.equal(first.shadowRoot.adoptedStyleSheets.length, 2);
  assert.equal(first.commentShadow.adoptedStyleSheets.length, 2);
  assert.equal(first.actionsShadow.adoptedStyleSheets.length, 2);

  // Pure window scroll updates geometry without re-querying all comment threads.
  const queriesBeforeScroll = comments.threadQueries;
  runtime.scrollWindow();
  runtime.flush();
  assert.equal(comments.threadQueries, queriesBeforeScroll);

  // Replacing threads cleans up styles on detached shadow roots and styles new ones.
  const second = makeThread();
  comments.setThreads([second]);
  runtime.flush();
  assert.deepEqual(Array.from(first.shadowRoot.adoptedStyleSheets), [first.baseSheet]);
  assert.deepEqual(Array.from(first.commentShadow.adoptedStyleSheets), [first.baseSheet]);
  assert.equal(second.shadowRoot.adoptedStyleSheets.length, 2);

  // Disabling restores all remaining shadow roots.
  runtime.setEnabled(false);
  assert.deepEqual(Array.from(second.shadowRoot.adoptedStyleSheets), [second.baseSheet]);
  assert.deepEqual(Array.from(second.actionsShadow.adoptedStyleSheets), [second.baseSheet]);
});
