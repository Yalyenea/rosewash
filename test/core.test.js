import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";

async function loadCore() {
  const source = await readFile(new URL("../src/content/core.js", import.meta.url), "utf8");
  const context = { console, URL };
  context.globalThis = context;
  vm.runInNewContext(source, context);
  return context.RosewashCore;
}

function plain(value) {
  return JSON.parse(JSON.stringify(value));
}

test("recognizes Chromium's Web Store domain restriction, including developer dashboard URLs", async () => {
  const core = await loadCore();
  for (const url of [
    "https://chrome.google.com/u/1/webstore/devconsole/publisher/item/edit",
    "https://chrome.google.com/webstore/devconsole/",
    "https://chrome.google.com/",
    "https://CHROME.GOOGLE.COM./webstore/",
    "https://chromewebstore.google.com/detail/rosewash/item",
    "https://sub.chromewebstore.google.com/"
  ]) {
    assert.equal(core.pageRestrictionForUrl(url), "webstore", url);
  }
  for (const url of [
    "https://developer.chrome.com/",
    "https://chrome.google.com.example.org/",
    "https://notchromewebstore.google.com/",
    "http://localhost:8000/",
    "file:///page.html"
  ]) {
    assert.equal(core.pageRestrictionForUrl(url), "", url);
  }
  for (const url of ["chrome://extensions/", "chrome-extension://id/popup.html", "about:blank", "invalid", undefined]) {
    assert.equal(core.pageRestrictionForUrl(url), "unsupported", url);
  }
});

test("embedded frames follow the top-level site rule", async () => {
  const core = await loadCore();
  const frame = { href: "https://embed.example.net/widget", ancestorOrigins: ["https://news.example.com", "https://Blocked.com"] };
  assert.equal(core.policyHostForLocation(frame), "blocked.com");
  assert.equal(core.policyHostForLocation({ href: "about:blank", ancestorOrigins: ["https://blocked.com"] }), "blocked.com");
  assert.equal(core.policyHostForLocation({ href: "https://top.example.org/", ancestorOrigins: [] }), "top.example.org");
});

test("local file URLs share a site rule without storing file paths", async () => {
  const core = await loadCore();
  for (const url of ["file:///Users/reader/first.html", "file:///tmp/second.html#section", "file://server/share/page.html"]) {
    assert.equal(core.hostFromUrl(url), "file://");
    assert.equal(core.policyHostForLocation({ href: url, ancestorOrigins: [] }), "file://");
  }
  assert.equal(core.policyHostForLocation({ href: "about:blank", ancestorOrigins: ["file://"] }), "file://");
  assert.equal(core.hostFromUrl("http://localhost:8000/page.html"), "localhost");
});

test("absolute DNS names share site settings with ordinary hostnames", async () => {
  const core = await loadCore();
  assert.equal(core.hostFromUrl("https://www.example.com./"), "www.example.com");
  assert.equal(core.isHostEnabled("www.example.com.", { disabledHosts: ["example.com"] }), false);
  assert.equal(core.isHostEnabled("www.example.com", { disabledHosts: ["example.com."] }), false);
});

test("local file site toggles restore page styles and persist across files", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{ id: "paper", backgroundColor: "#ffffff" }] });
  document.location = { href: "file:///tmp/first.html", ancestorOrigins: [] };
  const engine = core.createEngine({ document, window });
  const settings = core.plainSettings({ appearance: "light" });
  const host = core.hostFromUrl(document.location.href);
  const paper = byId.get("paper");
  engine.apply(settings);
  assert.equal(paper.style.getPropertyValue("background-color"), core.PALETTES.dawn.base);
  const off = core.toggleHostEnabled(host, settings);
  engine.apply(off);
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), false);
  assert.equal(paper.style.getPropertyValue("background-color"), "");
  document.location.href = "file:///tmp/second.html";
  engine.apply(core.plainSettings(off));
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), false);
  assert.equal(core.isHostEnabled("example.com", off), true);
  engine.apply(core.toggleHostEnabled(core.hostFromUrl(document.location.href), off));
  assert.equal(document.documentElement.getAttribute("data-rosewash-theme"), "rose-pine-light");
  assert.equal(paper.style.getPropertyValue("background-color"), core.PALETTES.dawn.base);
});

test("store and account restrictions match the target browser", async () => {
  const core = await loadCore();
  assert.equal(core.pageRestrictionForUrl("https://addons.mozilla.org/en-US/firefox/", "firefox"), "restricted");
  assert.equal(core.pageRestrictionForUrl("https://support.mozilla.org/", "firefox"), "restricted");
  assert.equal(core.pageRestrictionForUrl("https://addons.mozilla.org/", "chrome"), "");
  assert.equal(core.pageRestrictionForUrl("https://chromewebstore.google.com/", "firefox"), "");
  assert.equal(core.pageRestrictionForUrl("https://microsoftedge.microsoft.com/addons/detail/test", "edge"), "webstore");
  assert.equal(core.pageRestrictionForUrl("https://microsoftedge.microsoft.com/help", "edge"), "");
  assert.equal(core.pageRestrictionForUrl("https://addons.mozilla.org.example.com/", "firefox"), "");
});

test("parses rgb, rgba, and hex colors", async () => {
  const core = await loadCore();
  assert.deepEqual(plain(core.parseColor("rgb(255, 250, 243)")), {
    red: 255,
    green: 250,
    blue: 243,
    alpha: 1
  });
  assert.deepEqual(plain(core.parseColor("rgba(35, 33, 54, 0.5)")), {
    red: 35,
    green: 33,
    blue: 54,
    alpha: 0.5
  });
  assert.deepEqual(plain(core.parseColor("#faf4ed")), {
    red: 250,
    green: 244,
    blue: 237,
    alpha: 1
  });
  assert.deepEqual(plain(core.parseColor("#fffffff2")), {
    red: 255,
    green: 255,
    blue: 255,
    alpha: 242 / 255
  });
  assert.equal(core.parseColor("#ggg"), null);
  assert.equal(core.parseColor("#gggggg"), null);
  assert.equal(core.parseColor("#ggggggff"), null);
  assert.equal(core.classifySurfaceCssVar("--main-surface-background", core.parseColor("#fffffff2")), "base");
});

test("parses computed sRGB colors from color-mix and relative colors", async () => {
  const core = await loadCore();
  const header = core.parseColor("color(srgb 0.956863 0.945098 0.917647 / 0.92)");
  assert.ok(Math.abs(header.red - 244) < 0.001);
  assert.ok(Math.abs(header.green - 241) < 0.001);
  assert.ok(Math.abs(header.blue - 234) < 0.001);
  assert.equal(header.alpha, 0.92);
  assert.deepEqual(plain(core.parseColor("color(srgb 100% 50% 0% / 92%)")), {
    red: 255, green: 127.5, blue: 0, alpha: 0.92
  });
  assert.deepEqual(plain(core.parseColor("color(srgb -0.1 1.2 5e-1)")), {
    red: 0, green: 255, blue: 127.5, alpha: 1
  });
  assert.deepEqual(plain(core.parseColor("color(srgb none 0 0 / none)")), {
    red: 0, green: 0, blue: 0, alpha: 0
  });
  for (const invalid of ["color(srgb 1 0)", "color(srgb 1 bad 0)",
    "color(srgb 1 0 0 /)", "color(srgb 1 0 0 / 1 / 1)", "color(display-p3 1 0 0)"]) {
    assert.equal(core.parseColor(invalid), null, invalid);
  }
});

test("parses modern CSS color functions", async () => {
  const core = await loadCore();
  const level = (value) => core.luminance(core.parseColor(value));
  assert.ok(level("lab(0.0177803 0 0)") < 10);
  assert.ok(level("lab(93.736 0 0)") > 230);
  assert.ok(level("oklch(0.09 0.025 45)") < 40);
  assert.equal(core.parseColor("oklab(0.144788 7.45058e-9 7.45058e-9 / 0.8)").alpha, 0.8);
  // Tailwind neutral-200, #e5e5e5.
  assert.equal(Math.round(level("oklch(0.922 0 0)")), 229);
  // Hue survives: Tailwind blue-500 stays blue.
  const blue = core.parseColor("oklch(0.623 0.214 259.815)");
  assert.ok(blue.blue > 200 && blue.red < 80);
});

test("covers any opaque surface and transparent page roots", async () => {
  const core = await loadCore();
  const transparent = core.parseColor("rgba(0, 0, 0, 0)");
  const coolPaper = core.parseColor("rgb(238, 242, 246)");
  const darkShell = core.parseColor("rgb(10, 12, 16)");
  const midGray = core.parseColor("rgb(150, 150, 150)");
  assert.equal(core.isTransparentColor(transparent), true);
  assert.equal(core.isCoverSurfaceBackground(transparent, { pageElement: true }), true);
  assert.equal(core.isCoverSurfaceBackground(transparent, { pageElement: false }), false);
  assert.equal(core.isCoverSurfaceBackground(coolPaper, { pageElement: false }), true);
  assert.equal(core.isCoverSurfaceBackground(darkShell, { pageElement: false }), true);
  assert.equal(core.isCoverSurfaceBackground(midGray, { pageElement: false }), true);

  const dawn = core.PALETTES.dawn;
  assert.equal(core.surfaceColorFor(coolPaper, dawn, { pageElement: true }), dawn.base);
  assert.equal(core.surfaceColorFor(coolPaper, dawn, { pageElement: false }), dawn.surface);
  assert.equal(core.surfaceColorFor(darkShell, dawn, { pageElement: false }), dawn.surface);
  assert.equal(core.surfaceColorFor(midGray, dawn, { pageElement: false }), dawn.overlay);
  for (const palette of [dawn, core.PALETTES.moon]) {
    for (const role of ["base", "surface", "overlay"]) {
      assert.equal(
        core.surfaceColorFor(core.parseColor(palette[role]), palette, { pageElement: false }),
        palette[role]
      );
    }
  }
});

test("treats nearby fills as one paper and ignores unpainted borders", async () => {
  const core = await loadCore();
  const cream = core.parseColor("rgb(253, 255, 247)");
  const white = core.parseColor("rgb(255, 255, 255)");
  const card = core.parseColor("rgb(240, 240, 240)");
  const brown = core.parseColor("rgb(173, 126, 98)");
  assert.equal(core.colorsSharePaper(cream, white), true);
  assert.equal(core.colorsSharePaper(cream, card), false);
  assert.equal(core.colorsSharePaper(cream, brown), false);
  assert.equal(core.isPaintedBorder("0px", "none"), false);
  assert.equal(core.isPaintedBorder("1.5px", "none"), false);
  assert.equal(core.isPaintedBorder("1px", "solid"), true);
  assert.equal(core.isPaintedBorder("medium", "solid"), false);

  const { document, window, byId } = createMockDom({
    htmlBackgroundColor: "rgb(253, 255, 247)",
    bodyBackgroundColor: "rgb(253, 255, 247)",
    bodyColor: "rgb(38, 67, 10)",
    tree: [
      {
        id: "same-paper",
        backgroundColor: "rgb(255, 255, 255)",
        color: "rgb(38, 67, 10)",
        borderTopColor: "rgb(38, 67, 10)",
        borderTopWidth: "0px",
        borderTopStyle: "none"
      },
      {
        id: "nested",
        backgroundColor: "rgb(253, 255, 247)",
        color: "rgb(38, 67, 10)",
        children: [
          {
            id: "nested-white",
            backgroundColor: "rgb(250, 252, 246)",
            color: "rgb(38, 67, 10)"
          }
        ]
      },
      {
        id: "card",
        backgroundColor: "rgb(240, 240, 240)",
        color: "rgb(38, 67, 10)"
      },
      {
        id: "chip",
        backgroundColor: "rgb(173, 126, 98)",
        color: "rgb(253, 255, 247)"
      },
      {
        id: "seam",
        backgroundColor: "rgb(253, 255, 247)",
        borderTopColor: "rgb(253, 255, 247)",
        borderTopWidth: "1px",
        borderTopStyle: "solid"
      },
      {
        id: "rule",
        backgroundColor: "rgba(0, 0, 0, 0)",
        borderLeftColor: "rgb(102, 102, 102)",
        borderLeftWidth: "3px",
        borderLeftStyle: "solid"
      }
    ]
  });
  const engine = core.createEngine({ document, window });
  engine.apply({ enabled: true, preset: "rose-pine", appearance: "light", disabledHosts: [] });
  const dawn = core.PALETTES.dawn;

  assert.equal(byId.get("same-paper").style.getPropertyValue("background-color"), dawn.base);
  assert.equal(byId.get("same-paper").style.getPropertyValue("border-top-color"), "");
  assert.equal(byId.get("nested").style.getPropertyValue("background-color"), dawn.base);
  assert.equal(byId.get("nested-white").style.getPropertyValue("background-color"), dawn.base);
  assert.equal(byId.get("card").style.getPropertyValue("background-color"), dawn.surface);
  // An ordinary colored chip uses the theme's fill transform.
  assert.equal(byId.get("chip").style.getPropertyValue("background-color"), core.chromaticSurfaceFor(brown, dawn, false));
  assert.equal(byId.get("seam").style.getPropertyValue("border-top-color"), dawn.base);
  assert.equal(byId.get("rule").style.getPropertyValue("border-left-color"), dawn.muted);
});

test("background-colored spacing borders follow the nearest paper across themes and restore", async () => {
  const core = await loadCore();
  for (const appearance of ["light", "dark"]) {
    const palette = core.PALETTES[`rose-pine-${appearance}`];
    const { document, window, byId } = createMockDom({ tree: [{
      id: "paper", backgroundColor: "#ffffff", children: [
        { id: "composer", backgroundColor: "transparent", borderBottomColor: "#ffffff", borderBottomWidth: "12px", borderBottomStyle: "solid" },
        { id: "token-composer", backgroundColor: "transparent", borderBottomColor: palette.base, borderBottomWidth: "12px", borderBottomStyle: "solid" },
        { id: "visible-rule", backgroundColor: "transparent", borderBottomColor: "#666666", borderBottomWidth: "12px", borderBottomStyle: "solid" },
        { id: "card", backgroundColor: "#eeeeee", children: [
          { id: "card-spacing", backgroundColor: "transparent", borderBottomColor: "#eeeeee", borderBottomWidth: "12px", borderBottomStyle: "solid" }
        ] }
      ]
    }] });
    const engine = core.createEngine({ document, window });
    engine.apply({ appearance });
    assert.equal(byId.get("composer").style.getPropertyValue("border-bottom-color"), palette.base);
    assert.equal(byId.get("token-composer").style.getPropertyValue("border-bottom-color"), palette.base);
    assert.equal(byId.get("visible-rule").style.getPropertyValue("border-bottom-color"), palette.muted);
    assert.equal(byId.get("card-spacing").style.getPropertyValue("border-bottom-color"), palette.surface);
    engine.refresh();
    window.flushFrames();
    assert.equal(byId.get("composer").style.getPropertyValue("border-bottom-color"), palette.base);
    engine.clear();
    assert.equal(byId.get("composer").style.getPropertyValue("border-bottom-color"), "");
  }
});

test("painted borders matching an opaque fill stay invisible across palettes", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{
    id: "card", backgroundColor: "#ffffff", borderTopColor: "#ffffff", borderTopWidth: "2px", borderTopStyle: "solid"
  }] });
  const style = byId.get("card").style;
  style.setProperty("border-top-color", "#ffffff", "important");
  const engine = core.createEngine({ document, window });
  for (const appearance of ["dark", "light"]) {
    engine.apply({ appearance });
    assert.equal(style.getPropertyValue("border-top-color"), style.getPropertyValue("background-color"));
  }
  engine.clear();
  assert.equal(style.getPropertyValue("border-top-color"), "#ffffff");
  assert.equal(style.getPropertyPriority("border-top-color"), "important");
});

test("detects generated CSS gradients without treating image urls as safe backgrounds", async () => {
  const core = await loadCore();
  assert.equal(core.isGeneratedBackgroundImage("linear-gradient(rgb(8, 11, 10), transparent)"), true);
  assert.equal(core.isGeneratedBackgroundImage("radial-gradient(circle, #111, #0000)"), true);
  assert.equal(core.isGeneratedBackgroundImage("url(hero.png)"), false);
  assert.equal(core.isGeneratedBackgroundImage("none"), false);
});

test("classifies design-system surface and text tokens for root CSS var overrides", async () => {
  const core = await loadCore();
  const white = core.parseColor("#fcfcfc");
  const pure = core.parseColor("#ffffff");
  const dark = core.parseColor("#0a0c10");
  const ink = core.parseColor("rgb(22, 30, 27)");
  assert.equal(core.classifySurfaceCssVar("--main-surface-primary", white), "base");
  assert.equal(core.classifySurfaceCssVar("--bg-primary", pure), "base");
  assert.equal(core.classifySurfaceCssVar("--composer-surface-primary", pure), "surface");
  assert.equal(core.classifySurfaceCssVar("--main-surface-secondary", white), "surface");
  assert.equal(core.classifySurfaceCssVar("--sidebar-surface-primary", white), "base");
  assert.equal(core.classifySurfaceCssVar("--component-sidebar-bg", white), "base");
  assert.equal(core.classifySurfaceCssVar("--ground", dark), "base");
  assert.equal(core.classifySurfaceCssVar("--paper", core.parseColor("oklch(1 0 0)")), "base");
  assert.equal(core.classifySurfaceCssVar("--web_bg_color", dark), "base");
  // Substack light publication tokens (elevated contrasts, cover paper).
  assert.equal(core.classifySurfaceCssVar("--background_contrast_1", white), "surface");
  assert.equal(core.classifySurfaceCssVar("--cover_bg_color", pure), "base");
  assert.equal(core.classifySurfaceCssVar("--color-bg-primary", pure), "base");
  // Utility-contrast labels stay excluded; background_contrast is surfaces.
  assert.equal(core.classifySurfaceCssVar("--color-semantic-utility-contrast", pure), null);
  // Do not recolor inverted button/icon whites or brand accents.
  assert.equal(core.classifySurfaceCssVar("--text-inverted", pure), null);
  assert.equal(core.classifySurfaceCssVar("--icon-inverted", pure), null);
  assert.equal(core.classifySurfaceCssVar("--interactive-label-primary-default", pure), null);
  assert.equal(core.classifySurfaceCssVar("--white", pure), null);
  assert.equal(core.classifyTextCssVar("--ink", ink), "text");
  assert.equal(core.classifyTextCssVar("--title-ink", ink), "text");
  assert.equal(core.classifyTextCssVar("--color-fg-primary", ink), "text");
  assert.equal(core.classifyTextCssVar("--cover_print_primary", ink), "text");
  assert.equal(core.classifyTextCssVar("--text-inverted", pure), null);

  const palette = core.PALETTES.dawn;
  const dawnOverrides = Object.fromEntries(core.resolveSurfaceCssVarOverrides([
    ["--main-surface-primary", "#fcfcfc"],
    ["--composer-surface-primary", "#fff"],
    ["--text-inverted", "#fff"],
    ["--bg-primary", "#ffffff"],
    ["--ground", "rgb(238, 242, 246)"],
    ["--ink", "rgb(22, 30, 27)"]
  ], palette));
  assert.equal(dawnOverrides["--main-surface-primary"], palette.base);
  assert.equal(dawnOverrides["--composer-surface-primary"], palette.surface);
  assert.equal(dawnOverrides["--bg-primary"], palette.base);
  assert.equal(dawnOverrides["--ground"], palette.base);
  assert.equal(dawnOverrides["--ink"], palette.text);
  assert.equal(dawnOverrides["--text-inverted"], undefined);
  assert.equal(dawnOverrides["--component-sidebar-bg"], palette.base);

  // ChatGPT dark tokens (opaque dark surfaces, not near-white) must still map.
  const moon = core.PALETTES.moon;
  assert.equal(core.classifySurfaceCssVar("--main-surface-primary", dark), "base");
  assert.equal(core.classifySurfaceCssVar("--composer-surface-primary", dark), "surface");
  const darkOverrides = Object.fromEntries(core.resolveSurfaceCssVarOverrides([
    ["--main-surface-primary", "#212121"],
    ["--composer-surface-primary", "#303030"],
    ["--bg-primary", "rgb(33, 33, 33)"],
    ["--sidebar-surface-primary", "#171717"],
    ["--foreground", "#ededed"],
    ["--muted-foreground", "#a1a1a1"],
    ["--text-inverted", "#fff"]
  ], moon));
  assert.equal(darkOverrides["--main-surface-primary"], moon.base);
  assert.equal(darkOverrides["--composer-surface-primary"], moon.surface);
  assert.equal(darkOverrides["--bg-primary"], moon.base);
  assert.equal(darkOverrides["--sidebar-surface-primary"], moon.base);
  assert.equal(darkOverrides["--foreground"], undefined);
  assert.equal(darkOverrides["--muted-foreground"], undefined);
  // Seeing any surface token forces the full ChatGPT-known set.
  assert.equal(darkOverrides["--component-sidebar-bg"], moon.base);
  assert.equal(darkOverrides["--main-surface-secondary"], moon.surface);

  // Unparseable display-p3 values still force known surface token names.
  const p3Overrides = Object.fromEntries(core.resolveSurfaceCssVarOverrides([
    ["--main-surface-primary", "color(display-p3 0.13 0.13 0.13)"],
    ["--composer-surface-primary", "color(display-p3 0.19 0.19 0.19)"]
  ], moon));
  assert.equal(p3Overrides["--main-surface-primary"], moon.base);
  assert.equal(p3Overrides["--composer-surface-primary"], moon.surface);
});

test("resolves auto appearance from system preference", async () => {
  const core = await loadCore();
  assert.equal(core.resolveThemeKey("rose-pine", "auto", false), "rose-pine-light");
  assert.equal(core.resolveThemeKey("rose-pine", "auto", true), "rose-pine-dark");
  assert.equal(core.resolveThemeKey("rose-pine", "light", true), "rose-pine-light");
  assert.equal(core.resolveThemeKey("rose-pine", "dark", false), "rose-pine-dark");
});

test("uses the same dark palette for auto dark and manual dark", async () => {
  const core = await loadCore();
  const autoDarkTheme = core.resolveThemeKey("rose-pine", "auto", true);
  const manualDarkTheme = core.resolveThemeKey("rose-pine", "dark", false);
  assert.equal(autoDarkTheme, "rose-pine-dark");
  assert.equal(autoDarkTheme, manualDarkTheme);
});

test("uses the same light palette for auto light and manual light", async () => {
  const core = await loadCore();
  const autoLightTheme = core.resolveThemeKey("rose-pine", "auto", false);
  const manualLightTheme = core.resolveThemeKey("rose-pine", "light", true);
  assert.equal(autoLightTheme, "rose-pine-light");
  assert.equal(autoLightTheme, manualLightTheme);
});

test("falls back when a preset lacks the requested appearance", async () => {
  const core = await loadCore();
  assert.equal(core.resolveThemeKey("dracula", "light", false), "dracula-dark");
  assert.equal(core.resolveThemeKey("proof", "dark", true), "proof-light");
  assert.ok(core.PRESETS.catppuccin.light);
  assert.ok(core.PRESETS["tokyo-night"].dark);
  assert.equal(core.PRESET_IDS.length, 30);
});

test("resolves independent light and dark presets", async () => {
  const core = await loadCore();
  const split = {
    presetLight: "catppuccin",
    presetDark: "tokyo-night",
    appearance: "auto"
  };
  assert.equal(core.resolveSettingsThemeKey(split, false), "catppuccin-light");
  assert.equal(core.resolveSettingsThemeKey(split, true), "tokyo-night-dark");
  assert.equal(core.resolveSettingsThemeKey({
    ...split,
    appearance: "light"
  }, true), "catppuccin-light");
  assert.equal(core.resolveSettingsThemeKey({
    ...split,
    appearance: "dark"
  }, false), "tokyo-night-dark");
});

