(function () {
  "use strict";

  function mount(details, column, entries) {
    const summary = details.querySelector("summary");
    const list = details.querySelector("nav");
    let active;
    let side;

    function updateSection() {
      if (!details.open) return;
      const current = entries.findLast(({ target }) =>
        Math.round(target.getBoundingClientRect().top) <= (side ? 32 : 78)
      );
      if (active === current) return;
      active?.link.removeAttribute("aria-current");
      active = current;
      if (!active) return;
      active.link.setAttribute("aria-current", "location");
      const item = active.link.getBoundingClientRect();
      const bounds = list.getBoundingClientRect();
      if (item.top < bounds.top || item.bottom > bounds.bottom) {
        list.scrollTop += item.top - bounds.top - (bounds.height - item.height) / 2;
      }
    }

    function resize() {
      // Leave 10px next to the text and at least 4px at the viewport edge.
      const width = Math.min(250, Math.floor(column.getBoundingClientRect().left) - 14);
      const fits = width >= 160;
      if (fits) details.style.setProperty("--rosewash-contents-width", `${width}px`);
      if (fits !== side) {
        side = fits;
        details.dataset.rosewashContents = side ? "side" : "inline";
        summary.inert = side;
        details.open = side;
      }
      updateSection();
    }

    details.setAttribute("aria-label", summary.textContent);
    details.setAttribute("data-rosewash-ignore", "");
    const observer = new ResizeObserver(resize);
    observer.observe(column);
    window.addEventListener("resize", resize);
    window.addEventListener("scroll", updateSection, { passive: true });
    details.addEventListener("toggle", updateSection);
    resize();
    return () => {
      observer.disconnect();
      window.removeEventListener("resize", resize);
      window.removeEventListener("scroll", updateSection);
      active?.link.removeAttribute("aria-current");
    };
  }

  globalThis.RosewashContents = { mount };
})();
