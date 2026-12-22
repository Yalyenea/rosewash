(function () {
  "use strict";

  const core = globalThis.RosewashCore;
  if (!core) {
    document.body.innerHTML = "<p>Rosewash core failed to load.</p>";
    return;
  }

  const DEFAULT_SETTINGS = core.plainSettings(core.DEFAULT_SETTINGS);

  const enabledInput = document.querySelector("#enabled");
  const defaultInput = document.querySelector("#default-enabled");
  const colorsInput = document.querySelector("#color-overrides-enabled");
  const customFontsInput = document.querySelector("#custom-fonts-enabled");
  const fontFields = [
    ["english", "fontEnglish", "RosewashEnglish"],
    ["chinese", "fontChinese", "RosewashChinese"],
    ["math", "fontMath", "RosewashMath"],
    ["monospace", "fontMonospace", "RosewashMonospace"]
  ].map(([id, key, family]) => ({
    key, family,
    input: document.querySelector(`#font-${id}`),
    preview: document.querySelector(`#font-preview-${id}`),
    status: document.querySelector(`#font-status-${id}`)
  }));
  const fontListStatus = document.querySelector("#font-list-status");
  const systemAppearance = window.matchMedia("(prefers-color-scheme: dark)");
  const xCompactInput = document.querySelector("#x-compact-layout");
  const xAutoExpandInput = document.querySelector("#x-auto-expand-replies");
  const xHideAdsInput = document.querySelector("#x-hide-ads");
  const hideBannersInput = document.querySelector("#hide-top-banners");
  const xSingleWidthInput = document.querySelector("#x-single-column-width");
  const xSingleWidthValue = document.querySelector("#x-single-column-width-value");
  const zhihuLayoutInput = document.querySelector("#zhihu-article-layout");
  const zhihuAutoReadInput = document.querySelector("#zhihu-auto-read");
  const zhihuWidthInput = document.querySelector("#zhihu-article-width");
  const zhihuWidthValue = document.querySelector("#zhihu-article-width-value");
  const bilibiliLayoutInput = document.querySelector("#bilibili-layout");
  const bilibiliAutoExpandDescInput = document.querySelector("#bilibili-auto-expand-desc");
  const youtubeLayoutInput = document.querySelector("#youtube-layout");
  const bilibiliWidthInput = document.querySelector("#bilibili-column-width");
  const bilibiliWidthValue = document.querySelector("#bilibili-column-width-value");
  const arxivLayoutInput = document.querySelector("#arxiv-layout");
  const arxivWidthInput = document.querySelector("#arxiv-column-width");
  const arxivWidthValue = document.querySelector("#arxiv-column-width-value");
  const variants = ["light", "dark"];
  const presetLists = {};
  const customLists = {};
  const addPaletteButtons = {};
  for (const variant of variants) {
    presetLists[variant] = document.querySelector(`#preset-${variant}-list`);
    customLists[variant] = document.querySelector(`#custom-${variant}-list`);
    addPaletteButtons[variant] = document.querySelector(`#new-${variant}-palette`);
  }
  const rail = document.querySelector("#theme-rail");
  const railTip = rail.querySelector(".rail-tip");
  let railStops = [];
  let hoveredStop;
  let railPointer = null;
  const hostTextarea = document.querySelector("#disabled-hosts");
  const enabledHostsTextarea = document.querySelector("#enabled-hosts");
  const fontPicker = globalThis.RosewashFonts.createPicker({
    enabledInput: customFontsInput, fields: fontFields, status: fontListStatus
  });
  const status = document.querySelector("#status");
  const shortcutBindings = [
    ["toggle-current-site", document.querySelector("#shortcut-site")],
    ["toggle-enabled", document.querySelector("#shortcut-global")]
  ];
  const dimInput = document.querySelector("#dim-images");
  const brightnessInput = document.querySelector("#image-brightness");
  const brightnessValue = document.querySelector("#image-brightness-value");
  const ignoredList = document.querySelector("#ignored-list");
  let ignoredElements = {};

  async function refreshShortcut() {
    if (!chrome.commands) return;
    try {
      const commands = await chrome.commands.getAll();
      for (const [name, binding] of shortcutBindings) {
        const shortcut = commands.find((command) => command.name === name)?.shortcut;
        binding.textContent = shortcut || "Not set";
        binding.title = shortcut ? "Current browser shortcut" : "Assign a shortcut in the browser's extension settings.";
      }
    } catch (error) {
      for (const [, binding] of shortcutBindings) {
        binding.textContent = "Unavailable";
        binding.title = `Could not read shortcut: ${error.message}`;
      }
    }
  }

  document.querySelector("#edit-shortcut").addEventListener("click", async () => {
    // Firefox blocks extensions from opening privileged about: pages.
    if (core.browserKind() === "firefox") {
      document.querySelector("#shortcut-help").textContent =
        "Open about:addons, then the gear menu → Manage Extension Shortcuts.";
      return;
    }
    try {
      const scheme = core.browserKind() === "edge" ? "edge" : "chrome";
      await chrome.tabs.create({ url: `${scheme}://extensions/shortcuts` });
    } catch (error) {
      setStatus(`Could not open shortcuts: ${error.message}`);
    }
  });
  window.addEventListener("focus", refreshShortcut);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) refreshShortcut();
  });

  const selected = { light: DEFAULT_SETTINGS.presetLight, dark: DEFAULT_SETTINGS.presetDark };
  let formBaseline = DEFAULT_SETTINGS;
  let loaded = false;
  let saveTimer = 0;
  let statusTimer = 0;
  let saveRevision = 0;
  let pendingSaves = 0;
  let settingsRead = 0;

  const panels = Array.from(document.querySelectorAll(".tab-panel"));
  const tabs = Array.from(document.querySelectorAll("[data-panel]"));
  for (const tab of tabs) {
    // The shortcut panel would have no usable controls on Firefox for Android.
    if (tab.dataset.panel === "shortcuts" && !chrome.commands) tab.hidden = true;
    tab.addEventListener("click", () => {
      for (const panel of panels) panel.hidden = panel.id !== tab.dataset.panel;
      for (const button of tabs) {
        if (button === tab) button.setAttribute("aria-current", "page");
        else button.removeAttribute("aria-current");
      }
    });
  }

  for (const disclosure of document.querySelectorAll(".site-disclosure")) {
    const options = document.getElementById(disclosure.getAttribute("aria-controls"));
    disclosure.addEventListener("click", () => {
      const expanded = options.hidden;
      options.hidden = !expanded;
      disclosure.setAttribute("aria-expanded", String(expanded));
    });
  }

  function normalizeHost(host) {
    return String(host || "").trim().toLowerCase().replace(/^\.+/, "");
  }

  function hostsFromTextarea(textarea) {
    return Array.from(new Set(
      textarea.value
        .split(/\r?\n/)
        .map(normalizeHost)
        .filter(Boolean)
    )).sort();
  }

  function selectedAppearance() {
    return document.querySelector("input[name='appearance']:checked")?.value || DEFAULT_SETTINGS.appearance;
  }

  function paintSettingsChrome() {
    const themeKey = core.resolveSettingsThemeKey({
      colorOverridesEnabled: colorsInput.checked,
      customPalettes: formBaseline.customPalettes,
      appearance: selectedAppearance(),
      presetLight: selected.light,
      presetDark: selected.dark
    }, systemAppearance.matches);
    const palette = core.paletteForTheme(themeKey, formBaseline);
    const root = document.documentElement;
    root.dataset.theme = themeKey;
    for (const token of ["base", "surface", "overlay", "text"]) {
      root.style.setProperty(`--${token}`, palette[token]);
    }
    root.style.setProperty("--accent", palette.link);
    root.style.setProperty("--love", core.isDarkThemeKey(themeKey) ? "#eb6f92" : "#b4637a");
    root.style.colorScheme = core.isDarkThemeKey(themeKey) ? "dark" : "light";
  }

  function selectedXSingleColumnWidth() {
    return core.X_SINGLE_COLUMN_WIDTHS[Number(xSingleWidthInput.value)];
  }

  function renderXSingleColumnWidth(width) {
    const index = core.X_SINGLE_COLUMN_WIDTHS.indexOf(width);
    xSingleWidthInput.value = String(index);
    xSingleWidthValue.value = `${width} px`;
  }

  function selectedZhihuArticleWidth() {
    return core.ZHIHU_ARTICLE_WIDTHS[Number(zhihuWidthInput.value)];
  }

  function renderZhihuArticleWidth(width) {
    const index = core.ZHIHU_ARTICLE_WIDTHS.indexOf(width);
    zhihuWidthInput.value = String(index);
    zhihuWidthValue.value = `${width} px`;
  }

  function selectedBilibiliColumnWidth() {
    return core.BILIBILI_COLUMN_WIDTHS[Number(bilibiliWidthInput.value)];
  }

  function renderBilibiliColumnWidth(width) {
    const index = core.BILIBILI_COLUMN_WIDTHS.indexOf(width);
    bilibiliWidthInput.value = String(index);
    bilibiliWidthValue.value = `${width} px`;
  }

  function selectedArxivColumnWidth() {
    return core.ARXIV_COLUMN_WIDTHS[Number(arxivWidthInput.value)];
  }

  function renderArxivColumnWidth(width) {
    arxivWidthInput.value = String(core.ARXIV_COLUMN_WIDTHS.indexOf(width));
    arxivWidthValue.value = `${width} px`;
  }

  function selectedImageBrightness() {
    return core.IMAGE_BRIGHTNESS_LEVELS[Number(brightnessInput.value)];
  }

  function renderImageBrightness(level) {
    brightnessInput.value = String(core.IMAGE_BRIGHTNESS_LEVELS.indexOf(level));
    brightnessValue.value = `${level}%`;
  }

  function renderImageDimming() {
    brightnessInput.disabled = !dimInput.checked;
    const form = {
      colorOverridesEnabled: colorsInput.checked,
      customPalettes: formBaseline.customPalettes,
      dimImages: dimInput.checked, appearance: selectedAppearance(), presetLight: selected.light, presetDark: selected.dark
    };
    document.querySelector("#dim-status").textContent = !dimInput.checked
      ? "Lower image brightness with dark palettes"
      : core.imageDimmingActive(form, systemAppearance.matches) ? "Active with the current palette"
        : "Takes effect with a dark palette";
  }

  // Rule removals use the same per-site merge as automatic host-list saves.
  function renderIgnoredElements() {
    const sites = Object.entries(ignoredElements);
    if (!sites.length) {
      const empty = document.createElement("p");
      empty.textContent = "No ignored elements.";
      ignoredList.replaceChildren(empty);
      return;
    }
    ignoredList.replaceChildren(...sites.map(([host, selectors]) => {
      const site = document.createElement("div");
      site.className = "ignored-site";
      const heading = document.createElement("h3");
      heading.textContent = host;
      heading.title = host;
      const rules = document.createElement("div");
      for (const selector of selectors) {
        const row = document.createElement("div");
        row.className = "ignored-rule";
        const code = document.createElement("code");
        code.textContent = selector;
        const remove = document.createElement("button");
        remove.type = "button";
        remove.textContent = "Remove";
        remove.addEventListener("click", () => {
          const rest = ignoredElements[host].filter((item) => item !== selector);
          ignoredElements = { ...ignoredElements, [host]: rest };
          if (!rest.length) delete ignoredElements[host];
          renderIgnoredElements();
          saveSettings();
        });
        row.appendChild(code);
        row.appendChild(remove);
        rules.appendChild(row);
      }
      site.appendChild(heading);
      site.appendChild(rules);
      return site;
    }));
  }

  function setStatus(text) {
    window.clearTimeout(statusTimer);
    status.textContent = text;
    statusTimer = window.setTimeout(() => {
      status.textContent = "";
    }, 1600);
  }

  function paletteCard(variant, id, label, colors, custom = false) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "preset-card";
    button.dataset.preset = id;
    if (!custom) button.setAttribute("role", "option");

    const swatches = document.createElement("span");
    swatches.className = "swatches";
    swatches.setAttribute("aria-hidden", "true");
    for (const color of [colors.base, colors.surface, colors.text, colors.link]) {
      const swatch = document.createElement("span");
      swatch.style.background = color;
      swatches.appendChild(swatch);
    }
    const name = document.createElement("span");
    name.className = "name";
    name.textContent = label;
    button.title = label;
    button.appendChild(swatches);
    button.appendChild(name);
    button.addEventListener("click", () => applyPalette(variant, id));
    return button;
  }

  function selectPalette(variant, id) {
    selected[variant] = id;
    const custom = formBaseline.customPalettes[id];
    const heading = document.querySelector(`.palette-group[data-variant='${variant}'] .selected-name`);
    heading.textContent = custom ? `Custom · ${custom.label}` : core.PRESETS[id].label;
    for (const list of [presetLists[variant], customLists[variant]]) {
      for (const button of list.querySelectorAll("[data-preset]")) {
        const active = button.dataset.preset === id;
        button.setAttribute(list === customLists[variant] ? "aria-pressed" : "aria-selected", String(active));
        button.classList.toggle("is-selected", active);
      }
    }
  }

  function applyPalette(variant, id) {
    if (!loaded) return;
    selectPalette(variant, id);
    renderTheme();
    return saveSettings();
  }

  function hideRailTip() {
    hoveredStop?.classList.remove("is-hovered");
    hoveredStop = undefined;
    railTip.hidden = true;
  }

  function showRailTip(index) {
    const stop = railStops[index];
    if (stop === hoveredStop) return;
    hideRailTip();
    hoveredStop = stop;
    stop.classList.add("is-hovered");
    railTip.textContent = stop.dataset.label;
    railTip.hidden = false;
    const halfWidth = railTip.offsetWidth / 2;
    const center = (index + 0.5) * rail.clientWidth / railStops.length;
    railTip.style.left = `${Math.max(halfWidth, Math.min(center, rail.clientWidth - halfWidth))}px`;
  }

  function cancelRailGesture() {
    if (railPointer !== null && rail.hasPointerCapture(railPointer)) {
      rail.releasePointerCapture(railPointer);
    }
    railPointer = null;
    hideRailTip();
  }

  function renderThemeRail() {
    const variant = core.resolveAppearance(selectedAppearance(), systemAppearance.matches);
    if (rail.dataset.variant !== variant) {
      cancelRailGesture();
      const palettes = [
        ...core.listPresets(variant).map((preset) => [preset.id, preset.label, preset[variant]]),
        ...core.listCustomPalettes(formBaseline.customPalettes, variant).map(([id, entry]) => [id, entry.label, entry.colors])
      ];
      railStops = palettes.map(([id, label, colors]) => {
        const stop = document.createElement("span");
        stop.className = "theme-stop";
        stop.dataset.preset = id;
        stop.dataset.label = label;
        stop.style.setProperty("--swatch-base", colors.base);
        stop.style.setProperty("--swatch-link", colors.link);
        return stop;
      });
      rail.replaceChildren(railTip, ...railStops);
      rail.dataset.variant = variant;
      rail.setAttribute("aria-label", `Choose a ${variant} palette`);
      rail.setAttribute("aria-valuemax", railStops.length);
    }
    const index = railStops.findIndex((stop) => stop.dataset.preset === selected[variant]);
    railStops.forEach((stop, i) => stop.classList.toggle("is-selected", i === index));
    rail.setAttribute("aria-valuenow", index + 1);
    rail.setAttribute("aria-valuetext", railStops[index].dataset.label);
  }

  function renderTheme() {
    paintSettingsChrome();
    renderImageDimming();
    renderThemeRail();
  }

  function railIndexAt(clientX) {
    const { left, width } = rail.getBoundingClientRect();
    const index = Math.floor((clientX - left) / width * railStops.length);
    return Math.max(0, Math.min(index, railStops.length - 1));
  }

  // Scrubbing only shows names. Release commits one selection through the same path as a card.
  rail.addEventListener("pointerdown", (event) => {
    if (!event.isPrimary || event.button !== 0) return;
    rail.focus({ preventScroll: true });
    rail.setPointerCapture(event.pointerId);
    railPointer = event.pointerId;
    showRailTip(railIndexAt(event.clientX));
  });
  rail.addEventListener("pointermove", (event) => {
    if (event.isPrimary) showRailTip(railIndexAt(event.clientX));
  });
  rail.addEventListener("pointerup", (event) => {
    if (event.pointerId !== railPointer) return;
    railPointer = null;
    applyPalette(rail.dataset.variant, railStops[railIndexAt(event.clientX)].dataset.preset);
    if (event.pointerType !== "mouse" || !rail.matches(":hover")) hideRailTip();
  });
  rail.addEventListener("lostpointercapture", (event) => {
    if (event.pointerId === railPointer) cancelRailGesture();
  });
  rail.addEventListener("pointerleave", () => {
    if (railPointer === null) hideRailTip();
  });
  rail.addEventListener("blur", cancelRailGesture);
  rail.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      cancelRailGesture();
      return;
    }
    const current = Number(rail.getAttribute("aria-valuenow")) - 1;
    const last = railStops.length - 1;
    const indices = {
      ArrowLeft: Math.max(0, current - 1), ArrowDown: Math.max(0, current - 1),
      ArrowRight: Math.min(last, current + 1), ArrowUp: Math.min(last, current + 1),
      Home: 0, End: last
    };
    if (!Object.hasOwn(indices, event.key) || event.altKey || event.ctrlKey || event.metaKey) return;
    event.preventDefault();
    const index = indices[event.key];
    if (index !== current) applyPalette(rail.dataset.variant, railStops[index].dataset.preset);
    showRailTip(index);
  });

  let editorBaseline;
  const paletteEditor = globalThis.createPaletteEditor({
    onSave: savePaletteEdit,
    onDelete: (id) => savePaletteEdit(id, null)
  });

  function openPaletteEditor(variant, editId) {
    if (!loaded) return;
    // Diff against what the editor opened, even if another tab changes storage.
    editorBaseline = formBaseline;
    paletteEditor.open({ variant, selectedId: selected[variant], editId, customPalettes: editorBaseline.customPalettes });
  }

  async function savePaletteEdit(id, entry) {
    const customPalettes = { ...editorBaseline.customPalettes };
    const next = { ...editorBaseline, customPalettes };
    if (entry) {
      if (!customPalettes[id]) next[entry.variant === "light" ? "presetLight" : "presetDark"] = id;
      customPalettes[id] = entry;
    } else {
      delete customPalettes[id];
    }
    const response = await chrome.runtime.sendMessage({
      type: "rosewash:edit-settings", baseline: editorBaseline, settings: next
    });
    if (!response?.ok) throw new Error(response?.error || "Could not update the palette.");
    await reloadFromStorage();
  }

  function renderCustomPalettes(customPalettes) {
    for (const variant of variants) {
      const rows = [];
      for (const [id, entry] of core.listCustomPalettes(customPalettes, variant)) {
        const row = document.createElement("div");
        row.className = "custom-palette-card";
        row.appendChild(paletteCard(variant, id, entry.label, entry.colors, true));
        const edit = document.createElement("button");
        edit.type = "button";
        edit.className = "palette-edit";
        edit.dataset.editId = id;
        edit.setAttribute("aria-label", `Edit ${entry.label}`);
        edit.title = `Edit ${entry.label}`;
        edit.addEventListener("click", () => openPaletteEditor(variant, id));
        row.appendChild(edit);
        rows.push(row);
      }
      for (const card of customLists[variant].querySelectorAll(".custom-palette-card")) card.remove();
      addPaletteButtons[variant].before(...rows);
    }
    delete rail.dataset.variant;
  }

  function render(settings) {
    const normalized = core.plainSettings(settings);
    for (const [key, input] of [["disabledHosts", hostTextarea], ["enabledHosts", enabledHostsTextarea]]) {
      // The background diffs each list against what the editor actually showed.
      // Keep that baseline with the focused draft so unseen external rules survive.
      if (loaded && document.activeElement === input) normalized[key] = formBaseline[key];
      else input.value = normalized[key].join("\n");
    }
    if (!loaded || JSON.stringify(formBaseline.customPalettes) !== JSON.stringify(normalized.customPalettes)) {
      renderCustomPalettes(normalized.customPalettes);
    }
    formBaseline = normalized;
    enabledInput.checked = normalized.enabled;
    defaultInput.checked = normalized.defaultEnabled;
    colorsInput.checked = normalized.colorOverridesEnabled;
    fontPicker.render(normalized);
    xCompactInput.checked = normalized.xCompactLayout;
    xAutoExpandInput.checked = normalized.xAutoExpandReplies;
    xHideAdsInput.checked = normalized.xHideAds;
    hideBannersInput.checked = normalized.hideTopBanners;
    xSingleWidthInput.disabled = !normalized.xCompactLayout;
    renderXSingleColumnWidth(normalized.xSingleColumnWidth);
    zhihuAutoReadInput.checked = normalized.zhihuAutoRead;
    zhihuLayoutInput.checked = normalized.zhihuArticleLayout;
    zhihuWidthInput.disabled = !normalized.zhihuArticleLayout;
    renderZhihuArticleWidth(normalized.zhihuArticleWidth);
    bilibiliLayoutInput.checked = normalized.bilibiliLayout;
    bilibiliAutoExpandDescInput.checked = normalized.bilibiliAutoExpandDesc;
    youtubeLayoutInput.checked = normalized.youtubeLayout;
    bilibiliWidthInput.disabled = !normalized.bilibiliLayout;
    renderBilibiliColumnWidth(normalized.bilibiliColumnWidth);
    arxivLayoutInput.checked = normalized.arxivLayout;
    arxivWidthInput.disabled = !normalized.arxivLayout;
    renderArxivColumnWidth(normalized.arxivColumnWidth);
    dimInput.checked = normalized.dimImages;
    renderImageBrightness(normalized.imageBrightness);
    ignoredElements = normalized.ignoredElements;
    renderIgnoredElements();
    document.querySelector(`input[name='appearance'][value='${normalized.appearance}']`).checked = true;
    selectPalette("light", normalized.presetLight);
    selectPalette("dark", normalized.presetDark);
    renderTheme();
  }

  // Popup edits, picker rules, and shortcuts change storage while this page is open.
  // A newer read wins even when the initial storage request finishes last.
  async function reloadFromStorage() {
    if (loaded && (saveTimer || pendingSaves)) return;
    const read = ++settingsRead;
    const raw = await chrome.storage.sync.get(null);
    if (read !== settingsRead || (loaded && (saveTimer || pendingSaves))) return;
    render(raw);
    if (!loaded) {
      loaded = true;
      await fontPicker.load();
    }
  }

  function formSettings() {
    return core.plainSettings({
      ...formBaseline,
      enabled: enabledInput.checked,
      defaultEnabled: defaultInput.checked,
      colorOverridesEnabled: colorsInput.checked,
      customFontsEnabled: customFontsInput.checked,
      ...fontPicker.values(),
      presetLight: selected.light,
      presetDark: selected.dark,
      appearance: selectedAppearance(),
      xCompactLayout: xCompactInput.checked,
      xAutoExpandReplies: xAutoExpandInput.checked,
      xHideAds: xHideAdsInput.checked,
      hideTopBanners: hideBannersInput.checked,
      xSingleColumnWidth: selectedXSingleColumnWidth(),
      zhihuAutoRead: zhihuAutoReadInput.checked,
      zhihuArticleLayout: zhihuLayoutInput.checked,
      zhihuArticleWidth: selectedZhihuArticleWidth(),
      bilibiliLayout: bilibiliLayoutInput.checked,
      bilibiliAutoExpandDesc: bilibiliAutoExpandDescInput.checked,
      youtubeLayout: youtubeLayoutInput.checked,
      bilibiliColumnWidth: selectedBilibiliColumnWidth(),
      arxivLayout: arxivLayoutInput.checked,
      arxivColumnWidth: selectedArxivColumnWidth(),
      dimImages: dimInput.checked,
      imageBrightness: selectedImageBrightness(),
      disabledHosts: hostsFromTextarea(hostTextarea),
      enabledHosts: hostsFromTextarea(enabledHostsTextarea),
      ignoredElements
    });
  }

  async function saveSettings() {
    const hadPendingInput = Boolean(saveTimer);
    window.clearTimeout(saveTimer);
    saveTimer = 0;
    if (!loaded) return;
    const next = formSettings();
    if (JSON.stringify(next) === JSON.stringify(formBaseline)) {
      // A debounced no-op can still have held back another editor's update.
      if (hadPendingInput) await reloadFromStorage();
      return;
    }
    const baseline = formBaseline;
    formBaseline = next;
    const revision = ++saveRevision;
    pendingSaves++;
    window.clearTimeout(statusTimer);
    status.textContent = "Saving…";
    try {
      // The background owns the write immediately, even if this page closes.
      // Advance the form baseline before yielding so rapid reversals are saved.
      const response = await chrome.runtime.sendMessage({
        type: "rosewash:edit-settings", baseline, settings: next
      });
      if (!response?.ok) throw new Error(response?.error || "Settings were not saved");
      if (revision === saveRevision) setStatus("Saved");
    } catch (error) {
      if (revision === saveRevision) formBaseline = baseline;
      window.clearTimeout(statusTimer);
      status.textContent = `Save failed: ${error.message}`;
    } finally {
      pendingSaves--;
      reloadFromStorage();
    }
  }

  function scheduleSave() {
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(saveSettings, 350);
  }

  // Text and sliders settle briefly; blur, tab switches, and page exit flush
  // pending input so users do not have to wait before leaving the page.
  for (const input of [hostTextarea, enabledHostsTextarea]) {
    input.addEventListener("input", scheduleSave);
    input.addEventListener("change", saveSettings);
    input.addEventListener("blur", reloadFromStorage);
  }
  for (const { input } of fontFields) input.addEventListener("input", scheduleSave);
  for (const input of [xSingleWidthInput, zhihuWidthInput, bilibiliWidthInput, arxivWidthInput, brightnessInput]) {
    input.addEventListener("change", saveSettings);
  }
  for (const input of [enabledInput, defaultInput, colorsInput, customFontsInput, xCompactInput, xAutoExpandInput, xHideAdsInput, hideBannersInput, zhihuLayoutInput, zhihuAutoReadInput, bilibiliLayoutInput, bilibiliAutoExpandDescInput, youtubeLayoutInput, arxivLayoutInput, dimInput, ...fontFields.map(field => field.input)]) {
    input.addEventListener("change", saveSettings);
  }
  function flushSave() {
    if (saveTimer) saveSettings();
  }
  window.addEventListener("pagehide", flushSave);
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) flushSave();
  });
  for (const tab of tabs) tab.addEventListener("click", flushSave);
  xCompactInput.addEventListener("change", () => { xSingleWidthInput.disabled = !xCompactInput.checked; });
  zhihuLayoutInput.addEventListener("change", () => { zhihuWidthInput.disabled = !zhihuLayoutInput.checked; });
  bilibiliLayoutInput.addEventListener("change", () => { bilibiliWidthInput.disabled = !bilibiliLayoutInput.checked; });
  arxivLayoutInput.addEventListener("change", () => { arxivWidthInput.disabled = !arxivLayoutInput.checked; });

  xSingleWidthInput.addEventListener("input", () => {
    renderXSingleColumnWidth(selectedXSingleColumnWidth());
    scheduleSave();
  });

  zhihuWidthInput.addEventListener("input", () => {
    renderZhihuArticleWidth(selectedZhihuArticleWidth());
    scheduleSave();
  });

  bilibiliWidthInput.addEventListener("input", () => {
    renderBilibiliColumnWidth(selectedBilibiliColumnWidth());
    scheduleSave();
  });

  arxivWidthInput.addEventListener("input", () => {
    renderArxivColumnWidth(selectedArxivColumnWidth());
    scheduleSave();
  });

  brightnessInput.addEventListener("input", () => {
    renderImageBrightness(selectedImageBrightness());
    scheduleSave();
  });
  dimInput.addEventListener("change", renderImageDimming);
  colorsInput.addEventListener("change", renderTheme);

  for (const input of document.querySelectorAll("input[name='appearance']")) {
    input.addEventListener("change", () => { renderTheme(); return saveSettings(); });
  }
  systemAppearance.addEventListener("change", renderTheme);
  chrome.storage.onChanged.addListener((_changes, areaName) => {
    if (areaName === "sync") reloadFromStorage();
  });

  for (const variant of variants) {
    for (const preset of core.listPresets(variant)) {
      presetLists[variant].appendChild(paletteCard(variant, preset.id, preset.label, preset[variant]));
    }
    addPaletteButtons[variant].addEventListener("click", () => openPaletteEditor(variant));
  }
  paintSettingsChrome();
  renderThemeRail();
  refreshShortcut();
  reloadFromStorage();
})();
