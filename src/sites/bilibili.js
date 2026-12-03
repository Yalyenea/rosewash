(function () {
  "use strict";

  const LAYOUT_ATTRIBUTE = "data-rosewash-bilibili-layout";
  const LAYOUT_EVENT = "rosewash:bilibili-layout-change";
  const COMMENT_PANEL_ATTRIBUTE = "data-rosewash-bilibili-comment-panel";
  const PAGE_ATTRIBUTES = {
    dynamic: "data-rosewash-bilibili-dynamic",
    home: "data-rosewash-bilibili-home",
    read: "data-rosewash-bilibili-read",
    video: "data-rosewash-bilibili-video"
  };
  const VIDEO_PROPERTIES = {
    x: "--rosewash-bilibili-comment-x",
    top: "--rosewash-bilibili-comment-top",
    width: "--rosewash-bilibili-comment-width",
    height: "--rosewash-bilibili-comment-height"
  };

  let timer = 0;
  let videoObserving = false;
  let videoElements = [];
  let commentScrollTarget = null;
  let commentShadowRoot;
  let commentHeaderStyle;
  let episodeToggle;
  const rootObserver = new MutationObserver(handleRootChange);
  const videoObserver = new MutationObserver(schedule);
  const videoResizeObserver = new ResizeObserver(schedule);
  const commentObserver = new MutationObserver(schedule);

  function pageKind() {
    const host = String(window.location.hostname || "").toLowerCase();
    const path = window.location.pathname || "/";
    if (host === "t.bilibili.com" || /^\/v\/popular(?:\/|$)/.test(path)) {
      return "dynamic";
    }
    if (/^\/(?:video|bangumi\/play|cheese\/play|list)\//.test(path)) {
      return "video";
    }
    if (/^\/(?:read\/cv\d+|opus\/\d+)/.test(path)) {
      return "read";
    }
    if ((host === "www.bilibili.com" || host === "bilibili.com" || !host)
      && (path === "/" || path === "/index.html")) {
      return "home";
    }
    return "";
  }

  function clearCommentPanel() {
    syncCommentScroll(null);
    const root = document.documentElement;
    root.removeAttribute(COMMENT_PANEL_ATTRIBUTE);
    for (const property of Object.values(VIDEO_PROPERTIES)) root.style.removeProperty(property);
  }

  function syncVideoComments(active) {
    if (!active) {
      clearCommentPanel();
      syncCommentHeader();
      syncEpisodeToggle(null);
      videoObserver.disconnect();
      videoResizeObserver.disconnect();
      if (videoObserving) {
        window.removeEventListener("resize", schedule);
        window.removeEventListener("scroll", schedule);
      }
      videoObserving = false;
      videoElements = [];
      return;
    }

    if (!videoObserving) {
      videoObserver.observe(document.documentElement, {
        childList: true,
        subtree: true
      });
      // Only the video comment panel depends on scrolling and viewport geometry.
      window.addEventListener("resize", schedule);
      window.addEventListener("scroll", schedule, { passive: true });
      videoObserving = true;
    }

    const comment = document.querySelector("#commentapp");
    const comments = comment?.querySelector("bili-comments");
    const header = comments?.shadowRoot?.querySelector("bili-comments-header-renderer");
    const leftColumn = document.querySelector(".left-container");
    const rightContent = document.querySelector(".right-container-inner");
    // Bilibili hydrates its server-rendered playlist before mounting comments.
    // Inserting a button into the original header earlier can break hydration.
    syncEpisodeToggle(comments ? rightContent : null);
    // Upgrading a custom element can create its shadow root and resize the host
    // without making any mutation visible to the document observer.
    const elements = [comment, leftColumn, rightContent, comments, header];
    if (elements.some((element, index) => element !== videoElements[index])) {
      videoResizeObserver.disconnect();
      videoElements = elements;
      for (const element of elements) {
        if (element) videoResizeObserver.observe(element);
      }
    }
    const panelActive = syncCommentPanel(comment, leftColumn, rightContent);
    syncCommentHeader(comments?.shadowRoot, panelActive ? header?.shadowRoot : undefined);
  }

  function syncCommentPanel(comment, leftColumn, rightContent) {
    if (!comment || !leftColumn || !rightContent) {
      clearCommentPanel();
      return false;
    }

    // Moving <bili-comments> (even through an ancestor) runs its unload/init
    // callbacks. Keep the native DOM intact and position its box beside the player.
    const { left: x, bottom, width } = rightContent.getBoundingClientRect();
    const top = Math.max(16, bottom + 18);
    const height = window.innerHeight - top - 16;
    if (width <= 0 || height <= 0 || x < 0 || x + width > window.innerWidth) {
      clearCommentPanel();
      return false;
    }

    const root = document.documentElement;
    for (const [key, value] of Object.entries({ x, top, width, height })) {
      const property = VIDEO_PROPERTIES[key];
      const next = `${value}px`;
      if (root.style.getPropertyValue(property) !== next) {
        root.style.setProperty(property, next);
      }
    }
    // During route changes and in narrow viewports, comments stay in normal
    // flow until the entire panel fits next to the player.
    root.toggleAttribute(COMMENT_PANEL_ATTRIBUTE, true);
    syncCommentScroll(comment);
    return true;
  }

  function syncCommentHeader(shadow, header) {
    if (shadow !== commentShadowRoot) {
      commentObserver.disconnect();
      commentShadowRoot = shadow;
      // The page can render or replace the header inside the comments shadow tree.
      if (shadow) commentObserver.observe(shadow, { childList: true, subtree: true });
    }

    if (header === commentHeaderStyle?.parentNode) return;

    commentHeaderStyle?.remove();
    commentHeaderStyle = undefined;
    if (!header) return;

    commentHeaderStyle = document.createElement("style");
    commentHeaderStyle.textContent = `
      #navbar { margin-bottom: 8px !important; }
      /* Keep an active draft in place if the floating editor appears. */
      #commentbox:not(:focus-within) {
        display: var(--rosewash-bilibili-inline-composer-display, block) !important;
      }
    `;
    header.append(commentHeaderStyle);
  }

  function syncEpisodeToggle(rightContent) {
    const collection = rightContent?.querySelector(".video-pod");
    const actions = collection?.querySelector(".video-pod__header > .header-top > .right");
    if (actions === episodeToggle?.parentNode) return;

    episodeToggle?.remove();
    episodeToggle = undefined;
    if (!actions) return;

    const toggle = document.createElement("button");
    toggle.type = "button";
    toggle.className = "rosewash-bilibili-episode-toggle";
    toggle.setAttribute("aria-expanded", "false");
    toggle.textContent = "展开选集";
    toggle.addEventListener("click", () => {
      const expanded = toggle.getAttribute("aria-expanded") === "false";
      toggle.setAttribute("aria-expanded", String(expanded));
      toggle.textContent = expanded ? "收起选集" : "展开选集";
      if (!expanded) return;

      // The site can pick an episode while the list is folded and cannot scroll.
      const list = collection.querySelector(".video-pod__list");
      const current = list?.querySelector(".pod-item:has(.active)");
      if (!current) return;
      const listBounds = list.getBoundingClientRect();
      const currentBounds = current.getBoundingClientRect();
      if (currentBounds.top < listBounds.top || currentBounds.bottom > listBounds.bottom) {
        list.scrollTop += currentBounds.top - listBounds.top;
      }
    });
    actions.prepend(toggle);
    episodeToggle = toggle;
  }

  function relayCommentScroll() {
    // Bilibili's next-page loader listens on window, even when the comments
    // themselves scroll in a separate panel.
    window.dispatchEvent(new Event("scroll"));
  }

  function syncCommentScroll(comment) {
    if (comment === commentScrollTarget) return;
    commentScrollTarget?.removeEventListener("scroll", relayCommentScroll);
    commentScrollTarget = comment;
    commentScrollTarget?.addEventListener("scroll", relayCommentScroll, { passive: true });
  }

  function sync() {
    timer = 0;
    const kind = document.documentElement.hasAttribute(LAYOUT_ATTRIBUTE)
      ? pageKind()
      : "";
    for (const [name, attribute] of Object.entries(PAGE_ATTRIBUTES)) {
      const active = kind === name;
      if (document.documentElement.hasAttribute(attribute) !== active) {
        document.documentElement.toggleAttribute(attribute, active);
      }
    }
    syncVideoComments(kind === "video");
  }

  function schedule() {
    if (timer) {
      return;
    }
    timer = window.setTimeout(sync, 16);
  }

  function handleRootChange() {
    if (timer) {
      window.clearTimeout(timer);
    }
    timer = 0;
    sync();
  }

  // Native navigation events also reach isolated content scripts when the page
  // changes its history from the main world.
  window.navigation.addEventListener("currententrychange", schedule);
  window.addEventListener("DOMContentLoaded", schedule);
  window.addEventListener("load", schedule);
  document.addEventListener(LAYOUT_EVENT, handleRootChange);
  rootObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [LAYOUT_ATTRIBUTE]
  });
  sync();
})();
