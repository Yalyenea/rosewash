// Mount groups on demand and keep visited groups live so switching back never reloads.
const deck = document.getElementById("snapshot-deck");
const pages = [...deck.querySelectorAll(".snapshot-grid")];
const reader = document.getElementById("snapshot-reader");
const readerWindow = reader.querySelector(".reader-window");
const desktopWidth = 1024;
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const scheduleIdle = globalThis.requestIdleCallback || (fn => setTimeout(fn, 120));
const cancelIdle = globalThis.cancelIdleCallback || clearTimeout;

let theme = "";
let active = 0;
let idleSyncId = 0;

// Shared blob URL cache so cards and the expanded reader never fetch the same snapshot twice.
const blobUrls = new Map();
const controllers = new WeakMap();

function loadSnapshotUrl(snapshotPath) {
  let pending = blobUrls.get(snapshotPath);
  if (!pending) {
    const url = new URL(snapshotPath, document.baseURI);
    // An isolated blob document keeps installed page-tint extensions from
    // overwriting the demo palette when visitors have per-site rules.
    pending = fetch(url)
      .then(response => {
        if (!response.ok) throw new Error(String(response.status));
        return response.text();
      })
      .then(text => {
        const html = text.replace(/<head\b[^>]*>/i, head => head + '<base href="' + url.href + '">');
        return URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
      })
      .catch(error => {
        blobUrls.delete(snapshotPath);
        throw error;
      });
    blobUrls.set(snapshotPath, pending);
  }
  return pending;
}

function detach(frame) {
  controllers.get(frame)?.abort();
  controllers.delete(frame);
  frame.remove();
}

function tint(frame) {
  const root = frame.contentDocument?.documentElement;
  if (!root) return;
  if ((root.dataset.rosewashTheme || "") === theme) return;
  if (theme) root.dataset.rosewashTheme = theme;
  else root.removeAttribute("data-rosewash-theme");
}

function syncPageTheme(page) {
  page?.querySelectorAll("iframe").forEach(tint);
}

export function paintGrid(nextTheme) {
  if (theme === nextTheme) return;
  theme = nextTheme;
  // Repaint the visible group and open reader immediately; sync off-screen groups when idle.
  syncPageTheme(pages[active]);
  readerWindow.querySelectorAll("iframe").forEach(tint);
  if (idleSyncId) cancelIdle(idleSyncId);
  idleSyncId = scheduleIdle(() => {
    idleSyncId = 0;
    for (let i = 0; i < pages.length; i++) {
      if (i !== active) syncPageTheme(pages[i]);
    }
  });
}

export function enableSnapshots(handleKey, retryLabel) {
  async function mount(button, expanded = false) {
    const box = expanded ? readerWindow : button.parentElement;
    const existing = box.querySelector("iframe");
    if (existing) {
      tint(existing);
      return;
    }
    box.querySelector(":scope > .snapshot-error")?.remove();
    const frame = document.createElement("iframe");
    const controller = new AbortController();
    controllers.set(frame, controller);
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
    let expectedUrl = "";
    function fail() {
      detach(frame);
      if (box.querySelector(":scope > .snapshot-error")) return;
      const retry = document.createElement("button");
      retry.className = "snapshot-error";
      retry.textContent = retryLabel();
      retry.onclick = () => mount(button, expanded);
      box.append(retry);
      if (expanded) retry.focus({ preventScroll: true });
    }
    frame.addEventListener("load", () => {
      if (!frame.isConnected || !expectedUrl || frame.contentDocument?.URL !== expectedUrl) return;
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
      const blobUrl = await loadSnapshotUrl(button.dataset.snapshot);
      if (controller.signal.aborted || !frame.isConnected) return;
      expectedUrl = blobUrl;
      frame.src = blobUrl;
    } catch {
      if (!controller.signal.aborted && frame.isConnected) fail();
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
    readerWindow.querySelectorAll("iframe").forEach(detach);
    readerWindow.replaceChildren();
    opener?.focus({ preventScroll: true });
  });
  reader.addEventListener("click", event => {
    if (event.target !== reader) return;
    const rect = reader.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) reader.close();
  });

  function mountPage(page) {
    for (const button of page.querySelectorAll(".snapshot-open")) mount(button);
  }
  function warmNeighbor(step) {
    const destination = (active + step + pages.length) % pages.length;
    mountPage(pages[destination]);
  }
  // Keep the selected group between its cyclic neighbors. Reordering via CSS
  // preserves already-mounted documents without reloading when switching back.
  function center(index) {
    active = index;
    pages.forEach((page, i) => {
      page.style.order = (i - active + 1 + pages.length) % pages.length;
      page.inert = i !== active;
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
    }
  }, { root: deck, threshold: 0.01 });
  pages.forEach(page => visible.observe(page));

  function settle() {
    if (deck.classList.contains("dragging")) return;
    const width = deck.getBoundingClientRect().width;
    if (!width) return;
    const slot = Math.round(deck.scrollLeft / width);
    const page = pages.find(page => Number(page.style.order) === slot);
    if (page && page !== pages[active]) center(pages.indexOf(page));
  }
  deck.addEventListener("scrollend", settle);
  const move = step => {
    const destination = (active + step + pages.length) % pages.length;
    mountPage(pages[destination]);
    deck.scrollTo({ left: Number(pages[destination].style.order) * deck.getBoundingClientRect().width, behavior: reducedMotion.matches ? "instant" : "smooth" });
  };
  const prevBtn = document.getElementById("page-prev");
  const nextBtn = document.getElementById("page-next");
  prevBtn.onclick = () => move(-1);
  nextBtn.onclick = () => move(1);
  prevBtn.addEventListener("pointerenter", () => warmNeighbor(-1), { passive: true });
  nextBtn.addEventListener("pointerenter", () => warmNeighbor(1), { passive: true });
  prevBtn.addEventListener("focus", () => warmNeighbor(-1));
  nextBtn.addEventListener("focus", () => warmNeighbor(1));

  // Touch and trackpads use native scrolling. Mouse dragging follows the same
  // track without turning a horizontal drag into a click on the embedded site.
  let drag;
  let suppressClick = false;
  deck.addEventListener("pointerdown", event => {
    suppressClick = false;
    // Ensure mounted neighbor pages already reflect the latest palette before dragging.
    syncPageTheme(pages[(active - 1 + pages.length) % pages.length]);
    syncPageTheme(pages[(active + 1) % pages.length]);
    if (event.pointerType === "mouse" && event.button === 0) {
      drag = { x: event.clientX, left: deck.scrollLeft, moved: false };
    }
  });
  deck.addEventListener("wheel", event => {
    if (Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
    syncPageTheme(pages[(active - 1 + pages.length) % pages.length]);
    syncPageTheme(pages[(active + 1) % pages.length]);
  }, { passive: true });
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
