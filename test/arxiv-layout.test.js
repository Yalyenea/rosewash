import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../src/sites/arxiv.js", import.meta.url), "utf8");
const contents = await readFile(new URL("../src/sites/contents.js", import.meta.url), "utf8");
const layoutAttribute = "data-rosewash-arxiv-layout";
const pageAttribute = "data-rosewash-arxiv-page";

// Keep node identity and sibling order when moving between parents, as the
// browser does when arXiv's original links and author details are folded.
class TestNode {
  constructor(name, ...children) {
    this.name = name;
    this.tagName = name.toUpperCase();
    this.dataset = {};
    this.style = { setProperty: (name, value) => { this.style[name] = value; } };
    this.childNodes = [];
    this.parentNode = null;
    this.attributes = new Map();
    this.listeners = new Map();
    this.matchesBySelector = new Map();
    for (const child of children) this.appendChild(child);
  }

  get children() {
    return this.childNodes.filter((node) => node.name !== "comment");
  }

  get nextElementSibling() {
    const siblings = this.parentNode.children;
    return siblings[siblings.indexOf(this) + 1];
  }

  get isConnected() {
    return this.parentNode !== null;
  }

  setAttribute(name, value) {
    this.attributes.set(name, value);
  }

  removeAttribute(name) {
    this.attributes.delete(name);
  }

  getBoundingClientRect() {
    return { left: 0, top: 0, height: 20, bottom: 20, ...this.rect };
  }

  addEventListener(name, handler) {
    this.listeners.set(name, handler);
  }

  appendChild(node) {
    this.insertBefore(node, null);
  }

  prepend(node) {
    this.insertBefore(node, this.childNodes[0] ?? null);
  }

  replaceChildren(...children) {
    for (const node of [...this.childNodes]) node.remove();
    for (const node of children) this.appendChild(node);
  }

  insertBefore(node, reference) {
    node.remove();
    const index = reference ? this.childNodes.indexOf(reference) : this.childNodes.length;
    assert.ok(index >= 0);
    this.childNodes.splice(index, 0, node);
    node.parentNode = this;
  }

  before(node) {
    this.parentNode.insertBefore(node, this);
  }

  replaceWith(node) {
    this.before(node);
    this.remove();
  }

  remove() {
    if (!this.parentNode) return;
    const siblings = this.parentNode.childNodes;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentNode = null;
  }

  querySelector(name) {
    return this.querySelectorAll(name)[0];
  }

  querySelectorAll(name) {
    return this.matchesBySelector.get(name) ?? this.children.filter((node) => node.name === name);
  }

  closest(selector) {
    if (selector === "a[href^='#']") return this.href?.startsWith("#") ? this : null;
    assert.equal(selector, "details.rosewash-arxiv-fold[open]");
    for (let node = this; node; node = node.parentNode) {
      if (node.name === "details" && node.className === "rosewash-arxiv-fold" && node.open) return node;
    }
    return null;
  }
}

function mount(pathname, matchesBySelector) {
  const attrs = new Map([[layoutAttribute, ""]]);
  const listeners = new Map();
  const windowListeners = new Map();
  const document = {
    readyState: "loading",
    documentElement: {
      getAttribute: (name) => attrs.get(name) ?? null,
      hasAttribute: (name) => attrs.has(name),
      removeAttribute: (name) => attrs.delete(name),
      setAttribute: (name, value) => attrs.set(name, value)
    },
    addEventListener: (name, handler) => listeners.set(name, handler),
    getElementById: (id) => matchesBySelector["#" + id]?.[0],
    querySelector: (selector) => matchesBySelector[selector]?.[0],
    querySelectorAll: (selector) => matchesBySelector[selector] ?? [],
    createComment: () => new TestNode("comment"),
    createElement(name) {
      const node = new TestNode(name);
      node.focus = () => { document.activeElement = node; };
      return node;
    }
  };
  vm.runInNewContext(contents + source, {
    document,
    window: {
      location: { pathname, hash: "" },
      addEventListener: (name, handler) => windowListeners.set(name, handler),
      removeEventListener: (name) => windowListeners.delete(name)
    },
    ResizeObserver: class { observe() {} disconnect() {} },
    MutationObserver: class { observe() {} }
  });
  return {
    document,
    attrs,
    listeners,
    windowListeners,
    loaded() {
      document.readyState = "interactive";
      listeners.get("DOMContentLoaded")();
    },
    disable() {
      attrs.delete(layoutAttribute);
      listeners.get("rosewash:arxiv-layout-change")();
      assert.equal(attrs.has(pageAttribute), false);
    }
  };
}