const daylightId = "custom-00000000-0000-4000-8000-000000000001";
const nightId = "custom-00000000-0000-4000-8000-000000000002";

function customPalette(core, variant) {
  const preset = core.PRESETS["rose-pine"];
  return { label: "My palette", variant, colors: { ...preset[variant] }, accents: [...preset.accents] };
}

test("custom palettes round-trip in separate sync items and resolve only for their variant", async () => {
  const core = await loadCore();
  const day = customPalette(core, "light");
  const night = customPalette(core, "dark");
  const settings = core.plainSettings({
    presetLight: daylightId, presetDark: nightId,
    customPalettes: { [daylightId]: day, [nightId]: night }
  });
  const stored = core.storageChanges({}, settings).set;
  assert.equal("customPalettes" in stored, false);
  assert.ok(core.isSettingsStorageKey(`palette:${nightId}`));
  assert.deepEqual(plain(core.plainSettings(stored)), plain(settings));
  assert.deepEqual(plain(core.storageChanges(stored, settings)), { set: {}, remove: [] });
  assert.equal(core.resolveSettingsThemeKey(stored, true), nightId + "-dark");
  assert.equal(core.resolveSettingsThemeKey(stored, false), daylightId + "-light");
  assert.equal(core.normalizeSettings({ ...stored, presetDark: daylightId }).presetDark, "rose-pine");
  const broken = { ...stored, [`palette:${daylightId}`]: { ...day, colors: { ...day.colors, link: "invalid" } } };
  assert.equal(core.normalizeSettings(broken).presetLight, "rose-pine");
  assert.deepEqual(plain(core.listCustomPalettes(settings.customPalettes, "dark")).map(([id]) => id), [nightId]);
  const deleted = core.storageChanges(stored, { ...settings, customPalettes: { [daylightId]: day } });
  assert.deepEqual(plain(deleted), { set: { presetDark: "rose-pine" }, remove: [`palette:${nightId}`] });
});

test("custom palette saves merge by id and reject stale changes to the same palette", async () => {
  const core = await loadCore();
  const day = customPalette(core, "light");
  const night = customPalette(core, "dark");
  const baseline = core.plainSettings({ presetLight: daylightId, customPalettes: { [daylightId]: day } });
  const latest = { ...baseline, presetLight: "catppuccin", customPalettes: { ...baseline.customPalettes, [nightId]: night } };
  const renamed = { ...baseline, customPalettes: { [daylightId]: { ...day, label: "Paper" } } };
  const merged = core.mergeSettingsEdits(latest, baseline, renamed);
  assert.equal(merged.customPalettes[daylightId].label, "Paper");
  assert.equal(merged.customPalettes[nightId].variant, "dark");
  const deletion = { ...baseline, customPalettes: {} };
  const deleted = core.mergeSettingsEdits(latest, baseline, deletion);
  assert.equal(deleted.presetLight, "catppuccin");
  assert.deepEqual(Object.keys(deleted.customPalettes), [nightId]);
  assert.throws(() => core.mergeSettingsEdits(deleted, baseline, renamed), /another window/);
  assert.throws(() => core.mergeSettingsEdits(merged, baseline, deletion), /another window/);
});

test("editing a selected custom palette repaints colors and semantic accents under the same id", async () => {
  const core = await loadCore();
  const dark = customPalette(core, "dark");
  const settings = { appearance: "dark", presetDark: nightId, dimImages: true, customPalettes: { [nightId]: dark } };
  const { document, window, byId } = createMockDom({ tree: [{ id: "error", color: "#e53935" }, { id: "link", tag: "a" }] });
  const engine = core.createEngine({ document, window });
  assert.equal(engine.apply(settings).theme, nightId + "-dark");
  assert.ok(core.imageDimmingActive(settings, false));
  assert.ok(document.documentElement.hasAttribute("data-rosewash-dim"));
  const previousError = byId.get("error").style.getPropertyValue("color");
  dark.accents[0] = "#22ff33";
  engine.apply(settings);
  const palette = core.paletteForTheme(nightId + "-dark", core.plainSettings(settings));
  const expectedError = core.chromaticTextFor(core.parseColor("#e53935"), palette);
  assert.notEqual(expectedError, previousError);
  assert.equal(byId.get("error").style.getPropertyValue("color"), expectedError);
  dark.colors.link = "#ffeb95";
  engine.apply(settings);
  assert.equal(byId.get("link").style.getPropertyValue("color"), dark.colors.link);
  assert.equal(engine.apply({ ...settings, customPalettes: {} }).theme, "rose-pine-dark");
  assert.equal(byId.get("link").style.getPropertyValue("color"), core.PALETTES.moon.link);
});

test("engine applies the matching variant preset", async () => {
  const core = await loadCore();
  const { document, window } = createMockDom({
    htmlBackgroundColor: "rgb(255, 255, 255)",
    bodyBackgroundColor: "rgb(255, 255, 255)",
    bodyColor: "rgb(17, 17, 17)"
  });
  const engine = core.createEngine({ document, window });
  const settings = {
    enabled: true,
    presetLight: "catppuccin",
    presetDark: "tokyo-night",
    appearance: "light",
    disabledHosts: []
  };

  let result = engine.apply(settings);
  assert.equal(result.theme, "catppuccin-light");
  assert.equal(result.presetLight, "catppuccin");
  assert.equal(result.presetDark, "tokyo-night");
  assert.equal(
    document.documentElement.style.getPropertyValue("--rosewash-base"),
    core.PALETTES["catppuccin-light"].base
  );

  result = engine.apply({ ...settings, appearance: "dark" });
  assert.equal(result.theme, "tokyo-night-dark");
  assert.equal(
    document.documentElement.style.getPropertyValue("--rosewash-base"),
    core.PALETTES["tokyo-night-dark"].base
  );
});

test("Auto applies plain Light and Dark to pages with the opposite colors", async () => {
  const core = await loadCore();
  const settings = { presetLight: "light", presetDark: "dark", appearance: "auto" };
  for (const [prefersDark, appearance, originalPaper, originalText] of [
    [false, "light", "#171717", "#eeeeee"],
    [true, "dark", "#ffffff", "#171717"]
  ]) {
    const theme = `${appearance}-${appearance}`;
    const palette = core.PALETTES[theme];
    assert.equal(core.resolveSettingsThemeKey(settings, prefersDark), theme);
    const { document, window, byId } = createMockDom({
      prefersDark,
      htmlBackgroundColor: originalPaper,
      bodyBackgroundColor: originalPaper,
      bodyColor: originalText,
      tree: [{ id: "paragraph", tag: "p", color: originalText }]
    });
    const root = document.documentElement;
    const engine = core.createEngine({ document, window });
    for (const mode of ["auto", appearance]) {
      const result = engine.apply({ ...settings, appearance: mode });
      assert.equal(result.enabled, true);
      assert.equal(result.theme, theme);
      assert.ok(result.tinted > 0);
      assert.equal(root.getAttribute("data-rosewash-theme"), theme);
      assert.equal(root.style.getPropertyValue("--rosewash-base"), palette.base);
      assert.equal(root.style.getPropertyValue("color-scheme"), appearance);
      const paper = core.parseColor(document.body.style.getPropertyValue("background-color"));
      const text = core.parseColor(byId.get("paragraph").style.getPropertyValue("color"));
      assert.deepEqual(plain(paper), plain(core.parseColor(palette.base)));
      assert.ok(core.contrastRatio(text, paper) >= 4.5);
    }
  }
});

test("disabling and re-enabling plain Light or Dark restores and reapplies colors independently", async () => {
  const core = await loadCore();
  for (const appearance of ["light", "dark"]) {
    const { document, window, byId } = createMockDom({
      rootCssVars: { "--bg-primary": "#ffffff" },
      tree: [{ id: "link", tag: "a" }]
    });
    const root = document.documentElement;
    const link = byId.get("link");
    root.style.setProperty("--bg-primary", "#fefefe");
    root.style.setProperty("color-scheme", "light dark", "important");
    root.style.setProperty("scrollbar-color", "auto");
    link.style.setProperty("color", "#123456", "important");
    link.style.setProperty("background-color", "#abcdef");
    let observations = 0;
    let disconnects = 0;
    window.MutationObserver = class {
      observe() { observations += 1; }
      disconnect() { disconnects += 1; }
    };
    let styleReads = 0;
    const readStyle = window.getComputedStyle;
    window.getComputedStyle = (element) => {
      styleReads += 1;
      return readStyle(element);
    };
    const engine = core.createEngine({ document, window });
    const settings = { appearance, presetLight: "light", presetDark: "dark" };
    const theme = `${appearance}-${appearance}`;
    assert.ok(engine.apply(settings).tinted > 0);
    assert.equal(root.getAttribute("data-rosewash-theme"), theme);
    assert.ok(styleReads > 0);
    assert.equal(observations, 1);
    const readsBeforeDisabling = styleReads;
    const disabled = { ...settings, colorOverridesEnabled: false };
    const result = engine.apply(disabled);
    assert.equal(result.tinted, 0);
    assert.equal(root.hasAttribute("data-rosewash-theme"), false);
    for (const token of ["base", "surface", "overlay", "muted", "text", "link"]) {
      assert.equal(root.style.getPropertyValue(`--rosewash-${token}`), "");
    }
    assert.equal(root.style.getPropertyValue("--bg-primary"), "#fefefe");
    assert.equal(root.style.getPropertyValue("--main-surface-primary"), "");
    assert.equal(root.style.getPropertyValue("color-scheme"), "light dark");
    assert.equal(root.style.getPropertyPriority("color-scheme"), "important");
    assert.equal(root.style.getPropertyValue("scrollbar-color"), "auto");
    assert.equal(root.style.getPropertyPriority("scrollbar-color"), "");
    assert.equal(link.style.getPropertyValue("color"), "#123456");
    assert.equal(link.style.getPropertyPriority("color"), "important");
    assert.equal(link.style.getPropertyValue("background-color"), "#abcdef");
    assert.equal(link.style.getPropertyPriority("background-color"), "");
    assert.equal(disconnects, 1);
    assert.equal(engine.apply(disabled).tinted, 0);
    assert.equal(styleReads, readsBeforeDisabling);
    assert.equal(observations, 1);
    assert.ok(engine.apply(settings).tinted > 0);
    assert.equal(root.getAttribute("data-rosewash-theme"), theme);
    assert.equal(root.style.getPropertyValue("color-scheme"), appearance);
    assert.equal(observations, 2);
  }
});

test("site policies restore theme and fonts independently, including embedded frames", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{ id: "text", tag: "p", fontFamily: "Georgia" }] });
  const text = byId.get("text");
  document.location = { href: "https://embed.example.net/", ancestorOrigins: ["https://example.com"] };
  const engine = core.createEngine({ document, window });
  const settings = core.plainSettings({ appearance: "light", customFontsEnabled: true, fontEnglish: "Arial" });
  engine.apply(settings);
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), true);
  assert.match(text.style.getPropertyValue("font-family"), /RosewashEnglish/);
  engine.apply(core.setHostPolicy("example.com", "off", settings, "theme"));
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), false);
  assert.equal(text.style.getPropertyValue("color"), "");
  assert.match(text.style.getPropertyValue("font-family"), /RosewashEnglish/);
  engine.apply(core.setHostPolicy("example.com", "off", settings, "fonts"));
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), true);
  assert.equal(text.style.getPropertyValue("font-family"), "");
  engine.apply({ ...settings, disabledHosts: ["example.com"], fontDisabledHosts: ["example.com"] });
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), false);
  assert.equal(document.fonts.size, 0);
});

test("font rules migrate and merge concurrent edits within their own feature", async () => {
  const core = await loadCore();
  const baseline = core.plainSettings({ disabledHosts: ["example.com"] });
  assert.deepEqual(plain(baseline.fontDisabledHosts), ["example.com"]);
  const unlinked = core.plainSettings({ ...baseline, fontDisabledHosts: [] });
  assert.equal(core.isHostEnabled("news.example.com", unlinked), false);
  assert.equal(core.isHostEnabled("news.example.com", unlinked, "fonts"), true);
  const latest = core.setHostPolicy("other.com", "off", unlinked, "fonts");
  const edited = core.setHostPolicy("example.com", "off", unlinked, "fonts");
  const merged = core.mergeSettingsEdits(latest, unlinked, edited);
  assert.deepEqual(plain(merged.fontDisabledHosts), ["example.com", "other.com"]);
  assert.deepEqual(plain(merged.disabledHosts), ["example.com"]);
  const child = core.setHostPolicy("news.example.com", "on", merged, "fonts");
  assert.equal(core.isHostEnabled("news.example.com", child, "fonts"), true);
  assert.equal(core.isHostEnabled("news.example.com", child), false);
});

test("disabling plain palette colors keeps custom fonts active", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{ id: "text", tag: "p", fontFamily: "Georgia" }] });
  const text = byId.get("text");
  let onMutation;
  let onFrame;
  window.MutationObserver = class {
    constructor(callback) { onMutation = callback; }
    observe() {}
    disconnect() {}
  };
  window.requestAnimationFrame = (callback) => { onFrame = callback; return 1; };
  const engine = core.createEngine({ document, window });
  const settings = { presetLight: "light", presetDark: "dark", customFontsEnabled: true, fontEnglish: "Arial" };
  engine.apply({ ...settings, appearance: "light" });
  for (const appearance of ["light", "dark"]) {
    engine.apply({ ...settings, appearance, colorOverridesEnabled: false });
    assert.equal(document.fonts.size, 4);
    assert.equal(text.style.getPropertyValue("font-family"), '"RosewashEnglish", Georgia');
    assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), false);
    assert.equal(text.style.getPropertyValue("color"), "");
    assert.equal(text.style.getPropertyValue("background-color"), "");
  }
  text.style.removeProperty("font-family");
  onMutation([{ type: "childList", target: document.body, addedNodes: [text] }]);
  onFrame();
  assert.equal(text.style.getPropertyValue("font-family"), '"RosewashEnglish", Georgia');
  assert.equal(text.style.getPropertyValue("color"), "");
  engine.apply({ ...settings, colorOverridesEnabled: false, customFontsEnabled: false });
  assert.equal(document.fonts.size, 0);
  assert.equal(text.style.getPropertyValue("font-family"), "");
  assert.equal(engine.stats().tinted, 0);
});

test("color override switch restores page colors while fonts stay active", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{ id: "text", tag: "p", fontFamily: "Georgia" }] });
  const engine = core.createEngine({ document, window });
  const settings = { appearance: "light", customFontsEnabled: true, fontEnglish: "Arial", dimImages: true };
  const text = byId.get("text");
  engine.apply(settings);
  assert.ok(text.style.getPropertyValue("color"));
  engine.apply({ ...settings, colorOverridesEnabled: false });
  assert.equal(text.style.getPropertyValue("color"), "");
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), false);
  assert.equal(text.style.getPropertyValue("font-family"), '"RosewashEnglish", Georgia');
  assert.equal(core.imageDimmingActive({ ...settings, appearance: "dark", colorOverridesEnabled: false }, true), false);
  engine.apply(settings);
  assert.ok(text.style.getPropertyValue("color"));
  engine.apply({ ...settings, customFontsEnabled: false });
  assert.equal(text.style.getPropertyValue("font-family"), "");
  assert.ok(text.style.getPropertyValue("color"));
});

test("lists presets that expose the requested variant", async () => {
  const core = await loadCore();
  const lightIds = core.listPresets("light").map((preset) => preset.id);
  const darkIds = core.listPresets("dark").map((preset) => preset.id);
  assert.equal(lightIds[0], "light");
  assert.equal(darkIds[0], "dark");
  assert.equal(lightIds[1], "rose-pine");
  assert.equal(darkIds[1], "rose-pine");
  assert.ok(lightIds.includes("light"));
  assert.ok(!lightIds.includes("dark"));
  assert.ok(darkIds.includes("dark"));
  assert.ok(!darkIds.includes("light"));
  assert.ok(lightIds.includes("proof"));
  assert.ok(!lightIds.includes("dracula"));
  assert.ok(darkIds.includes("dracula"));
  assert.ok(!darkIds.includes("proof"));
});

test("plainSettings freezes a storage-safe settings blob", async () => {
  const core = await loadCore();
  assert.deepEqual(plain(core.plainSettings({
    enabled: true,
    presetLight: "catppuccin",
    presetDark: "tokyo-night",
    appearance: "dark",
    xCompactLayout: true,
    xAutoExpandReplies: true,
    xHideAds: true,
    hideTopBanners: true,
    xSingleColumnWidth: 680,
    zhihuArticleLayout: true,
    zhihuAutoRead: true,
    zhihuArticleWidth: 1080,
    bilibiliLayout: true,
    bilibiliAutoExpandDesc: true,
    bilibiliColumnWidth: 840,
    youtubeLayout: true,
    arxivLayout: true,
    arxivColumnWidth: 720,
    disabledHosts: ["Example.COM"]
  })), {
    enabled: true,
    defaultEnabled: true,
    enabledHosts: [],
    fontEnabledHosts: [],
    fontDisabledHosts: ["example.com"],
    colorOverridesEnabled: true,
    dimImages: false,
    imageBrightness: 80,
    ignoredElements: {},
    customPalettes: {},
    presetLight: "catppuccin",
    customFontsEnabled: false,
    fontEnglish: "",
    fontChinese: "",
    fontMath: "",
    fontMonospace: "",
    presetDark: "tokyo-night",
    appearance: "dark",
    xCompactLayout: true,
    xAutoExpandReplies: true,
    xHideAds: true,
    hideTopBanners: true,
    xSingleColumnWidth: 680,
    zhihuArticleLayout: true,
    zhihuAutoRead: true,
    zhihuArticleWidth: 1080,
    bilibiliLayout: true,
    bilibiliAutoExpandDesc: true,
    bilibiliColumnWidth: 840,
    youtubeLayout: true,
    arxivLayout: true,
    arxivColumnWidth: 720,
    disabledHosts: ["example.com"]
  });
  assert.equal(core.plainSettings({ xCompactLayout: "true" }).xCompactLayout, false);
  assert.equal(core.plainSettings({ xHideAds: "true" }).xHideAds, false);
  assert.equal(core.plainSettings({ xSingleColumnWidth: 700 }).xSingleColumnWidth, 600);
  assert.equal(core.plainSettings({ zhihuArticleLayout: "true" }).zhihuArticleLayout, false);
  assert.equal(core.plainSettings({ zhihuArticleWidth: 900 }).zhihuArticleWidth, 960);
  assert.equal(core.plainSettings({ bilibiliLayout: "true" }).bilibiliLayout, false);
  assert.equal(core.plainSettings({ bilibiliAutoExpandDesc: "true" }).bilibiliAutoExpandDesc, false);
  assert.equal(core.plainSettings({ bilibiliColumnWidth: 900 }).bilibiliColumnWidth, 960);
  assert.equal(core.plainSettings({ youtubeLayout: "true" }).youtubeLayout, false);
  assert.equal(core.isSettingsStorageKey("youtubeLayout"), true);
  assert.equal(core.plainSettings({ arxivLayout: "true" }).arxivLayout, false);
  assert.equal(core.plainSettings({ arxivColumnWidth: 900 }).arxivColumnWidth, 840);
  assert.equal(core.isSettingsStorageKey("arxivLayout"), true);
  assert.equal(core.isSettingsStorageKey("arxivColumnWidth"), true);
  assert.deepEqual(plain(core.X_SINGLE_COLUMN_WIDTHS), [520, 600, 680, 760]);
  assert.deepEqual(plain(core.ZHIHU_ARTICLE_WIDTHS), [720, 840, 960, 1080]);
  assert.deepEqual(plain(core.BILIBILI_COLUMN_WIDTHS), [720, 840, 960, 1080]);
  assert.deepEqual(plain(core.ARXIV_COLUMN_WIDTHS), [640, 720, 840, 960]);
  const media = core.plainSettings({
    dimImages: "true", imageBrightness: 75,
    ignoredElements: { " Docs.Example.com ": ["#nav", " #nav ", "", "x".repeat(301)], "empty.com": [], bad: "#x" }
  });
  assert.equal(media.dimImages, false);
  assert.equal(media.imageBrightness, 80);
  assert.deepEqual(plain(media.ignoredElements), { "docs.example.com": ["#nav"] });
});

test("chromatic fills and text map to the theme's semantic color roles", async () => {
  const core = await loadCore();
  const color = (value) => core.parseColor(value);
  const { dawn, moon } = core.PALETTES;
  // Neutral and warm paper stay paper; strong action fills become theme accents.
  assert.equal(core.chromaticSurfaceFor(color("#f6f8fa"), dawn, false), null);
  assert.equal(core.chromaticSurfaceFor(color("#fdf6e3"), dawn, false), null);
  const button = color(core.chromaticSurfaceFor(color("#1f883d"), moon, true));
  assert.ok(button.green > button.red && button.green > button.blue);
  assert.notEqual(core.chromaticSurfaceFor(color("#1f883d"), moon, true), "#1f883d");
  // GitHub diff rows become green and red tints of the palette surface.
  const added = color(core.chromaticSurfaceFor(color("#dafbe1"), moon, true));
  const removed = color(core.chromaticSurfaceFor(color("#ffebe9"), moon, true));
  assert.ok(added.green > added.red && removed.red > removed.green);
  assert.ok(core.luminance(added) < 80);
  assert.equal(core.chromaticSurfaceFor(color("#fff3cd"), moon), "#4c424c");
  // Neutral text has no accent mapping; colored text uses its theme role.
  assert.equal(core.chromaticTextFor(color("rgb(17, 17, 17)"), moon), null);
  const keyword = color(core.chromaticTextFor(color("#0a3069"), moon));
  assert.ok(keyword.blue > keyword.red && core.contrastRatio(keyword, color(moon.base)) >= 4.5);
  const error = color(core.chromaticTextFor(color("#ff8182"), dawn));
  assert.ok(error.red > error.green && core.contrastRatio(error, color(dawn.base)) >= 4.5);
});

test("approved role colors cover every tinted variant with readable pairings", async () => {
  const core = await loadCore();
  const colors = ["#e53935", "#ff7a00", "#ffd600", "#1f883d", "#00bcd4", "#0066ff", "#7c3aed", "#ec4899"];
  const parse = core.parseColor;
  for (const preset of Object.values(core.PRESETS)) {
    for (const appearance of ["light", "dark"]) {
      const palette = preset[appearance];
      if (!palette) continue;
      if (palette.tint === false) {
        assert.equal(core.accentColorsFor(parse(colors[0]), palette), null);
        continue;
      }
      assert.equal(preset.accents.length, 8, preset.id);
      const mapped = colors.map((color) => core.accentColorsFor(parse(color), palette));
      // The primary role can share a semantic color chosen by the theme.
      assert.equal(new Set(mapped.filter((_, index) => index !== 5).map((entry) => entry.solid)).size, 7, `${preset.id} ${appearance}`);
      for (const [index, entry] of mapped.entries()) {
        const label = `${preset.id} ${appearance} role ${index}`;
        assert.equal(core.chromaticSurfaceFor(parse(colors[index]), palette, true), entry.solid, label);
        for (const [foreground, background] of [[entry.onSolid, entry.solid], [entry.onSoft, entry.soft], [entry.ink, palette.base]]) {
          assert.ok(core.contrastRatio(parse(foreground), parse(background)) >= 4.5, label);
        }
      }
    }
  }
  const light = core.PALETTES["absolutely-light"];
  const dark = core.PALETTES["absolutely-dark"];
  // Website blues converge on the current theme's primary accent.
  for (const source of ["#1d9bf0", "#000080", "#0066ff"]) {
    assert.deepEqual(plain(core.accentColorsFor(parse(source), light)), {
      solid: "#cc7d5e", soft: "#f0e3dd", ink: "#aa5f40", onSolid: "#2b2b29", onSoft: "#2d2d2b"
    });
  }
  assert.equal(core.chromaticSurfaceFor(parse("#e8f3ff"), light), "#f0e3dd");
  assert.equal(core.chromaticSurfaceFor(parse("rgba(29,155,240,.2)"), dark), "#53453e");
  assert.equal(core.chromaticSurfaceFor(parse("#ffebe9"), dark), "#524340");
  assert.equal(core.chromaticTextFor(parse("#1d9bf0"), light), "#aa5f40");
  assert.equal(core.chromaticSurfaceFor(parse("#1d9bf0"), core.PALETTES["everforest-light"], true), "#8da101");
  assert.equal(core.chromaticSurfaceFor(parse("#1d9bf0"), core.PALETTES["linear-light"], true), "#5e6ad2");
});

