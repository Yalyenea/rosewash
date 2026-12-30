# Rosewash Implementation

Agent-oriented reference for how the extension is built and how data flows.
For a shorter conceptual overview, see [architecture.md](./architecture.md).
For product roadmap, see [PLAN.md](../PLAN.md).

## What it is

Rosewash is a **zero-build Manifest V3** extension for Chromium and for
Firefox 148 or newer on desktop and Android. It covers page
surfaces, text, and neutral borders with the selected palette, defaulting to
Rose Pine Dawn / Moon. There is
no bundler, no runtime npm dependency, and no TypeScript compile step.

Stage with `just dist` and load the `dist/` folder as an unpacked extension
(not the repo root). `just package` writes the Chrome Web Store zip to
`release/rosewash-vX.Y.Z.zip`, with `manifest.json` at the archive root.
`just dist edge` and `just dist firefox` stage `dist-edge/` and `dist-firefox/`.
`just package edge` / `firefox` write matching `-edge.zip` / `-firefox.zip`
archives; `just package-all` creates all three extension archives plus a
`-chromium-themes.zip` companion archive. JavaScript is copied unchanged.

## Repository layout

```text
manifest.json              MV3 entry: permissions, content scripts, SW, commands, icons
icons/                     icon.svg / icon-off.svg sources and their 16/32/48/128 PNGs
popup.html + src/popup/    Action popup (site policy, picker, palettes, matching site layout)
options.html + src/options/ Settings (palettes, appearance, images, site layouts, site and element rules)
src/settings/fonts.js     Automatic font picker (Chromium), font-name inputs (Firefox), previews
src/background/            Background runtime (settings writes and commands)
src/content/
  core.js                  Pure engine + host helpers (testable via vm)
  banners.js               Top announcement detection and reversible hiding
  content.js               Chrome wiring for content world
  picker.js                Element picker overlay (top frame only)
  theme.css                Immediate CSS cover when data-rosewash-theme is set
src/sites/                 Optional site-specific layout runtimes and styles
test/                      Node tests + HTML fixtures
scripts/validate.mjs       Manifest / file presence / syntax checks
scripts/browsers.mjs       Browser manifests, static theme manifests, and artifact names
scripts/dist.mjs           Copies runtime files and writes the target manifest / zip
scripts/themes.mjs         Generates Chromium frame themes from the palette registry
justfile                   test · validate · check · dist · themes · package · package-all · clean
scripts/release-notes.mjs  GitHub Release notes from the version section in changelog.md
website/                   Bilingual static website: content, palette demo, images, and fonts
wrangler.website.jsonc     Cloudflare static assets and custom domain configuration
dist/                      Generated loadable extension (`just dist`, gitignored)
dist-edge/, dist-firefox/   Generated browser-specific folders (gitignored)
dist-themes/               Generated Chromium frame theme folders (gitignored)
release/                   Extension and companion theme zips (gitignored)
```

## Runtime topology

Popup and options send edits to the background runtime: a Chromium service
worker or Firefox event page. Keyboard
commands enter the same queue. The worker reads current settings, merges the
edit, and writes `chrome.storage.sync` before acknowledging the save.

Content scripts learn about saves through `storage.onChanged` and background
notifications. Both paths read current storage, replace the in-page cache,
and apply the engine. Page responses do not hold up the write queue.

Firefox for Android uses the same package, with `gecko_android` set in the
generated manifest. The background skips shortcut registration when the API is
absent, and Settings hides its shortcut tab. Firefox for Android stores
extension settings on the device.

| Layer | File(s) | Role |
| --- | --- | --- |
| Manifest | `manifest.json` | Registers scripts, storage, `<all_urls>`, commands |
| Engine | `src/content/core.js` → `globalThis.RosewashCore` | Color parse, cover, restore, host helpers |
| Content bootstrap | `src/content/content.js` | Stored site policy, settings cache, listeners |
| Banner cleanup | `src/content/banners.js` | Global top-banner detection and restoration |
| CSS cover | `src/content/theme.css` | First-frame canvas / SPA roots / known shells |
| Background | `src/background/background.js` | Settings write queue, commands, content notifications |
| Popup | `src/popup/popup.js` | Daily controls + immediate edit requests to background |
| Options | `src/options/options.js` | Palettes, appearance, site layouts, block list |
| X layout | `src/sites/x.js`, `x.css` | Compact navigation rail and centered single-column streams |
| Section navigation | `src/sites/contents.js`, `contents.css` | Responsive contents and section tracking for Zhihu and arXiv |
| Zhihu layout | `src/sites/zhihu.js`, `zhihu.css` | Centered reading columns, article headings and header cleanup |
| Bilibili layout | `src/sites/bilibili.js`, `bilibili.css` | Clean home and feeds, video comments beside the player, centered articles |
| YouTube layout | `src/sites/youtube.css` | Responsive home video grid and Shorts cleanup |
| arXiv layout | `src/sites/arxiv.js`, `arxiv.css` | Subject grids, compact abstracts, centered HTML papers |

## Browser frame themes

Firefox's generated manifest adds the `theme` permission for desktop. The background
runtime resolves the active palette from the existing appearance settings,
then applies its colors to the browser frame, toolbar, tabs, sidebar, and new
tab page. The frame and toolbar share the page's base color. Pausing Rosewash
or choosing a plain palette calls `theme.reset()`; per-site rules do not
change the browser-wide theme.

Theme updates run on browser startup, extension installation, and synced
settings changes. Firefox top-level content scripts relay system appearance
changes to wake the background event page. `content_color_scheme: "system"`
keeps website color-scheme preferences independent of the browser frame.

Chrome and Edge use separate static theme packages. Run `just themes` to
generate one folder per tinted preset and available light/dark variant under
`dist-themes/rosewash-<preset>-<variant>/`. Each folder contains its own theme
manifest. Plain palettes and missing variants are skipped; rerunning the
command replaces the generated folders.

`node scripts/themes.mjs --package` also creates
`release/rosewash-v<version>-chromium-themes.zip`. `just package-all` includes
this step, and the release workflow uploads the archive beside the three
extension archives. Chromium frame themes are selected separately from the
extension and do not follow its palette, Auto mode, or pause switch.

## Settings schema

The normalized settings below are backed by **`chrome.storage.sync`**.

```json
{
  "enabled": true,
  "defaultEnabled": true,
  "colorOverridesEnabled": true,
  "customFontsEnabled": false,
  "fontEnglish": "",
  "fontChinese": "",
  "fontMath": "",
  "fontMonospace": "",
  "presetLight": "rose-pine",
  "presetDark": "rose-pine",
  "customPalettes": {},
  "appearance": "auto",
  "xCompactLayout": false,
  "xAutoExpandReplies": false,
  "xHideAds": false,
  "hideTopBanners": false,
  "xSingleColumnWidth": 600,
  "zhihuArticleLayout": false,
  "zhihuAutoRead": false,
  "zhihuArticleWidth": 960,
  "bilibiliLayout": false,
  "bilibiliAutoExpandDesc": false,
  "bilibiliColumnWidth": 960,
  "youtubeLayout": false,
  "arxivLayout": false,
  "arxivColumnWidth": 720,
  "dimImages": false,
  "imageBrightness": 80,
  "disabledHosts": [],
  "enabledHosts": [],
  "fontDisabledHosts": [],
  "fontEnabledHosts": [],
  "ignoredElements": {}
}
```

