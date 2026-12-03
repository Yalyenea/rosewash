<div align="center">
  <img src="icons/icon.svg" alt="Rosewash icon" width="56" height="56">
  <h1>Rosewash</h1>
  <p>Your colors, fonts, and reading layouts across the web.</p>
  <p>
    <strong>English</strong> ·
    <a href="README.zh-CN.md">简体中文</a> ·
    <a href="https://rosewash.yfff.me/">Website</a> ·
    <a href="docs/assets/promo/rosewash-intro.mp4">Intro Video</a>
  </p>
  <p>
    <a href="https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh">Chrome Web Store</a> ·
    <a href="https://microsoftedge.microsoft.com/addons/detail/gjbmoakfjmbcnahoigepocgbngiekhjj">Edge Add-ons</a> ·
    <a href="https://addons.mozilla.org/en-US/firefox/addon/rosewash/">Firefox Add-ons</a> ·
    <a href="https://addons.mozilla.org/en-US/android/addon/rosewash/">Firefox for Android</a>
  </p>
  <p><sub>Also works on Brave, Helium, and Zen. Firefox 148+. Android support starts in v0.2.10.</sub></p>
</div>

<p align="center">
  <a href="https://rosewash.yfff.me/"><img src="docs/assets/promo/github-social-preview.png" alt="Rosewash in Rose Pine Dawn and Tokyo Night" width="840"></a>
</p>

<p align="center">
  <img src="docs/assets/screenshots/popup-light.png" alt="Rosewash popup in light mode" width="260">
  &nbsp;&nbsp;
  <img src="docs/assets/screenshots/popup-dark.png" alt="Rosewash popup in dark mode" width="260">
</p>

## What it does

- **28 curated themes + plain modes:** Pick separate light and dark palettes (Rose Pine, Catppuccin, Everforest, Gruvbox, Solarized, Nord, Tokyo Night, and more), follow system appearance, or switch to plain Light/Dark. Text is checked to at least 4.5:1 contrast while colored badges, chart distinctions, and native video players stay intact.
- **Dark-mode image dimming:** Optionally soften bright images outside detected video players when a dark palette is active.
- **Local fonts by script:** Choose installed fonts separately for English, Chinese, native MathML formulas, and monospace code while preserving original heading hierarchy, font weights, and line spacing. Toggle fonts independently per site.
- **Per-site & element precision:** Allow or block themes and fonts separately per site, or pause everywhere. Use **Pick** to click any block and keep its original appearance (`Esc` to cancel on desktop; tap **Ignore** / **Cancel** on touch screens).
- **Optional reading layouts & cleanup:** Focused layouts for **X** (compact column, auto-expand replies, hide promoted posts), **Zhihu**, **Bilibili** (side-by-side scrolling comments, clean feeds), **YouTube** (responsive home grid with Shorts hidden), and **arXiv** (subject grids, compact abstracts, centered HTML papers), plus a global **Hide top banners** switch.
- **Browser frame colors:** Desktop Firefox automatically matches the browser frame to your active palette; companion static themes for Chrome and Edge are packaged separately.
- **Local only:** Zero telemetry, zero ads, no remote scripts.

<p align="center">
  <img src="docs/assets/promo/rosewash-preview.gif" alt="Rosewash 36-second walkthrough preview" width="760"><br>
  <sub>36s walkthrough preview · <a href="docs/assets/promo/rosewash-intro.mp4">Watch full 1080p MP4</a></sub>
</p>

## Screenshots

