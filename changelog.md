# Changelog

## Unreleased

- Keep the table of contents beside Zhihu articles and arXiv HTML papers
  when space allows. The current section stays highlighted as you scroll.
  Narrow windows keep the contents accessible without covering the text
  while you read.
- Set the default arXiv column width to 720px and preserve saved widths.
  Browse subjects in a borderless grid and expand long author lists on demand.
- Open PDF, HTML and TeX links beside the authors on arXiv abstract pages.
  Find the version date, paper ID, DOI and BibTeX below the abstract.
  Expand Details for full citations, submission history and related files.
- Keep animated titles and WebGL scenes visible behind transparent pages.
  Improve contrast for text over illustrations, framed artwork, SVG
  wordmarks with colored details, and buttons with their own backing.
- Reduce flashes when scrolling to large canvas charts by adjusting their
  colors just before they enter view. Rosewash uses pixels the page has
  already drawn and makes no extra network requests.

## 0.3.3 - 2026-12-26

- Hide promoted link cards in the redesigned X timeline across interface
  languages while keeping ordinary posts with link previews visible.
- Blend monochrome LaTeX images into light and dark reading surfaces
  without changing the original formula size or image source.
- Match heading backgrounds and faded reading surfaces to the theme.
  Keep captions readable over images and improve contrast for typed text
  and placeholders in transparent fields.
- Keep text and equations readable in transparent canvas editors such as
  Galley when switching between light and dark themes.
- Keep text visible through animated overlays such as Range's moving star
  field and apply the theme background to pages that use `--paper`.
- Improve text contrast on the UV-BLOOD homepage and similar pages by
  matching canvas overlays to the theme and accounting for solid backgrounds
  behind inline labels.

Also included since the last public release (0.3.1)

- Bilibili's clean layout now adapts to narrow and widescreen windows and
  offers an option to expand video descriptions automatically.
- Zhihu users can opt in to marking notifications and private messages as read.
- Theme colors and fonts now apply to embedded articles. Charts, navigation
  bars and video backgrounds retain more of their original contrast.
- The toolbar icon starts in the off state while site rules load.

## 0.3.2 - 2026-12-22

- Redesign Bilibili's clean layout with responsive player sizing, cleaner
  single-column stacking for widescreen and narrow viewports, borderless
  compact comments, zero horizontal overflow across home/dynamic/article pages,
  and an optional setting to auto-expand video descriptions.
- Default the toolbar icon to off before site rules load and cache icon
  site-rule reads across navigation events.
- Preserve shading, faint lines, and legend colors in SVG charts and diagrams
  when the original and themed backgrounds are both light or both dark.
- Restore the X and arXiv Clean Layout previews on the Rosewash website
  when the extension is installed.
- Keep content visible on sites such as Kelvin by preserving the transparency
  of fixed radial gradient overlays.
- Apply the page theme and fonts to articles embedded in sandboxed
  `srcdoc` frames, including posts on LMMs-Lab.
- Stop forcing an opaque hover box onto header navigation links, and improve
  contrast on sites such as Elyx across translucent headers, full-bleed
  image cards, gradient sections, masked badges, disclosure icons, compact
  SVGs, blend-mode captions, and lazy backdrop canvases.
- Match translucent blurred navigation bars inside page headers to the page
  theme while preserving their blur.
- Add an optional Zhihu setting to automatically mark notifications and
  private messages as read while browsing. This includes system messages
  and multiple unread messages from the same sender. Message history stays intact.
- Keep inset chart backgrounds and grid lines distinct from data curves on
  TANCHJIM AutoEQ. Give outlined panels in SVG diagrams a theme surface.
- Match layered headers on Huozhi and the Google blog to the page theme and
  prevent flashes of the original background during scrolling.
- Improve contrast on Factory Workstreams for text over looping video,
  navigation highlights, template icons, and animated footer lettering.

## 0.3.1 - 2026-12-15

- Restore automatic expansion of long replies on legacy X post pages. Quoted
  posts and recommendations stay collapsed.
- Keep episode cards readable on hover and keyboard focus on pages such as
  Anthropic's podcast list.