| Field | Values | Meaning |
| --- | --- | --- |
| `enabled` | boolean | Global off clears tints, font overrides, and banner hiding |
| `defaultEnabled` | boolean | Default state for sites without a matching rule; true for existing installs |
| `colorOverridesEnabled` | boolean | Enables theme overrides; true for existing installs. Turning it off keeps palettes saved and custom fonts active. |
| `customFontsEnabled` | boolean | Enables custom page fonts; off by default |
| `fontEnglish`, `fontChinese`, `fontMath`, `fontMonospace` | string | Local font family or face names; empty preserves page typography |
| `presetLight` | built-in or custom light palette ID | Palette used when appearance resolves to light |
| `presetDark` | built-in or custom dark palette ID | Palette used when appearance resolves to dark |
| `appearance` | `auto` \| `light` \| `dark` | `auto` follows `prefers-color-scheme` |
| `xCompactLayout` | boolean | Enables Rosewash's compact single-column layout on X |
| `xAutoExpandReplies` | boolean | Automatically expands truncated reply text on X post pages, independently of compact layout |
| `xHideAds` | boolean | Hides promoted posts on X while Rosewash is enabled. Off by default and independent of theme and layout settings. |
| `hideTopBanners` | boolean | Hides recognized top banners in the top frame; off by default and independent of site theme/font rules |
| `xSingleColumnWidth` | 520 / 600 / 680 / 760 | Centered X timeline width |
| `zhihuArticleLayout` | boolean | Enables the centered Zhihu reading layout on home, questions, and articles |
| `zhihuAutoRead` | boolean | Marks Zhihu notifications and private messages as read independently of the layout |
| `zhihuArticleWidth` | 720 / 840 / 960 / 1080 | Centered Zhihu column width |
| `bilibiliLayout` | boolean | Enables Bilibili's clean home, dynamic, video, and article layouts |
| `bilibiliAutoExpandDesc` | boolean | Automatically expands collapsed video descriptions (`#v_desc`) on Bilibili video pages, independently of `bilibiliLayout` |
| `bilibiliColumnWidth` | 720 / 840 / 960 / 1080 | Centered Bilibili dynamic feed and article width |
| `youtubeLayout` | boolean | Enables the YouTube home grid and hides Shorts; independent of theme host rules |
| `arxivLayout` | boolean | Enables the arXiv home, abstract, and HTML reading layouts |
| `arxivColumnWidth` | 640 / 720 / 840 / 960 | arXiv content width defaults to 720 and shrinks to the viewport |
| `dimImages` | boolean | Dims images outside detected players while a tinted dark palette is active |
| `imageBrightness` | 70 / 80 / 90 | Image brightness in percent when dimming applies |
| `disabledHosts` | string[] | Hostnames (and parents) where theme overrides are blocked |
| `enabledHosts` | string[] | Hostnames (and parents) where theme overrides are explicitly enabled |
| `fontDisabledHosts` | string[] | Hostnames (and parents) where custom fonts are blocked |
| `fontEnabledHosts` | string[] | Hostnames (and parents) where custom fonts are explicitly allowed; the global font setting must also be enabled |
| `ignoredElements` | `{ host: selector[] }` | Picker rules; matched elements and their contents stay untouched on that exact host |

X, Zhihu, Bilibili, and arXiv layouts follow the theme host rule. The YouTube
layout follows its own switch and the global `enabled` setting.

Normalization lives in `RosewashCore.normalizeSettings()`:

- Hosts are lowercased, stripped of leading dots and a trailing DNS root dot,
  deduplicated, and sorted.
- Missing font host lists inherit the existing theme host lists. The next save
  stores them separately, preserving old choices while allowing independent edits.
- `ignoredElements` hosts follow the same rules; selectors are trimmed,
  deduped, sorted, and dropped beyond 300 characters. Hosts without selectors
  are removed. Pick reports overlong selections before saving. New rules use
  the `pick: ` prefix and a ` >>> ` separator for each shadow host. A rule with
  no prefix retains its original CSS selector behavior.
- In storage, picker rules live in one `ignored:<host>` item per site, which
  keeps each item under the sync 8 KB per-item quota. `normalizeSettings`
  assembles them into `ignoredElements`, merging any legacy `ignoredElements`
  item. `isSettingsStorageKey` recognizes settings, legacy, and `ignored:` keys.
- Each custom palette has its own `palette:custom-<UUID>` storage item.
  Normalization collects these into `customPalettes`, keyed by ID. Each entry
  contains a label, a light or dark variant, six color tokens and eight accent
  seeds. The blue seed follows the link color. Settings edits merge by ID
  and report conflicts when another window has changed the same palette.
- Unknown or variant-missing `presetLight` / `presetDark` become `rose-pine`.
- Unknown `appearance` falls back to `auto`.
- Legacy blobs with only `preset` copy that family into both slots when the
  family has that variant; otherwise the missing slot is `rose-pine`.
- Legacy blobs with only `mode: auto|dawn|moon` migrate to
  `appearance: auto|light|dark` (presets stay `rose-pine`).
- `enabled !== false` counts as true.

`resolveSettingsThemeKey(settings, prefersDark)` picks
`{presetLight|presetDark}-{light|dark}` from the resolved appearance.
`resolveThemeKey(preset, appearance, prefersDark)` still builds a key for one
family. Dark-only / light-only families fall back to the available variant.
Tokens are applied as `--rosewash-*` CSS variables plus `data-rosewash-theme`
on `documentElement`.

Host matching (`isHostDisabled`): exact match or subdomain of a listed host
(`news.example.com` matches entry `example.com`).

`hostFromUrl` maps all local file URLs to the shared `file://` rule key.
The shortcut, popup, toolbar icon, and content engine use this key; local
file paths are never stored in site rules.

`isHostEnabled` uses the most specific matching rule in `enabledHosts` or
`disabledHosts`, otherwise `defaultEnabled`. Passing `"fonts"` as the feature
uses `fontEnabledHosts` and `fontDisabledHosts` with the same matching rules.
A disabled rule wins a tie.
The global `enabled` flag takes priority over every site choice.

Embedded frames use the tab's top-level host. `policyHostForLocation` reads the
last entry of `location.ancestorOrigins`, which Chromium exposes even to
cross-origin, `about:blank`, and `about:srcdoc` frames, so embedded content follows the top-level
site's separate theme and font rules.

`hostPolicyForHost` returns the current hostname's explicit `on` / `off`
choice, or `default`. `setHostPolicy` removes that exact hostname from both
lists, then adds it to the chosen list for `on` or `off`, even when its value
matches the current default. Selecting `default` leaves no explicit rule and
restores the parent rule, if present, or the global default. Parent and sibling
rules remain intact. `toggleHostEnabled` saves the opposite of the current
effective theme state as an explicit choice; the background shortcut uses this
helper and leaves font rules unchanged. `hostPolicyForHost` and `setHostPolicy`
also accept `"fonts"` to read and edit only the font lists.

The popup's Site button controls the theme rule. The Fonts row in the same card controls
the current site's font rule when **Settings → Fonts → Override fonts** is on.
Turning that global setting off displays “Off in Settings” and disables the
popup switch. Turning it back on restores the saved site choice.

## Manifest details

- **MV3**, version must match `package.json` (`scripts/validate.mjs` enforces).
- Chromium permissions: `storage`, `fontSettings`; Firefox omits `fontSettings`.
  Both use `"host_permissions": ["<all_urls>"]`.
- Content scripts at `document_start`: `theme.css`, then `core.js`, then
  `content.js` (order matters: engine must exist before bootstrap). They run
  in matching frames (`all_frames`). With `match_origin_as_fallback`, the browser
  can match the initiating origin for frames such as sandboxed `about:srcdoc`
  articles. Only the top-level page sets or clears site layout attributes
  and column widths. Embedded documents retain their own layout markers,
  including those used by the website's X and arXiv previews.
- `icons` and `action.default_icon` list the PNGs under `icons/`; `just dist`
  copies them, and `scripts/validate.mjs` checks that they exist.
- Background service worker: `src/background/background.js`.
- Firefox uses `background.scripts`, loading `core.js` before `background.js`.
  Its stable add-on ID is `rosewash@rosewash`, minimum version is `148.0`,
  and required data collection permissions are `["none"]`.
- Command `toggle-current-site`: suggested key **`Alt+Shift+B`** (Mac:
  Option+Shift+B). Command `toggle-enabled`: suggested key **`Alt+Shift+P`**
  pauses or resumes Rosewash everywhere. Both are user-rebindable at
  `chrome://extensions/shortcuts` or `edge://extensions/shortcuts`. Firefox's
  button shows instructions for `about:addons` → gear menu → Manage Extension
  Shortcuts, since extensions cannot open that privileged page directly.
  Chrome may leave a new command unassigned
  on update, and the settings page then shows Not set.
- `src/content/picker.js` loads after `content.js` in every frame but only
  runs in the top frame.

`browserKind()` identifies Firefox by its extension URL scheme, then Edge by
its user agent. `pageRestrictionForUrl()` reports browser-internal pages and
the corresponding store restrictions; Firefox also excludes its protected
Mozilla account, support, and add-on domains.

## Content pipeline (critical path)

On every page match, roughly:

1. **CSS inject** (`theme.css`) is available but inactive until
   `html[data-rosewash-theme]` exists.
2. **`loadSettings()`** reads raw `chrome.storage.sync` (no default merge,
   so a legacy `preset` is not hidden by default `presetLight`/`presetDark`),
   replaces the cache, and marks settings loaded. No colors, fonts, or layouts
   apply before this read, so default-off and blocked sites stay untouched.
3. **`applyCachedSettings()`** resolves the site policy, applies layouts, and
   runs the engine. `theme.css` becomes active when the engine sets the theme
   attribute. A blocked theme clears page colors while independently allowed
   custom fonts remain active. Blocking fonts restores typography without
   changing page colors.
4. `storage.onChanged` and background notifications read current storage,
   replace the cache, and re-apply. A read counter discards older overlapping
   results. Notifications carry no settings snapshot.
