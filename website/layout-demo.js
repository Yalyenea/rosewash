import { installArxivLayout } from "./layouts/arxiv-adapter.js";

// Both layers always use the same desktop viewport. Only the reveal edge moves.
export function enableLayoutDemo(getCopy, getAppearance, handleThemeKey) {
  const comparison = document.getElementById("layout-comparison");
  const viewport = document.getElementById("layout-viewport");
  const layers = [...viewport.querySelectorAll(".layout-layer")];
  const handle = document.getElementById("layout-wiper");
  const fullscreen = document.getElementById("layout-fullscreen");
  const rail = document.querySelector(".theme-rail");
  const railSlot = comparison.querySelector(".layout-rail-slot");
  const railHome = document.createComment("theme rail");
  rail.before(railHome);
  const sites = [...comparison.querySelectorAll("[data-layout-site]")];
  const blobCache = new Map();
  let site = sites[0];
  let session;
  let position = 50;

  function loadLayoutUrl(srcPath) {
    let pending = blobCache.get(srcPath);
    if (!pending) {
      const src = new URL(srcPath, document.baseURI);
      pending = fetch(src)
        .then(response => {
          if (!response.ok) throw new Error(String(response.status));
          return response.text();
        })
        .then(text => {
          const html = text.replace(/<head\b[^>]*>/i, head => head + '<base href="' + src.href + '">');
          return URL.createObjectURL(new Blob([html], { type: "text/html;charset=utf-8" }));
        })
        .catch(error => {
          blobCache.delete(srcPath);
          throw error;
        });
      blobCache.set(srcPath, pending);
    }
    return pending;
  }

  function reveal(value) {
    position = Math.max(0, Math.min(100, value));
    comparison.style.setProperty("--wipe", position + "%");
    handle.setAttribute("aria-valuenow", Math.round(position));
    handle.setAttribute("aria-valuetext", Math.round(position) + "% " + getCopy().layoutOriginal);
  }
  function point(event) {
    const rect = viewport.getBoundingClientRect();
    reveal(100 * (event.clientX - rect.left) / rect.width);
  }
  viewport.addEventListener("pointerdown", event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest(".layout-error")) return;
    handle.setPointerCapture(event.pointerId);
    handle.focus({ preventScroll: true });
    point(event);
  });
  handle.addEventListener("pointermove", event => {
    if (handle.hasPointerCapture(event.pointerId)) point(event);
  });
  handle.addEventListener("pointerup", event => {
    if (handle.hasPointerCapture(event.pointerId)) handle.releasePointerCapture(event.pointerId);
  });
  handle.addEventListener("keydown", event => {
    const step = event.shiftKey ? 10 : 1;
    const next = { ArrowLeft: position - step, ArrowRight: position + step, Home: 0, End: 100 }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    reveal(next);
  });
  document.getElementById("layout-original").onclick = () => reveal(100);
  document.getElementById("layout-clean").onclick = () => reveal(0);

  function expanded() {
    return document.fullscreenElement === comparison || comparison.classList.contains("is-expanded");
  }
  function refreshText() {
    // Fullscreen places the comparison in the browser's top layer. Move the
    // existing slider there so its selection and keyboard bindings stay shared.
    if (expanded() && rail.parentNode !== railSlot) railSlot.append(rail);
    else if (!expanded() && rail.parentNode === railSlot) railHome.after(rail);
    const key = expanded() ? "layoutExit" : "layoutFullscreen";
    const label = fullscreen.querySelector("span");
    label.dataset.i18n = key;
    label.textContent = getCopy()[key];
    fullscreen.setAttribute("aria-pressed", String(expanded()));
    reveal(position);
    fitScene();
  }
  fullscreen.onclick = async () => {
    if (document.fullscreenElement === comparison) await document.exitFullscreen();
    else if (comparison.classList.contains("is-expanded")) comparison.classList.remove("is-expanded");
    else if (document.fullscreenEnabled) {
      try {
        await comparison.requestFullscreen();
      } catch {
        // Some browser shells advertise fullscreen but deny the actual request.
        comparison.classList.add("is-expanded");
      }
    }
    else comparison.classList.add("is-expanded");
    refreshText();
  };
  document.addEventListener("fullscreenchange", refreshText);
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && comparison.classList.contains("is-expanded")) {
      comparison.classList.remove("is-expanded");
      refreshText();
      fullscreen.focus();
    }
  });

  function sceneWidth() {
    return document.documentElement.clientWidth >= 900 ? document.documentElement.clientWidth : 1200;
  }
  function fit() {
    const width = sceneWidth();
    for (const frame of viewport.querySelectorAll("iframe")) {
      const scale = viewport.clientWidth / width;
      if (!scale) return;
      frame.style.width = width + "px";
      frame.style.height = Math.round(viewport.clientHeight / scale) + "px";
      frame.style.zoom = scale;
    }
  }
  function fitScene() {
    const desktop = document.documentElement.clientWidth >= 900;
    comparison.parentElement.style.setProperty("--scene-ratio", desktop ? sceneWidth() / window.innerHeight : 1.5);
    fit();
  }
  fitScene();
  new ResizeObserver(fit).observe(viewport);
  window.addEventListener("resize", fitScene);

  function applyClean(doc) {
    const root = doc.documentElement;
    switch (site.dataset.layoutSite) {
      case "x":
        root.setAttribute("data-rosewash-x-compact", "");
        root.style.setProperty("--rosewash-x-single", "680px");
        break;
      case "arxiv":
        root.setAttribute("data-rosewash-arxiv-layout", "");
        installArxivLayout(doc, new URL("https://arxiv.org/abs/1706.03762"));
        break;
    }
  }
  function refreshTheme() {
    const settings = getAppearance();
    document.getElementById("layout-palette").textContent = settings.label;
    if (!session?.engine) return;
    if (settings.enabled) session.engine.apply(settings);
    else session.engine.clear();
  }
  function embed(layer, index, current) {
    return new Promise((resolve, reject) => {
      const frame = document.createElement("iframe");
      frame.title = site.textContent + " · " + (index ? getCopy().layoutClean : getCopy().layoutOriginal);
      frame.sandbox = "allow-same-origin";
      frame.referrerPolicy = "no-referrer";
      // Removed iframes may never load; settle aborted sessions instead.
      current.controller.signal.addEventListener("abort", () => resolve(), { once: true });
      frame.addEventListener("load", async () => {
        if (current !== session || frame.contentDocument?.URL !== current.url) { resolve(); return; }
        try {
          const doc = frame.contentDocument;
          if (index) {
            applyClean(doc);
            const sheet = doc.createElement("link");
            sheet.rel = "stylesheet";
            sheet.href = new URL("./snapshot-engine/theme.css", document.baseURI).href;
            const styled = new Promise((ok, fail) => { sheet.onload = ok; sheet.onerror = fail; });
            doc.head.append(sheet);
            await Promise.all([styled, import("./snapshot-engine/core.js")]);
            if (current !== session) return;
            current.engine = globalThis.RosewashCore.createEngine({ document: doc, window: frame.contentWindow });
            refreshTheme();
          }
          doc.addEventListener("click", event => {
            if (event.target.closest?.("a")) event.preventDefault();
          });
          doc.addEventListener("keydown", event => {
            if (event.key === "Escape" && comparison.classList.contains("is-expanded")) fullscreen.click();
            else handleThemeKey(event);
          });
          // Compact pages have different heights; both should reach their end
          // together even when the original has extra shelves or side panels.
          doc.addEventListener("scroll", () => {
            if (current.driver !== doc || current !== session) return;
            const peer = layers[1 - index].querySelector("iframe")?.contentDocument?.scrollingElement;
            if (!peer) return;
            const src = doc.scrollingElement;
            const fraction = src.scrollTop / Math.max(1, src.scrollHeight - src.clientHeight);
            peer.scrollTop = fraction * (peer.scrollHeight - peer.clientHeight);
          });
          for (const type of ["wheel", "touchstart", "pointerdown", "keydown"])
            doc.addEventListener(type, () => { current.driver = doc; }, { passive: true, capture: true });
          resolve();
        } catch (error) { reject(error); }
      });
      frame.src = current.url;
      layer.append(frame);
      fit();
    });
  }
  async function load() {
    session?.controller.abort();
    session?.engine?.disconnect();
    viewport.querySelector(".layout-error")?.remove();
    layers.forEach(layer => layer.replaceChildren());
    const current = { controller: new AbortController() };
    session = current;
    viewport.setAttribute("aria-busy", "true");
    fit();
    try {
      const url = await loadLayoutUrl(site.dataset.src);
      if (session !== current) return;
      current.url = url;
      await Promise.all(layers.map((layer, i) => embed(layer, i, current)));
    } catch {
      if (current !== session) return;
      const retry = document.createElement("button");
      retry.className = "layout-error";
      retry.textContent = getCopy().retry;
      retry.onclick = load;
      viewport.append(retry);
    } finally {
      if (session === current) viewport.setAttribute("aria-busy", "false");
    }
  }
  for (const button of sites) button.onclick = () => {
    if (button === site) return;
    site.setAttribute("aria-pressed", "false");
    site = button;
    button.setAttribute("aria-pressed", "true");
    load();
  };
  const observer = new IntersectionObserver(entries => {
    if (!entries.some(entry => entry.isIntersecting)) return;
    observer.disconnect();
    if (!session) load();
  }, { rootMargin: "160px 0px" });
  observer.observe(viewport);
  return { refreshText, refreshTheme };
}
