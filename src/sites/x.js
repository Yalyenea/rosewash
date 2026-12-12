(function () {
  "use strict";

  const EXPAND_REPLIES_ATTRIBUTE = "data-rosewash-x-expand-replies";
  const STATUS_PATH = /^\/[^/]+\/status\/(\d+)\/?$/;
  const CURRENT_POST_LINK = "a[aria-current='page'][href]";
  const REPLY_LINK = "[role='link'][data-href]";
  const REPLY_ARTICLES = `:scope > div > ${REPLY_LINK} > article`;
  // X places the expander inline with the post text. Its label is localized.
  const SHOW_MORE = ".text-body.whitespace-pre-wrap > button[type='button'][lang][class~='text-[length:inherit]']";
  const LEGACY_POST = "article[data-testid='tweet']";
  const LEGACY_CELL = "[data-testid='cellInnerDiv']";
  const LEGACY_PERMALINK = "a[href*='/status/']:has(time):not([role='link'] *)";
  const LEGACY_SHOW_MORE = "button[data-testid='tweet-text-show-more-link']:not([role='link'] *)";
  const REPLY_UPDATE = `article, ${SHOW_MORE}, ${LEGACY_SHOW_MORE}, ${CURRENT_POST_LINK}, ${LEGACY_PERMALINK}`;
  const expandedButtons = new WeakMap();
  let timer = 0;

  function expandButtons(post, postId, selector) {
    if (!postId) return;
    for (const button of post.querySelectorAll(selector)) {
      if (button.closest("article") !== post || expandedButtons.get(button) === postId) continue;
      // X can leave a button mounted while loading or reuse it for another post.
      expandedButtons.set(button, postId);
      button.click();
    }
  }

  function expandLegacyReplies(currentId) {
    const detailLink = Array.from(document.querySelectorAll(
      `[data-testid='primaryColumn'] section[role='region'] ${LEGACY_POST} ${LEGACY_PERMALINK}`
    )).find((link) => !link.closest("article article") && link.pathname.match(STATUS_PATH)?.[1] === currentId);
    const detailCell = detailLink?.closest(LEGACY_CELL);
    if (!detailCell) return;

    for (let cell = detailCell.nextElementSibling; cell; cell = cell.nextElementSibling) {
      if (!cell.matches(LEGACY_CELL)) continue;
      const post = cell.querySelector(LEGACY_POST);
      if (!post) {
        // Empty cells can precede replies. A heading on its own starts a new section.
        if (cell.querySelector("h2, h3, [role='heading']")) break;
        continue;
      }
      const permalink = Array.from(post.querySelectorAll(LEGACY_PERMALINK))
        .find((link) => link.closest("article") === post);
      expandButtons(post, permalink?.pathname.match(STATUS_PATH)?.[1], LEGACY_SHOW_MORE);
    }
  }

  function expandReplyText() {
    timer = 0;
    const currentId = window.location.pathname.match(STATUS_PATH)?.[1];
    if (!currentId) return;

    const detailLink = Array.from(document.querySelectorAll(`main article ${CURRENT_POST_LINK}`)).find(
      (link) => !link.closest("article article") && link.pathname.match(STATUS_PATH)?.[1] === currentId
    );
    const detailRow = detailLink?.closest("article").closest("li");
    if (detailRow?.parentElement?.tagName !== "UL") {
      expandLegacyReplies(currentId);
      return;
    }

    // X puts ancestors before the detail post and recommendations in a separate list.
    for (let row = detailRow.nextElementSibling; row; row = row.nextElementSibling) {
      // One timeline row can contain several posts in a reply chain.
      for (const post of row.querySelectorAll(REPLY_ARTICLES)) {
        const postId = post.parentElement?.getAttribute("data-href")?.match(STATUS_PATH)?.[1];
        expandButtons(post, postId, SHOW_MORE);
      }
    }
  }

  const replyObserver = new MutationObserver((records) => {
    if (timer) return;
    // X can reuse the current-post link or a reply row after a route change.
    if (records.some(({ type, target, addedNodes }) => type === "attributes"
      ? target.matches(`${CURRENT_POST_LINK}, ${REPLY_LINK}, ${LEGACY_PERMALINK}`)
      : Array.from(addedNodes).some((node) => node.nodeType === Node.ELEMENT_NODE
        && (node.matches(REPLY_UPDATE) || node.querySelector(REPLY_UPDATE))))) {
      timer = window.setTimeout(expandReplyText, 16);
    }
  });

  function sync() {
    window.clearTimeout(timer);
    timer = 0;
    const root = document.documentElement;
    if (!root.hasAttribute(EXPAND_REPLIES_ATTRIBUTE) || !STATUS_PATH.test(window.location.pathname)) {
      replyObserver.disconnect();
      return;
    }
    replyObserver.observe(root, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ["aria-current", "href", "data-href"]
    });
    expandReplyText();
  }

  window.navigation.addEventListener("currententrychange", sync);
  new MutationObserver(sync).observe(document.documentElement, {
    attributes: true,
    attributeFilter: [EXPAND_REPLIES_ATTRIBUTE]
  });
  sync();
})();
