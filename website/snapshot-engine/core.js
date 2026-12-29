(function (global) {
  "use strict";

  const THEME_ATTRIBUTE = "data-rosewash-theme";
  const TINT_ATTRIBUTE = "data-rosewash-tinted";
  const DIM_ATTRIBUTE = "data-rosewash-dim";
  // Marks picker-matched roots so theme.css rules can leave them alone too.
  const IGNORED_ATTRIBUTE = "data-rosewash-ignored";
  const PLAYER_ATTRIBUTE = "data-rosewash-player";
  const STYLE_OVERRIDES_ATTRIBUTE = "data-rosewash-style-overrides";
  const CSS_VAR_OVERRIDES_ATTRIBUTE = "data-rosewash-variable-overrides";
  const SCANNING_ATTRIBUTE = "data-rosewash-scanning";
  const HAD_STYLE_ATTRIBUTE = "data-rosewash-had-style";
  const ORIGINAL_STYLE_ATTRIBUTE = "data-rosewash-original-style";

  // Curated presets aligned with Codex desktop app code themes (Settings →
  // Appearance). Accent order: red, orange, gold, green, cyan, blue, purple,
  // pink. Seeds are shared by the light/dark paper variants.
  const PRESETS = Object.freeze({
    // Plain palettes set light and dark paper without remapping semantic hues.
    // The tint flag still distinguishes them from accent and browser-frame themes.
    light: Object.freeze({
      id: "light",
      label: "Light",
      light: Object.freeze({ tint: false, base: "#ffffff", surface: "#f7f7f7", overlay: "#eeeeee", muted: "#777777", text: "#171717", link: "#0066cc" })
    }),
    dark: Object.freeze({
      id: "dark",
      label: "Dark",
      dark: Object.freeze({ tint: false, base: "#171717", surface: "#222222", overlay: "#303030", muted: "#999999", text: "#eeeeee", link: "#66aaff" })
    }),
    "rose-pine": Object.freeze({
      id: "rose-pine",
      label: "Rose Pine",
      accents: Object.freeze(["#eb6f92", "#d7827e", "#f6c177", "#7fa282", "#56949f", "#78a8ca", "#c4a7e7", "#cf86b7"]),
      light: Object.freeze({ base: "#faf4ed", surface: "#fffaf3", overlay: "#f2e9de", muted: "#9893a5", text: "#575279", link: "#286983" }),
      dark: Object.freeze({ base: "#232136", surface: "#2a273f", overlay: "#393552", muted: "#6e6a86", text: "#e0def4", link: "#9ccfd8" })
    }),
    absolutely: Object.freeze({
      id: "absolutely",
      label: "Absolutely",
      accents: Object.freeze(["#bd6b6a", "#cc7d5e", "#ba9a59", "#8d9a73", "#6f9b98", "#7c94af", "#9a86ad", "#b67e9a"]),
      light: Object.freeze({ base: "#f9f9f7", surface: "#f4f4f2", overlay: "#ebebe8", muted: "#939391", text: "#2d2d2b", link: "#cc7d5e" }),
      dark: Object.freeze({ base: "#2d2d2b", surface: "#373735", overlay: "#424240", muted: "#b2b2b0", text: "#f9f9f7", link: "#cc7d5e" })
    }),
    ayu: Object.freeze({
      id: "ayu",
      label: "Ayu",
      accents: Object.freeze(["#f07178", "#ff8f40", "#e6b450", "#aad94c", "#73d0bd", "#59a9e8", "#b394e6", "#e79fcb"]),
      dark: Object.freeze({ base: "#0b0e14", surface: "#0d1017", overlay: "#11151c", muted: "#6c7380", text: "#bfbdb6", link: "#e6b450" })
    }),
    catppuccin: Object.freeze({
      id: "catppuccin",
      label: "Catppuccin",
      accents: Object.freeze(["#e78284", "#ef9f76", "#e5c890", "#a6c88c", "#81c8be", "#8caaee", "#bca0e5", "#e6a0ce"]),
      light: Object.freeze({ base: "#eff1f5", surface: "#e6e9ef", overlay: "#ccd0da", muted: "#9ca0b0", text: "#4c4f69", link: "#1e66f5" }),
      dark: Object.freeze({ base: "#1e1e2e", surface: "#313244", overlay: "#45475a", muted: "#6c7086", text: "#cdd6f4", link: "#89b4fa" })
    }),
    codex: Object.freeze({
      id: "codex",
      label: "Codex",
      accents: Object.freeze(["#da6065", "#d78b47", "#bda348", "#59a574", "#4ba6ad", "#3d8dff", "#9c7ed5", "#d77daf"]),
      light: Object.freeze({ base: "#f7f7f7", surface: "#ffffff", overlay: "#ececec", muted: "#666666", text: "#0d0d0d", link: "#0169cc" }),
      dark: Object.freeze({ base: "#111111", surface: "#1a1a1a", overlay: "#262626", muted: "#8f8f8f", text: "#fcfcfc", link: "#3d8dff" })
    }),
    dracula: Object.freeze({
      id: "dracula",
      label: "Dracula",
      accents: Object.freeze(["#ff6d78", "#ffb86c", "#e9de81", "#69d886", "#73cddf", "#779de8", "#bd93f9", "#ed79c5"]),
      dark: Object.freeze({ base: "#282a36", surface: "#21222c", overlay: "#44475a", muted: "#6272a4", text: "#f8f8f2", link: "#8be9fd" })
    }),
    everforest: Object.freeze({
      id: "everforest",
      label: "Everforest",
      accents: Object.freeze(["#d47b7f", "#d69a77", "#c6ad70", "#a7c080", "#7fb4a2", "#7fabc1", "#aa93bd", "#cc90af"]),
      light: Object.freeze({ base: "#fdf6e3", surface: "#f4f0d9", overlay: "#efebd4", muted: "#939f91", text: "#5c6a72", link: "#8da101" }),
      dark: Object.freeze({ base: "#2d353b", surface: "#343f44", overlay: "#3d484d", muted: "#859289", text: "#d3c6aa", link: "#a7c080" })
    }),
    github: Object.freeze({
      id: "github",
      label: "GitHub",
      accents: Object.freeze(["#de6571", "#d89156", "#b6a14a", "#54a778", "#4ca4ac", "#2f81f7", "#a17cdb", "#ce78ab"]),
      light: Object.freeze({ base: "#ffffff", surface: "#f6f8fa", overlay: "#eaeef2", muted: "#656d76", text: "#1f2328", link: "#0969da" }),
      dark: Object.freeze({ base: "#0d1117", surface: "#161b22", overlay: "#21262d", muted: "#8b949e", text: "#e6edf3", link: "#2f81f7" })
    }),
    gruvbox: Object.freeze({
      id: "gruvbox",
      label: "Gruvbox",
      accents: Object.freeze(["#d56857", "#d98d42", "#d0b552", "#a4ad54", "#70a896", "#6995b0", "#a78cb5", "#c9829f"]),
      light: Object.freeze({ base: "#fbf1c7", surface: "#f2e5bc", overlay: "#ebdbb2", muted: "#928374", text: "#3c3836", link: "#076678" }),
      dark: Object.freeze({ base: "#282828", surface: "#3c3836", overlay: "#504945", muted: "#928374", text: "#ebdbb2", link: "#83a598" })
    }),
    linear: Object.freeze({
      id: "linear",
      label: "Linear",
      accents: Object.freeze(["#d87580", "#ce9467", "#baa768", "#7fa58b", "#72a7b1", "#6a95cc", "#8279ce", "#bc84b0"]),
      light: Object.freeze({ base: "#f7f8fa", surface: "#ffffff", overlay: "#eef0f4", muted: "#8a93a6", text: "#2a3140", link: "#5e6ad2" }),
      dark: Object.freeze({ base: "#0f0f11", surface: "#17181d", overlay: "#1c1e26", muted: "#636b7b", text: "#e6e9ef", link: "#5e6ad2" })
    }),
    lobster: Object.freeze({
      id: "lobster",
      label: "Lobster",
      accents: Object.freeze(["#ff5c5c", "#ed9a5b", "#d7bd67", "#76ba91", "#5ebbc5", "#6b9ee8", "#a68bdb", "#df83b9"]),
      dark: Object.freeze({ base: "#111827", surface: "#1a1d25", overlay: "#1f2937", muted: "#71717a", text: "#e4e4e7", link: "#ff5c5c" })
    }),
    material: Object.freeze({
      id: "material",
      label: "Material",
      accents: Object.freeze(["#e87c83", "#efad7c", "#d8c67b", "#9fbb85", "#80cbc4", "#80aee2", "#b298d8", "#d78eb8"]),
      dark: Object.freeze({ base: "#212121", surface: "#2a2a2a", overlay: "#353535", muted: "#545454", text: "#eeffff", link: "#80cbc4" })
    }),
    matrix: Object.freeze({
      id: "matrix",
      label: "Matrix",
      accents: Object.freeze(["#d36b72", "#c99359", "#bfbd5b", "#42cf72", "#56bfa4", "#639fbe", "#a18bc2", "#c17da7"]),
      dark: Object.freeze({ base: "#040805", surface: "#0a140c", overlay: "#102016", muted: "#3f8f52", text: "#b8ffca", link: "#1eff5a" })
    }),
    monokai: Object.freeze({
      id: "monokai",
      label: "Monokai",
      accents: Object.freeze(["#ef6875", "#fd971f", "#d8cb6b", "#a6c75b", "#66d9cf", "#66a9ef", "#ae81ff", "#e877bd"]),
      dark: Object.freeze({ base: "#272822", surface: "#1e1f1c", overlay: "#3e3d32", muted: "#75715e", text: "#f8f8f2", link: "#66d9ef" })
    }),
    "night-owl": Object.freeze({
      id: "night-owl",
      label: "Night Owl",
      accents: Object.freeze(["#ed7d88", "#eaa16f", "#d9c982", "#9bc791", "#70c8be", "#82aaff", "#b49bdf", "#dc98c5"]),
      dark: Object.freeze({ base: "#011627", surface: "#0b2942", overlay: "#1d3b53", muted: "#637777", text: "#d6deeb", link: "#82aaff" })
    }),
    nord: Object.freeze({
      id: "nord",
      label: "Nord",
      accents: Object.freeze(["#bf616a", "#d08770", "#d8bb7d", "#a3be8c", "#88c0c5", "#81a1c1", "#9b8db9", "#b48ead"]),
      dark: Object.freeze({ base: "#2e3440", surface: "#3b4252", overlay: "#434c5e", muted: "#4c566a", text: "#eceff4", link: "#88c0d0" })
    }),
    notion: Object.freeze({
      id: "notion",
      label: "Notion",
      accents: Object.freeze(["#cc7771", "#c79160", "#b4a15e", "#7b9c7b", "#6c9f9e", "#6c9ec4", "#a18ab9", "#be8ba6"]),
      light: Object.freeze({ base: "#ffffff", surface: "#f7f6f3", overlay: "#f1efe8", muted: "#787774", text: "#37352f", link: "#2383e2" }),
      dark: Object.freeze({ base: "#191919", surface: "#202020", overlay: "#2c2c2c", muted: "#9b9b9b", text: "#d4d4d4", link: "#529cca" })
    }),
    one: Object.freeze({
      id: "one",
      label: "One",
      accents: Object.freeze(["#df7b83", "#dba173", "#d0bd7e", "#98b979", "#63b5b8", "#61afef", "#b48bd2", "#d18bb4"]),
      light: Object.freeze({ base: "#fafafa", surface: "#f0f0f1", overlay: "#e5e5e6", muted: "#a0a1a7", text: "#383a42", link: "#4078f2" }),
      dark: Object.freeze({ base: "#282c34", surface: "#21252b", overlay: "#3e4452", muted: "#5c6370", text: "#abb2bf", link: "#61afef" })
    }),
    oscurange: Object.freeze({
      id: "oscurange",
      label: "Oscurange",
      accents: Object.freeze(["#ef6b6c", "#ff7a18", "#d6b75c", "#85b76b", "#65b4b1", "#6b9ed9", "#ac86d0", "#d77eaf"]),
      dark: Object.freeze({ base: "#0b0b0f", surface: "#141419", overlay: "#1c1c22", muted: "#46474f", text: "#e6e6e6", link: "#ff7a18" })
    }),
    proof: Object.freeze({
      id: "proof",
      label: "Proof",
      accents: Object.freeze(["#b97168", "#ba895e", "#ab9a55", "#6b9876", "#639b98", "#718fae", "#9983ac", "#b5839b"]),
      light: Object.freeze({ base: "#f5f3ed", surface: "#efede6", overlay: "#e5e2d8", muted: "#8b877c", text: "#2f312d", link: "#3d755d" })
    }),
    raycast: Object.freeze({
      id: "raycast",
      label: "Raycast",
      accents: Object.freeze(["#ff6363", "#e99559", "#cdb250", "#6caf84", "#59aeb5", "#669fe5", "#a080d9", "#d477af"]),
      light: Object.freeze({ base: "#ffffff", surface: "#f4f4f5", overlay: "#e4e4e7", muted: "#71717a", text: "#18181b", link: "#ff6363" }),
      dark: Object.freeze({ base: "#141414", surface: "#1c1c1c", overlay: "#272727", muted: "#a1a1aa", text: "#fafafa", link: "#ff6363" })
    }),
    sentry: Object.freeze({
      id: "sentry",
      label: "Sentry",
      accents: Object.freeze(["#df7f8b", "#d89a77", "#cbbb7e", "#91b48b", "#79b7b6", "#859ed9", "#a184e8", "#cf8cbf"]),
      dark: Object.freeze({ base: "#2d2935", surface: "#26222d", overlay: "#3a3545", muted: "#8d849f", text: "#e6dff9", link: "#7055f6" })
    }),
    solarized: Object.freeze({
      id: "solarized",
      label: "Solarized",
      accents: Object.freeze(["#dc6162", "#cb7c48", "#b9a64f", "#94aa53", "#42aaa1", "#529bd0", "#8c8bd0", "#cf78a8"]),
      light: Object.freeze({ base: "#fdf6e3", surface: "#eee8d5", overlay: "#e4dcc8", muted: "#93a1a1", text: "#657b83", link: "#268bd2" }),
      dark: Object.freeze({ base: "#002b36", surface: "#073642", overlay: "#0a4450", muted: "#586e75", text: "#839496", link: "#268bd2" })
    }),
    temple: Object.freeze({
      id: "temple",
      label: "Temple",
      accents: Object.freeze(["#cc7b72", "#c69b5d", "#c9cc54", "#8bb46f", "#6eafa0", "#749eae", "#a391b6", "#ba8b9e"]),
      dark: Object.freeze({ base: "#02120c", surface: "#0c1f14", overlay: "#1d2d0f", muted: "#394d46", text: "#c7e6da", link: "#e4f222" })
    }),
    "tokyo-night": Object.freeze({
      id: "tokyo-night",
      label: "Tokyo Night",
      accents: Object.freeze(["#f7768e", "#e9a066", "#d8c076", "#9fbe7b", "#70c5c2", "#7aa2f7", "#b393e5", "#d58ccc"]),
      dark: Object.freeze({ base: "#1a1b26", surface: "#16161e", overlay: "#24283b", muted: "#565f89", text: "#a9b1d6", link: "#7aa2f7" })
    }),
    vercel: Object.freeze({
      id: "vercel",
      label: "Vercel",
      accents: Object.freeze(["#e2636d", "#d58d4d", "#bca34b", "#5aaa7b", "#43a6b3", "#3d8ff0", "#9c7bd9", "#d176ab"]),
      light: Object.freeze({ base: "#fafafa", surface: "#ffffff", overlay: "#eaeaea", muted: "#666666", text: "#171717", link: "#0070f3" }),
      dark: Object.freeze({ base: "#000000", surface: "#0a0a0a", overlay: "#171717", muted: "#888888", text: "#ededed", link: "#0070f3" })
    }),
    "vscode-plus": Object.freeze({
      id: "vscode-plus",
      label: "VS Code Plus",
      accents: Object.freeze(["#da7777", "#ce9978", "#c9bb79", "#88b484", "#60b7ac", "#579fe5", "#aa90d2", "#cb8ab4"]),
      light: Object.freeze({ base: "#ffffff", surface: "#f3f3f3", overlay: "#e7e7e7", muted: "#6a6a6a", text: "#000000", link: "#0000ee" }),
      dark: Object.freeze({ base: "#1e1e1e", surface: "#252526", overlay: "#2d2d2d", muted: "#858585", text: "#d4d4d4", link: "#3794ff" })
    }),
    xcode: Object.freeze({
      id: "xcode",
      label: "Xcode",
      accents: Object.freeze(["#e77882", "#cf986b", "#c6b56b", "#83b486", "#64b3bf", "#6c98ef", "#ac8cdb", "#d88bb7"]),
      light: Object.freeze({ base: "#ffffff", surface: "#f5f5f7", overlay: "#e8e8ed", muted: "#5d6c79", text: "#1d1d1f", link: "#0e0eff" }),
      dark: Object.freeze({ base: "#1f1f24", surface: "#282830", overlay: "#32323c", muted: "#6c7986", text: "#ffffff", link: "#5482ff" })
    })
  });

  const PRESET_IDS = Object.freeze(Object.keys(PRESETS));
  const PALETTE_TOKENS = ["base", "surface", "overlay", "muted", "text", "link"];
  const CUSTOM_PALETTE_ID = /^custom-[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/;
  const PALETTE_KEY_PREFIX = "palette:";

  function listCustomPalettes(customPalettes, variant) {
    return Object.entries(customPalettes)
      .filter(([, entry]) => !variant || entry.variant === variant)
      .sort(([idA, a], [idB, b]) => a.label.localeCompare(b.label) || idA.localeCompare(idB));
  }

  function listPresets(variant) {
    return Object.values(PRESETS)
      .filter((preset) => !variant || preset[variant])
      .sort((a, b) => {
        const aPlain = a.light?.tint === false || a.dark?.tint === false;
        const bPlain = b.light?.tint === false || b.dark?.tint === false;
        if (aPlain !== bPlain) {
          return aPlain ? -1 : 1;
        }
        if (a.id === "rose-pine") {
          return -1;
        }
        if (b.id === "rose-pine") {
          return 1;
        }
        return a.label.localeCompare(b.label);
      });
  }

  const PALETTES = Object.freeze((() => {
    const map = {};
    for (const preset of Object.values(PRESETS)) {
      if (preset.light) {
        map[`${preset.id}-light`] = preset.light;
      }
      if (preset.dark) {
        map[`${preset.id}-dark`] = preset.dark;
      }
    }
    // Legacy theme keys from the pre-preset settings shape.
    map.dawn = map["rose-pine-light"];
    map.moon = map["rose-pine-dark"];
    return Object.freeze(map);
  })());

  function paletteForTheme(theme, settings) {
    if (Object.hasOwn(PALETTES, theme)) return PALETTES[theme];
    if (typeof theme !== "string") return null;
    const split = theme.lastIndexOf("-");
    const entry = settings?.customPalettes?.[theme.slice(0, split)];
    if (entry && entry.variant === theme.slice(split + 1)) {
      return { ...entry.colors, variant: entry.variant, accents: entry.accents };
    }
    return null;
  }

  const X_SINGLE_COLUMN_WIDTHS = Object.freeze([520, 600, 680, 760]);
  const ZHIHU_ARTICLE_WIDTHS = Object.freeze([720, 840, 960, 1080]);
  const BILIBILI_COLUMN_WIDTHS = Object.freeze([720, 840, 960, 1080]);
  const ARXIV_COLUMN_WIDTHS = Object.freeze([640, 720, 840, 960]);
  const IMAGE_BRIGHTNESS_LEVELS = Object.freeze([70, 80, 90]);
  const MAX_IGNORED_SELECTOR_LENGTH = 300;
  const PICKER_PREFIX = "pick: ";
  const SHADOW_BOUNDARY = " >>> ";

  const DEFAULT_SETTINGS = Object.freeze({
    enabled: true,
    defaultEnabled: true,
    colorOverridesEnabled: true,
    customFontsEnabled: false,
    fontEnglish: "",
    fontChinese: "",
    fontMath: "",
    fontMonospace: "",
    presetLight: "rose-pine",
    presetDark: "rose-pine",
    customPalettes: Object.freeze({}),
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
    arxivColumnWidth: 720,
    dimImages: false,
    imageBrightness: 80,
    disabledHosts: [],
    enabledHosts: [],
    fontDisabledHosts: [],
    fontEnabledHosts: [],
    ignoredElements: Object.freeze({})
  });

  const IGNORED_KEY_PREFIX = "ignored:";
  const LEGACY_STORAGE_KEYS = Object.freeze(["mode", "preset", "ignoredElements"]);
  const VALID_APPEARANCES = new Set(["auto", "light", "dark"]);
  const LEGACY_MODE_TO_APPEARANCE = Object.freeze({
    auto: "auto",
    dawn: "light",
    moon: "dark"
  });
  // Scan slices: elements read per batch and time spent per frame.
  // The first paint needs a smaller read/write batch. Larger follow-up
  // batches avoid repeatedly recalculating styles while covering a long page.
  const INITIAL_SCAN_BATCH_SIZE = 128;
  const SCAN_BATCH_SIZE = 512;
  const SCAN_BUDGET_MS = 8;
  const OBSERVER_OPTIONS = Object.freeze({
    childList: true, subtree: true, characterData: true,
    attributes: true, attributeFilter: [
      "class", "data-theme", "data-color-scheme", "fill", "stroke", "fill-opacity", "stroke-opacity"
    ]
  });
  // Declarations that can change colors, borders, or fonts read by the engine.
  const STYLE_RULE_PROPERTY = /^(?:--|all$|color$|text-shadow$|background|border|font|(?:-webkit-)?mask(?:-image)?$|fill(?:-opacity)?$|stroke(?:-opacity)?$|-webkit-text-fill-color$|-webkit-background-clip$)/;
  const SVG_NAMESPACE = "http://www.w3.org/2000/svg";
  const SVG_LABEL_SELECTOR = "text, tspan, textPath";
  const SVG_DRAWING_SELECTOR = "rect, line, circle, ellipse, path, polyline, polygon";
  const SVG_DEFINITION_SELECTOR = "defs, symbol, marker, mask, clipPath, pattern";
  const BORDER_SIDES = ["Top", "Right", "Bottom", "Left"].map((side) => ({
    property: `border-${side.toLowerCase()}-color`,
    style: `border${side}Style`,
    width: `border${side}Width`,
    color: `border${side}Color`
  }));

  const SKIP_SELECTOR = [
    "img",
    "picture",
    "video",
    "canvas",
    "math",
    "mjx-container",
    "iframe",
    "embed",
    "object",
    "textarea",
    "select",
    "input",
    "[contenteditable='true']",
    "[data-rosewash-ignore]",
    ".CodeMirror",
    ".cm-editor",
    ".monaco-editor",
    ".hljs",
    ".katex",
    ".MathJax",
    ".bpx-player-video-area",
    ".bili-video-card__image",
    ".pic-box"
  ].join(",");
  const FONT_SKIP_SELECTOR = "[data-rosewash-ignore], [role='img'], svg, .katex, .MathJax, mjx-container, .CodeMirror, .cm-editor, .monaco-editor, [contenteditable]";
  const PLAYER_BOUNDARY_SELECTOR = "html, body, main, article, aside, header, footer, nav, [role='main'], [role='article'], #root, #react-root, #app, #__next";

  // A canvas covering the viewport paints its own backdrop. CSS cannot reach
  // its pixels, so cover samples its tone and inverts it when it fights the
  // resolved palette.
  const BACKDROP_COVER_RATIO = 0.5;
  const BACKDROP_SAMPLE_SIZE = 64;
  const BACKDROP_OPAQUE_RATIO = 0.6;
  const BACKDROP_DARK_LUMINANCE = 96;
  const BACKDROP_LIGHT_LUMINANCE = 160;
  const BACKDROP_INVERT_FILTER = "invert(1) hue-rotate(180deg)";
  const BACKDROP_INTERVAL_MS = 500;
  const BACKDROP_MARGIN = 180;

  function clamp255(value) {
    return Math.max(0, Math.min(255, Number(value)));
  }

  function parseHexColor(value) {
    const hex = value.slice(1);
    if (hex.length === 3) {
      const red = parseInt(hex[0] + hex[0], 16);
      const green = parseInt(hex[1] + hex[1], 16);
      const blue = parseInt(hex[2] + hex[2], 16);
      if (![red, green, blue].every(Number.isFinite)) {
        return null;
      }
      return { red, green, blue, alpha: 1 };
    }

    if (hex.length === 6) {
      const red = parseInt(hex.slice(0, 2), 16);
      const green = parseInt(hex.slice(2, 4), 16);
      const blue = parseInt(hex.slice(4, 6), 16);
      if (![red, green, blue].every(Number.isFinite)) {
        return null;
      }
      return { red, green, blue, alpha: 1 };
    }

    if (hex.length === 8) {
      const red = parseInt(hex.slice(0, 2), 16);
      const green = parseInt(hex.slice(2, 4), 16);
      const blue = parseInt(hex.slice(4, 6), 16);
      const alpha = parseInt(hex.slice(6, 8), 16) / 255;
      if (![red, green, blue, alpha].every(Number.isFinite)) {
        return null;
      }
      return { red, green, blue, alpha };
    }

    return null;
  }

  function parseColorAlpha(value) {
    if (!value) {
      return 1;
    }

    const number = parseFloat(value);
    if (!Number.isFinite(number)) {
      return 1;
    }

    return Math.max(0, Math.min(1, value.endsWith("%") ? number / 100 : number));
  }

  function gammaEncode(channel) {
    const sign = channel < 0 ? -1 : 1;
    const magnitude = Math.abs(channel);
    return sign * (magnitude <= 0.0031308 ? 12.92 * magnitude : (1.055 * (magnitude ** (1 / 2.4))) - 0.055);
  }

  // CSS Color 4 conversions, so hue survives for colored text and fills.
  function oklabToRgb(lightness, a, b) {
    const l = (lightness + (0.3963377774 * a) + (0.2158037573 * b)) ** 3;
    const m = (lightness - (0.1055613458 * a) - (0.0638541728 * b)) ** 3;
    const s = (lightness - (0.0894841775 * a) - (1.2914855480 * b)) ** 3;
    return [
      (4.0767416621 * l) - (3.3077115913 * m) + (0.2309699292 * s),
      (-1.2684380046 * l) + (2.6097574011 * m) - (0.3413193965 * s),
      (-0.0041960863 * l) - (0.7034186147 * m) + (1.7076147010 * s)
    ];
  }

  function labToRgb(lightness, a, b) {
    const epsilon = 216 / 24389;
    const kappa = 24389 / 27;
    const fy = (lightness + 16) / 116;
    const fx = fy + (a / 500);
    const fz = fy - (b / 200);
    const x = 0.96422 * (fx ** 3 > epsilon ? fx ** 3 : ((116 * fx) - 16) / kappa);
    const y = lightness > kappa * epsilon ? fy ** 3 : lightness / kappa;
    const z = 0.82521 * (fz ** 3 > epsilon ? fz ** 3 : ((116 * fz) - 16) / kappa);
    return [
      (3.1341359569958707 * x) - (1.6173863321612538 * y) - (0.4906619460083532 * z),
      (-0.978795502912089 * x) + (1.916254567259524 * y) + (0.03344273116131949 * z),
      (0.07195537988411677 * x) - (0.2289768264158322 * y) + (1.405386058324125 * z)
    ];
  }

  function parseCssColor4(value) {
    // color-mix(in srgb, ...) and relative RGB colors serialize as color(srgb ...).
    const srgb = value.match(/^color\(srgb\s+([^()]+)\)$/);
    if (srgb) {
      const [body, alphaBody, extra] = srgb[1].split("/");
      const parts = body.trim().split(/\s+/);
      const component = /^(?:none|[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?%?)$/;
      const alphaValue = alphaBody?.trim();
      if (extra !== undefined || parts.length !== 3
        || !parts.every((part) => component.test(part))
        || (alphaValue !== undefined && !component.test(alphaValue))) {
        return null;
      }
      const channels = parts.map((part) => part === "none" ? 0
        : clamp255((parseFloat(part) / (part.endsWith("%") ? 100 : 1)) * 255));
      return {
        red: channels[0],
        green: channels[1],
        blue: channels[2],
        alpha: alphaValue === "none" ? 0 : parseColorAlpha(alphaValue)
      };
    }

    const match = value.match(/^(oklab|oklch|lab|lch)\((.*)\)$/);
    if (!match) {
      return null;
    }

    const fn = match[1];
    const [body, alphaBody] = match[2].split("/");
    const parts = body.trim().split(/\s+/);
    if (parts.length !== 3) {
      return null;
    }
    // Percentages scale to each space's reference range; `none` is zero.
    const ranges = fn.startsWith("ok") ? [1, 0.4, 0.4] : [100, 125, 125];
    const [lightness, second, third] = parts.map((part, index) => {
      if (part === "none") return 0;
      const number = parseFloat(part);
      return part.endsWith("%") ? (number / 100) * ranges[index] : number;
    });
    if (![lightness, second, third].every(Number.isFinite)) {
      return null;
    }
    const polar = fn === "lch" || fn === "oklch";
    const angle = (third * Math.PI) / 180;
    const a = polar ? second * Math.cos(angle) : second;
    const b = polar ? second * Math.sin(angle) : third;
    const linear = fn.startsWith("ok") ? oklabToRgb(lightness, a, b) : labToRgb(lightness, a, b);
    const [red, green, blue] = linear.map((channel) => clamp255(gammaEncode(channel) * 255));
    return { red, green, blue, alpha: parseColorAlpha((alphaBody || "").trim()) };
  }

  function parseColor(value) {
    if (!value || typeof value !== "string") {
      return null;
    }

    const trimmed = value.trim().toLowerCase();
    if (trimmed === "transparent") {
      return { red: 0, green: 0, blue: 0, alpha: 0 };
    }

    if (trimmed.startsWith("#")) {
      return parseHexColor(trimmed);
    }

    const cssColor4 = parseCssColor4(trimmed);
    if (cssColor4) {
      return cssColor4;
    }

    if (!trimmed.startsWith("rgb")) {
      return null;
    }

    const parts = trimmed.match(/[\d.]+%?/g);
    if (!parts || parts.length < 3) {
      return null;
    }

    const channels = parts.slice(0, 3).map((part) => {
      if (part.endsWith("%")) {
        return clamp255((parseFloat(part) / 100) * 255);
      }
      return clamp255(parseFloat(part));
    });

    let alpha = 1;
    if (parts[3] !== undefined) {
      alpha = parseColorAlpha(parts[3]);
    }

    return {
      red: channels[0],
      green: channels[1],
      blue: channels[2],
      alpha: Math.max(0, Math.min(1, alpha))
    };
  }

  function luminance(color) {
    return (0.2126 * color.red) + (0.7152 * color.green) + (0.0722 * color.blue);
  }

  function channelSpread(color) {
    return Math.max(color.red, color.green, color.blue) - Math.min(color.red, color.green, color.blue);
  }

  function isTransparentColor(color) {
    return !color || color.alpha <= 0.05;
  }

  function gammaDecode(channel) {
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  }

  // OKLCH separates tone from hue for role matching and theme color pairing.
  function oklchParts(color) {
    const [r, g, b] = [color.red, color.green, color.blue].map((value) => gammaDecode(value / 255));
    const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
    const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
    const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
    const axisB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
    return {
      lightness: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      chroma: Math.hypot(a, axisB),
      hue: Math.atan2(axisB, a)
    };
  }

  function oklchColor(lightness, chroma, hue) {
    const rgb = (c) => oklabToRgb(lightness, c * Math.cos(hue), c * Math.sin(hue));
    let channels = rgb(chroma);
    if (channels.some((value) => value < -1e-7 || value > 1 + 1e-7)) {
      // Reduce chroma at a fixed hue/lightness until the color fits sRGB.
      let low = 0;
      let high = chroma;
      for (let step = 0; step < 12; step += 1) {
        const middle = (low + high) / 2;
        if (rgb(middle).every((value) => value >= 0 && value <= 1)) low = middle;
        else high = middle;
      }
      channels = rgb(low);
    }
    const [red, green, blue] = channels.map((value) => clamp255(gammaEncode(value) * 255));
    return { red, green, blue, alpha: 1 };
  }

  function hexColor({ red, green, blue }) {
    return `#${[red, green, blue].map((channel) =>
      Math.round(clamp255(channel)).toString(16).padStart(2, "0")).join("")}`;
  }

  const MIN_TEXT_CONTRAST = 4.5;
  const paletteColorModels = new WeakMap();
  const ACCENT_SOURCE_HUES = Object.freeze([
    "#e53935", "#ff7a00", "#ffd600", "#1f883d", "#00bcd4", "#0066ff", "#7c3aed", "#ec4899"
  ].map((color) => oklchParts(parseColor(color)).hue));

  function accentRoleFor({ lightness, chroma, hue }) {
    const degrees = (hue * 180 / Math.PI + 360) % 360;
    const cream = degrees >= 65 && degrees <= 105;
    // Cool UI grays such as X's #536471 have a blue hue but little chroma.
    // Pale semantic papers need the lower threshold to retain their role.
    if (chroma < (cream ? 0.04 : 0.018) || (lightness < 0.82 && chroma < 0.055)) return -1;
    const distance = (angle) => Math.abs(Math.atan2(Math.sin(hue - angle), Math.cos(hue - angle)));
    return ACCENT_SOURCE_HUES.reduce((best, angle, index) =>
      distance(angle) < distance(ACCENT_SOURCE_HUES[best]) ? index : best, 0);
  }

  function mixAccentPaper(paper, accent, weight) {
    const a = oklchParts(parseColor(paper));
    const b = oklchParts(parseColor(accent));
    const x = a.chroma * Math.cos(a.hue) * (1 - weight) + b.chroma * Math.cos(b.hue) * weight;
    const y = a.chroma * Math.sin(a.hue) * (1 - weight) + b.chroma * Math.sin(b.hue) * weight;
    return hexColor(oklchColor(a.lightness * (1 - weight) + b.lightness * weight, Math.hypot(x, y), Math.atan2(y, x)));
  }

  function pairedTextFor(palette, background) {
    const text = parseColor(palette.text);
    const base = parseColor(palette.base);
    return readableTextFor(contrastRatio(text, background) >= contrastRatio(base, background) ? text : base, background);
  }

  function neutralTextFor(color, palette, background, strongFill) {
    const lightness = oklchParts(color).lightness;
    const secondary = hexColor(color) !== palette.text.toLowerCase()
      && lightness >= 0.4 && lightness < 0.82
      && !strongFill;
    return secondary ? readableTextFor(parseColor(palette.muted), background) : pairedTextFor(palette, background);
  }

  function paletteColorModel(palette) {
    if (!paletteColorModels.has(palette)) {
      const preset = palette.accents ? palette : Object.values(PRESETS)
        .find((entry) => entry.light === palette || entry.dark === palette);
      const dark = palette.variant === "dark" || preset.dark === palette;
      const accents = preset.accents.map((seed, role) => {
        // Website blue commonly marks primary actions and selected states.
        // Use this appearance's theme accent so every theme has its identity.
        if (role === 5) seed = palette.link;
        const parts = oklchParts(parseColor(seed));
        const lightness = dark
          ? Math.max(0.64, Math.min(0.82, parts.lightness))
          : Math.max(0.56, Math.min(0.73, parts.lightness));
        const solid = hexColor(oklchColor(lightness, parts.chroma, parts.hue));
        const soft = mixAccentPaper(palette.surface, solid, dark ? 0.2 : 0.14);
        return Object.freeze({
          solid, soft,
          ink: readableTextFor(parseColor(solid), parseColor(palette.base)),
          onSolid: pairedTextFor(palette, parseColor(solid)),
          onSoft: readableTextFor(parseColor(palette.text), parseColor(soft))
        });
      });
      paletteColorModels.set(palette, {
        accents,
        fillTarget: oklchParts(parseColor(accents[5].solid))
      });
    }
    return paletteColorModels.get(palette);
  }

  // One mapping supplies both the engine and the review board, keeping the
  // approved theme colors identical across previews and actual pages.
  function accentColorsFor(color, palette) {
    if (!isOpaqueColor(color) || palette.tint === false) return null;
    const role = accentRoleFor(oklchParts(color));
    return role < 0 ? null : paletteColorModel(palette).accents[role];
  }

  function relativeLuminance(color) {
    return 0.2126 * gammaDecode(color.red / 255)
      + 0.7152 * gammaDecode(color.green / 255)
      + 0.0722 * gammaDecode(color.blue / 255);
  }

  function contrastRatio(first, second) {
    const a = relativeLuminance(first);
    const b = relativeLuminance(second);
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  function blendColor(color, background, alpha = color.alpha) {
    return {
      red: color.red * alpha + background.red * (1 - alpha),
      green: color.green * alpha + background.green * (1 - alpha),
      blue: color.blue * alpha + background.blue * (1 - alpha),
      alpha: 1
    };
  }

  function readableTextFor(color, background, minimum = MIN_TEXT_CONTRAST, opacity = 1) {
    const contrast = (value) => {
      const ink = parseColor(value);
      return contrastRatio(opacity === 1 ? ink : blendColor(ink, background, opacity), background);
    };
    const original = hexColor(color);
    if (contrast(original) >= minimum) return original;
    const { lightness, chroma, hue } = oklchParts(color);
    // Choose a readable end, then find the smallest lightness change. Test
    // rounded output: passing floating-point colors can fail after rounding.
    let passing = contrast("#000000") >= contrast("#ffffff") ? 0 : 1;
    let failing = lightness;
    let result = hexColor(oklchColor(passing, chroma, hue));
    for (let step = 0; step < 12; step += 1) {
      const middle = (passing + failing) / 2;
      const candidate = hexColor(oklchColor(middle, chroma, hue));
      if (contrast(candidate) >= minimum) {
        passing = middle;
        result = candidate;
      } else failing = middle;
    }
    return result;
  }

  function mapChromaticSurface(color, palette, useAccent) {
    if (!isOpaqueColor(color)) return null;
    const token = paletteSurfaceTokenFor(color, palette);
    if (token) return { fill: token, strong: false };
    const source = oklchParts(color);
    const role = accentRoleFor(source);
    if (role < 0) return null;
    const strong = color.alpha >= 0.9 && source.chroma >= 0.08
      && (source.lightness < 0.82 || source.chroma >= 0.16);
    if (palette.tint === false) return { fill: hexColor(color), strong };
    const { accents, fillTarget } = paletteColorModel(palette);
    if (!strong || useAccent) {
      return { fill: strong ? accents[role].solid : accents[role].soft, strong };
    }
    // Keep the source hue so nearby colors can still identify different data.
    // Share the primary accent's tone and chroma targets across all hues.
    const lightness = (source.lightness + fillTarget.lightness) / 2;
    const chroma = (source.chroma + fillTarget.chroma) / 2;
    return { fill: hexColor(oklchColor(lightness, chroma, source.hue)), strong };
  }

  function chromaticSurfaceFor(color, palette, useAccent = false) {
    return mapChromaticSurface(color, palette, useAccent)?.fill ?? null;
  }

  function chromaticTextFor(color, palette, background = parseColor(palette.base)) {
    const mapped = accentColorsFor(color, palette);
    return mapped ? readableTextFor(parseColor(mapped.solid), background) : null;
  }

  function isOpaqueColor(color) {
    return Boolean(color) && color.alpha > 0.05;
  }

  // Full cover: any painted surface, plus the default transparent document
  // canvas on html. A transparent body must not cover negative-z artwork.
  function isCoverSurfaceBackground(color, { pageElement = false } = {}) {
    if (isOpaqueColor(color)) {
      return true;
    }
    return pageElement && isTransparentColor(color);
  }

  // Preserve a little hierarchy: page root → base, elevated mids → overlay,
  // everything else → surface. Nearby fills that still read as one paper are
  // collapsed later, against the painted ancestor. Media/code stay protected
  // by SKIP_SELECTOR.
  function isDarkThemeKey(theme) {
    return theme === "moon" || String(theme).endsWith("-dark");
  }

  const paletteSurfaceColors = new WeakMap();

  function paletteSurfaceTokenFor(color, palette) {
    if (!isOpaqueColor(color)) {
      return null;
    }

    let entries = paletteSurfaceColors.get(palette);
    if (!entries) {
      entries = ["base", "surface", "overlay"].map((role) => [
        palette[role],
        parseColor(palette[role])
      ]);
      paletteSurfaceColors.set(palette, entries);
    }

    const match = entries.find(([, token]) => token
      && Math.abs(color.red - token.red) < 0.5
      && Math.abs(color.green - token.green) < 0.5
      && Math.abs(color.blue - token.blue) < 0.5
      && Math.abs(color.alpha - token.alpha) < 0.001);
    return match ? match[0] : null;
  }

  function surfaceColorFor(color, palette, { pageElement = false, theme = "rose-pine-light", tagName = "" } = {}) {
    if (pageElement) {
      return palette.base;
    }
    if (String(tagName).toLowerCase() === "pre" && isDarkThemeKey(theme)) {
      return palette.overlay;
    }
    if (!isOpaqueColor(color)) {
      return palette.surface;
    }
    const paletteToken = paletteSurfaceTokenFor(color, palette);
    if (paletteToken) {
      return paletteToken;
    }
    const level = luminance(color);
    if (level >= 90 && level < 200) {
      return palette.overlay;
    }
    return palette.surface;
  }

  function isCoverBorderColor(color) {
    return isOpaqueColor(color) && channelSpread(color) <= 100;
  }

  // Same sheet of paper: channel moves of about 12 still look like one fill
  // (white vs off-white). A real card or chip steps further than that.
  const PAPER_CHANNEL_DELTA = 12;

  function colorsSharePaper(a, b) {
    if (!isOpaqueColor(a) || !isOpaqueColor(b)) {
      return false;
    }
    if (Math.abs(a.alpha - b.alpha) > 0.15) {
      return false;
    }
    const maxDelta = Math.max(
      Math.abs(a.red - b.red),
      Math.abs(a.green - b.green),
      Math.abs(a.blue - b.blue)
    );
    return maxDelta <= PAPER_CHANNEL_DELTA
      && Math.abs(luminance(a) - luminance(b)) <= PAPER_CHANNEL_DELTA;
  }

  // Width is only trustworthy when the style actually strokes. Writing a
  // border color into the style attribute is enough for some sites (WordPress
  // global styles) to force border-style: solid and reveal a latent width.
  function isPaintedBorder(width, style) {
    const size = Number.parseFloat(width);
    if (!Number.isFinite(size) || size <= 0) {
      return false;
    }
    const normalized = String(style || "").toLowerCase();
    return normalized !== "" && normalized !== "none" && normalized !== "hidden";
  }

  function normalizeHost(host) {
    return String(host || "")
      .trim()
      .toLowerCase()
      .replace(/^\.+|\.$/g, "");
  }

  function hostFromUrl(value) {
    try {
      const url = new URL(value);
      // Local files have no hostname; share one rule without syncing private paths.
      return url.protocol === "file:" ? "file://" : normalizeHost(url.hostname);
    } catch {
      return "";
    }
  }

  // Embedded frames follow the tab's top-level site rule.
  function policyHostForLocation(location) {
    const origins = location.ancestorOrigins;
    return hostFromUrl(origins?.length ? origins[origins.length - 1] : location.href);
  }

  function browserKind() {
    if (globalThis.chrome?.runtime?.getURL("").startsWith("moz-extension://")) return "firefox";
    return /Edg\//.test(globalThis.navigator?.userAgent || "") ? "edge" : "chrome";
  }

  function pageRestrictionForUrl(value, browser = browserKind()) {
    try {
      const url = new URL(value);
      if (!["http:", "https:", "file:"].includes(url.protocol)) {
        return "unsupported";
      }
      // Store and account restrictions differ by browser.
      const host = url.hostname.replace(/\.$/, "");
      if (browser === "firefox") {
        return isHostDisabled(host, [
          "accounts-static.cdn.mozilla.net", "accounts.firefox.com",
          "addons.cdn.mozilla.net", "addons.mozilla.org", "api.accounts.firefox.com",
          "content.cdn.mozilla.net", "discovery.addons.mozilla.org", "install.mozilla.org",
          "oauth.accounts.firefox.com", "profile.accounts.firefox.com",
          "support.mozilla.org", "sync.services.mozilla.com"
        ]) ? "restricted" : "";
      }
      if (browser === "edge" && host === "microsoftedge.microsoft.com"
        && /^\/addons(?:\/|$)/.test(url.pathname)) return "webstore";
      if (isHostDisabled(host, ["chrome.google.com", "chromewebstore.google.com"])) {
        return "webstore";
      }
      return "";
    } catch {
      return "unsupported";
    }
  }

  function isHostDisabled(host, disabledHosts) {
    const normalizedHost = normalizeHost(host);
    if (!normalizedHost) {
      return false;
    }

    return disabledHosts.some((entry) => {
      const disabledHost = normalizeHost(entry);
      return disabledHost
        && (normalizedHost === disabledHost || normalizedHost.endsWith(`.${disabledHost}`));
    });
  }

  function hostPolicyKeys(feature) {
    if (feature === "theme") return ["enabledHosts", "disabledHosts"];
    if (feature === "fonts") return ["fontEnabledHosts", "fontDisabledHosts"];
    throw new RangeError(`Unknown site feature: ${feature}`);
  }

  function isHostEnabled(host, settings, feature = "theme") {
    const normalized = normalizeSettings(settings);
    const [enabledKey, disabledKey] = hostPolicyKeys(feature);
    const specificity = (hosts) => hosts.reduce((length, entry) =>
      isHostDisabled(host, [entry]) ? Math.max(length, entry.length) : length, 0);
    const allowed = specificity(normalized[enabledKey]);
    const blocked = specificity(normalized[disabledKey]);
    return allowed || blocked ? allowed > blocked : normalized.defaultEnabled;
  }

  function hostPolicyForHost(host, settings, feature = "theme") {
    const normalizedHost = normalizeHost(host);
    const normalized = normalizeSettings(settings);
    const [enabledKey, disabledKey] = hostPolicyKeys(feature);
    if (normalized[disabledKey].includes(normalizedHost)) return "off";
    if (normalized[enabledKey].includes(normalizedHost)) return "on";
    return "default";
  }

  function setHostPolicy(host, policy, settings, feature = "theme") {
    if (!["default", "on", "off"].includes(policy)) {
      throw new RangeError(`Unknown site policy: ${policy}`);
    }
    const normalizedHost = normalizeHost(host);
    const next = plainSettings(settings);
    const [enabledKey, disabledKey] = hostPolicyKeys(feature);
    if (!normalizedHost) return next;
    next[enabledKey] = next[enabledKey].filter((entry) => entry !== normalizedHost);
    next[disabledKey] = next[disabledKey].filter((entry) => entry !== normalizedHost);
    if (policy !== "default") {
      const hosts = policy === "on" ? next[enabledKey] : next[disabledKey];
      hosts.push(normalizedHost);
      hosts.sort();
    }
    return next;
  }

  function toggleHostEnabled(host, settings) {
    // Site toggles only change theme policy; font rules stay independent.
    return setHostPolicy(host, isHostEnabled(host, settings) ? "off" : "on", settings);
  }

  function normalizeFontName(value) {
    return typeof value === "string" ? value.replace(/[\x00-\x1f\x7f]/g, "").trim().slice(0, 100) : "";
  }

  function fontDefinitions(settings) {
    if (!settings.customFontsEnabled) return [];
    return [
      ["RosewashEnglish", settings.fontEnglish, "U+0000-024F,U+1E00-1EFF,U+2000-206F"],
      ["RosewashChinese", settings.fontChinese, "U+2E80-2FFF,U+3000-303F,U+3100-312F,U+31A0-31BF,U+3400-4DBF,U+4E00-9FFF,U+F900-FAFF,U+FE10-FE1F,U+FE30-FE4F,U+FF00-FFEF,U+20000-323AF"],
      ["RosewashMath", settings.fontMath, "U+0000-10FFFF"],
      ["RosewashMonospace", settings.fontMonospace, "U+0000-10FFFF"]
    ].filter(([, name]) => name);
  }

  const FONT_FACE_STYLES = Object.freeze([
    { weight: "400", style: "normal", label: "Regular" },
    { weight: "700", style: "normal", label: "Bold" },
    { weight: "400", style: "italic", label: "Italic" },
    { weight: "700", style: "italic", label: "Bold Italic" }
  ]);

  function cssFontSource(name, variant) {
    // fontSettings lists families; local() requires a full face or PostScript name.
    const base = name.replace(/(?:\s|-)Regular$/i, "");
    const names = variant.label === "Regular"
      ? [name, `${name} Regular`, `${name.replace(/\s/g, "")}-Regular`]
      : [`${base} ${variant.label}`, `${base.replace(/\s/g, "")}-${variant.label.replace(/\s/g, "")}`,
        `${base.replace(/\s/g, "")}${variant.label.replace(/\s/g, "")}`];
    return Array.from(new Set(names)).map((value) =>
      'local("' + value.replace(/["\\]/g, (character) => "\\" + character) + '")'
    ).join(", ");
  }

  function fontFacesForDefinitions(definitions, window) {
    return definitions.flatMap(([family, name, unicodeRange]) => {
      // Explicitly named Variable families expose weights through one file per
      // style, rather than separate Bold and Bold Italic local faces.
      const variants = /\bVariable$/i.test(name)
        ? FONT_FACE_STYLES.filter((variant) => variant.weight === "400")
          .map((variant) => ({ ...variant, weight: "1 1000" }))
        : FONT_FACE_STYLES;
      return variants.map((variant) => new window.FontFace(family, cssFontSource(name, variant), {
        unicodeRange, weight: variant.weight, style: variant.style
      }));
    });
  }

  function createFontFaces(settings, window) {
    return fontFacesForDefinitions(fontDefinitions(normalizeSettings(settings)), window);
  }

  function registerFontFaces(faces, document) {
    for (const face of faces) {
      document.fonts.add(face);
      // A failed local face would send that style to the page's fallback font.
      // Removing it lets the browser match the family's available faces normally.
      face.load().catch(() => document.fonts.delete(face));
    }
  }

  function normalizeCustomPalettes(source) {
    const entries = new Map(isPlainObject(source.customPalettes) ? Object.entries(source.customPalettes) : []);
    for (const [key, value] of Object.entries(source)) {
      if (key.startsWith(PALETTE_KEY_PREFIX)) entries.set(key.slice(PALETTE_KEY_PREFIX.length), value);
    }
    const result = {};
    const hex = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
    for (const [id, entry] of entries) {
      // Synced values also come from other installations. Discard an invalid
      // palette as a unit so the renderer never receives a partial color model.
      if (!CUSTOM_PALETTE_ID.test(id) || !isPlainObject(entry)
        || !["light", "dark"].includes(entry.variant) || typeof entry.label !== "string"
        || !entry.label.trim() || !PALETTE_TOKENS.every((key) => hex(entry.colors?.[key]))
        || !Array.isArray(entry.accents) || entry.accents.length !== 8 || !Array.from(entry.accents).every(hex)) continue;
      const colors = Object.fromEntries(PALETTE_TOKENS.map((key) => [key, entry.colors[key].toLowerCase()]));
      const accents = entry.accents.map((color) => color.toLowerCase());
      accents[5] = colors.link;
      result[id] = { label: entry.label.trim().slice(0, 80), variant: entry.variant, colors, accents };
    }
    return result;
  }

  function normalizeSettings(settings) {
    const source = settings && typeof settings === "object" ? settings : {};
    const disabledHosts = Array.isArray(source.disabledHosts)
      ? source.disabledHosts.map(normalizeHost).filter(Boolean)
      : [];
    const enabledHosts = Array.isArray(source.enabledHosts)
      ? source.enabledHosts.map(normalizeHost).filter(Boolean)
      : [];

    let appearance = DEFAULT_SETTINGS.appearance;
    if (VALID_APPEARANCES.has(source.appearance)) {
      appearance = source.appearance;
    } else if (LEGACY_MODE_TO_APPEARANCE[source.mode]) {
      // Migrate pre-preset `mode: auto|dawn|moon` storage blobs.
      appearance = LEGACY_MODE_TO_APPEARANCE[source.mode];
    }

    const customPalettes = normalizeCustomPalettes(source);
    return {
      enabled: source.enabled !== false,
      defaultEnabled: source.defaultEnabled !== false,
      colorOverridesEnabled: source.colorOverridesEnabled !== false,
      customFontsEnabled: source.customFontsEnabled === true,
      fontEnglish: normalizeFontName(source.fontEnglish),
      fontChinese: normalizeFontName(source.fontChinese),
      fontMath: normalizeFontName(source.fontMath),
      fontMonospace: normalizeFontName(source.fontMonospace),
      presetLight: presetIdForVariant(source.presetLight, source.preset, "light", customPalettes),
      presetDark: presetIdForVariant(source.presetDark, source.preset, "dark", customPalettes),
      customPalettes,
      appearance,
      xCompactLayout: source.xCompactLayout === true,
      xAutoExpandReplies: source.xAutoExpandReplies === true,
      xHideAds: source.xHideAds === true,
      hideTopBanners: source.hideTopBanners === true,
      xSingleColumnWidth: X_SINGLE_COLUMN_WIDTHS.includes(source.xSingleColumnWidth)
        ? source.xSingleColumnWidth
        : DEFAULT_SETTINGS.xSingleColumnWidth,
      zhihuArticleLayout: source.zhihuArticleLayout === true,
      zhihuAutoRead: source.zhihuAutoRead === true,
      zhihuArticleWidth: ZHIHU_ARTICLE_WIDTHS.includes(source.zhihuArticleWidth)
        ? source.zhihuArticleWidth
        : DEFAULT_SETTINGS.zhihuArticleWidth,
      bilibiliLayout: source.bilibiliLayout === true,
      bilibiliAutoExpandDesc: source.bilibiliAutoExpandDesc === true,
      bilibiliColumnWidth: BILIBILI_COLUMN_WIDTHS.includes(source.bilibiliColumnWidth)
        ? source.bilibiliColumnWidth
        : DEFAULT_SETTINGS.bilibiliColumnWidth,
      youtubeLayout: source.youtubeLayout === true,
      arxivLayout: source.arxivLayout === true,
      arxivColumnWidth: ARXIV_COLUMN_WIDTHS.includes(source.arxivColumnWidth)
        ? source.arxivColumnWidth
        : DEFAULT_SETTINGS.arxivColumnWidth,
      dimImages: source.dimImages === true,
      imageBrightness: IMAGE_BRIGHTNESS_LEVELS.includes(source.imageBrightness)
        ? source.imageBrightness
        : DEFAULT_SETTINGS.imageBrightness,
      disabledHosts: Array.from(new Set(disabledHosts)).sort(),
      enabledHosts: Array.from(new Set(enabledHosts)).sort(),
      // Existing installs used one policy for both features; preserve those choices.
      fontDisabledHosts: Array.from(new Set((Array.isArray(source.fontDisabledHosts)
        ? source.fontDisabledHosts : disabledHosts).map(normalizeHost).filter(Boolean))).sort(),
      fontEnabledHosts: Array.from(new Set((Array.isArray(source.fontEnabledHosts)
        ? source.fontEnabledHosts : enabledHosts).map(normalizeHost).filter(Boolean))).sort(),
      ignoredElements: normalizeIgnoredEntries(storedIgnoredEntries(source))
    };
  }

  function isSettingsStorageKey(key) {
    return Object.hasOwn(DEFAULT_SETTINGS, key) || LEGACY_STORAGE_KEYS.includes(key)
      || key.startsWith(IGNORED_KEY_PREFIX) || key.startsWith(PALETTE_KEY_PREFIX);
  }

  // Writes only changed items, so no-op saves cost no sync write quota. Each
  // site's picker rules and each custom palette get their own sync item.
  function storageChanges(raw, settings) {
    const { ignoredElements, customPalettes, ...items } = plainSettings(settings);
    for (const [host, selectors] of Object.entries(ignoredElements)) items[IGNORED_KEY_PREFIX + host] = selectors;
    for (const [id, palette] of Object.entries(customPalettes)) items[PALETTE_KEY_PREFIX + id] = palette;
    return {
      set: Object.fromEntries(Object.entries(items)
        .filter(([key, value]) => JSON.stringify(raw[key]) !== JSON.stringify(value))),
      remove: Object.keys(raw).filter((key) => !Object.hasOwn(items, key)
        && isSettingsStorageKey(key))
    };
  }

  function normalizeSelector(value) {
    const selector = typeof value === "string" ? value.trim() : "";
    return selector.length <= MAX_IGNORED_SELECTOR_LENGTH ? selector : "";
  }

  function validatePickerRule(rule) {
    if (typeof rule !== "string" || !rule.trim()) throw new TypeError("Choose an element first");
    if (!normalizeSelector(rule)) throw new RangeError(`Selection exceeds ${MAX_IGNORED_SELECTOR_LENGTH} characters. Choose a parent element.`);
    return rule.trim();
  }

  function isPlainObject(value) {
    return Boolean(value) && typeof value === "object" && !Array.isArray(value);
  }

  // { host: [selector] } with sorted hosts and selectors; empty hosts dropped.
  function normalizeIgnoredElements(value) {
    return normalizeIgnoredEntries(isPlainObject(value) ? Object.entries(value) : []);
  }

  // Storage keeps one `ignored:<host>` item per site; older blobs used one `ignoredElements` item.
  function storedIgnoredEntries(source) {
    const entries = isPlainObject(source.ignoredElements) ? Object.entries(source.ignoredElements) : [];
    for (const [key, selectors] of Object.entries(source)) {
      if (key.startsWith(IGNORED_KEY_PREFIX)) entries.push([key.slice(IGNORED_KEY_PREFIX.length), selectors]);
    }
    return entries;
  }

  function normalizeIgnoredEntries(entries) {
    // Single-label hosts can have names like "constructor" or "__proto__".
    const result = Object.create(null);
    entries.sort(([a], [b]) => normalizeHost(a).localeCompare(normalizeHost(b)));
    for (const [rawHost, selectors] of entries) {
      const host = normalizeHost(rawHost);
      if (!host || !Array.isArray(selectors)) continue;
      const list = selectors.map(normalizeSelector).filter(Boolean);
      result[host] = Array.from(new Set([...(result[host] || []), ...list])).sort();
      if (!result[host].length) delete result[host];
    }
    return result;
  }

  function ignoredSelectorsForHost(host, settings) {
    return normalizeSettings(settings).ignoredElements[normalizeHost(host)] || [];
  }

  function addIgnoredSelector(host, selector, settings) {
    const next = plainSettings(settings);
    const key = normalizeHost(host);
    next.ignoredElements[key] = [...(next.ignoredElements[key] || []), validatePickerRule(selector)];
    return plainSettings(next);
  }

  function clearIgnoredSelectors(host, settings) {
    const next = plainSettings(settings);
    delete next.ignoredElements[normalizeHost(host)];
    return next;
  }

  function isZhihuHost(host) {
    const normalizedHost = normalizeHost(host);
    return normalizedHost === "zhihu.com"
      || normalizedHost === "www.zhihu.com"
      || normalizedHost === "zhuanlan.zhihu.com";
  }

  function isZhihuArticlePath(pathname) {
    return /^\/p\/\d+/.test(String(pathname || ""));
  }

  function isBilibiliHost(host) {
    const normalizedHost = normalizeHost(host);
    return normalizedHost === "bilibili.com"
      || normalizedHost.endsWith(".bilibili.com");
  }

  function isArxivHost(host) {
    return ["arxiv.org", "www.arxiv.org"].includes(normalizeHost(host));
  }

  function isYouTubeHost(host) {
    return ["youtube.com", "www.youtube.com"].includes(normalizeHost(host));
  }

  function presetIdForVariant(value, legacyPreset, variant, customPalettes) {
    if (PRESETS[value]?.[variant] || customPalettes[value]?.variant === variant) {
      return value;
    }
    if (PRESETS[legacyPreset] && PRESETS[legacyPreset][variant]) {
      return legacyPreset;
    }
    return variant === "dark" ? DEFAULT_SETTINGS.presetDark : DEFAULT_SETTINGS.presetLight;
  }

  function resolveAppearance(appearance, prefersDark) {
    if (appearance === "light" || appearance === "dark") {
      return appearance;
    }
    return prefersDark ? "dark" : "light";
  }

  function resolveThemeKey(preset, appearance, prefersDark) {
    const presetId = PRESETS[preset] ? preset : DEFAULT_SETTINGS.presetLight;
    const desired = resolveAppearance(appearance, prefersDark);
    const entry = PRESETS[presetId];
    if (entry[desired]) {
      return `${presetId}-${desired}`;
    }
    if (entry.dark) {
      return `${presetId}-dark`;
    }
    return `${presetId}-light`;
  }

  function themeKeyForSettings(settings, prefersDark, tintAllowed = settings.colorOverridesEnabled) {
    const desired = resolveAppearance(settings.appearance, prefersDark);
    // The popup previews neutral colors while its independent theme switch is off.
    if (!tintAllowed) return desired === "dark" ? "dark-dark" : "light-light";
    const presetId = desired === "dark" ? settings.presetDark : settings.presetLight;
    return `${presetId}-${desired}`;
  }

  function resolveSettingsThemeKey(settings, prefersDark) {
    return themeKeyForSettings(normalizeSettings(settings), prefersDark);
  }

  function applyThemeTokens(root, theme, palette = PALETTES[theme]) {
    if (!root || !palette) {
      return null;
    }
    if (root.getAttribute(THEME_ATTRIBUTE) !== theme) root.setAttribute(THEME_ATTRIBUTE, theme);
    // !important so stylesheet fallbacks in theme.css cannot keep Rose Pine.
    for (const token of PALETTE_TOKENS) {
      const name = `--rosewash-${token}`;
      if (root.style.getPropertyValue(name) !== palette[token]
        || root.style.getPropertyPriority(name) !== "important") {
        root.style.setProperty(name, palette[token], "important");
      }
    }
    return palette;
  }

  function clearThemeTokens(root) {
    if (!root) {
      return;
    }
    root.removeAttribute(THEME_ATTRIBUTE);
    root.style.removeProperty("--rosewash-base");
    root.style.removeProperty("--rosewash-surface");
    root.style.removeProperty("--rosewash-overlay");
    root.style.removeProperty("--rosewash-muted");
    root.style.removeProperty("--rosewash-text");
    root.style.removeProperty("--rosewash-link");
  }

  function plainSettings(settings) {
    const normalized = normalizeSettings(settings);
    return {
      enabled: normalized.enabled,
      defaultEnabled: normalized.defaultEnabled,
      colorOverridesEnabled: normalized.colorOverridesEnabled,
      customFontsEnabled: normalized.customFontsEnabled,
      fontEnglish: normalized.fontEnglish,
      fontChinese: normalized.fontChinese,
      fontMath: normalized.fontMath,
      fontMonospace: normalized.fontMonospace,
      presetLight: normalized.presetLight,
      presetDark: normalized.presetDark,
      customPalettes: normalized.customPalettes,
      appearance: normalized.appearance,
      xCompactLayout: normalized.xCompactLayout,
      xAutoExpandReplies: normalized.xAutoExpandReplies,
      xHideAds: normalized.xHideAds,
      hideTopBanners: normalized.hideTopBanners,
      xSingleColumnWidth: normalized.xSingleColumnWidth,
      zhihuArticleLayout: normalized.zhihuArticleLayout,
      zhihuAutoRead: normalized.zhihuAutoRead,
      zhihuArticleWidth: normalized.zhihuArticleWidth,
      bilibiliLayout: normalized.bilibiliLayout,
      bilibiliAutoExpandDesc: normalized.bilibiliAutoExpandDesc,
      bilibiliColumnWidth: normalized.bilibiliColumnWidth,
      youtubeLayout: normalized.youtubeLayout,
      arxivLayout: normalized.arxivLayout,
      arxivColumnWidth: normalized.arxivColumnWidth,
      dimImages: normalized.dimImages,
      imageBrightness: normalized.imageBrightness,
      disabledHosts: normalized.disabledHosts.slice(),
      enabledHosts: normalized.enabledHosts.slice(),
      fontDisabledHosts: normalized.fontDisabledHosts.slice(),
      fontEnabledHosts: normalized.fontEnabledHosts.slice(),
      ignoredElements: normalized.ignoredElements
    };
  }

  function mergeSettingsEdits(latest, baseline, edited) {
    const result = plainSettings(latest);
    const before = plainSettings(baseline);
    const next = plainSettings(edited);
    const addedHosts = new Map();
    for (const id of new Set([...Object.keys(before.customPalettes), ...Object.keys(next.customPalettes)])) {
      const original = JSON.stringify(before.customPalettes[id]);
      const change = JSON.stringify(next.customPalettes[id]);
      const current = JSON.stringify(result.customPalettes[id]);
      if (change === original || change === current) continue;
      if (current !== original) {
        throw new Error("This palette changed in another window. Reopen the editor and try again.");
      }
      if (next.customPalettes[id]) result.customPalettes[id] = next.customPalettes[id];
      else delete result.customPalettes[id];
    }
    for (const [key, value] of Object.entries(next)) {
      if (key === "customPalettes" || JSON.stringify(value) === JSON.stringify(before[key])) continue;
      if (key === "presetLight" || key === "presetDark") {
        // Deleting the selected palette releases its slot. Another window may
        // already have chosen a replacement, which must retain precedence.
        if (before.customPalettes[before[key]] && !next.customPalettes[before[key]]
          && value === DEFAULT_SETTINGS[key] && result[key] !== before[key]) continue;
        if (next.customPalettes[value] && !result.customPalettes[value]) {
          throw new Error("This palette was deleted in another window. Choose another palette.");
        }
      }
      if (["enabledHosts", "disabledHosts", "fontEnabledHosts", "fontDisabledHosts"].includes(key)) {
        const added = value.filter((host) => !before[key].includes(host));
        addedHosts.set(key, added);
        result[key] = mergeListEdit(result[key], before[key], value);
      } else if (key === "ignoredElements") {
        // Merge per site so a picker save elsewhere survives this edit.
        for (const host of new Set([...Object.keys(before[key]), ...Object.keys(value)])) {
          const merged = mergeListEdit(result[key][host] || [], before[key][host] || [], value[host] || []);
          if (merged.length) result[key][host] = merged;
          else delete result[key][host];
        }
        result[key] = normalizeIgnoredElements(result[key]);
      } else {
        result[key] = value;
      }
    }
    for (const feature of ["theme", "fonts"]) {
      const [enabledKey, disabledKey] = hostPolicyKeys(feature);
      for (const host of [...(addedHosts.get(enabledKey) || []), ...(addedHosts.get(disabledKey) || [])]) {
        // Resolve conflicts within each feature; a font edit never changes the theme.
        const opposite = next[disabledKey].includes(host) ? enabledKey : disabledKey;
        result[opposite] = result[opposite].filter((rule) => rule !== host);
      }
    }
    return plainSettings(result);
  }

  function mergeListEdit(latest, before, edited) {
    const removed = new Set(before.filter((item) => !edited.includes(item)));
    const added = edited.filter((item) => !before.includes(item));
    return Array.from(new Set([...latest.filter((item) => !removed.has(item)), ...added])).sort();
  }

  const PAGE_CHROME_CLASSES = new Set([
    "AppHeader",
    "LeanAppHeaderBar",
    "MobileAppHeader",
    "bili-header__bar",
    "bili-header__channel",
    "mini-header"
  ]);

  function hasPageChromeClass(className) {
    return String(className || "")
      .split(/\s+/)
      .some((token) => PAGE_CHROME_CLASSES.has(token));
  }

  function isPageChromeCandidate({ tagName, role, className, insideContent, insideChrome }) {
    if (insideContent) return false;
    const kind = pageChromeKind(tagName, role, hasPageChromeClass(className));
    return kind === "header" || (kind === "nav" && !insideChrome);
  }

  function pageChromeKind(tagName, role, knownClass) {
    const normalizedTag = String(tagName || "").toLowerCase();
    const normalizedRole = String(role || "").toLowerCase();
    if (knownClass || normalizedTag === "header" || normalizedRole === "banner") return "header";
    return normalizedTag === "nav" ? "nav" : null;
  }

  function isGeneratedBackgroundImage(value) {
    return typeof value === "string"
      && !/\burl\(/i.test(value)
      && /\b(?:linear|radial|conic|repeating-linear|repeating-radial|repeating-conic)-gradient\(/.test(value);
  }

  function isSingleImageUrl(value) {
    return /^url\("(?:[^"\\]|\\.)*"\)$/.test(value);
  }

  function isTiledPageBackground(style, image) {
    // An explicitly sized tile repeated across the document acts as paper.
    // Default-sized images and layers mixed with gradients may be artwork.
    if (!isSingleImageUrl(image)
      || !/^repeat(?: repeat)?$/.test(style.backgroundRepeat)) return false;
    const dimensions = style.backgroundSize.split(" ");
    return dimensions.some((value) => value.endsWith("px"))
      && dimensions.every((value) => value === "auto" || value.endsWith("px"));
  }

  function isSectionPaperTile(style, image) {
    if (!isSingleImageUrl(image)) return false;
    const repeat = style.backgroundRepeat;
    // Landscape strips draw section fades, while vertical strips often draw
    // the main and sidebar papers of a legacy fixed-width layout.
    return (/^(?:repeat-x|repeat no-repeat)$/.test(repeat) && /^(?:0%|0px)$/.test(style.backgroundPositionY))
      || (/^(?:repeat-y|no-repeat repeat)$/.test(repeat) && /^(?:0px|0%|50%|100%)$/.test(style.backgroundPositionX));
  }

  function classifyBackgroundSample(pixels) {
    let visible = 0;
    let paper = 0;
    let opaque = 0;
    let low = 255;
    let high = 0;
    for (let index = 0; index < pixels.length; index += 4) {
      const [red, green, blue, alpha] = pixels.subarray(index, index + 4);
      if (alpha < 32) continue;
      visible += 1;
      if (Math.max(red, green, blue) - Math.min(red, green, blue) > 18) continue;
      if (alpha >= 230) opaque += 1;
      const lightness = luminance({ red, green, blue });
      low = Math.min(low, lightness);
      high = Math.max(high, lightness);
      paper += 1;
    }
    const area = pixels.length / 4;
    if (visible <= area * 0.2) return "decoration";
    // Interpolation along a sprite's edges can lower the outer pixels' alpha.
    if (paper >= area * 0.94 && opaque >= area * 0.8 && high - low <= 36 && (low >= 200 || high <= 55)) return "paper";
    return "media";
  }

  const INTERACTIVE_SELECTOR = "a, button, label, [role='button'], [role='tab'], [role='slider'], [role='progressbar']";

  function isIconSized(style, maxWidth = 40) {
    const width = parseFloat(style.width);
    const height = parseFloat(style.height);
    return width >= 8 && width <= maxWidth && height >= 8 && height <= 40;
  }

  function isSpriteBackground(style) {
    // Sprite frames are clipped to an icon-sized box, often with negative
    // offsets or density variants. Leave ordinary background artwork alone.
    const offset = style.backgroundPositionX?.startsWith("-") || style.backgroundPositionY?.startsWith("-");
    return /^(?:-webkit-)?image-set\(/.test(style.backgroundImage)
      || (offset && isSingleImageUrl(style.backgroundImage));
  }

  function spriteControlFor(element, style, window) {
    if (!isIconSized(style, 80) || !isSpriteBackground(style)) return null;
    const control = element.closest(INTERACTIVE_SELECTOR);
    if (element === control) return control;
    if (parseFloat(style.width) > 40) return null;
    if (element.querySelector?.(":scope > input[type='checkbox'], :scope > input[type='radio']")) return element;
    if (element.firstChild) return null;
    if (control) return control;
    const parent = element.parentElement;
    // A custom slider's thumb can be drawn inside a thin track with no role.
    if (parent && style.position === "absolute") {
      const trackHeight = parseFloat(window.getComputedStyle(parent).height);
      if (trackHeight >= 1 && trackHeight <= 4) return parent;
    }
    return null;
  }

  function isTranslucentControlPaint(element, style, color) {
    if (!color || color.alpha < 0.06 || color.alpha >= 0.95) return false;
    const width = parseFloat(style.width);
    const height = parseFloat(style.height);
    // A thin track can contain a thumb or a second track. Round indicators
    // inside controls can use the same translucent ink for each state.
    if (height >= 1 && height <= 4 && !element.textContent?.trim()) return true;
    return width >= 4 && width <= 16 && width === height && parseFloat(style.borderRadius) >= width / 2
      && !element.firstChild && Boolean(element.closest(INTERACTIVE_SELECTOR));
  }

  // Design-system tokens often paint ::before/::after. Inline element styles
  // cannot reach pseudo-elements, so root custom properties must move too.
  // Exclude utility-contrast (on-accent labels), not Substack background_contrast_*.
  const SURFACE_VAR_EXCLUDE = /foreground|text|icon|label|inverted|border|outline|ring|divider|btn-text|msg-text|on-primary|utility-contrast|shadow-color|submit-btn-text|ink|print_on/;
  const SURFACE_VAR_INCLUDE = /main-surface|composer-surface|sidebar-surface|component-sidebar-bg|bg-primary|bg-secondary|bg-elevated|bg-secondary-surface|surface-primary|surface-secondary|surface-tertiary|page-bg|^--paper$|canvas|background-primary|background-secondary|background_contrast|cover_bg|fp-recirc-block-bg|ground|web_bg|theme_bg|color_theme_bg|color-bg|^--bg[123]?(?:_float)?$|^--graph_bg_(?:thin|regular|thick)$|^--background$|^--background-color$/;
  const TEXT_VAR_EXCLUDE = /inverted|on-primary|btn|button|link|brand|accent|success|warning|error|danger|shadow|utility-contrast/;
  // Foreground tokens can also color placeholders on native input fills.
  // Keep those pairs intact. Suffixed ink tokens can supply graphics colors.
  const TEXT_VAR_INCLUDE = /^--(?:ink|title-ink)$|(?:^|-)(?:text-primary|text-secondary|text-color|text[1-4]|body-color|color-text|print_on_web|fg-primary|fg-secondary|cover_print_primary)(?:-|$)/;

  // Always force these when present or when any surface token is active.
  // ChatGPT dark may expose unparseable values (display-p3) or re-declare
  // tokens only under .dark — name-based force still paints the footer.
  const FORCED_SURFACE_VARS = Object.freeze([
    ["--main-surface-primary", "base"],
    ["--main-surface-secondary", "surface"],
    ["--main-surface-background", "base"],
    ["--main-surface-tertiary", "overlay"],
    ["--composer-surface-primary", "surface"],
    ["--bg-primary", "base"],
    ["--bg-secondary", "overlay"],
    ["--bg-secondary-surface", "surface"],
    ["--bg-elevated-primary", "surface"],
    ["--sidebar-surface-primary", "base"],
    ["--sidebar-surface-secondary", "surface"],
    ["--sidebar-surface-tertiary", "overlay"],
    ["--component-sidebar-bg", "base"],
    // Substack publication shells (light pubs keep pure white without these).
    ["--color-bg-primary", "base"],
    ["--color-bg-secondary", "surface"],
    ["--color-bg-elevated-primary", "surface"],
    ["--color-bg-elevated-secondary", "overlay"],
    ["--web_bg_color", "base"],
    ["--color_theme_bg_web", "base"],
    ["--background_contrast_1", "surface"],
    ["--background_contrast_2", "overlay"],
    ["--cover_bg_color", "base"],
    ["--cover_bg_color_secondary", "surface"]
  ]);
  const FORCED_SURFACE_ROLES = new Map(FORCED_SURFACE_VARS);

  function paletteColorForSurfaceRole(palette, role) {
    if (role === "surface") {
      return palette.surface;
    }
    if (role === "overlay") {
      return palette.overlay;
    }
    return palette.base;
  }

  function classifySurfaceCssVar(name, color) {
    return isOpaqueColor(color) && color.alpha >= 0.9 ? surfaceCssVarRole(name) : null;
  }

  function surfaceCssVarRole(name) {
    if (!name || !name.startsWith("--")) {
      return null;
    }

    const normalized = name.toLowerCase();
    if (SURFACE_VAR_EXCLUDE.test(normalized)) {
      return null;
    }
    if (!SURFACE_VAR_INCLUDE.test(normalized)) {
      return null;
    }

    if (/^--(?:bg3|graph_bg_(?:regular|thick))$/.test(normalized)) {
      return "overlay";
    }
    if (/(secondary|elevated|composer|tertiary|overlay|contrast|recirc|^--bg1_float$|^--bg2$|^--graph_bg_thin$)/.test(normalized)) {
      return "surface";
    }
    return "base";
  }

  function classifyTextCssVar(name, color) {
    return isOpaqueColor(color) && color.alpha >= 0.5 && isTextCssVar(name) ? "text" : null;
  }

  function isTextCssVar(name) {
    if (!name || !name.startsWith("--")) return false;
    const normalized = name.toLowerCase();
    return !TEXT_VAR_EXCLUDE.test(normalized) && TEXT_VAR_INCLUDE.test(normalized);
  }

  function listRootCssCustomProperties(window, document, include) {
    const root = document.documentElement;
    if (!root || !window.getComputedStyle) {
      return [];
    }

    return listCssCustomProperties(window.getComputedStyle(root), include);
  }

  function listCssCustomProperties(styles, include) {
    const entries = [];
    for (let index = 0, length = styles.length; index < length; index += 1) {
      const name = styles[index];
      if (!name || !name.startsWith("--") || (include && !include(name))) {
        continue;
      }
      const value = String(styles.getPropertyValue(name) || "").trim();
      if (value) {
        entries.push([name, value]);
      }
    }
    return entries;
  }

  function resolveSurfaceCssVarOverrides(entries, palette) {
    const overrides = new Map();
    let sawSurfaceToken = false;

    for (const [name, value] of entries) {
      const color = parseColor(value);
      const surfaceRole = classifySurfaceCssVar(name, color);
      if (surfaceRole) {
        sawSurfaceToken = true;
        overrides.set(name, paletteColorForSurfaceRole(palette, surfaceRole));
        continue;
      }
      if (classifyTextCssVar(name, color)) {
        overrides.set(name, palette.text);
        continue;
      }
      // Unparseable but known surface name (e.g. color(display-p3 …)).
      const forcedRole = FORCED_SURFACE_ROLES.get(name);
      if (forcedRole) {
        sawSurfaceToken = true;
        overrides.set(name, paletteColorForSurfaceRole(palette, forcedRole));
      }
    }

    // When any ChatGPT-style surface token is on the page, force the full
    // known set so dark .dark re-declarations cannot leave a native strip.
    if (sawSurfaceToken) {
      for (const [name, role] of FORCED_SURFACE_VARS) {
        if (!overrides.has(name)) {
          overrides.set(name, paletteColorForSurfaceRole(palette, role));
        }
      }
    }

    return Array.from(overrides.entries());
  }

  function isElementNode(node) {
    return node && node.nodeType === 1;
  }

  function isPageElement(element, document) {
    return element === document.documentElement || element === document.body;
  }

  function shouldSkipElement(element) {
    if (!isElementNode(element)) {
      return true;
    }

    return Boolean(element.closest(SKIP_SELECTOR));
  }

  const SELECTOR_TOKEN = /^[A-Za-z][\w-]*$/;
  // Hashed build classes (css-1jxf684, r-bcqeeo) and state classes change
  // between visits, so they never anchor a saved selector.
  const UNSTABLE_CLASS = /\d{3,}|^[a-z]{1,4}-[a-z0-9]{5,}$|^(?:is|has)-|^(?:active|open|hover|focus|selected|current)$/i;

  function stableClasses(element) {
    return String(element.getAttribute("class") || "").split(/\s+/)
      .filter((token) => SELECTOR_TOKEN.test(token) && !UNSTABLE_CLASS.test(token))
      .slice(0, 2);
  }

  // Shortest ancestor path that matches only this element in its tree.
  // countMatches(selector) reports matches in the element's document or shadow root.
  function selectorForElement(element, countMatches) {
    const parts = [];
    for (let current = element; current && current.tagName !== "HTML"; current = current.parentElement) {
      if (current.id && SELECTOR_TOKEN.test(current.id) && !/\d{3,}/.test(current.id)) {
        const byId = [`#${current.id}`, ...parts].join(" > ");
        if (countMatches(byId) === 1) return byId;
      }
      const name = current.localName || current.tagName.toLowerCase();
      const tag = SELECTOR_TOKEN.test(name) ? name : CSS.escape(name);
      let part = [tag, ...stableClasses(current).map((token) => `.${token}`)].join("");
      // The direct children of a shadow root are siblings too.
      const parent = current.parentElement || current.parentNode;
      const siblings = Array.from(parent?.children || []).filter((node) => node.tagName === current.tagName);
      if (siblings.length > 1) part += `:nth-of-type(${siblings.indexOf(current) + 1})`;
      parts.unshift(part);
      if (countMatches(parts.join(" > ")) === 1) return parts.join(" > ");
      if (current.parentNode?.host) {
        // A nested copy can share the path; only a shadow-root child lacks an element ancestor.
        parts[0] += ":not(* *)";
        if (countMatches(parts.join(" > ")) === 1) return parts.join(" > ");
      }
    }
    return "";
  }

  function pickerRuleForElement(element) {
    const path = [];
    let current = element;
    while (current) {
      const root = current.getRootNode();
      const inDocument = root === current.ownerDocument;
      if (!inDocument && (root.nodeType !== 11 || !root.host)) throw new Error("Element is no longer on the page");
      const part = selectorForElement(current, (selector) => {
        const matches = root.querySelectorAll(selector);
        return matches.length === 1 && matches[0] === current ? 1 : 0;
      });
      if (!part) throw new Error("Could not identify this element. Choose a parent element.");
      path.unshift(part);
      current = inDocument ? null : root.host;
    }
    return validatePickerRule(PICKER_PREFIX + path.join(SHADOW_BOUNDARY));
  }

  // Image dimming is available with the tinted dark palettes.
  function themeDimsImages(theme, palette) {
    return Boolean(palette) && palette.tint !== false && isDarkThemeKey(theme);
  }

  function imageDimmingActive(settings, prefersDark) {
    const normalized = normalizeSettings(settings);
    const theme = themeKeyForSettings(normalized, prefersDark);
    return normalized.dimImages && themeDimsImages(theme, paletteForTheme(theme, normalized));
  }

  function applyImageDimming(root, settings, theme, palette) {
    if (settings.dimImages && themeDimsImages(theme, palette)) {
      root.setAttribute(DIM_ATTRIBUTE, "");
      root.style.setProperty("--rosewash-image-brightness", String(settings.imageBrightness / 100));
    } else {
      clearImageDimming(root);
    }
  }

  function clearImageDimming(root) {
    root.removeAttribute(DIM_ATTRIBUTE);
    root.style.removeProperty("--rosewash-image-brightness");
  }

  function createEngine({ document, window }) {
    const originalStyles = new WeakMap();
    const dirtyElements = new Set();
    let activeFonts = [];
    let fontKey = "[]";
    let textRecords = new WeakMap();
    const parsedColors = new Map();
    const textColorCache = new Map();
    // Original and applied declarations, with the same ownership rules as tints.
    let cssVarOverrides = new Map();
    let observer = null;
    let pendingRoots = new Set();
    let pendingFrame = null;
    let pendingSheets = new Set();
    // Open shadow roots found while scanning; observed with the document.
    let shadowRoots = new Set();
    // Each job owns a live traversal cursor so discovery shares the frame budget.
    let scanQueue = [];
    let scanIndex = 0;
    let initialized = false;
    // Site rules from the element picker: matched elements and their contents stay untouched.
    let ignoredRulesKey = "[]";
    let ignoredMatchers = [];
    let playerRoots = new Map();
    let playerLayoutTargets = new Set();
    let playerResizeObserver;
    let playerUpdatePending = false;
    let imageOverlayContainers = null;
    let activePresetLight = null;
    let activePresetDark = null;
    let activeAppearance = null;
    let activeTheme = null;
    let activePalette = null;
    // original color + assigned palette fill, so nested paper can follow a parent
    let surfaceRecords = new WeakMap();
    // Scratch 2D context for canvas backdrop sampling, created lazily.
    let backdropSampler = null;
    const vectorInks = new WeakMap();
    let spriteSampler = null;
    const spriteImages = new Map();
    let backdropTimer = 0;
    let backdropFrame = null;
    const blankBackdrops = new Set();
    let lastBackdropCheck = -Infinity;
    let backdropObserver;
    let sampledBackdrops = new WeakSet();

    function matchesOverride(element, property, item) {
      return element.style.getPropertyValue(property) === item.appliedValue
        && element.style.getPropertyPriority(property) === item.appliedPriority;
    }

    function readColor(value) {
      let color = parsedColors.get(value);
      if (color !== undefined) return color;
      color = parseColor(value);
      // Pages can generate unbounded CSS colors as they scroll or animate.
      if (parsedColors.size >= 2048) parsedColors.clear();
      parsedColors.set(value, color);
      return color;
    }

    function setStyle(element, property, value, priority = "") {
      // Full-cover uses !important so SPA/CSS-in-JS layers cannot flash
      // their original white between React commits.
      const nextPriority = priority || "important";
      const previousValue = element.style.getPropertyValue(property);
      const previousPriority = element.style.getPropertyPriority(property);
      if (
        previousValue === value && previousPriority === nextPriority
        && element.getAttribute(TINT_ATTRIBUTE) === activeTheme
      ) {
        return;
      }
      const styles = originalStyles.get(element) || {};
      // Record only properties we write. React can add media backgrounds or
      // update an existing declaration after the first tint.
      const existing = styles[property];
      if (!existing || previousValue !== existing.appliedValue || previousPriority !== existing.appliedPriority) {
        styles[property] = { value: previousValue, priority: previousPriority };
      }
      element.style.setProperty(property, value, nextPriority);
      styles[property].appliedValue = element.style.getPropertyValue(property);
      styles[property].appliedPriority = element.style.getPropertyPriority(property);
      originalStyles.set(element, styles);
      dirtyElements.add(element);
    }

    // Mirror each element's records once per pass instead of once per property.
    function flushStyleRecords() {
      for (const element of dirtyElements) {
        element.setAttribute(STYLE_OVERRIDES_ATTRIBUTE, JSON.stringify(originalStyles.get(element)));
        element.setAttribute(TINT_ATTRIBUTE, activeTheme);
      }
      dirtyElements.clear();
    }

    function connectedTintedElements() {
      const selector = `[${TINT_ATTRIBUTE}]`;
      const root = document.documentElement;
      const descendants = root ? [...document.querySelectorAll(selector)] : [];
      if (root?.hasAttribute(TINT_ATTRIBUTE) && !descendants.includes(root)) {
        descendants.unshift(root);
      }
      for (const shadow of connectedShadowRoots()) descendants.push(...shadow.querySelectorAll(selector));
      return descendants;
    }

    function connectedShadowRoots() {
      for (const shadow of shadowRoots) {
        if (shadow.host.isConnected === false) shadowRoots.delete(shadow);
      }
      return shadowRoots;
    }

    function rememberShadowRoot(shadow) {
      if (shadowRoots.has(shadow)) return;
      shadowRoots.add(shadow);
      if (observer) observeShadowRoot(shadow);
      if (shadow.querySelectorAll("video").length) requestPlayerUpdate();
    }

    // Find open shadow roots below a root, including nested ones.
    function discoverShadowRoots(root) {
      for (const element of root.querySelectorAll("*")) {
        if (!element.shadowRoot) continue;
        rememberShadowRoot(element.shadowRoot);
        discoverShadowRoots(element.shadowRoot);
      }
    }

    // Cross shadow boundaries so shadow content follows its host's paper.
    function composedParent(element) {
      return element.parentElement || element.parentNode?.host || null;
    }

    function restoreStyleOverride(element, property, item) {
      // A later page write owns the declaration now; leave it in place.
      if (!matchesOverride(element, property, item)) return;
      if (item.value) element.style.setProperty(property, item.value, item.priority);
      else element.style.removeProperty(property);
    }

    function restoreSavedOverrides(element, attribute) {
      let saved;
      try {
        saved = JSON.parse(element.getAttribute(attribute));
      } catch {
        // A page may edit or truncate the mirrored record. Its declarations
        // then have no verifiable original to restore.
        return;
      }
      if (!saved || typeof saved !== "object" || Array.isArray(saved)) return;
      for (const [property, record] of Object.entries(saved)) {
        if (record && ["value", "priority", "appliedValue", "appliedPriority"]
          .every((key) => typeof record[key] === "string")) {
          restoreStyleOverride(element, property, record);
        }
      }
    }

    function restoreElement(element) {
      const styles = originalStyles.get(element);
      if (styles) {
        for (const [property, item] of Object.entries(styles)) restoreStyleOverride(element, property, item);
      } else if (element.hasAttribute(STYLE_OVERRIDES_ATTRIBUTE)) {
        restoreSavedOverrides(element, STYLE_OVERRIDES_ATTRIBUTE);
      } else if (element.getAttribute(HAD_STYLE_ATTRIBUTE) === "true") {
        // Clean up snapshots left by versions that stored the whole style.
        element.setAttribute("style", element.getAttribute(ORIGINAL_STYLE_ATTRIBUTE) || "");
      } else if (element.getAttribute(HAD_STYLE_ATTRIBUTE) === "false") {
        element.removeAttribute("style");
      }
      originalStyles.delete(element);
      dirtyElements.delete(element);
      element.removeAttribute(TINT_ATTRIBUTE);
      element.removeAttribute(STYLE_OVERRIDES_ATTRIBUTE);
      element.removeAttribute(HAD_STYLE_ATTRIBUTE);
      element.removeAttribute(ORIGINAL_STYLE_ATTRIBUTE);
    }

    function restoreTintedElements() {
      for (const element of connectedTintedElements()) {
        restoreElement(element);
      }
      textRecords = new WeakMap();
    }

    function restoreStaleTintedElements() {
      const root = document.documentElement;
      if (root.hasAttribute(CSS_VAR_OVERRIDES_ATTRIBUTE)) {
        restoreSavedOverrides(root, CSS_VAR_OVERRIDES_ATTRIBUTE);
        root.removeAttribute(CSS_VAR_OVERRIDES_ATTRIBUTE);
      }
      discoverShadowRoots(document);
      restoreTintedElements();
    }

    function tintBorders(element, borders, palette, fill, surface) {
      const background = readColor(surface.fill);
      for (const [property, value, width, style] of borders) {
        const color = readColor(value);
        // A stroke that matches the fill was an invisible seam.
        if (isOpaqueColor(fill) && colorsSharePaper(color, fill)) {
          const ownSurface = surfaceRecords.get(element);
          if (ownSurface) setStyle(element, property, ownSurface.fill);
          continue;
        }
        // Wide, background-colored borders can supply layout spacing (the
        // Dot composer uses one). Preserve their paper instead of drawing a rule.
        if (!isOpaqueColor(fill) && style === "solid" && parseFloat(width) >= 8) {
          let paper = null;
          for (let parent = composedParent(element); parent; parent = composedParent(parent)) {
            const record = surfaceRecords.get(parent);
            if (!record) continue;
            if (colorsSharePaper(color, record.original) || colorsSharePaper(color, readColor(record.fill))) {
              paper = record.fill;
            }
            break; // A different nearer surface makes this a visible border.
          }
          if (paper) {
            setStyle(element, property, paper);
            continue;
          }
        }
        // A theme's own muted stroke keeps its token identity on rescan.
        const native = color?.alpha === 1 && hexColor(color) === palette.muted.toLowerCase();
        const accent = native ? null : chromaticTextFor(color, palette, background);
        if (accent || isCoverBorderColor(color)) {
          setStyle(element, property, accent || palette.muted);
        }
      }
    }

    function rememberSurface(element, original, fill, strong = false, ink = null) {
      surfaceRecords.set(element, { original, fill, strong, ink });
    }

    function matchingPaperFill(element, color) {
      if (!isOpaqueColor(color)) {
        return null;
      }
      for (let parent = composedParent(element); parent; parent = composedParent(parent)) {
        const record = surfaceRecords.get(parent);
        if (!record || !isOpaqueColor(record.original)) {
          continue;
        }
        if (colorsSharePaper(color, record.original)) {
          return record.fill;
        }
      }
      return null;
    }

    function resolveSurfaceFill(element, background, palette, options) {
      if (options.pageElement) {
        return palette.base;
      }
      if (isOpaqueColor(background) && paletteSurfaceTokenFor(background, palette)) {
        return surfaceColorFor(background, palette, options);
      }
      const shared = matchingPaperFill(element, background);
      if (shared) {
        return shared;
      }
      return surfaceColorFor(background, palette, options);
    }

    function textSurfaceFor(element, palette) {
      for (let current = element; current; current = composedParent(current)) {
        const record = surfaceRecords.get(current);
        if (record) return record;
      }
      return { fill: palette.base, strong: false };
    }

    function inheritedText(element, hex) {
      for (let parent = composedParent(element); parent; parent = composedParent(parent)) {
        const record = textRecords.get(parent);
        if (!record) continue;
        // A later batch sees the parent's replacement; an earlier batch saw
        // its original. Both must resolve to the same inherited text color.
        if (record.original === hex || record.input === hex || record.fill === hex) return record;
        break;
      }
    }

    function tintText(element, snapshot, palette, surface) {
      const explicitFill = snapshot.textFill && snapshot.textFill !== snapshot.color;
      const color = readColor(explicitFill ? snapshot.textFill : snapshot.color);
      if (!isOpaqueColor(color)) return;
      const paper = surface.textPaper || surface.fill;
      const background = readColor(paper);
      const hex = hexColor(color);
      const inherited = inheritedText(element, hex);
      const token = [palette.text, palette.link].find((value) => value.toLowerCase() === hex);
      const key = [hex, paper, surface.strong, element.tagName === "A", surface.ink && hexColor(surface.ink), inherited?.fill, activeTheme].join(":");
      // Keep the page's default ink on the primary role, but record its
      // authored color for descendants that paint their own artwork.
      let fill = element === document.body ? readableTextFor(readColor(palette.text), background) : textColorCache.get(key);
      if (!fill) {
        const original = readColor(inherited?.original || hex);
        const neutral = token === palette.text || accentRoleFor(oklchParts(original)) < 0;
        const target = surface.strong && paper === palette.link ? pairedTextFor(palette, background)
          : element.tagName === "A" ? palette.link
          : surface.ink && hexColor(original) === hexColor(surface.ink) ? palette.text
          : token === palette.link ? token
          : neutral ? neutralTextFor(original, palette, background, surface.strong)
          : inherited?.fill || chromaticTextFor(color, palette, background) || hex;
        fill = readableTextFor(readColor(target), background);
        // Bound cached color combinations on long-lived single-page apps.
        if (textColorCache.size >= 2048) textColorCache.clear();
        textColorCache.set(key, fill);
      }
      setStyle(element, "color", fill);
      if (explicitFill) setStyle(element, "-webkit-text-fill-color", fill);
      if (snapshot.textShadow && snapshot.textShadow !== "none") {
        // Computed shadows end in the blur radius. Keep sharp outlines and
        // synthetic bold strokes tied to the new ink when they used its color.
        const layers = snapshot.textShadow.split(/(?<=px),\s*/);
        const sharp = layers.filter((layer) => layer.endsWith(" 0px"));
        if (sharp.length !== layers.length) {
          const strokes = sharp.map((layer) => layer.startsWith(snapshot.color + " ")
            ? "currentColor" + layer.slice(snapshot.color.length) : layer);
          setStyle(element, "text-shadow", strokes.join(", ") || "none");
        }
      }
      textRecords.set(element, { original: inherited?.original || hex, input: hex, fill });
    }

    function elementClassName(element) {
      return typeof element.className === "string"
        ? element.className
        : element.getAttribute("class") || "";
    }

    function isPageChromeElement(element, knownClass) {
      // Dot's full-width composer fade sits inside main. It belongs to the
      // page canvas; flattening it to a card surface leaves a visible stripe.
      if (element.classList.contains("pointer-events-none")
        && element.classList.contains("from-surface")
        && element.closest(".conversation-footer")?.closest(".messaging-root")) {
        return true;
      }
      const kind = pageChromeKind(element.tagName, element.getAttribute("role"), knownClass);
      if (!kind || element.closest("main, article")) return false;
      return kind === "header" || !element.parentElement?.closest(
        "header, [role='banner'], .AppHeader, .LeanAppHeaderBar, .MobileAppHeader"
      );
    }

    function chromeBackdrops(element) {
      const layers = [];
      for (const pseudo of ["before", "after"]) {
        const layer = window.getComputedStyle(element, `::${pseudo}`);
        if (layer.content !== '""' || !(parseFloat(layer.width) >= element.clientWidth)) continue;
        if (element === document.body) {
          // Some pages put the fixed, fading header backing on the body.
          if (layer.position === "fixed" && layer.pointerEvents === "none" && layer.top === "0px"
            && parseFloat(layer.height) < window.innerHeight / 2
            && layer.backgroundImage === "none" && layer.maskImage.startsWith("linear-gradient(")) {
            const color = readColor(layer.backgroundColor);
            if (color?.alpha >= 0.5 && accentRoleFor(oklchParts(color)) < 0) layers.push([pseudo, color.alpha]);
          }
          continue;
        }
        if (layer.position !== "absolute"
          || (layer.pointerEvents !== "none" && !(Number(layer.zIndex) < 0))
          || !(parseFloat(layer.height) >= element.clientHeight)
          || layer.maskImage !== "none") continue;
        const color = readColor(layer.backgroundColor);
        if (!color || accentRoleFor(oklchParts(color)) >= 0) continue;
        if (color.alpha !== 1) {
          if (color.alpha >= 0.2 && layer.backgroundImage === "none" && layer.backdropFilter?.includes("blur(")) {
            layers.push([pseudo, color.alpha]);
          }
          continue;
        }
        // Fixed repeating textures can share the layer with a paper-colored fade.
        const image = layer.backgroundImage;
        if (image === "none" || isGeneratedBackgroundImage(image)
          || (layer.backgroundAttachment === "fixed" && layer.backgroundRepeat === "repeat"
            && image.includes("gradient("))) layers.push([pseudo, 1]);
      }
      return layers;
    }

    // A heading pulled up over an empty tiled strip reads against that
    // strip, even though the heading belongs to the following sibling.
    function isHeadingPaper(element, style, image) {
      if (style.position !== "static" || !/^repeat(?:-x)?$/.test(style.backgroundRepeat)
        || element.children.length || element.textContent.trim() || !isSingleImageUrl(image)) return false;
      const next = element.nextElementSibling;
      if (!next) return false;
      const selector = "h1, h2, h3, [role='heading']";
      const heading = next.matches(selector) ? next : next.querySelector(selector);
      if (!heading) return false;
      const strip = element.getBoundingClientRect();
      const title = heading.getBoundingClientRect();
      return title.width > 0 && title.height > 0 && title.left >= strip.left && title.right <= strip.right
        && title.top >= strip.top && title.bottom <= strip.bottom;
    }

    function readingSurfaceRole(element, tiled) {
      if (!["DIV", "SECTION", "ARTICLE", "MAIN", "ASIDE", "TD"].includes(element.tagName)
        || !element.children.length || !element.getBoundingClientRect) return null;
      const rect = element.getBoundingClientRect();
      if (rect.height < window.innerHeight * 0.3 || !rect.width
        || element.closest("button, a, figure, [role='button'], [role='img'], [role='dialog']")) return null;
      // Fixed-width reading columns still use paper tiles on wide viewports.
      const minimumWidth = tiled ? Math.min(window.innerWidth * 0.65, 800) : window.innerWidth * 0.65;
      if (rect.width >= minimumWidth && !["ASIDE", "TD"].includes(element.tagName)
        && element.querySelector("h1, h2, h3, p, [role='heading']")) return "base";

      // Require a side-by-side layout so stacked link cards keep their color.
      const minOverlap = window.innerHeight * 0.5;
      if (rect.height < minOverlap || rect.width > window.innerWidth * 0.4
        || element.tagName === "ARTICLE" || element.tagName === "MAIN"
        || !element.querySelector("a[href]")) return null;
      for (const sibling of [element.previousElementSibling, element.nextElementSibling]) {
        if (!sibling) continue;
        const other = sibling.getBoundingClientRect();
        if (other.width > rect.width && (other.left >= rect.right || other.right <= rect.left)
          && Math.min(rect.bottom, other.bottom) - Math.max(rect.top, other.top) >= minOverlap
          && sibling.querySelector("h1, h2, h3, p, [role='heading']")) return "overlay";
      }
      return null;
    }

    function isImageWordmark(element, style) {
      if (element.tagName !== "H1" || style.backgroundRepeat !== "no-repeat"
        || !isSingleImageUrl(style.backgroundImage) || element.children.length !== 1) return false;
      const link = element.children[0];
      if (link.tagName !== "A" || !link.textContent?.trim()) return false;
      const width = parseFloat(style.width);
      return width > 0 && parseFloat(window.getComputedStyle(link).textIndent) <= -width;
    }

    // Some renderers encode the ink and paper in the formula image URL.
    // Only pure white and black disappear completely under multiply/screen.
    function formulaPaper(image) {
      if (image.tagName !== "IMG" || !image.classList.contains("latex")
        || image.closest("[data-rosewash-ignore]") || image.parentElement?.closest(SKIP_SELECTOR)) return;
      const source = image.currentSrc;
      if (!/^https?:\/\//i.test(source)) return;
      const params = new URL(source).searchParams;
      const paper = params.get("bg")?.toLowerCase();
      const ink = params.get("fg");
      if (!params.get("latex") || (paper !== "ffffff" && paper !== "000000") || !/^[\da-f]{6}$/i.test(ink)) return;
      const color = readColor("#" + ink);
      if (channelSpread(color) === 0 && contrastRatio(color, readColor("#" + paper)) >= MIN_TEXT_CONTRAST) {
        return paper;
      }
    }

    function isVectorMark(image) {
      return image.tagName === "IMG" && image.naturalWidth > 0
        && /^(?:data:image\/svg\+xml[,;]|https?:\/\/[^?#]+\.svg(?:[?#]|$))/i.test(image.currentSrc)
        && (image.closest("a, button, h1, h2, [role='heading']")
          || (image.width <= 48 && image.height <= 48)
          || (image.width <= 64 && image.height <= 64 && image.closest("li")?.querySelector("button")))
        && !image.parentElement?.closest(SKIP_SELECTOR);
    }

    // Use the decoded image itself. Never fetch a second copy or infer the
    // color from the surrounding text, which can differ from the SVG paint.
    function vectorMarkInk(image) {
      const size = 32;
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const context = canvas.getContext("2d");
      let pixels;
      try {
        context.drawImage(image, 0, 0, size, size);
        pixels = context.getImageData(0, 0, size, size).data;
      } catch {
        // Cross-origin images can be displayed but not sampled.
        return null;
      }
      // A wide wordmark may have a colored flourish over neutral lettering.
      const wordmark = image.naturalWidth >= image.naturalHeight * 2
        && image.closest("a, h1, h2, [role='heading']");
      let clear = 0;
      let neutral = 0;
      let colored = 0;
      let ink;
      for (let i = 0; i < pixels.length; i += 4) {
        const alpha = pixels[i + 3];
        if (!alpha) clear++;
        if (alpha < 128) continue;
        const color = { red: pixels[i], green: pixels[i + 1], blue: pixels[i + 2], alpha: 1 };
        if (channelSpread(color) > 12) {
          if (!wordmark) return null;
          colored++;
          continue;
        }
        if (ink && contrastRatio(ink, color) > 1.5) return null;
        neutral++;
        ink ??= color;
      }
      if (!ink || clear <= size * size * 0.1 || neutral <= colored) return null;
      return { color: hexColor(ink), accented: colored > 0 };
    }

    function classifyPanelSprite(element, style, background) {
      // Sample only cropped image frames behind real text on small panels.
      if (background?.alpha !== 0 || style.backgroundRepeat !== "no-repeat" || style.backgroundOrigin !== "padding-box"
        || !/^(?:auto|auto auto)$/.test(style.backgroundSize) || !isSingleImageUrl(style.backgroundImage)
        || !["DIV", "SECTION", "ASIDE", "HEADER"].includes(element.tagName)) return null;
      const pixelOffset = /^(?:0%|-?\d+(?:\.\d+)?px)$/;
      if (!pixelOffset.test(style.backgroundPositionX) || !pixelOffset.test(style.backgroundPositionY)) return null;
      const x = parseFloat(style.backgroundPositionX);
      const y = parseFloat(style.backgroundPositionY);
      if (x >= 0 && y >= 0) return null;
      const width = element.clientWidth;
      const height = element.clientHeight;
      if (!(width >= 120 && height >= 24 && height <= 260) || !element.textContent?.trim()) return null;
      let url;
      try {
        url = new URL(style.backgroundImage.slice(5, -2), document.location.href);
      } catch {
        return null;
      }
      if (!/^https?:$/.test(url.protocol)) return null;
      let entry = spriteImages.get(url.href);
      if (!entry) {
        if (spriteImages.size >= 32) return null;
        const image = new window.Image();
        entry = { image, waiting: new Set(), frames: new Map(), ready: false };
        spriteImages.set(url.href, entry);
        // Read CDN pixels only when the asset permits anonymous CORS access.
        if (url.origin !== document.location.origin) image.crossOrigin = "anonymous";
        image.onload = () => {
          entry.ready = true;
          if (activePalette) {
            for (const panel of entry.waiting) {
              if (panel.isConnected !== false) scheduleScan(panel);
            }
          }
          entry.waiting = null;
        };
        image.onerror = () => { entry.waiting = null; };
        image.src = url.href;
      }
      if (!entry.ready) {
        entry.waiting?.add(element);
        return null;
      }
      const key = `${width}:${height}:${x}:${y}`;
      if (entry.frames.has(key)) return entry.frames.get(key);
      let classification = "media";
      try {
        const size = 8;
        if (!spriteSampler) {
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          spriteSampler = canvas.getContext("2d", { willReadFrequently: true });
        }
        const { image } = entry;
        spriteSampler.clearRect(0, 0, size, size);
        spriteSampler.drawImage(image, x * size / width, y * size / height,
          image.naturalWidth * size / width, image.naturalHeight * size / height);
        classification = classifyBackgroundSample(spriteSampler.getImageData(0, 0, size, size).data);
      } catch {
        // Keep the original rendering if the browser cannot sample the image.
        spriteSampler = null;
      }
      if (entry.frames.size >= 32) entry.frames.clear();
      entry.frames.set(key, classification);
      return classification;
    }

    // A heavy fade into the reading surface is part of the paper. Preserve
    // the underlying image and the stop positions when retinting the fade.
    function readingPaperFade(image, background) {
      if (background?.alpha !== 1 || !image.startsWith("linear-gradient(")) return;
      const split = image.indexOf(", url(");
      if (split < 0 || !isSingleImageUrl(image.slice(split + 2))) return;
      const gradient = image.slice(0, split);
      const stops = gradient.match(/rgba?\([^)]+\)/g)?.map(readColor);
      if (!stops || stops.length < 2 || stops.at(-1)?.alpha !== 1
        || !stops.every((stop) => stop?.alpha >= 0.7 && hexColor(stop) === hexColor(background))) return;
      const { red, green, blue } = readColor(activePalette.base);
      return gradient.replace(/rgba?\([^)]+\)/g, (stop) =>
        `rgb(${red} ${green} ${blue} / ${readColor(stop).alpha})`) + image.slice(split);
    }

    function isImageOverlay(element, style, background) {
      if (style.position !== "absolute" || background?.alpha >= 1) return false;
      const container = element.offsetParent;
      if (!container || isPageElement(container, document)) return false;
      (imageOverlayContainers ??= new WeakSet()).add(container);
      const box = element.getBoundingClientRect();
      if (!box.width || !box.height) return false;
      for (const image of container.querySelectorAll("img")) {
        if (element.contains(image)) continue;
        const frame = image.getBoundingClientRect();
        // A caption below the image can share its container, but only a layer
        // inside the image bounds uses the picture as its backdrop.
        if (frame.width && frame.height && box.left >= frame.left - 1 && box.top >= frame.top - 1
          && box.right <= frame.right + 1 && box.bottom <= frame.bottom + 1
          && window.getComputedStyle(image).visibility === "visible") return true;
      }
      return false;
    }

    function imageOverlayContainerFor(element) {
      if (!imageOverlayContainers) return null;
      for (let parent = element; parent; parent = composedParent(parent)) {
        if (imageOverlayContainers.has(parent)) return parent;
      }
      return null;
    }

    function hasFullBleedImageBackdrop(element, style) {
      if (style.position === "static" || isPageElement(element, document) || element.children.length < 2) return false;
      let box;
      for (const child of element.children) {
        if (child.tagName !== "IMG") continue;
        const imageStyle = window.getComputedStyle(child);
        if (imageStyle.position !== "absolute" || imageStyle.visibility !== "visible") continue;
        (imageOverlayContainers ??= new WeakSet()).add(element);
        if (!child.naturalWidth) continue;
        box ??= element.getBoundingClientRect();
        if (!box.width || !box.height) return false;
        const frame = child.getBoundingClientRect();
        if (frame.width >= box.width * 0.8 && frame.height >= box.height * 0.8) return true;
      }
      return false;
    }

    // A decorative canvas can have a separate shade above its pixels, below
    // the page's text. Keep the fade and its opacity over the artwork.
    function canvasShade(element, style) {
      if (element.children.length !== 1 || element.children[0].tagName !== "CANVAS"
        || style.pointerEvents !== "none" || (style.position !== "absolute" && style.position !== "fixed")) return;
      const layer = window.getComputedStyle(element, "::after");
      const image = layer.backgroundImage;
      if (layer.content !== '""' || layer.position !== "absolute" || layer.inset !== "0px"
        || !isGeneratedBackgroundImage(image) || !image.startsWith("linear-gradient(")) return;
      const { red, green, blue } = readColor(activePalette.base);
      const shade = image.replace(/rgba?\([^)]+\)/g, (stop) => {
        const color = readColor(stop);
        return color && accentRoleFor(oklchParts(color)) < 0
          ? `rgb(${red} ${green} ${blue} / ${color.alpha})` : stop;
      });
      if (shade !== image) return shade;
    }

    // Inline labels can paint their entire fill on a layer behind the text.
    function labelPaper(element, style) {
      if (style.position === "static" || (style.isolation !== "isolate"
        && (style.display !== "inline-block" || style.zIndex === "auto"))
        || element.children.length || !element.textContent.trim()) return;
      for (const pseudo of ["::before", "::after"]) {
        const layer = window.getComputedStyle(element, pseudo);
        if (layer.content !== '""' || layer.position !== "absolute" || !(Number(layer.zIndex) < 0)
          || layer.backgroundImage !== "none" || layer.opacity !== "1" || layer.maskImage !== "none"
          || !layer.inset.split(" ").every((offset) => parseFloat(offset) <= 0)
          || !(parseFloat(layer.width) >= element.clientWidth && parseFloat(layer.height) >= element.clientHeight)) continue;
        const paper = readColor(layer.backgroundColor);
        if (paper?.alpha === 1) return hexColor(paper);
      }
    }

    function sectionGradientBackdrops(element, style) {
      if (style.position === "static" || !element.clientWidth || !element.clientHeight) return null;
      const layers = [];
      for (const pseudo of ["before", "after"]) {
        const layer = window.getComputedStyle(element, `::${pseudo}`);
        if (layer.content !== '""' || layer.position !== "absolute" || !(Number(layer.zIndex) < 0)) continue;
        if (parseFloat(layer.width) >= element.clientWidth * 0.9
          && parseFloat(layer.height) >= element.clientHeight * 0.5
          && isGeneratedBackgroundImage(layer.backgroundImage)) {
          layers.push(pseudo);
        }
      }
      return layers.length ? layers : null;
    }

    function containsImage(node) {
      return isElementNode(node) && (node.tagName === "IMG" || node.querySelector("img"));
    }

    // A negative layer inside an isolated row can paint behind its text on
    // hover or keyboard focus. Remap its local tokens without forcing it on.
    function highlightColors(element, styles) {
      if (styles.isolation !== "isolate" || styles.position === "static") return;
      const backdrop = ["::before", "::after"].some((pseudo) => {
        const layer = window.getComputedStyle(element, pseudo);
        return layer.content === '""' && layer.position === "absolute" && Number(layer.zIndex) < 0
          && layer.backgroundImage === "none" && layer.transitionProperty.includes("background-color");
      });
      if (!backdrop) return;
      const tokens = listCssCustomProperties(styles, (name) => /-(?:background|border)-secondary$/.test(name));
      const overrides = [];
      for (const [name, value] of tokens) {
        const color = readColor(value);
        if (!color || color.alpha < 0.9 || accentRoleFor(oklchParts(color)) >= 0) continue;
        overrides.push([name, name.endsWith("-border-secondary") ? activePalette.muted : activePalette.surface]);
      }
      return overrides;
    }

    function readTintSnapshot({ element, font, tint, chart, skipElement, vectorMark, videoBackdrop, textField, formula }) {
      const computedStyle = window.getComputedStyle(element);
      if (formula) {
        return computedStyle.filter === "none" && computedStyle.mixBlendMode === "normal"
          ? { element, formula } : { element };
      }
      if (textField) {
        if (computedStyle.backgroundImage !== "none" || readColor(computedStyle.backgroundColor)?.alpha !== 0) return { element };
        return { element, textField, color: computedStyle.color, textFill: computedStyle.webkitTextFillColor,
          placeholder: readColor(window.getComputedStyle(element, "::placeholder").color) };
      }
      if (videoBackdrop) return { element, videoBackdrop, filter: computedStyle.filter };
      if (vectorMark) {
        const filter = computedStyle.filter;
        if (filter !== "none" && !filter.startsWith("brightness(") && !filter.startsWith("invert(")) return { element };
        if (!vectorInks.has(element)) vectorInks.set(element, vectorMarkInk(element));
        return { element, vectorMark, ink: vectorInks.get(element), filter };
      }
      if (chart && element.ownerSVGElement) {
        const label = element.matches(SVG_LABEL_SELECTOR);
        if (chart.firstLabel && chart.labelInk === undefined) {
          chart.labelInk = window.getComputedStyle(chart.firstLabel).fill;
        }
        // Small standalone SVGs can be layered legend symbols. A white
        // detail may sit on a dark shape rather than on the page.
        if (chart.icon && !chart.artwork) {
          for (const value of [computedStyle.fill, computedStyle.stroke]) {
            if (!isOpaqueColor(readColor(value))) continue;
            chart.firstPaint ??= value;
            if (value !== chart.firstPaint) chart.artwork = true;
          }
        }
        const rect = element.localName === "rect";
        if (chart.hasRects && !chart.viewport) chart.viewport = element.ownerSVGElement.getBoundingClientRect();
        let opacity = Number(computedStyle.opacity);
        // Group opacity is composited after child paint and is not inherited.
        for (let parent = element.parentElement; parent !== element.ownerSVGElement; parent = parent.parentElement) {
          if (!chart.opacities.has(parent)) {
            chart.opacities.set(parent, Number(window.getComputedStyle(parent).opacity));
          }
          opacity *= chart.opacities.get(parent);
        }
        return {
          element, chart, label, rect,
          box: chart.hasRects && (label || rect) ? element.getBoundingClientRect() : null,
          fill: computedStyle.fill,
          stroke: computedStyle.stroke,
          strokeFirst: label && computedStyle.paintOrder.startsWith("stroke"),
          fillOpacity: parseFloat(computedStyle.fillOpacity),
          strokeOpacity: parseFloat(computedStyle.strokeOpacity),
          opacity
        };
      }
      const fontFamily = font ? computedStyle.fontFamily : "";
      // Font-only elements have no color or geometry work in this pass.
      if (!tint) return { element, fontFamily, skipElement };

      const backgroundColor = computedStyle.backgroundColor;
      const background = readColor(backgroundColor);
      const backgroundImage = computedStyle.backgroundImage;
      const hasBackgroundImage = Boolean(backgroundImage && backgroundImage !== "none");
      const generatedBackground = hasBackgroundImage && isGeneratedBackgroundImage(backgroundImage);
      // Empty, non-interactive light effects should not become opaque panels.
      if (generatedBackground && background?.alpha === 0 && !element.firstChild
        && computedStyle.pointerEvents === "none"
        && (computedStyle.position === "absolute" || computedStyle.position === "fixed")
        && backgroundImage.startsWith("radial-gradient(")) return { element, fontFamily, skipElement };
      const gradientText = generatedBackground
        && (computedStyle.backgroundClip === "text" || computedStyle.webkitBackgroundClip === "text");
      const caption = computedStyle.position === "absolute" && !hasBackgroundImage
        && background?.alpha === 0 && element.textContent?.trim();
      const imageOverlay = (caption || (generatedBackground && !gradientText))
        && isImageOverlay(element, computedStyle, background);
      const headingPaper = hasBackgroundImage && isHeadingPaper(element, computedStyle, backgroundImage);
      const sectionTile = headingPaper || (hasBackgroundImage && isSectionPaperTile(computedStyle, backgroundImage));
      const fade = hasBackgroundImage && !generatedBackground && readingPaperFade(backgroundImage, background);
      const readingSurface = headingPaper ? "base"
        : sectionTile || fade || (!hasBackgroundImage && isOpaqueColor(background))
          ? readingSurfaceRole(element, sectionTile) : null;
      const paperFade = readingSurface === "base" && fade;
      const paperBackground = paperFade || (sectionTile && readingSurface !== null) || (hasBackgroundImage
        && isPageElement(element, document) && isTiledPageBackground(computedStyle, backgroundImage));
      const panelSprite = hasBackgroundImage && !generatedBackground && !paperBackground
        && classifyPanelSprite(element, computedStyle, background);
      const color = computedStyle.color;
      const spriteControl = hasBackgroundImage && !generatedBackground && background?.alpha === 0
        && spriteControlFor(element, computedStyle, window);
      const knownChromeClass = hasPageChromeClass(elementClassName(element));
      const pageChrome = isPageChromeElement(element, knownChromeClass);
      // A floating navigation bar can paint its own glass panel inside a transparent header.
      const headerPanel = computedStyle.position !== "static"
        && element.parentElement?.matches("header, [role='banner']")
        && element.querySelector("nav, [role='navigation']");
      let pseudoSprites;
      if (!hasBackgroundImage && isIconSized(computedStyle, 80) && element.closest(INTERACTIVE_SELECTOR) === element) {
        for (const pseudo of ["before", "after"]) {
          const style = window.getComputedStyle(element, `::${pseudo}`);
          if (style.content === '""' && isIconSized(style) && isSpriteBackground(style)) {
            (pseudoSprites ??= []).push({ property: `--rosewash-${pseudo}-sprite-filter`, color: style.color, filter: style.filter });
          }
        }
      }
      let pseudoMarks;
      if (element.matches("summary, button, a, [role='button']")) {
        for (const pseudo of ["before", "after"]) {
          const style = window.getComputedStyle(element, `::${pseudo}`);
          if (style.content !== '""' || style.backgroundImage !== "none") continue;
          const width = parseFloat(style.width);
          const height = parseFloat(style.height);
          if (!(width > 0 && height > 0 && width <= 24 && height <= 24 && Math.min(width, height) <= 4)) continue;
          const markColor = readColor(style.backgroundColor);
          if (markColor && markColor.alpha >= 0.25 && accentRoleFor(oklchParts(markColor)) < 0) {
            (pseudoMarks ??= []).push([pseudo, markColor]);
          }
        }
      }
      const imageBackdrop = !hasBackgroundImage || generatedBackground
        ? hasFullBleedImageBackdrop(element, computedStyle) : false;
      const gradientBackdrops = !pageChrome && !headerPanel && element !== document.body && !imageBackdrop
        && (isOpaqueColor(background) || generatedBackground)
        ? sectionGradientBackdrops(element, computedStyle) : null;
      let borders;
      for (const side of BORDER_SIDES) {
        const style = computedStyle[side.style];
        if (!style || style === "none" || style === "hidden") continue;
        const width = computedStyle[side.width];
        if (isPaintedBorder(width, style)) {
          (borders ??= []).push([side.property, computedStyle[side.color], width, style]);
        }
      }
      return {
        element, tint, skipElement, fontFamily, background, hasBackgroundImage, generatedBackground,
        paperBackground, paperFade, panelSprite, color, borders, knownChromeClass, pageChrome,
        backdrops: (pageChrome || headerPanel || element === document.body) && chromeBackdrops(element),
        gradientBackdrops, imageBackdrop, pseudoMarks,
        canvasShade: canvasShade(element, computedStyle),
        labelPaper: !hasBackgroundImage && background?.alpha === 0 && labelPaper(element, computedStyle),
        highlight: !hasBackgroundImage && background?.alpha === 0 && highlightColors(element, computedStyle),
        spriteControl, filter: spriteControl ? computedStyle.filter : null, pseudoSprites,
        imageWordmark: hasBackgroundImage && isImageWordmark(element, computedStyle),
        readingSurface,
        translucentControlPaint: !hasBackgroundImage && isTranslucentControlPaint(element, computedStyle, background),
        gradientText, imageOverlay,
        transparentGradient: generatedBackground && !gradientText && background?.alpha === 0
          && /rgba\([^)]+, 0\)/.test(backgroundImage),
        maskImage: !hasBackgroundImage && backgroundColor === color ? computedStyle.maskImage : null,
        maskedMark: !element.firstChild && !element.textContent?.trim()
          && Boolean(computedStyle.maskImage?.startsWith("url(")),
        textFill: computedStyle.webkitTextFillColor,
        textShadow: computedStyle.textShadow,
        // A textless overlay may rely on blending to reveal the content beneath it.
        mixBlendMode: computedStyle.mixBlendMode && computedStyle.mixBlendMode !== "normal" && element.textContent?.trim()
          ? computedStyle.mixBlendMode : null,
        primaryAction: !hasBackgroundImage && background?.alpha === 1
          && element.matches("a, button, [role='button']")
          && colorsSharePaper(background, readColor(computedStyle.getPropertyValue("--primary")))
          && colorsSharePaper(readColor(color), readColor(computedStyle.getPropertyValue("--primary-foreground"))),
        borderRadius: !hasBackgroundImage && background?.alpha >= 0.9 && !element.firstChild
          ? computedStyle.borderRadius : null
      };
    }

    function chartBackground({ box, chart, label }, paper) {
      if (!label || !box?.width || !box.height) return paper;
      // Composite only the rectangles behind this label, stopping at the
      // first opaque layer. A translucent data cell can sit on a panel.
      let overlays;
      for (let index = chart.plates.length - 1; index >= 0; index -= 1) {
        const plate = chart.plates[index];
        const { bounds, fill, strength } = plate;
        if (bounds.left > box.left || bounds.right < box.right
          || bounds.top > box.top || bounds.bottom < box.bottom) continue;
        if (strength === 1) {
          paper = fill;
          break;
        }
        (overlays ??= []).push(plate);
      }
      return overlays ? overlays.reduceRight((behind, layer) =>
        blendColor(layer.fill, behind, layer.strength), paper) : paper;
    }

    function tintChartPaint(snapshot, palette) {
      const { element, label, rect, chart, box } = snapshot;
      const surface = textSurfaceFor(element, palette);
      if (surface.media) return;
      const background = chartBackground(snapshot, readColor(chart.originalPaper ? palette.base : surface.fill));
      // Scaling a viewBox can leave subpixel gaps along the viewport edges.
      const fillsViewport = rect && box?.width && box.height
        && box.left <= chart.viewport.left + 0.5 && box.right >= chart.viewport.right - 0.5
        && box.top <= chart.viewport.top + 0.5 && box.bottom >= chart.viewport.bottom - 0.5;
      const outline = rect ? parseColor(snapshot.stroke) : null;
      let panel = false;
      for (const [property, value, paintOpacity] of [
        ["fill", snapshot.fill, snapshot.fillOpacity],
        ["stroke", snapshot.stroke, snapshot.strokeOpacity]
      ]) {
        const paint = parseColor(value);
        if (!isOpaqueColor(paint)) continue; // Includes none and SVG paint servers.
        const alpha = paint.alpha * paintOpacity;
        const strength = alpha * snapshot.opacity;
        if (!strength) continue;
        // A neutral stroke painted behind solid lettering masks chart lines.
        // Match the local paper instead of boosting the halo as foreground ink.
        if (property === "stroke" && snapshot.strokeFirst && snapshot.fillOpacity === 1
          && readColor(snapshot.fill)?.alpha === 1 && accentRoleFor(oklchParts(paint)) < 0) {
          setStyle(element, "stroke", hexColor(background));
          continue;
        }
        const plate = property === "fill" && rect && box?.width && box.height;
        // Axes can occupy the margins around a large neutral plot background.
        const insetPaper = plate && !chart.originalPaper && !chart.plates.length
          && box.width * box.height > chart.viewport.width * chart.viewport.height / 2
          && box.left >= chart.viewport.left && box.right <= chart.viewport.right
          && box.top >= chart.viewport.top && box.bottom <= chart.viewport.bottom
          && accentRoleFor(oklchParts(paint)) < 0;
        if (plate && strength === 1 && (fillsViewport || insetPaper)) {
          chart.originalPaper = paint;
          chart.plates.length = 0;
          setStyle(element, "fill", palette.base);
          continue;
        }
        // On transparent diagrams a faint border distinguishes a panel
        // from a solid data mark. Keep its edge quieter than the label.
        if (plate && !chart.originalPaper && strength === 1 && outline?.alpha === 1
          && box.width >= 48 && box.height >= 20 && accentRoleFor(oklchParts(paint)) < 0) {
          const edge = contrastRatio(paint, outline);
          if (edge > 1 && edge < 2 && accentRoleFor(oklchParts(outline)) < 0) {
            const fill = readColor(palette.surface);
            setStyle(element, "fill", palette.surface);
            setStyle(element, "stroke", readableTextFor(fill, fill, edge));
            chart.plates.push({ bounds: box, fill, strength });
            return;
          }
        }
        // The first-frame cover already replaced the document canvas.
        // Marks sharing the label ink can still need foreground contrast.
        const canvasInk = !plate && !chart.originalPaper && value === chart.labelInk
          && (surface === surfaceRecords.get(document.body) || surface === surfaceRecords.get(document.documentElement));
        // Preserve visual hierarchy when the chart stays on the same side
        // of the light/dark boundary, including intentionally faint marks.
        const paper = chart.originalPaper || surface.original;
        if (chart.artwork && !label && !canvasInk && paper?.alpha === 1
          && (luminance(paper) < 128) === (luminance(background) < 128)) {
          if (plate) chart.plates.push({ bounds: box, fill: paint, strength });
          continue;
        }
        // Preserve data fills and opacity over explicit plot paper.
        if (chart.originalPaper && property === "fill" && !label) {
          if (!plate) continue;
          panel = strength === 1 && outline && contrastRatio(paint, chart.originalPaper) < 1.2
            && accentRoleFor(oklchParts(paint)) < 0;
          if (panel) setStyle(element, "fill", palette.surface);
          chart.plates.push({ bounds: box, fill: panel ? readColor(palette.surface) : paint, strength });
          continue;
        }
        const current = contrastRatio(blendColor(paint, background, strength), background);
        let minimum = label ? MIN_TEXT_CONTRAST : 3;
        if (chart.originalPaper && !label) {
          const original = contrastRatio(paint, chart.originalPaper);
          // A faint grid or panel edge should not outshine selected marks
          // when the plot switches from light to dark or vice versa.
          if (strength === 1 && original > 1 && original < 3 && current >= 3
            && (panel || accentRoleFor(oklchParts(paint)) < 0)) {
            const edge = panel ? readColor(palette.surface) : background;
            setStyle(element, "stroke", readableTextFor(edge, edge, original));
            continue;
          }
          minimum = Math.min(minimum, original);
        }
        const subtle = strength < (label ? 0.35 : 0.5);
        const outlined = plate && strength === 1 && outline && contrastRatio(
          blendColor(outline, paint, outline.alpha * snapshot.strokeOpacity), paint
        ) >= 3;
        let fill = paint;
        if (!outlined && current < minimum) {
          const neutral = accentRoleFor(oklchParts(paint)) < 0;
          const ink = neutral && (label || !chart.originalPaper) ? readColor(palette.text) : paint;
          const adjusted = parseColor(readableTextFor(ink, background, subtle ? 1 + strength : minimum, strength));
          if (contrastRatio(blendColor(adjusted, background, strength), background) > current) {
            fill = adjusted;
            // Animated lettering can reapply the same paint token to
            // different paths. Keep that token scoped to the wordmark.
            if (chart.wordmark && neutral && strength === 1 && property === "fill") {
              const source = element.style.fill || element.getAttribute("fill");
              const token = /^var\((--[\w-]+)\)$/.exec(source)?.[1];
              if (token && !token.startsWith("--rosewash-")) setStyle(element.ownerSVGElement, token, hexColor(fill));
            }
            setStyle(element, property, alpha === paintOpacity ? hexColor(fill)
              : `rgb(${fill.red} ${fill.green} ${fill.blue} / ${paint.alpha})`);
          }
        }
        if (plate) chart.plates.push({ bounds: box, fill, strength });
      }
    }

    function tintControlSprite(element, control, property, color, filter, surface) {
      const ownFilter = originalStyles.get(element)?.[property];
      const controlFilter = originalStyles.get(control)?.filter;
      if (surface.media || (ownFilter && matchesOverride(element, property, ownFilter))
        || (controlFilter && matchesOverride(control, "filter", controlFilter))) return;
      let ink = readColor(color);
      const paper = readColor(surface.fill);
      if (!ink) return;
      // Descendants can see their control's already-themed ink on later scans.
      // Recover the authored tone before comparing it with the new surface.
      const inherited = textRecords.get(control);
      if (inherited?.fill === hexColor(ink)) ink = readColor(inherited.original);
      if (accentRoleFor(oklchParts(ink)) >= 0 || contrastRatio(ink, paper) >= 3) return;
      const correction = luminance(ink) >= 128 ? "brightness(0.3)" : "invert(1)";
      setStyle(element, property, filter && filter !== "none" ? `${filter} ${correction}` : correction);
    }

    // Skipping text tint alone still lets a themed ancestor recolor the
    // lettering. Restore its inherited ink at the edge of the artwork.
    function preserveMedia({ element, color }) {
      surfaceRecords.set(element, { media: true });
      const source = readColor(color);
      const ink = source?.alpha === 1 && inheritedText(element, hexColor(source));
      if (ink && ink.original !== ink.fill) setStyle(element, "color", ink.original);
    }

    function processSnapshot(snapshot) {
      const element = snapshot.element;
      if (snapshot.formula) {
        const surface = textSurfaceFor(element, activePalette);
        if (surface.media) return;
        const dark = luminance(readColor(surface.fill)) < 128;
        if (dark !== (snapshot.formula === "000000")) setStyle(element, "filter", "invert(1)");
        setStyle(element, "mix-blend-mode", dark ? "screen" : "multiply");
        return;
      }
      if (snapshot.textField) {
        const surface = textSurfaceFor(element, activePalette);
        if (surface.media) return;
        const paper = readColor(surface.fill);
        const ink = readColor(snapshot.textFill || snapshot.color);
        if (ink?.alpha === 1 && contrastRatio(ink, paper) < MIN_TEXT_CONTRAST) {
          tintText(element, snapshot, activePalette, surface);
        }
        const hint = snapshot.placeholder;
        if (hint?.alpha && contrastRatio(blendColor(hint, paper, hint.alpha), paper) < MIN_TEXT_CONTRAST) {
          setStyle(element, "--rosewash-placeholder", readableTextFor(readColor(activePalette.muted), paper));
        }
        return;
      }
      if (snapshot.videoBackdrop) {
        const { original, fill } = textSurfaceFor(element.parentElement, activePalette);
        if (snapshot.filter === "none" && original?.alpha === 1
          && (luminance(original) < 128) !== (luminance(readColor(fill)) < 128)) {
          setStyle(element, "filter", `${BACKDROP_INVERT_FILTER} opacity(0.45)`);
        }
        return;
      }
      if (snapshot.vectorMark) {
        if (snapshot.ink) {
          const surface = textSurfaceFor(element, activePalette);
          if (!surface.media) {
            const ink = readColor(snapshot.ink.color);
            const paper = readColor(surface.fill);
            if (ink && paper && accentRoleFor(oklchParts(ink)) < 0) {
              if (contrastRatio(ink, paper) < 3) {
                const darken = luminance(ink) >= 128;
                const correction = snapshot.ink.accented
                  ? (darken ? "brightness(0.4) saturate(4)" : BACKDROP_INVERT_FILTER)
                  : (darken ? "brightness(0.3)" : "invert(1)");
                setStyle(element, "filter", correction);
              } else if (snapshot.filter?.startsWith("invert(")) {
                setStyle(element, "filter", "none");
              }
            }
          }
        }
        return;
      }
      if (snapshot.chart) {
        tintChartPaint(snapshot, activePalette);
        return;
      }
      if (activeFonts.length && snapshot.fontFamily) {
        const original = snapshot.fontFamily.replace(/"?Rosewash(?:English|Chinese|Math|Monospace)"?,\s*/g, "");
        const protectedFont = /icon|awesome|material\s*(symbols|icons)|glyph|dingbat/i.test(original);
        let families = [];
        if (!protectedFont) {
          if (element.closest("math")) {
            families = ["RosewashMath"];
          } else if (element.closest("pre, code, kbd, samp") || /(?:^|,\s*)(?:ui-)?monospace(?:\s*,|$)/i.test(original)) {
            families = ["RosewashMonospace"];
          } else if (!snapshot.skipElement) {
            families = ["RosewashEnglish", "RosewashChinese"];
          }
        }
        const prefix = Array.from(new Set(activeFonts.filter((face) => families.includes(face.family))
          .map((face) => face.family))).map((family) => '"' + family + '", ').join("");
        // Ancestors already supply these faces to inheriting descendants.
        // Rewriting them pins inherited fonts and invalidates styles needlessly.
        if (prefix && !snapshot.fontFamily.replace(/["'\s]/g, "")
          .startsWith(prefix.replace(/["'\s]/g, ""))) {
          setStyle(element, "font-family", prefix + original);
        }
      }
      const palette = activePalette;
      if (!snapshot.tint) return;
      if (snapshot.imageOverlay || (snapshot.transparentGradient
        && textSurfaceFor(composedParent(element), palette).media)) {
        preserveMedia(snapshot);
        return;
      }
      let background = snapshot.background;
      const previousSurface = surfaceRecords.get(element);
      const override = originalStyles.get(element)?.["background-color"];
      // A still-owned fill may be read again when queued subtrees overlap.
      if (previousSurface && override && matchesOverride(element, "background-color", override)
        && background?.alpha === 1 && hexColor(background) === previousSurface.fill) {
        background = previousSurface.original;
      }
      const { hasBackgroundImage, generatedBackground, paperBackground, panelSprite, gradientText } = snapshot;
      const mediaBackground = snapshot.imageBackdrop || (hasBackgroundImage && !generatedBackground && !paperBackground
        && panelSprite !== "paper" && panelSprite !== "decoration");
      if (snapshot.spriteControl) {
        const surface = textSurfaceFor(composedParent(element), palette);
        tintControlSprite(element, snapshot.spriteControl, "filter", snapshot.color, snapshot.filter, surface);
        if (!surface.media && snapshot.borders) tintBorders(element, snapshot.borders, palette, background, surface);
      }
      if (mediaBackground) {
        // Text over an image belongs to that image's own foreground pairing.
        if (snapshot.imageWordmark) {
          const { original, fill } = textSurfaceFor(composedParent(element), palette);
          if (original?.alpha === 1 && fill && contrastRatio(original, readColor(fill)) >= 3) {
            // Keep the authored backing behind lettering baked into a logo.
            setStyle(element, "background-color", hexColor(original));
          }
        }
        preserveMedia(snapshot);
      }
      // A single-color mask on an empty element can draw a glyph with currentColor.
      // Keep that paint linked to the foreground when text tinting changes it.
      const maskedInk = snapshot.maskImage && snapshot.maskImage !== "none"
        && !element.children.length && !element.textContent?.trim();
      if (gradientText) {
        setStyle(element, "background-image", "none");
        setStyle(element, "-webkit-text-fill-color", "currentColor");
      }
      const pageElement = isPageElement(element, document);

      // Tracks and small state markers use different strengths of the same
      // neutral ink. Raise faint strengths while keeping their relative order.
      const controlPaint = snapshot.translucentControlPaint && !maskedInk
        && (hexColor(background) === palette.text || accentRoleFor(oklchParts(background)) < 0);
      const themedControlPaint = controlPaint && hexColor(background) === palette.text
        && override && matchesOverride(element, "background-color", override);
      if (controlPaint && !themedControlPaint && !textSurfaceFor(composedParent(element), palette).media) {
        const { red, green, blue } = readColor(palette.text);
        const strength = background.alpha < 0.8 ? Math.sqrt(background.alpha * 0.8) : background.alpha;
        surfaceRecords.delete(element);
        setStyle(element, "background-color", `rgb(${red} ${green} ${blue} / ${strength})`);
      }

      const { knownChromeClass, pageChrome } = snapshot;
      if (snapshot.canvasShade) setStyle(element, "--rosewash-after-paper", snapshot.canvasShade);
      if (snapshot.backdrops) {
        for (const [pseudo, alpha] of snapshot.backdrops) {
          const { red, green, blue } = readColor(palette.base);
          setStyle(element, `--rosewash-${pseudo}-paper`, `rgb(${red} ${green} ${blue} / ${alpha})`);
        }
      }
      // Semantic headers / known site shells still paint when the root is
      // transparent (background lives on a child or CSS-in-JS layer).
      const pageChromeTinted = !gradientText && !maskedInk
        && (knownChromeClass || background?.alpha > 0.05 || generatedBackground)
        && (knownChromeClass || !hasBackgroundImage || generatedBackground)
        && pageChrome;
      if (pageChromeTinted) {
        if (generatedBackground || knownChromeClass || hasBackgroundImage) {
          setStyle(element, "background-image", "none", "important");
        }
        setStyle(element, "background-color", palette.base, "important");
        rememberSurface(element, background, palette.base);
      }

      // Gradients and document paper tiles give way to the palette's surfaces.
      const coverSurface = !gradientText && !maskedInk && !pageChromeTinted && !controlPaint
        && !mediaBackground
        && (isCoverSurfaceBackground(background, { pageElement: element === document.documentElement })
          || generatedBackground || paperBackground || panelSprite === "paper");
      if (coverSurface) {
        if (generatedBackground || paperBackground || panelSprite === "paper") {
          setStyle(element, "background-image", snapshot.paperFade || "none");
        }
        const useAccent = element.tagName === "BUTTON" || element.tagName === "A"
          || element.getAttribute("role") === "button";
        const chromatic = snapshot.primaryAction ? { fill: palette.link, strong: true }
          : !pageElement && !snapshot.readingSurface && !generatedBackground
            ? mapChromaticSurface(background, palette, useAccent)
            : null;
        // Small neutral dots in figures and empty CSS-masked badges are marks.
        // Give them the same foreground contrast as surrounding labels.
        const neutralMark = !chromatic && (
          (snapshot.maskedMark && (generatedBackground || (!hasBackgroundImage && background?.alpha >= 0.9)))
          || (!hasBackgroundImage && background?.alpha >= 0.9
            && snapshot.borderRadius === "50%" && !element.firstChild && luminance(background) < 90
            && Boolean(element.closest("figure, [role='img']")))
        );
        const fill = snapshot.readingSurface ? palette[snapshot.readingSurface]
          : chromatic?.fill ?? (neutralMark ? palette.text : resolveSurfaceFill(element, background, palette, {
            pageElement, theme: activeTheme, tagName: element.tagName
          }));
        setStyle(element, "background-color", fill);
        if (snapshot.gradientBackdrops) {
          for (const pseudo of snapshot.gradientBackdrops) setStyle(element, `--rosewash-${pseudo}-paper`, "transparent");
        }
        rememberSurface(element, background, fill, chromatic?.strong, snapshot.readingSurface ? readColor(snapshot.color) : null);
      }

      // Background records are now final, including colored buttons in page
      // chrome. Resolve text against that paper, even when its color inherits.
      let surface = textSurfaceFor(element, palette);
      if (!surface.media) {
        if (snapshot.labelPaper) surface = { fill: snapshot.labelPaper, strong: true };
        if (snapshot.pseudoMarks) {
          const paper = readColor(surface.fill);
          for (const [pseudo, markColor] of snapshot.pseudoMarks) {
            if (contrastRatio(blendColor(markColor, paper, markColor.alpha), paper) < 2) {
              setStyle(element, `--rosewash-${pseudo}-paper`, readableTextFor(readColor(palette.muted), paper, 3));
            }
          }
        }
        if (snapshot.highlight?.length) {
          for (const [name, value] of snapshot.highlight) setStyle(element, name, value);
          // Choose ink that stays readable through the transition, without
          // treating a transparent row as a painted surface for its children.
          const ink = readColor(palette.text);
          if (surface.fill === palette.base && snapshot.highlight.some(([, value]) => value === palette.surface)
            && contrastRatio(ink, readColor(palette.surface)) < contrastRatio(ink, readColor(palette.base))) {
            surface = { ...surface, textPaper: palette.surface };
            surfaceRecords.set(element, surface);
          }
        }
        if (snapshot.pseudoSprites) {
          for (const sprite of snapshot.pseudoSprites) {
            tintControlSprite(element, element, sprite.property, sprite.color, sprite.filter, surface);
          }
        }
        if (snapshot.mixBlendMode) {
          const lightPaper = luminance(readColor(surface.fill)) >= 128;
          if (lightPaper
            ? /^(?:plus-lighter|screen|lighten|color-dodge)$/.test(snapshot.mixBlendMode)
            : /^(?:multiply|darken|color-burn)$/.test(snapshot.mixBlendMode)) {
            setStyle(element, "mix-blend-mode", "normal");
          }
        }
        tintText(element, gradientText ? { color: palette.text, textFill: palette.text } : snapshot, palette, surface);
        if (snapshot.borders) tintBorders(element, snapshot.borders, palette, background, surface);
      }
    }

    function isProtectedElement(element) {
      if (!ignoredMatchers.length && !playerRoots.size) return false;
      for (let current = element; current; current = composedParent(current)) {
        if (playerRoots.has(current) || matchesIgnoredRoot(current)) return true;
      }
      return false;
    }

    // A decorative loop, poster and scrims form a single background. Keep
    // their relative brightness and scroll transitions when the paper flips.
    function videoBackdropFor(video) {
      if (video.controls || !video.loop || !video.muted) return null;
      const layer = video.parentElement?.closest('[aria-hidden="true"]');
      if (!layer || layer.textContent.trim() || layer.closest(SKIP_SELECTOR)) return null;
      const style = window.getComputedStyle(layer);
      if (style.position !== "absolute" || style.pointerEvents !== "none") return null;
      const parent = layer.offsetParent;
      return parent && layer.clientWidth >= parent.clientWidth && layer.clientHeight >= parent.clientHeight
        && video.clientWidth >= layer.clientWidth && layer.clientWidth > 0 ? layer : null;
    }

    function playerRootFor(video) {
      const frame = video.getBoundingClientRect();
      if (!frame.width || !frame.height) return null;
      // Controls and gradients are usually siblings of the picture. A player
      // can also center the video with black bars along one axis.
      const xTolerance = Math.max(2, frame.width * 0.01);
      const yTolerance = Math.max(2, frame.height * 0.01);
      let root = null;
      for (let parent = composedParent(video); parent; parent = composedParent(parent)) {
        if (parent.closest(PLAYER_BOUNDARY_SELECTOR) === parent) break;
        const box = parent.getBoundingClientRect();
        // Absolutely positioned media can sit inside a zero-height wrapper.
        if (!box.width || !box.height) continue;
        const insetX = (box.width - frame.width) / 2;
        const insetY = (box.height - frame.height) / 2;
        if (insetX < -xTolerance || insetY < -yTolerance
          || (insetX > xTolerance && insetY > yTolerance)
          || Math.abs(box.left + insetX - frame.left) > xTolerance
          || Math.abs(box.top + insetY - frame.top) > yTolerance) break;
        root = parent;
      }
      return root;
    }

    function requestPlayerUpdate() {
      if (!activePalette) return;
      playerUpdatePending = true;
      requestFlush();
    }

    function updateVideoPlayers(refresh) {
      playerUpdatePending = false;
      const nextRoots = new Map();
      const targets = new Set();
      for (const scope of [document, ...connectedShadowRoots()]) {
        for (const video of scope.querySelectorAll("video")) {
          targets.add(video);
          const backdrop = videoBackdropFor(video);
          const root = backdrop || playerRootFor(video);
          if (!root) continue;
          targets.add(root);
          nextRoots.set(root, backdrop ? "backdrop" : "player");
        }
      }

      for (const root of playerRoots.keys()) {
        if (nextRoots.has(root)) continue;
        root.removeAttribute(PLAYER_ATTRIBUTE);
        if (refresh && root.isConnected !== false) pendingRoots.add(root);
      }
      for (const [root, kind] of nextRoots) {
        if (playerRoots.get(root) === kind) continue;
        root.setAttribute(PLAYER_ATTRIBUTE, "");
        if (refresh) pendingRoots.add(root);
      }
      playerRoots = nextRoots;

      // A hidden or resized video can acquire a different player boundary.
      if (targets.size && !playerResizeObserver) {
        playerResizeObserver = new window.ResizeObserver(requestPlayerUpdate);
      }
      for (const target of playerLayoutTargets) {
        if (!targets.has(target)) playerResizeObserver.unobserve(target);
      }
      for (const target of targets) {
        if (!playerLayoutTargets.has(target)) playerResizeObserver.observe(target);
      }
      playerLayoutTargets = targets;
    }

    function compileIgnoredRules(rules) {
      const matchers = [];
      const legacy = [];
      for (const rule of rules) {
        const scoped = rule.startsWith(PICKER_PREFIX);
        if (scoped && window.top !== window) continue;
        const path = scoped ? rule.slice(PICKER_PREFIX.length).split(SHADOW_BOUNDARY) : [rule];
        try {
          for (const part of path) document.documentElement.matches(part);
        } catch {
          continue;
        }
        if (!scoped) {
          legacy.push(rule);
          continue;
        }
        // Each step must match in the exact tree identified by its host.
        matchers.push((element) => {
          for (let i = path.length - 1; i > 0; i--) {
            if (!element.matches(path[i])) return false;
            const root = element.getRootNode();
            if (root === document || !root.host) return false;
            element = root.host;
          }
          return element.matches(path[0]) && element.getRootNode() === document;
        });
      }
      if (legacy.length) {
        const selector = legacy.join(", ");
        matchers.push((element) => element.matches(selector));
      }
      return matchers;
    }

    function matchesIgnoredRoot(element) {
      return ignoredMatchers.some((matches) => matches(element));
    }

    function coversViewport(rect, fullHeight = false) {
      if (!rect) return false;
      const width = window.innerWidth || 0;
      const height = window.innerHeight || 0;
      if (!width || !height) return false;
      const x = Math.max(0, Math.min(rect.right, width) - Math.max(rect.left, 0));
      const y = fullHeight ? Math.min(rect.height, height)
        : Math.max(0, Math.min(rect.bottom, height) - Math.max(rect.top, 0));
      return x * y >= width * height * BACKDROP_COVER_RATIO
        || (x >= width * 0.8 && y >= Math.min(height * 0.3, 240));
    }

    // Give large canvases one idle read on approach. Keep later animation
    // checks on the normal scroll throttle, even when scrolling back up.
    function watchBackdrop(canvas) {
      backdropObserver ??= new window.IntersectionObserver((entries, observer) => {
        for (const { target, isIntersecting } of entries) {
          if (!isIntersecting) continue;
          window.requestIdleCallback(() => {
            if (observer !== backdropObserver || !target.isConnected || sampledBackdrops.has(target)) return;
            updateBackdropCanvases([target], true);
          }, { timeout: 80 });
        }
      }, { rootMargin: `${BACKDROP_MARGIN}px 0px` });
      backdropObserver.observe(canvas);
    }

    // Sample through a scratch canvas we own instead of the site's context:
    // repeated getImageData on a foreign 2D context trips Chrome's
    // willReadFrequently warning, and getContext("2d") on a fresh canvas
    // would lock it out of WebGL. Tainted sources taint the scratch too,
    // so getImageData throws and those canvases keep their look.
    function sampleCanvas(canvas) {
      const width = canvas.width;
      const height = canvas.height;
      if (!width || !height) return null;
      if (!backdropSampler) {
        const scratch = document.createElement("canvas");
        scratch.width = BACKDROP_SAMPLE_SIZE;
        scratch.height = BACKDROP_SAMPLE_SIZE;
        backdropSampler = scratch.getContext("2d", { willReadFrequently: true });
      }
      if (!backdropSampler) return null;
      const scale = Math.min(1, BACKDROP_SAMPLE_SIZE / Math.max(width, height));
      const targetWidth = Math.max(1, Math.round(width * scale));
      const targetHeight = Math.max(1, Math.round(height * scale));
      let painted = 0;
      let sum = 0;
      try {
        backdropSampler.clearRect(0, 0, targetWidth, targetHeight);
        backdropSampler.drawImage(canvas, 0, 0, targetWidth, targetHeight);
        const { data } = backdropSampler.getImageData(0, 0, targetWidth, targetHeight);
        for (let index = 0; index + 3 < data.length; index += 4) {
          if (data[index + 3] <= 32) continue;
          painted += 1;
          sum += luminance({ red: data[index], green: data[index + 1], blue: data[index + 2] });
        }
      } catch {
        // A tainted preview must not prevent reading the next visible canvas.
        backdropSampler = null;
        return null;
      }
      return { tone: painted ? sum / painted : 0, coverage: painted / (targetWidth * targetHeight) };
    }

    // Canvas editors can draw just the glyphs and use an invisible textarea
    // for keyboard input. Their ink needs the opposite tone from the paper.
    function isEditorCanvas(canvas) {
      if (!canvas.parentElement || canvas.getAttribute("aria-hidden") !== "true") return false;
      for (const sibling of canvas.parentElement.children) {
        if (sibling.tagName === "TEXTAREA" && window.getComputedStyle(sibling).opacity === "0") return true;
      }
      return false;
    }

    // WebGL can discard its drawing buffer after compositing. Retry a
    // blank read inside the next paint, once, without claiming a context.
    function retryBlankBackdrop(canvas) {
      blankBackdrops.add(canvas);
      if (backdropFrame !== null) return;
      backdropFrame = window.requestAnimationFrame(() => {
        backdropFrame = null;
        const pending = [...blankBackdrops];
        blankBackdrops.clear();
        updateBackdropCanvases(pending, false, true);
      });
    }

    // Samples between the thresholds keep their current state to avoid flicker.
    function updateBackdropCanvases(canvases, approaching = false, inFrame = false) {
      const palette = activePalette;
      const darkPalette = isDarkThemeKey(activeTheme);
      let pendingCanvas = false;
      for (const canvas of canvases) {
        if (canvas.isConnected === false || isProtectedElement(canvas) || canvas.closest("[data-rosewash-ignore]")) continue;
        const rect = canvas.getBoundingClientRect?.();
        if (approaching && (rect.bottom < -BACKDROP_MARGIN || rect.top > window.innerHeight + BACKDROP_MARGIN)) continue;
        const backdrop = coversViewport(rect, approaching);
        const editor = isEditorCanvas(canvas);
        if (!backdrop && !editor) {
          if (!sampledBackdrops.has(canvas) && coversViewport(rect, true)) watchBackdrop(canvas);
          continue;
        }
        if (!canvas.width || !canvas.height) {
          pendingCanvas = true;
          continue;
        }
        const record = originalStyles.get(canvas)?.filter;
        const inverted = Boolean(record) && matchesOverride(canvas, "filter", record);
        const sample = sampleCanvas(canvas);
        if (!sample) continue;
        if (!sample.coverage) {
          if (backdrop && !inFrame) retryBlankBackdrop(canvas);
          continue;
        }
        if (!sampledBackdrops.has(canvas)) {
          sampledBackdrops.add(canvas);
          backdropObserver?.unobserve(canvas);
        }
        const { tone, coverage } = sample;
        let wantDark = darkPalette;
        if (coverage < BACKDROP_OPAQUE_RATIO) {
          if (!editor) continue;
          const style = window.getComputedStyle(canvas);
          const paper = textSurfaceFor(canvas, palette);
          if (paper.media || style.backgroundImage !== "none" || readColor(style.backgroundColor)?.alpha !== 0) continue;
          wantDark = luminance(readColor(paper.fill)) >= 128;
        } else if (!backdrop) continue;
        if (!inverted && (wantDark ? tone >= BACKDROP_LIGHT_LUMINANCE : tone <= BACKDROP_DARK_LUMINANCE)) {
          const style = window.getComputedStyle(canvas);
          // Inverted dark scenes can wash bright lettering into the light
          // paper. Increase separation only for layers behind page content.
          const behind = !wantDark && backdrop && (Number(style.zIndex) < 0
            || (canvas.parentElement && Number(window.getComputedStyle(canvas.parentElement).zIndex) < 0));
          const correction = behind ? BACKDROP_INVERT_FILTER + " brightness(0.7) contrast(2.4)" : BACKDROP_INVERT_FILTER;
          const value = style.filter && style.filter !== "none" ? `${style.filter} ${correction}` : correction;
          setStyle(canvas, "filter", value);
        } else if (inverted && (wantDark ? tone <= BACKDROP_DARK_LUMINANCE : tone >= BACKDROP_LIGHT_LUMINANCE)) {
          restoreElement(canvas);
        }
      }
      flushStyleRecords();
      if (pendingCanvas && !backdropTimer) backdropTimer = window.setTimeout(checkBackdrops, 250);
    }

    function checkBackdrops() {
      window.clearTimeout(backdropTimer);
      backdropTimer = 0;
      lastBackdropCheck = window.performance.now();
      if (!activePalette) return;
      updateBackdropCanvases([
        ...document.querySelectorAll("canvas"),
        ...[...connectedShadowRoots()].flatMap((root) => [...root.querySelectorAll("canvas")])
      ]);
    }

    // Mutation-heavy pages flush every frame; reading canvas pixels that often
    // is costly, so sampling after scans runs at most once per interval.
    function requestBackdropCheck() {
      if (backdropTimer) return;
      const wait = lastBackdropCheck + BACKDROP_INTERVAL_MS - window.performance.now();
      if (wait <= 0) checkBackdrops();
      else backdropTimer = window.setTimeout(checkBackdrops, wait);
    }

    function forgetElement(element) {
      if (element.hasAttribute(TINT_ATTRIBUTE)) {
        restoreElement(element);
        if (element.tagName === "CANVAS") sampledBackdrops.delete(element);
      }
      surfaceRecords.delete(element);
      textRecords.delete(element);
    }

    // NodeIterator tracks removals between frames. A detached cursor must
    // not cause the rest of its connected siblings to miss their first tint.
    function* walkElements(root) {
      const cursor = document.createNodeIterator(root, 1); // NodeFilter.SHOW_ELEMENT
      for (let element = cursor.nextNode(); element; element = cursor.nextNode()) {
        yield element;
        if (element.shadowRoot) {
          rememberShadowRoot(element.shadowRoot);
          yield* walkElements(element.shadowRoot);
        }
      }
    }

    function enqueueSubtree(root, restore) {
      scanQueue.push({ root, restore, cursor: walkElements(root), skipped: new WeakSet(), charts: new WeakMap() });
    }

    function scanOptions(element, charts) {
      if (playerRoots.get(element) === "backdrop" && !matchesIgnoredRoot(element)
        && !isProtectedElement(element.parentElement)) {
        return { element, tint: true, videoBackdrop: true };
      }
      if (isProtectedElement(element)) return { prune: true };
      if (activePalette && element.tagName === "INPUT" && /^(text|search|email|url|tel|password)$/.test(element.type)
        && !element.closest("[data-rosewash-ignore]") && !element.parentElement?.closest(SKIP_SELECTOR)) {
        return { element, tint: true, textField: true };
      }
      const formula = activePalette && formulaPaper(element);
      if (formula) return { element, tint: true, formula };
      if (activePalette && isVectorMark(element)) return { element, tint: true, vectorMark: true };
      const skipElement = shouldSkipElement(element);
      if (element.namespaceURI === SVG_NAMESPACE) {
        if (!activePalette || skipElement || element.closest(SVG_DEFINITION_SELECTOR)) return { prune: true };
        const svg = element.ownerSVGElement || element;
        if (!charts.has(svg)) {
          const firstLabel = svg.querySelector("text");
          const hasRects = firstLabel && Boolean(svg.querySelector("rect"));
          // Compact icons and footer wordmarks can use fixed white or black paint.
          const container = !firstLabel && svg.closest(INTERACTIVE_SELECTOR + ", footer");
          const box = !firstLabel && svg.getBoundingClientRect();
          const compact = box && box.width > 0 && box.height > 0 && box.height <= 48;
          const wordmark = compact && container?.tagName === "FOOTER" && box.width >= box.height * 3;
          const icon = compact && box.width <= 48;
          charts.set(svg, firstLabel || icon || wordmark ? {
            wordmark, icon, firstLabel, hasRects,
            artwork: Boolean(firstLabel || (icon && !container && svg.closest("figure, [role='img']"))),
            viewport: null, plates: [], opacities: new WeakMap()
          } : null);
        }
        const chart = charts.get(svg);
        const tint = Boolean(chart)
          && (element === svg || element.matches(SVG_LABEL_SELECTOR + ", " + SVG_DRAWING_SELECTOR));
        // Walk groups and foreignObject to reach their text or HTML contents.
        return { element, tint, chart: element === svg ? null : chart };
      }
      return {
        element, skipElement,
        tint: Boolean(activePalette) && !skipElement,
        font: activeFonts.length > 0 && !element.closest(FONT_SKIP_SELECTOR)
          && (!skipElement || (element.closest("math")
            && activeFonts.some((face) => face.family === "RosewashMath")))
      };
    }

    function collectScanBatch(limit) {
      const elements = [];
      const mathFont = activeFonts.some((face) => face.family === "RosewashMath");
      for (let visited = 0; visited < limit && scanIndex < scanQueue.length; visited += 1) {
        const job = scanQueue[scanIndex];
        const { done, value: element } = job.cursor.next();
        if (done || job.root.isConnected === false) {
          // A busy feed can keep the queue nonempty for many frames.
          scanQueue[scanIndex] = null;
          scanIndex += 1;
          continue;
        }
        if (element.isConnected === false) continue;
        // Restore old declarations before checking the element's new location.
        // Only the document root was restored before applying theme tokens.
        // Queued subtree roots must keep their tint until this batch paints.
        if (job.restore && element !== document.documentElement) forgetElement(element);
        const ignored = matchesIgnoredRoot(element);
        if (ignored && !element.hasAttribute(IGNORED_ATTRIBUTE)) element.setAttribute(IGNORED_ATTRIBUTE, "");
        else if (!ignored && element.hasAttribute(IGNORED_ATTRIBUTE)) element.removeAttribute(IGNORED_ATTRIBUTE);
        if (job.skipped.has(element.parentElement)) {
          job.skipped.add(element);
          continue;
        }
        const scan = scanOptions(element, job.charts);
        if (scan.tint || scan.font) {
          elements.push(scan);
        } else if (scan.prune || (element.namespaceURI !== SVG_NAMESPACE
          && (!mathFont || element.closest(FONT_SKIP_SELECTOR) || element.closest("math")))) {
          // Descendants share a formula's protection. Open shadow roots start
          // a new selector scope and continue through their own cursor.
          job.skipped.add(element);
        }
      }
      return elements;
    }

    function resetScanQueue() {
      scanQueue = [];
      scanIndex = 0;
    }

    // Large pages are tinted across frames instead of one long task.
    function drainScanQueue(batchSize = SCAN_BATCH_SIZE) {
      const started = window.performance.now();
      while (scanIndex < scanQueue.length) {
        const elements = collectScanBatch(batchSize);
        batchSize = SCAN_BATCH_SIZE;
        // Read the whole batch before writing, so styles recalculate once.
        const snapshots = elements.map(readTintSnapshot);
        for (const snapshot of snapshots) processSnapshot(snapshot);
        if (window.performance.now() - started >= SCAN_BUDGET_MS) break;
      }
      flushStyleRecords();
      if (scanIndex < scanQueue.length) {
        if (scanIndex >= 1024 && scanIndex * 2 >= scanQueue.length) {
          scanQueue = scanQueue.slice(scanIndex);
          scanIndex = 0;
        }
        requestFlush();
      } else {
        resetScanQueue();
      }
    }

    function outermostPendingRoots(roots) {
      if (roots.size < 2) return roots;
      const outermost = [];
      const covered = new Map();
      const path = [];
      for (const root of roots) {
        let parent = composedParent(root);
        while (parent && !roots.has(parent) && !covered.has(parent)) {
          path.push(parent);
          parent = composedParent(parent);
        }
        // Siblings share their parents' answers, even across shadow hosts.
        const nested = Boolean(parent && (roots.has(parent) || covered.get(parent)));
        while (path.length) covered.set(path.pop(), nested);
        if (!nested) outermost.push(root);
      }
      return outermost;
    }

    function flushPending() {
      pendingFrame = null;
      const sheets = pendingSheets;
      pendingSheets = new Set();
      if (!activeTheme) {
        pendingRoots = new Set();
        return;
      }

      if (playerUpdatePending) updateVideoPlayers(true);
      const documentRoot = document.documentElement;
      for (const sheet of sheets) {
        // The full refresh already covers the stylesheet's targets.
        if (pendingRoots.has(documentRoot)) break;
        markStyleSheetTargets(sheet);
      }
      const roots = pendingRoots;
      pendingRoots = new Set();
      for (const root of outermostPendingRoots(roots)) {
        if (isElementNode(root) && root.isConnected !== false) {
          if (root === documentRoot) {
            forgetElement(root);
            resetScanQueue();
            restoreCssVarOverrides();
            applyRootTheme();
          }
          enqueueSubtree(root, true);
        }
      }
      drainScanQueue();
      requestBackdropCheck();
    }

    // Coalesce SPA mutations to the next frame — not 250ms — so new white
    // nodes cover before the next paint when possible.
    function scheduleScan(root) {
      pendingRoots.add(root);
      requestFlush();
    }

    function scheduleStyleSheet(sheet) {
      if (!sheet) return;
      pendingSheets.add(sheet);
      requestFlush();
    }

    function requestFlush() {
      if (pendingFrame !== null) {
        return;
      }

      if (typeof window.requestAnimationFrame === "function") {
        pendingFrame = window.requestAnimationFrame(flushPending);
      } else {
        pendingFrame = window.setTimeout(flushPending, 0);
      }
    }

    // A new sheet only refreshes existing elements its color rules select.
    // Unreadable sheets and unqueryable selectors refresh the whole page.
    function markStyleSheetTargets(sheet) {
      try {
        const scope = sheet.ownerNode.getRootNode();
        collectStyleRuleTargets(scope, sheet.cssRules, (element) => pendingRoots.add(element));
      } catch {
        pendingRoots.add(document.documentElement);
      }
    }

    function collectStyleRuleTargets(scope, rules, mark) {
      for (const rule of rules) {
        if (rule.cssRules?.length) collectStyleRuleTargets(scope, rule.cssRules, mark);
        if (!rule.selectorText) continue;
        const elements = scope.querySelectorAll(rule.selectorText);
        // Reading rule.style makes Chromium parse lazy declarations, including
        // deprecated appearance values. Leave unused rules unparsed.
        if (!elements.length || ![...rule.style].some((name) => STYLE_RULE_PROPERTY.test(name))) continue;
        for (const element of elements) mark(element.ownerSVGElement || element);
      }
    }

    function observe() {
      if (observer || !document.documentElement) {
        return;
      }

      observer = new window.MutationObserver((records) => {
        if (!activeTheme) {
          return;
        }

        for (const record of records) {
          if (record.type === "attributes") {
            const target = record.target;
            const container = imageOverlayContainerFor(target);
            scheduleScan(container && containsImage(target) ? container : target.ownerSVGElement || target);
            continue;
          }
          const target = isElementNode(record.target) ? record.target : record.target.parentElement;
          const style = target?.closest("style");
          if (style) {
            scheduleStyleSheet(style.sheet);
            continue;
          }
          const changedNodes = [...(record.addedNodes || []), ...(record.removedNodes || [])];
          if (!playerUpdatePending && changedNodes.some((node) =>
            isElementNode(node) && (node.tagName === "VIDEO" || node.querySelectorAll("video").length)
          )) requestPlayerUpdate();
          const container = imageOverlayContainerFor(target);
          if (container && changedNodes.some(containsImage)) scheduleScan(container);
          for (const node of record.addedNodes || []) {
            if (isElementNode(node)) {
              const styles = node.tagName === "STYLE" ? [node] : node.querySelectorAll("style");
              for (const element of styles) scheduleStyleSheet(element.sheet);
              // Added nodes include moves and detached trees with previous inline tints.
              scheduleScan(node.ownerSVGElement || node);
            }
          }
        }
      });
      observer.observe(document.documentElement, OBSERVER_OPTIONS);
      document.addEventListener("load", handleResourceLoad, true);
      window.addEventListener?.("scroll", handleScroll, { passive: true });
      for (const shadow of connectedShadowRoots()) observeShadowRoot(shadow);
    }

    // Mutations and resource loads do not cross shadow boundaries.
    function observeShadowRoot(shadow) {
      observer.observe(shadow, OBSERVER_OPTIONS);
      shadow.addEventListener("load", handleResourceLoad, true);
    }

    function refresh() {
      if (activePalette || activeFonts.length) {
        scheduleScan(document.documentElement);
      }
    }

    function handleScroll() {
      if (activePalette) requestBackdropCheck();
    }

    function handleResourceLoad(event) {
      if (event.target.tagName === "LINK" && event.target.relList.contains("stylesheet")) {
        scheduleStyleSheet(event.target.sheet);
      } else if (event.target.tagName === "IMG") {
        vectorInks.delete(event.target);
        // A lazy image can acquire its layout after the caption was themed.
        const container = imageOverlayContainerFor(event.target);
        if (container) scheduleScan(container);
        else if (activePalette && (formulaPaper(event.target) || isVectorMark(event.target) || originalStyles.has(event.target))) {
          scheduleScan(event.target);
        }
      }
    }

    function disconnectObserver() {
      if (observer) {
        observer.disconnect();
        observer = null;
        document.removeEventListener("load", handleResourceLoad, true);
        window.removeEventListener?.("scroll", handleScroll);
        for (const shadow of shadowRoots) shadow.removeEventListener("load", handleResourceLoad, true);
      }
      if (pendingFrame !== null) {
        if (typeof window.cancelAnimationFrame === "function") {
          window.cancelAnimationFrame(pendingFrame);
        }
        window.clearTimeout(pendingFrame);
        pendingFrame = null;
      }
      window.clearTimeout(backdropTimer);
      backdropTimer = 0;
      if (backdropFrame !== null) window.cancelAnimationFrame(backdropFrame);
      backdropFrame = null;
      blankBackdrops.clear();
      backdropObserver?.disconnect();
      backdropObserver = undefined;
      sampledBackdrops = new WeakSet();
      playerResizeObserver?.disconnect();
      playerResizeObserver = undefined;
      playerLayoutTargets.clear();
      for (const root of playerRoots.keys()) root.removeAttribute(PLAYER_ATTRIBUTE);
      playerRoots.clear();
      playerUpdatePending = false;
      imageOverlayContainers = null;
      pendingRoots = new Set();
      pendingSheets = new Set();
      resetScanQueue();
    }

    function clearMarks() {
      textRecords = new WeakMap();
      textColorCache.clear();
      for (const attribute of [IGNORED_ATTRIBUTE, PLAYER_ATTRIBUTE, "data-rosewash-kept"]) {
        const selector = `[${attribute}]`;
        for (const element of [
          ...document.querySelectorAll(selector),
          ...[...connectedShadowRoots()].flatMap((shadow) => [...shadow.querySelectorAll(selector)])
        ]) element.removeAttribute(attribute);
      }
    }

    function restoreCssVarOverrides() {
      const root = document.documentElement;
      for (const [property, item] of cssVarOverrides) restoreStyleOverride(root, property, item);
      root.removeAttribute(CSS_VAR_OVERRIDES_ATTRIBUTE);
      cssVarOverrides = new Map();
    }

    // Diff against current overrides so re-apply does not tear tokens off
    // (which flashed the underlying site colors between load handlers).
    function applyCssVarSurfaces(palette) {
      const root = document.documentElement;
      const style = window.getComputedStyle(root);
      const nextEntries = resolveSurfaceCssVarOverrides(
        listCssCustomProperties(style, (name) =>
          FORCED_SURFACE_ROLES.has(name) || surfaceCssVarRole(name) || isTextCssVar(name)),
        palette
      );
      const next = new Map(nextEntries);
      // Secondary surfaces can appear only on hover or focus. Keep the
      // foreground paired, including for controls added after the first scan.
      const secondary = readColor(style.getPropertyValue("--secondary"));
      if (secondary?.alpha === 1 && isOpaqueColor(readColor(style.getPropertyValue("--secondary-foreground")))
        && accentRoleFor(oklchParts(secondary)) < 0) {
        next.set("--secondary", palette.overlay);
        next.set("--secondary-foreground", palette.text);
      }

      for (const [name, item] of cssVarOverrides) {
        if (next.has(name)) {
          continue;
        }
        restoreStyleOverride(root, name, item);
        cssVarOverrides.delete(name);
      }

      for (const [name, value] of next) {
        let item = cssVarOverrides.get(name);
        if (!item || !matchesOverride(root, name, item)) {
          item = {
            value: root.style.getPropertyValue(name),
            priority: root.style.getPropertyPriority(name)
          };
          cssVarOverrides.set(name, item);
        }
        // ChatGPT (and similar) dark themes set surface tokens with
        // !important on .dark; non-important inline loses that cascade.
        if (
          root.style.getPropertyValue(name) !== value
          || root.style.getPropertyPriority(name) !== "important"
        ) {
          root.style.setProperty(name, value, "important");
        }
        item.appliedValue = root.style.getPropertyValue(name);
        item.appliedPriority = root.style.getPropertyPriority(name);
      }
      // Extension reloads discard the engine's map while its inline variables
      // survive. Persist the original values and ownership just like element styles.
      if (cssVarOverrides.size) {
        const records = JSON.stringify(Object.fromEntries(cssVarOverrides));
        if (root.getAttribute(CSS_VAR_OVERRIDES_ATTRIBUTE) !== records) {
          root.setAttribute(CSS_VAR_OVERRIDES_ATTRIBUTE, records);
        }
      } else {
        root.removeAttribute(CSS_VAR_OVERRIDES_ATTRIBUTE);
      }
    }

    function applyRootTheme() {
      const root = document.documentElement;
      const palette = activePalette;
      if (!palette) {
        clearThemeTokens(root);
        return;
      }
      applyThemeTokens(root, activeTheme, palette);
      setStyle(
        root,
        "color-scheme",
        isDarkThemeKey(activeTheme) ? "dark" : "light"
      );
      setStyle(root, "scrollbar-color", `${palette.muted} ${palette.base}`);
      flushStyleRecords();
      applyCssVarSurfaces(palette);
    }

    function replaceFonts(definitions) {
      for (const face of activeFonts) document.fonts.delete(face);
      activeFonts = fontFacesForDefinitions(definitions, window);
      registerFontFaces(activeFonts, document);
      fontKey = JSON.stringify(definitions);
    }

    function clear() {
      replaceFonts([]);
      disconnectObserver();
      restoreTintedElements();
      restoreCssVarOverrides();
      surfaceRecords = new WeakMap();
      ignoredMatchers = [];
      ignoredRulesKey = "[]";
      clearMarks();
      clearImageDimming(document.documentElement);
      activePresetLight = null;
      activePresetDark = null;
      activeAppearance = null;
      activeTheme = null;
      activePalette = null;
      document.documentElement.removeAttribute(SCANNING_ATTRIBUTE);
      clearThemeTokens(document.documentElement);
    }

    function apply(settings, { report = true } = {}) {
      const root = document.documentElement;
      if (!initialized) {
        // Shadow-only font overrides also mark the root. Older instances
        // marked ordinary tinted elements, including the root on tinted palettes.
        if (root.hasAttribute(SCANNING_ATTRIBUTE) || root.hasAttribute(TINT_ATTRIBUTE)
          || root.hasAttribute(CSS_VAR_OVERRIDES_ATTRIBUTE) || document.querySelector(`[${TINT_ATTRIBUTE}]`)) {
          restoreStaleTintedElements();
          clearMarks();
        }
        root.removeAttribute(SCANNING_ATTRIBUTE);
        initialized = true;
      }

      const normalized = normalizeSettings(settings);
      const host = policyHostForLocation(document.location);
      const themeAllowed = isHostEnabled(host, normalized);
      const fontsAllowed = isHostEnabled(host, normalized, "fonts");
      if (!normalized.enabled || (!themeAllowed && !fontsAllowed)) {
        if (activeTheme) clear();
        else {
          clearImageDimming(root);
          clearThemeTokens(root);
        }
        return report ? { enabled: false, theme: null, tinted: 0 } : undefined;
      }

      const definitions = fontsAllowed ? fontDefinitions(normalized) : [];
      const fontsChanged = JSON.stringify(definitions) !== fontKey;
      const rules = normalized.ignoredElements[host] || [];
      const nextIgnoredRulesKey = JSON.stringify(rules);
      // New fonts or picker rules restore and rescan like a palette change.
      const rulesChanged = fontsChanged || (Boolean(activeTheme) && nextIgnoredRulesKey !== ignoredRulesKey);
      const prefersDark = window.matchMedia("(prefers-color-scheme: dark)").matches;
      const tintEnabled = normalized.colorOverridesEnabled && themeAllowed;
      const theme = themeKeyForSettings(normalized, prefersDark, tintEnabled);
      const nextPalette = tintEnabled ? paletteForTheme(theme, normalized) : null;
      const currentBase = document.documentElement.style.getPropertyValue("--rosewash-base").trim();
      const themeChanged = Boolean(
        activeTheme
        && (
          activeTheme !== theme
          || (activePalette !== nextPalette && JSON.stringify(activePalette) !== JSON.stringify(nextPalette))
          || activePresetLight !== normalized.presetLight
          || activePresetDark !== normalized.presetDark
          || activeAppearance !== normalized.appearance
          || (nextPalette && currentBase && currentBase !== nextPalette.base)
        )
      );
      // Only restore when the resolved palette or rules change; restoring on
      // every load flashed the whole page white.
      const scans = tintEnabled || definitions.length > 0;
      // A new content-script instance, palette, or rule set rebuilds the marks during the rescan.
      if (themeChanged || rulesChanged) clearMarks();
      if (themeChanged || rulesChanged) {
        disconnectObserver();
        // A rescan restores each element in its own slice.
        if (scans) forgetElement(document.documentElement);
        else restoreTintedElements();
        restoreCssVarOverrides();
      }

      if (fontsChanged) replaceFonts(definitions);
      if (nextIgnoredRulesKey !== ignoredRulesKey) {
        ignoredMatchers = compileIgnoredRules(rules);
        ignoredRulesKey = nextIgnoredRulesKey;
      }
      const redundant = Boolean(activeTheme) && !themeChanged && !rulesChanged;
      activePresetLight = normalized.presetLight;
      activePresetDark = normalized.presetDark;
      activeAppearance = normalized.appearance;
      activeTheme = theme;
      if (!redundant) activePalette = nextPalette;
      applyRootTheme();
      applyImageDimming(document.documentElement, normalized, theme, activePalette);
      if (scans) {
        if (!redundant) {
          root.setAttribute(SCANNING_ATTRIBUTE, "");
          if (tintEnabled) updateVideoPlayers(false);
          enqueueSubtree(document.documentElement, themeChanged || rulesChanged);
          drainScanQueue(INITIAL_SCAN_BATCH_SIZE);
        }
        observe();
      } else {
        root.removeAttribute(SCANNING_ATTRIBUTE);
        disconnectObserver();
      }
      checkBackdrops();
      // Normal content-script applies have no caller for a document-wide count.
      if (!report) return;
      return {
        enabled: true,
        theme,
        presetLight: normalized.presetLight,
        presetDark: normalized.presetDark,
        appearance: normalized.appearance,
        tinted: scans ? connectedTintedElements().length : 0
      };
    }

    function stats() {
      return {
        presetLight: activePresetLight,
        presetDark: activePresetDark,
        appearance: activeAppearance,
        theme: activeTheme,
        tinted: activePalette || activeFonts.length
          ? connectedTintedElements().length : 0
      };
    }

    return { apply, refresh, clear, stats, disconnect: disconnectObserver };
  }

  const api = Object.freeze({
    DEFAULT_SETTINGS,
    PRESETS,
    PRESET_IDS,
    PALETTES,
    paletteForTheme,
    X_SINGLE_COLUMN_WIDTHS,
    ZHIHU_ARTICLE_WIDTHS,
    BILIBILI_COLUMN_WIDTHS,
    ARXIV_COLUMN_WIDTHS,
    IMAGE_BRIGHTNESS_LEVELS,
    listPresets,
    listCustomPalettes,
    createEngine,
    selectorForElement,
    pickerRuleForElement,
    imageDimmingActive,
    ignoredSelectorsForHost,
    addIgnoredSelector,
    clearIgnoredSelectors,
    createFontFaces,
    registerFontFaces,
    hostFromUrl,
    policyHostForLocation,
    browserKind,
    pageRestrictionForUrl,
    isDarkThemeKey,
    isHostDisabled,
    isHostEnabled,
    hostPolicyForHost,
    isZhihuHost,
    isZhihuArticlePath,
    isBilibiliHost,
    isYouTubeHost,
    isArxivHost,
    toggleHostEnabled,
    setHostPolicy,
    isGeneratedBackgroundImage,
    isOpaqueColor,
    isPageChromeCandidate,
    isCoverSurfaceBackground,
    isCoverBorderColor,
    colorsSharePaper,
    isPaintedBorder,
    isTransparentColor,
    classifySurfaceCssVar,
    classifyTextCssVar,
    listRootCssCustomProperties,
    resolveSurfaceCssVarOverrides,
    FORCED_SURFACE_VARS,
    surfaceColorFor,
    luminance,
    normalizeSettings,
    plainSettings,
    isSettingsStorageKey,
    storageChanges,
    mergeSettingsEdits,
    parseColor,
    resolveAppearance,
    resolveThemeKey,
    resolveSettingsThemeKey,
    applyThemeTokens,
    clearThemeTokens,
    chromaticSurfaceFor,
    chromaticTextFor,
    accentColorsFor,
    contrastRatio
  });

  global.RosewashCore = api;
})(globalThis);