test("figure dots retain separate colors and match the legend through theme changes and rescans", async () => {
  const core = await loadCore();
  const tokens = {
    "--ink-purple": "#b771cf",
    "--ink-mid": "#7890e6",
    "--ink-blue": "#38affd",
    "--ink-black": "#000"
  };
  const dots = (prefix) => Object.values(tokens).map((backgroundColor, index) => ({
    id: prefix + index,
    tag: "i",
    backgroundColor,
    borderRadius: "50%"
  }));
  const { document, window, byId } = createMockDom({
    rootCssVars: tokens,
    trackInlineBackground: true,
    tree: [{ tag: "figure", children: [
      { attrs: { role: "img" }, children: dots("dot") },
      { tag: "ul", children: dots("legend") }
    ] }]
  });
  const engine = core.createEngine({ document, window });
  const fills = (prefix) => dots(prefix).map(({ id }) => byId.get(id).style.getPropertyValue("background-color"));

  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    const palette = core.PALETTES[`rose-pine-${appearance}`];
    for (const name of Object.keys(tokens)) {
      assert.equal(document.documentElement.style.getPropertyValue(name), "");
    }
    const initial = fills("dot");
    assert.equal(new Set(initial).size, 4);
    assert.equal(initial[3], palette.text);
    assert.deepEqual(fills("legend"), initial);

    window.deliverMutations([{ type: "childList", target: document.body, addedNodes: [byId.get("dot1")] }]);
    window.flushFrames();
    assert.deepEqual(fills("dot"), initial);
    engine.refresh();
    window.flushFrames();
    assert.deepEqual(fills("dot"), initial);
    assert.deepEqual(fills("legend"), initial);
  }
});

test("accent backgrounds pair neutral labels and map painted semantic borders", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "button", tag: "button", backgroundColor: "#1d9bf0", color: "#ffffff", children: [
      { id: "label", tag: "span", color: "inherit" }
    ] },
    ...["#e53935", "#1f883d", "#0066ff"].map((color, index) => ({
      id: `border-${index}`, backgroundColor: "#ffffff", borderLeftColor: color,
      borderLeftWidth: "2px", borderLeftStyle: "solid"
    })),
    { id: "hidden", borderLeftColor: "#e53935", borderLeftWidth: "2px", borderLeftStyle: "none" },
    { id: "seam", backgroundColor: "#0066ff", borderLeftColor: "#0066ff", borderLeftWidth: "2px", borderLeftStyle: "solid" }
  ] });
  trackRenderedColorStyles(document, window);
  const engine = core.createEngine({ document, window });
  for (const appearance of ["dark", "light", "dark"]) {
    const palette = core.PALETTES[`absolutely-${appearance}`];
    engine.apply({ appearance, presetLight: "absolutely", presetDark: "absolutely" });
    for (const refresh of [false, true]) {
      if (refresh) { engine.refresh(); window.flushFrames(); }
      for (const id of ["button", "label"]) assert.equal(byId.get(id).style.getPropertyValue("color"), "#2b2b29", `${appearance} ${id}`);
      assert.equal(byId.get("button").style.getPropertyValue("background-color"), "#cc7d5e");
      for (const [index, color] of ["#e53935", "#1f883d", "#0066ff"].entries()) {
        assert.equal(byId.get(`border-${index}`).style.getPropertyValue("border-left-color"), core.chromaticTextFor(core.parseColor(color), palette, core.parseColor(palette.base)));
      }
      assert.equal(byId.get("hidden").style.getPropertyValue("border-left-color"), "");
      assert.equal(byId.get("seam").style.getPropertyValue("border-left-color"),
        byId.get("seam").style.getPropertyValue("background-color"));
    }
  }
  engine.clear();
  for (const element of byId.values()) {
    assert.equal(element.style.getPropertyValue("color"), "");
    assert.equal(element.style.getPropertyValue("background-color"), "");
    assert.equal(element.style.getPropertyValue("border-left-color"), "");
  }
});

test("X cool grays stay secondary while primary controls follow the selected theme", async () => {
  const core = await loadCore();
  const grays = ["#536471", "#71767b", "#64748b", "#6b7280"];
  for (const theme of ["absolutely-light", "everforest-light", "linear-light", "rose-pine-dark"]) {
    const palette = core.PALETTES[theme];
    const appearance = theme.endsWith("dark") ? "dark" : "light";
    const preset = theme.slice(0, -(appearance.length + 1));
    const { document, window, byId } = createMockDom({ tree: [
      { id: "body-text", color: "#0f1419" },
      ...grays.map((color, index) => ({ id: `gray-${index}`, color, children: [
        { id: `inherited-${index}`, color: "inherit" }
      ] })),
      { id: "primary", tag: "button", backgroundColor: "#1d9bf0", color: "#536471", children: [
        { id: "label", color: "inherit" }
      ] }
    ] });
    trackRenderedColorStyles(document, window);
    const engine = core.createEngine({ document, window });
    const accent = core.accentColorsFor(core.parseColor("#1d9bf0"), palette);
    engine.apply({ appearance, presetLight: preset, presetDark: preset });
    const initial = byId.get("gray-0").style.getPropertyValue("color");
    for (const refresh of [false, true]) {
      if (refresh) { engine.refresh(); window.flushFrames(); }
      assert.equal(byId.get("body-text").style.getPropertyValue("color"), palette.text, theme);
      for (const [index, gray] of grays.entries()) {
        assert.equal(core.chromaticTextFor(core.parseColor(gray), palette), null, gray);
        const foreground = byId.get(`gray-${index}`).style.getPropertyValue("color");
        assert.equal(foreground, initial, `${theme} ${gray}`);
        assert.equal(byId.get(`inherited-${index}`).style.getPropertyValue("color"), initial, `${theme} inherited`);
        assert.notEqual(foreground, accent.ink, theme);
        assert.ok(core.contrastRatio(core.parseColor(foreground), core.parseColor(palette.base)) >= 4.5, theme);
      }
      assert.equal(byId.get("primary").style.getPropertyValue("background-color"), accent.solid, theme);
      for (const id of ["primary", "label"]) assert.equal(byId.get(id).style.getPropertyValue("color"), accent.onSolid, `${theme} ${id}`);
    }
    engine.clear();
  }
});

test("recognizes page-level headers and navigation without matching article chrome", async () => {
  const core = await loadCore();
  assert.equal(core.isPageChromeCandidate({ tagName: "header" }), true);
  assert.equal(core.isPageChromeCandidate({ tagName: "div", role: "banner" }), true);
  assert.equal(core.isPageChromeCandidate({ tagName: "nav" }), true);
  assert.equal(core.isPageChromeCandidate({ tagName: "nav", insideChrome: true }), false);
  assert.equal(core.isPageChromeCandidate({ tagName: "header", insideContent: true }), false);
  assert.equal(core.isPageChromeCandidate({ tagName: "section" }), false);
  assert.equal(core.isPageChromeCandidate({ tagName: "div", className: "AppHeader" }), true);
  assert.equal(core.isPageChromeCandidate({ tagName: "div", className: "AppHeader", insideContent: true }), false);
  assert.equal(core.isPageChromeCandidate({ tagName: "header", className: "LeanAppHeaderBar" }), true);
  assert.equal(core.isPageChromeCandidate({ tagName: "header", className: "MobileAppHeader" }), true);
});

function createStyleBag(initial = {}) {
  const values = new Map();
  const priorities = new Map();
  for (const [property, value] of Object.entries(initial)) {
    values.set(property, value);
    priorities.set(property, "");
  }

  return {
    getPropertyValue(property) {
      return values.get(property) || "";
    },
    getPropertyPriority(property) {
      return priorities.get(property) || "";
    },
    setProperty(property, value, priority = "") {
      values.set(property, value);
      priorities.set(property, priority || "");
    },
    removeProperty(property) {
      values.delete(property);
      priorities.delete(property);
    }
  };
}

function createMockDom(nodes) {
  const byId = new Map();
  const all = [];
  const events = new Map();
  const frames = new Map();
  let nextFrame = 1;

  function createNode(spec, parent = null) {
    const attrs = new Map(Object.entries(spec.attrs || {}));
    const style = createStyleBag();
    const customProperties = new Map(Object.entries(spec.cssVars || {}));
    const computedNames = [...customProperties.keys()];
    const computed = {
      backgroundColor: spec.backgroundColor || "rgba(0, 0, 0, 0)",
      backgroundImage: spec.backgroundImage || "none",
      backgroundPositionX: spec.backgroundPositionX || "0%",
      backgroundPositionY: spec.backgroundPositionY || "0%",
      backgroundRepeat: spec.backgroundRepeat || "repeat",
      backgroundOrigin: "padding-box",
      backgroundSize: spec.backgroundSize || "auto",
      backgroundClip: spec.backgroundClip || "border-box",
      webkitBackgroundClip: spec.webkitBackgroundClip || "border-box",
      maskImage: spec.maskImage || "none",
      color: spec.color || "rgb(0, 0, 0)",
      textShadow: spec.textShadow || "none",
      borderTopColor: spec.borderTopColor || "rgb(0, 0, 0)",
      borderRightColor: spec.borderRightColor || "rgb(0, 0, 0)",
      borderBottomColor: spec.borderBottomColor || "rgb(0, 0, 0)",
      borderLeftColor: spec.borderLeftColor || "rgb(0, 0, 0)",
      borderTopWidth: spec.borderTopWidth || "0px",
      borderRightWidth: spec.borderRightWidth || "0px",
      borderBottomWidth: spec.borderBottomWidth || "0px",
      borderLeftWidth: spec.borderLeftWidth || "0px",
      borderTopStyle: spec.borderTopStyle || "none",
      borderRightStyle: spec.borderRightStyle || "none",
      borderBottomStyle: spec.borderBottomStyle || "none",
      borderLeftStyle: spec.borderLeftStyle || "none",
      borderRadius: spec.borderRadius || "0px",
      width: spec.width || "auto",
      height: spec.height || "auto",
      position: spec.position || "static",
      display: spec.display || "block",
      pointerEvents: spec.pointerEvents || "auto",
      opacity: spec.opacity ?? "1",
      mixBlendMode: spec.mixBlendMode || "normal",
      filter: spec.filter || "none",
      zIndex: spec.zIndex || "auto",
      isolation: spec.isolation || "auto",
      visibility: spec.visibility || "visible",
      textIndent: spec.textIndent || "0px",
      colorScheme: spec.colorScheme || "normal",
      fontFamily: spec.fontFamily || "serif",
      length: computedNames.length,
      getPropertyValue(property) {
        if (customProperties.has(property)) {
          return customProperties.get(property);
        }
        return "";
      },
      item(index) {
        return computedNames[index] || "";
      }
    };
    for (let index = 0; index < computedNames.length; index += 1) {
      computed[index] = computedNames[index];
    }
    const children = [];
    const node = {
      nodeType: 1,
      tagName: String(spec.tag || "div").toUpperCase(),
      currentSrc: spec.currentSrc || "",
      type: spec.type,
      id: spec.id || "",
      className: spec.className || "",
      classList: {
        contains(token) {
          return String(node.className || "").split(/\s+/).includes(token);
        }
      },
      parentElement: parent,
      get nextElementSibling() {
        return parent?.children[parent.children.indexOf(node) + 1] || null;
      },
      get offsetParent() {
        let ancestor = parent;
        while (ancestor?._computed.position === "static") ancestor = ancestor.parentElement;
        return ancestor;
      },
      getRootNode() { return node.parentElement?.getRootNode() || node.parentNode || document; },
      children,
      contains(child) { return child === node || node.querySelectorAll("*").includes(child); },
      clientWidth: spec.rect?.width || 0,
      clientHeight: spec.rect?.height || 0,
      get firstChild() { return spec.text || children[0] || null; },
      get textContent() { return spec.text || children.map((child) => child.textContent).join(""); },
      style,
      _computed: computed,
      _pseudoStyles: spec.pseudoStyles || {},
      getAttribute(name) {
        if (name === "class") {
          return node.className || null;
        }
        return attrs.has(name) ? attrs.get(name) : null;
      },
      setAttribute(name, value) {
        if (name === "class") {
          node.className = String(value);
          return;
        }
        attrs.set(name, String(value));
      },
      removeAttribute(name) {
        if (name === "class") {
          node.className = "";
          return;
        }
        attrs.delete(name);
      },
      hasAttribute(name) {
        if (name === "class") {
          return Boolean(node.className);
        }
        return attrs.has(name);
      },
      matches(selector) {
        if (selector.includes("[")) {
          const attrNames = [...selector.matchAll(/\[([^\]]+)\]/g)].map((match) => match[1]);
          return attrNames.every((name) => node.hasAttribute(name));
        }
        return false;
      },
      closest(selector) {
        let current = node;
        while (current) {
          if (selector.split(",").map((part) => part.trim()).some((part) => {
            if (part.startsWith(".")) {
              return current.classList.contains(part.slice(1));
            }
            if (part.startsWith("[")) {
              const attr = part.slice(1, -1).replace(/=['"]?([^'"]+)['"]?/, "");
              if (part.includes("=")) {
                const match = part.match(/\[([^=]+)=['"]?([^'"\]]+)['"]?\]/);
                return match && current.getAttribute(match[1]) === match[2];
              }
              return current.hasAttribute(attr);
            }
            return current.tagName.toLowerCase() === part.toLowerCase();
          })) {
            return current;
          }
          current = current.parentElement;
        }
        return null;
      },
      querySelector(selector) {
        const tags = selector.split(", ").map((part) => part.toUpperCase());
        return node.querySelectorAll("*").find((child) => tags.includes(child.tagName)) || null;
      },
      querySelectorAll(selector) {
        if (selector === "*") {
          const collected = [];
          const walk = (current) => {
            for (const child of current.children) {
              collected.push(child);
              walk(child);
            }
          };
          walk(node);
          return collected;
        }
        if (selector === "canvas" || selector === "video" || selector === "img") {
          const collected = [];
          const walk = (current) => {
            for (const child of current.children) {
              if (child.tagName.toLowerCase() === selector) collected.push(child);
              walk(child);
            }
          };
          walk(node);
          return collected;
        }
        return [];
      }
    };

    if (spec.rect) {
      node.getBoundingClientRect = () => spec.rect;
    }
    if (spec.canvas) {
      node.width = spec.canvas.width || 300;
      node.height = spec.canvas.height || 150;
      node._fill = spec.canvas.fill || [0, 0, 0, 0];
      node._topEdgeAlpha = spec.canvas.topEdgeAlpha;
    }

    if (spec.id) {
      byId.set(spec.id, node);
    }
    all.push(node);

    for (const childSpec of spec.children || []) {
      children.push(createNode(childSpec, node));
    }

    return node;
  }

  const html = createNode({
    tag: "html",
    backgroundColor: nodes.htmlBackgroundColor || "rgb(255, 255, 255)",
    color: nodes.htmlColor || "rgb(0, 0, 0)",
    cssVars: nodes.rootCssVars || {},
    children: [
      {
        tag: "body",
        backgroundColor: nodes.bodyBackgroundColor || "rgb(255, 255, 255)",
        color: nodes.bodyColor || "rgb(17, 17, 17)",
        children: nodes.tree || []
      }
    ]
  });
  const body = html.children[0];

  function findBySelector(selector) {
    if (selector.startsWith("#")) {
      return byId.get(selector.slice(1)) || null;
    }
    if (selector.startsWith(".")) {
      const token = selector.slice(1);
      return all.find((node) => node.classList.contains(token)) || null;
    }
    if (selector.includes("use-theme-bg")) {
      return all.find((node) => String(node.className).includes("use-theme-bg")) || null;
    }
    return null;
  }

  const document = {
    addEventListener(name, listener) { events.set(name, listener); },
    removeEventListener(name) { events.delete(name); },
    dispatchEvent(event) { events.get(event.type)?.(event); },
    fonts: new Set(),
    documentElement: html,
    body,
    location: new URL(nodes.href || "https://example.com/"),
    createNodeIterator(root) {
      function* visit(node) {
        if (node.nodeType === 1) yield node;
        for (const child of node.children) yield* visit(child);
      }
      const cursor = visit(root);
      return { nextNode: () => cursor.next().value || null };
    },
    // Scratch canvas for backdrop sampling; drawImage copies the source fill.
    createElement(tag) {
      if (tag !== "canvas") return {};
      const scratch = { width: 0, height: 0, _fill: [0, 0, 0, 0] };
      scratch.getContext = (kind) => kind === "2d" ? {
        clearRect() { scratch._fill = [0, 0, 0, 0]; },
        drawImage(source) {
          scratch._fill = source._fill || [0, 0, 0, 0];
          scratch._topEdgeAlpha = source._topEdgeAlpha;
        },
        getImageData(x, y, width, height) {
          const data = new Uint8ClampedArray(width * height * 4);
          const [red, green, blue, alpha] = scratch._fill;
          for (let index = 0; index < data.length; index += 4) {
            data[index] = red;
            data[index + 1] = green;
            data[index + 2] = blue;
            data[index + 3] = index < width * 4 ? (scratch._topEdgeAlpha ?? alpha) : alpha;
          }
          return { data };
        }
      } : null;
      return scratch;
    },
    querySelector(selector) {
      return findBySelector(selector);
    },
    querySelectorAll(selector) {
      if (selector === "*") {
        return all.filter((node) => node !== html);
      }
      if (selector === "#root > *") {
        const root = byId.get("root");
        return root ? [...root.children] : [];
      }
      if (selector === "#root > *, #entry > *, #main, .main") {
        const collected = [];
        const root = byId.get("root");
        const entry = byId.get("entry");
        if (root) {
          collected.push(...root.children);
        }
        if (entry) {
          collected.push(...entry.children);
        }
        for (const node of all) {
          if (node.id === "main" || node.classList.contains("main")) {
            collected.push(node);
          }
        }
        return collected;
      }
      if (selector === "main, article, section, header, footer, nav, aside") {
        return all.filter((node) => ["MAIN", "ARTICLE", "SECTION", "HEADER", "FOOTER", "NAV", "ASIDE"].includes(node.tagName));
      }
      if (selector === "canvas" || selector === "video") {
        return all.filter((node) => node.tagName.toLowerCase() === selector);
      }
      if (selector.startsWith("[") && selector.includes("data-rosewash")) {
        return all.filter((node) => node.matches(selector));
      }
      return [];
    }
  };

  const window = {
    innerWidth: nodes.innerWidth || 1440,
    innerHeight: nodes.innerHeight || 900,
    Image: nodes.Image,
    FontFace: class {
      constructor(family, source, descriptors) {
        this.family = family;
        this.source = source;
        this.unicodeRange = descriptors.unicodeRange;
        this.weight = descriptors.weight;
        this.style = descriptors.style;
      }
      async load() { return this; }
    },
    getComputedStyle(element, pseudo) {
      if (pseudo) return element._pseudoStyles[pseudo] || { content: "none" };
      if (nodes.trackInlineBackground) {
        const inlineBackground = element.style.getPropertyValue("background-color");
        if (inlineBackground) {
          return { ...element._computed, backgroundColor: inlineBackground };
        }
      }
      return element._computed;
    },
    performance: { now: () => 0 },
    matchMedia() {
      return { matches: Boolean(nodes.prefersDark) };
    },
    MutationObserver: class {
      constructor(callback) { window.deliverMutations = callback; }
      observe() {}
      disconnect() {}
    },
    ResizeObserver: class {
      constructor(callback) { window.deliverResize = callback; }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
    setTimeout(fn) {
      return 1;
    },
    clearTimeout() {},
    requestAnimationFrame(fn) {
      const id = nextFrame++;
      frames.set(id, fn);
      return id;
    },
    cancelAnimationFrame(id) { frames.delete(id); },
    flushFrames() {
      const callbacks = [...frames.values()];
      frames.clear();
      for (const fn of callbacks) fn();
    },
    flushAllFrames() {
      for (let index = 0; frames.size && index < 200; index += 1) window.flushFrames();
      assert.equal(frames.size, 0, "scan queue drained");
    }
  };

  return { document, window, byId, all };
}

test("gradient text stays readable without becoming a painted surface and restores its fill", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "title", tag: "span", color: "transparent", backgroundClip: "text",
      backgroundImage: "linear-gradient(to right, #e879f9, #3b82f6)" },
    { id: "link", tag: "a", color: "transparent", webkitBackgroundClip: "text",
      backgroundImage: "linear-gradient(#e879f9, #3b82f6)" }
  ] });
  const title = byId.get("title");
  title.style.setProperty("-webkit-text-fill-color", "transparent", "important");
  const engine = core.createEngine({ document, window });
  for (const appearance of ["light", "dark", "light"]) {
    engine.apply({ appearance });
    const palette = core.PALETTES[`rose-pine-${appearance}`];
    assert.equal(title.style.getPropertyValue("color"), palette.text);
    assert.equal(byId.get("link").style.getPropertyValue("color"), palette.link);
    assert.equal(title.style.getPropertyValue("background-image"), "none");
    assert.equal(title.style.getPropertyValue("background-color"), "");
    assert.equal(title.style.getPropertyValue("-webkit-text-fill-color"), "currentColor");
  }
  engine.clear();
  assert.equal(title.style.getPropertyValue("color"), "");
  assert.equal(title.style.getPropertyValue("background-image"), "");
  assert.equal(title.style.getPropertyValue("-webkit-text-fill-color"), "transparent");
  assert.equal(title.style.getPropertyPriority("-webkit-text-fill-color"), "important");
});

test("currentColor mask icons follow the foreground without preserving masked surfaces", async () => {
  const core = await loadCore();
  const maskImage = 'url("icon.svg")';
  const ink = "rgb(28, 90, 130)";
  const { document, window, byId } = createMockDom({ tree: [
    { id: "icon", tag: "i", maskImage, color: ink, backgroundColor: ink },
    { id: "surface", maskImage, color: ink, backgroundColor: ink, children: [{ tag: "p" }] },
    { id: "unmasked", color: ink, backgroundColor: ink }
  ] });
  const engine = core.createEngine({ document, window });
  const icon = byId.get("icon");
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    window.flushAllFrames();
    const palette = core.PALETTES[`rose-pine-${appearance}`];
    const color = icon.style.getPropertyValue("color");
    assert.ok(core.contrastRatio(core.parseColor(color), core.parseColor(palette.base)) >= 4.5);
    assert.equal(icon.style.getPropertyValue("background-color"), "");
    assert.notEqual(byId.get("surface").style.getPropertyValue("background-color"), "");
    assert.notEqual(byId.get("unmasked").style.getPropertyValue("background-color"), "");
  }
  engine.clear();
  assert.equal(icon.style.getPropertyValue("color"), "");
});

