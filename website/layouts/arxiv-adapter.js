// Generated from src/sites/arxiv.js by scripts/check-website.mjs --sync-layouts.
export function installArxivLayout(document, location) {
  const window = { location, addEventListener: document.defaultView.addEventListener.bind(document.defaultView) };
(function () {
  "use strict";

  const LAYOUT_ATTRIBUTE = "data-rosewash-arxiv-layout";
  const PAGE_ATTRIBUTE = "data-rosewash-arxiv-page";
  const FOLD_CLASS = "rosewash-arxiv-fold";
  const root = document.documentElement;
  const undo = [];
  let appliedKind = "";

  function pageKind() {
    const path = window.location.pathname;
    if (path === "/") return "home";
    if (/^\/abs\/[^/]+/.test(path)) return "abs";
    if (/^\/html\/[^/]+/.test(path)) return "html";
    return "";
  }

  function move(node, parent, before = null) {
    // Move the original nodes so links, page listeners, and third-party tools
    // keep working. A marker restores each node to its exact position.
    const marker = document.createComment("rosewash-arxiv");
    node.before(marker);
    parent.insertBefore(node, before);
    undo.push(() => marker.replaceWith(node));
  }

  function fold(nodes, label, anchor, kind) {
    const details = document.createElement("details");
    details.className = FOLD_CLASS;
    details.dataset.section = kind;
    const summary = document.createElement("summary");
    summary.textContent = label;
    details.appendChild(summary);
    anchor.before(details);
    undo.push(() => details.remove());
    for (const node of nodes) move(node, details);
    return details;
  }

  function enhanceHome() {
    const subjects = document.createElement("nav");
    subjects.className = "rosewash-arxiv-subject-nav";
    subjects.setAttribute("aria-label", "Subjects");
    for (const heading of document.querySelectorAll("#content > h2")) {
      const list = heading.nextElementSibling;
      if (list?.tagName !== "UL" || !list.querySelector("a[href^='/list/']")) continue;
      const section = document.createElement("section");
      const title = heading.textContent.trim();
      const subject = title.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      section.className = "rosewash-arxiv-subject";
      section.id = `rosewash-arxiv-subject-${subject}`;
      section.tabIndex = -1; // A fragment jump also sets the keyboard starting point.
      section.setAttribute("aria-label", title);
      heading.before(section);
      undo.push(() => section.remove());
      if (!subjects.isConnected) {
        section.before(subjects);
        undo.push(() => subjects.remove());
      }
      const jump = document.createElement("a");
      jump.href = `#${section.id}`;
      jump.textContent = title;
      subjects.appendChild(jump);
      move(heading, section);
      move(list, section);

      // A subject with a single namesake archive needs only one title.
      const archive = list.querySelector(":scope > li:only-child > a:first-child");
      if (archive?.textContent.trim() === title) {
        const label = Array.from(heading.childNodes);
        heading.replaceChildren();
        undo.push(() => heading.replaceChildren(...label));
        move(archive, heading);
      }

      for (const item of list.children) {
        // A native li can contain dozens of subcategories (notably Math and
        // CS). Lay out those links individually, preserving their IDs/listeners.
        const topics = item.querySelectorAll("a[href^='/list/'][href$='/recent']:not([id^='recent-'])");
        if (!topics.length) continue;
        const grid = document.createElement("ul");
        grid.className = "rosewash-arxiv-topics";
        item.appendChild(grid);
        undo.push(() => grid.remove());
        for (const topic of topics) {
          const tile = document.createElement("li");
          grid.appendChild(tile);
          move(topic, tile);
        }
      }
    }
    const hash = window.location.hash;
    if (hash.startsWith("#rosewash-arxiv-subject-")) {
      // The fragment may have been resolved before its generated target existed.
      document.getElementById(hash.slice(1))?.scrollIntoView({ block: "start" });
    }
  }

  function enhanceAbstract() {
    const labels = new Map([
      ["View PDF", "PDF"],
      ["HTML (experimental)", "HTML"],
      ["TeX Source", "TeX"],
      ["Other Formats", "Formats"],
      ["< prev", "Prev"],
      ["next >", "Next"],
      ["new", "New"],
      ["recent", "Recent"],
      ["view license", "License"],
      ["Change to browse by:", ""],
      ["export BibTeX citation", "BibTeX"]
    ]);
    const actions = ".full-text .abs-button, .abs-license a, .browse .abs-button, .abs-switch-cat, #bib-cite-trigger";
    for (const action of document.querySelectorAll(actions)) {
      const text = action.firstChild;
      const original = text?.nodeValue;
      const label = labels.get(original?.trim().replace(/\s+/g, " "));
      if (label === undefined) continue;
      text.nodeValue = label;
      undo.push(() => { text.nodeValue = original; });
    }

    const authors = document.querySelector("#abs > .authors");
    const fullText = document.querySelector(".extra-services .full-text");
    if (authors && fullText) {
      const byline = document.createElement("div");
      byline.className = "rosewash-arxiv-byline";
      authors.before(byline);
      undo.push(() => byline.remove());
      move(authors, byline);
      move(fullText, byline);
    }
    if (authors) {
      const names = Array.from(authors.querySelectorAll('a[href*="searchtype=author"]'));
      if (names.length > 8) {
        const details = fold([authors], "", authors, "authors");
        const summary = details.querySelector("summary");
        const preview = document.createElement("span");
        preview.textContent = names.slice(0, 3).map(link => link.textContent.trim()).join(", ");
        const count = document.createElement("span");
        const more = names.length - 3;
        count.textContent = `+${more}`;
        summary.appendChild(preview);
        summary.appendChild(count);
        summary.setAttribute("aria-label", `${names.length} authors`);
        details.addEventListener("toggle", () => {
          count.textContent = details.open ? "Show less" : `+${more}`;
        });
      }
    }
    enhancePaperDetails(fullText);
  }

  function enhancePaperDetails(fullText) {
    const metadata = document.querySelector("#abs > .metatable");
    if (!metadata) return;
    const sections = [
      document.querySelector("#abs > .dateline"),
      metadata,
      document.querySelector(".submission-history"),
      fullText?.querySelector(".abs-license:has(a[href])"),
      document.querySelector(".extra-services .ancillary")
    ].filter(Boolean);
    const row = document.createElement("div");
    row.className = "rosewash-arxiv-meta";
    metadata.before(row);
    undo.push(() => row.remove());

    const date = document.querySelector('meta[name="citation_online_date"]');
    if (date) {
      const time = document.createElement("time");
      time.title = "Version date";
      time.textContent = date.content.replaceAll("/", "-");
      row.appendChild(time);
    }
    // Keep the complete, copyable citations and DOI tooltip in the original table.
    for (const source of metadata.querySelectorAll(".arxividv a[href], #arxiv-doi-link")) {
      const link = document.createElement("a");
      link.href = source.href;
      link.textContent = source.id === "arxiv-doi-link" ? "DOI" : source.textContent.trim();
      row.appendChild(link);
    }
    const bibtex = document.querySelector(".extra-services > :has(> #bib-cite-trigger)");
    if (bibtex) move(bibtex, row);
    row.appendChild(fold(sections, "Details", metadata, "metadata"));
  }

  function enhanceHtml() {
    const nav = document.querySelector(".ltx_page_navbar:has(> nav.ltx_TOC a[href])");
    const content = document.querySelector(".ltx_page_main > .ltx_page_content");
    if (nav && content) {
      const contents = fold([nav], "Contents", content, "toc");
      const entries = Array.from(nav.querySelectorAll("a[href^='#']"), link => ({
        link,
        target: document.getElementById(decodeURIComponent(link.hash.slice(1)))
      })).filter(entry => entry.target);
      undo.push(RosewashContents.mount(contents, content, entries));
      contents.addEventListener("click", (event) => {
        if (contents.dataset.rosewashContents === "side") return;
        if (event.defaultPrevented || event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
        if (event.target.closest?.("a[href^='#']")) {
          // Collapse before the browser scrolls to the section under the sticky bar.
          contents.open = false;
        }
      });
    }
    const authors = document.querySelector(".ltx_document > .ltx_authors");
    if (authors) {
      // Keep unrendered LaTeX front matter available without leading with an error.
      const note = document.querySelector(".ltx_document > .ltx_para:has(> .ltx_ERROR):has(+ .ltx_title_document)");
      fold(note ? [authors, note] : [authors], note ? "Authors and notes" : "Authors", authors, "authors");
    }
  }

  function sync() {
    const kind = root.hasAttribute(LAYOUT_ATTRIBUTE) ? pageKind() : "";
    if (root.getAttribute(PAGE_ATTRIBUTE) !== (kind || null)) {
      if (kind) root.setAttribute(PAGE_ATTRIBUTE, kind);
      else root.removeAttribute(PAGE_ATTRIBUTE);
    }
    if (kind === appliedKind) return;
    for (const restore of undo.splice(0).reverse()) restore();
    appliedKind = "";
    // At document_start, CSS can clean the shell immediately; moving page
    // content waits until the native document has finished parsing.
    if (!kind || document.readyState === "loading") return;
    if (kind === "home") enhanceHome();
    if (kind === "abs") enhanceAbstract();
    if (kind === "html") enhanceHtml();
    appliedKind = kind;
  }

  document.addEventListener("keydown", (event) => {
    if (event.defaultPrevented || event.key !== "Escape") return;
    const details = event.target.closest?.(`details.${FOLD_CLASS}[open]`);
    if (!details || details.dataset.rosewashContents === "side") return;
    details.open = false;
    details.querySelector("summary").focus();
    event.preventDefault();
  });
  document.addEventListener("DOMContentLoaded", sync);
  document.addEventListener("rosewash:arxiv-layout-change", sync);
  window.addEventListener("pageshow", sync);
  new MutationObserver(sync).observe(root, {
    attributes: true,
    attributeFilter: [LAYOUT_ATTRIBUTE]
  });
  sync();
})();
}
