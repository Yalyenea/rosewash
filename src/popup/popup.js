(function () {
  "use strict";

  const core = globalThis.RosewashCore;
  const enabledInput = document.querySelector("#enabled");
  const lightSelect = document.querySelector("#preset-light");
  const darkSelect = document.querySelector("#preset-dark");
  const siteButton = document.querySelector("#site-toggle");
  const refreshButton = document.querySelector("#refresh");
  const saveStatus = document.querySelector("#save-status");
  const appearanceButtons = Array.from(document.querySelectorAll("[data-appearance]"));
  const systemAppearance = window.matchMedia("(prefers-color-scheme: dark)");
  const xLayoutInput = document.querySelector("#x-compact-layout");
  const xHideAdsInput = document.querySelector("#x-hide-ads");
  const zhihuLayoutInput = document.querySelector("#zhihu-article-layout");
  const bilibiliLayoutInput = document.querySelector("#bilibili-layout");
  const youtubeLayoutInput = document.querySelector("#youtube-layout");
  const arxivLayoutInput = document.querySelector("#arxiv-layout");
  const customFontsInput = document.querySelector("#custom-fonts-enabled");
  const pickButton = document.querySelector("#pick-element");
  const hideBannersInput = document.querySelector("#hide-top-banners");
  let settings = core.plainSettings(core.DEFAULT_SETTINGS);
  let activeTab = null;
  let activeHost = "";
  let statusTimeout;
  let settingsRead = 0;
  let pendingSaves = 0;

  function paintPopupChrome() {
    const themeKey = core.resolveSettingsThemeKey(settings, systemAppearance.matches);
    const palette = core.paletteForTheme(themeKey, settings);
    const root = document.documentElement;
    root.dataset.theme = themeKey;
    for (const token of ["base", "surface", "overlay", "text", "muted"]) {
      root.style.setProperty(`--${token}`, palette[token]);
    }
    root.style.setProperty("--accent", palette.link);
    root.style.setProperty("--love", core.isDarkThemeKey(themeKey) ? "#eb6f92" : "#b4637a");
    root.style.colorScheme = core.isDarkThemeKey(themeKey) ? "dark" : "light";
  }

  let renderedPalettes;
  function renderPaletteChoices() {
    const signature = JSON.stringify(settings.customPalettes);
    if (signature === renderedPalettes) return;
    renderedPalettes = signature;
    for (const [select, variant] of [[lightSelect, "light"], [darkSelect, "dark"]]) {
      const presets = document.createElement("optgroup");
      presets.label = "Built-in";
      for (const preset of core.listPresets(variant)) presets.appendChild(new Option(preset.label, preset.id));
      const group = document.createElement("optgroup");
      group.label = "Custom";
      for (const [id, entry] of core.listCustomPalettes(settings.customPalettes, variant)) {
        group.appendChild(new Option(entry.label, id));
      }
      select.replaceChildren(presets);
      if (group.children.length) select.appendChild(group);
    }
  }

  function render() {
    const restriction = core.pageRestrictionForUrl(activeTab?.url);
    enabledInput.checked = settings.enabled;
    enabledInput.title = settings.enabled ? "Pause Rosewash on all sites" : "Resume Rosewash on all sites";
    document.querySelector("#host").textContent = activeHost || "unsupported page";
    document.querySelector("#host").title = activeHost;
    renderPaletteChoices();
    lightSelect.value = settings.presetLight;
    darkSelect.value = settings.presetDark;
    xLayoutInput.checked = settings.xCompactLayout;
    xHideAdsInput.checked = settings.xHideAds;
    zhihuLayoutInput.checked = settings.zhihuArticleLayout;
    bilibiliLayoutInput.checked = settings.bilibiliLayout;
    youtubeLayoutInput.checked = settings.youtubeLayout;
    arxivLayoutInput.checked = settings.arxivLayout;
    hideBannersInput.checked = settings.hideTopBanners;
    document.querySelector("#x-layout-row").hidden = activeHost !== "x.com";
    document.querySelector("#x-hide-ads-row").hidden = activeHost !== "x.com";
    document.querySelector("#zhihu-layout-row").hidden = !core.isZhihuHost(activeHost);
    document.querySelector("#bilibili-layout-row").hidden = !core.isBilibiliHost(activeHost);
    document.querySelector("#youtube-layout-row").hidden = !core.isYouTubeHost(activeHost);
    document.querySelector("#arxiv-layout-row").hidden = !core.isArxivHost(activeHost);
    for (const button of appearanceButtons) {
      button.setAttribute("aria-pressed", String(button.dataset.appearance === settings.appearance));
    }
    const allowed = core.isHostEnabled(activeHost, settings);
    const fontsAllowed = core.isHostEnabled(activeHost, settings, "fonts");
    const unavailable = Boolean(restriction) || !activeHost;
    // While paused, a click would silently change a rule the user cannot see take effect.
    siteButton.disabled = unavailable || Boolean(activeTab?.incognito) || !settings.enabled;
    siteButton.textContent = unavailable ? "Unavailable" : !settings.enabled ? "Paused" : allowed ? "Allowed" : "Blocked";
    siteButton.setAttribute("aria-pressed", String(allowed));
    const privateNotice = activeTab?.incognito ? "Site rules are read-only in private windows." : "";
    siteButton.title = privateNotice || (!settings.enabled ? "Resume Rosewash to change this site" : "Toggle theme on this site");
    customFontsInput.checked = fontsAllowed;
    customFontsInput.disabled = siteButton.disabled;
    const siteStatus = document.querySelector("#site-status");
    siteStatus.hidden = !restriction && !privateNotice;
    siteStatus.textContent = restriction === "webstore"
      ? "The browser blocks extensions on the Web Store and its developer dashboard."
      : restriction ? "Rosewash cannot run on this page." : privateNotice;
    refreshButton.disabled = Boolean(restriction);
    pickButton.disabled = siteButton.disabled || (!allowed && !fontsAllowed);
    paintPopupChrome();
  }

  async function refreshSettings() {
    if (pendingSaves) return;
    const read = ++settingsRead;
    try {
      const raw = await chrome.storage.sync.get(null);
      if (read !== settingsRead || pendingSaves) return;
      settings = core.plainSettings(raw);
      render();
    } catch (error) {
      saveStatus.textContent = `Could not read settings: ${error.message}`;
    }
  }

  async function updateSettings(next, request) {
    next = core.plainSettings(next);
    const baseline = settings;
    settings = next;
    pendingSaves++;
    settingsRead++;
    render();
    window.clearTimeout(statusTimeout);
    saveStatus.textContent = "Saving…";
    try {
      // Dispatch before yielding: subsequent writes survive this popup being closed.
      const response = await chrome.runtime.sendMessage(request || {
        type: "rosewash:edit-settings", baseline, settings: next
      });
      if (!response?.ok) throw new Error(response?.error || "Settings were not saved");
      if (pendingSaves === 1) {
        saveStatus.textContent = "Saved";
        statusTimeout = window.setTimeout(() => { saveStatus.textContent = ""; }, 1600);
      }
    } catch (error) {
      saveStatus.textContent = `Save failed: ${error.message}`;
    } finally {
      pendingSaves--;
      if (!pendingSaves) await refreshSettings();
    }
  }

  for (const [input, key] of [
    [enabledInput, "enabled"], [xLayoutInput, "xCompactLayout"], [xHideAdsInput, "xHideAds"],
    [zhihuLayoutInput, "zhihuArticleLayout"], [bilibiliLayoutInput, "bilibiliLayout"],
    [youtubeLayoutInput, "youtubeLayout"],
    [arxivLayoutInput, "arxivLayout"], [hideBannersInput, "hideTopBanners"]
  ]) input.addEventListener("change", () => updateSettings({ ...settings, [key]: input.checked }));
  for (const [input, key] of [[lightSelect, "presetLight"], [darkSelect, "presetDark"]]) {
    input.addEventListener("change", () => updateSettings({ ...settings, [key]: input.value }));
  }
  for (const button of appearanceButtons) {
    button.addEventListener("click", () => updateSettings({ ...settings, appearance: button.dataset.appearance }));
  }
  function updateSitePolicy(feature, policy) {
    updateSettings(core.setHostPolicy(activeHost, policy, settings, feature), {
      type: "rosewash:set-host-policy", tabId: activeTab.id, host: activeHost, policy, feature
    });
  }
  siteButton.addEventListener("click", () => {
    if (!siteButton.disabled) updateSitePolicy("theme", core.isHostEnabled(activeHost, settings) ? "off" : "on");
  });
  customFontsInput.addEventListener("change", () => {
    if (!customFontsInput.disabled) updateSitePolicy("fonts", customFontsInput.checked ? "on" : "off");
  });
  pickButton.addEventListener("click", async () => {
    if (pickButton.disabled) return;
    try {
      // The picker takes over the page, so the popup gets out of the way.
      const response = await chrome.tabs.sendMessage(activeTab.id, { type: "rosewash:start-picker" }, { frameId: 0 });
      if (!response?.ok) throw new Error(response?.error || "Picker did not start");
      window.close();
    } catch (error) {
      saveStatus.textContent = `Could not start picker: ${error.message}. Reload the page and try again.`;
    }
  });
  document.querySelector("#options").addEventListener("click", () => chrome.runtime.openOptionsPage());
  refreshButton.addEventListener("click", async () => {
    try {
      const response = await chrome.runtime.sendMessage({ type: "rosewash:reapply", tabId: activeTab.id });
      if (!response?.ok) throw new Error(response?.error || "Settings were not reapplied");
    } catch (error) {
      saveStatus.textContent = `Reapply failed: ${error.message}`;
    }
  });
  systemAppearance.addEventListener("change", render);
  document.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const cleanup = document.querySelector(".cleanup");
    if (cleanup.open) {
      event.preventDefault();
      cleanup.open = false;
      cleanup.querySelector("summary").focus();
    }
  });
  chrome.storage.onChanged.addListener((_changes, areaName) => {
    if (areaName === "sync") refreshSettings();
  });

  async function init() {
    const read = ++settingsRead;
    const [tabs, raw] = await Promise.all([
      chrome.tabs.query({ active: true, currentWindow: true }), chrome.storage.sync.get(null)
    ]);
    activeTab = tabs[0] || null;
    activeHost = core.hostFromUrl(activeTab?.url);
    if (read === settingsRead && !pendingSaves) settings = core.plainSettings(raw);
    render();
  }
  init();
})();
