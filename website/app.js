import { websiteColors, contrastRatio } from "./colors.js";
import { messages } from "./content.js";
import { palettes } from "./palettes.js";

const root = document.documentElement;
const storageKey = "rosewash-website-v5";

const shotTabs = [...document.querySelectorAll("[data-hero-shot]")];

const STORE_PRIMARY = {
  chrome: { url: "https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh", title: "ctaChromeTitle", sub: "ctaChromeSub" },
  edge: { url: "https://microsoftedge.microsoft.com/addons/detail/gjbmoakfjmbcnahoigepocgbngiekhjj", title: "ctaEdgeTitle", sub: "ctaEdgeSub" },
  firefox: { url: "https://addons.mozilla.org/en-US/firefox/addon/rosewash/", title: "ctaFirefoxTitle", sub: "ctaFirefoxSub" },
  android: { url: "https://addons.mozilla.org/en-US/android/addon/rosewash/", title: "ctaAndroidTitle", sub: "ctaAndroidSub" }
};

const paletteKeys = Object.keys(palettes);
const supported = {
  language: ["zh", "en"],
  palette: paletteKeys,
  mode: ["light", "dark"],
  heroShot: shotTabs.map((tab) => tab.dataset.heroShot),
  layoutSite: ["x", "zhihu", "bilibili", "youtube", "arxiv"]
};

const browserLanguage = navigator.languages
  .map((lang) => lang.split("-")[0])
  .find((lang) => supported.language.includes(lang)) || "en";

const state = {
  language: browserLanguage,
  palette: "rose-pine",
  mode: matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  heroShot: "arxiv",
  split: 56,
  scripts: { en: true, zh: true, math: true, code: true },
  layoutSite: "x",
  layoutClean: true,
  hideBanners: true,
  dimLevel: "80",
  globalOn: true,
  siteOn: true,
  fontsOn: true
};

try {
  const stored = JSON.parse(localStorage.getItem(storageKey));
  for (const [key, choices] of Object.entries(supported)) {
    if (choices.includes(stored?.[key])) state[key] = stored[key];
  }
  if (typeof stored?.split === "number" && stored.split >= 4 && stored.split <= 96) state.split = stored.split;
  if (typeof stored?.layoutClean === "boolean") state.layoutClean = stored.layoutClean;
  if (typeof stored?.hideBanners === "boolean") state.hideBanners = stored.hideBanners;
  if (["100", "90", "80", "70"].includes(stored?.dimLevel)) state.dimLevel = stored.dimLevel;
  if (stored?.scripts && typeof stored.scripts === "object") {
    for (const k of ["en", "zh", "math", "code"]) {
      if (typeof stored.scripts[k] === "boolean") state.scripts[k] = stored.scripts[k];
    }
  }
} catch {}

const requestedLanguage = new URL(location.href).searchParams.get("lang");
if (supported.language.includes(requestedLanguage)) state.language = requestedLanguage;

function ensureValidMode() {
  if (!palettes[state.palette]?.[state.mode]) {
    state.mode = palettes[state.palette]?.dark ? "dark" : "light";
  }
}
ensureValidMode();

function savePreferences() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {}
}

