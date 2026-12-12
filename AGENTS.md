# AGENTS

Guidance for coding agents working in the Rosewash repository.

## Read first

| Doc | When |
| --- | --- |
| **[docs/implementation.md](docs/implementation.md)** | **Current plugin implementation details** (settings, content pipeline, engine, commands, tests). Start here before changing extension behavior. |
| [docs/architecture.md](docs/architecture.md) | Short conceptual layer overview |
| [PLAN.md](PLAN.md) | Roadmap and open milestones |
| [README.md](README.md) | Product summary, install, screenshots |
| [changelog.md](changelog.md) | Keep in sync with user-visible changes |

## Project shape

- Manifest V3 Chromium extension, **no build step**, no runtime dependencies.
- Testable engine: `src/content/core.js` → `globalThis.RosewashCore`.
- Chrome wiring: `src/content/content.js`, `src/background/background.js`, popup, options.
- Load unpacked from `dist/` after `just dist` (not the repo root).

## Working rules

- Prefer small, explicit changes. Do not add fallback or compatibility layers
  unless required.
- Fix recurring theme and contrast problems in the shared engine. Base rules
  on standard element semantics and rendered styles. Use affected sites as
  verification cases and check a representative fixture with unrelated names
  and markup. Keep site-specific code for explicitly requested site layouts.
- Avoid unnecessary secondary labels and descriptions. Let the layout do the explaining.
- Treat existing UI and interactions as constraints. Add new functionality within
  the established layout, colors, and control styles. Explain the proposed change
  before reordering, replacing, or removing existing controls.
- Define each control's meaning, scope, effects, and relationships before coding.
- Keep control positions and visibility stable. Avoid making controls appear or
  disappear without a clear need.
- Verify interaction outcomes as well as tests: check affected features, keyboard
  cancellation, and the actual rendered UI against the requested behavior.
- Do not develop on `main`; use a feature/fix branch.
- Do not commit or push unless the user asks.
- After behavior changes: update `changelog.md` and any docs that describe the
  old behavior (`docs/implementation.md`, `docs/architecture.md`, `README.md`
  as needed).
- Run `just check` (tests + validate) before considering work done.
- Put temporary files under `.tmp/`.

## Browser verification

- Edit locally. Run previews and automated tests on Instabox. Bind local
  preview forwards to `127.0.0.1` only. Use the Mac mini for stress tests
  and batch screenshots that require Ardia on macOS.
- Use Ardia CLI for browser operations, including page inspection, extension
  verification, and screenshots. Do not use CUA.
- Stage the unpacked extension with `just dist` before checking extension
  changes. Use the exact test URL, including its fragment.
- Keep task tabs together, save screenshots under `.tmp/`, and leave the
  verified page open. Disconnect any debugging session after verification.
- If Ardia CLI cannot connect, follow its setup instructions and retry. If
  access is still blocked, report the issue and ask the user.
- Accept a user's verification without repeating browser checks.

## Dev commands

```sh
just test
just validate
just check
just dist
just package
just clean
```

## Where to edit (quick map)

| Task | Primary files |
| --- | --- |
| Tint / color / DOM cover | `src/content/core.js`, `src/content/theme.css`, `test/core.test.js` |
| Storage / lifecycle / FOUC | `src/content/content.js` |
| Site layouts (X, Zhihu, Bilibili, arXiv) | `src/sites/`, `src/content/content.js`, popup / options |
| Keyboard shortcuts | `manifest.json`, `src/background/background.js` |
| Popup / site toggle UI | `popup.html`, `src/popup/popup.js` |
| Block list page | `options.html`, `src/options/options.js` |
| Packaging / CI checks | `scripts/validate.mjs`, `justfile`, `manifest.json` |