5. `matchMedia` dark changes, `DOMContentLoaded`, `load`, `pageshow`, and
   `visibilitychange` re-apply from the **in-page settings cache**. System theme
   changes need no storage read. If the resolved palette did not change,
   ordinary re-applies skip the full DOM walk and only refresh root CSS
   variables. `DOMContentLoaded` and `load` also request a batched refresh
   to cover styles that arrived after the initial scan.
   The content script skips the diagnostic count of tinted elements when
   applying settings and acknowledging refresh requests.

### Extension context safety

Chrome leaves old content scripts alive after extension reload. Calls into
`chrome.*` then throw `Extension context invalidated`. `content.js`:

- Checks `chrome.runtime.id` before wiring.
- `dispose()` removes listeners and disconnects the observer on failure.
- Does not keep calling storage from a dead context.

### Stale style cleanup

The engine records each inline property it changes, including its previous
value and priority and the applied override. Restoration writes the previous
value only while the current declaration still matches that override. Later
website updates and untouched properties, such as X's asynchronously loaded
background images, remain in place. Restored records are discarded so the
next tint captures the current page styles.

Records are mirrored onto `data-rosewash-style-overrides`, written once per
element after each scan slice rather than once per property. A new
content-script instance calls `restoreStaleTintedElements()` on first apply to
remove orphaned tints, including those inside open shadow roots. Whole-style
snapshots from earlier versions are also cleaned up.

Attributes used:

| Attribute | Purpose |
| --- | --- |
| `data-rosewash-theme` | Active theme key for CSS (`{preset}-light` / `{preset}-dark`; legacy aliases `dawn` / `moon` still resolve in `PALETTES`) |
| `data-rosewash-tinted` | Element was touched by the engine |
| `data-rosewash-style-overrides` | Original and applied declarations for properties changed by the engine |
| `data-rosewash-had-style`, `data-rosewash-original-style` | Whole-style snapshots from earlier versions, read only during stale cleanup |
| `data-rosewash-ignore` | Opt-out marker (also in `SKIP_SELECTOR`) |
| `data-rosewash-ignored` | Root matched by a picker rule; `theme.css` link, container, and dimming rules skip it and its contents |
| `data-rosewash-player` | Detected video player root protected from theme overrides and image dimming |
| `data-rosewash-dim` | Image dimming is active; `--rosewash-image-brightness` holds the factor |

## Engine (`src/content/core.js`)

IIFE that freezes `globalThis.RosewashCore`. Tested by loading the file in a
Node `vm` context (`test/core.test.js`). Arrays returned from the sandbox need
`JSON` round-trip (`plain()`) before `assert.deepEqual` across realms.

### Palettes

Presets live in `RosewashCore.PRESETS` (28 families aligned with Codex app code
themes, plus plain Light and Dark options). Each entry has optional `light` / `dark` token sets:

`base`, `surface`, `overlay`, `muted`, `text`, `link`.

Tinted families also provide eight shared `accents` seeds: red, orange, gold,
green, cyan, blue, purple, and pink. The blue role uses the active variant's
`link` token as its primary accent. `accentColorsFor` caches emphasis, soft
background, and readable text pairings per palette and role.

Plain Light and Dark cover web pages with neutral palette tokens. The
`tint: false` marker keeps source hues for chromatic fills and disables
browser-frame theming. `listPresets` puts the plain option first, Rose Pine
second, then sorts other families by label within each variant.

Default Rose Pine (former Dawn / Moon):

| Variant | base | surface | overlay | text | link |
| --- | --- | --- | --- | --- | --- |
| light | `#faf4ed` | `#fffaf3` | `#f2e9de` | `#575279` | `#286983` |
| dark | `#232136` | `#2a273f` | `#393552` | `#e0def4` | `#9ccfd8` |

`PALETTES` is a flat map of `{preset}-{light|dark}` keys (plus legacy
`dawn` / `moon` aliases). Adding a family means registering tokens only — not
branching inside `processElement`. `muted` is also used for scrollbar tracks.

### Color parsing

Supports `#rgb` / `#rrggbb` / `#rrggbbaa`, `rgb()` / `rgba()`, and CSS Color 4
`color(srgb ...)`, `lab()`, `oklab()`, `lch()`, `oklch()` (enough for modern
Tailwind output). Lab and OKLab families convert to sRGB with the CSS Color 4
matrices, so hue survives for chromatic fills and text. Percentages scale to
each space's reference range. sRGB parsing handles numeric and percentage
channels, alpha, and missing (`none`) components. This covers computed colors from
`color-mix(in srgb, ...)` and relative RGB colors, including translucent page
headers such as Lanyon.AI's. Other `color()` spaces are not parsed.

Helpers classify opaque colors, chromatic fills and text, neutral borders,
and generated gradients. A background containing `url()` is generally treated
as media, including backgrounds with both image and gradient layers. A single
image repeated on both axes on the document root or body, with an explicit
pixel tile size, is treated as a page surface. Horizontally or vertically
repeated images can also supply the paper for a reading section.

Wide reading sections use `palette.base`. A link column up to 40% of the
viewport width uses `palette.overlay` when it sits beside a wider sibling
with headings or paragraphs and overlaps it vertically by at least half
the viewport height. Stacked cards keep their accent colors.

On a base reading surface, a linear gradient over a single image can fade
into the page color. When all RGB stops match the opaque paper, have at
least 70% opacity and end at full opacity, the engine remaps them to the
palette base while preserving their positions, opacity and underlying image.
An empty tiled strip behind a heading in the next sibling also uses the
base when the heading fits entirely inside the strip.

A transparent caption or translucent gradient positioned absolutely
over a picture counts as an image overlay when its
bounds fit within a visible `img` in the same positioning container. Rosewash
keeps the gradient and shadow and restores inherited caption ink when an
ancestor has already been tinted. Image
loads and changes to the image subtree trigger a rescan of that local container.

When recoloring text, the engine removes blurred `text-shadow` layers and
keeps zero-blur strokes. In mixed shadows, strokes that matched the original
text color follow the new color through `currentColor`.

For small panels with real text and an offset raster background, the engine
samples the visible sprite frame. It uses same-origin images or CDN images
that allow anonymous CORS. Nearly solid neutral frames become palette paper.
Sparse frames retain the artwork and let nearby text follow the palette.

### Full-page cover (`processElement`)

For each non-skipped element:

1. **Page chrome** (`header`, `[role=banner]`, top-level `nav`, Zhihu
   `.AppHeader` / `.LeanAppHeaderBar` / `.MobileAppHeader` outside
   `main`/`article`): force `palette.base` + clear generated backgrounds with
   `!important`. Text uses the final painted background. Full-size neutral
   pseudo-elements behind the header or a positioned navigation panel inside it
   can also take the base color, preserving opacity on blurred panels. Fixed,
   masked header fades on the body retain their opacity and mask. Header
   navigation uses the overlay color when expanded (`aria-expanded="true"`),
   and the text color for keyboard focus outlines.
2. **Chromatic fills** (`mapChromaticSurface`): ordinary strong fills retain
   their source hue and move halfway toward the theme's primary accent in
   OKLCH lightness and chroma. Chroma is reduced as needed to fit sRGB.
   Strong fills on buttons and links use one of eight accent roles. Pale or
   translucent fills use the corresponding soft color (14% light, 20% dark).
   Cool grays such as X's `#536471` remain neutral. Pale semantic colors use
   a lower chroma threshold so alerts retain their color role.
3. **Surfaces**: any other opaque background (or CSS gradient) maps via
   `surfaceColorFor` to `base` / `surface` / `overlay`. If that color still
   shares paper with an opaque ancestor (`colorsSharePaper`, about 12 levels
   per channel), it keeps the ancestor's fill instead. The `html` root paints
   the default canvas. A transparent `body` stays clear so it cannot cover
   artwork with a negative z-index. Document tiles that match
   the page-surface rule give way to the palette fill. Colors already matching
   one of the active palette's three surface tokens keep that role, so
   repeated scans cannot turn a page shell
   or elevated region into a different layer. Empty dark neutral circles in
   figures and elements with `role="img"`, as well as empty CSS-masked badges
   with neutral or gradient fills, use the palette foreground. Positioned
   containers with a full-bleed visible `img` child are treated as media
   backdrops. At a media boundary the engine restores the original inherited
   foreground. Gradients with a transparent stop and no underlying fill
   retain their transparency over media, including decorative frames. Covered
   sections clear full-bleed negative-z-index generated-gradient
   pseudo-elements behind their text.