test("themes tiled paper behind document sections while preserving artwork", async () => {
  const core = await loadCore();
  const backdrop = {
    rect: { width: 1400, height: 400 }, backgroundRepeat: "repeat-x",
    backgroundImage: 'url("https://example.com/paper.jpg")'
  };
  const { document, window, byId } = createMockDom({ innerWidth: 2200, tree: [
    { tag: "section", id: "catalog", ...backdrop, children: [{ tag: "h2", id: "heading" }] },
    { id: "two-columns", ...backdrop, rect: { width: 980, height: 600 }, backgroundRepeat: "repeat-y",
      backgroundPositionX: "100%", backgroundPositionY: "100%", children: [{ tag: "p", id: "overview" }] },
    { tag: "section", id: "photo", ...backdrop, backgroundRepeat: "no-repeat", children: [{ tag: "h2" }] },
    { tag: "figure", id: "artwork", ...backdrop, children: [{ tag: "h2" }] }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "dark" });
  for (const id of ["catalog", "two-columns"]) {
    assert.equal(byId.get(id).style.getPropertyValue("background-image"), "none", id);
    assert.equal(byId.get(id).style.getPropertyValue("background-color"), core.PALETTES.moon.base, id);
  }
  for (const id of ["heading", "overview"]) assert.equal(byId.get(id).style.getPropertyValue("color"), core.PALETTES.moon.text, id);
  for (const id of ["photo", "artwork"]) assert.equal(byId.get(id).style.getPropertyValue("background-image"), "");
  engine.clear();
  for (const id of ["catalog", "two-columns"]) assert.equal(byId.get(id).style.getPropertyValue("background-image"), "", id);
});

test("empty tiled strips become paper only behind overlapping headings", async () => {
  const core = await loadCore();
  const strip = { tag: "div", text: "\u00a0", backgroundImage: 'url("texture.png")',
    rect: { left: 0, right: 660, top: 80, bottom: 140, width: 660, height: 60 } };
  const chapter = (top) => ({ tag: "section", children: [
    { tag: "h3", text: "Chapter four", rect: { left: 25, right: 330, top, bottom: top + 24, width: 305, height: 24 } }
  ] });
  const { document, window, byId } = createMockDom({ tree: [
    { ...strip, id: "paper" }, chapter(95),
    { ...strip, id: "divider" }, chapter(150),
    { ...strip, id: "banner", backgroundRepeat: "no-repeat" }, chapter(95)
  ] });
  const engine = core.createEngine({ document, window });
  const image = (id) => byId.get(id).style.getPropertyValue("background-image");
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    assert.equal(image("paper"), "none");
    assert.equal(byId.get("paper").style.getPropertyValue("background-color"), core.PALETTES[`rose-pine-${appearance}`].base);
    assert.equal(image("divider"), "");
    assert.equal(image("banner"), "");
  }
  engine.clear();
  assert.equal(image("paper"), "");
});

test("retains authored paper behind a wordmark when the surrounding paper changes tone", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { backgroundColor: "#242424", children: [
      { id: "wordmark", tag: "h1", width: "170px", backgroundRepeat: "no-repeat",
        backgroundImage: 'url("masthead.png")', children: [{ tag: "a", text: "Catalogue", textIndent: "-999px" }] },
      { id: "heading", tag: "h1", width: "170px", backgroundRepeat: "no-repeat",
        backgroundImage: 'url("masthead.png")', children: [{ tag: "a", text: "New entries" }] }
    ] }
  ] });
  const engine = core.createEngine({ document, window });
  const wordmark = byId.get("wordmark").style;
  engine.apply({ appearance: "light" });
  assert.equal(wordmark.getPropertyValue("background-color"), "#242424");
  assert.equal(wordmark.getPropertyValue("background-image"), "");
  assert.equal(byId.get("heading").style.getPropertyValue("background-color"), "");
  engine.apply({ appearance: "dark" });
  assert.equal(wordmark.getPropertyValue("background-color"), "");
  engine.clear();
  assert.equal(wordmark.getPropertyValue("background-color"), "");
});

test("interprets cropped panel backgrounds by their rendered coverage and paint", async () => {
  const core = await loadCore();
  const pending = [];
  const sprites = new Map([
    ["/paper.png", [248, 248, 248, 255]],
    ["/decoration.png", [0, 0, 0, 0]],
    ["/illustration.png", [220, 26, 40, 255]]
  ]);
  const tree = Array.from(sprites.keys(), (path) => ({
    id: path, rect: { width: 240, height: 60 }, backgroundRepeat: "no-repeat", backgroundPositionY: "-70px",
    backgroundImage: `url("https://example.com${path}")`, children: [{ id: `${path}-label`, tag: "p", text: "Recent entries" }]
  }));
  const { document, window, byId } = createMockDom({ tree, Image: class {
    naturalWidth = 320;
    naturalHeight = 180;
    set src(value) {
      const path = new URL(value).pathname;
      this._fill = sprites.get(path);
      if (path === "/paper.png") this._topEdgeAlpha = 208;
      pending.push(this);
    }
  } });
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "dark" });
  assert.equal(pending.length, 3);
  for (const image of pending) image.onload();
  window.flushAllFrames();
  assert.equal(byId.get("/paper.png").style.getPropertyValue("background-image"), "none");
  assert.equal(byId.get("/paper.png-label").style.getPropertyValue("color"), core.PALETTES.moon.text);
  assert.equal(byId.get("/decoration.png").style.getPropertyValue("background-image"), "");
  assert.equal(byId.get("/decoration.png-label").style.getPropertyValue("color"), core.PALETTES.moon.text);
  assert.equal(byId.get("/illustration.png").style.getPropertyValue("background-image"), "");
  assert.equal(byId.get("/illustration.png-label").style.getPropertyValue("color"), "");
  engine.clear();
  assert.equal(byId.get("/paper.png").style.getPropertyValue("background-image"), "");
});

test("keeps sprites and translucent control states distinct across palettes", async () => {
  const core = await loadCore();
  const sprite = {
    width: "20px", height: "20px",
    backgroundImage: 'image-set(url("icons.png") 1dppx, url("icons-large.png") 2dppx)'
  };
  const dot = { width: "8px", height: "8px", borderRadius: "50%" };
  const { document, window, byId } = createMockDom({ trackInlineBackground: true, tree: [
    { tag: "button", children: [{ ...sprite, tag: "i", id: "search", color: "#111111" }] },
    { tag: "button", ...sprite, id: "pause", color: "#ffffff" },
    { tag: "button", id: "toggle", width: "28px", height: "28px", pseudoStyles: {
      "::before": { ...sprite, content: '""', color: "#111111" }
    } },
    { tag: "button", ...sprite, id: "tinted-icon", color: "#1177ee" },
    { ...sprite, tag: "i", id: "illustration", color: "#111111" },
    { tag: "button", children: [{ ...dot, tag: "span", id: "selected", backgroundColor: "rgba(0, 0, 0, .3)" }] },
    { tag: "button", children: [{ ...dot, tag: "span", id: "unselected", backgroundColor: "rgba(0, 0, 0, .1)" }] },
    { id: "meter", height: "2px", backgroundColor: "rgba(255, 255, 255, .2)", children: [
      { id: "value", height: "2px", backgroundColor: "rgba(255, 255, 255, .7)" }
    ] }
  ] });
  const engine = core.createEngine({ document, window });
  const value = (id, property) => byId.get(id).style.getPropertyValue(property);
  for (const appearance of ["dark", "light"]) {
    engine.apply({ appearance });
    assert.equal(value("search", "filter"), appearance === "dark" ? "invert(1)" : "");
    assert.equal(value("pause", "filter"), appearance === "light" ? "brightness(0.3)" : "");
    assert.equal(value("toggle", "--rosewash-before-sprite-filter"), appearance === "dark" ? "invert(1)" : "");
    assert.equal(value("tinted-icon", "filter"), "");
    assert.equal(value("illustration", "filter"), "");
    const ink = core.parseColor(core.PALETTES[`rose-pine-${appearance}`].text);
    const paintedOpacity = (id) => core.parseColor(value(id, "background-color")).alpha;
    for (const [id, alpha] of [["selected", 0.3], ["unselected", 0.1], ["meter", 0.2], ["value", 0.7]]) {
      const paint = plain(core.parseColor(value(id, "background-color")));
      assert.ok(paint.alpha >= alpha, id);
      assert.deepEqual(paint, { ...ink, alpha: paint.alpha }, id);
    }
    assert.ok(paintedOpacity("selected") > paintedOpacity("unselected"));
    assert.ok(paintedOpacity("value") > paintedOpacity("meter"));
  }
  engine.clear();
  assert.equal(value("pause", "filter"), "");
  assert.equal(value("value", "background-color"), "");
});

test("ordinary code text follows the palette while highlighted code and editors remain protected", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "name", tag: "code", color: "rgb(244, 244, 245)" },
    { tag: "div", backgroundColor: "rgb(24, 24, 27)", children: [
      { id: "command", tag: "code", color: "rgb(244, 244, 245)", children: [
        { id: "argument", tag: "span", color: "rgb(244, 244, 245)" }
      ] }
    ] },
    { id: "key", tag: "kbd", color: "rgb(244, 244, 245)" },
    { id: "sample", tag: "samp", color: "rgb(244, 244, 245)" },
    { tag: "pre", className: "hljs", children: [{ id: "highlight", tag: "code" }] },
    { className: "monaco-editor", children: [{ id: "editor", tag: "code" }] },
    { attrs: { "data-rosewash-ignore": "" }, children: [{ id: "ignored", tag: "code" }] }
  ] });
  const engine = core.createEngine({ document, window });
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    for (const id of ["name", "command", "argument", "key", "sample"]) {
      assert.equal(byId.get(id).style.getPropertyValue("color"), core.PALETTES[`rose-pine-${appearance}`].text, id);
    }
    for (const id of ["highlight", "editor", "ignored"]) {
      assert.equal(byId.get(id).style.getPropertyValue("color"), "", id);
    }
  }
  engine.clear();
  assert.equal(byId.get("name").style.getPropertyValue("color"), "");
});

test("custom fonts update on the same theme and restore original inline typography", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{ id: "text", tag: "p" }] });
  const text = byId.get("text");
  text.style.setProperty("font-family", "Georgia", "important");
  text._computed.fontFamily = "Georgia";
  const engine = core.createEngine({ document, window });
  const settings = { customFontsEnabled: true, fontEnglish: "Arial", fontChinese: "PingFang SC" };

  engine.apply(settings);
  assert.equal(document.fonts.size, 8);
  assert.equal(text.style.getPropertyValue("font-family"), '"RosewashEnglish", "RosewashChinese", Georgia');
  const firstFaces = [...document.fonts];
  engine.apply({ ...settings, fontEnglish: "Verdana" });
  assert.equal(document.fonts.size, 8);
  assert.equal([...document.fonts][0].source, 'local("Verdana"), local("Verdana Regular"), local("Verdana-Regular")');
  assert.ok(firstFaces.every((face) => !document.fonts.has(face)));

  engine.apply({ ...settings, customFontsEnabled: false });
  assert.equal(document.fonts.size, 0);
  assert.equal(text.style.getPropertyValue("font-family"), "Georgia");
  assert.equal(text.style.getPropertyPriority("font-family"), "important");

  engine.apply(settings);
  engine.apply({ ...settings, disabledHosts: ["example.com"] });
  assert.equal(document.fonts.size, 0);
  assert.equal(text.style.getPropertyValue("font-family"), "Georgia");
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), false);

  engine.apply(settings);
  engine.apply({ ...settings, enabled: false });
  assert.equal(document.fonts.size, 0);
  assert.equal(text.style.getPropertyValue("font-family"), "Georgia");
});

test("blank font languages preserve the page stack and register only the selected script", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{ id: "text", tag: "p", fontFamily: '"Page Font", serif' }] });
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontChinese: "Songti SC" });
  assert.equal(document.fonts.size, 4);
  const face = [...document.fonts][0];
  assert.equal(face.family, "RosewashChinese");
  assert.ok(face.unicodeRange.includes("U+4E00-9FFF"));
  assert.ok(!face.unicodeRange.includes("U+0000-024F"));
  assert.equal(byId.get("text").style.getPropertyValue("font-family"), '"RosewashChinese", "Page Font", serif');

  engine.apply({ customFontsEnabled: true, fontEnglish: "Georgia" });
  assert.equal(document.fonts.size, 4);
  assert.equal([...document.fonts][0].family, "RosewashEnglish");
  assert.ok([...document.fonts][0].unicodeRange.includes("U+0000-024F"));
  engine.apply({ customFontsEnabled: true });
  assert.equal(document.fonts.size, 0);
  assert.equal(byId.get("text").style.getPropertyValue("font-family"), "");
});

test("font families register real bold and italic sources with the same language coverage", async () => {
  const core = await loadCore();
  const { window } = createMockDom({});
  const faces = core.createFontFaces({ customFontsEnabled: true, fontEnglish: "Inter", fontChinese: "Songti SC" }, window);
  const english = faces.filter((face) => face.family === "RosewashEnglish");
  assert.deepEqual(plain(english.map(({ weight, style }) => ({ weight, style }))), [
    { weight: "400", style: "normal" }, { weight: "700", style: "normal" },
    { weight: "400", style: "italic" }, { weight: "700", style: "italic" }
  ]);
  assert.equal(english[1].source, 'local("Inter Bold"), local("Inter-Bold"), local("InterBold")');
  assert.equal(english[2].source, 'local("Inter Italic"), local("Inter-Italic"), local("InterItalic")');
  assert.equal(english[3].source, 'local("Inter Bold Italic"), local("Inter-BoldItalic"), local("InterBoldItalic")');
  for (const face of english.slice(1)) {
    assert.equal(face.unicodeRange, english[0].unicodeRange);
    assert.ok(!face.source.includes('local("Inter")'));
    assert.ok(!face.source.includes("Regular"));
  }
  const chinese = faces.filter((face) => face.family === "RosewashChinese");
  assert.ok(chinese.every((face) => face.unicodeRange.includes("U+4E00-9FFF")));
  assert.ok(chinese.every((face) => !face.unicodeRange.includes("U+0000-024F")));
  const mono = core.createFontFaces({ customFontsEnabled: true, fontMonospace: "MapleMono-NF-Regular" }, window);
  assert.equal(mono[3].source, 'local("MapleMono-NF Bold Italic"), local("MapleMono-NF-BoldItalic"), local("MapleMono-NFBoldItalic")');
});

test("explicit variable font families expose the weight range for normal and italic text", async () => {
  const core = await loadCore();
  const { window } = createMockDom({});
  const faces = core.createFontFaces({ customFontsEnabled: true, fontEnglish: "Inter Variable" }, window);
  assert.deepEqual(plain(faces.map(({ weight, style }) => ({ weight, style }))), [
    { weight: "1 1000", style: "normal" }, { weight: "1 1000", style: "italic" }
  ]);
  assert.ok(faces[1].source.includes('local("InterVariableItalic")'));
  assert.ok(!faces[1].source.includes('local("Inter Variable")'));
});

test("unavailable variants leave available family faces eligible for browser matching", async () => {
  const core = await loadCore();
  const { document, window } = createMockDom({});
  window.FontFace = class extends window.FontFace {
    async load() {
      if (this.weight === "700" || this.style === "italic") throw new Error("Missing local face");
      return this;
    }
  };
  const faces = core.createFontFaces({ customFontsEnabled: true, fontEnglish: "Regular Only" }, window);
  core.registerFontFaces(faces, document);
  await new Promise(setImmediate);
  assert.deepEqual([...document.fonts], [faces[0]]);
});

test("font style registration preserves heading hierarchy and existing typography properties", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "title", tag: "h1", fontFamily: "Georgia" },
    { id: "subtitle", tag: "h2", fontFamily: "Georgia" },
    { id: "prose", tag: "p", fontFamily: "Georgia", children: [{ id: "emphasis", tag: "em", fontFamily: "Georgia" }] }
  ] });
  const typography = {
    title: { "font-size": "36px", "font-weight": "700", "line-height": "42px" },
    subtitle: { "font-size": "24px", "font-weight": "600" },
    prose: { "font-size": "18px", "font-weight": "400", "line-height": "29px" },
    emphasis: { "font-style": "italic", "font-weight": "700", "letter-spacing": "0.2px" }
  };
  for (const [id, properties] of Object.entries(typography)) {
    for (const [name, value] of Object.entries(properties)) byId.get(id).style.setProperty(name, value, "important");
  }
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontEnglish: "Inter" });
  for (const [id, properties] of Object.entries(typography)) {
    const element = byId.get(id);
    assert.equal(element.style.getPropertyValue("font-family"), '"RosewashEnglish", Georgia');
    for (const [name, value] of Object.entries(properties)) {
      assert.equal(element.style.getPropertyValue(name), value, `${id}: ${name}`);
      assert.equal(element.style.getPropertyPriority(name), "important");
    }
  }
  assert.equal(byId.get("title").tagName, "H1");
  assert.equal(byId.get("subtitle").tagName, "H2");
  engine.clear();
  assert.equal(document.fonts.size, 0);
});

test("custom fonts leave code, editors, and icon typography intact", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "code", tag: "code", fontFamily: "monospace" },
    { tag: "pre", children: [{ id: "pre-child", fontFamily: "monospace" }] },
    { id: "editor", attrs: { contenteditable: "true" }, fontFamily: "monospace" },
    { id: "icon", fontFamily: '"Material Symbols Rounded"' },
    { id: "role-icon", attrs: { role: "img" }, fontFamily: "serif" },
    { id: "text", tag: "p", fontFamily: "Georgia" }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontEnglish: "Arial" });
  for (const id of ["code", "pre-child", "editor", "icon", "role-icon"]) {
    assert.equal(byId.get(id).style.getPropertyValue("font-family"), "", id);
  }
  assert.equal(byId.get("text").style.getPropertyValue("font-family"), '"RosewashEnglish", Georgia');
});

test("inherited custom font faces need no per-element override", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "inherited", tag: "p", fontFamily: 'RosewashEnglish, "RosewashChinese", serif' },
    { id: "partial", tag: "p", fontFamily: '"RosewashEnglish", serif' },
    { id: "page-font", tag: "p", fontFamily: '"Page Font", serif' }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontEnglish: "Georgia", fontChinese: "Songti SC" });
  assert.equal(byId.get("inherited").style.getPropertyValue("font-family"), "");
  assert.equal(byId.get("partial").style.getPropertyValue("font-family"), '"RosewashEnglish", "RosewashChinese", serif');
  assert.equal(byId.get("page-font").style.getPropertyValue("font-family"), '"RosewashEnglish", "RosewashChinese", "Page Font", serif');
});

test("math and monospace fonts target their own content without replacing prose", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "prose", tag: "p", fontFamily: "Georgia" },
    { id: "math", tag: "math", fontFamily: "math", children: [
      { tag: "mfrac", children: [{ id: "math-child", tag: "mi", fontFamily: "math" }] }
    ] },
    { id: "code", tag: "code", fontFamily: "Courier", children: [{ id: "code-child", fontFamily: "Courier" }] },
    { id: "pre", tag: "pre", fontFamily: "Courier", children: [{ id: "pre-child", fontFamily: "Courier" }] },
    { id: "kbd", tag: "kbd", fontFamily: "Courier" },
    { id: "samp", tag: "samp", fontFamily: "Courier" },
    { id: "computed-mono", fontFamily: '"Page Code", monospace' },
    { id: "computed-ui-mono", fontFamily: "ui-monospace, serif" },
    { id: "named-mono", fontFamily: '"Monospace Display", serif' }
  ] });
  const engine = core.createEngine({ document, window });
  const settings = { customFontsEnabled: true, fontMath: "STIX Two Math", fontMonospace: "Menlo" };
  engine.apply(settings);
  assert.equal(document.fonts.size, 8);
  assert.equal(byId.get("prose").style.getPropertyValue("font-family"), "");
  assert.equal(byId.get("named-mono").style.getPropertyValue("font-family"), "");
  for (const id of ["math", "math-child"]) {
    assert.equal(byId.get(id).style.getPropertyValue("font-family"), '"RosewashMath", math', id);
  }
  for (const id of ["code", "code-child", "pre", "pre-child", "kbd", "samp", "computed-mono", "computed-ui-mono"]) {
    const element = byId.get(id);
    assert.equal(element.style.getPropertyValue("font-family"), '"RosewashMonospace", ' + element._computed.fontFamily, id);
  }
  engine.apply({ ...settings, fontEnglish: "Arial", fontChinese: "Songti SC" });
  assert.equal(byId.get("prose").style.getPropertyValue("font-family"), '"RosewashEnglish", "RosewashChinese", Georgia');
  assert.equal(byId.get("math-child").style.getPropertyValue("font-family"), '"RosewashMath", math');
  assert.equal(byId.get("code-child").style.getPropertyValue("font-family"), '"RosewashMonospace", Courier');
});

test("math and monospace overrides preserve rendered formulas, editors, ignored content, and icons", async () => {
  const core = await loadCore();
  const protectedParents = [
    { className: "katex" }, { className: "MathJax" }, { tag: "mjx-container" },
    { tag: "svg" }, { className: "CodeMirror" }, { className: "cm-editor" },
    { className: "monaco-editor" }, { attrs: { contenteditable: "true" } },
    { attrs: { "data-rosewash-ignore": "" } }, { attrs: { role: "img" } }
  ];
  const { document, window, byId } = createMockDom({ tree: [
    ...protectedParents.map((spec, index) => ({ ...spec, children: [
      { id: "protected-code-" + index, tag: "code", fontFamily: "monospace" },
      { tag: "math", children: [{ id: "protected-math-" + index, tag: "mi", fontFamily: "math" }] }
    ] })),
    { id: "icon", tag: "code", fontFamily: '"Material Symbols Rounded", monospace' }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontEnglish: "Arial", fontChinese: "Songti SC", fontMath: "STIX Two Math", fontMonospace: "Menlo" });
  for (const [id, element] of byId) {
    assert.equal(element.style.getPropertyValue("font-family"), "", id);
  }
});

test("protected formula subtrees never read computed styles or write font overrides", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    // Keep the formula below a page shell, outside the bounded page-tone sample.
    { children: [{ className: "katex", children: [
      { id: "formula-text", tag: "span", fontFamily: "KaTeX_Main" },
      { id: "formula-math", tag: "math", children: [{ id: "formula-symbol", tag: "mi" }] }
    ] }] },
    { id: "native-math", tag: "math" },
    { id: "prose", tag: "p" }
  ] });
  const getComputedStyle = window.getComputedStyle;
  for (const id of ["formula-text", "formula-math", "formula-symbol"]) {
    byId.get(id).closest = () => assert.fail("Formula descendants must reuse their parent's skip decision");
  }
  window.getComputedStyle = (element) => {
    assert.equal(element.closest(".katex"), null, "KaTeX must be rejected before style reads");
    return getComputedStyle(element);
  };
  const engine = core.createEngine({ document, window });
  const settings = { customFontsEnabled: true, fontEnglish: "Arial", fontMath: "STIX Two Math" };
  engine.apply(settings);
  assert.ok(byId.get("native-math").style.getPropertyValue("font-family").includes("RosewashMath"));
  engine.refresh();
  window.flushFrames();
  engine.apply({ ...settings, appearance: "dark" });
  for (const id of ["formula-text", "formula-math", "formula-symbol"]) {
    const element = byId.get(id);
    assert.equal(element.style.getPropertyValue("font-family"), "", id);
    assert.equal(element.hasAttribute("data-rosewash-tinted"), false, id);
    assert.equal(element.hasAttribute("data-rosewash-style-overrides"), false, id);
  }
  engine.clear();
  assert.equal(byId.get("native-math").style.getPropertyValue("font-family"), "");
});