function detectBrowserKey() {
  const ua = navigator.userAgent;
  if (/Android/i.test(ua) && /Firefox/i.test(ua)) return "android";
  if (/Edg\//i.test(ua)) return "edge";
  if (/Firefox\//i.test(ua)) return "firefox";
  return "chrome";
}

const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

function withInkWash(event, updateFn) {
  if (reducedMotion.matches || typeof document.startViewTransition !== "function") {
    updateFn();
    return;
  }
  const rect = event?.currentTarget?.getBoundingClientRect?.();
  const x = rect ? rect.left + rect.width / 2 : innerWidth - 48;
  const y = rect ? rect.top + rect.height / 2 : 32;
  const endRadius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

  const transition = document.startViewTransition(updateFn);
  transition.ready.then(() => {
    document.documentElement.animate(
      { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${endRadius}px at ${x}px ${y}px)`] },
      { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)", pseudoElement: "::view-transition-new(root)" }
    );
  }).catch(() => {});
}

// Build Chapter 1 palette ribbon once
const ribbon = document.getElementById("palette-ribbon");
for (const id of paletteKeys) {
  const p = palettes[id];
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "pal-pill";
  btn.dataset.palette = id;
  btn.setAttribute("aria-pressed", "false");
  btn.innerHTML = `<span class="pal-dot" style="--pa:${p.swatch.base};--pb:${p.swatch.link}"></span>${p.label}`;
  btn.addEventListener("click", (event) => {
    withInkWash(event, () => {
      state.palette = id;
      if (!palettes[id][state.mode]) state.mode = "dark";
      renderTheme();
      savePreferences();
    });
  });
  ribbon.appendChild(btn);
}

function renderTheme() {
  ensureValidMode();
  const active = palettes[state.palette];
  const tokens = websiteColors(active, state.mode);
  root.dataset.palette = state.palette;
  root.dataset.mode = state.mode;
  root.style.colorScheme = state.mode;

  for (const [key, value] of Object.entries(tokens)) {
    const cssVar = key === "accentSoft" ? "--accent-soft" : `--${key}`;
    root.style.setProperty(cssVar, value);
  }
  root.style.setProperty(
    "--line",
    state.palette === "rose-pine"
      ? (state.mode === "light" ? "#ddd4cc" : "#48425c")
      : "color-mix(in srgb, var(--text) 16%, var(--base))"
  );
  root.style.setProperty(
    "--shadow",
    state.mode === "dark" ? "0 24px 70px rgba(0, 0, 0, 0.36)" : "0 24px 68px rgba(35, 33, 54, 0.08)"
  );

  document.querySelector('meta[name="theme-color"]').content = tokens.base;
  document.getElementById("cycle-palette").title = active.label;
  document.getElementById("mode-toggle").setAttribute("aria-pressed", String(state.mode === "dark"));
  document.getElementById("text-ratio").textContent = contrastRatio(tokens.text, tokens.surface).toFixed(2) + ":1";
  document.getElementById("link-ratio").textContent = contrastRatio(tokens.link, tokens.surface).toFixed(2) + ":1";

  for (const pill of ribbon.querySelectorAll(".pal-pill")) {
    pill.setAttribute("aria-pressed", String(pill.dataset.palette === state.palette));
  }
}

function renderHeroStage() {
  for (const tab of shotTabs) {
    const active = tab.dataset.heroShot === state.heroShot;
    tab.setAttribute("aria-selected", String(active));
    tab.tabIndex = active ? 0 : -1;
    if (active) {
      const img = document.getElementById("hero-img");
      img.src = tab.dataset.src;
      img.alt = messages[state.language][tab.dataset.alt];
      document.getElementById("hero-panel").setAttribute("aria-labelledby", tab.id);
    }
  }
}

function renderInteractiveDemos() {
  const copy = messages[state.language];

  // Curtain
  document.getElementById("curtain-box").style.setProperty("--split", `${state.split}%`);
  document.getElementById("curtain-range").value = String(state.split);

  // Typography
  const typoStage = document.getElementById("typo-stage");
  for (const k of ["en", "zh", "math", "code"]) {
    const active = state.scripts[k];
    typoStage.dataset[`script${k[0].toUpperCase()}${k.slice(1)}`] = active ? "custom" : "default";
    document.querySelector(`[data-script="${k}"]`).setAttribute("aria-pressed", String(active));
    document.querySelector(`[data-script-state="${k}"]`).textContent = active ? copy.scriptLocal : copy.scriptDefault;
  }

  // Layouts
  const layoutsStage = document.getElementById("layouts-stage");
  layoutsStage.dataset.site = state.layoutSite;
  layoutsStage.dataset.clean = String(state.layoutClean);
  layoutsStage.dataset.banners = state.hideBanners ? "hidden" : "shown";
  document.getElementById("toggle-clean-layout").setAttribute("aria-pressed", String(state.layoutClean));
  document.getElementById("toggle-hide-banners").setAttribute("aria-pressed", String(state.hideBanners));
  for (const btn of document.querySelectorAll("[data-layout-site]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.layoutSite === state.layoutSite));
  }
  const meta = copy.siteMeta[state.layoutSite];
  document.getElementById("wf-banner").textContent = meta.banner;
  document.getElementById("wf-title").textContent = meta.title;
  document.getElementById("wf-desc").textContent = meta.body;
  document.getElementById("wf-aside-a").textContent = meta.asideA;
  document.getElementById("wf-aside-b").textContent = meta.asideB;
  document.getElementById("wf-reply").textContent = meta.reply || "";

  // Dimming lab
  document.getElementById("dim-lab").dataset.dim = state.dimLevel;
  for (const btn of document.querySelectorAll("[data-dim-val]")) {
    btn.setAttribute("aria-pressed", String(btn.dataset.dimVal === state.dimLevel));
  }

  // Shortcut status board
  const gEl = document.getElementById("st-global");
  gEl.dataset.on = String(state.globalOn);
  gEl.textContent = state.globalOn ? copy.valOn : copy.valPaused;
  const sEl = document.getElementById("st-site");
  sEl.dataset.on = String(state.siteOn);
  sEl.textContent = state.siteOn ? copy.valAllowed : copy.valBlocked;
  const fEl = document.getElementById("st-fonts");
  fEl.dataset.on = String(state.fontsOn);
  fEl.textContent = state.fontsOn ? copy.valOn : copy.valPaused;
}

function renderLanguage() {
  const copy = messages[state.language];
  root.lang = state.language === "zh" ? "zh-CN" : "en";
  document.title = copy.title;
  document.querySelector('meta[name="description"]').content = copy.metaDescription;
  for (const node of document.querySelectorAll("[data-i18n]")) {
    node.textContent = copy[node.dataset.i18n];
  }
  for (const node of document.querySelectorAll("[data-i18n-aria]")) {
    node.setAttribute("aria-label", copy[node.dataset.i18nAria]);
  }

  // Smart primary CTA based on visitor's browser
  const browserKey = detectBrowserKey();
  const primary = STORE_PRIMARY[browserKey];
  const secondary = browserKey === "firefox" || browserKey === "android" ? STORE_PRIMARY.chrome : STORE_PRIMARY.firefox;
  document.getElementById("hero-cta-primary").href = primary.url;
  document.getElementById("hero-cta-primary-title").textContent = copy[primary.title];
  document.getElementById("hero-cta-primary-sub").textContent = copy[primary.sub];
  document.getElementById("hero-cta-secondary").href = secondary.url;
  document.getElementById("hero-cta-secondary-title").textContent = copy[secondary.title];
  document.getElementById("hero-cta-secondary-sub").textContent = copy[secondary.sub];

  const langBtn = document.getElementById("language-button");
  langBtn.textContent = state.language === "zh" ? "EN" : "中文";
  langBtn.lang = state.language === "zh" ? "en" : "zh-CN";
  langBtn.setAttribute("aria-label", state.language === "zh" ? "Switch to English" : "切换为中文");

  renderHeroStage();
  renderInteractiveDemos();
  updateVideoLabel();
}

function updateVideoLabel() {
  const copy = messages[state.language];
  const v = document.getElementById("walkthrough-video");
  document.getElementById("video-toggle").textContent = v.paused ? copy.videoPlay : copy.videoPause;
}

// Event Listeners
document.getElementById("language-button").addEventListener("click", () => {
  state.language = state.language === "zh" ? "en" : "zh";
  const url = new URL(location.href);
  url.searchParams.set("lang", state.language);
  history.replaceState(null, "", url);
  renderLanguage();
  savePreferences();
});

document.getElementById("cycle-palette").addEventListener("click", (event) => {
  const idx = (paletteKeys.indexOf(state.palette) + 1) % paletteKeys.length;
  const next = paletteKeys[idx];
  withInkWash(event, () => {
    state.palette = next;
    if (!palettes[next][state.mode]) state.mode = "dark";
    renderTheme();
    savePreferences();
  });
});

document.getElementById("mode-toggle").addEventListener("click", (event) => {
  const next = state.mode === "light" ? "dark" : "light";
  withInkWash(event, () => {
    state.mode = next;
    if (!palettes[state.palette][state.mode]) state.palette = "rose-pine";
    renderTheme();
    savePreferences();
  });
});

for (const [index, tab] of shotTabs.entries()) {
  tab.addEventListener("click", () => {
    state.heroShot = tab.dataset.heroShot;
    renderHeroStage();
    savePreferences();
  });
  tab.addEventListener("keydown", (event) => {
    const count = shotTabs.length;
    const target = {
      ArrowLeft: (index + count - 1) % count,
      ArrowRight: (index + 1) % count,
      Home: 0,
      End: count - 1
    }[event.key];
    if (target === undefined) return;
    event.preventDefault();
    shotTabs[target].focus();
    shotTabs[target].click();
  });
}

document.getElementById("curtain-range").addEventListener("input", (event) => {
  state.split = Number(event.target.value);
  document.getElementById("curtain-box").style.setProperty("--split", `${state.split}%`);
});
document.getElementById("curtain-range").addEventListener("change", savePreferences);

for (const btn of document.querySelectorAll("[data-script]")) {
  btn.addEventListener("click", () => {
    const k = btn.dataset.script;
    state.scripts[k] = !state.scripts[k];
    renderInteractiveDemos();
    savePreferences();
  });
}

for (const el of document.querySelectorAll(".pickable")) {
  el.addEventListener("click", () => {
    el.setAttribute("aria-pressed", String(el.getAttribute("aria-pressed") !== "true"));
  });
}
document.getElementById("picker-reset").addEventListener("click", () => {
  for (const el of document.querySelectorAll(".pickable")) {
    el.setAttribute("aria-pressed", "false");
  }
});

for (const btn of document.querySelectorAll("[data-layout-site]")) {
  btn.addEventListener("click", () => {
    state.layoutSite = btn.dataset.layoutSite;
    renderInteractiveDemos();
    savePreferences();
  });
}
document.getElementById("toggle-clean-layout").addEventListener("click", () => {
  state.layoutClean = !state.layoutClean;
  renderInteractiveDemos();
  savePreferences();
});
document.getElementById("toggle-hide-banners").addEventListener("click", () => {
  state.hideBanners = !state.hideBanners;
  renderInteractiveDemos();
  savePreferences();
});

for (const btn of document.querySelectorAll("[data-dim-val]")) {
  btn.addEventListener("click", () => {
    state.dimLevel = btn.dataset.dimVal;
    renderInteractiveDemos();
    savePreferences();
  });
}

document.getElementById("kbd-site").addEventListener("click", () => {
  state.siteOn = !state.siteOn;
  renderInteractiveDemos();
});
document.getElementById("kbd-pause").addEventListener("click", () => {
  state.globalOn = !state.globalOn;
  renderInteractiveDemos();
});
document.getElementById("st-fonts").addEventListener("click", () => {
  state.fontsOn = !state.fontsOn;
  renderInteractiveDemos();
});

const videoEl = document.getElementById("walkthrough-video");
document.getElementById("video-toggle").addEventListener("click", () => {
  if (videoEl.paused) videoEl.play().catch(() => {});
  else videoEl.pause();
  updateVideoLabel();
});
videoEl.addEventListener("play", updateVideoLabel);
videoEl.addEventListener("pause", updateVideoLabel);
videoEl.addEventListener("timeupdate", () => {
  const pct = videoEl.duration ? (videoEl.currentTime / videoEl.duration) * 100 : 0;
  document.getElementById("video-progress").style.width = `${pct}%`;
});

for (const btn of document.querySelectorAll("[data-zoom-src]")) {
  btn.addEventListener("click", () => {
    const dialog = document.getElementById("image-dialog");
    const img = document.getElementById("large-image");
    img.src = btn.dataset.zoomSrc;
    img.alt = messages[state.language][btn.dataset.alt];
    document.getElementById("image-title").textContent = btn.dataset.zoomTitle;
    dialog.showModal();
  });
}

for (const opener of document.querySelectorAll("[data-dialog]")) {
  opener.addEventListener("click", () => document.getElementById(opener.dataset.dialog).showModal());
}
for (const dialog of document.querySelectorAll("dialog")) {
  dialog.querySelector(".close-dialog").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    const bounds = dialog.getBoundingClientRect();
    if (
      event.target === dialog
      && (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom)
    ) {
      dialog.close();
    }
  });
}

renderTheme();
renderLanguage();