4. **Text**: primary neutral text uses a readable pairing of `palette.text`
   and `palette.base`; mid-tone neutral text uses `palette.muted` on ordinary
   surfaces. Neutral labels on strong fills use their paired foreground.
   Anchors use `palette.link`; other colored text uses its theme role through
   `chromaticTextFor`. Text is adjusted against its final nearest painted
   background to reach at least 4.5:1 contrast, checking rounded sRGB output.
   For positioned, transparent text-only labels, a solid negative-z-index
   pseudo-element covering the label supplies the background for this
   calculation. This applies to inline blocks with an explicit z-index and
   to labels with `isolation: isolate`. The label keeps its original fill.
   Inheritance records retain original color identity across scan batches.
   Existing palette text and link tokens retain their roles.
   For an empty masked element whose solid fill matches its text color, keep
   the fill declaration so CSS icons drawn with `currentColor` follow the
   themed foreground.
   Generated gradients clipped to text become palette text rather than a
   painted surface. Their background image is cleared and
   `-webkit-text-fill-color` is set to `currentColor`; the original fill is
   restored when tinting is cleared. Text whose `mix-blend-mode` fights the
   resolved paper tone (such as `plus-lighter` on light paper or `multiply` on
   dark paper) resets to `normal`. Elements without non-whitespace text in
   their subtree keep their blend mode so decorative overlays can reveal
   underlying content. Thin neutral `::before`/`::after` icon bars
   on interactive controls take a readable muted fill when low contrast.
   Ordinary `code`, `kbd`, and `samp` elements and their children follow the
   palette.
5. **Borders**: neutral borders use `palette.muted`; chromatic borders use
   a readable theme role color. Existing `palette.muted` strokes retain their
   token identity. Only painted sides (`isPaintedBorder`: width above 0 and a
   style other than `none` / `hidden`) are written, and strokes matching the
   element's own fill remain untouched. Sites such as
   WordPress global styles turn an inline `border-*-color` into
   `border-style: solid`, which would frame every element.

   On transparent elements, solid borders at least 8px wide that match the
   nearest painted ancestor retain that ancestor's paper color. This preserves
   spacing borders such as the one below Dot's composer.

Low-contrast controls can use foreground treatment for neutral sprite images,
including those painted by `::before` and `::after`. Thin tracks and small
state markers preserve their relative opacity differences in the new palette.
Raster wordmarks that replace linked heading text can keep their original
backing when the surrounding surface changes tone.

For SVG images in links, buttons, and headings, standalone icons up to
48 × 48 CSS pixels, and icons up to 64 × 64 CSS pixels in list items with
buttons, the engine samples the decoded image at 32 × 32 pixels. Transparent,
nearly monochrome marks with low contrast receive a brightness or inversion
filter, and monochrome marks already readable against the paper clear a
conflicting CSS `invert(...)` filter. Transparent SVGs in links and headings
at least twice as wide as tall can also contain colored accents when a
single neutral tone accounts for most painted pixels. The filter preserves
the accents through saturation or hue rotation. Unreadable images and
other multicolor artwork keep their original rendering. Empty elements with
absolute or fixed positioning retain their radial gradients when the
background color is fully transparent and pointer events are disabled.

Controls matching both `--primary` and `--primary-foreground` use the palette
link color with a contrasting label. A neutral `--secondary` paired with
`--secondary-foreground` uses the overlay and text colors for hover and focus.

Inline SVGs with text, compact icons up to 48 × 48 CSS pixels, and compact
footer wordmarks use a separate paint pass. Animated lettering can inherit a
corrected fill token scoped to the wordmark. An opaque rectangle covering the viewport
within half a CSS pixel sets the plot background to `palette.base`. The first
opaque neutral panel can also qualify when it sits inside the viewport and
covers more than half its area, leaving margins for axes. Panels with subtle
neutral borders on transparent diagrams use `palette.surface`.

When the original opaque background and the themed background are both light
or both dark, diagrams with text retain authored shape fills and strokes.
This keeps shaded regions and muted marks distinct. The same rule covers
compact multicolor SVGs and standalone legend symbols inside figures or
elements with `role="img"`. On the document canvas, marks sharing the first
label's ink still receive contrast checks because the initial CSS cover can
hide the original page color. When switching between light and dark plot
backgrounds, neutral outlined panels close to the original paper use
`palette.surface`, and faint guides retain their relative contrast.

Label contrast accounts for the rectangles behind the text, compositing
translucent layers over the nearest opaque rectangle or plot background.
When an SVG label paints a neutral stroke before an opaque fill, the stroke
uses that local background to mask lines behind the text. Stroke-only labels
still receive foreground contrast checks.
The engine preserves paint servers and definitions. Text over image-backed
content retains its authored paint. The skip list protects media, canvas,
iframes, form controls, editors, rendered formulas, and
`[data-rosewash-ignore]`.

Transparent single-line text inputs without a background image use their
surrounding surface for contrast checks. Low-contrast text and placeholder
colors are corrected independently. Fields with their own fill or a media
backdrop keep their native colors.

For `img.latex`, the engine checks the selected image URL for a `latex`
expression, neutral `fg` and pure black or white `bg` with at least 4.5:1
contrast. It inverts the image when the paper tones differ and uses
`multiply` on light surfaces or `screen` on dark surfaces. Images over
media and those with existing filters or blend modes keep their rendering.
Image loads trigger a fresh check when the selected source changes.

### Video players

Muted loops without controls can share a full-size, noninteractive,
`aria-hidden` background layer with a poster and shading. When the surrounding
paper switches between light and dark, the engine inverts the unfiltered
layer as a unit, rotates its hue by 180 degrees, and applies 45% opacity.

The engine walks up from each rendered `video` to find the outermost container
that contains the video, shares its center, and matches its width or height.
This accounts for letterboxing and includes overlays and controls that are
siblings of the video. The walk stops at page and article boundaries. Video
insertion, removal, or resizing can change the detected root. The scan queue
restores any inline overrides inside a newly protected player.

### CSS variable remapping

Pseudo-elements cannot take per-element inline tints.

- **`theme.css`**: while `data-rosewash-theme` is set, force ChatGPT surface
  tokens and Substack publication tokens on root / `.dark` scopes; pin sticky
  footer fade pseudos (`thread-bottom-container`, `threadFooterContentFade`)
  to `--rosewash-base`; cover SPA roots plus Substack shells (`#entry`,
  `.use-theme-bg`, `.intro-popup`). Gemini's full-width composer
  container and its `::before` fade use `--rosewash-base` to match the chat
  canvas while the input card keeps its own surface role.
- **Aligned Math** (`src/sites/alignedmath.css`): paint the full-width composer
  fade on a pseudo-element using `--rosewash-base`. This retains the original
  transparency stops outside the engine's background flattening pass.
- **Engine** (`SURFACE_VAR_*` / `TEXT_VAR_*` / `FORCED_SURFACE_VARS` in
  `core.js`): rewrite matching root custom properties to palette colors with
  `!important`. The root property `--paper` maps to the palette base when
  its color has at least 90% opacity. The exact names `--ink` and
  `--title-ink` match the text rule.
  Suffixed names such as `--ink-purple` can supply colors to figures and
  retain their original values. The page keeps control of `--foreground` and
  `--muted-foreground` so native input text and placeholders keep colors that
  match their fills. Known ChatGPT / Substack surface names are forced even
  for unparseable values. Records retain original and applied values and
  priorities.
  Restoration writes the original declaration only if the current value and
  priority still match the applied override. Later website writes survive;
  re-applying captures them as the new original before tinting again.
- **Row highlights**. A transparent, positioned row with `isolation: isolate`
  can animate a background behind its text using an empty, absolutely
  positioned `::before` or `::after` with a negative z-index. For these layers,
  `highlightColors` maps nearly opaque neutral tokens ending in
  `-background-secondary` and `-border-secondary` on the row to the palette's
  surface and muted colors. The page controls hover, focus, and transitions.
  On base paper, text uses the lower-contrast of the base and highlighted
  surfaces when choosing readable ink.

### Scan slices

Scans run through a queue in document order, so ancestors are painted before
their descendants. A DOM iterator discovers nodes within the same 8 ms
budget as style processing. The initial batch visits up to 128 nodes and
subsequent batches visit up to 512. Protected formula subtrees
skip style reads; inherited custom fonts and unchanged theme tokens avoid
redundant writes. A batch restores the elements
it is about to refresh, reads the computed properties it needs, then writes,
so styles recalculate once per batch. Font-only elements read `font-family`.
Tinted elements read border widths and colors only for visible border styles.
Queued subtree roots and descendants keep their previous tint until their
batch runs. Only the document root resets before its theme tokens are applied.
When a queued element
still has its applied fill, the engine transforms the recorded original color.
A document refresh, theme change, or clear resets the queue. Completed jobs
release their DOM references as the queue advances.

### Backdrop canvases

An absolute or fixed wrapper with `pointer-events: none` and a single canvas
child can shade the artwork with a full-size `::after` linear gradient.
The engine maps neutral RGB stops to the palette base, preserving each
stop's opacity and position. This works independently of canvas sampling.

