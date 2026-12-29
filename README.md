<div align="center">
  <h1><img src="website/assets/wordmark.svg" alt="Rosewash" width="268" height="56"></h1>
  <p>Your colors, fonts, and reading layouts across the web.</p>
  <p>
    <strong>English</strong> ·
    <a href="README.zh-CN.md">简体中文</a> ·
    <a href="https://rosewash.yfff.me/">Website</a> ·
    <a href="#intro-video">Intro Video</a>
  </p>
  <p>
    <strong>Install on</strong>&nbsp;
    <a href="https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh"><img src="website/assets/browsers/googlechrome.svg" width="16" height="16" alt=""> Chrome</a> ·
    <a href="https://microsoftedge.microsoft.com/addons/detail/gjbmoakfjmbcnahoigepocgbngiekhjj"><img src="website/assets/browsers/microsoftedge.svg" width="16" height="16" alt=""> Edge</a> ·
    <a href="https://addons.mozilla.org/en-US/firefox/addon/rosewash/"><img src="website/assets/browsers/firefoxbrowser.svg" width="16" height="16" alt=""> Firefox</a> ·
    <a href="https://addons.mozilla.org/en-US/android/addon/rosewash/"><img src="website/assets/browsers/android.svg" width="16" height="16" alt=""> Firefox for Android</a>
  </p>
  <p>
    <sub>Also available for
      <a href="https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh"><img src="website/assets/browsers/helium.png" width="13" height="13" alt=""> Helium</a> ·
      <a href="https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh"><img src="website/assets/browsers/ardia.png" width="13" height="13" alt=""> Ardia</a> ·
      <a href="https://addons.mozilla.org/en-US/firefox/addon/rosewash/"><img src="website/assets/browsers/zen.png" width="13" height="13" alt=""> Zen</a>
      and more · Firefox 148+
    </sub>
  </p>
</div>

## Intro video

https://github.com/user-attachments/assets/b4287adb-6e17-404d-bcca-46f39676f9ef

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
- **Optional reading layouts & cleanup:** Focused layouts for **X** (compact column, auto-expand replies, hide promoted posts), **Zhihu** (centered columns, article contents, optional automatic marking of notifications and private messages as read), **Bilibili** (responsive video player, side-by-side scrolling comments, optional auto-expand descriptions, clean feeds), **YouTube** (responsive home grid with Shorts hidden), and **arXiv** (subject grids, compact abstracts, centered HTML papers), plus a global **Hide top banners** switch.
- **Section navigation:** Zhihu articles and arXiv HTML papers show a table of contents beside the text when space allows. The current section is highlighted as you scroll. The arXiv reading column defaults to 720px.
- **Browser frame colors:** Desktop Firefox automatically matches the browser frame to your active palette; companion static themes for Chrome and Edge are packaged separately.
- **Local only:** Zero telemetry, zero ads, no remote scripts.

## Quick start & shortcuts

Open the toolbar popup to pick palettes, toggle the current site, or start **Pick**. On Android, open Rosewash from Firefox's **Extensions** menu. **Settings** holds font choices, image dimming, reading layout widths, and site rules.

- `Alt+Shift+B` (`Option+Shift+B` on macOS) — Toggle theme on/off for the current site.
- `Alt+Shift+P` (`Option+Shift+P` on macOS) — Pause or resume Rosewash everywhere.

Rebind shortcuts in `chrome://extensions/shortcuts`, `edge://extensions/shortcuts`, or Firefox's `about:addons` gear menu.

<details>
<summary>Development</summary>

Requires Node.js 20+ and [just](https://github.com/casey/just).

```sh
just check          # Run tests and validation
just dist           # Stage Chrome / Chromium → dist/
just dist edge      # Stage Edge → dist-edge/
just dist firefox   # Stage Firefox → dist-firefox/
```

Load the staged folder as an unpacked extension. In Firefox, choose **Load Temporary Add-on** and select `dist-firefox/manifest.json`.

</details>

## Palette credits

Thanks to the creators of [Ayu](https://github.com/ayu-theme/vscode-ayu),
[Catppuccin](https://github.com/catppuccin/catppuccin),
[Dracula](https://github.com/dracula/dracula-theme),
[Everforest](https://github.com/sainnhe/everforest),
[Gruvbox](https://github.com/morhetz/gruvbox),
[Night Owl](https://github.com/sdras/night-owl-vscode-theme),
[Nord](https://www.nordtheme.com/),
[Rosé Pine](https://github.com/rose-pine/rose-pine-theme),
[Solarized](https://ethanschoonover.com/solarized/), and
[Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme) for
inspiring Rosewash’s palettes.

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