test("arXiv HTML keeps side navigation open and folds inline links without replacing them", () => {
  const tocLink = new TestNode("a");
  tocLink.href = "#S4";
  tocLink.hash = "#S4";
  const nav = new TestNode("nav", new TestNode("toc", tocLink));
  nav.matchesBySelector.set("a[href^='#']", [tocLink]);
  const heading = new TestNode("heading");
  heading.rect = { top: 200 };
  const authors = new TestNode("authors");
  const paragraph = new TestNode("paragraph");
  const content = new TestNode("content", heading, authors, paragraph);
  const main = new TestNode("main", content);
  const footer = new TestNode("footer");
  const page = new TestNode("body", nav, main, footer);
  const layout = mount("/html/2501.00001", {
    "#S4": [heading],
    ".ltx_page_navbar:has(> nav.ltx_TOC a[href])": [nav],
    ".ltx_page_main > .ltx_page_content": [content],
    ".ltx_document > .ltx_authors": [authors]
  });
  assert.equal(layout.attrs.get(pageAttribute), "html");
  assert.deepEqual(page.childNodes, [nav, main, footer]);
  assert.deepEqual(content.childNodes, [heading, authors, paragraph]);

  layout.loaded();
  const tocFold = main.querySelector("details");
  const authorFold = content.querySelector("details");
  assert.equal(tocFold.dataset.section, "toc");
  assert.equal(authorFold.dataset.section, "authors");
  assert.equal(nav.parentNode, tocFold);
  assert.equal(authors.parentNode, authorFold);

  const click = tocFold.listeners.get("click");
  assert.equal(tocFold.dataset.rosewashContents, "inline");
  content.rect = { left: 174 };
  layout.windowListeners.get("resize")();
  assert.equal(tocFold.dataset.rosewashContents, "side");
  assert.equal(tocFold.open, true);
  assert.equal(tocFold.querySelector("summary").inert, true);
  layout.listeners.get("keydown")({ key: "Escape", target: tocLink });
  assert.equal(tocFold.open, true);
  click({ button: 0, target: tocLink });
  assert.equal(tocFold.open, true);
  assert.equal(tocLink.attributes.has("aria-current"), false);
  heading.rect.top = 24;
  layout.windowListeners.get("scroll")();
  assert.equal(tocLink.attributes.get("aria-current"), "location");

  content.rect = { left: 173 };
  layout.windowListeners.get("resize")();
  assert.equal(tocFold.open, false);
  assert.equal(tocFold.querySelector("summary").inert, false);
  tocFold.open = true;
  click({ button: 0, target: tocLink, metaKey: true });
  assert.equal(tocFold.open, true);
  click({ button: 0, target: tocLink });
  assert.equal(tocFold.open, false);
  assert.equal(tocLink.href, "#S4");

  tocFold.open = true;
  let prevented = false;
  layout.listeners.get("keydown")({ key: "Escape", target: tocLink, preventDefault() { prevented = true; } });
  assert.equal(tocFold.open, false);
  assert.equal(layout.document.activeElement, tocFold.querySelector("summary"));
  assert.equal(prevented, true);

  layout.disable();
  assert.equal(tocLink.attributes.has("aria-current"), false);
  assert.equal(layout.windowListeners.has("scroll"), false);
  assert.equal(layout.windowListeners.has("resize"), false);
  assert.deepEqual(page.childNodes, [nav, main, footer]);
  assert.deepEqual(main.childNodes, [content]);
  assert.deepEqual(content.childNodes, [heading, authors, paragraph]);
  assert.equal(tocLink.parentNode.parentNode, nav);
});

test("arXiv abstracts only fold long bylines and preserve every author link", () => {
  for (const count of [8, 9]) {
    const links = Array.from({ length: count }, (_, i) => {
      const link = new TestNode("a");
      link.textContent = "Author " + (i + 1);
      return link;
    });
    const authors = new TestNode("div", ...links);
    authors.matchesBySelector.set('a[href*="searchtype=author"]', links);
    const paper = new TestNode("main", authors);
    const layout = mount("/abs/1234.56789", { "#abs > .authors": [authors] });
    layout.loaded();
    const fold = paper.querySelector("details");
    if (count === 8) {
      assert.equal(fold, undefined);
    } else {
      assert.equal(authors.parentNode, fold);
      const summary = fold.querySelector("summary");
      assert.equal(summary.attributes.get("aria-label"), "9 authors");
      assert.deepEqual(summary.children.map(node => node.textContent), ["Author 1, Author 2, Author 3", "+6"]);
      fold.open = true;
      fold.listeners.get("toggle")();
      assert.equal(summary.children[1].textContent, "Show less");
    }
    layout.disable();
    assert.deepEqual(paper.childNodes, [authors]);
    assert.deepEqual(authors.childNodes, links);
  }
});