test("changing only math or monospace settings rescans the same theme and restores inline fonts", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "math", tag: "math", fontFamily: "Original Math" },
    { id: "code", tag: "code", fontFamily: "Original Code" }
  ] });
  for (const element of byId.values()) {
    element.style.setProperty("font-family", element._computed.fontFamily, "important");
  }
  const engine = core.createEngine({ document, window });
  let settings = { customFontsEnabled: true };
  engine.apply(settings);
  for (const [setting, family, name, id] of [
    ["fontMath", "RosewashMath", "STIX Two Math", "math"],
    ["fontMonospace", "RosewashMonospace", "Menlo", "code"]
  ]) {
    settings = { ...settings, [setting]: name };
    engine.apply(settings);
    const element = byId.get(id);
    assert.equal(element.style.getPropertyValue("font-family"), '"' + family + '", ' + element._computed.fontFamily);
    const originalFace = [...document.fonts].find((face) => face.family === family);
    settings = { ...settings, [setting]: name + " Alternate" };
    engine.apply(settings);
    assert.ok(!document.fonts.has(originalFace));
    assert.ok([...document.fonts].find((face) => face.family === family).source.startsWith('local("' + name + ' Alternate"),'));
  }
  for (const setting of ["fontMath", "fontMonospace"]) {
    settings = { ...settings, [setting]: "" };
    engine.apply(settings);
  }
  assert.equal(document.fonts.size, 0);
  for (const element of byId.values()) {
    assert.equal(element.style.getPropertyValue("font-family"), element._computed.fontFamily);
    assert.equal(element.style.getPropertyPriority("font-family"), "important");
  }
});

test("font names normalize and escape local font sources", async () => {
  const core = await loadCore();
  const normalized = core.plainSettings({ customFontsEnabled: "true", fontEnglish: "  Georgia\n ", fontChinese: 12 });
  assert.equal(normalized.customFontsEnabled, false);
  assert.equal(normalized.fontEnglish, "Georgia");
  assert.equal(normalized.fontChinese, "");
  assert.equal(core.plainSettings({ fontEnglish: "a".repeat(101) }).fontEnglish.length, 100);
  const { document, window } = createMockDom({ tree: [] });
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontEnglish: 'A"B\\C' });
  assert.equal([...document.fonts][0].source, 'local("A\\"B\\\\C"), local("A\\"B\\\\C Regular"), local("A\\"B\\\\C-Regular")');
});

test("engine preserves surface roles across repeated scans", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    trackInlineBackground: true,
    tree: [
      {
        id: "mid-surface",
        backgroundColor: "rgb(150, 150, 150)",
        color: "rgb(17, 17, 17)"
      }
    ]
  });
  const engine = core.createEngine({ document, window });
  const settings = {
    enabled: true,
    preset: "rose-pine",
    appearance: "light",
    disabledHosts: []
  };

  engine.apply(settings);
  assert.equal(
    byId.get("mid-surface").style.getPropertyValue("background-color"),
    core.PALETTES.dawn.overlay
  );

  engine.apply(settings);
  assert.equal(
    byId.get("mid-surface").style.getPropertyValue("background-color"),
    core.PALETTES.dawn.overlay
  );
});

test("late X avatar and preview backgrounds survive refresh, theme changes, and clear", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    href: "https://x.com/home",
    tree: [{ id: "avatar" }, { id: "preview" }]
  });
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  const backgrounds = [
    [byId.get("avatar"), 'url("https://pbs.twimg.com/profile_images/avatar.jpg")'],
    [byId.get("preview"), 'url("https://pbs.twimg.com/media/preview.jpg")']
  ];
  for (const [element, image] of backgrounds) {
    element.style.setProperty("background-image", image);
    element._computed.backgroundImage = image;
  }
  const assertImages = () => {
    for (const [element, image] of backgrounds) {
      assert.equal(element.style.getPropertyValue("background-image"), image);
      assert.equal(element.style.getPropertyPriority("background-image"), "");
    }
  };
  engine.refresh();
  window.flushFrames();
  assertImages();
  engine.apply({ appearance: "dark" });
  assertImages();
  engine.clear();
  assertImages();
});

test("monochrome formula images blend into the reading surface and restore on source changes", async () => {
  const core = await loadCore();
  const src = "https://example.org/render?latex=a%2Bb&fg=222222&bg=ffffff";
  const formula = { tag: "img", className: "latex", currentSrc: src };
  const { document, window, byId } = createMockDom({ tree: [
    { ...formula, id: "sum" },
    { ...formula, id: "negative", currentSrc: src.replace("222222&bg=ffffff", "ffffff&bg=000000") },
    { ...formula, id: "color", currentSrc: src.replace("222222", "0000ff") },
    { ...formula, id: "filtered", filter: "sepia(1)" },
    { ...formula, id: "photo", className: "" },
    { backgroundImage: 'url("sky.jpg")', children: [{ ...formula, id: "overlay" }] }
  ] });
  const engine = core.createEngine({ document, window });
  const style = (id, prop) => byId.get(id).style.getPropertyValue(prop);
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    assert.equal(style("sum", "mix-blend-mode"), appearance === "light" ? "multiply" : "screen");
    assert.equal(style("sum", "filter"), appearance === "light" ? "" : "invert(1)");
    assert.equal(style("negative", "filter"), appearance === "dark" ? "" : "invert(1)");
    for (const id of ["color", "filtered", "photo", "overlay"]) {
      assert.equal(style(id, "mix-blend-mode"), "");
      assert.equal(style(id, "filter"), "");
    }
  }
  const sum = byId.get("sum");
  sum.currentSrc = "https://example.org/plot.png";
  document.dispatchEvent({ type: "load", target: sum });
  window.flushFrames();
  assert.equal(style("sum", "filter"), "");
  assert.equal(style("sum", "mix-blend-mode"), "");
  engine.clear();
  assert.equal(style("negative", "mix-blend-mode"), "");
});

test("mixed image and gradient backgrounds survive tinting and refresh", async () => {
  const core = await loadCore();
  const image = 'linear-gradient(rgba(0, 0, 0, 0.3), transparent), url("hero.jpg")';
  const { document, window, byId } = createMockDom({ tree: [
    { id: "hero", backgroundImage: image, backgroundColor: "rgb(255, 255, 255)" },
    { id: "header", tag: "header", backgroundImage: image, backgroundColor: "rgb(0, 0, 0)" },
    { id: "gradient", backgroundImage: "linear-gradient(#fff, #000)" }
  ] });
  const engine = core.createEngine({ document, window });
  byId.get("hero").style.setProperty("background-image", image, "important");
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    engine.refresh();
    window.flushFrames();
    assert.equal(byId.get("hero").style.getPropertyValue("background-image"), image);
    assert.equal(byId.get("hero").style.getPropertyPriority("background-image"), "important");
    assert.equal(byId.get("header").style.getPropertyValue("background-image"), "");
    assert.equal(byId.get("gradient").style.getPropertyValue("background-image"), "none");
  }
  engine.clear();
  assert.equal(byId.get("hero").style.getPropertyValue("background-image"), image);
  assert.equal(byId.get("header").style.getPropertyValue("background-image"), "");
  assert.equal(byId.get("gradient").style.getPropertyValue("background-image"), "");
});

test("a reading column can fade a texture into paper without removing its image", async () => {
  const core = await loadCore();
  const texture = 'url("linen.png")';
  const image = `linear-gradient(45deg, rgba(32, 32, 32, 0.9) 20%, rgb(32, 32, 32)), ${texture}`;
  const column = { tag: "article", backgroundColor: "#202020", backgroundImage: image,
    rect: { width: 1200, height: 1400 }, children: [{ tag: "p", text: "Map key" }] };
  const { document, window, byId } = createMockDom({ tree: [
    { ...column, id: "guide" },
    { ...column, id: "art", backgroundImage: image.replace("0.9", "0.2") }
  ] });
  const engine = core.createEngine({ document, window });
  const style = byId.get("guide").style;
  engine.apply({ appearance: "light" });
  assert.equal(style.getPropertyValue("background-color"), core.PALETTES.dawn.base);
  assert.equal(style.getPropertyValue("background-image"),
    `linear-gradient(45deg, rgb(250 244 237 / 0.9) 20%, rgb(250 244 237 / 1)), ${texture}`);
  assert.equal(byId.get("art").style.getPropertyValue("background-image"), "");
  engine.clear();
  assert.equal(style.getPropertyValue("background-image"), "");
});

test("transparent text fields use the surrounding paper while opaque fields keep their colors", async () => {
  const core = await loadCore();
  const field = { tag: "input", type: "email", color: "#eee",
    pseudoStyles: { "::placeholder": { color: "rgba(240, 240, 240, 0.5)" } } };
  const { document, window, byId } = createMockDom({ tree: [
    { tag: "label", backgroundColor: "#222", children: [
      { ...field, id: "contact" }, { ...field, id: "native", backgroundColor: "#111" }
    ] }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  const paper = core.parseColor(byId.get("contact").parentElement.style.getPropertyValue("background-color"));
  for (const property of ["color", "--rosewash-placeholder"]) {
    const ink = core.parseColor(byId.get("contact").style.getPropertyValue(property));
    assert.ok(core.contrastRatio(ink, paper) >= 4.5);
    assert.equal(byId.get("native").style.getPropertyValue(property), "");
  }
  engine.apply({ appearance: "dark" });
  assert.equal(byId.get("contact").style.getPropertyValue("color"), "");
  engine.clear();
  assert.equal(byId.get("contact").style.getPropertyValue("--rosewash-placeholder"), "");
});

test("removes blurred shadows from tinted text but keeps sharp strokes and image lettering", async () => {
  const core = await loadCore();
  const halo = "rgba(0, 0, 0, 0.8) 0px 2px 6px";
  const stroke = "rgb(255, 255, 255) 0.5px 0px 0px";
  const { document, window, byId } = createMockDom({ tree: [
    { id: "label", tag: "strong", text: "Volume", textShadow: halo },
    { id: "number", tag: "span", text: "12", color: "rgb(255, 255, 255)", textShadow: halo + ", " + stroke },
    { id: "cover", tag: "h2", text: "Album", backgroundImage: 'url("cover.jpg")', textShadow: halo }
  ] });
  const engine = core.createEngine({ document, window });
  const shadow = (id) => byId.get(id).style.getPropertyValue("text-shadow");
  byId.get("label").style.setProperty("text-shadow", halo);
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    assert.equal(shadow("label"), "none");
    assert.equal(shadow("number"), "currentColor 0.5px 0px 0px");
    assert.equal(shadow("cover"), "");
  }
  engine.clear();
  assert.equal(shadow("label"), halo);
  assert.equal(shadow("number"), "");
});

test("keeps captions on images and themes adjacent gradients as pictures load or leave", async () => {
  const core = await loadCore();
  const gradient = "linear-gradient(transparent, rgba(0, 0, 0, 0.8))";
  const picture = { left: 40, top: 20, right: 280, bottom: 20, width: 240, height: 0 };
  const { document, window, byId } = createMockDom({ tree: [
    { tag: "figure", position: "relative", color: "#eee", children: [
      { id: "art", tag: "picture", children: [{ id: "preview", tag: "img", rect: picture }] },
      { id: "credit", tag: "small", position: "absolute", color: "#eee", text: "Photo credit",
        rect: { left: 50, top: 30, right: 170, bottom: 54, width: 120, height: 24 } },
      { tag: "div", children: [
        { id: "caption", tag: "figcaption", position: "absolute", backgroundImage: gradient,
          rect: { left: 52, top: 110, right: 268, bottom: 160, width: 216, height: 50 },
          children: [{ id: "title", tag: "a", color: "#fff" }] }
      ] },
      { id: "below", position: "absolute", backgroundImage: gradient,
        rect: { left: 40, top: 180, right: 280, bottom: 220, width: 240, height: 40 } }
    ] }
  ] });
  const engine = core.createEngine({ document, window });
  const art = byId.get("art");
  const container = art.parentElement;
  const caption = byId.get("caption");
  const title = byId.get("title");
  const below = byId.get("below");
  caption.style.setProperty("background-image", gradient);
  title.style.setProperty("color", "#fff");
  title.style.setProperty("text-shadow", "0 0 6px #000");
  engine.apply({ appearance: "light" });
  assert.equal(caption.style.getPropertyValue("background-image"), "none");
  assert.equal(title.style.getPropertyValue("color"), core.PALETTES.dawn.link);

  Object.assign(picture, { bottom: 170, height: 150 });
  document.dispatchEvent({ type: "load", target: byId.get("preview") });
  window.flushFrames();
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    assert.equal(caption.style.getPropertyValue("background-image"), gradient);
    assert.equal(caption.style.getPropertyValue("background-color"), "");
    assert.equal(title.style.getPropertyValue("color"), "#fff");
    assert.equal(title.style.getPropertyValue("text-shadow"), "0 0 6px #000");
    assert.equal(byId.get("credit").style.getPropertyValue("color"), "#eeeeee");
    assert.equal(below.style.getPropertyValue("background-image"), "none");
  }

  container.children.shift();
  window.deliverMutations([{ type: "childList", target: container, removedNodes: [art] }]);
  window.flushFrames();
  assert.equal(caption.style.getPropertyValue("background-image"), "none");
  assert.notEqual(title.style.getPropertyValue("color"), "#fff");
  engine.clear();
  assert.equal(caption.style.getPropertyValue("background-image"), gradient);
  assert.equal(title.style.getPropertyValue("color"), "#fff");
});

test("document paper tiles follow the palette and restore their authored background", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    bodyBackgroundColor: "rgb(243, 233, 217)",
    tree: [{ id: "heading", tag: "h1", color: "rgb(33, 28, 24)" }, { id: "artwork" }]
  });
  const tile = {
    backgroundImage: 'url("paper.webp")',
    backgroundRepeat: "repeat repeat",
    backgroundSize: "640px 640px"
  };
  const body = document.body;
  const heading = byId.get("heading");
  const artwork = byId.get("artwork");
  Object.assign(body._computed, tile);
  Object.assign(artwork._computed, tile);
  body.style.setProperty("background-image", tile.backgroundImage);

  const engine = core.createEngine({ document, window });
  for (const [appearance, palette] of [["dark", core.PALETTES.moon], ["light", core.PALETTES.dawn]]) {
    engine.apply({ appearance });
    engine.refresh();
    window.flushFrames();
    assert.equal(body.style.getPropertyValue("background-image"), "none");
    assert.equal(body.style.getPropertyValue("background-color"), palette.base);
    assert.equal(heading.style.getPropertyValue("color"), palette.text);
    assert.equal(artwork.style.getPropertyValue("background-image"), "");
  }
  engine.clear();
  assert.equal(body.style.getPropertyValue("background-image"), tile.backgroundImage);
  assert.equal(body.style.getPropertyPriority("background-image"), "");
  assert.equal(heading.style.getPropertyValue("color"), "");

  for (const background of [
    { backgroundSize: "cover" },
    { backgroundSize: "auto" },
    { backgroundRepeat: "repeat no-repeat" },
    { backgroundImage: `linear-gradient(transparent, #fff), ${tile.backgroundImage}` }
  ]) {
    Object.assign(body._computed, tile, background);
    body.style.setProperty("background-image", body._computed.backgroundImage);
    engine.apply({ appearance: "dark" });
    assert.equal(body.style.getPropertyValue("background-image"), body._computed.backgroundImage);
    engine.clear();
  }
});

test("row highlights preserve readable ink in both states and leave other layers alone", async () => {
  const core = await loadCore();
  const cssVars = {
    "--shelf-background-secondary": "#f6f4f2",
    "--shelf-border-secondary": "#d0cecb",
    "--badge-background-secondary": "#ff8800",
    "--hint-border-secondary": "rgba(0, 0, 0, 0.2)"
  };
  const { document, window, byId } = createMockDom({ tree: [
    { id: "shelf", tag: "li", position: "relative", isolation: "isolate", cssVars,
      pseudoStyles: { "::after": {
        content: '""', position: "absolute", zIndex: "-1", backgroundImage: "none",
        transitionProperty: "background-color, border-color"
      } },
      children: [{ tag: "small", id: "note", color: "#747474" }] },
    { id: "plain", position: "relative", isolation: "isolate", cssVars }
  ] });
  const engine = core.createEngine({ document, window });
  const style = byId.get("shelf").style;
  for (const appearance of ["dark", "light"]) {
    engine.apply({ appearance });
    const palette = core.PALETTES[`rose-pine-${appearance}`];
    assert.equal(style.getPropertyValue("--shelf-background-secondary"), palette.surface);
    assert.equal(style.getPropertyValue("--shelf-border-secondary"), palette.muted);
    const ink = core.parseColor(byId.get("note").style.getPropertyValue("color"));
    for (const paper of [palette.base, palette.surface]) {
      assert.ok(core.contrastRatio(ink, core.parseColor(paper)) >= 4.5);
    }
    assert.equal(style.getPropertyValue("--badge-background-secondary"), "");
    assert.equal(style.getPropertyValue("--hint-border-secondary"), "");
    assert.equal(byId.get("plain").style.getPropertyValue("--shelf-background-secondary"), "");
  }
  engine.clear();
  assert.equal(style.getPropertyValue("--shelf-background-secondary"), "");
  assert.equal(style.getPropertyValue("--shelf-border-secondary"), "");
});

test("root CSS variables restore their original value and priority", async () => {
  const core = await loadCore();
  const { document, window } = createMockDom({ rootCssVars: { "--background": "#ffffff" } });
  const style = document.documentElement.style;
  style.setProperty("--background", "#ffffff", "important");
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  engine.refresh();
  window.flushFrames();
  engine.apply({ appearance: "dark" });
  engine.clear();
  assert.equal(style.getPropertyValue("--background"), "#ffffff");
  assert.equal(style.getPropertyPriority("--background"), "important");
  assert.equal(style.getPropertyValue("--main-surface-primary"), "");
});

test("root CSS variable restoration preserves later page writes and removals", async () => {
  const core = await loadCore();
  for (const action of ["clear", "reapply", "refresh", "theme"]) {
    const { document, window } = createMockDom({ rootCssVars: { "--background": "#ffffff" } });
    const style = document.documentElement.style;
    style.setProperty("--background", "#ffffff");
    const engine = core.createEngine({ document, window });
    engine.apply({ appearance: "light" });
    style.setProperty("--background", "#111111", "important");
    if (action === "reapply") engine.apply({ appearance: "light" });
    if (action === "theme") engine.apply({ appearance: "dark" });
    if (action === "refresh") {
      engine.refresh();
      window.flushFrames();
    }
    engine.clear();
    assert.equal(style.getPropertyValue("--background"), "#111111", action);
    assert.equal(style.getPropertyPriority("--background"), "important", action);

    engine.apply({ appearance: "light" });
    style.removeProperty("--background");
    engine.clear();
    assert.equal(style.getPropertyValue("--background"), "");
  }
});

test("restoration preserves page updates and resamples them before tinting again", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "card", backgroundColor: "rgb(255, 255, 255)" }
  ] });
  const card = byId.get("card");
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  card.style.setProperty("background-color", "rgb(240, 240, 240)");
  card._computed.backgroundColor = "rgb(240, 240, 240)";
  engine.refresh();
  window.flushFrames();
  assert.equal(card.style.getPropertyValue("background-color"), core.PALETTES.dawn.surface);
  card.style.setProperty("color", "rgb(20, 30, 40)", "important");
  engine.clear();
  assert.equal(card.style.getPropertyValue("background-color"), "rgb(240, 240, 240)");
  assert.equal(card.style.getPropertyPriority("background-color"), "");
  assert.equal(card.style.getPropertyValue("color"), "rgb(20, 30, 40)");
  assert.equal(card.style.getPropertyPriority("color"), "important");
});

test("a new engine clears stale overrides while keeping late media styles", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{ id: "avatar" }] });
  const avatar = byId.get("avatar");
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  engine.disconnect();
  const image = 'url("https://pbs.twimg.com/profile_images/avatar.jpg")';
  avatar.style.setProperty("background-image", image);
  avatar._computed.backgroundImage = image;
  const nextEngine = core.createEngine({ document, window });
  nextEngine.apply({ appearance: "dark" });
  nextEngine.clear();
  assert.equal(avatar.style.getPropertyValue("background-image"), image);
  assert.equal(avatar.style.getPropertyValue("color"), "");
});

test("replacing an engine preserves original root tokens and later page writes", async () => {
  const core = await loadCore();
  for (const nextSettings of [{ enabled: false }, { appearance: "light" }]) {
    const dom = createMockDom({ rootCssVars: { "--background": "#ffffff", "--bg-secondary": "#eeeeee" } });
    const root = dom.document.documentElement;
    root.style.setProperty("--background", "#ffffff", "important");
    const first = core.createEngine(dom);
    first.apply({ appearance: "dark" });
    first.disconnect();
    root.style.setProperty("--bg-secondary", "#112233");
    const next = core.createEngine(dom);
    next.apply(nextSettings);
    next.clear();
    assert.equal(root.style.getPropertyValue("--background"), "#ffffff");
    assert.equal(root.style.getPropertyPriority("--background"), "important");
    assert.equal(root.style.getPropertyValue("--bg-secondary"), "#112233");
    assert.equal(root.style.getPropertyPriority("--bg-secondary"), "");
    assert.equal(root.style.getPropertyValue("--composer-surface-primary"), "");
    assert.equal(root.hasAttribute("data-rosewash-variable-overrides"), false);
  }
});

test("a paused engine avoids repeated document traversal on settings updates", async () => {
  const core = await loadCore();
  const dom = createMockDom({ tree: [{ tag: "p" }] });
  const engine = core.createEngine(dom);
  engine.apply({ appearance: "dark" });
  engine.apply({ enabled: false });
  dom.document.createNodeIterator = dom.document.querySelector = dom.document.querySelectorAll =
    () => assert.fail("paused settings must not scan the document");
  engine.apply({ enabled: false, appearance: "light" });
  assert.equal(engine.stats().tinted, 0);
});

test("a replacement engine tolerates incomplete recovery records", async () => {
  const core = await loadCore();
  for (const invalid of ['{"--background":', "null", "[]", '{"color":null}']) {
    const dom = createMockDom({ rootCssVars: { "--background": "#ffffff" }, tree: [{ id: "card" }] });
    const root = dom.document.documentElement;
    const card = dom.byId.get("card");
    const first = core.createEngine(dom);
    first.apply({ appearance: "dark" });
    first.disconnect();
    root.setAttribute("data-rosewash-variable-overrides", invalid);
    card.setAttribute("data-rosewash-style-overrides", invalid);
    root.style.setProperty("--background", "#112233");
    card.style.setProperty("color", "#abcdef");
    const next = core.createEngine(dom);
    assert.equal(next.apply({ enabled: false }).enabled, false);
    assert.equal(root.hasAttribute("data-rosewash-variable-overrides"), false);
    assert.equal(card.hasAttribute("data-rosewash-style-overrides"), false);
    assert.equal(root.style.getPropertyValue("--background"), "#112233");
    assert.equal(card.style.getPropertyValue("color"), "#abcdef");
    assert.equal(next.apply({ appearance: "light" }).theme, "rose-pine-light");
  }
});

test("late stylesheets and class changes repair existing gradient text without a page reload", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "title", tag: "span" }, { id: "unrelated", tag: "p" }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  const title = byId.get("title");
  Object.assign(title._computed, {
    color: "transparent", backgroundClip: "text",
    backgroundImage: "linear-gradient(#e879f9, #3b82f6)"
  });
  document.dispatchEvent({ type: "load", target: {
    tagName: "LINK", relList: { contains: (token) => token === "stylesheet" },
    sheet: { get cssRules() { throw new Error("cross-origin"); } }
  } });
  window.flushFrames();
  assert.equal(title.style.getPropertyValue("-webkit-text-fill-color"), "currentColor");

  Object.assign(title._computed, { color: "rgb(255, 255, 255)", backgroundClip: "border-box", backgroundImage: "none" });
  const readStyle = window.getComputedStyle;
  const readIds = [];
  window.getComputedStyle = (element) => { readIds.push(element.id); return readStyle(element); };
  window.deliverMutations([{ type: "attributes", attributeName: "class", target: title }]);
  window.flushFrames();
  assert.equal(title.style.getPropertyValue("-webkit-text-fill-color"), "");
  assert.equal(title.style.getPropertyValue("color"), core.PALETTES.dawn.text);
  assert.ok(!readIds.includes("unrelated"));
  engine.clear();
  assert.equal(title.style.getPropertyValue("color"), "");
});

