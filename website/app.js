import { enableLayoutDemo } from "./layout-demo.js?v=49";
import { websiteColors } from "./colors.js?v=6";
import { messages } from "./content.js?v=49";
import { enableSnapshots, paintGrid } from "./snapshot-grid.js?v=43";
import { palettes } from "./palettes.js?v=25";

const presets = Object.values(palettes);
const root = document.documentElement;
const languageButton = document.getElementById("language-button");
const modeToggle = document.getElementById("mode-toggle");
const homeLink = document.querySelector(".site-brand");
const jumpLayouts = document.querySelector(".jump-layouts");
const layouts = document.getElementById("layouts");
const comparison = document.getElementById("layout-comparison");
const reader = document.getElementById("snapshot-reader");
const watchFilm = document.getElementById("watch-film");
const filmDialog = document.getElementById("film-dialog");
const filmClose = document.getElementById("film-close");
const filmDialogVideo = document.getElementById("film-dialog-video");
const introFilm = document.getElementById("intro-film");
const filmInlinePlay = document.getElementById("film-inline-play");
const key = "rosewash-site-appearance";
let saved = {};
// Browser privacy settings can disable storage while still allowing the preview.
try { saved = JSON.parse(localStorage.getItem(key)) || {}; } catch {}
let language = [new URL(location.href).searchParams.get("lang"), saved.language,
  ...navigator.languages.map(tag => tag.split("-")[0])].find(lang => Object.hasOwn(messages, lang)) || "en";
let mode = saved.mode === "dark" ? "dark" : "light";
const selected = {};
for (const variant of ["light", "dark"]) {
  // Keep earlier website choices when moving to separate light and dark slots.
  const id = saved.selected?.[variant] ?? saved.theme;
  const available = id === "neutral" || (Object.hasOwn(palettes, id) && palettes[id][variant]);
  selected[variant] = available ? id : "rose-pine";
}

const panel = document.getElementById("palette-panel");
for (const id of ["neutral", ...presets.map(preset => preset.id)]) {
  const button = document.createElement("button");
  button.type = "button";
  button.dataset.palette = id;
  if (id === "neutral") button.dataset.i18n = "neutral";
  else button.textContent = palettes[id].label;
  button.addEventListener("click", () => {
    selected[mode] = id;
    renderTheme();
    remember();
    panel.hidePopover();
  });
  panel.append(button);
}
panel.addEventListener("toggle", event => {
  if (event.newState !== "open") return;
  const current = panel.querySelector('[aria-pressed="true"]');
  current?.scrollIntoView({ block: "nearest" });
  current?.focus({ preventScroll: true });
});

function remember() {
  try { localStorage.setItem(key, JSON.stringify({ language, selected, mode })); } catch {}
}
const stops = document.getElementById("theme-stops");
const tip = document.getElementById("rail-tip");
let choices = [];
let highlightedDot;
let tipTimer;
function hideTip() {
  clearTimeout(tipTimer);
  highlightedDot?.classList.remove("hovered");
  highlightedDot = undefined;
  tip.hidden = true;
}
function paintSwatch(element, palette) {
  // Both pickers preview the same paper and link colors used by the active variant.
  const variant = palette?.[mode];
  const dark = mode === "dark";
  element.style.setProperty("--swatch-base", variant?.base ?? (dark ? "#20211f" : "#fafaf8"));
  element.style.setProperty("--swatch-link", variant?.link ?? (dark ? "#d9dcd2" : "#3d443d"));
}

function renderStops() {
  if (stops.dataset.mode === mode) return;
  stops.dataset.mode = mode;
  hideTip();
  stops.replaceChildren(tip);
  choices = ["neutral", ...presets.filter(p => p[mode]).map(preset => preset.id)].map(id => {
    const palette = palettes[id];
    const dot = document.createElement("span");
    dot.className = "theme-stop";
    dot.setAttribute("aria-hidden", "true");
    paintSwatch(dot, palette);
    stops.append(dot);
    return { id, name: palette?.label, dot };
  });
  stops.setAttribute("aria-valuemax", choices.length);
}

