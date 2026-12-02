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
    this.dataset = {};
    this.childNodes = [];
    this.parentNode = null;
    for (const child of children) this.appendChild(child);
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
    return this.childNodes.find((node) => node.name === name);
  }

  closest(selector) {
    assert.equal(selector, "details.rosewash-arxiv-fold[open]");
    for (let node = this; node; node = node.parentNode) {
      if (node.name === "details" && node.className === "rosewash-arxiv-fold" && node.open) return node;
    }
    return null;
  }
}

test("arXiv restores original HTML paper nodes and returns focus to the disclosure on Escape", () => {
  const tocLink = new TestNode("link");
  const nav = new TestNode("nav", tocLink);
  const heading = new TestNode("heading");
  const authors = new TestNode("authors");
  const paragraph = new TestNode("paragraph");
  const content = new TestNode("content", heading, authors, paragraph);
  const footer = new TestNode("footer");
  const page = new TestNode("page", nav, content, footer);
  const attrs = new Map([[layoutAttribute, ""]]);
  const listeners = new Map();
  const document = {
    readyState: "loading",
    activeElement: tocLink,
    documentElement: {
      getAttribute: (name) => attrs.get(name) ?? null,
      hasAttribute: (name) => attrs.has(name),
      removeAttribute: (name) => attrs.delete(name),
      setAttribute: (name, value) => attrs.set(name, value)
    },
    addEventListener: (name, handler) => listeners.set(name, handler),
    querySelector: (selector) => ({
      ".ltx_page_navbar": nav,
      ".ltx_page_content": content,
      ".ltx_document > .ltx_authors": authors
    })[selector],
    createComment: () => new TestNode("comment"),
    createElement(name) {
      const node = new TestNode(name);
      node.focus = () => { document.activeElement = node; };
      return node;
    }
  };
  vm.runInNewContext(source, {
    document,
    window: { location: { pathname: "/html/2501.00001" }, addEventListener() {} },
    MutationObserver: class { observe() {} }
  });
  assert.equal(attrs.get(pageAttribute), "html");
  assert.deepEqual(page.childNodes, [nav, content, footer]);
  assert.deepEqual(content.childNodes, [heading, authors, paragraph]);

  document.readyState = "interactive";
  listeners.get("DOMContentLoaded")();
  const tocFold = page.querySelector("details");
  const authorFold = content.querySelector("details");
  assert.equal(tocFold.dataset.section, "toc");
  assert.equal(authorFold.dataset.section, "authors");
  assert.equal(nav.parentNode, tocFold);
  assert.equal(authors.parentNode, authorFold);

  tocFold.open = true;
  let prevented = false;
  listeners.get("keydown")({ key: "Escape", target: tocLink, preventDefault() { prevented = true; } });
  assert.equal(tocFold.open, false);
  assert.equal(document.activeElement, tocFold.querySelector("summary"));
  assert.equal(prevented, true);

  attrs.delete(layoutAttribute);
  listeners.get("rosewash:arxiv-layout-change")();
  assert.equal(attrs.has(pageAttribute), false);
  assert.deepEqual(page.childNodes, [nav, content, footer]);
  assert.deepEqual(content.childNodes, [heading, authors, paragraph]);
  assert.deepEqual(nav.childNodes, [tocLink]);
});
