<div align="center">
  <img src="icons/icon.svg" alt="Rosewash 图标" width="56" height="56">
  <h1>Rosewash</h1>
  <p>在任意网页上使用你自己的配色、本地字体与专注阅读排版。</p>
  <p>
    <a href="README.md">English</a> ·
    <strong>简体中文</strong> ·
    <a href="https://rosewash.yfff.me/?lang=zh">官网</a> ·
    <a href="docs/assets/promo/rosewash-intro.mp4">功能演示视频</a>
  </p>
  <p>
    <strong>安装到</strong>&nbsp;
    <a href="https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh"><img src="website/assets/browsers/googlechrome.svg" width="16" height="16" alt=""> Chrome</a> ·
    <a href="https://microsoftedge.microsoft.com/addons/detail/gjbmoakfjmbcnahoigepocgbngiekhjj"><img src="website/assets/browsers/microsoftedge.svg" width="16" height="16" alt=""> Edge</a> ·
    <a href="https://addons.mozilla.org/en-US/firefox/addon/rosewash/"><img src="website/assets/browsers/firefoxbrowser.svg" width="16" height="16" alt=""> Firefox</a> ·
    <a href="https://addons.mozilla.org/en-US/android/addon/rosewash/"><img src="website/assets/browsers/android.svg" width="16" height="16" alt=""> Firefox 安卓版</a>
  </p>
  <p>
    <sub>也适用于
      <a href="https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh"><img src="website/assets/browsers/helium.png" width="13" height="13" alt=""> Helium</a> ·
      <a href="https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh"><img src="website/assets/browsers/ardia.png" width="13" height="13" alt=""> Ardia</a> ·
      <a href="https://addons.mozilla.org/en-US/firefox/addon/rosewash/"><img src="website/assets/browsers/zen.png" width="13" height="13" alt=""> Zen</a>
      等浏览器 · Firefox 148+
    </sub>
  </p>
</div>

<p align="center">
  <img src="docs/assets/screenshots/popup-light.png" alt="Rosewash 浅色模式弹窗" width="260">
  &nbsp;&nbsp;
  <img src="docs/assets/screenshots/popup-dark.png" alt="Rosewash 深色模式弹窗" width="260">
</p>

## 主要特性

- **28 套精选配色 + 原始外观模式：** 浅色与深色槽位独立选择（Rose Pine、Catppuccin、Everforest、Gruvbox、Solarized、Nord、Tokyo Night 等），支持跟随系统外观或切换为无染色的 Light / Dark。所有文字对比度自动保证不低于 4.5:1，同时保留按钮彩标、图表颜色差异与视频原生画质。
- **深色模式图片调暗：** 在深色主题下可按需调暗图片亮度，视频播放器不受影响。
- **按语种替换本地字体：** 分别为英文、中文、原生 MathML 公式与等宽代码选择本机已安装字体，同时保留网页原有的标题层级、粗细与行距，并支持按网站独立开关字体。
- **网站与元素级精准控制：** 按网站分别管理主题与字体开关，或全局暂停；使用 **Pick** 拾取器点选网页中的任意区块即可保留其原样（桌面端按 `Esc` 取消，触屏端点击后选择 **Ignore** 或 **Cancel**）。
- **专注阅读排版与页面清理：** 为 **X**（紧凑单栏、自动展开长回复、隐藏推广帖）、**知乎**、**哔哩哔哩**（评论区独立侧边滚动、首页与动态清理）、**YouTube**（响应式首页网格、隐藏 Shorts）与 **arXiv**（学科网格、紧凑摘要、居中 HTML 论文）提供可选排版，并支持全局隐藏常见顶部推广横幅。
- **浏览器边框联动：** 桌面版 Firefox 会让边框与工具栏自动跟随当前配色；Chrome 与 Edge 提供配套静态主题包。
- **纯本地处理：** 无遥测、无广告、无远端脚本，MIT 开源。

<p align="center">
  <a href="docs/assets/promo/rosewash-intro.mp4"><img src="docs/assets/promo/rosewash-preview.gif" alt="Rosewash 25 秒功能介绍预览" width="760"></a><br>
  <sub>25 秒功能介绍预览 · <a href="docs/assets/promo/rosewash-intro.mp4">观看完整 1080p MP4</a></sub>
</p>

## 快速上手与快捷键

点击工具栏图标打开弹窗即可切换配色、开关当前站点或启动 **Pick**；在 Android 上可通过 Firefox 的 **扩展** 菜单打开。字体选择、图片调暗、阅读栏宽与站点规则位于 **Settings** 页面。

- `Alt+Shift+B`（macOS 为 `Option+Shift+B`）— 切换当前网站主题开关
- `Alt+Shift+P`（macOS 为 `Option+Shift+P`）— 全局暂停或恢复 Rosewash

可在 `chrome://extensions/shortcuts`、`edge://extensions/shortcuts` 或 Firefox `about:addons` 的齿轮菜单中修改快捷键。

<details>
<summary>开发</summary>

需要 Node.js 20+ 与 [just](https://github.com/casey/just)。

```sh
just check          # 运行测试与校验
just dist           # 准备 Chrome / Chromium 扩展 → dist/
just dist edge      # 准备 Edge 扩展 → dist-edge/
just dist firefox   # 准备 Firefox 扩展 → dist-firefox/
```

将生成目录加载为未打包扩展。Firefox 使用「临时载入附加组件」，选择 `dist-firefox/manifest.json`。

</details>

## 配色致谢

感谢 [Ayu](https://github.com/ayu-theme/vscode-ayu)、
[Catppuccin](https://github.com/catppuccin/catppuccin)、
[Dracula](https://github.com/dracula/dracula-theme)、
[Everforest](https://github.com/sainnhe/everforest)、
[Gruvbox](https://github.com/morhetz/gruvbox)、
[Night Owl](https://github.com/sdras/night-owl-vscode-theme)、
[Nord](https://www.nordtheme.com/)、
[Rosé Pine](https://github.com/rose-pine/rose-pine-theme)、
[Solarized](https://ethanschoonover.com/solarized/) 和
[Tokyo Night](https://github.com/tokyo-night/tokyo-night-vscode-theme)
的创作者为 Rosewash 的配色带来灵感。

---

<p align="center">
  <a href="https://rosewash.yfff.me/?lang=zh">官网</a> ·
  <a href="https://github.com/Yalyenea/rosewash/releases">Releases</a> ·
  <a href="docs/implementation.md">实现文档</a> ·
  <a href="docs/architecture.md">架构说明</a> ·
  <a href="changelog.md">更新日志</a> ·
  <a href="PRIVACY.md">隐私政策</a> ·
  <a href="LICENSE">MIT License</a>
</p>