Canvas pixels cannot take CSS surface colors. A `canvas` covering at least
half the viewport (or spanning at least 80% of its width and a tall band) is
treated as a painted backdrop: the engine draws the
canvas scaled into a 64px scratch context (`willReadFrequently`), averages
the luminance of opaque pixels, and sets `filter: invert(1) hue-rotate(180deg)`
when the tone fights the resolved palette (dark canvas under a light
palette, or the reverse). On light themes, inverted backdrops with a negative
z-index on the canvas or its parent receive additional brightness and
contrast adjustments to keep bright lettering distinct. Samples between the two thresholds keep the
current state so animated canvases do not flicker. The sampler clears its
scratch area before each draw so transparent pixels never inherit the
previous image. If a read fails, the engine discards the scratch context
so a tainted canvas cannot prevent later reads.

WebGL may discard its drawing buffer after compositing. For a completely
blank backdrop sample, the engine retries once in the next animation frame.
Pending reads share one callback, which is canceled on teardown.

An `aria-hidden` canvas with a zero-opacity sibling textarea can render
editor text even in a small region. When less than 60% of the sample is
painted, the engine treats the pixels as ink and checks their tone against
the nearest themed surface. This requires a transparent CSS background
without an image and a non-media surface.

Other mostly transparent canvases, canvases the browser cannot read back (tainted sources, WebGL
frames it does not expose), small canvases, and picker-ignored subtrees
stay untouched. Sampling never calls `getContext` on the page canvas, so it
cannot lock a fresh canvas into 2D mode or trip readback warnings. The
filter uses the same inline-style records as tints, so palette changes and
`clear()` restore it.

For an unsampled canvas large enough to qualify at its full height, an
`IntersectionObserver` watches a 180px margin above and below the viewport.
On approach, `requestIdleCallback` schedules a read of that canvas alone
with an 80ms timeout. The first successful sample ends observation. A blank
canvas remains eligible on a later approach. Changing themes or clearing
the engine disconnects the observer and invalidates queued callbacks.

The engine also checks on apply and throttles checks after scroll and scan
flushes to once every 500 ms. A covering canvas with zero intrinsic width
or height gets a follow-up after 250 ms. These checks catch lazy drawing
and changes to visible animations without reading pixels every frame.

### Shadow DOM

Open shadow roots are queued right after their host, remembered, and observed
with the same options as the document. Ancestor lookups for shared paper and
page chrome cross from a shadow root to its host. Restore, stats, and stale
cleanup include shadow content. Closed shadow roots, and custom elements that
attach a shadow root after their host was scanned, are not covered.

### MutationObserver

- Observes added nodes and class changes. New subtrees are scanned directly;
  class changes restore and rescan only the affected subtree.
- Inserting or editing a `style` element, or loading a stylesheet `link`,
  reads that sheet's rules. Only rules that declare colors, backgrounds,
  borders, fonts, or custom properties matter; their selectors are queried in
  the sheet's own document or shadow root, and the matched elements refresh as
  subtrees. A rule that matches `html` refreshes the whole page, as do sheets
  whose rules cannot be read (cross-origin links) or selectors that cannot be
  queried. Unrelated rules, such as `will-change` styles injected on X, cause
  no refresh.
- Pending scan requests share ancestor lookups and refresh only the outermost
  queued subtrees. A queued document refresh already covers pending stylesheet
  targets. The observer skips inline style changes to avoid a scan loop.
- Coalesces to **`requestAnimationFrame`** (not a multi-hundred-ms debounce)
  so SPA navigations cover before the next paint when possible.
- Restore walks **connected** `[data-rosewash-tinted]` nodes. Detached feed
  cells are not kept in a strong `Set`, so infinite-scroll pages can GC them.

### Apply / clear rules

- Disabled or blocked host → `clear()` (restore inline styles, CSS vars, drop
  theme attribute, disconnect observer).
- Plain Light / Dark → apply the selected neutral palette.
- Theme overrides off → restore page colors and stop image dimming. The UI
  previews the corresponding plain palette and retains `presetLight` and
  `presetDark`. DOM scanning continues when custom fonts are active.
- Theme/mode change → full rescan that restores each element in its own
  slice. Switching to a state with nothing to scan restores everything at once.
- Same resolved theme (tab focus, `pageshow`) refreshes root CSS
  variables and keeps the observer, but does **not** walk the whole document.
  New nodes still arrive through the mutation scan.
- Page completion and stylesheet updates explicitly request a refresh even
  when the resolved theme is unchanged. Pending scans and stylesheet listeners
  are removed on clear or disconnect.
- First apply, palette changes, and rule changes clear and rebuild the
  `data-rosewash-ignored` marks during the rescan. Legacy
  `data-rosewash-kept` marks are removed.

## Custom fonts

`core.js` registers local `FontFace` objects in `document.fonts`. English and
Chinese faces have separate Unicode ranges; MathML and monospace faces cover
all characters but are applied only to their respective content.
`createFontFaces` constructs the same definitions for page rendering and settings
previews. Static families register Regular (400), Bold (700), Italic (400), and
Bold Italic (700). Local sources use common full and PostScript face names;
variant sources contain only that variant's names. Selected names ending in
Regular also resolve sibling styles from their shared base name.

Families explicitly ending in the word Variable register normal and italic
faces with a `1 1000` weight range. The browser limits this range to the font's
actual supported weights. This naming rule covers families such as Inter Variable;
it does not inspect font metadata or detect every variable family.

`registerFontFaces` adds and loads the faces, removing any that fail to load.
An unavailable variant then leaves the family's other faces eligible for normal
browser matching and synthesis. The engine deduplicates family aliases before
prepending them to a page's font stack.

Only the font family is replaced; page sizes, weights, italics, and line spacing
retain their CSS values. Separate heading/body choices and additional static
weights remain planned in `PLAN.md`. `test/fixtures/font-styles-page.html` provides
regular, bold, italic, bold italic, heading, mixed-text, and code samples.

Font routing uses the same batched computed-style snapshots as tinting.
Native `math` descendants use the math face; `pre`, `code`, `kbd`, `samp`,
and computed monospace text use the monospace face. SVG, KaTeX, MathJax,
editors, icon fonts, and opt-out elements retain their original font stacks.
The original page stack remains after each custom face for uncovered glyphs.

Changing fonts restores styles and rescans even when the palette is unchanged.
Disabling the extension, blocking fonts for the site, or turning custom fonts off
removes the registered faces and restores inline font declarations and priorities.
Newly added subtrees receive the current font settings through the observer.

## theme.css

Active only under `html[data-rosewash-theme]`:

- Sets `--rosewash-*` tokens and `color-scheme`.
- Paints the base on `html`. The engine reads the original body colors
  before applying the palette so artwork can retain inherited lettering.
- Covers common SPA roots (`#react-root`, `#root`, `#app`, `#__next`) and
  Substack shells (`#entry`, `.use-theme-bg`, intro popup). Generic `main` and
  `#main` containers use the engine's surface rules so artwork and fixed
  navigation remain visible through transparent content.
- Forces Zhihu header shells and descendant text/links with `!important`
  (`:is(div, span, a, …)`, not `:not(svg *)`).
- Selection and default link colors.

This is the first-frame layer; nested boxes still need the JS engine.

## Background settings queue

`src/background/background.js` loads core with `importScripts` in Chromium;
Firefox loads it first through `background.scripts`.
All settings writes run through `settingsQueue`: popup edits, options saves
and resets, and the site-toggle shortcut. Each operation reads current storage,
normalizes and merges its edit, then applies `storageChanges(raw, settings)`:
only changed items are written, so a no-op save costs no sync write quota.
Legacy keys (`mode`, `preset`, `ignoredElements`) and `ignored:<host>` items
for sites without rules are removed after the new items land.
A rejected operation reports an error without blocking later saves.

`mergeSettingsEdits(latest, baseline, edited)` applies fields changed from the
UI baseline. Host lists merge additions and removals with the latest lists.
`ignoredElements` merges the same way per host, so a picker save made while the
settings page is open survives that page's next automatic save.
An explicit addition removes the same hostname from the opposite list; if the
edited form includes it in both lists, the disabled rule wins. Other hosts and
untouched fields retain external changes.

The popup sends every edit immediately. Once received, the worker owns the
save even if the popup closes. Message handlers accept write requests only
from this extension's UI pages, checking the sender ID and extension URL.
Replies use `{ ok: true, settings }` or `{ ok: false, error }`.

The picker's `rosewash:ignore-element` message is the only write accepted from
a content script. It must come from this extension and from the tab's top
frame (`frameId` 0); the host is taken from the sender tab's URL, never from
the message. The worker appends the selector and notifies that tab.

`toggle-enabled` flips `enabled` and notifies all tabs.

The worker also sets a per-tab toolbar icon with `chrome.action.setIcon`:
`icons/icon-*.png` when the popup's Site control is allowed, `icons/icon-off-*.png`
when it is paused globally, the site is off, or the page is protected. Independent
font rules do not keep the icon active when Site is blocked. Icons refresh when
a tab starts loading or changes URL, on every sync storage change, and on startup
and install.

