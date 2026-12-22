(function () {
  "use strict";

  const core = globalThis.RosewashCore;
  const engine = core.createEngine({ document, window });
  const banners = globalThis.RosewashBanners.createController({ document, window, embedded: window.top !== window });
  const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
  const X_COMPACT_ATTRIBUTE = "data-rosewash-x-compact";
  const X_EXPAND_REPLIES_ATTRIBUTE = "data-rosewash-x-expand-replies";
  const X_HIDE_ADS_ATTRIBUTE = "data-rosewash-x-hide-ads";
  const X_SINGLE_WIDTH_PROPERTY = "--rosewash-x-single";
  const ZHIHU_LAYOUT_ATTRIBUTE = "data-rosewash-zhihu-layout";
  const ZHIHU_LAYOUT_EVENT = "rosewash:zhihu-layout-change";
  const ZHIHU_WIDTH_PROPERTY = "--rosewash-zhihu-article";
  const ZHIHU_PAGE_ATTRIBUTES = [
    "data-rosewash-zhihu-article",
    "data-rosewash-zhihu-home",
    "data-rosewash-zhihu-question"
  ];
  const BILIBILI_LAYOUT_ATTRIBUTE = "data-rosewash-bilibili-layout";
  const BILIBILI_EXPAND_DESC_ATTRIBUTE = "data-rosewash-bilibili-expand-desc";
  const BILIBILI_LAYOUT_EVENT = "rosewash:bilibili-layout-change";
  const BILIBILI_WIDTH_PROPERTY = "--rosewash-bilibili-column";
  const BILIBILI_PAGE_ATTRIBUTES = [
    "data-rosewash-bilibili-dynamic",
    "data-rosewash-bilibili-home",
    "data-rosewash-bilibili-read",
    "data-rosewash-bilibili-video"
  ];
  const ARXIV_LAYOUT_ATTRIBUTE = "data-rosewash-arxiv-layout";
  const YOUTUBE_LAYOUT_ATTRIBUTE = "data-rosewash-youtube-layout";
  const ARXIV_PAGE_ATTRIBUTE = "data-rosewash-arxiv-page";
  const ARXIV_LAYOUT_EVENT = "rosewash:arxiv-layout-change";
  const ARXIV_WIDTH_PROPERTY = "--rosewash-arxiv-column";
  let settingsCache = core.plainSettings(core.DEFAULT_SETTINGS);
  let settingsLoaded = false;
  let disposed = false;
  let settingsRead = 0;

  function hasExtensionContext() {
    try {
      return Boolean(globalThis.chrome && chrome.runtime && chrome.runtime.id);
    } catch {
      return false;
    }
  }

  // Firefox event pages sleep, so the page relays scheme changes to wake them.
  function notifyColorSchemeChange() {
    try {
      chrome.runtime.sendMessage({ type: "rosewash:color-scheme-changed" })
        .catch(() => undefined); // A reloading extension has no listener.
    } catch {
      // The extension context is already gone.
    }
  }

  function dispose() {
    disposed = true;
    globalThis.RosewashZhihuRead?.setEnabled(false);
    darkQuery.removeEventListener("change", applyCachedSettings);
    darkQuery.removeEventListener("change", notifyColorSchemeChange);
    document.removeEventListener("DOMContentLoaded", handlePageLoaded);
    window.removeEventListener("load", handlePageLoaded);
    window.removeEventListener("pageshow", applyCachedSettings);
    document.removeEventListener("visibilitychange", handleVisibilityChange);
    engine.disconnect();
    banners.disconnect();
    if (window.top !== window) return;
    if (document.documentElement?.hasAttribute(X_COMPACT_ATTRIBUTE)
      || document.documentElement?.hasAttribute(X_EXPAND_REPLIES_ATTRIBUTE)) {
      document.documentElement.removeAttribute(X_COMPACT_ATTRIBUTE);
      document.documentElement.removeAttribute(X_EXPAND_REPLIES_ATTRIBUTE);
      document.documentElement.style.removeProperty(X_SINGLE_WIDTH_PROPERTY);
    }
    const zhihuRoot = document.documentElement;
    if (zhihuRoot?.hasAttribute(ZHIHU_LAYOUT_ATTRIBUTE)
      || ZHIHU_PAGE_ATTRIBUTES.some((attribute) => zhihuRoot?.hasAttribute(attribute))) {
      zhihuRoot.removeAttribute(ZHIHU_LAYOUT_ATTRIBUTE);
      for (const attribute of ZHIHU_PAGE_ATTRIBUTES) {
        zhihuRoot.removeAttribute(attribute);
      }
      zhihuRoot.style.removeProperty(ZHIHU_WIDTH_PROPERTY);
      document.dispatchEvent(new CustomEvent(ZHIHU_LAYOUT_EVENT));
    }
    if (zhihuRoot?.hasAttribute(BILIBILI_LAYOUT_ATTRIBUTE)
      || zhihuRoot?.hasAttribute(BILIBILI_EXPAND_DESC_ATTRIBUTE)
      || BILIBILI_PAGE_ATTRIBUTES.some((attribute) => zhihuRoot?.hasAttribute(attribute))) {
      zhihuRoot.removeAttribute(BILIBILI_LAYOUT_ATTRIBUTE);
      zhihuRoot.removeAttribute(BILIBILI_EXPAND_DESC_ATTRIBUTE);
      for (const attribute of BILIBILI_PAGE_ATTRIBUTES) {
        zhihuRoot.removeAttribute(attribute);
      }
      zhihuRoot.style.removeProperty(BILIBILI_WIDTH_PROPERTY);
      document.dispatchEvent(new CustomEvent(BILIBILI_LAYOUT_EVENT));
    }
    if (zhihuRoot?.hasAttribute(ARXIV_LAYOUT_ATTRIBUTE)
      || zhihuRoot?.hasAttribute(ARXIV_PAGE_ATTRIBUTE)) {
      zhihuRoot.removeAttribute(ARXIV_LAYOUT_ATTRIBUTE);
      zhihuRoot.removeAttribute(ARXIV_PAGE_ATTRIBUTE);
      zhihuRoot.style.removeProperty(ARXIV_WIDTH_PROPERTY);
      document.dispatchEvent(new CustomEvent(ARXIV_LAYOUT_EVENT));
    }
    zhihuRoot?.removeAttribute(YOUTUBE_LAYOUT_ATTRIBUTE);
    zhihuRoot?.removeAttribute(X_HIDE_ADS_ATTRIBUTE);
  }

  function syncSiteLayout() {
    // Embedded documents can own their own layout markers, as in the website demo.
    if (window.top !== window || !document.documentElement) {
      return;
    }

    const settings = settingsCache;
    const host = window.location.hostname.toLowerCase();
    const allowed = settings.enabled && core.isHostEnabled(host, settings);
    const xActive = allowed && host === "x.com" && settings.xCompactLayout;
    if (xActive) {
      document.documentElement.style.setProperty(
        X_SINGLE_WIDTH_PROPERTY,
        `${settings.xSingleColumnWidth}px`
      );
    } else {
      document.documentElement.style.removeProperty(X_SINGLE_WIDTH_PROPERTY);
    }
    document.documentElement.toggleAttribute(X_COMPACT_ATTRIBUTE, xActive);
    const expandReplies = allowed && host === "x.com" && settings.xAutoExpandReplies;
    document.documentElement.toggleAttribute(X_EXPAND_REPLIES_ATTRIBUTE, expandReplies);
    // Ad hiding is a cleanup preference, independent of the theme host rule.
    const xHideAds = host === "x.com" && settings.enabled && settings.xHideAds;
    if (document.documentElement.hasAttribute(X_HIDE_ADS_ATTRIBUTE) !== xHideAds) {
      document.documentElement.toggleAttribute(X_HIDE_ADS_ATTRIBUTE, xHideAds);
    }

    globalThis.RosewashZhihuRead?.setEnabled(allowed && settings.zhihuAutoRead);
    const zhihuActive = allowed && core.isZhihuHost(host) && settings.zhihuArticleLayout;
    if (zhihuActive) {
      document.documentElement.style.setProperty(
        ZHIHU_WIDTH_PROPERTY,
        `${settings.zhihuArticleWidth}px`
      );
    } else {
      document.documentElement.style.removeProperty(ZHIHU_WIDTH_PROPERTY);
    }
    if (document.documentElement.hasAttribute(ZHIHU_LAYOUT_ATTRIBUTE) !== zhihuActive) {
      document.documentElement.toggleAttribute(ZHIHU_LAYOUT_ATTRIBUTE, zhihuActive);
      document.dispatchEvent(new CustomEvent(ZHIHU_LAYOUT_EVENT));
    }

    const bilibiliActive = allowed && core.isBilibiliHost(host) && settings.bilibiliLayout;
    const bilibiliExpandDesc = allowed && core.isBilibiliHost(host) && settings.bilibiliAutoExpandDesc;
    if (bilibiliActive) {
      document.documentElement.style.setProperty(
        BILIBILI_WIDTH_PROPERTY,
        `${settings.bilibiliColumnWidth}px`
      );
    } else {
      document.documentElement.style.removeProperty(BILIBILI_WIDTH_PROPERTY);
    }
    const bilibiliLayoutChanged = document.documentElement.hasAttribute(BILIBILI_LAYOUT_ATTRIBUTE) !== bilibiliActive;
    const bilibiliDescChanged = document.documentElement.hasAttribute(BILIBILI_EXPAND_DESC_ATTRIBUTE) !== bilibiliExpandDesc;
    if (bilibiliLayoutChanged || bilibiliDescChanged) {
      document.documentElement.toggleAttribute(BILIBILI_LAYOUT_ATTRIBUTE, bilibiliActive);
      document.documentElement.toggleAttribute(BILIBILI_EXPAND_DESC_ATTRIBUTE, bilibiliExpandDesc);
      document.dispatchEvent(new CustomEvent(BILIBILI_LAYOUT_EVENT));
    }

    // YouTube's grid and content cleanup do not require palette tinting.
    const youtubeActive = settings.enabled && core.isYouTubeHost(host) && settings.youtubeLayout;
    if (document.documentElement.hasAttribute(YOUTUBE_LAYOUT_ATTRIBUTE) !== youtubeActive) {
      document.documentElement.toggleAttribute(YOUTUBE_LAYOUT_ATTRIBUTE, youtubeActive);
    }

    const arxivActive = allowed && core.isArxivHost(host) && settings.arxivLayout;
    if (arxivActive) {
      document.documentElement.style.setProperty(ARXIV_WIDTH_PROPERTY, `${settings.arxivColumnWidth}px`);
    } else {
      document.documentElement.style.removeProperty(ARXIV_WIDTH_PROPERTY);
    }
    if (document.documentElement.hasAttribute(ARXIV_LAYOUT_ATTRIBUTE) !== arxivActive) {
      document.documentElement.toggleAttribute(ARXIV_LAYOUT_ATTRIBUTE, arxivActive);
      document.dispatchEvent(new CustomEvent(ARXIV_LAYOUT_EVENT));
    }
  }

  function applyCachedSettings() {
    if (disposed || !settingsLoaded) {
      return;
    }

    syncSiteLayout();
    engine.apply(settingsCache, { report: false });
    // Cleanup follows the global switch independently of theme and font rules.
    banners.setEnabled(settingsCache.enabled && settingsCache.hideTopBanners);
  }

  async function readStorageSettings() {
    // Read raw keys then merge defaults so we do not invent values that hide
    // a legacy `mode` field before normalizeSettings can migrate it.
    const raw = await chrome.storage.sync.get(null);
    return core.plainSettings(raw);
  }

  async function loadSettings() {
    if (disposed) return false;
    if (!hasExtensionContext()) {
      dispose();
      return false;
    }

    const read = ++settingsRead;
    try {
      const next = await readStorageSettings();
      if (disposed || read !== settingsRead) return false;
      settingsCache = next;
      settingsLoaded = true;
      applyCachedSettings();
      return true;
    } catch (error) {
      if (!disposed && read === settingsRead) {
        // A live page can recover on the next storage change or manual refresh.
        if (hasExtensionContext()) console.error("Could not apply Rosewash settings:", error);
        else dispose();
      }
      return false;
    }
  }

  function handleStorageChanged(changes, areaName) {
    if (areaName !== "sync") {
      return;
    }

    if (!Object.keys(changes).some(core.isSettingsStorageKey)) {
      return;
    }

    // Full re-read avoids partial-merge bugs when keys are removed or when
    // multiple fields update across separate set/remove calls.
    loadSettings();
  }

  function handleMessage(message, _sender, sendResponse) {
    const refresh = message?.type === "rosewash:reapply";
    if (!refresh && message?.type !== "rosewash:settings-updated") {
      return false;
    }

    // Notifications carry no snapshot: a delayed sender must not restore old settings.
    // Refresh reaches every frame; only the top frame acknowledges the user action.
    const reply = !refresh || window === window.top;
    loadSettings().then((ok) => {
      if (ok && refresh) engine.refresh();
      if (reply) sendResponse({ ok });
    });
    return reply;
  }

  function handleVisibilityChange() {
    if (!document.hidden) {
      applyCachedSettings();
    }
  }

  function handlePageLoaded() {
    applyCachedSettings();
    if (!disposed) engine.refresh();
  }

  function start() {
    if (!hasExtensionContext()) {
      dispose();
      return;
    }

    darkQuery.addEventListener("change", applyCachedSettings);
    document.addEventListener("DOMContentLoaded", handlePageLoaded);
    window.addEventListener("load", handlePageLoaded);
    window.addEventListener("pageshow", applyCachedSettings);
    document.addEventListener("visibilitychange", handleVisibilityChange);
    if (core.browserKind() === "firefox" && window.top === window) {
      darkQuery.addEventListener("change", notifyColorSchemeChange);
    }

    try {
      chrome.storage.onChanged.addListener(handleStorageChanged);
      chrome.runtime.onMessage.addListener(handleMessage);
      // Read the site policy before painting, so default-off sites stay untouched.
      loadSettings();
    } catch {
      dispose();
    }
  }

  start();
})();