test("picker selectors skip hashed and state classes and stop once unique", async () => {
  const core = await loadCore();
  const { all } = createMockDom({ tree: [{ tag: "main", children: [
    { tag: "div", className: "card css-1jxf684 is-active", children: [{ tag: "p" }, { tag: "p" }] },
    { tag: "div", className: "card r-bcqeeo" }
  ] }] });
  const target = all.filter((node) => node.tagName === "P")[1];
  const expected = "div.card:nth-of-type(1) > p:nth-of-type(2)";
  assert.equal(core.selectorForElement(target, (selector) => selector === expected ? 1 : 2), expected);
  target.parentElement.id = "comments";
  assert.equal(core.selectorForElement(target, (selector) => selector === "#comments > p:nth-of-type(2)" ? 1 : 2),
    "#comments > p:nth-of-type(2)");
  target.parentElement.id = "post-12345";
  assert.equal(core.selectorForElement(target, (selector) => selector === expected ? 1 : 2), expected);
});

test("ignored element edits merge per site with picker saves made elsewhere", async () => {
  const core = await loadCore();
  const baseline = core.plainSettings({ ignoredElements: { "a.com": ["#ad", "#nav"], "b.com": ["#x"] } });
  const latest = core.addIgnoredSelector("a.com", "#popup", baseline);
  const edited = core.clearIgnoredSelectors("b.com", { ...baseline, ignoredElements: { ...baseline.ignoredElements, "a.com": ["#nav"] } });
  assert.deepEqual(plain(core.mergeSettingsEdits(latest, baseline, edited).ignoredElements), { "a.com": ["#nav", "#popup"] });
});

test("storage keeps one item per site's picker rules and writes only changed keys", async () => {
  const core = await loadCore();
  const raw = { mode: "moon", enabled: true, ignoredElements: { "a.com": ["#ad"] }, "ignored:b.com": ["#x"] };
  const settings = core.plainSettings(raw);
  assert.deepEqual(plain(settings.ignoredElements), { "a.com": ["#ad"], "b.com": ["#x"] });
  const migrated = core.storageChanges(raw, settings);
  assert.deepEqual(plain(migrated.set["ignored:a.com"]), ["#ad"]);
  assert.equal("ignored:b.com" in migrated.set, false);
  assert.deepEqual(plain(migrated.remove), ["mode", "ignoredElements"]);
  const stored = { enabled: true, "ignored:b.com": ["#x"], ...plain(migrated.set) };
  assert.deepEqual(plain(core.storageChanges(stored, settings)), { set: {}, remove: [] });
  const cleared = core.storageChanges(stored, core.clearIgnoredSelectors("b.com", settings));
  assert.deepEqual(plain(cleared), { set: {}, remove: ["ignored:b.com"] });
  assert.equal(core.isSettingsStorageKey("ignored:b.com"), true);
  assert.equal(core.isSettingsStorageKey("unrelated"), false);
});

test("picker rules restore ignored elements with their contents and leave them untouched", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "broken", backgroundColor: "rgb(255, 255, 255)", attrs: { "data-broken": "" }, children: [
      { id: "inner", backgroundColor: "rgb(255, 255, 255)" }
    ] },
    { id: "other", backgroundColor: "rgb(255, 255, 255)" }
  ] });
  const engine = core.createEngine({ document, window });
  const fill = (id) => byId.get(id).style.getPropertyValue("background-color");
  engine.apply({ appearance: "light" });
  assert.ok(fill("broken") && fill("inner"));
  engine.apply({ appearance: "light", ignoredElements: { "example.com": ["[data-broken]", "a:::bad"] } });
  assert.equal(fill("broken"), "");
  assert.equal(fill("inner"), "");
  assert.equal(byId.get("inner").hasAttribute("data-rosewash-tinted"), false);
  assert.ok(fill("other"));
  // theme.css reads this mark to leave the matched root and its contents alone.
  assert.equal(byId.get("broken").hasAttribute("data-rosewash-ignored"), true);
  assert.equal(byId.get("inner").hasAttribute("data-rosewash-ignored"), false);
  window.deliverMutations([{ type: "attributes", attributeName: "class", target: byId.get("broken") }]);
  window.flushFrames();
  assert.equal(fill("inner"), "");
  engine.apply({ appearance: "light" });
  assert.equal(byId.get("broken").hasAttribute("data-rosewash-ignored"), false);
});

test("already-tinted subtrees restore when moved into an excluded container", async () => {
  const core = await loadCore();
  const dom = createMockDom({ tree: [
    { id: "card", backgroundColor: "#ffffff", children: [{ id: "label" }] },
    { id: "excluded", attrs: { "data-excluded": "" } }
  ] });
  const engine = core.createEngine(dom);
  engine.apply({ appearance: "dark", ignoredElements: { "example.com": ["[data-excluded]"] } });
  const card = dom.byId.get("card");
  const label = dom.byId.get("label");
  const excluded = dom.byId.get("excluded");
  const move = (destination) => {
    const source = card.parentElement;
    source.children.splice(source.children.indexOf(card), 1);
    destination.children.push(card);
    card.parentElement = destination;
    dom.window.deliverMutations([
      { type: "childList", target: source, removedNodes: [card], addedNodes: [] },
      { type: "childList", target: destination, removedNodes: [], addedNodes: [card] }
    ]);
    dom.window.flushAllFrames();
  };
  assert.ok(card.hasAttribute("data-rosewash-tinted"));
  assert.ok(label.hasAttribute("data-rosewash-tinted"));
  move(excluded);
  assert.equal(card.style.getPropertyValue("background-color"), "");
  assert.equal(label.style.getPropertyValue("color"), "");
  move(dom.document.body);
  assert.ok(card.hasAttribute("data-rosewash-tinted"));
  assert.ok(label.hasAttribute("data-rosewash-tinted"));
});

test("scoped picker rules distinguish the document, nested shadow roots, and sibling hosts", async () => {
  const core = await loadCore();
  const target = { id: "target", attrs: { target: "" } };
  const { document, window, byId } = createMockDom({ tree: [
    target, { id: "first", attrs: { selected: "" } }, { id: "second" }
  ] });
  window.top = window;
  function attach(host, spec) {
    const child = createMockDom({ tree: [spec] }).byId.get(spec.id);
    const shadow = { host, children: [child], addEventListener() {}, removeEventListener() {},
      querySelectorAll: (s) => s === "*" || child.matches(s) ? [child] : [] };
    Object.assign(child, { parentElement: null, parentNode: shadow });
    host.shadowRoot = shadow;
    return child;
  }
  const attachNested = (host) => attach(attach(host, { id: "nested", attrs: { nested: "" } }), target);
  const elements = [byId.get("target"), attachNested(byId.get("first")), attachNested(byId.get("second"))];
  const engine = core.createEngine({ document, window });
  function check(rule, expected) {
    engine.apply({ ignoredElements: { "example.com": [rule] } });
    assert.deepEqual(elements.map((element) => element.hasAttribute("data-rosewash-ignored")), expected);
    assert.deepEqual(elements.map((element) => !element.hasAttribute("data-rosewash-tinted")), expected);
  }
  check("pick: [selected] >>> [nested] >>> [target]", [false, true, false]);
  check("pick: [target]", [true, false, false]);
  check("[target]", [true, true, true]); // Existing rules retain their original scope.
  window.top = {}; // A picker in the top document cannot select a node in another frame.
  check("pick: [target]", [false, false, false]);
});

test("image dimming applies only to dark tinted palettes", async () => {
  const core = await loadCore();
  const { document, window } = createMockDom({});
  const root = document.documentElement;
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "dark", dimImages: true, imageBrightness: 70 });
  assert.equal(root.hasAttribute("data-rosewash-dim"), true);
  assert.equal(root.style.getPropertyValue("--rosewash-image-brightness"), "0.7");
  for (const settings of [{ appearance: "light" }, { appearance: "dark", presetDark: "dark" }, { appearance: "dark", dimImages: false }]) {
    engine.apply({ dimImages: true, ...settings });
    assert.equal(root.hasAttribute("data-rosewash-dim"), false, JSON.stringify(settings));
  }
  engine.apply({ appearance: "dark", dimImages: true });
  engine.clear();
  assert.equal(root.hasAttribute("data-rosewash-dim"), false);
  assert.equal(root.style.getPropertyValue("--rosewash-image-brightness"), "");
});

test("a video's rendered player preserves overlays and controls while adjacent content is themed", async () => {
  const core = await loadCore();
  const box = { left: 0, top: 0, width: 640, height: 360 };
  const frame = { left: 0, top: 0, width: 0, height: 0 };
  const gradient = "linear-gradient(transparent, rgba(0, 0, 0, 0.7))";
  const { document, window, byId } = createMockDom({ tree: [
    { id: "article", tag: "article", rect: box, children: [
      { id: "player", rect: box, children: [
        { rect: { ...box, height: 0 }, children: [{ tag: "video", rect: frame }] },
        { id: "overlay", backgroundImage: gradient },
        { id: "control", tag: "button", color: "rgb(255, 255, 255)" }
      ] },
      { id: "caption", tag: "p", backgroundColor: "rgb(255, 255, 255)" }
    ] }
  ] });
  const engine = core.createEngine({ document, window });
  const player = byId.get("player");
  const overlay = byId.get("overlay");
  const control = byId.get("control");
  const marker = "data-rosewash-player";
  overlay.style.setProperty("background-image", gradient);
  engine.apply({ appearance: "light" });
  assert.equal(overlay.style.getPropertyValue("background-image"), "none");

  // Once the letterboxed video lays out, restore the controls already tinted.
  Object.assign(frame, { left: 140, top: -1, width: 360, height: 362 });
  window.deliverResize();
  window.flushFrames();
  assert.equal(player.hasAttribute(marker), true);
  assert.equal(byId.get("article").hasAttribute(marker), false);
  assert.equal(overlay.style.getPropertyValue("background-image"), gradient);
  assert.equal(control.style.getPropertyValue("color"), "");
  assert.ok(byId.get("caption").hasAttribute("data-rosewash-tinted"));

  engine.apply({ appearance: "dark" });
  assert.equal(player.hasAttribute(marker), true);
  assert.equal(overlay.style.getPropertyValue("background-image"), gradient);
  engine.clear();
  assert.equal(player.hasAttribute(marker), false);
});

test("large scans continue across frames and keep previous tints until each slice repaints", async () => {
  const core = await loadCore();
  const tree = Array.from({ length: 2050 }, (_, index) => ({ id: `card-${index}`, backgroundColor: "rgb(255, 255, 255)" }));
  const { document, window, byId } = createMockDom({ tree });
  let now = 0;
  window.performance = { now: () => (now += 10) };
  const engine = core.createEngine({ document, window });
  const last = byId.get("card-2049");
  const lastClosest = last.closest;
  let visitedLast = false;
  last.closest = (selector) => { visitedLast = true; return lastClosest(selector); };
  const fill = (id) => byId.get(id).style.getPropertyValue("background-color");
  engine.apply({ appearance: "light" });
  assert.ok(fill("card-0"));
  assert.equal(fill("card-2049"), "");
  assert.equal(visitedLast, false, "enumeration and eligibility checks also yield");
  window.flushAllFrames();
  const tinted = fill("card-2049");
  assert.ok(tinted);

  engine.refresh();
  window.flushFrames();
  assert.equal(fill("card-2049"), tinted);
  window.deliverMutations([{ type: "attributes", attributeName: "class", target: last }]);
  window.flushFrames();
  assert.equal(fill("card-2049"), tinted, "queued mutation root stays tinted while earlier work drains");
  window.flushAllFrames();
  assert.equal(fill("card-2049"), tinted);
  assert.equal(byId.get("card-2049").getAttribute("data-rosewash-tinted"), "rose-pine-light");
});

test("protected formula nodes do not delay text behind them in the scan queue", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { className: "katex", children: Array.from({ length: 1000 }, () => ({ tag: "span" })) },
    { id: "text-after-formula", tag: "p" }
  ] });
  let now = 0;
  const readStyle = window.getComputedStyle;
  window.getComputedStyle = (element) => { now += 0.5; return readStyle(element); };
  window.performance = { now: () => now };
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontEnglish: "Georgia" });
  assert.ok(byId.get("text-after-formula").style.getPropertyValue("font-family").includes("RosewashEnglish"));
});

test("newly protected subtrees still restore their previous overrides", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "formula", children: [{ id: "symbol", tag: "span" }] }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontEnglish: "Georgia" });
  assert.ok(byId.get("symbol").hasAttribute("data-rosewash-tinted"));
  byId.get("formula").setAttribute("class", "katex");
  window.deliverMutations([{ type: "attributes", attributeName: "class", target: byId.get("formula") }]);
  window.flushFrames();
  assert.equal(byId.get("symbol").hasAttribute("data-rosewash-tinted"), false);
  assert.equal(byId.get("symbol").style.getPropertyValue("font-family"), "");
  assert.equal(byId.get("symbol").style.getPropertyValue("color"), "");
});

test("skip caching preserves a selected native math font inside highlighted content", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { className: "hljs", children: [
      { tag: "span", children: [{ id: "math-symbol", tag: "math", fontFamily: "math" }] }
    ] }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ customFontsEnabled: true, fontMath: "STIX Two Math" });
  assert.equal(byId.get("math-symbol").style.getPropertyValue("font-family"), '"RosewashMath", math');
});

test("open shadow roots are tinted, observed, counted, and restored", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{ id: "host", tag: "x-card", className: "katex" }] });
  const inner = createMockDom({ tree: [{ id: "inner", backgroundColor: "rgb(255, 255, 255)", color: "rgb(0, 0, 0)" }] }).byId.get("inner");
  const host = byId.get("host");
  const shadow = {
    host,
    children: [inner],
    querySelectorAll: (selector) => selector === "*" ? [inner] : [inner].filter((node) => node.matches(selector)),
    addEventListener() {},
    removeEventListener() {}
  };
  Object.assign(inner, { parentElement: null, parentNode: shadow });
  host.shadowRoot = shadow;
  const observed = [];
  window.MutationObserver = class {
    observe(target) { observed.push(target); }
    disconnect() {}
  };
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  assert.ok(inner.style.getPropertyValue("background-color"));
  assert.equal(inner.style.getPropertyValue("color"), core.PALETTES.dawn.text);
  assert.ok(observed.includes(shadow));
  assert.ok(engine.stats().tinted >= 1);
  engine.clear();
  assert.equal(inner.style.getPropertyValue("background-color"), "");
  assert.equal(inner.hasAttribute("data-rosewash-tinted"), false);
});

test("injected styles refresh only existing elements their color rules select", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "card", backgroundColor: "rgb(255, 255, 255)" },
    { id: "other", backgroundColor: "rgb(255, 255, 255)" },
    { id: "styles", tag: "style" }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  const queryAll = document.querySelectorAll;
  document.querySelectorAll = (selector) => selector === ".card" ? [byId.get("card")] : queryAll(selector);
  const readStyle = window.getComputedStyle;
  const readIds = [];
  window.getComputedStyle = (element) => { readIds.push(element.id); return readStyle(element); };
  const styles = byId.get("styles");
  const inject = (rules) => {
    styles.sheet = { ownerNode: { getRootNode: () => document }, cssRules: rules };
    window.deliverMutations([{ type: "childList", target: document.body, addedNodes: [styles] }]);
    window.flushFrames();
  };

  inject([{ selectorText: ".card", style: ["will-change"] }]);
  assert.ok(!readIds.includes("card"));

  inject([{
    selectorText: ".unused-slider",
    get style() { assert.fail("Unused declarations must not be parsed"); }
  }]);
  assert.ok(!readIds.includes("card"));

  inject([{ cssRules: [{ selectorText: ".card", style: ["background-color"] }] }]);
  assert.ok(readIds.includes("card"));
  assert.ok(!readIds.includes("other"));
});

test("page completion and injected style updates coalesce, and disabling cancels pending repair", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [
    { id: "title", tag: "span" }, { id: "styles", tag: "style" }
  ] });
  const engine = core.createEngine({ document, window });
  engine.apply({ appearance: "light" });
  Object.assign(byId.get("title")._computed, {
    color: "transparent", backgroundClip: "text", backgroundImage: "linear-gradient(#fff, #000)"
  });
  engine.refresh();
  window.deliverMutations([{ type: "characterData", target: { nodeType: 3, parentElement: byId.get("styles") } }]);
  window.flushFrames();
  assert.equal(byId.get("title").style.getPropertyValue("-webkit-text-fill-color"), "currentColor");
  engine.refresh();
  engine.clear();
  window.flushFrames();
  assert.equal(byId.get("title").style.getPropertyValue("color"), "");
  engine.apply({ presetLight: "light", appearance: "light", colorOverridesEnabled: false });
  engine.refresh();
  window.flushFrames();
  assert.equal(byId.get("title").style.getPropertyValue("color"), "");
});

test("engine skips full scan when the resolved theme is unchanged", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    tree: [
      {
        id: "card",
        backgroundColor: "rgb(255, 255, 255)",
        color: "rgb(17, 17, 17)"
      }
    ]
  });
  const engine = core.createEngine({ document, window });
  const settings = {
    enabled: true,
    preset: "rose-pine",
    appearance: "light",
    disabledHosts: []
  };
  const readStyle = window.getComputedStyle;
  let reads = 0;
  window.getComputedStyle = (element) => {
    reads += 1;
    return readStyle(element);
  };

  engine.apply(settings);
  const first = reads;
  reads = 0;
  engine.apply(settings);

  assert.ok(first > 1);
  assert.equal(reads, 1);
  assert.equal(
    byId.get("card").style.getPropertyValue("background-color"),
    core.PALETTES.dawn.base
  );

  engine.apply({ ...settings, appearance: "dark" });
  assert.equal(
    byId.get("card").style.getPropertyValue("background-color"),
    core.PALETTES.moon.base
  );
});

test("engine tints colored and near-white page chrome to base with forced text", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    tree: [
      {
        id: "site-header",
        tag: "header",
        className: "site-header",
        backgroundColor: "rgb(179, 27, 27)",
        color: "rgb(255, 255, 255)",
        children: [
          {
            id: "header-link",
            tag: "a",
            backgroundColor: "rgba(0, 0, 0, 0)",
            color: "rgb(255, 255, 255)"
          }
        ]
      },
      {
        id: "zhihu-header",
        tag: "div",
        className: "AppHeader",
        backgroundColor: "rgb(255, 255, 255)",
        color: "rgb(18, 18, 18)",
        children: [
          {
            id: "zhihu-title",
            tag: "span",
            backgroundColor: "rgba(0, 0, 0, 0)",
            color: "rgb(18, 18, 18)"
          }
        ]
      },
      {
        id: "article-header",
        tag: "main",
        backgroundColor: "rgb(255, 255, 255)",
        color: "rgb(17, 17, 17)",
        children: [
          {
            id: "inner-header",
            tag: "header",
            backgroundColor: "rgb(0, 102, 204)",
            color: "rgb(255, 255, 255)"
          }
        ]
      }
    ]
  });

  const engine = core.createEngine({ document, window });
  const result = engine.apply({ enabled: true, preset: "rose-pine", appearance: "light", disabledHosts: [] });
  assert.equal(result.enabled, true);
  assert.equal(result.theme, "rose-pine-light");

  const palette = core.PALETTES.dawn;
  assert.equal(byId.get("site-header").style.getPropertyValue("background-color"), palette.base);
  assert.equal(byId.get("site-header").style.getPropertyPriority("background-color"), "important");
  assert.equal(byId.get("site-header").style.getPropertyValue("color"), palette.text);
  assert.equal(byId.get("site-header").style.getPropertyPriority("color"), "important");
  assert.equal(byId.get("header-link").style.getPropertyValue("color"), palette.link);
  assert.equal(byId.get("header-link").style.getPropertyPriority("color"), "important");

  assert.equal(byId.get("zhihu-header").style.getPropertyValue("background-color"), palette.base);
  assert.equal(byId.get("zhihu-header").style.getPropertyPriority("background-color"), "important");
  assert.equal(byId.get("zhihu-header").style.getPropertyValue("color"), palette.text);
  assert.equal(byId.get("zhihu-title").style.getPropertyPriority("color"), "important");

  // Colored content headers receive an accent and readable text together.
  const innerHeader = byId.get("inner-header");
  const innerFill = innerHeader.style.getPropertyValue("background-color");
  assert.equal(innerFill, core.chromaticSurfaceFor(core.parseColor("#0066cc"), palette, false));
  assert.ok(core.contrastRatio(core.parseColor(innerHeader.style.getPropertyValue("color")), core.parseColor(innerFill)) >= 4.5);
  assert.equal(innerHeader.hasAttribute("data-rosewash-kept"), false);
  assert.equal(byId.get("article-header").style.getPropertyValue("background-color"), palette.base);

  engine.clear();
  assert.equal(byId.get("site-header").style.getPropertyValue("background-color"), "");
  assert.equal(byId.get("site-header").style.getPropertyValue("color"), "");
  assert.equal(byId.get("zhihu-header").style.getPropertyValue("background-color"), "");
});

test("Dot composer fades use the page canvas while other gradients retain their surface", async () => {
  const core = await loadCore();
  const gradient = "linear-gradient(to top, rgb(255, 255, 255), transparent)";
  const { document, window, byId } = createMockDom({ tree: [{
    className: "messaging-root", children: [{
      tag: "main", children: [{
        className: "conversation-footer", children: [
          { id: "fade", className: "background-newhash pointer-events-none absolute from-surface", backgroundImage: gradient },
          { id: "control", className: "from-surface", backgroundImage: gradient }
        ]
      }]
    }]
  }, { id: "content-gradient", className: "pointer-events-none from-surface", backgroundImage: gradient }] });
  const engine = core.createEngine({ document, window });
  for (const appearance of ["light", "dark", "light"]) {
    engine.apply({ appearance });
    const palette = core.PALETTES[`rose-pine-${appearance}`];
    assert.equal(byId.get("fade").style.getPropertyValue("background-color"), palette.base);
    assert.equal(byId.get("fade").style.getPropertyValue("background-image"), "none");
    assert.equal(byId.get("control").style.getPropertyValue("background-color"), palette.surface);
    assert.equal(byId.get("content-gradient").style.getPropertyValue("background-color"), palette.surface);
    engine.refresh();
    window.flushFrames();
    assert.equal(byId.get("fade").style.getPropertyValue("background-color"), palette.base);
  }
  engine.clear();
  assert.equal(byId.get("fade").style.getPropertyValue("background-color"), "");
  assert.equal(byId.get("fade").style.getPropertyValue("background-image"), "");
});