- Keep artwork visible behind transparent main content, including the radial
  graphic on the yfff.me homepage.
- Remove blurry shadows from recolored text while keeping sharp outlines and
  bold strokes, including those in Yulin's navigation.
- Match scaled SVG charts to the page theme while keeping data colors,
  translucent shading, and subtle grid lines distinct.
- Keep monochrome SVG logos and primary actions visible on sites such as
  Subrosa. Preserve transparent radial lighting effects.
- Keep chart labels legible where a thick outline separates text from lines,
  including interactive charts on Thinking Machines Lab.
- Give narrow link columns beside articles a distinct theme background,
  including the archive sidebar on Plover.
- Trim unused CSS, custom properties, offscreen DOM, and oversized images across
  website snapshots and layout demos, and keep visited preview groups mounted
  with cached blob URLs so switching groups never reloads.
- Replace the hero video pill with a compact cover-thumbnail trigger, show the
  video modal as a headerless immersive window, and add a clean cover play
  overlay to the inline video section.
- Hide announcement bars with explicitly labeled dismiss buttons, including
  the top banner on DatologyAI Labs.
- Keep search placeholders readable in dark mode on sites such as INeedThis
  by preserving their foreground color tokens.
- Improve arXiv subject navigation and keep paper resources and related links
  available in the immersive layout. Keep the HTML contents menu within reach
  while reading.
- Keep small controls readable and theme image-based interface surfaces on
  sites such as QQ Music and NetEase Cloud Music.
- Hide explicitly marked, dismissible top announcements inside embedded apps
  such as Stitch.
- Center the X compact column within the area beside the navigation rail,
  align the rail's top and left insets, and soften the column dividers.
- Preserve the contrast of titles over thumbnails on sites such as FragCoord
  by keeping their original gradients, text colors, and shadows together.

## 0.3.0 - 2026-12-03

- Create light or dark custom palettes from a built-in theme or a saved copy.
  Preview individual color edits in Settings and switch palettes from the popup.
- Add a palette quick switcher to Settings and fold site options into their
  rows, keeping switches aligned across the Sites tab.
- Group Fonts under Site in the popup and show it as off while global font overrides are disabled.
  Turning overrides back on restores the site's saved font choice.
- Keep site rules and element picks read-only in private windows. Concurrent
  settings edits preserve rules added elsewhere and Firefox keeps spaces in
  font names while typing. Refresh can recover from a temporary storage error.
- Scope new element picks to the selected document or shadow tree. Restore
  page colors when elements move into an ignored area or the engine reloads.
- Spread DOM traversal across frames on long pages and keep borders that
  originally matched their background visually seamless in dark themes.
- Restore reused banners, keep Bilibili comments in view when the side panel
  lacks space, and expand X replies when existing links change in place.
- Preview palettes on archived pages and compare the original and compact X and
  arXiv layouts on the bilingual website. Use ↑ and ↓ to move between sections
  and L to switch between light and dark.
- Use browser system fonts on the website and in its archived previews.
- Apply palette colors to repeated document backgrounds with an explicit tile size.
- Edge upload recovery now checks progress without submitting a draft.
- Add the 25-second intro film, modal player, and updated website previews.
- Match Gemini’s bottom composer area to the chat background while preserving
  the input card’s distinct surface.
- Match Aligned Math’s composer fade to the chat background so scrolling
  messages fade out smoothly above the input area.
- Center the X timeline in compact layout and keep it clear of the navigation
  rail in narrow windows.
- Restore the compact layout on legacy X pages during the redesigned site's
  rollout.
- Keep the legacy X navigation rail in place when switching pages and apply
  Hide ads to legacy promoted posts.
- Fold Bilibili video collections by default and keep expanded episode lists
  scrollable. Remove duplicate editor space when the floating comment input
  is visible.
- Apply the plain Light and Dark palettes to web pages, and keep SVG chart
  labels, legends, and data marks readable when the page changes appearance.
- Hide marked announcement carousels such as Apollo Research's, including
  when the switch is turned on after scrolling.
