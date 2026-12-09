import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

const source = await readFile(new URL("../src/sites/arxiv.js", import.meta.url), "utf8");
const layoutAttribute = "data-rosewash-arxiv-layout";
const pageAttribute = "data-rosewash-arxiv-page";

// Keep node identity and sibling order when moving between parents, as the
// browser does when arXiv's original links and author details are folded.
class TestNode {
  constructor(name, ...children) {
    this.name = name;
    this.tagName = name.toUpperCase();
    this.dataset = {};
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

  addEventListener(name, handler) {
    this.listeners.set(name, handler);
  }

  appendChild(node) {
    this.insertBefore(node, null);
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
  const document = {
    readyState: "loading",
    documentElement: {
      getAttribute: (name) => attrs.get(name) ?? null,
      hasAttribute: (name) => attrs.has(name),
      removeAttribute: (name) => attrs.delete(name),
      setAttribute: (name, value) => attrs.set(name, value)
    },
    addEventListener: (name, handler) => listeners.set(name, handler),
    querySelector: (selector) => matchesBySelector[selector]?.[0],
    querySelectorAll: (selector) => matchesBySelector[selector] ?? [],
    createComment: () => new TestNode("comment"),
    createElement(name) {
      const node = new TestNode(name);
      node.focus = () => { document.activeElement = node; };
      return node;
    }
  };
  vm.runInNewContext(source, {
    document,
    window: { location: { pathname, hash: "" }, addEventListener() {} },
    MutationObserver: class { observe() {} }
  });
  return {
    document,
    attrs,
    listeners,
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

test("arXiv HTML keeps the directory inside the paper column and preserves native navigation", () => {
  const tocLink = new TestNode("a");
  tocLink.href = "#S4";
  const nav = new TestNode("nav", new TestNode("toc", tocLink));
  const heading = new TestNode("heading");
  const authors = new TestNode("authors");
  const paragraph = new TestNode("paragraph");
  const content = new TestNode("content", heading, authors, paragraph);
  const main = new TestNode("main", content);
  const footer = new TestNode("footer");
  const page = new TestNode("body", nav, main, footer);
  const layout = mount("/html/2501.00001", {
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
  assert.deepEqual(page.childNodes, [nav, main, footer]);
  assert.deepEqual(main.childNodes, [content]);
  assert.deepEqual(content.childNodes, [heading, authors, paragraph]);
  assert.equal(tocLink.parentNode.parentNode, nav);
});

test("arXiv abstracts keep original download actions, resources and browse links", () => {
  const mobileDownload = new TestNode("a");
  const abstract = new TestNode("blockquote");
  const paper = new TestNode("div", mobileDownload, abstract);
  const history = new TestNode("div");
  const download = new TestNode("a");
  const license = new TestNode("div", new TestNode("a"));
  const fullText = new TestNode("div", download, license);
  fullText.matchesBySelector.set(".abs-license:has(a[href])", [license]);
  const ancillary = new TestNode("ancillary", new TestNode("a"));
  const browse = new TestNode("browse", new TestNode("a"), new TestNode("a"));
  const bibtex = new TestNode("button");
  const services = new TestNode("div", fullText, ancillary, browse, bibtex);
  services.matchesBySelector.set(".ancillary", [ancillary]);
  const page = new TestNode("main", paper, history, services);
  const layout = mount("/abs/1208.1229", {
    ".extra-services .full-text": [fullText],
    "#abs .abstract": [abstract],
    ".submission-history": [history],
    "#abs-outer .extra-services": [services]
  });

  layout.loaded();
  assert.deepEqual(paper.children, [mobileDownload, fullText, abstract]);
  assert.deepEqual(fullText.children, [download]);
  const [historyFold, resources] = page.querySelectorAll("details");
  assert.equal(historyFold.dataset.section, "history");
  assert.equal(resources.dataset.section, "resources");
  assert.deepEqual(resources.children.slice(1), [license, ancillary]);
  assert.deepEqual(services.children, [browse, bibtex]);

  layout.disable();
  assert.deepEqual(page.childNodes, [paper, history, services]);
  assert.deepEqual(paper.childNodes, [mobileDownload, abstract]);
  assert.deepEqual(services.childNodes, [fullText, ancillary, browse, bibtex]);
  assert.deepEqual(fullText.childNodes, [download, license]);
});

test("arXiv home gives subjects stable, focusable fragment targets and groups category links as a list", () => {
  const heading = new TestNode("h2");
  heading.textContent = "Computer Science";
  const recent = new TestNode("a");
  const topic = new TestNode("a");
  const archive = new TestNode("li", recent, topic);
  archive.matchesBySelector.set("a[href^='/list/'][href$='/recent']:not([id^='recent-'])", [topic]);
  const list = new TestNode("ul", archive);
  list.matchesBySelector.set("a[href^='/list/']", [recent]);
  const page = new TestNode("main", heading, list);
  const layout = mount("/", { "#content > h2": [heading] });

  layout.loaded();
  const [nav, subject] = page.children;
  assert.equal(nav.querySelector("a").href, "#rosewash-arxiv-subject-computer-science");
  assert.equal(subject.id, "rosewash-arxiv-subject-computer-science");
  assert.equal(subject.tabIndex, -1);
  assert.deepEqual(subject.children, [heading, list]);
  assert.equal(recent.parentNode, archive);
  assert.equal(topic.parentNode.tagName, "LI");
  assert.equal(topic.parentNode.parentNode.tagName, "UL");

  layout.disable();
  assert.deepEqual(page.childNodes, [heading, list]);
  assert.deepEqual(archive.childNodes, [recent, topic]);
});
