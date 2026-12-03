// Only groups intersecting the deck need a live desktop document.
const deck = document.getElementById("snapshot-deck");
const pages = [...deck.querySelectorAll(".snapshot-grid")];
const reader = document.getElementById("snapshot-reader");
const readerWindow = reader.querySelector(".reader-window");
const desktopWidth = 1024;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
let theme = "";
let active = 0;
const documents = new WeakMap();

function release(frame) {
  const source = documents.get(frame);
  source.controller.abort();
  frame.remove();
  if (source.url) URL.revokeObjectURL(source.url);
  documents.delete(frame);
}

function tint(frame) {
  const root = frame.contentDocument?.documentElement;
  if (!root) return;
  if (theme) root.dataset.rosewashTheme = theme;
  else root.removeAttribute("data-rosewash-theme");
}

export function paintGrid(nextTheme) {
  if (theme === nextTheme) return;
  theme = nextTheme;
  document.querySelectorAll(".snapshot-window iframe, .reader-window iframe").forEach(tint);
}

export function enableSnapshots(handleKey, retryLabel) {
  async function mount(button, expanded = false) {
    const box = expanded ? readerWindow : button.parentElement;
    if (box.querySelector("iframe")) return;
    box.querySelector(":scope > .snapshot-error")?.remove();
    const frame = document.createElement("iframe");
    const source = { controller: new AbortController() };
    documents.set(frame, source);
    frame.title = button.getAttribute("aria-label");
    frame.sandbox = "allow-same-origin";
    frame.referrerPolicy = "no-referrer";
    frame.style.visibility = "hidden";
    if (!expanded) {
      frame.inert = true;
      frame.tabIndex = -1;
      frame.setAttribute("aria-hidden", "true");
      fit(box, frame);
    }
    function fail() {
      release(frame);
      if (box.querySelector(":scope > .snapshot-error")) return;
      const retry = document.createElement("button");
      retry.className = "snapshot-error";
      retry.textContent = retryLabel();
      retry.onclick = () => mount(button, expanded);
      box.append(retry);
      if (expanded) retry.focus({ preventScroll: true });
    }
    frame.addEventListener("load", () => {
      if (!frame.isConnected || frame.contentDocument?.URL !== source.url) return;
      const doc = frame.contentDocument;
      if (!doc.querySelector("link[href$='.themes.css']")) return fail();
      tint(frame);
      frame.style.visibility = "visible";
      if (expanded) {
        doc.addEventListener("keydown", event => {
          if (event.key === "Escape") { event.preventDefault(); reader.close(); }
          else handleKey(event);
        });
        doc.addEventListener("click", event => {
          if (event.target.closest?.('a[href="#"]')) event.preventDefault();
        });
      }
    });
    box.append(frame);
    try {
      // An isolated document keeps installed page-tint extensions from clearing
      // the demo palette when the visitor has different per-site settings.
      const url = new URL(button.dataset.snapshot, document.baseURI);
      const response = await fetch(url, { signal: source.controller.signal });
      if (!response.ok) throw new Error(String(response.status));
      const html = (await response.text()).replace(/<head\b[^>]*>/i, head => head + '<base href="' + url.href + '">');
      if (!frame.isConnected) return;
      source.url = URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
      frame.src = source.url;
    } catch (error) {
      if (error.name !== "AbortError" && frame.isConnected) fail();
    }
  }

  // Layout zoom lets the browser rasterize text at the output pixel density.
  function fit(box, frame) {
    const scale = box.clientWidth / desktopWidth;
    if (!scale) return;
    frame.style.width = desktopWidth + "px";
    frame.style.height = Math.ceil(box.clientHeight / scale) + "px";
    frame.style.zoom = scale;
  }

  const resize = new ResizeObserver(entries => {
    for (const { target } of entries) {
      const frame = target.querySelector("iframe");
      if (frame) fit(target, frame);
    }
  });
  for (const box of deck.querySelectorAll(".snapshot-window")) resize.observe(box);

  let opener;
  for (const button of deck.querySelectorAll(".snapshot-open")) {
    button.onclick = () => {
      opener = button;
      document.getElementById("reader-title").textContent = button.getAttribute("aria-label");
      reader.showModal();
      mount(button, true);
    };
  }
  document.getElementById("reader-close").onclick = () => reader.close();
  reader.addEventListener("close", () => {
    readerWindow.querySelectorAll("iframe").forEach(release);
    readerWindow.replaceChildren();
    opener?.focus({ preventScroll: true });
  });
  reader.addEventListener("click", event => {
    if (event.target !== reader) return;
    const rect = reader.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) reader.close();
  });

  let ready = false;
  function mountPage(page) {
    if (!ready) return;
    for (const button of page.querySelectorAll(".snapshot-open")) mount(button);
  }
  // Keep the selected group between its cyclic neighbors. Reordering via CSS
  // preserves its documents and scroll positions when crossing the last group.
  function center(index) {
    active = index;
    pages.forEach((page, i) => {
      page.style.order = (i - active + 1 + pages.length) % pages.length;
      page.inert = i !== active;
      if (page.inert) page.querySelectorAll("iframe").forEach(release);
    });
    deck.scrollTo({ left: deck.getBoundingClientRect().width, behavior: "instant" });
    mountPage(pages[active]);
    document.getElementById("page-number").textContent = (active + 1) + " / " + pages.length;
  }
  center(0);
  const visible = new IntersectionObserver(entries => {
    for (const { target, intersectionRatio } of entries) {
      // A rounded scroll offset can expose a fraction of an adjacent pixel.
      if (intersectionRatio >= 0.01) mountPage(target);
      else if (target !== pages[active]) target.querySelectorAll("iframe").forEach(release);
    }
  }, { root: deck, threshold: 0.01 });
  // Paint the headline before fetching several archived documents.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    ready = true;
    mountPage(pages[active]);
    pages.forEach(page => visible.observe(page));
  }));

  function settle() {
    if (deck.classList.contains("dragging")) return;
    const slot = Math.round(deck.scrollLeft / deck.getBoundingClientRect().width);
    const page = pages.find(page => Number(page.style.order) === slot);
    if (page && page !== pages[active]) center(pages.indexOf(page));
  }
  deck.addEventListener("scrollend", settle);
  const move = step => {
    const destination = (active + step + pages.length) % pages.length;
    mountPage(pages[destination]);
    deck.scrollTo({ left: Number(pages[destination].style.order) * deck.getBoundingClientRect().width, behavior: reducedMotion.matches ? "instant" : "smooth" });
  };
  document.getElementById("page-prev").onclick = () => move(-1);
  document.getElementById("page-next").onclick = () => move(1);

  // Touch and trackpads use native scrolling. Mouse dragging follows the same
  // track without turning a horizontal drag into a click on the embedded site.
  let drag;
  let suppressClick = false;
  deck.addEventListener("pointerdown", event => {
    suppressClick = false;
    if (event.pointerType === "mouse" && event.button === 0) {
      drag = { x: event.clientX, left: deck.scrollLeft, moved: false };
    }
  });
  deck.addEventListener("pointermove", event => {
    if (!drag || event.pointerType !== "mouse") return;
    if (!event.buttons) { drag = undefined; return; }
    const delta = drag.x - event.clientX;
    if (!drag.moved && Math.abs(delta) < 5) return;
    if (!drag.moved) {
      drag.moved = true;
      deck.setPointerCapture(event.pointerId);
      deck.classList.add("dragging");
    }
    deck.scrollLeft = drag.left + delta;
  });
  function finishDrag(event) {
    if (!drag) return;
    const delta = drag.x - event.clientX;
    const moved = drag.moved;
    drag = undefined;
    if (!moved) return;
    suppressClick = true;
    deck.classList.remove("dragging");
    if (deck.hasPointerCapture(event.pointerId)) deck.releasePointerCapture(event.pointerId);
    move(event.type === "pointercancel" || Math.abs(delta) < 20 ? 0 : Math.sign(delta));
  }
  deck.addEventListener("pointerup", finishDrag);
  deck.addEventListener("pointercancel", finishDrag);
  deck.addEventListener("click", event => {
    if (suppressClick && event.detail) {
      event.preventDefault();
      event.stopPropagation();
      suppressClick = false;
    }
  }, true);
}