- Keep navigation visible behind transparent main content and preserve contrast
  on CSS mask icons that use the current text color.
- Reduce work when applying settings, scanning dynamic pages, and overriding
  fonts. Run Bilibili scroll and resize handling only on active video layouts.
- Remove Page cleanup from the popup. Hide top banners is available in
  Settings → Sites and defaults to off.

## 0.2.11 - 2026-11-28

- Preserve video playback colors, overlays, and controls while applying the
  theme to the surrounding page. Image dimming applies only to images outside
  detected players.
- Add an optional Hide ads switch for promoted posts on X in the popup and
  Settings. It works independently of the theme and compact layout.
- Adapt the compact layout to X's redesigned site so the selected width
  reaches the timeline.
- Adapt the existing Auto-expand reply text feature to X's redesigned post
  pages, including reply chains that share a timeline row. Its Settings
  switch works independently of the compact layout.
- Preserve differences between chart colors when applying a theme, including
  matching colors in the chart and its legend.

## 0.2.10 - 2026-11-19

- Support Firefox for Android 148 or newer with a touch-friendly popup.
  Tap an element to preview it, then choose Ignore or Cancel.
  Android saves settings on the device. Keyboard shortcuts and browser-frame
  colors are available on desktop Firefox.

- Fix the site shortcut and popup controls on local file pages. All `file://`
  pages share one site rule, which persists across refreshes.
- Hide Bilibili's floating category-bar copy and its spacer so scrolling
  video cards remain unobstructed. Keep the original categories at the top.
- Preserve Bilibili's home category navigation while hiding Game Center,
  Member Shop, Manga, Esports, client download, and Premium in the top bar.
  Match navigation entries directly so links inside popovers cannot hide
  unrelated controls.
- Add an optional YouTube home layout with a responsive video grid. Hide
  Shorts navigation, tabs, shelves, and cards while keeping ordinary watch
  pages in their native layout. The YouTube switch works independently of
  site theme rules.
- Let Bilibili comments scroll independently beside the player without
  reconnecting the comment component. Preserve loaded threads when toggling
  the layout, align floating comment inputs with the sidebar, and keep web
  fullscreen above page navigation.
- Add an optional arXiv layout for the home page, abstracts, and HTML papers.
  Show subject links in compact grids with direct subject navigation, including
  consistent tiles for physics categories without subcategories.
- Tighten arXiv abstract spacing, place paper links below the authors, and
  fold submission history. Center HTML papers at an adjustable width with
  collapsible contents and author details; wide equations scroll within the
  column and figures fit narrow screens.
- Add an optional Bilibili clean layout for home, dynamic feeds, videos, and
  articles. Hide promotional and recommendation blocks, keep video comments
  beside the player, and offer adjustable feed and article widths.
- Cover Bilibili headers and comment colors while preserving player and
  thumbnail overlays.
- Add an optional global Hide top banners switch in Settings → Sites and
  the popup's collapsed Page cleanup section. Detect independent top
  announcements, including named bars inside navigation, and restore them
  when switched off.
- Keep ChatGPT Dot's composer background and bottom spacing on the page
  color across palette changes, removing the gray strip behind the input.
- Handle toolbar icon updates that finish after their tab closes without
  logging an unchecked runtime error. Other icon failures remain visible.
- Add `just reload` for macOS Ardia and Helium to stage and reload the unpacked
  extension, optionally refreshing an open test page. Verify the active tab and
  browser focus before clicking Reload, then close the temporary management tab.
- Dim the toolbar icon when Site is blocked, even while custom fonts remain
  enabled. Re-enabling Site restores the active icon.

## 0.2.9 - 2026-10-30

- Map colored buttons, highlights, text, and borders through each theme's
  palette. Website blue uses the theme's primary accent; pale alerts use
  softer backgrounds.
- Keep cool gray text in the theme's secondary text color, avoiding a blue
  cast on sites such as X.
- Check text against its final background, including nested buttons and
  headers, and keep a minimum contrast ratio of 4.5:1 across theme changes.
