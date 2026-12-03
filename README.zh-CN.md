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
    <a href="https://chromewebstore.google.com/detail/rosewash/jklllohlbljogmomdfhggfojpgellcmh">Chrome 商店</a> ·
    <a href="https://microsoftedge.microsoft.com/addons/detail/gjbmoakfjmbcnahoigepocgbngiekhjj">Edge 商店</a> ·
    <a href="https://addons.mozilla.org/en-US/firefox/addon/rosewash/">Firefox 商店</a> ·
    <a href="https://addons.mozilla.org/en-US/android/addon/rosewash/">Firefox for Android</a>
  </p>
  <p><sub>同样支持 Brave、Helium、Zen 等兼容浏览器；Firefox 需 148+，Android 支持自 v0.2.10 起提供。</sub></p>
</div>

<p align="center">
  <a href="https://rosewash.yfff.me/?lang=zh"><img src="docs/assets/promo/github-social-preview.png" alt="Rosewash 浅色与深色效果展示" width="840"></a>
</p>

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
  <img src="docs/assets/promo/rosewash-preview.gif" alt="Rosewash 36 秒功能演示预览" width="760"><br>
  <sub>36 秒功能演示预览 · <a href="docs/assets/promo/rosewash-intro.mp4">查看完整 1080p MP4 视频</a></sub>
</p>

## 真实页面效果

<table align="center">
  <thead><tr><th>浅色</th><th>深色</th></tr></thead>
  <tr>
    <td align="center" width="50%">
      <a href="https://arxiv.org/abs/1706.03762">arXiv</a> · Rose Pine Dawn<br>
      <a href="docs/assets/screenshots/arxiv-rose-pine-light.png"><img src="docs/assets/screenshots/arxiv-rose-pine-light.png" alt="arXiv 使用 Rose Pine Dawn 配色的效果" width="420"></a>
    </td>
    <td align="center" width="50%">
      <a href="https://arxiv.org/abs/1706.03762">arXiv</a> · Gruvbox<br>
      <a href="docs/assets/screenshots/arxiv-gruvbox-dark.png"><img src="docs/assets/screenshots/arxiv-gruvbox-dark.png" alt="arXiv 使用 Gruvbox 配色的效果" width="420"></a>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://en.wikipedia.org/wiki/Typography">Wikipedia</a> · Catppuccin<br>
      <a href="docs/assets/screenshots/wikipedia-catppuccin-light.png"><img src="docs/assets/screenshots/wikipedia-catppuccin-light.png" alt="Wikipedia 使用 Catppuccin 配色的效果" width="420"></a>
    </td>
    <td align="center" width="50%">
      <a href="https://en.wikipedia.org/wiki/Typography">Wikipedia</a> · Nord<br>
      <a href="docs/assets/screenshots/wikipedia-nord-dark.png"><img src="docs/assets/screenshots/wikipedia-nord-dark.png" alt="Wikipedia 使用 Nord 配色的效果" width="420"></a>
    </td>
  </tr>
  <tr>
    <td align="center" width="50%">
      <a href="https://docs.python.org/3/tutorial/index.html">Python Docs</a> · Solarized<br>
      <a href="docs/assets/screenshots/python-solarized-light.png"><img src="docs/assets/screenshots/python-solarized-light.png" alt="Python 文档使用 Solarized 配色的效果" width="420"></a>
    </td>
    <td align="center" width="50%">
      <a href="https://docs.python.org/3/tutorial/index.html">Python Docs</a> · Tokyo Night<br>
      <a href="docs/assets/screenshots/python-tokyo-night-dark.png"><img src="docs/assets/screenshots/python-tokyo-night-dark.png" alt="Python 文档使用 Tokyo Night 配色的效果" width="420"></a>
    </td>
  </tr>
</table>

## 快速上手与快捷键

点击工具栏图标打开弹窗即可切换配色、开关当前站点或启动 **Pick**；在 Android 上可通过 Firefox 的 **扩展** 菜单打开。字体选择、图片调暗、阅读栏宽与站点规则位于 **Settings** 页面。

- `Alt+Shift+B`（macOS 为 `Option+Shift+B`）— 切换当前网站主题开关
- `Alt+Shift+P`（macOS 为 `Option+Shift+P`）— 全局暂停或恢复 Rosewash

可在 `chrome://extensions/shortcuts`、`edge://extensions/shortcuts` 或 Firefox `about:addons` 的齿轮菜单中修改快捷键。

<details>
<summary>开发与发布说明</summary>

项目采用纯原生 JavaScript，无构建步骤与运行时依赖，需要 Node.js 20+ 与 [just](https://github.com/casey/just)。

```sh
just check          # 运行全部单元测试与 manifest 校验
just dist           # 构建 Chrome / Chromium → dist/
just dist edge      # 构建 Edge → dist-edge/
just dist firefox   # 构建 Firefox → dist-firefox/
just package-all    # 打包所有浏览器扩展与 Chromium 主题包
```

加载构建目录作为未打包扩展即可调试（Firefox 使用 `manifest.json` 临时载入）。在 macOS 的 Ardia 或 Helium 中可使用 `just reload`（或 `just reload https://example.com/`）一键重新构建并刷新扩展与指定页面。

本地打开 [docs/color-mapping.html](docs/color-mapping.html) 可离线对比全部 30 个主题家族的色彩映射。官网源码位于 `website/`，通过 Cloudflare Workers 部署。

推送 `v*` 标签会自动执行校验、打包、创建 GitHub Release 并向 Chrome、Edge、Firefox 商店提交更新（附注标签中包含 `[skip stores]` 可跳过商店上传）。详见 [docs/implementation.md](docs/implementation.md#store-publishing)。

</details>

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