Icon writes use the callback form and read `runtime.lastError` there. A tab
that closed while its icon loaded needs no further update; other icon errors
propagate to the existing error logger.

The `toggle-current-site` command resolves the command tab (or active tab),
skips protected pages, and calls `toggleHostEnabled` against current settings.
After saving, it notifies that tab; UI saves notify all tabs, and the popup's
Refresh requests a rescan in each frame of its tab. The top frame acknowledges
the request and the popup reports a delivery failure. Save notifications
contain only `{ type: "rosewash:settings-updated" }`. Content scripts read
current storage before applying, so delayed notifications cannot restore an
old snapshot. Notification responses never block the next save.

## Popup & options

**Popup**

- Uses a 292px classic layout: host, global switch, appearance, light and dark
  palette selectors, Fonts switch, site controls, and Settings / Refresh.
- Pick sits immediately before Allowed / Blocked. The site button saves an
  explicit on/off rule. While Rosewash is paused globally it shows Paused and
  is disabled. Storage changes update the open popup.
- Private tabs use existing site rules. The popup disables the site and font
  toggles and Pick. The background skips the site shortcut in private tabs and
  verifies the source tab before persisting a site rule or selection.
- X, Zhihu, Bilibili, YouTube, and arXiv layout switches appear only on their matching hosts. Font
  choices, image dimming, widths, site lists, and shortcut bindings live in
  settings. The popup Fonts switch edits the current site's font rule.
- Browser-protected pages show Unavailable with a reason and disable the site
  button, picker, and Refresh.
- Every edit sends its baseline and edited settings to the worker immediately.
  Pending edits remain visible until saves finish, then current storage reloads.
- Pick starts the top-frame element picker and closes the popup. It is disabled
  while globally paused, blocked on the site, or on a protected page.
  On touch screens, a tap previews the element and Ignore saves it. Cancel
  closes the picker without saving.
- Hide ads appears in the popup on X and shares its setting with
  Settings → Sites → X.

**Options**

- Theme, Fonts, and Sites each have a tab. Browsers with the commands API
  also have a Shortcuts tab.
- Theme groups built-in and custom palettes separately for each appearance.
  The palette rail switches palettes for the active appearance. The add card
  under **Custom** starts a named copy from a palette of the same appearance.
  Saving a new palette selects it. Editing keeps the current selection and
  refreshes open pages when their active colors change. Deleting the selected
  palette restores Rose Pine for that appearance.
  Settings chrome follows the selected palette and system appearance, and
  turns plain when Override theme is off, matching the popup.
- Override theme and Override fonts are independent switches. Theme overrides
  use `colorOverridesEnabled`, which defaults to true for existing installs.
- Changes save automatically through the background merge queue. Text and
  sliders debounce by 350ms; change, tab switches, page hiding, and page exit
  flush pending input. Each edit advances its baseline before sending, so
  rapid reversals remain ordered. Save responses leave current form edits intact.
- Storage changes from the popup, picker, or shortcuts re-render the page once
  no input is pending and no save is in flight. A focused site list keeps the
  user's typing.
- Saving / Saved feedback clears after success; failures remain visible.
- The shared font picker enumerates system fonts in Chromium with
  `chrome.fontSettings.getFontList()`. Its searchable list is capped at 280px,
  scrolls, and opens above the field when space below is limited. Arrow keys
  navigate, Enter commits, and Escape closes; searching never saves a font.
  In Firefox, its four fields accept
  installed font names directly; blank fields preserve page fonts. Four
  independent previews use the same local FontFace definitions as pages.
  Enumeration and preview errors are shown.
- Clean Layout includes the global Hide top banners switch above the X, Zhihu,
  Bilibili, YouTube, and arXiv layout switches. Hide top banners defaults to off.
  X, Zhihu, Bilibili, and arXiv each expand independently to show the column
  width slider. The X row also expands to show Auto-expand reply text and Hide
  ads. The Zhihu row includes an independent auto-read switch.
  Always on / Always off lists and ignored elements follow.
- Images use one row for the dimming switch, brightness slider, and percentage.
  The slider is disabled while dimming is off.
- Shortcuts shows actual bindings or Not set. Change shortcuts opens Chromium
  shortcut settings or displays Firefox's manual instructions; bindings refresh
  on opening, focus, and return.
- Removing an ignored-element rule saves immediately through the per-site merge.

## Top banner cleanup

`src/content/banners.js` runs when Rosewash and `hideTopBanners` are enabled.
Theme and font site rules do not gate it.
Viewport hit tests collect at most about 100 candidate boxes near the top.
Checks combine width, height, position, short text, names, links, and controls.
Navigation containers and article content are excluded. A bar inside navigation
can qualify if its name, a `data-announcement` marker, or an explicit dismiss
label such as `Dismiss announcement` identifies it. For marked bars, repeated
carousel links count once per destination. The position check recognizes
announcements with a marker or dismiss label inside sticky or fixed headers
after scrolling. Alert/status roles and recognized maintenance, security,
account, and consent notices are preserved, with one exception for live
statuses that serve as explicitly marked site announcements. Inside frames,
main content, and live statuses, a bar must have a notice marker such as
`data-slot="banner"`, a dismiss button, and a labeled site notice region.

DOM changes, scrolling, and resizing schedule checks at most once per 120ms.
The outermost qualifying box receives `data-rosewash-banner-hidden`; the shared
stylesheet removes it from layout. Switching off or disposing the controller
removes its marks and stops observation. This is conservative detection rather
than a site filter list, so unfamiliar structures may need additional rules.

Dot's full-width composer fade uses the page canvas instead of a card surface.
Its locally captured `--color-background-primary` token also follows the active
palette, keeping both the fade and the bottom spacing on the page color.

## Element picker

`src/content/picker.js` starts on `rosewash:start-picker` from an extension
page. It draws a highlight box and a tooltip inside a closed shadow root on a
host marked `data-rosewash-ignore`, so neither the engine nor page styles
touch it. The overlay reads current settings and uses the resolved palette's
`surface`, `text`, `muted`, and `link` tokens. Pointer movement selects the element under the cursor, read from
`composedPath()` so open shadow roots resolve to the inner element. ↑ widens
the selection to the parent and ↓ steps back. Clicks and pointer presses are
blocked in the capture phase, so selecting a link does not follow it. A click
saves the selector; Esc cancels.

`selectorForElement(element, countMatches)` in `core.js` builds the shortest
`>` path that matches only the element in its document or shadow root. It
prefers ids without long digit runs, then the tag with up to two stable
classes, and adds `:nth-of-type()` among same-tag siblings. Hashed build
classes (`css-1jxf684`, `r-bcqeeo`) and state classes (`is-active`, `open`, …)
never anchor a selector.

The engine joins the site's queryable selectors into one list and marks each
matched root `data-rosewash-ignored` while queuing it. Elements that
match it, or sit inside a match across shadow boundaries, are skipped by the
scan queue: no tint and no custom font. Changing the list restores and rescans
like a palette change, so newly ignored elements return to their page styles.

## Image dimming

`applyImageDimming` sets `data-rosewash-dim` and
`--rosewash-image-brightness` on `html` only when `dimImages` is on and the
resolved theme is a tinted dark palette. Plain Dark applies neutral page
colors with image dimming off.
`theme.css` applies `filter: brightness(...)` to `img` and SVG `image` elements
outside detected players and picker-ignored subtrees. `clear()` removes the
attribute and variable from `html`. The stylesheet does not reach inside
shadow roots, and CSS background images are not dimmed.

## X compact layout

`manifest.json` injects `src/sites/x.css` and `x.js` on `https://x.com/*` at
`document_start`. The content runtime marks X with `data-rosewash-x-compact`
when Rosewash is enabled, X is not blocked, and `xCompactLayout` is true.

- From 720px, `x.css` collapses X's native navigation to an 88px rail and
  hides the right sidebar and floating dock. The main column and timeline
  share the selected width. The column centers in the space beside the rail
  and shrinks to keep at least 12px clear on either side. A 52px icon has an
  18px inset from the left, which also sets the rail's top inset. The column's
  vertical dividers use a translucent foreground color. The rail and profile
  cards use X's native interactions. Below 720px, the layout follows X's defaults.
- The `Legacy X (rweb)` section scopes the old layout to the banner, which
  stays mounted while navigation replaces the primary column. Remove the
  section once X finishes migrating signed-in traffic.
- The independent `xAutoExpandReplies` switch in Settings → Sites → X.com
  defaults to off. The content runtime sets `data-rosewash-x-expand-replies`
  while Rosewash and the site are enabled. At any viewport width, `x.js` finds
  the current post by its permalink and clicks inline expand buttons for
  replies in subsequent rows of the same thread. Each row can contain several
  replies. On legacy X, the timestamp link identifies the current post in
  the primary column. The scan skips empty cells and stops at the next
  standalone section heading. Both layouts leave quoted posts alone and
  recheck replies when links change, rows appear, or the user navigates.
  A `WeakMap` tracks clicked buttons by post ID so recycled buttons can
  expand a different reply.