- Keep an offline color mapping board for all 30 theme families, with zoom,
  custom source colors, and JSON export.
- Allow an annotated release tag to skip store uploads with a `[skip stores]`
  line while still publishing the GitHub Release archives.

## 0.2.8 - 2026-10-30

- Control theme and fonts independently for each site. The popup keeps Site
  above a single Fonts switch; the site shortcut changes only the theme rule.
  Existing site rules initialize both features, preserving previous choices.
- Let Esc cancel Pick when an embedded frame had focus or the picker is still
  starting. Restore page focus on exit and handle late save responses safely.
- Skip unused stylesheet declarations before reading their properties, avoiding
  Chromium deprecation warnings from unmatched legacy appearance rules.
- Upload Chrome, Edge, and Firefox release packages in parallel and submit
  updates for store review automatically after a version tag is pushed.

## 0.2.7 - 2026-10-27

- Keep colored content recognizable. Buttons, badges, and highlights keep
  their color and text. Pale tints such as diff rows and alerts become a
  palette tint of the same hue, and colored text such as syntax highlighting
  keeps its hue with lightness adjusted to read on the palette.
- Parse `lab()`, `lch()`, `oklab()`, and `oklch()` with exact CSS Color 4
  conversions, so Tailwind colors keep their hue.
- Elements ignored with Pick now also keep their links, container
  backgrounds, and image brightness.
- The settings page updates when the popup, picker, or shortcuts change
  settings while it is open.
- The settings page turns plain when Override theme is off, matching the popup.
- The popup's site button is disabled while Rosewash is paused.
- The popup's Refresh reapplies only the current tab.
- The Pick overlay uses the active palette.
- Saves write only changed settings. Ignored elements are stored per site,
  so many rules no longer hit the sync storage per-item limit. Existing rules
  migrate on the next save.
- Canvas backdrop sampling runs at most every 500 ms on busy pages.
- Remove unused page-tone detection.

## 0.2.6.1 - 2026-10-27

- Sample painted canvas backdrops through an internal scratch canvas instead
  of the site's 2D context, removing Chrome's willReadFrequently warning and
  keeping canvases free for WebGL.

## 0.2.6 - 2026-10-27

- Invert viewport-covering canvas backdrops whose painted tone fights the
  resolved palette, so sites that draw their own background (such as psi.inc)
  follow Rose Pine. Only readable 2D canvases are sampled; WebGL, tainted,
  small, and mostly transparent canvases keep their look.
- Match custom fonts to their real bold, italic, and bold italic faces while
  preserving page sizes, heading hierarchy, weights, and line spacing. Support
  weight ranges for families explicitly named Variable. Remove unavailable
  local faces so the browser can match the family's remaining styles.
- Separate theme and font overrides. Turning the theme off preserves the
  selected palettes and keeps custom fonts active.
- Add font search in Chrome and Edge with a scrollable menu capped at 280px,
  keyboard selection, and explicit selection before saving. Keep MathML
  previews on one line.
- Add a Fonts switch to the popup, synchronized with the settings page.
- Add a Chinese and English website at rosewash.yfff.me with palette and font
  previews, screenshots, and browser store links. Deploy website changes on
  `main` automatically through Cloudflare Workers Builds.
- Add an independent Auto-expand reply text switch under Settings → Sites →
  X.com. Expand truncated replies on post pages, including replies loaded later.
  Leave the main post, quoted posts, and home timeline unchanged.
- Match Firefox's browser frame and toolbar to the active page palette.
  Follow system appearance in Auto mode and reset the browser theme when
  Rosewash is paused or a plain palette is selected.
- Add separate Chrome and Edge frame themes for each tinted palette variant.
  Generate them with `just themes`; `just package-all` includes a companion
  theme archive for GitHub Releases.

## 0.2.5 - 2026-10-18

- Add separate Edge and Firefox packages. Firefox supports desktop version
  148 or newer and accepts installed font names in settings; Chrome and Edge
  keep the automatic font picker.
- Show browser-specific shortcut instructions and protected-page states.
- Restore the compact classic popup with Pick beside the site state and
  layout controls shown only on their matching site.
