# PLAN

## Goal

Build a compact eye-comfort extension that stays fast and visually quiet. The
MVP covers pages with Rose Pine Dawn/Moon (full-page palette remap, media and
recognized syntax highlighting protected), then grows into a small set of
curated theme presets.

## Next Release — Custom Palettes

- [ ] Let users define their own palette, save it, and apply it across websites.
- [ ] Verify that a saved palette survives a browser restart and works alongside the reading layouts on X and arXiv.
- [ ] Once the version with custom palettes is available to install, publish the X introduction and video showing cross-site colors and reading layouts.
- [ ] remove advertisement for youtube and more.

## Open compatibility work

- [ ] Theme navigation panels that open on hover or click. On the [Nous Research homepage](https://nousresearch.com/), open **NOUS** in the top navigation. The page follows the selected palette, but the expanded Resources / Merch panel keeps a blue background and its secondary labels have low contrast. Cover both panels revealed after load and newly inserted menus using a general rule. Check backgrounds, headings, links and focus states in Dawn and Moon, including when closing and reopening the panel. Preserve product images and restore the original appearance when Rosewash is paused.
- [ ] Preserve the contrast of foreground illustrations when recoloring a large section. In the [Hermes Agent hero](https://hermes-agent.nousresearch.com/), the light illustration remains visible on the original blue but nearly disappears on Rose Pine Dawn. Compare original, Dawn, and Moon at the same viewport before using the hero as launch material.

## Current Milestone: MVP

- [x] Manifest V3 extension scaffold.
- [x] Zero-dependency content tint engine.
- [x] Popup controls: enabled, Auto, Dawn, Moon, current-site block.
- [x] Options page for blocked sites.
- [x] Keyboard shortcut to toggle blocked / allowed for the current site.
- [x] Justfile, tests, validation script, docs, changelog.
- [x] Browser fixture verification.
- [x] Theme-switch restoration so Auto dark and manual Moon share one path.
- [x] Moon text tinting for explicit black/dark neutral text.
- [x] Runtime fixture for Auto system-theme change handling.
- [x] Cache-driven content runtime to avoid storage reads during Auto switches.
- [x] Invalidated-context fixture for orphaned content-script behavior.
- [x] No default pre-apply before stored settings load.
- [x] Stale Rosewash inline-style cleanup after extension reload.
- [x] Early `document_start` injection and immediate Auto theme reapply.
- [x] Full-page Rose Pine cover for arbitrary light/dark/cool-paper sites.
- [x] Dark-only page tone sampling retained for mixed re-detect diagnostics.
- [x] CSS Color 4 and SPA app-root sampling for modern pages.
- [x] Page-chrome tinting for headers, banners, nav, and known shells
  (arXiv-style bars, Zhihu `AppHeader` / `LeanAppHeaderBar` / `MobileAppHeader`).
- [x] Transparent `html`/`body` canvas tinting for legacy sites such as jmlr.org.
- [x] Root surface CSS-variable remapping so token-driven `::after` fades
  (ChatGPT thread footer) follow the paper palette.

## Current Milestone: Review Fixes

Bugs and risks

- [x] Settings page follows storage changes made by the popup, picker, and shortcuts.
- [x] Picker-ignored elements escape the `theme.css` link, container, and image-dimming rules.
- [x] The popup site button is disabled while Rosewash is paused globally.
- [x] Settings writes only changed keys, skip no-op saves, and store ignored
  elements per site (`ignored:<host>`) to stay under the sync per-item quota.
- [x] Backdrop canvas sampling is throttled instead of running on every mutation frame.
- [x] Remove unused page-tone detection from the apply path.

Experience

- [x] Keep chromatic colors: strong colored backgrounds keep their color and
  text, pale tints map to a palette-harmonized tint, and colored text keeps its
  hue with lightness adjusted for the palette.
- [x] Settings chrome honors the Override theme switch, matching the popup.
- [x] Popup Refresh reapplies only the current tab.
- [x] Picker overlay follows the active palette.

Cleanup

- [x] Remove unused core exports (`toggleHostDisabled`, `resolveThemeMode`,
  `generatedBackgroundHasDarkSurface`, page-tone helpers).
- [x] Derive the content script's watched storage keys from `DEFAULT_SETTINGS`.
- [x] Popup uses `core.isZhihuHost` for the Zhihu layout row.

## Known Limitations

### Chrome Web Store developer dashboard — 2026-09-30

- **Status:** blocked by Chromium policy; page tinting remains unavailable.
- **Affected pages:** `chrome.google.com` and `chromewebstore.google.com`,
  including `/u/1/webstore/devconsole/.../edit` and their subdomains.
- **Cause:** Chromium rejects extension script injection across these domains.
  The restriction includes the developer dashboard and applies even with
  `<all_urls>` host permissions.
- **Current handling:** the popup shows `Unavailable` with the reason and
  disables site toggling and Refresh. The site-toggle shortcut skips these
  pages. These changes explain the limitation; they do not enable tinting.
- **Revisit when:** Chromium changes this restriction or Google provides a
  supported way to customize the dashboard appearance.
- **Sources:** Chromium's
  [script injection restriction](https://github.com/chromium/chromium/blob/main/chrome/common/extensions/chrome_extensions_client.cc)
  and [Web Store domain matching](https://github.com/chromium/chromium/blob/main/extensions/common/extension_urls.cc).

## Implementation Rules

- Keep content scanning bounded and throttled.
- Process added DOM nodes, not the whole document on every mutation.
- Preserve media, canvas, SVG, editors, form controls, and recognized syntax
  highlighting; ordinary code follows the page palette.
- Store user state in `chrome.storage.sync`.
- Avoid site-specific rules until the generic behavior proves insufficient.
- Keep color adaptation generic: classify fills and text by chroma and
  luminance instead of adding URL rules.
- Parse modern CSS color functions accurately before considering
  site-specific presets.
- Add theme presets through a shared palette registry, not scattered conditionals.
- Keep every preset small: base, surface, overlay, muted, text, and link tokens.

## Next Milestones

1. Implemented, awaiting release: companion Chromium theme packages.
   `scripts/themes.mjs`
   generates a static Chromium theme per tinted preset/variant under
   `dist-themes/`, with frame/toolbar colors taken from the preset **base**
   tokens. `just themes` stages; `just package-all` and the release workflow
   archive `rosewash-v<version>-chromium-themes.zip`.
2. Add a strength slider that blends original white with the selected preset's
   paper tones.
3. ~~Add a theme preset selector.~~ Shipped: 28 Codex-aligned presets (Rose Pine
   default) with popup/options selector. Light and dark slots are independent.
4. ~~Refactor settings from `mode` alone to `preset + appearance`.~~ Shipped, then
   split to `presetLight` + `presetDark` + `appearance` with legacy `preset` /
   `mode` migration.
5. ~~Add keyboard shortcuts for global toggle and site toggle.~~ Site toggle
   shipped (`Alt+Shift+B`); global pause/resume shipped (`Alt+Shift+P`).
6. ~~Split browser packaging into target-specific manifests and archives.~~
   Shipped: `scripts/dist.mjs` and `scripts/browsers.mjs` target
   `chrome`, `edge`, `firefox` with per-browser manifests and archives;
   `just dist <browser>`, `just package <browser>`, `just package-all`.
7. ~~Add Firefox packaging and validation.~~ Shipped: `manifestForBrowser`
   sets `browser_specific_settings.gecko.id`, `strict_min_version: "148.0"`,
   `data_collection_permissions`, switches the background to an event page,
   and drops `fontSettings`. The release workflow
   archives `rosewash-v<version>-firefox.zip`.
8. Add Safari evaluation and packaging:
   Safari Web Extension conversion notes, Xcode wrapper output under `.tmp/`,
   and manual permission/storage/content-script smoke checks.
9. Add optional site presets for complex pages such as GitHub, arXiv, Notion,
   Overleaf, and Google Docs.
10. Implemented, awaiting release: Firefox browser-frame colors follow the
    active palette through the `theme` permission. Pausing or choosing a plain
    palette resets the browser theme.
11. Implemented, awaiting release: independent X reply-text expansion under
    Settings → Sites → X.com, including newly loaded replies and in-page navigation.
12. Implemented, awaiting release: follow page typography when changing font
    families. Match common local Regular, Bold, Italic, and Bold Italic faces;
    families explicitly named Variable use normal and italic faces with a weight
    range. Keep original heading hierarchy, sizes, weights, italics, and line
    spacing. A fixture previews and verifies these styles together.
13. Extend font choices with separate body and heading families, such as Inter
    for body text and Inter Display for headings. Add further static weights
    such as Light and Semibold, and identify variable families whose names do
    not explicitly end in Variable.
14. Support per-site custom CSS and JavaScript adapters with an AI prompt
    template:
    - **Behavior**: Users can create, edit, enable, or disable custom CSS/JS
      for any host, matching the model of built-in site layouts (X, Zhihu,
      Bilibili, arXiv). An enabled custom adapter replaces any built-in layout
      for that host by default; turning the custom adapter off restores the
      built-in layout. Global palettes and `--rosewash-*` variables stay
      independent.
    - **Storage**: Keep adapter payloads (`enabled`, `css`, `js`) per host in
      `chrome.storage.local` (for example `customSite:<host>`) to stay clear of
      `chrome.storage.sync` per-item (8 KB) and total (100 KB) limits.
    - **CSS injection**: In `src/content/content.js`, toggle
      `data-rosewash-custom-site` on `documentElement` and manage a dedicated
      `<style data-rosewash-custom-site>` element for instant enable/disable.
    - **JS execution (MV3)**: Register enabled site scripts through the
      `userScripts` API (`permissions: ["userScripts"]` on Chromium, where the
      user enables **Allow User Scripts** on the extension details page;
      `optional_permissions: ["userScripts"]` requested on demand on Firefox
      148+). Scripts run in the `USER_SCRIPT` world and observe
      `data-rosewash-custom-site` plus `window.navigation` changes, matching
      `src/sites/zhihu.js` and `src/sites/x.js`. CSS continues to work even
      when user scripts are not enabled.
    - **Built-in replacement**: In `syncSiteLayout()`, skip the built-in site
      layout attributes for a host whenever its custom adapter is enabled.
    - **UI and AI prompt**: Add a `Custom sites` list and editor dialog under
      Settings → Sites (matching the custom palette editor) with a **Copy AI
      prompt** button that outputs the CSS/JS contract, available
      `--rosewash-*` tokens, and a minimal example for the target host. Show a
      toggle row in the popup's current-site section when the active host has a
      saved custom adapter.
15. Support syncing palettes from external desktop theme systems such as Omarchy
    Linux (`colors.toml`):
    - **Extension interface (zero new permissions)**: Declare a
      `storage.managed_schema` in `manifest.json` reusing the existing `storage`
      permission. Read external palette payloads (`label`, `variant`, six core
      tokens, eight accent seeds) from `chrome.storage.managed` and react to
      `storage.onChanged` for the `"managed"` area so external theme switches
      update open pages live.
    - **Color mapping**: Map Omarchy's `colors.toml` (`mode`, `background`,
      `foreground`, `accent`, `muted`, `lighter_background`/`selection`, and
      ANSI colors) to Rosewash's palette tokens, deriving missing `surface` /
      `overlay` values by small OKLCH lightness offsets from `base`.
    - **Omarchy / Chromium bridge**: Provide a small `~/.config/omarchy/hooks/theme-set`
      hook script (installable via a one-line command or AUR package) that
      writes the mapped JSON under Rosewash's `3rdparty.extensions.<id>` entry
      in `/etc/chromium/policies/managed/` and relies on Omarchy's existing
      `--refresh-platform-policy` refresh. True zero-setup sync requires
      Omarchy upstream to emit that policy entry directly.
    - **Firefox caveat**: Firefox only reloads `storage.managed` on browser
      restart; add an optional `nativeMessaging` host later if live Firefox
      sync is needed.