- When `xHideAds` is enabled, the content runtime sets `data-rosewash-x-hide-ads`
  on the top-level X page. `x.css` hides promoted feed rows using the legacy
  placement wrapper or the redesigned site's disclosure markers. In indexed
  rows without a disclosure marker, a promoted card has an author, adjacent
  destination and source links in the attachment, and no timestamp. This
  check uses the post structure independently of the interface language.
  The rules also apply to newly mounted rows. Pausing Rosewash restores the rows.
- `test/x-layout.test.js` covers the rail, centering, timeline width, and
  reply expansion across navigation and virtualized rows.

## Shared section navigation

The manifest loads `src/sites/contents.css` and `contents.js` before the
Zhihu and arXiv adapters. Each adapter passes a disclosure, its reading
column and pairs of links and targets to `RosewashContents.mount`.
A `ResizeObserver` and window resize listener measure the left gutter.
With at least 174px available, a sticky 160–250px list sits 10px away from
the text. Its title is inert and the list stays open. The reading column
retains its position and width.

On scroll, the current entry receives `aria-current="location"`. The list
scrolls independently to keep that entry visible. The adapter calls the
returned cleanup function to disconnect observers, remove window listeners
and clear the current marker when it restores the page.

## Zhihu clean layout

`manifest.json` injects `src/sites/zhihu.css` and `zhihu.js` on `zhihu.com`,
`www.zhihu.com`, and `zhuanlan.zhihu.com` at `document_start`. The content
runtime marks Zhihu hosts with `data-rosewash-zhihu-layout` when Rosewash is
enabled, Zhihu is not blocked, and `zhihuArticleLayout` is true. `zhihu.js`
adds a page marker at every viewport width: `data-rosewash-zhihu-home` on `/`, `/follow`,
and `/hot`; `data-rosewash-zhihu-question` on `/question/{id}`; and
`data-rosewash-zhihu-article` on `/p/{id}`. The isolated content script listens
to the native `navigation.currententrychange` event, covering page-world
`history.pushState` / `replaceState` and browser back/forward navigation.
The observer only watches the layout attribute on `html`.

- `zhihu.css` hides article top bars and extra side chrome, then centers
  reading content at the selected width. Home, question, profile, and other
  non-article pages retain navigation and its native top clearance. Reading
  width variables are scoped to content so the header keeps its own layout.
  The width shrinks to the available viewport with 24px gutters. Question headers clear native minimum
  widths; author details shrink beside follow buttons. Topic metadata, home
  composer tools, and content action bars wrap as needed. Fixed answer actions
  and their placeholders use the reading-column width after resizing.
- On articles, `zhihu.js` builds the side list from headings with IDs inside
  `.Post-RichText`. It inserts the list before the text container so Zhihu
  can replace the container's children. A section jump leaves 24px above
  the heading. When the list cannot fit, the native compact trigger stays in
  the gutter and opens Zhihu's dialog. If Zhihu retains its desktop catalog
  during a resize, that catalog moves above the text.
- `test/zhihu-layout.test.js` covers the hide/center rules, route markers,
  and width setting.

Popup and options load `src/content/core.js` for `PRESETS` / `listPresets` /
`normalizeSettings`. Engine + background also share `core.js`.

## Zhihu auto-read

The Settings → Sites → Zhihu switch defaults to off. The manifest loads
`src/sites/zhihu-read.js` before the shared content runtime on Zhihu hosts.
The runtime enables it only when Rosewash and the site's theme rule allow it.
A visible top-level page checks unread counts on activation and every minute
after the previous check finishes. Hiding the page or disabling the feature
cancels pending requests.

The script marks unread notification groups as read and pages through the
available common and stranger inboxes. For each unread conversation it sends
a PUT request to `messages/read/{participant.id}` and subtracts the conversation’s
`unread_count` from the remaining message count after the request succeeds.
Zhihu’s batch endpoint can return HTTP 204 while leaving system messages unread.
It uses the signed-in account and leaves message history intact.
`test/zhihu-read.test.js` covers request selection, pagination, visibility,
cancellation, and unmatched unread counts.

## Bilibili clean layout

`manifest.json` injects `src/sites/bilibili.css` and `bilibili.js` on Bilibili
hosts at `document_start`. The content runtime sets
`data-rosewash-bilibili-layout` when Rosewash and `bilibiliLayout` are enabled
and the site theme rule allows it, and sets
`data-rosewash-bilibili-expand-desc` independently when `bilibiliAutoExpandDesc`
is enabled. The site script adds route markers for
home, dynamic/popular feeds, videos, and read/opus articles. Native navigation
events update the markers; disabling the layout removes them.

- Shared rules clear Bilibili's fixed `1044px`/`1100px` desktop minimum widths
  on `#app` and `.bili-header` so narrower viewports do not overflow
  horizontally, while keeping native header height and controls.
- Home keeps category navigation in normal document flow above a responsive
  video card grid (`auto-fill`). Its fixed duplicate, spacer, right-side
  promotional links, hero banner, carousel, live promotions, and ad cards are
  hidden.
- The top bar hides Anime, Live, Game Center, Member Shop, Manga, Esports,
  client download, promotional activity links, trending search lists, Creator
  Center, Upload, and Premium entries while keeping home, search, and account
  shortcuts. Link-based rules match each entry's own anchor, excluding links
  inside popovers.
- Video pages use a responsive two-column layout that scales the player cleanly
  to its column in normal and widescreen modes (leaving web fullscreen, native
  fullscreen, and mini-player native). In widescreen mode and below `860px`,
  pages stack into a single column with `display: contents` + `order` so UP
  info and episodes stay above comments without reparenting `#commentapp`.
- Video pages hide recommendations, promotions, the danmaku list box, tags, BGM
  cards, copyright notices, danmaku-bar clutter, and secondary UP actions while
  preserving title, stats, player, toolbar, description, compact single-row UP
  info, folded episode collections, and comments.
- Comments stay in their native parent and use a fixed, independently scrolling
  panel below the right column's modules whenever enough space is available
  (`>= 260px` wide and `>= 200px` tall) outside widescreen/fullscreen/mini modes.
  Shared `adoptedStyleSheets` keep comment avatars, nested replies, and action
  bars compact and clean without level/VIP badges, reconciling detached roots
  and skipping shadow traversal on pure window scroll.
- Comment scrolling notifies Bilibili's window scroll listeners (guarded against
  re-entering the layout's own scroll handler) so subsequent pages keep loading.
  The floating comment input aligns with the panel, reserves bottom scroll space,
  and hides the duplicate inline editor once focus leaves it.
- When `bilibiliAutoExpandDesc` is enabled on video pages, `bilibili.js` waits
  for hydration and expands `#v_desc`'s toggle button once per route while
  respecting manual collapse.
- Dynamic feeds and articles use `--rosewash-bilibili-column`, shrinking to
  the viewport with 24px gutters, hiding feed ornaments, and truncating UP list
  names cleanly.
- Shared theme rules cover Bilibili header and comment tokens, including
  inherited tokens in open shadow roots. Player and thumbnail overlays keep
  their native contrast.

`test/bilibili-layout.test.js` checks route changes, panel geometry, player
modes and single-column thresholds, shadow stylesheet reconciliation, auto
description expansion, delayed and replaced components, episode folding, scroll
listener cleanup, selectors, and settings wiring.

## YouTube home grid

`manifest.json` injects `src/sites/youtube.css` on `youtube.com` and
`www.youtube.com`. The top-frame content runtime sets
`data-rosewash-youtube-layout` when Rosewash and `youtubeLayout` are enabled,
independently of the site's theme rule. The option is off by default and has
one switch in the matching popup and the Settings YouTube card.

- The home feed's native `ytd-rich-grid-renderer > #contents` becomes a grid
  scoped to `ytd-browse[page-subtype="home"]`. Cards have a 220px minimum width
  that shrinks to fit narrower containers, with 20px column and 28px row gaps.
  Native per-card widths and margins are cleared; shelves and continuation
  elements span the grid.
- Shorts navigation entries, channel tabs, shelves, and individual cards hide
  at their outer container so they leave no empty slots. CSS also applies to
  items loaded later.
- Ordinary watch pages keep their native layout. No nodes move and no extra
  YouTube script is injected; native page attributes handle client-side route
  changes. Turning the option or Rosewash off restores native styles.

Core, content, and settings tests cover normalization, theme-independent
activation, global pause, and saves through both interfaces. Browser checks
cover responsive columns, continued feed loading, and watch-page navigation.

## arXiv immersive layout