- Rebuild settings into Appearance, Fonts, Sites, and Shortcuts tabs. Keep
  palette choices expanded and aligned; combine image dimming controls into
  one row and remove repeated headings and explanatory copy.
- Save settings automatically, including pending text edits when leaving the
  page. Preserve concurrent edits and rapid switch changes.
- Keep Zhihu navigation visible on home, question, profile, and other
  non-article pages. Only articles hide the top bar.
- Skip protected formula subtrees before reading styles. Reuse inherited
  custom fonts and avoid repeated writes of unchanged theme tokens.
- Keep scrolling smooth on pages that insert styles while they load content.
  New styles repaint only the elements their color, border, or font rules
  select, instead of the whole page. On X, scrolling no longer triggers
  page-wide repaints.
- Tint large pages across several frames instead of one long pause. Elements
  awaiting their turn keep the previous colors, so refreshes and theme changes
  do not flash the original page.
- Tint embedded frames, including cross-origin and blank frames. Frames follow
  the current site's on/off rule; X and Zhihu layouts stay on the top page.
- Tint content inside open shadow roots, such as Reddit's components.
- Add a Rosewash icon to the toolbar and extension pages, styled after the
  browser's lettered placeholder. It fades when Rosewash is paused, off for
  the current site, or blocked on the page.
- Pause or resume Rosewash on all sites with `Alt+Shift+P`. The settings page
  lists both shortcuts.
- Pick an element in the popup to leave it, and everything inside it,
  untouched on the current site. The settings page lists and removes each rule.
- Dim images and videos with dark palettes at 70, 80, or 90% brightness. The
  settings page combines the dimming switch, brightness slider, and value.
- Toggle the current site with an Allowed / Blocked button and reflect
  external settings changes immediately.
- Save popup, settings-page, and shortcut changes in order through the
  background service. Closing the popup keeps pending saves, and delayed
  page updates use the latest saved settings.
- Preserve changes made elsewhere when saving an open settings page. Merge
  site-list edits and replace conflicting rules when explicitly adding a site.
- Update Zhihu's reading layout after in-page navigation and browser
  back/forward actions.
- Preserve image backgrounds that include gradient layers.
- Restore root CSS variables with their original priorities, while preserving
  values changed later by the website.
- Keep X profile cards open when moving from an author's avatar into the
  card. Preserve native links and controls, and dismiss the card after the
  pointer leaves.
- Make Zhihu's clean layout work below 720px. Keep question headers, author
  controls, topic cards, and action bars within the viewport; wrap controls
  on narrow screens and keep fixed answer actions aligned after resizing.
- Fix X compact navigation overlapping the timeline in narrow windows. Keep
  at least 12px between the rail and content, and align navigation icons,
  the compose button, and the account avatar across desktop widths.
- Fix light headers left behind in dark mode when their computed backgrounds
  use `color(srgb ...)`, including Lanyon.AI. Parse sRGB colors produced by
  `color-mix()` and relative colors so surfaces, text, and borders follow the
  selected palette.

## 0.2.4 - 2026-10-11

- Keep the popup focused on the current site, appearance, and palettes. Move
  default site rules, fonts, and layout controls into More settings while
  retaining automatic font loading and immediate saving.
- Show the browser's actual shortcut in a button beside the current-site
  selector. Clicking it opens the browser's extension shortcut settings;
  unassigned shortcuts show Set key.
- Add the current shortcut and a Change shortcut button to the settings page.
  Refresh the binding when returning from the browser's shortcut settings,
  and report unavailable bindings explicitly.

## 0.2.3 - 2026-10-11

- Choose whether Rosewash starts enabled or disabled on new sites. Each site
  can follow the default, stay always on, or stay always off. Changing the
  default preserves explicit site choices; the shortcut saves an on/off choice.
- Expand the popup with all four font selectors, X and Zhihu layout controls,
  and column widths. Changes save immediately.
- Load installed system fonts automatically in the popup and settings page
  through the browser's font settings API. Add the required `fontSettings`
  permission and support regular face names for family-based font selections.