function toggleMode() {
  mode = mode === "light" ? "dark" : "light";
  renderTheme();
  remember();
}

function showTip(index) {
  clearTimeout(tipTimer);
  const choice = choices[index];
  highlightedDot?.classList.remove("hovered");
  highlightedDot = choice.dot;
  highlightedDot.classList.add("hovered");
  tip.textContent = choice.name || messages[language].neutral;
  tip.hidden = false;
  const position = (index + 0.5) / choices.length * 100;
  tip.style.left = "clamp(48px, " + position + "%, calc(100% - 48px))";
}

function choiceAt(clientX) {
  const rect = stops.getBoundingClientRect();
  return Math.max(0, Math.min(choices.length - 1, Math.floor((clientX - rect.left) / rect.width * choices.length)));
}

function selectChoice(index) {
  const choice = choices[index];
  selected[mode] = choice.id;
  renderTheme();
  remember();
}
// Scrubbing previews names without recoloring the embedded pages at every pointer move.
stops.addEventListener("pointerdown", event => {
  if (!event.isPrimary || event.button !== 0) return;
  stops.setPointerCapture(event.pointerId);
  showTip(choiceAt(event.clientX));
});
stops.addEventListener("pointermove", event => {
  if (event.isPrimary) showTip(choiceAt(event.clientX));
});
stops.addEventListener("pointerup", event => {
  if (!stops.hasPointerCapture(event.pointerId)) return;
  selectChoice(choiceAt(event.clientX));
  stops.releasePointerCapture(event.pointerId);
  if (event.pointerType !== "mouse") hideTip();
});
stops.addEventListener("pointerleave", event => {
  if (!stops.hasPointerCapture(event.pointerId)) hideTip();
});
stops.addEventListener("pointercancel", hideTip);
stops.addEventListener("focus", () => showTip(Number(stops.getAttribute("aria-valuenow")) - 1));
stops.addEventListener("blur", hideTip);
function handleShortcut(event) {
  if (event.defaultPrevented || event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
  const target = event.composedPath()[0];
  if (target?.isContentEditable || target?.closest?.("input, textarea, select, video, [role=textbox]")) return;
  if (event.key === "Escape") { hideTip(); return; }
  if (panel.matches(":popover-open") || filmDialog.open) return;
  if (event.key === "ArrowDown" || event.key === "ArrowUp") {
    // Vertical arrows navigate between sections even when the palette rail has focus.
    if (event.currentTarget !== document || reader.open || document.fullscreenElement ||
        comparison.classList.contains("is-expanded")) return;
    const onHome = layouts.getBoundingClientRect().top > window.innerHeight / 2;
    const down = event.key === "ArrowDown";
    if (down !== onHome) return;
    event.preventDefault();
    if (!event.repeat) (down ? jumpLayouts : homeLink).click();
    return;
  }
  const current = Number(stops.getAttribute("aria-valuenow")) - 1;
  let index;
  const key = event.key.toLowerCase();
  if (key === "l" || key === "t") {
    event.preventDefault();
    if (event.repeat) return;
    toggleMode();
    index = Number(stops.getAttribute("aria-valuenow")) - 1;
  } else {
    const railKeys = target === stops ? { Home: 0, End: choices.length - 1 } : {};
    // Horizontal shortcuts wrap within the current appearance's palette list.
    const count = choices.length;
    const next = { ArrowLeft: (current + count - 1) % count, ArrowRight: (current + 1) % count, ...railKeys }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    index = Math.max(0, Math.min(choices.length - 1, next));
    if (index !== current) selectChoice(index);
  }
  showTip(index);
  if (target !== stops) tipTimer = setTimeout(hideTip, 1000);
}
document.addEventListener("keydown", handleShortcut);

function snapshotTheme() {
  const id = selected[mode];
  return palettes[id]?.[mode]?.tint === false || id === "neutral" ? "" : id + "-" + mode;
}

enableSnapshots(handleShortcut, () => messages[language].retry);

function renderTheme() {
  const paletteId = selected[mode];
  const palette = palettes[paletteId];
  for (const button of panel.children) {
    const id = button.dataset.palette;
    const variant = palettes[id]?.[mode];
    button.hidden = id !== "neutral" && !variant;
    paintSwatch(button, palettes[id]);
    button.setAttribute("aria-pressed", String(id === paletteId));
  }
  root.dataset.palette = paletteId;
  root.dataset.mode = mode;
  const colors = palette && websiteColors(palette, mode);
  for (const token of ["base", "surface", "overlay", "text", "muted", "sub", "link", "ink", "linkInk"]) {
    if (colors) root.style.setProperty("--" + token, colors[token]);
    else root.style.removeProperty("--" + token);
  }
  root.style.colorScheme = mode;
  renderStops();
  const index = choices.findIndex(choice => choice.id === paletteId);
  stops.style.setProperty("--selection", ((index + 0.5) / choices.length * 100) + "%");
  stops.setAttribute("aria-valuenow", index + 1);
  stops.setAttribute("aria-valuetext", (palette?.label || messages[language].neutral) + " · " + messages[language][mode]);
  paintGrid(snapshotTheme());
  layoutDemo.refreshTheme();
  document.getElementById("choose-palette").title = palette?.label || messages[language].neutral;
  modeToggle.setAttribute("aria-pressed", String(mode === "dark"));
  modeToggle.title = messages[language][mode === "light" ? "dark" : "light"] + " (L)";
  document.querySelector('meta[name="theme-color"]').content = getComputedStyle(root).getPropertyValue("--base").trim();
}
function renderLanguage() {
  const copy = messages[language];
  root.lang = language === "zh" ? "zh-CN" : "en";
  document.title = "Rosewash · " + copy.headline;
  document.querySelector('meta[name="description"]').content = copy.intro;
  for (const node of document.querySelectorAll("[data-i18n]")) node.textContent = copy[node.dataset.i18n];
  for (const node of document.querySelectorAll("[data-i18n-aria]")) node.setAttribute("aria-label", copy[node.dataset.i18nAria]);
  languageButton.textContent = language === "zh" ? "EN" : "中文";
  languageButton.lang = language === "zh" ? "en" : "zh-CN";
  languageButton.setAttribute("aria-label", language === "zh" ? "Switch to English" : "切换为中文");
  renderTheme();
  layoutDemo.refreshText();
}
// Event Listeners
document.getElementById("language-button").addEventListener("click", () => {
  language = language === "zh" ? "en" : "zh";
  const url = new URL(location.href);
  url.searchParams.set("lang", language);
  history.replaceState(null, "", url);
  renderLanguage();
  remember();
});

// Keep the hero video modal and inline section video mutually exclusive.
watchFilm.addEventListener("click", () => {
  introFilm.pause();
  filmDialog.showModal();
  filmDialogVideo.play().catch(() => {});
});
filmClose.addEventListener("click", () => filmDialog.close());
filmDialog.addEventListener("click", event => {
  if (event.target !== filmDialog) return;
  const rect = filmDialog.getBoundingClientRect();
  if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) {
    filmDialog.close();
  }
});
filmDialog.addEventListener("close", () => {
  filmDialogVideo.pause();
  watchFilm.focus({ preventScroll: true });
});
filmInlinePlay.addEventListener("click", () => {
  filmInlinePlay.hidden = true;
  introFilm.controls = true;
  introFilm.play().catch(() => {});
});
introFilm.addEventListener("play", () => {
  filmInlinePlay.hidden = true;
  introFilm.controls = true;
  if (filmDialog.open) filmDialog.close();
});

modeToggle.addEventListener("click", toggleMode);

const layoutDemo = enableLayoutDemo(() => messages[language], () => ({
  enabled: Boolean(snapshotTheme()), appearance: mode,
  presetLight: selected.light, presetDark: selected.dark,
  label: palettes[selected[mode]]?.label || messages[language].neutral,
}), handleShortcut);
renderLanguage();