<table align="center">
  <thead><tr><th>Light</th><th>Dark</th></tr></thead>
  <tr>
    <td align="center" width="50%">
      <a href="https://arxiv.org/abs/1706.03762">arXiv</a> · Rose Pine Dawn<br>
      <a href="docs/assets/screenshots/arxiv-rose-pine-light.png"><img src="docs/assets/screenshots/arxiv-rose-pine-light.png" alt="arXiv with the Rose Pine Dawn palette" width="420"></a>
    </td>
    <td align="center" width="50%">
      <a href="https://arxiv.org/abs/1706.03762">arXiv</a> · Gruvbox<br>
      <a href="docs/assets/screenshots/arxiv-gruvbox-dark.png"><img src="docs/assets/screenshots/arxiv-gruvbox-dark.png" alt="arXiv with the Gruvbox palette" width="420"></a>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://en.wikipedia.org/wiki/Typography">Wikipedia</a> · Catppuccin<br>
      <a href="docs/assets/screenshots/wikipedia-catppuccin-light.png"><img src="docs/assets/screenshots/wikipedia-catppuccin-light.png" alt="Wikipedia with the Catppuccin palette" width="420"></a>
    </td>
    <td align="center" width="50%">
      <a href="https://en.wikipedia.org/wiki/Typography">Wikipedia</a> · Nord<br>
      <a href="docs/assets/screenshots/wikipedia-nord-dark.png"><img src="docs/assets/screenshots/wikipedia-nord-dark.png" alt="Wikipedia with the Nord palette" width="420"></a>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://docs.python.org/3/tutorial/index.html">Python Docs</a> · Solarized<br>
      <a href="docs/assets/screenshots/python-solarized-light.png"><img src="docs/assets/screenshots/python-solarized-light.png" alt="Python Docs with the Solarized palette" width="420"></a>
    </td>
    <td align="center" width="50%">
      <a href="https://docs.python.org/3/tutorial/index.html">Python Docs</a> · Tokyo Night<br>
      <a href="docs/assets/screenshots/python-tokyo-night-dark.png"><img src="docs/assets/screenshots/python-tokyo-night-dark.png" alt="Python Docs with the Tokyo Night palette" width="420"></a>
    </td>
  </tr>
</table>

## Quick start & shortcuts

Open the toolbar popup to pick palettes, toggle the current site, or start **Pick**. On Android, open Rosewash from Firefox's **Extensions** menu. **Settings** holds font choices, image dimming, reading layout widths, and site rules.

- `Alt+Shift+B` (`Option+Shift+B` on macOS) — Toggle theme on/off for the current site.
- `Alt+Shift+P` (`Option+Shift+P` on macOS) — Pause or resume Rosewash everywhere.

Rebind shortcuts in `chrome://extensions/shortcuts`, `edge://extensions/shortcuts`, or Firefox's `about:addons` gear menu.

<details>
<summary>Development &amp; store releases</summary>

Plain JavaScript, zero build step, no runtime dependencies. Requires Node.js 20+ and [just](https://github.com/casey/just).

```sh
just check          # Run tests and manifest validation
just dist           # Stage Chrome / Chromium → dist/
just dist edge      # Stage Edge → dist-edge/
just dist firefox   # Stage Firefox → dist-firefox/
just package-all    # Package extensions and Chromium frame themes
```

Load the staged folder as an unpacked extension (`Load Temporary Add-on` with `manifest.json` in Firefox). After edits, re-stage, reload the extension, and refresh open tabs.

On macOS with Ardia or Helium, `just reload` (or `just reload https://example.com/`) stages and reloads the unpacked `dist/` via AppleScript and Accessibility (`uv` required).

Open [docs/color-mapping.html](docs/color-mapping.html) locally to compare all 30 theme families offline with zoom, custom source colors, and JSON export.

The bilingual website lives in `website/` and deploys on `main` via Cloudflare Workers (`npx wrangler@4.152.0 deploy --config wrangler.website.jsonc`).

Pushing a `v*` tag runs checks, builds browser packages, creates a GitHub Release, and submits Chrome, Edge, and Firefox updates for review (add `[skip stores]` in an annotated tag to publish GitHub archives without store uploads). See [publishing setup](docs/implementation.md#store-publishing).

</details>

---

<p align="center">
  <a href="https://rosewash.yfff.me/">Website</a> ·
  <a href="https://github.com/Yalyenea/rosewash/releases">Releases</a> ·
  <a href="docs/implementation.md">Implementation</a> ·
  <a href="docs/architecture.md">Architecture</a> ·
  <a href="changelog.md">Changelog</a> ·
  <a href="PRIVACY.md">Privacy</a> ·
  <a href="LICENSE">MIT License</a>
</p>