- Read stored site rules before applying colors, fonts, or layouts so sites
  that start disabled do not briefly receive the theme.

## 0.2.2 - 2026-10-08

- Fix blank X avatars and image previews after page loading, tint refreshes,
  or theme changes. Restore only properties changed by Rosewash and preserve
  later website style updates, including newly loaded background images.
- Explain browser restrictions on the Chrome Web Store and its developer
  dashboard in the popup. Disable unavailable site controls and skip the
  site-toggle shortcut on these pages.
- Keep gradient text readable when its background is replaced by the palette.
  Ordinary code, keyboard labels, and sample output now follow page colors;
  editors and recognized syntax-highlighting regions remain protected.
- Repair tints after page loading, late stylesheet loads, inserted or edited
  styles, and element class changes. Batch overlapping scans into the next
  frame while keeping idle tab-focus updates free of full-page scans.
- Add plain Light and Dark options at the top of their palette lists. They
  preserve website colors and restore previous tints; custom fonts and site
  layouts keep their independent settings.

## 0.2.1 - 2026-09-24

- Nested fills that match the page or their parent stay on the same paper
  color. Only borders that are already drawn are recolored, using the muted
  token, so block-heavy pages do not turn into stripes and frames.
- Add separate English, Chinese, native MathML, and monospace font settings,
  with a system font picker and live previews. Font access requires browser
  permission; leaving a category unset preserves its page font.
- Flatten and compact the settings page, remove redundant descriptions, and
  follow the selected light/dark palettes and system appearance.
- Cut content-engine work on idle tabs: drop detached tinted nodes, skip the
  full DOM walk when the palette is unchanged, and batch computed-style reads
  before writes. Zhihu layout watches `pushState` instead of the whole tree.
  Theme CSS drops `:not(svg *)` and the broad `thread-bottom` substring.
  X compact still stretches timeline cells when the column width changes.
- Optional X compact layout from 720px: collapse the navigation rail, hide the
  right search column, and center a single-column stream at 520–760px. Thread
  pages stay native single-column.
- Optional Zhihu clean layout from 720px: hide the top bar and other chrome
  on home, questions, and articles, center a widescreen column, and pick
  720–1080px.

## 0.2.0 - 2026-08-16

- 28 Codex-aligned palettes; light and dark chosen independently; Auto follows
  the system.
- Settings and popup use palette cards, separate light/dark selectors, and a
  compact General / Theme / Sites layout.
- Full-page paper cover, including CSS Color 4 pages, dark-only sites, and
  transparent canvases.
- Site covers for ChatGPT, Substack, Zhihu, arXiv, and jmlr-style pages.
- Fewer white flashes and background seams on SPA and infinite-scroll pages.
- `Alt+Shift+B` toggles the current site. Load unpacked from `dist/` after
  `just dist`; GitHub Releases ship a zip.

## 0.1.0 - 2026-04-29

- Added the initial Manifest V3 Rosewash extension.
- Added Dawn, Moon, and Auto mode.
- Added near-white background, border, and neutral-text tinting.
- Added popup controls and a settings page.
- Added per-site block list support.
- Added `just` tasks, Node tests, manifest validation, and project docs.
- Added JavaScript syntax checks to the validation path.
- Fixed theme switching so Auto dark and manual Moon resolve through the same
  restored tint path.
- Fixed Moon mode so explicit black and dark neutral text turns into Rose Pine
  Moon text.
- Fixed Auto system-theme changes by reapplying after the media-query change
  settles and by restoring when the raw mode changes.
- Added a runtime fixture that exercises Auto light-to-dark changes through the
  content script path.
- Reworked the content runtime around a settings cache so Auto theme changes do
  not call `chrome.storage` from old page contexts.
- Added an invalidated-context fixture for orphaned content scripts after
  extension reloads.
- Stopped applying default settings before stored settings load.
- Added stale Rosewash inline-style cleanup for extension reloads.
- Added explicit `<all_urls>` host permission for page tinting.
- Switched content injection to `document_start` and removed the extra
  animation-frame delay from Auto theme reapplication.