test("engine covers sRGB mixed header surfaces across theme changes and restores them", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({ tree: [{
    id: "mixed-header", tag: "header",
    backgroundColor: "color(srgb 0.956863 0.945098 0.917647 / 0.92)",
    color: "color(srgb 0.1 0.1 0.1)",
    children: [{ id: "brand", tag: "span", color: "color(srgb 0.1 0.1 0.1)" }]
  }] });
  const engine = core.createEngine({ document, window });
  const header = byId.get("mixed-header");
  header.style.setProperty("background-color", "color(srgb 1 1 1 / 0.92)");
  for (const appearance of ["dark", "light", "dark"]) {
    engine.apply({ appearance });
    const palette = core.PALETTES[`rose-pine-${appearance}`];
    assert.equal(header.style.getPropertyValue("background-color"), palette.base);
    assert.equal(header.style.getPropertyPriority("background-color"), "important");
    assert.equal(byId.get("brand").style.getPropertyValue("color"), palette.text);
    engine.refresh();
    window.flushFrames();
    assert.equal(header.style.getPropertyValue("background-color"), palette.base);
  }
  engine.clear();
  assert.equal(header.style.getPropertyValue("background-color"), "color(srgb 1 1 1 / 0.92)");
  assert.equal(header.style.getPropertyPriority("background-color"), "");
  assert.equal(byId.get("brand").style.getPropertyValue("color"), "");
});

test("engine rebuilds page chrome membership after restore", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    tree: [
      {
        id: "site-header",
        tag: "header",
        backgroundColor: "rgb(179, 27, 27)",
        color: "rgb(255, 255, 255)",
        children: [
          {
            id: "header-text",
            tag: "span",
            backgroundColor: "rgba(0, 0, 0, 0)",
            color: "rgb(255, 255, 255)"
          }
        ]
      }
    ]
  });

  const engine = core.createEngine({ document, window });
  engine.apply({ enabled: true, preset: "rose-pine", appearance: "light", disabledHosts: [] });
  engine.clear();

  byId.get("site-header")._computed.backgroundColor = "rgba(0, 0, 0, 0)";
  byId.get("site-header")._computed.color = "rgb(17, 17, 17)";
  engine.apply({ enabled: true, preset: "rose-pine", appearance: "light", disabledHosts: [] });

  // Transparent non-shell headers are no longer forced as page chrome.
  assert.equal(byId.get("site-header").style.getPropertyValue("background-color"), "");
  // Full-cover still remaps descendant text (with !important against SPA CSS).
  assert.equal(
    byId.get("header-text").style.getPropertyValue("color"),
    core.PALETTES.dawn.text
  );
  assert.equal(byId.get("header-text").style.getPropertyPriority("color"), "important");
});

test("the root paints default paper without covering artwork below a transparent body", async () => {
  const core = await loadCore();
  const { document, window } = createMockDom({
    htmlBackgroundColor: "rgba(0, 0, 0, 0)",
    bodyBackgroundColor: "rgba(0, 0, 0, 0)",
    bodyColor: "rgb(0, 0, 0)",
    tree: [
      {
        id: "fixed",
        tag: "div",
        backgroundColor: "rgba(0, 0, 0, 0)",
        color: "rgb(0, 0, 0)",
        children: [
          {
            id: "nav-link",
            tag: "a",
            backgroundColor: "rgba(0, 0, 0, 0)",
            color: "rgb(48, 48, 160)"
          }
        ]
      },
      {
        id: "content",
        tag: "div",
        backgroundColor: "rgba(0, 0, 0, 0)",
        color: "rgb(0, 0, 0)",
        children: [
          {
            id: "heading",
            tag: "h1",
            backgroundColor: "rgba(0, 0, 0, 0)",
            color: "rgb(0, 0, 0)"
          }
        ]
      }
    ]
  });

  const engine = core.createEngine({ document, window });
  const result = engine.apply({ enabled: true, preset: "rose-pine", appearance: "light", disabledHosts: [] });
  assert.equal(result.enabled, true);
  assert.equal(result.theme, "rose-pine-light");

  const palette = core.PALETTES.dawn;
  assert.equal(document.documentElement.style.getPropertyValue("background-color"), palette.base);
  assert.equal(document.body.style.getPropertyValue("background-color"), "");
  // The root alone paints the default canvas.
  assert.equal(document.body.children[0].style.getPropertyValue("background-color"), "");
  assert.equal(document.body.children[1].style.getPropertyValue("background-color"), "");
});

test("engine paints transparent known chrome shells with important base fill", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    tree: [
      {
        id: "lean-bar",
        tag: "header",
        className: "LeanAppHeaderBar",
        role: "banner",
        backgroundColor: "rgba(0, 0, 0, 0)",
        color: "rgb(18, 18, 18)",
        children: [
          {
            id: "lean-fill",
            tag: "div",
            backgroundColor: "rgb(255, 255, 255)",
            color: "rgb(18, 18, 18)"
          }
        ]
      }
    ]
  });

  const engine = core.createEngine({ document, window });
  engine.apply({ enabled: true, preset: "rose-pine", appearance: "light", disabledHosts: [] });
  const palette = core.PALETTES.dawn;

  assert.equal(byId.get("lean-bar").style.getPropertyValue("background-color"), palette.base);
  assert.equal(byId.get("lean-bar").style.getPropertyPriority("background-color"), "important");
  assert.equal(byId.get("lean-bar").style.getPropertyPriority("background-image"), "important");
  assert.equal(byId.get("lean-fill").style.getPropertyValue("color"), palette.text);
});

test("engine covers cool paper and dark shells in both themes", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    htmlBackgroundColor: "rgb(238, 242, 246)",
    bodyBackgroundColor: "rgb(238, 242, 246)",
    bodyColor: "rgb(22, 30, 27)",
    rootCssVars: {
      "--ground": "rgb(238, 242, 246)",
      "--ink": "rgb(22, 30, 27)"
    },
    tree: [
      {
        id: "card",
        tag: "main",
        backgroundColor: "rgb(10, 12, 16)",
        color: "rgb(229, 231, 234)",
        children: [
          {
            id: "title",
            tag: "h1",
            backgroundColor: "rgba(0, 0, 0, 0)",
            color: "rgb(229, 231, 234)"
          }
        ]
      }
    ]
  });

  const engine = core.createEngine({ document, window });
  const dawn = core.PALETTES.dawn;
  const moon = core.PALETTES.moon;

  let result = engine.apply({ enabled: true, preset: "rose-pine", appearance: "light", disabledHosts: [] });
  assert.equal(result.theme, "rose-pine-light");
  assert.equal(document.documentElement.style.getPropertyValue("background-color"), dawn.base);
  assert.equal(document.body.style.getPropertyValue("background-color"), dawn.base);
  assert.equal(document.body.style.getPropertyValue("color"), dawn.text);
  assert.equal(byId.get("card").style.getPropertyValue("background-color"), dawn.surface);
  assert.equal(byId.get("title").style.getPropertyValue("color"), dawn.text);
  assert.equal(document.documentElement.style.getPropertyValue("--ground"), dawn.base);
  assert.equal(document.documentElement.style.getPropertyValue("--ink"), dawn.text);

  result = engine.apply({ enabled: true, preset: "rose-pine", appearance: "dark", disabledHosts: [] });
  assert.equal(result.theme, "rose-pine-dark");
  assert.equal(document.documentElement.style.getPropertyValue("background-color"), moon.base);
  assert.equal(byId.get("card").style.getPropertyValue("background-color"), moon.surface);
  assert.equal(byId.get("title").style.getPropertyValue("color"), moon.text);
  assert.equal(document.documentElement.style.getPropertyValue("--ground"), moon.base);
  assert.equal(document.documentElement.style.getPropertyValue("--ink"), moon.text);
  assert.equal(document.documentElement.style.getPropertyPriority("--ground"), "important");
  assert.equal(document.documentElement.style.getPropertyPriority("--ink"), "important");
});

test("engine remaps ChatGPT dark surface tokens with !important for footer fades", async () => {
  const core = await loadCore();
  const { document, window } = createMockDom({
    htmlBackgroundColor: "rgb(33, 33, 33)",
    bodyBackgroundColor: "rgb(33, 33, 33)",
    bodyColor: "rgb(236, 236, 236)",
    prefersDark: true,
    rootCssVars: {
      "--main-surface-primary": "#212121",
      "--composer-surface-primary": "#303030",
      "--bg-primary": "#212121",
      "--sidebar-surface-primary": "#171717",
      "--component-sidebar-bg": "#171717"
    },
    tree: []
  });

  const engine = core.createEngine({ document, window });
  const moon = core.PALETTES.moon;
  const result = engine.apply({ enabled: true, preset: "rose-pine", appearance: "dark", disabledHosts: [] });
  assert.equal(result.theme, "rose-pine-dark");

  const rootStyle = document.documentElement.style;
  assert.equal(rootStyle.getPropertyValue("--main-surface-primary"), moon.base);
  assert.equal(rootStyle.getPropertyPriority("--main-surface-primary"), "important");
  assert.equal(rootStyle.getPropertyValue("--composer-surface-primary"), moon.surface);
  assert.equal(rootStyle.getPropertyPriority("--composer-surface-primary"), "important");
  assert.equal(rootStyle.getPropertyValue("--bg-primary"), moon.base);
  assert.equal(rootStyle.getPropertyPriority("--bg-primary"), "important");
  assert.equal(rootStyle.getPropertyValue("--sidebar-surface-primary"), moon.base);
  assert.equal(rootStyle.getPropertyPriority("--sidebar-surface-primary"), "important");

  engine.clear();
  assert.equal(rootStyle.getPropertyValue("--main-surface-primary"), "");
  assert.equal(rootStyle.getPropertyValue("--composer-surface-primary"), "");
});

test("engine adapts nested Substack-like dark publication shells in Dawn", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    htmlBackgroundColor: "rgb(23, 23, 23)",
    htmlColor: "rgb(0, 0, 0)",
    bodyBackgroundColor: "rgba(0, 0, 0, 0)",
    bodyColor: "rgb(54, 55, 55)",
    prefersDark: false,
    rootCssVars: {
      "--web_bg_color": "#171717",
      "--theme_bg_is_dark": "1",
      "--print_on_web_bg_color": "#ffffff"
    },
    tree: [
      {
        id: "entry",
        tag: "div",
        backgroundColor: "rgba(0, 0, 0, 0)",
        color: "rgb(54, 55, 55)",
        children: [
          {
            id: "main",
            tag: "div",
            className: "main typography use-theme-bg",
            backgroundColor: "rgb(23, 23, 23)",
            color: "rgb(255, 255, 255)",
            children: [
              {
                id: "panel",
                tag: "div",
                className: "panel",
                backgroundColor: "rgb(37, 37, 37)",
                color: "rgb(255, 255, 255)"
              }
            ]
          }
        ]
      }
    ]
  });

  const engine = core.createEngine({ document, window });
  const result = engine.apply({ enabled: true, preset: "rose-pine", appearance: "auto", disabledHosts: [] });
  const palette = core.PALETTES.dawn;

  assert.equal(result.enabled, true);
  assert.equal(result.theme, "rose-pine-light");
  assert.equal(document.documentElement.style.getPropertyValue("background-color"), palette.base);
  assert.equal(byId.get("main").style.getPropertyValue("background-color"), palette.base);
  assert.equal(byId.get("main").style.getPropertyValue("color"), palette.text);
  assert.equal(byId.get("panel").style.getPropertyValue("background-color"), palette.surface);
  assert.equal(byId.get("panel").style.getPropertyValue("color"), palette.text);
});

test("engine covers light Substack publication shells in Moon", async () => {
  const core = await loadCore();
  const { document, window, byId } = createMockDom({
    htmlBackgroundColor: "rgba(0, 0, 0, 0)",
    htmlColor: "rgb(0, 0, 0)",
    bodyBackgroundColor: "rgba(0, 0, 0, 0)",
    bodyColor: "rgb(54, 55, 55)",
    prefersDark: false,
    rootCssVars: {
      "--theme_bg_is_dark": "0",
      "--color-bg-primary": "rgb(255, 255, 255)",
      "--color-bg-secondary": "rgb(238, 238, 238)",
      "--color-fg-primary": "rgb(54, 55, 55)",
      "--background_contrast_1": "#f0f0f0",
      "--cover_bg_color": "#FFFFFF",
      "--cover_print_primary": "#363737"
    },
    tree: [
      {
        id: "entry",
        tag: "div",
        backgroundColor: "rgba(0, 0, 0, 0)",
        color: "rgb(54, 55, 55)",
        children: [
          {
            id: "main",
            tag: "div",
            className: "main typography use-theme-bg should-flex",
            backgroundColor: "rgb(255, 255, 255)",
            color: "rgb(54, 55, 55)",
            children: [
              {
                id: "panel",
                tag: "div",
                className: "panel",
                backgroundColor: "rgb(240, 240, 240)",
                color: "rgb(54, 55, 55)"
              },
              {
                id: "title",
                tag: "h1",
                backgroundColor: "rgba(0, 0, 0, 0)",
                color: "rgb(54, 55, 55)"
              }
            ]
          }
        ]
      }
    ]
  });

  const engine = core.createEngine({ document, window });
  const result = engine.apply({ enabled: true, preset: "rose-pine", appearance: "dark", disabledHosts: [] });
  const moon = core.PALETTES.moon;
  const rootStyle = document.documentElement.style;

  assert.equal(result.enabled, true);
  assert.equal(result.theme, "rose-pine-dark");
  assert.equal(document.documentElement.style.getPropertyValue("background-color"), moon.base);
  assert.equal(byId.get("main").style.getPropertyValue("background-color"), moon.surface);
  assert.equal(byId.get("main").style.getPropertyValue("color"), moon.text);
  assert.equal(byId.get("panel").style.getPropertyValue("background-color"), moon.surface);
  assert.equal(byId.get("title").style.getPropertyValue("color"), moon.text);
  assert.equal(rootStyle.getPropertyValue("--color-bg-primary"), moon.base);
  assert.equal(rootStyle.getPropertyValue("--background_contrast_1"), moon.surface);
  assert.equal(rootStyle.getPropertyValue("--cover_bg_color"), moon.base);
  assert.equal(rootStyle.getPropertyValue("--color-fg-primary"), moon.text);
  assert.equal(rootStyle.getPropertyValue("--cover_print_primary"), moon.text);
});

test("normalizes settings and blocked hosts", async () => {
  const core = await loadCore();
  assert.deepEqual(plain(core.normalizeSettings({
    enabled: true,
    presetLight: "rose-pine",
    presetDark: "rose-pine",
    appearance: "dark",
    disabledHosts: [" Example.COM ", ".docs.example.com", "example.com"]
  })), {
    enabled: true,
    defaultEnabled: true,
    colorOverridesEnabled: true,
    enabledHosts: [],
    dimImages: false,
    imageBrightness: 80,
    ignoredElements: {},
    customPalettes: {},
    presetLight: "rose-pine",
    presetDark: "rose-pine",
    customFontsEnabled: false,
    fontEnglish: "",
    fontChinese: "",
    fontMath: "",
    fontMonospace: "",
    appearance: "dark",
    xCompactLayout: false,
    xAutoExpandReplies: false,
    xHideAds: false,
    hideTopBanners: false,
    xSingleColumnWidth: 600,
    zhihuArticleLayout: false,
    zhihuAutoRead: false,
    zhihuArticleWidth: 960,
    bilibiliLayout: false,
    bilibiliAutoExpandDesc: false,
    bilibiliColumnWidth: 960,
    youtubeLayout: false,
    arxivLayout: false,
    arxivColumnWidth: 840,
    disabledHosts: ["docs.example.com", "example.com"],
    fontDisabledHosts: ["docs.example.com", "example.com"],
    fontEnabledHosts: []
  });

  assert.deepEqual(plain(core.normalizeSettings({
    enabled: true,
    preset: "catppuccin",
    appearance: "light",
    disabledHosts: []
  })), {
    enabled: true,
    defaultEnabled: true,
    colorOverridesEnabled: true,
    enabledHosts: [],
    dimImages: false,
    imageBrightness: 80,
    ignoredElements: {},
    customPalettes: {},
    presetLight: "catppuccin",
    presetDark: "catppuccin",
    fontDisabledHosts: [],
    fontEnabledHosts: [],
    customFontsEnabled: false,
    fontEnglish: "",
    fontChinese: "",
    fontMath: "",
    fontMonospace: "",
    appearance: "light",
    xCompactLayout: false,
    xAutoExpandReplies: false,
    xHideAds: false,
    hideTopBanners: false,
    xSingleColumnWidth: 600,
    zhihuArticleLayout: false,
    zhihuAutoRead: false,
    zhihuArticleWidth: 960,
    bilibiliLayout: false,
    bilibiliAutoExpandDesc: false,
    bilibiliColumnWidth: 960,
    youtubeLayout: false,
    arxivLayout: false,
    arxivColumnWidth: 840,
    disabledHosts: []
  });

  assert.deepEqual(plain(core.normalizeSettings({
    enabled: true,
    preset: "dracula",
    appearance: "auto",
    disabledHosts: []
  })), {
    enabled: true,
    defaultEnabled: true,
    colorOverridesEnabled: true,
    enabledHosts: [],
    dimImages: false,
    imageBrightness: 80,
    ignoredElements: {},
    customPalettes: {},
    presetLight: "rose-pine",
    presetDark: "dracula",
    fontDisabledHosts: [],
    fontEnabledHosts: [],
    customFontsEnabled: false,
    fontEnglish: "",
    fontChinese: "",
    fontMath: "",
    fontMonospace: "",
    appearance: "auto",
    xCompactLayout: false,
    xAutoExpandReplies: false,
    xHideAds: false,
    hideTopBanners: false,
    xSingleColumnWidth: 600,
    zhihuArticleLayout: false,
    zhihuAutoRead: false,
    zhihuArticleWidth: 960,
    bilibiliLayout: false,
    bilibiliAutoExpandDesc: false,
    bilibiliColumnWidth: 960,
    youtubeLayout: false,
    arxivLayout: false,
    arxivColumnWidth: 840,
    disabledHosts: []
  });

  assert.equal(core.isZhihuHost("zhuanlan.zhihu.com"), true);
  assert.equal(core.isZhihuHost("www.zhihu.com"), true);
  assert.equal(core.isZhihuHost("zhihu.com"), true);
  assert.equal(core.isZhihuHost("m.zhihu.com"), false);
  assert.equal(core.isZhihuArticlePath("/p/38902833"), true);
  assert.equal(core.isZhihuArticlePath("/question/123"), false);
  assert.equal(core.isBilibiliHost("bilibili.com"), true);
  assert.equal(core.isBilibiliHost("www.bilibili.com"), true);
  assert.equal(core.isBilibiliHost("t.bilibili.com"), true);
  assert.equal(core.isBilibiliHost("example.com"), false);
  assert.equal(core.isYouTubeHost("youtube.com"), true);
  assert.equal(core.isYouTubeHost("WWW.YOUTUBE.COM"), true);
  assert.equal(core.isYouTubeHost("m.youtube.com"), false);
  assert.equal(core.isYouTubeHost("studio.youtube.com"), false);
  assert.equal(core.isYouTubeHost("youtube.com.example.com"), false);
  assert.equal(core.isArxivHost("arxiv.org"), true);
  assert.equal(core.isArxivHost("WWW.ARXIV.ORG"), true);
  assert.equal(core.isArxivHost("info.arxiv.org"), false);
  assert.equal(core.isArxivHost("arxiv.org.example.com"), false);

  assert.equal(core.isHostDisabled("news.example.com", ["example.com"]), true);
  assert.equal(core.isHostDisabled("example.org", ["example.com"]), false);

});

test("site defaults preserve legacy blocks and use the most specific exception", async () => {
  const core = await loadCore();
  assert.equal(core.isHostEnabled("new.org", {}), true);
  assert.equal(core.isHostEnabled("news.example.com", { disabledHosts: ["example.com"] }), false);
  const settings = core.plainSettings({
    defaultEnabled: false,
    enabledHosts: [" Example.COM ", ".example.com"],
    disabledHosts: ["private.example.com"]
  });
  assert.deepEqual(plain(settings.enabledHosts), ["example.com"]);
  assert.equal(core.isHostEnabled("new.org", settings), false);
  assert.equal(core.isHostEnabled("news.example.com", settings), true);
  assert.equal(core.isHostEnabled("private.example.com", settings), false);
  assert.equal(core.isHostEnabled("child.private.example.com", settings), false);
  assert.equal(core.isHostEnabled("example.com", { enabledHosts: ["example.com"], disabledHosts: ["example.com"] }), false);
});

test("site toggles work in both default modes and preserve parent and sibling policies", async () => {
  const core = await loadCore();
  for (const defaultEnabled of [true, false]) {
    const initial = core.plainSettings({ defaultEnabled });
    const toggled = core.toggleHostEnabled("Example.COM", initial);
    assert.equal(core.isHostEnabled("example.com", toggled), !defaultEnabled);
    const again = core.toggleHostEnabled("example.com", toggled);
    assert.equal(core.isHostEnabled("example.com", again), defaultEnabled);
    assert.equal(core.hostPolicyForHost("example.com", again), defaultEnabled ? "on" : "off");
    assert.deepEqual(plain(again.fontDisabledHosts), plain(initial.fontDisabledHosts));
    assert.deepEqual(plain(again.fontEnabledHosts), plain(initial.fontEnabledHosts));
    assert.deepEqual(plain(core.setHostPolicy("example.com", "default", again)), plain(initial));
  }
  const initial = core.plainSettings({ disabledHosts: ["example.com"] });
  const next = core.toggleHostEnabled("docs.example.com", initial);
  assert.equal(core.isHostEnabled("docs.example.com", next), true);
  assert.equal(core.isHostEnabled("news.example.com", next), false);
  assert.deepEqual(plain(next.disabledHosts), ["example.com"]);
  assert.equal(core.isHostEnabled("docs.example.com", core.toggleHostEnabled("docs.example.com", next)), false);
  assert.deepEqual(plain(core.setHostPolicy("docs.example.com", "default", next)), plain(initial));
});

test("explicit site policies persist across default changes and can return to default", async () => {
  const core = await loadCore();
  for (const policy of ["default", "on", "off"]) {
    for (const defaultEnabled of [true, false]) {
      const initial = core.plainSettings({ defaultEnabled });
      const next = core.setHostPolicy("Example.COM", policy, initial);
      assert.equal(core.hostPolicyForHost("example.com", next), policy);
      const expected = policy === "default" ? defaultEnabled : policy === "on";
      assert.equal(core.isHostEnabled("example.com", next), expected);
      const flipped = { ...next, defaultEnabled: !defaultEnabled };
      assert.equal(core.hostPolicyForHost("example.com", flipped), policy);
      assert.equal(core.isHostEnabled("example.com", flipped), policy === "default" ? !defaultEnabled : expected);
      const reset = core.setHostPolicy("example.com", "default", flipped);
      assert.equal(core.isHostEnabled("example.com", reset), !defaultEnabled);
      assert.deepEqual(plain(reset.enabledHosts), []);
      assert.deepEqual(plain(reset.disabledHosts), []);
    }
  }
});

test("changing a child policy preserves other sites and clears conflicting rules", async () => {
  const core = await loadCore();
  const initial = core.plainSettings({
    disabledHosts: ["example.com", "docs.example.com", "other.org"],
    enabledHosts: ["docs.example.com"]
  });
  assert.equal(core.hostPolicyForHost("docs.example.com", initial), "off");
  const next = core.setHostPolicy("docs.example.com", "on", initial);
  assert.equal(core.isHostEnabled("docs.example.com", next), true);
  assert.equal(core.isHostEnabled("news.example.com", next), false);
  assert.deepEqual(plain(next.disabledHosts), ["example.com", "other.org"]);
  const reset = core.setHostPolicy("docs.example.com", "default", next);
  assert.equal(core.hostPolicyForHost("docs.example.com", reset), "default");
  assert.equal(core.isHostEnabled("docs.example.com", reset), false);
  assert.deepEqual(plain(reset.enabledHosts), []);
  assert.deepEqual(plain(reset.disabledHosts), ["example.com", "other.org"]);
  assert.throws(() => core.setHostPolicy("example.com", "unknown", initial), /Unknown site policy/);
});