`manifest.json` injects `src/sites/arxiv.css` and `arxiv.js` on `arxiv.org`
and `www.arxiv.org` at `document_start`. The content runtime sets
`data-rosewash-arxiv-layout` when Rosewash and `arxivLayout` are enabled and
the site's theme rule allows it. Palette tinting is independent of the layout.
The site script sets `data-rosewash-arxiv-page` to `home`, `abs`, or `html`.
Search, list, account, and PDF routes keep their native layout.

- Home keeps search and all eight subject groups visible. The subject index
  sits in the left gutter when it fits and wraps above the groups otherwise.
  Links target named, focusable sections. Subcategories form borderless grids.
  When a subject and its sole archive share a name, the archive link becomes
  the section heading.
- Abstracts place the original PDF, HTML and TeX links to the right of the
  authors. The links wrap below the names on narrow screens. Lists of more
  than eight authors show the first three names and a count of the remaining
  authors. Expanding the list reveals every author link, including those
  hidden by arXiv.
- Below the abstract, a compact row shows the version date, versioned arXiv
  ID, DOI and native BibTeX button. Details expands the original dateline,
  metadata table, submission history, license and ancillary files. The
  related-paper links and category switcher share a second row when they fit.
  Turning the layout off restores the original labels and node positions.
- HTML papers use the native contents links in the shared side list. Narrow
  windows use a sticky Contents control that closes on a section jump.
  Escape closes a focused disclosure. The authors disclosure also holds
  any paragraph with a LaTeX conversion error immediately before the title.
  Equations scroll inside the column and portrait images can shrink within
  their panels without changing figure order.
- The width defaults to 720px. Saved choices in `arxivColumnWidth` apply through
  `--rosewash-arxiv-column`, with 20px side gutters (16px on narrow screens).
- CSS marks the shell immediately. DOM moves wait for parsing to finish and
  preserve the original nodes, IDs, and listeners. Comment markers record their
  positions. Turning the layout off restores them and removes added wrappers.
  The script watches only the layout attribute and listens for page lifecycle
  events and `rosewash:arxiv-layout-change`.

Core, content, and settings tests cover normalization, policy gating, and
shared persistence of the layout and width settings.

## Messaging contract

| Message type | Direction | Purpose |
| --- | --- | --- |
| `rosewash:edit-settings` | popup / options → background | Merge `baseline` and edited `settings` into current storage |
| `rosewash:set-host-policy` | popup → background | Apply `host` and `policy` for `feature: theme|fonts` (theme by default) to current settings |
| `rosewash:reset-settings` | options → background | Save defaults through the write queue |
| `rosewash:reapply` | popup → background → content | Read current settings and rescan the target tab. The top frame acknowledges the request. |
| `rosewash:start-picker` | popup → content (top frame) | Start the element picker |
| `rosewash:ignore-element` | picker → background | Save `selector` for the sender tab's host |
| `rosewash:settings-updated` | background → content | Read current storage, apply, and respond with `stats` |

Storage remains the source of truth across tabs and the service worker.

## Testing & packaging

### Store publishing

The release workflow builds and publishes the release archives first, then calls
three independent store workflows. Tag pushes upload and submit to every store
unless the tag annotation contains an exact `[skip stores]` line. That marker
sets the release job's store output to `none`, so all three store jobs skip
while the GitHub Release archives still publish. The tag ref must be present
and readable before routing succeeds. Manual runs can select one store,
disable submission, or select `none` to create only the GitHub Release.
Upload failures remain visible as failed jobs. Upload
and submission requests are never automatically retried: inspect the store's
state before rerunning a failed job.

| Store | Repository variables | Repository secrets |
| --- | --- | --- |
| Chrome | `CHROME_PUBLISHER_ID`, `CHROME_EXTENSION_ID`, `CHROME_WORKLOAD_IDENTITY_PROVIDER`, `CHROME_SERVICE_ACCOUNT` | None; GitHub identity obtains a short-lived token |
| Edge | `EDGE_PRODUCT_ID` (Partner Center product GUID) | `EDGE_CLIENT_ID`, `EDGE_API_KEY` |
| Firefox | `FIREFOX_ADDON_ID` | `FIREFOX_API_KEY`, `FIREFOX_API_SECRET` |

Chrome uses Workload Identity Federation restricted to this repository's main
branch and version tags. Link its service account in the Chrome developer
dashboard and enable the Chrome Web Store API in the account's Cloud project.
No service account private key is stored. Edge requires its Publish API to be
enabled. Firefox requires a verified email and a complete API secret; the API
key page masks the secret after reloading. Store credentials belong in GitHub
Secrets, never in repository files or logs.

Each store workflow accepts `tag`, `submit` (default true), and `check_only`
(default false). Chrome and Firefox check-only runs authenticate and read store
state. Edge has no documented read-only product authentication endpoint, so
its check-only mode validates configuration and the package locally and reports
that server authentication has not been verified. Firefox `submit: false`
uploads for validation without creating a listed version; Chrome and Edge leave
the uploaded package as a draft. The scripts live in `scripts/upload-*.mjs` and
their protocol tests run with `just check`.

If a job stops after a store accepted its upload, inspect that upload before
rerunning. The manual Edge workflow accepts `resume_upload_id` to continue
polling an existing upload operation. To submit to Edge, start a fresh upload
of the target tag's ZIP. The workflow checks its manifest version before
uploading and submitting the draft. Firefox accepts `upload_id` to validate
and submit an existing upload. Both recovery paths skip the package upload.

Prepare a new release by updating both version fields and adding its changelog
section, then push the matching version tag. A tag must identify the packaged
version. Store reviews are separate from successful API submission.

```sh
just test       # node --test test/*.test.js
just validate   # manifest + required files + --check scripts
just check      # tests, browser manifests, and website assets, translations, and contrast
just dist       # copy manifest + html + src → dist/ (Load unpacked)
just reload     # macOS Ardia / Helium: stage dist/ and reload its installed extension
just package    # check + dist + zip → release/rosewash-vX.Y.Z.zip
just clean      # remove .tmp and local debug leftovers
```

| Area | How |
| --- | --- |
| Engine unit tests | `test/core.test.js` loads `core.js` in `vm` |
| Content startup | `test/content.test.js` verifies stored policy gating and layout changes |
| Background | `test/background.test.js` covers ordered writes, closed senders, blocked notifications, shortcut concurrency, failures, and protected pages |
| Settings UI | `test/settings.test.js` runs UI and background scripts with mocked browser APIs; covers popup closure, stale reads, form merging, conflicting site rules, and migration |
| Picker | `test/picker.test.js` covers focus ownership, Esc cancellation during startup and saves, and startup failures |
| Browser fixtures | `test/fixtures/*` HTML + runners (manual / scripted) |
| Validate | Requires background runtime files, the site-toggle command, storage + `<all_urls>` |

No commit/push automation unless the user asks. Feature work should land on a
branch other than `main`.

`scripts/reload-browser.py` selects the foreground supported browser or the
only running one. Ardia focuses tabs by identity; Helium uses its active-tab
index. The script verifies the active tab's extension ID and the browser's
`AXFrontmost` state. It finds the Reload button in the focused window and
reads the accessibility tree again as the details page loads. It waits for
Reloaded confirmation and closes the temporary tab. An optional test-page
argument must match the open tab's full URL, including its fragment.

## Invariants / design rules

1. **No site-specific rules** until generic cover fails; known chrome classes
   (Zhihu) are narrow exceptions already documented.
2. **Bounded DOM work**: added nodes and class changes scan their subtrees;
   stylesheets refresh only the elements their color rules select; page
   completion requests a full refresh. Scans run in time-boxed slices.
   No continuous `getComputedStyle` loops.
3. **Cache-driven Auto**: system theme flips re-apply from memory, never
   re-read storage in the content script path.
4. **Prefer generic color rules + palette registry** over URL allowlists for themes.
5. **No fallback soup**: keep paths explicit; avoid compatibility shims that
   hide real bugs.
6. Temporary artifacts go under **`.tmp/`**.

## Common change recipes

| Goal | Touch |
| --- | --- |
| New palette family | `PRESETS` in `core.js` (tokens only); popup/options list from registry |
| New protected widget class | `SKIP_SELECTOR` in `core.js` |
| New design-token names | `SURFACE_VAR_INCLUDE` / `TEXT_VAR_*` + unit tests |
| New page-chrome shell | `PAGE_CHROME_CLASSES` + matching `theme.css` rules if CSS-in-JS |
| New keyboard command | `manifest.json` `commands` + `background.js` handler + validate |
| Settings field | schema in all of: core defaults and normalization, popup, options, docs (content watches `DEFAULT_SETTINGS` keys automatically) |

## Related docs

- [architecture.md](./architecture.md) — conceptual layers
- [../README.md](../README.md) — install and feature list
- [../PLAN.md](../PLAN.md) — milestones and next work
- [../changelog.md](../changelog.md) — shipped changes
- [../AGENTS.md](../AGENTS.md) — agent entry point for this repo