test("arXiv abstracts keep original download actions, resources and browse links", () => {
  const mobileDownload = new TestNode("a");
  const abstract = new TestNode("blockquote");
  const date = new TestNode("div");
  const metadata = new TestNode("div");
  const version = new TestNode("a");
  version.href = "https://arxiv.org/abs/1208.1229v2";
  version.textContent = "arXiv:1208.1229v2";
  const doi = new TestNode("a");
  doi.id = "arxiv-doi-link";
  doi.href = "https://doi.org/10.48550/arXiv.1208.1229";
  metadata.matchesBySelector.set(".arxividv a[href], #arxiv-doi-link", [version, doi]);
  const authors = new TestNode("div");
  const paper = new TestNode("div", date, authors, mobileDownload, abstract, metadata);
  const history = new TestNode("div");
  const download = new TestNode("a");
  download.firstChild = { nodeValue: "View PDF" };
  const license = new TestNode("div", new TestNode("a"));
  const fullText = new TestNode("div", download, license);
  fullText.matchesBySelector.set(".abs-license:has(a[href])", [license]);
  const ancillary = new TestNode("ancillary", new TestNode("a"));
  const browse = new TestNode("browse", new TestNode("a"), new TestNode("a"));
  const bibtex = new TestNode("button");
  bibtex.firstChild = { nodeValue: "export BibTeX citation" };
  const citation = new TestNode("div", bibtex);
  const services = new TestNode("div", fullText, ancillary, browse, citation);
  const page = new TestNode("main", paper, history, services);
  const layout = mount("/abs/1208.1229", {
    ".extra-services .full-text": [fullText],
    "#abs > .authors": [authors],
    ".full-text .abs-button, .abs-license a, .browse .abs-button, .abs-switch-cat, #bib-cite-trigger": [download, bibtex],
    'meta[name="citation_online_date"]': [{ content: "2012/08/10" }],
    "#abs > .dateline": [date],
    "#abs > .metatable": [metadata],
    ".submission-history": [history],
    ".extra-services .ancillary": [ancillary],
    ".extra-services > :has(> #bib-cite-trigger)": [citation]
  });

  layout.loaded();
  const [byline, , , row] = paper.children;
  assert.deepEqual(paper.children, [byline, mobileDownload, abstract, row]);
  assert.deepEqual(byline.children, [authors, fullText]);
  assert.equal(download.firstChild.nodeValue, "PDF");
  assert.equal(bibtex.firstChild.nodeValue, "BibTeX");
  assert.deepEqual(fullText.children, [download]);
  const [time, paperLink, doiLink, cite, details] = row.children;
  assert.equal(time.textContent, "2012-08-10");
  assert.equal(paperLink.href, version.href);
  assert.equal(doiLink.href, doi.href);
  assert.equal(doiLink.textContent, "DOI");
  assert.equal(cite, citation);
  assert.deepEqual(details.children.slice(1), [date, metadata, history, license, ancillary]);
  assert.deepEqual(services.children, [browse]);

  layout.disable();
  assert.deepEqual(page.childNodes, [paper, history, services]);
  assert.deepEqual(paper.childNodes, [date, authors, mobileDownload, abstract, metadata]);
  assert.equal(download.firstChild.nodeValue, "View PDF");
  assert.equal(bibtex.firstChild.nodeValue, "export BibTeX citation");
  assert.deepEqual(services.childNodes, [fullText, ancillary, browse, citation]);
  assert.deepEqual(fullText.childNodes, [download, license]);
});

test("arXiv home gives subjects stable, focusable fragment targets and groups category links as a list", () => {
  const label = new TestNode("text");
  const heading = new TestNode("h2", label);
  heading.textContent = "Computer Science";
  const journal = new TestNode("a");
  journal.textContent = heading.textContent;
  const recent = new TestNode("a");
  const topic = new TestNode("a");
  const archive = new TestNode("li", journal, recent, topic);
  archive.matchesBySelector.set("a[href^='/list/'][href$='/recent']:not([id^='recent-'])", [topic]);
  const list = new TestNode("ul", archive);
  list.matchesBySelector.set("a[href^='/list/']", [recent]);
  list.matchesBySelector.set(":scope > li:only-child > a:first-child", [journal]);
  const page = new TestNode("main", heading, list);
  const layout = mount("/", { "#content > h2": [heading] });

  layout.loaded();
  const [nav, subject] = page.children;
  assert.equal(nav.querySelector("a").href, "#rosewash-arxiv-subject-computer-science");
  assert.equal(subject.id, "rosewash-arxiv-subject-computer-science");
  assert.equal(subject.tabIndex, -1);
  assert.deepEqual(subject.children, [heading, list]);
  assert.deepEqual(heading.childNodes, [journal]);
  assert.equal(recent.parentNode, archive);
  assert.equal(topic.parentNode.tagName, "LI");
  assert.equal(topic.parentNode.parentNode.tagName, "UL");

  layout.disable();
  assert.deepEqual(page.childNodes, [heading, list]);
  assert.deepEqual(heading.childNodes, [label]);
  assert.deepEqual(archive.childNodes, [journal, recent, topic]);
});