test("default-off sites clear tints and fonts unless explicitly enabled", async () => {
  const core = await loadCore();
  const { document, window } = createMockDom({
    htmlBackgroundColor: "rgb(255, 255, 255)",
    bodyBackgroundColor: "rgb(255, 255, 255)",
    bodyColor: "rgb(17, 17, 17)"
  });
  const engine = core.createEngine({ document, window });
  const settings = { appearance: "light", customFontsEnabled: true, fontEnglish: "Georgia" };
  engine.apply(settings);
  assert.equal(engine.apply({ ...settings, defaultEnabled: false }).enabled, false);
  assert.equal(document.documentElement.hasAttribute("data-rosewash-theme"), false);
  assert.equal(document.body.style.getPropertyValue("font-family"), "");
  assert.equal(engine.apply({ ...settings, defaultEnabled: false, enabledHosts: ["example.com"] }).enabled, true);
  assert.equal(engine.apply({ ...settings, enabled: false, enabledHosts: ["example.com"] }).enabled, false);
});

test("blend correction keeps artwork transparent while restoring readable captions", async () => {
  const core = await loadCore();
  for (const [appearance, mixBlendMode] of [["light", "screen"], ["dark", "multiply"]]) {
    const { document, window, byId } = createMockDom({ tree: [
      { tag: "figure", id: "art", mixBlendMode, children: [{ tag: "canvas" }] },
      { tag: "aside", id: "wash", mixBlendMode, text: "  " },
      { tag: "p", id: "caption", mixBlendMode, children: [{ tag: "em", text: "A hillside" }] }
    ] });
    const engine = core.createEngine({ document, window });
    const override = (id) => byId.get(id).style.getPropertyValue("mix-blend-mode");
    engine.apply({ appearance });
    assert.equal(override("art"), "");
    assert.equal(override("wash"), "");
    assert.equal(override("caption"), "normal");
    engine.clear();
    assert.equal(override("caption"), "");
  }
});

test("decorative canvas shades follow the paper without replacing artwork", async () => {
  const core = await loadCore();
  const shade = { content: '""', position: "absolute", inset: "0px",
    backgroundImage: "linear-gradient(45deg, rgba(20, 20, 20, 0.8), rgba(0, 0, 0, 0))" };
  const scene = { tag: "aside", position: "fixed", pointerEvents: "none", children: [{ tag: "canvas" }],
    pseudoStyles: { "::after": shade } };
  const { document, window, byId } = createMockDom({ tree: [
    { ...scene, id: "sky" },
    { ...scene, id: "editor", pointerEvents: "auto" },
    { ...scene, id: "photo", children: [{ tag: "img" }] },
    { ...scene, id: "texture", pseudoStyles: { "::after": { ...shade,
      backgroundImage: shade.backgroundImage + ", url(paper.png)" } } }
  ] });
  const engine = core.createEngine({ document, window });
  const paint = (id) => byId.get(id).style.getPropertyValue("--rosewash-after-paper");
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    const { red, green, blue } = core.parseColor(core.PALETTES[`rose-pine-${appearance}`].base);
    const rgb = `${red} ${green} ${blue}`;
    assert.equal(paint("sky"), `linear-gradient(45deg, rgb(${rgb} / 0.8), rgb(${rgb} / 0))`);
    for (const id of ["editor", "photo", "texture"]) assert.equal(paint(id), "");
  }
  engine.clear();
  assert.equal(paint("sky"), "");
});

test("inline label contrast accounts for a solid backing but ignores underlines", async () => {
  const core = await loadCore();
  const layer = { content: '""', position: "absolute", zIndex: "-1", inset: "0px",
    width: "72px", height: "24px", backgroundColor: "#bd1234", backgroundImage: "none",
    maskImage: "none", opacity: "1" };
  const label = { position: "relative", display: "inline-block", zIndex: "0", text: "Sale",
    rect: { width: 72, height: 24 } };
  const { document, window, byId } = createMockDom({ tree: [
    { ...label, tag: "mark", id: "price", pseudoStyles: { "::after": layer } },
    { ...label, tag: "a", id: "isolated", display: "block", isolation: "isolate", zIndex: "auto",
      pseudoStyles: { "::before": { ...layer, transitionProperty: "all" } } },
    { ...label, tag: "a", id: "offer", pseudoStyles: { "::before": layer } },
    { ...label, tag: "a", id: "more", pseudoStyles: { "::before": { ...layer, height: "2px" } } }
  ] });
  const engine = core.createEngine({ document, window });
  const ink = (id) => core.parseColor(byId.get(id).style.getPropertyValue("color"));
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    for (const id of ["price", "offer", "isolated"]) {
      assert.ok(core.contrastRatio(ink(id), core.parseColor(layer.backgroundColor)) >= 4.5);
    }
    const base = core.PALETTES[`rose-pine-${appearance}`].base;
    assert.ok(core.contrastRatio(ink("more"), core.parseColor(base)) >= 4.5);
  }
  engine.clear();
});

test("sparse canvas editor ink contrasts with the paper without inverting transparent artwork", async () => {
  const core = await loadCore();
  const input = { tag: "textarea", opacity: "0" };
  const drawing = { tag: "canvas", attrs: { "aria-hidden": "true" },
    rect: { left: 0, top: 0, right: 480, bottom: 320, width: 480, height: 320 },
    canvas: { fill: [230, 230, 230, 0], topEdgeAlpha: 255 } };
  const { document, window, byId } = createMockDom({ tree: [
    { tag: "section", children: [{ ...drawing, id: "score" }, input] },
    { children: [{ ...drawing, id: "ink", canvas: { fill: [24, 24, 24, 0], topEdgeAlpha: 255 } }, input] },
    { children: [{ ...drawing, id: "photo", backgroundColor: "#111111" }, input] },
    { children: [{ ...drawing, id: "art", rect: { left: 0, top: 0, right: 1440, bottom: 900,
      width: 1440, height: 900 } }, { tag: "textarea" }] }
  ] });
  const engine = core.createEngine({ document, window });
  const filter = (id) => byId.get(id).style.getPropertyValue("filter");
  const invert = "invert(1) hue-rotate(180deg)";
  engine.apply({ appearance: "light" });
  assert.equal(filter("score"), invert);
  assert.equal(filter("ink"), "");
  assert.equal(filter("photo"), "");
  assert.equal(filter("art"), "");
  engine.apply({ appearance: "dark" });
  assert.equal(filter("score"), "");
  assert.equal(filter("ink"), invert);
  engine.clear();
  assert.equal(filter("ink"), "");
});

test("large canvases get one idle check on approach and stale checks cannot repaint them", async () => {
  const core = await loadCore();
  const rect = { left: 30, right: 1410, top: 1000, bottom: 1300, width: 1380, height: 300 };
  const drawing = { tag: "canvas", rect, canvas: { fill: [12, 12, 12, 255] } };
  const { document, window, byId } = createMockDom({ tree: [
    { ...drawing, id: "diagram" },
    { ...drawing, id: "ignored", attrs: { "data-rosewash-ignore": "" } },
    { ...drawing, id: "strip", rect: { ...rect, height: 80, bottom: 1080 } }
  ] });
  const diagram = byId.get("diagram");
  diagram.isConnected = true;
  const watched = new Set();
  let approach;
  window.IntersectionObserver = class {
    constructor(callback) {
      approach = () => callback([{ target: diagram, isIntersecting: true }], this);
    }
    observe(target) { watched.add(target); }
    unobserve(target) { watched.delete(target); }
    disconnect() { watched.clear(); }
  };
  const idle = [];
  window.requestIdleCallback = (fn) => idle.push(fn);
  const engine = core.createEngine({ document, window });
  const filter = () => diagram.style.getPropertyValue("filter");
  diagram._fill = [0, 0, 0, 0];
  engine.apply({ appearance: "light" });
  assert.deepEqual([...watched], [diagram]);
  approach();
  idle.shift()();
  assert.equal(filter(), "");
  assert.ok(watched.has(diagram), "a blank canvas can paint before the next approach");
  diagram._fill = drawing.canvas.fill;
  approach();
  assert.equal(filter(), "");
  idle.shift()();
  assert.equal(filter(), "invert(1) hue-rotate(180deg)");
  engine.apply({ appearance: "light" });
  assert.equal(watched.size, 0);

  engine.clear();
  assert.equal(filter(), "");
  engine.apply({ appearance: "light" });
  approach();
  engine.clear();
  assert.equal(watched.size, 0);
  idle.shift()();
  assert.equal(filter(), "");
});

test("an empty backdrop is retried at paint time without polling or repainting after clear", async () => {
  const core = await loadCore();
  const rect = { left: 0, top: 0, right: 900, bottom: 600, width: 900, height: 600 };
  const { document, window, byId } = createMockDom({
    innerWidth: 900, innerHeight: 600, tree: [
      { position: "absolute", zIndex: "-1", children: [{ id: "scene", tag: "canvas", rect, canvas: {} }] },
      { id: "blank", tag: "canvas", rect, canvas: {} }
    ]
  });
  const engine = core.createEngine({ document, window });
  const scene = byId.get("scene");
  const filter = () => scene.style.getPropertyValue("filter");
  engine.apply({ appearance: "light" });
  assert.equal(filter(), "");
  scene._fill = [22, 10, 12, 255];
  window.flushAllFrames();
  assert.match(filter(), /^invert\(1\) hue-rotate\(180deg\).*contrast/);
  assert.equal(byId.get("blank").style.getPropertyValue("filter"), "");
  engine.clear();
  scene._fill = [0, 0, 0, 0];
  engine.apply({ appearance: "light" });
  engine.clear();
  scene._fill = [22, 10, 12, 255];
  window.flushAllFrames();
  assert.equal(filter(), "");
});

test("photo captions inherit original ink through a transparent gradient frame", async () => {
  const core = await loadCore();
  const gradient = "linear-gradient(90deg, rgb(0, 0, 0), rgba(0, 0, 0, 0) 10px)";
  const { document, window, byId } = createMockDom({ bodyColor: "#fff4dd", tree: [
    { tag: "figure", id: "photo", color: "inherit", backgroundImage: 'url("night.jpg")', children: [
      { id: "frame", color: "inherit", backgroundImage: gradient, children: [
        { tag: "figcaption", id: "caption", color: "inherit", text: "Observatory" }
      ] }
    ] },
    { id: "panel", backgroundImage: gradient }
  ] });
  trackRenderedColorStyles(document, window);
  const engine = core.createEngine({ document, window });
  for (const appearance of ["light", "dark"]) {
    engine.apply({ appearance });
    assert.equal(window.getComputedStyle(byId.get("caption")).color, "#fff4dd");
    assert.equal(byId.get("frame").style.getPropertyValue("background-image"), "");
    assert.equal(byId.get("panel").style.getPropertyValue("background-image"), "none");
  }
  engine.clear();
  assert.equal(byId.get("photo").style.getPropertyValue("color"), "");
});

test("accented SVG lettering is corrected only for wide transparent marks with dominant neutral ink", async () => {
  const core = await loadCore();
  const images = ["logo", "badge", "art"].map(id => ({ tag: "img", id, currentSrc: "https://example.org/" + id + ".svg" }));
  const { document, window, byId } = createMockDom({ tree: [{ tag: "h2", children: images }] });
  for (const { id } of images) {
    Object.assign(byId.get(id), { naturalWidth: id === "badge" ? 40 : 140, naturalHeight: 40 });
  }
  document.createElement = () => ({ getContext: () => {
    let image;
    return {
      drawImage(source) { image = source; },
      getImageData() {
        const data = new Uint8ClampedArray(32 * 32 * 4);
        for (let i = 0; i < 800; i++) {
          data.set(i < (image.id === "art" ? 200 : 600) ? [245, 244, 240, 255] : [10, 95, 195, 255], i * 4);
        }
        return { data };
      }
    };
  } });
  const engine = core.createEngine({ document, window });
  const filter = id => byId.get(id).style.getPropertyValue("filter");
  engine.apply({ appearance: "light" });
  assert.match(filter("logo"), /brightness/);
  assert.equal(filter("badge"), "");
  assert.equal(filter("art"), "");
  engine.apply({ appearance: "dark" });
  assert.equal(filter("logo"), "");
});

test("viewport-covering canvas backdrops invert against the palette tone", async () => {
  const core = await loadCore();
  const full = { left: 0, top: 0, right: 1440, bottom: 900, width: 1440, height: 900 };
  const small = { left: 40, top: 40, right: 240, bottom: 140, width: 200, height: 100 };
  const { document, window, byId } = createMockDom({
    innerWidth: 1440,
    innerHeight: 900,
    tree: [
      { id: "dark-backdrop", tag: "canvas", rect: full,
        canvas: { width: 1440, height: 900, fill: [10, 12, 14, 255] } },
      { id: "light-backdrop", tag: "canvas", rect: full,
        canvas: { width: 1440, height: 900, fill: [250, 248, 240, 255] } },
      { id: "chip", tag: "canvas", rect: small,
        canvas: { width: 200, height: 100, fill: [10, 12, 14, 255] } },
      { id: "blank", tag: "canvas", rect: full,
        canvas: { width: 1440, height: 900, fill: [0, 0, 0, 0] } }
    ]
  });
  const engine = core.createEngine({ document, window });
  const settings = { preset: "rose-pine", appearance: "light" };
  const invert = "invert(1) hue-rotate(180deg)";
  engine.apply(settings);

  const darkBackdrop = byId.get("dark-backdrop");
  const lightBackdrop = byId.get("light-backdrop");
  assert.equal(darkBackdrop.style.getPropertyValue("filter"), invert);
  assert.equal(lightBackdrop.style.getPropertyValue("filter"), "");
  assert.equal(byId.get("chip").style.getPropertyValue("filter"), "");
  assert.equal(byId.get("blank").style.getPropertyValue("filter"), "");

  // Switching palettes restores the dark backdrop and flips the light one.
  engine.apply({ ...settings, appearance: "dark" });
  assert.equal(darkBackdrop.style.getPropertyValue("filter"), "");
  assert.equal(lightBackdrop.style.getPropertyValue("filter"), invert);

  engine.clear();
  assert.equal(lightBackdrop.style.getPropertyValue("filter"), "");
});

// Resolve only the CSS behavior these regressions depend on: inline overrides,
// inherited text, and root custom properties consumed by a painted box.
function trackRenderedColorStyles(document, window) {
  const computedStyle = window.getComputedStyle;
  const inheritedColor = (element) => {
    const inline = element.style.getPropertyValue("color");
    const value = inline || element._computed.color;
    return value === "inherit" && element.parentElement
      ? inheritedColor(element.parentElement) : value;
  };
  window.getComputedStyle = (element) => {
    const snapshot = computedStyle(element);
    let backgroundColor = element.style.getPropertyValue("background-color") || snapshot.backgroundColor;
    const variable = backgroundColor.match(/^var\((--[^)]+)\)$/);
    if (variable) backgroundColor = document.documentElement.style.getPropertyValue(variable[1]);
    return { ...snapshot, backgroundColor, color: inheritedColor(element) };
  };
}

test("page-sized reading surfaces use paper colors across hosts and source hues", async () => {
  const core = await loadCore();
  for (const [host, bg, fg] of [
    ["alpha.example", "#0000f2", "#f2f2f2"],
    ["beta.example", "#a03048", "#ffdcb4"]
  ]) {
    const rect = { width: 1100, height: 700 };
    const { document, window, byId } = createMockDom({
      href: "https://" + host, tree: [
        { id: "section", tag: "section", backgroundColor: bg, color: fg, rect, children: [
          { id: "heading", tag: "h1", color: fg },
          { id: "button", tag: "button", backgroundColor: bg, color: fg }
        ] },
        { id: "art", tag: "figure", backgroundColor: bg, rect },
      ]
    });
    byId.get("section").querySelector = () => byId.get("heading");
    trackRenderedColorStyles(document, window);
    const engine = core.createEngine({ document, window });
    const style = id => window.getComputedStyle(byId.get(id));
    for (const appearance of ["light", "dark"]) {
      const palette = core.PRESETS["rose-pine"][appearance];
      engine.apply({ appearance });
      assert.equal(style("section").backgroundColor, palette.base);
      assert.equal(style("heading").color, palette.text);
      assert.notEqual(style("art").backgroundColor, palette.base);
      assert.notEqual(style("button").backgroundColor, palette.base);
    }
    engine.clear();
    assert.equal(style("section").backgroundColor, bg);
    assert.equal(style("heading").color, fg);
  }
});

test("palette surface and muted border tokens stay exact through refresh", async () => {
  const core = await loadCore();
  for (const [theme, palette] of Object.entries(core.PALETTES)) {
    if (palette.tint === false || theme === "dawn" || theme === "moon") continue;
    const appearance = theme.endsWith("-dark") ? "dark" : "light";
    const preset = theme.slice(0, -(appearance.length + 1));
    const roles = ["base", "surface", "overlay"];
    const variables = { base: "--main-surface-primary", surface: "--composer-surface-primary", overlay: "--rosewash-overlay" };
    const { document, window, byId } = createMockDom({
      rootCssVars: { "--main-surface-primary": "#ffffff", "--composer-surface-primary": "#eeeeee" },
      tree: [...roles.flatMap((role) => [
        { id: role, backgroundColor: palette[role] },
        { id: `${role}-variable`, backgroundColor: `var(${variables[role]})` }
      ]), { id: "muted-border", borderLeftColor: palette.muted, borderLeftWidth: "1px", borderLeftStyle: "solid" }]
    });
    trackRenderedColorStyles(document, window);
    const engine = core.createEngine({ document, window });
    engine.apply({ appearance, presetLight: preset, presetDark: preset });
    for (const role of roles) {
      for (const id of [role, `${role}-variable`]) {
        assert.equal(byId.get(id).style.getPropertyValue("background-color"), palette[role], `${theme}: ${id}`);
      }
    }
    engine.refresh();
    window.flushFrames();
    for (const role of roles) {
      assert.equal(byId.get(`${role}-variable`).style.getPropertyValue("background-color"), palette[role], `${theme}: refreshed ${role}`);
    }
    assert.equal(window.getComputedStyle(byId.get("muted-border")).borderLeftColor, palette.muted, `${theme}: muted border`);
    engine.clear();
  }
});

test("accent text uses its final nearest surface through theme changes, refresh, and restoration", async () => {
  const core = await loadCore();
  assert.equal(core.contrastRatio(core.parseColor("#000000"), core.parseColor("#ffffff")), 21);
  const { document, window, byId } = createMockDom({ tree: [
    { id: "header", tag: "header", backgroundColor: "#ffffff", color: "#222222", children: [
      { id: "button", tag: "button", backgroundColor: "#1f883d", color: "#ffffff", children: [
        { id: "button-label", tag: "span", color: "inherit" },
        { id: "link", tag: "a", color: "inherit", children: [{ id: "link-label", tag: "span", color: "inherit" }] },
        { id: "nested", backgroundColor: "#0044ee", color: "inherit", children: [{ id: "nested-label", tag: "span", color: "inherit" }] },
        { id: "gradient", tag: "span", color: "transparent", backgroundClip: "text", backgroundImage: "linear-gradient(#fff, #ff0)" }
      ] }
    ] },
    { id: "paragraph", tag: "p", color: "#b40000", children: [
      { id: "highlight", tag: "mark", backgroundColor: "#ffff00", color: "inherit", children: [{ id: "highlight-label", tag: "span", color: "inherit" }] }
    ] }
  ] });
  trackRenderedColorStyles(document, window);
  const engine = core.createEngine({ document, window });
  const button = byId.get("button");
  const gradient = byId.get("gradient");
  button.style.setProperty("color", "#ffffff", "important");
  button.style.setProperty("background-color", "#1f883d", "important");
  gradient.style.setProperty("-webkit-text-fill-color", "transparent", "important");
  const assertReadable = (stage) => {
    for (const [id, element] of byId) {
      let background;
      for (let current = element; current; current = current.parentElement) {
        const candidate = core.parseColor(window.getComputedStyle(current).backgroundColor);
        if (candidate?.alpha > 0.05) { background = candidate; break; }
      }
      const foreground = core.parseColor(window.getComputedStyle(element).color);
      assert.ok(background && foreground, `${stage}: ${id} has rendered colors`);
      assert.ok(core.contrastRatio(foreground, background) >= 4.5, `${stage}: ${id} contrast`);
    }
  };
  for (const appearance of ["light", "dark", "light"]) {
    engine.apply({ appearance });
    assertReadable(appearance);
    assert.notEqual(button.style.getPropertyValue("background-color"), "#1f883d");
    assert.equal(gradient.style.getPropertyValue("background-image"), "none");
    assert.equal(gradient.style.getPropertyValue("background-color"), "");
    engine.refresh();
    window.flushFrames();
    assertReadable(`${appearance} refreshed`);
  }
  // Later page declarations become the next originals, including priority.
  button.style.setProperty("color", "#152535", "important");
  button.style.setProperty("background-color", "#ffd900");
  engine.refresh();
  window.flushFrames();
  assertReadable("page update refreshed");
  engine.clear();
  assert.equal(button.style.getPropertyValue("color"), "#152535");
  assert.equal(button.style.getPropertyPriority("color"), "important");
  assert.equal(button.style.getPropertyValue("background-color"), "#ffd900");
  assert.equal(button.style.getPropertyPriority("background-color"), "");
  assert.equal(gradient.style.getPropertyValue("-webkit-text-fill-color"), "transparent");
  assert.equal(gradient.style.getPropertyPriority("-webkit-text-fill-color"), "important");
  for (const [id, element] of byId) {
    if (id === "button") continue;
    assert.equal(element.style.getPropertyValue("color"), "", id);
    assert.equal(element.style.getPropertyValue("background-color"), "", id);
  }
});

test("inherited accent text is identical within a batch and across a scan slice boundary", async () => {
  const core = await loadCore();
  const makeEngine = (padding) => {
    const dom = createMockDom({ tree: [
      ...Array.from({ length: padding }, () => ({})),
      { id: "parent", backgroundColor: "#0044dd", color: "#e60000", children: [
        { id: "child", tag: "span", color: "inherit", children: [
          { id: "grandchild", tag: "span", color: "inherit" }
        ] },
        { id: "highlight", tag: "mark", backgroundColor: "#ffff00", color: "inherit", children: [
          { id: "highlight-child", tag: "span", color: "inherit" }
        ] }
      ] }
    ] });
    trackRenderedColorStyles(dom.document, dom.window);
    let now = 0;
    dom.window.performance = { now: () => (now += 10) };
    return { ...dom, engine: core.createEngine(dom) };
  };
  const sameBatch = makeEngine(0);
  // html + body + 125 siblings put the parent last in the first batch.
  const splitBatch = makeEngine(125);
  const finishFrames = (dom) => { for (let index = 0; index < 3; index += 1) dom.window.flushFrames(); };
  const assertSameColors = (stage) => {
    for (const id of ["parent", "child", "grandchild", "highlight", "highlight-child"]) {
      assert.equal(splitBatch.byId.get(id).style.getPropertyValue("color"), sameBatch.byId.get(id).style.getPropertyValue("color"), `${stage}: ${id}`);
    }
  };
  for (const appearance of ["light", "dark", "light"]) {
    for (const dom of [sameBatch, splitBatch]) dom.engine.apply({ appearance });
    assert.equal(splitBatch.byId.get("parent").getAttribute("data-rosewash-tinted"), `rose-pine-${appearance}`);
    finishFrames(sameBatch);
    finishFrames(splitBatch);
    assertSameColors(appearance);
    for (const dom of [sameBatch, splitBatch]) { dom.engine.refresh(); finishFrames(dom); }
    assertSameColors(`${appearance} refreshed`);
  }
  sameBatch.engine.clear();
  splitBatch.engine.clear();
});
