(function () {
  "use strict";

  const LAYOUT_ATTRIBUTE = "data-rosewash-bilibili-layout";
  const EXPAND_DESC_ATTRIBUTE = "data-rosewash-bilibili-expand-desc";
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
  const MIN_PANEL_WIDTH = 260;
  const MIN_PANEL_HEIGHT = 200;
  const MAX_DESC_EXPAND_ATTEMPTS = 8;
  const NON_SIDEBAR_SCREENS = new Set(["wide", "web", "full", "mini"]);

  let timer = 0;
  let videoObserving = false;
  let descObserving = false;
  let relayingScroll = false;
  let shadowStylesDirty = true;
  let videoElements = [];
  let observedPlayer = null;
  let observedBody = null;
  let commentScrollTarget = null;
  let commentShadowRoot;
  let commentHeaderStyle;
  let episodeToggle;
  let descAttemptPath = "";
  let descAttemptCount = 0;
  let expandedDescPath = "";
  let shadowSheets = null;
  const styledShadows = new Map();
  const observedReplyShadows = new Set();

  const rootObserver = new MutationObserver(handleRootChange);
  const videoObserver = new MutationObserver(scheduleFull);
  const descObserver = new MutationObserver(schedule);
  const playerModeObserver = new MutationObserver(scheduleFull);
  const videoResizeObserver = new ResizeObserver(scheduleFull);
  const commentObserver = new MutationObserver(scheduleFull);
  const replyObserver = new MutationObserver(scheduleFull);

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

  function handleWindowScroll() {
    if (relayingScroll) return;
    schedule();
  }

  function getShadowSheets() {
    if (shadowSheets) return shadowSheets;
    if (typeof CSSStyleSheet !== "function") return null;

    const make = (cssText) => {
      const sheet = new CSSStyleSheet();
      sheet.replaceSync(cssText);
      return sheet;
    };

    // Compact editorial sidebar typography & geometry inside Bilibili's Shadow DOM:
    // 38px avatar rail, single-indent threaded replies with hairline rail, hidden
    // level/VIP badges, and a slim full-width composer.
    shadowSheets = {
      thread: make(`
        #replies { padding-left: 0 !important; }
        #div {
          margin-left: 40px !important;
          padding-bottom: 6px !important;
          border-bottom: 0 !important;
        }
      `),
      comment: make(`
        #body { padding-left: 40px !important; padding-top: 10px !important; }
        #user-avatar { left: 0 !important; top: 10px !important; width: 48px !important; height: 48px !important; transform-origin: left top !important; transform: var(--bili-comments-avatar-size, scale(0.625)) !important; }
        #header { margin-bottom: 2px !important; }
        #ornament, .sailing { display: none !important; }
        #tags { margin-top: 4px !important; }
        .tag { padding: 2px 6px !important; font-size: 11px !important; border-radius: 4px !important; }
      `),
      replies: make(`
        #expander {
          padding-left: 0 !important;
          margin-left: 40px !important;
          margin-top: 2px !important;
        }
        #view-more { font-size: 12px !important; margin-top: 2px !important; opacity: 0.78; }
      `),
      reply: make(`
        #body { padding: 4px 0 4px 26px !important; }
        #user-avatar { left: 0 !important; top: 5px !important; width: 20px !important; height: 20px !important; }
        #footer { padding-right: 0 !important; }
      `),
      actions: make(`
        :host {
          margin-top: 2px !important;
          flex-wrap: nowrap !important;
          column-gap: 10px !important;
          font-size: 11.5px !important;
          opacity: 0.78;
        }
        :host > :not(:first-child) { margin-left: 0 !important; }
        :host > *, button { white-space: nowrap !important; font-size: 11.5px !important; height: 20px !important; }
        #more { margin-right: 0 !important; width: 20px !important; height: 20px !important; }
      `),
      userInfo: make(`
        #user-level { display: none !important; }
        #user-name { font-weight: 500 !important; }
      `),
      avatar: make(`
        .layer:not(.center) { display: none !important; }
      `),
      box: make(`
        #user-avatar { display: none !important; }
        #comment-area { width: 100% !important; }
        #editor {
          padding: 5px 8px !important;
          border-radius: 6px !important;
          border-color: transparent !important;
          min-height: 32px !important;
        }
      `)
    };
    return shadowSheets;
  }

  function applySheet(nextStyled, shadowRoot, sheet) {
    if (!shadowRoot || !sheet || !Array.isArray(shadowRoot.adoptedStyleSheets)) return;
    if (!shadowRoot.adoptedStyleSheets.includes(sheet)) {
      shadowRoot.adoptedStyleSheets = [...shadowRoot.adoptedStyleSheets, sheet];
    }
    nextStyled.set(shadowRoot, sheet);
  }

  function removeSheet(shadowRoot, sheet) {
    if (Array.isArray(shadowRoot.adoptedStyleSheets) && shadowRoot.adoptedStyleSheets.includes(sheet)) {
      shadowRoot.adoptedStyleSheets = shadowRoot.adoptedStyleSheets.filter((item) => item !== sheet);
    }
  }

  function clearCommentShadowStyles() {
    for (const [shadowRoot, sheet] of styledShadows) {
      removeSheet(shadowRoot, sheet);
    }
    styledShadows.clear();
    replyObserver.disconnect();
    observedReplyShadows.clear();
    shadowStylesDirty = true;
  }

  function styleCommentUnit(nextStyled, unitShadow, unitSheet, sheets) {
    if (!unitShadow) return;
    applySheet(nextStyled, unitShadow, unitSheet);
    applySheet(nextStyled, unitShadow.querySelector?.("bili-comment-action-buttons-renderer")?.shadowRoot, sheets.actions);
    applySheet(nextStyled, unitShadow.querySelector?.("bili-comment-user-info")?.shadowRoot, sheets.userInfo);
    applySheet(nextStyled, unitShadow.querySelector?.("bili-avatar")?.shadowRoot, sheets.avatar);
  }

  function syncCommentShadowStyles(commentsShadow, active) {
    if (!active || !commentsShadow) {
      clearCommentShadowStyles();
      return;
    }

    const sheets = getShadowSheets();
    if (!sheets) return;

    const nextStyled = new Map();
    const nextReplyShadows = new Set();

    const header = commentsShadow.querySelector?.("bili-comments-header-renderer")?.shadowRoot;
    const composer = header?.querySelector?.("bili-comment-box")?.shadowRoot;
    applySheet(nextStyled, composer, sheets.box);

    const floatingComposer = document.querySelector?.(
      ".left-container > .bili-comments-bottom-fixed-wrapper bili-comment-box"
    )?.shadowRoot;
    applySheet(nextStyled, floatingComposer, sheets.box);

    const threads = commentsShadow.querySelectorAll?.("bili-comment-thread-renderer") || [];
    for (const thread of threads) {
      const threadShadow = thread.shadowRoot;
      if (!threadShadow) continue;
      applySheet(nextStyled, threadShadow, sheets.thread);

      const commentShadow = threadShadow.querySelector?.("bili-comment-renderer")?.shadowRoot;
      styleCommentUnit(nextStyled, commentShadow, sheets.comment, sheets);

      const repliesShadow = threadShadow.querySelector?.("bili-comment-replies-renderer")?.shadowRoot;
      if (repliesShadow) {
        applySheet(nextStyled, repliesShadow, sheets.replies);
        nextReplyShadows.add(repliesShadow);
        const replies = repliesShadow.querySelectorAll?.("bili-comment-reply-renderer") || [];
        for (const reply of replies) {
          styleCommentUnit(nextStyled, reply.shadowRoot, sheets.reply, sheets);
        }
      }
    }

    // Reconcile detached or replaced shadow roots so old components release references and styles.
    for (const [oldShadow, sheet] of styledShadows) {
      if (!nextStyled.has(oldShadow)) {
        removeSheet(oldShadow, sheet);
      }
    }
    styledShadows.clear();
    for (const [shadowRoot, sheet] of nextStyled) {
      styledShadows.set(shadowRoot, sheet);
    }

    const repliesChanged = nextReplyShadows.size !== observedReplyShadows.size
      || Array.from(nextReplyShadows).some((shadow) => !observedReplyShadows.has(shadow));
    if (repliesChanged) {
      replyObserver.disconnect();
      observedReplyShadows.clear();
      for (const shadow of nextReplyShadows) {
        observedReplyShadows.add(shadow);
        replyObserver.observe(shadow, { childList: true, subtree: true });
      }
    }
    shadowStylesDirty = false;
  }

  function clearCommentPanel() {
    syncCommentScroll(null);
    clearCommentShadowStyles();
    const root = document.documentElement;
    root.removeAttribute(COMMENT_PANEL_ATTRIBUTE);
    for (const property of Object.values(VIDEO_PROPERTIES)) root.style.removeProperty(property);
  }

  function syncPlayerModeObserver(playerContainer) {
    const body = document.body || null;
    if (playerContainer === observedPlayer && body === observedBody) return;
    playerModeObserver.disconnect();
    observedPlayer = playerContainer || null;
    observedBody = body;
    if (observedPlayer) {
      playerModeObserver.observe(observedPlayer, {
        attributes: true,
        attributeFilter: ["data-screen"]
      });
    }
    if (observedBody) {
      playerModeObserver.observe(observedBody, {
        attributes: true,
        attributeFilter: ["class"]
      });
    }
  }

  function syncVideoComments(active) {
    if (!active) {
      clearCommentPanel();
      syncCommentHeader();
      syncEpisodeToggle(null);
      videoObserver.disconnect();
      playerModeObserver.disconnect();
      observedPlayer = null;
      observedBody = null;
      videoResizeObserver.disconnect();
      if (videoObserving) {
        window.removeEventListener("resize", scheduleFull);
        window.removeEventListener("scroll", handleWindowScroll);
        document.removeEventListener("fullscreenchange", scheduleFull);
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
      // Only the video comment panel depends on scrolling, viewport geometry, and player mode.
      window.addEventListener("resize", scheduleFull);
      window.addEventListener("scroll", handleWindowScroll, { passive: true });
      document.addEventListener("fullscreenchange", scheduleFull);
      videoObserving = true;
    }

    const comment = document.querySelector("#commentapp");
    const comments = comment?.querySelector("bili-comments");
    const header = comments?.shadowRoot?.querySelector("bili-comments-header-renderer");
    const leftColumn = document.querySelector(".left-container");
    const rightContent = document.querySelector(".right-container-inner");
    const playerContainer = document.querySelector("#bilibili-player .bpx-player-container")
      || document.querySelector(".bpx-player-container");
    syncPlayerModeObserver(playerContainer);
    // Bilibili hydrates its server-rendered playlist before mounting comments.
    // Inserting a button into the original header earlier can break hydration.
    syncEpisodeToggle(comments ? rightContent : null);
    // Upgrading a custom element can create its shadow root and resize the host
    // without making any mutation visible to the document observer.
    const elements = [comment, leftColumn, rightContent, comments, header, playerContainer];
    if (elements.some((element, index) => element !== videoElements[index])) {
      videoResizeObserver.disconnect();
      videoElements = elements;
      for (const element of elements) {
        if (element) videoResizeObserver.observe(element);
      }
      shadowStylesDirty = true;
    }
    const wasPanelActive = document.documentElement.hasAttribute(COMMENT_PANEL_ATTRIBUTE);
    const panelActive = syncCommentPanel(comment, leftColumn, rightContent, playerContainer);
    const rootChanged = comments?.shadowRoot !== commentShadowRoot;
    syncCommentHeader(comments?.shadowRoot, panelActive ? header?.shadowRoot : undefined);
    if (!panelActive) {
      clearCommentShadowStyles();
    } else if (shadowStylesDirty || !wasPanelActive || rootChanged) {
      syncCommentShadowStyles(comments?.shadowRoot, true);
    }
  }

  function isFullscreenOrWidescreen(playerContainer) {
    const screen = playerContainer?.getAttribute?.("data-screen") || "";
    if (NON_SIDEBAR_SCREENS.has(screen)) return true;
    if (document.body?.classList?.contains?.("webscreen-fix")) return true;
    if (document.fullscreenElement) return true;
    return false;
  }

  function syncCommentPanel(comment, leftColumn, rightContent, playerContainer) {
    if (!comment || !leftColumn || !rightContent || isFullscreenOrWidescreen(playerContainer)) {
      clearCommentPanel();
      return false;
    }

    // Moving <bili-comments> (even through an ancestor) runs its unload/init
    // callbacks. Keep the native DOM intact and position its box beside the player.
    const leftBounds = leftColumn.getBoundingClientRect();
    const { left: x, bottom, width } = rightContent.getBoundingClientRect();
    // In single-column mode (.left-container is display: contents or right column
    // sits below left column), keep comments in native flow.
    if (
      (Number.isFinite(leftBounds?.width) && leftBounds.width <= 0)
      || (Number.isFinite(leftBounds?.right) && x < leftBounds.right - 2)
    ) {
      clearCommentPanel();
      return false;
    }

    const top = Math.max(16, bottom + 18);
    const height = window.innerHeight - top - 16;
    if (
      width < MIN_PANEL_WIDTH
      || height < MIN_PANEL_HEIGHT
      || x < 0
      || x + width > window.innerWidth + 1
    ) {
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
      shadowStylesDirty = true;
      // The page can render or replace the header inside the comments shadow tree.
      if (shadow) commentObserver.observe(shadow, { childList: true, subtree: true });
    }

    if (header === commentHeaderStyle?.parentNode) return;

    commentHeaderStyle?.remove();
    commentHeaderStyle = undefined;
    if (!header) return;

    commentHeaderStyle = document.createElement("style");
    commentHeaderStyle.textContent = `
      #navbar { margin-bottom: 6px !important; }
      #title { font-weight: 600 !important; }
      #notice { display: none !important; }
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
    // themselves scroll in a separate panel. Guard against re-triggering our own
    // window scroll listener on every comment scroll tick.
    relayingScroll = true;
    try {
      window.dispatchEvent(new Event("scroll"));
    } finally {
      relayingScroll = false;
    }
  }

  function syncCommentScroll(comment) {
    if (comment === commentScrollTarget) return;
    commentScrollTarget?.removeEventListener("scroll", relayCommentScroll);
    commentScrollTarget = comment;
    commentScrollTarget?.addEventListener("scroll", relayCommentScroll, { passive: true });
  }

  function isDescCollapsed(desc) {
    const button = desc?.querySelector?.(".toggle-btn");
    if (!button) return false;
    const text = String(button.textContent || "").trim();
    if (text.includes("收起")) return false;
    if (text.includes("展开")) return true;
    const height = desc.querySelector?.(".basic-desc-info")?.style?.height || "";
    return Boolean(height) && height !== "auto";
  }

  function syncVideoDescription(active) {
    if (!active) {
      if (descObserving) {
        descObserver.disconnect();
        descObserving = false;
      }
      descAttemptPath = "";
      descAttemptCount = 0;
      expandedDescPath = "";
      return;
    }

    const currentPath = window.location.pathname || "";
    if (currentPath !== descAttemptPath) {
      descAttemptPath = currentPath;
      descAttemptCount = 0;
      expandedDescPath = "";
    }

    if (expandedDescPath === currentPath) {
      if (descObserving) {
        descObserver.disconnect();
        descObserving = false;
      }
      return;
    }

    if (!descObserving) {
      descObserver.observe(document.documentElement, {
        childList: true,
        subtree: true
      });
      descObserving = true;
    }

    const desc = document.querySelector("#v_desc");
    if (!desc || !isDescCollapsed(desc)) return;
    if (descAttemptCount >= MAX_DESC_EXPAND_ATTEMPTS) return;

    const button = desc.querySelector(".toggle-btn");
    if (!button || typeof button.click !== "function") return;

    descAttemptCount++;
    button.click();
    const markExpanded = () => {
      if ((window.location.pathname || "") !== currentPath) return;
      if (!isDescCollapsed(desc)) {
        expandedDescPath = currentPath;
        if (descObserving) {
          descObserver.disconnect();
          descObserving = false;
        }
      }
    };
    markExpanded();
    // Vue patches the collapsed state asynchronously on a microtask.
    if (expandedDescPath !== currentPath) {
      Promise.resolve().then(markExpanded);
    }
  }

  function sync() {
    timer = 0;
    const route = pageKind();
    const kind = document.documentElement.hasAttribute(LAYOUT_ATTRIBUTE)
      ? route
      : "";
    for (const [name, attribute] of Object.entries(PAGE_ATTRIBUTES)) {
      const active = kind === name;
      if (document.documentElement.hasAttribute(attribute) !== active) {
        document.documentElement.toggleAttribute(attribute, active);
      }
    }
    syncVideoComments(kind === "video");
    syncVideoDescription(
      route === "video" && document.documentElement.hasAttribute(EXPAND_DESC_ATTRIBUTE)
    );
  }

  function schedule() {
    if (timer) {
      return;
    }
    timer = window.setTimeout(sync, 16);
  }

  function scheduleFull() {
    shadowStylesDirty = true;
    schedule();
  }

  function handleRootChange() {
    if (timer) {
      window.clearTimeout(timer);
    }
    timer = 0;
    shadowStylesDirty = true;
    sync();
  }

  // Native navigation events also reach isolated content scripts when the page
  // changes its history from the main world.
  window.navigation.addEventListener("currententrychange", scheduleFull);
  window.addEventListener("DOMContentLoaded", scheduleFull);
  window.addEventListener("load", scheduleFull);
  document.addEventListener(LAYOUT_EVENT, handleRootChange);
  rootObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [LAYOUT_ATTRIBUTE, EXPAND_DESC_ATTRIBUTE]
  });
  sync();
})();
