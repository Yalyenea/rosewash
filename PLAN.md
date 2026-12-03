# Rosewash roadmap

Keep web pages comfortable to read with curated palettes, local fonts, and
optional site layouts. Apply changes quickly and preserve page interactions.

## Shipped

The latest public release is [v0.2.11](https://github.com/Yalyenea/rosewash/releases/tag/v0.2.11)
(November 28, 2026), available on Chrome, Edge, and Firefox.

- Independent light and dark palettes, Auto mode, per-site theme and font
  controls, and the element picker are available in the extension. Local font
  overrides preserve the page's type hierarchy and styling.
- Clean layouts cover X, Zhihu, Bilibili, YouTube, and arXiv. X has independent
  reply expansion and promoted-post hiding. YouTube's layout hides Shorts.
- Firefox supports Android on version 148 and later. Desktop Firefox matches
  its browser frame to the active palette. The release also packages static
  Chrome and Edge frame themes.

See the [changelog](changelog.md) for the release history.

## Next release — Custom palettes

- [x] Implement light and dark custom palettes with a live editor preview.
  Create a copy, edit or delete a saved palette, and select it in Settings or
  the popup. Automated tests cover storage, switching, edits, and deletion.
- [x] Refine Settings. Theme has an aligned custom palette grid and quick-switch
  rail. Sites has a compact single-column list with options folded into their
  site rows.
- [x] Verify in an installed extension that saved custom palettes survive
  browser restart and work with the reading layouts on X and arXiv. Exercise
  Settings and the popup with both light and dark palettes.
- [ ] Add optional YouTube ad cleanup. Check feed and watch-page behavior,
  including playback and player controls.
- [ ] Check the Chrome Web Store submission when releasing and confirm the
  public version on all three stores. The v0.2.11 Chrome job uploaded the
  package and received HTTP 400 on submission. The version later appeared in
  the store. [Job log](https://github.com/Yalyenea/rosewash/actions/runs/46169736648/job/141055279001)
- [ ] Publish the X introduction and demo video once the custom palette release
  is available to install.

The [unreleased changelog](changelog.md#unreleased) tracks the other changes in
this cycle, including rendering performance, site compatibility, and the
interactive website showcase.

## Compatibility checks

- [x] [Nous Research](https://nousresearch.com/). Open the **NOUS** navigation
  menu and check the Resources and Merch panel in Dawn and Moon. Verify the
  background, label and focus contrast, closing and reopening, and restoration
  on pause. Cover both revealed and newly inserted menus.
- [x] [Hermes Agent](https://hermes-agent.nousresearch.com/). Compare the hero
  illustration in the original appearance, Dawn, and Moon at the same
  viewport. Check foreground contrast before using the hero in launch material.

Chromium restricts extension scripts on protected Chrome Web Store pages,
including the developer dashboard. Rosewash reports **Unavailable** there.
[Chromium source](https://github.com/chromium/chromium/blob/main/chrome/common/extensions/chrome_extensions_client.cc)

## Later

- **Palette strength.** Add a slider between the page's original whites and the
  palette's paper tones.
- **Fonts.** Explore separate heading and body families, more static weights,
  and variable fonts whose family names omit “Variable”.
- **More site presets.** Evaluate GitHub, Notion, Overleaf, and Google Docs.
  Extend the existing arXiv layout where needed.
- **Safari.** Evaluate Web Extension conversion and smoke-test permissions,
  storage, and content scripts.
- **Custom site adapters.** Add a per-host editor and popup toggle for local
  CSS and explicitly enabled user scripts. Keep palettes independent, restore
  the built-in layout when the adapter is turned off, and provide a copyable
  authoring prompt.
- **Desktop theme integration.** Prototype mapping Omarchy `colors.toml` into
  Rosewash palettes via Chromium managed storage. Evaluate live refresh on
  Firefox.

## Engineering priorities

- Bound content scans and process changed subtrees. Preserve native media,
  editors, form controls, and recognized syntax highlights.
- Prefer generic color fixes. Use the shared palette registry and keep site
  rules focused on site-specific layout needs.
- Keep settings in sync storage and larger site adapter payloads local.

See [architecture](docs/architecture.md) and [implementation](docs/implementation.md)
for the runtime and storage design.
