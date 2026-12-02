(function () {
  "use strict";

  const EXPAND_REPLIES_ATTRIBUTE = "data-rosewash-x-expand-replies";
  const STATUS_PATH = /^\/[^/]+\/status\/(\d+)\/?$/;
  const CURRENT_POST_LINK = "a[aria-current='page'][href]";
  const REPLY_LINK = "[role='link'][data-href]";
  const REPLY_ARTICLES = `:scope > div > ${REPLY_LINK} > article`;
  // X places the expander inline with the post text. Its label is localized.
  const SHOW_MORE = ".text-body.whitespace-pre-wrap > button[type='button'][lang][class~='text-[length:inherit]']";
  const REPLY_UPDATE = `article, ${SHOW_MORE}, ${CURRENT_POST_LINK}`;
  const expandedButtons = new WeakMap();
  let timer = 0;

  function expandReplyText() {
    timer = 0;
    const currentId = window.location.pathname.match(STATUS_PATH)?.[1];
    if (!currentId) return;

    const detailLink = Array.from(document.querySelectorAll(`main article ${CURRENT_POST_LINK}`)).find(
      (link) => !link.closest("article article") && link.pathname.match(STATUS_PATH)?.[1] === currentId
    );
    const detailRow = detailLink?.closest("article").closest("li");
    if (detailRow?.parentElement?.tagName !== "UL") return;

    // X puts ancestors before the detail post and recommendations in a separate list.
    for (let row = detailRow.nextElementSibling; row; row = row.nextElementSibling) {
      // One timeline row can contain several posts in a reply chain.
      for (const post of row.querySelectorAll(REPLY_ARTICLES)) {
        const postId = post.parentElement?.getAttribute("data-href")?.match(STATUS_PATH)?.[1];
        if (!postId) continue;

        for (const button of post.querySelectorAll(SHOW_MORE)) {
          if (button.closest("article") !== post || expandedButtons.get(button) === postId) continue;
          // A button may stay mounted while X loads the full text or recycles its row.
          expandedButtons.set(button, postId);
          button.click();
        }
      }
    }
  }

  const replyObserver = new MutationObserver((records) => {
    if (timer) return;
    // X can reuse the current-post link or a reply row after a route change.
    if (records.some(({ type, target, addedNodes }) => type === "attributes"
      ? target.matches(`${CURRENT_POST_LINK}, ${REPLY_LINK}`)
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
