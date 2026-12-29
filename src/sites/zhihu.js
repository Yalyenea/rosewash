(function () {
  "use strict";

  const LAYOUT_ATTRIBUTE = "data-rosewash-zhihu-layout";
  const LAYOUT_EVENT = "rosewash:zhihu-layout-change";
  const PAGE_ATTRIBUTES = {
    article: "data-rosewash-zhihu-article",
    home: "data-rosewash-zhihu-home",
    question: "data-rosewash-zhihu-question"
  };

  let timer = 0;
  let catalog;
  const rootObserver = new MutationObserver(handleRootChange);

  function syncCatalog(enabled) {
    if (document.readyState === "loading") return;
    const column = enabled ? document.querySelector(".Post-RichTextContainer") : null;
    if (catalog?.column === column && catalog.details.isConnected) return;
    if (catalog) {
      catalog.unmount();
      catalog.details.remove();
      catalog = null;
    }
    if (!column) return;
    const headings = Array.from(column.querySelectorAll(
      ".Post-RichText :is(h1, h2, h3, h4, h5, h6)[id]"
    ));
    if (!headings.length) return;

    const details = document.createElement("details");
    const summary = document.createElement("summary");
    summary.textContent = "目录";
    const nav = document.createElement("nav");
    nav.setAttribute("aria-label", "目录");
    const level = heading => Number(heading.tagName.slice(1));
    const firstLevel = Math.min(...headings.map(level));
    const entries = headings.map(target => {
      const link = document.createElement("button");
      link.type = "button";
      link.textContent = target.textContent.trim();
      link.style.paddingInlineStart = (10 + 10 * (level(target) - firstLevel)) + "px";
      // scrollIntoView would also reserve space for Zhihu's hidden header.
      link.addEventListener("click", () => {
        window.scrollBy({ top: target.getBoundingClientRect().top - 24 });
      });
      nav.append(link);
      return { link, target };
    });
    details.append(summary, nav);
    // Zhihu replaces the contents of the rich text container during hydration.
    column.before(details);
    catalog = { column, details, unmount: RosewashContents.mount(details, column, entries) };
  }

  function pageKind() {
    const path = window.location.pathname;
    if (/^\/p\/\d+/.test(path)) {
      return "article";
    }
    if (/^\/question\/\d+/.test(path)) {
      return "question";
    }
    if (path === "/" || path === "/follow" || path === "/hot") {
      return "home";
    }
    return "";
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
    syncCatalog(kind === "article");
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
  document.addEventListener("DOMContentLoaded", sync);
  window.addEventListener("pageshow", sync);
  document.addEventListener(LAYOUT_EVENT, handleRootChange);
  rootObserver.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [LAYOUT_ATTRIBUTE]
  });
  sync();
})();
