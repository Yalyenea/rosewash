(function () {
  "use strict";

  const modes = [
    { id: "plain-light", appearance: "light", preset: "light", paper: "#ffffff" },
    { id: "plain-dark", appearance: "dark", preset: "dark", paper: "#171717" },
    { id: "rose-pine-light", appearance: "light", preset: "rose-pine", paper: "#faf4ed" },
    { id: "rose-pine-dark", appearance: "dark", preset: "rose-pine", paper: "#232136" }
  ];
  const series = ["#c14b72", "#367ba8"];
  const art = `<svg xmlns="http://www.w3.org/2000/svg" width="128" height="54"><path fill="${series[0]}" d="M0 0h64v54H0z"/><path fill="${series[1]}" d="M64 0h64v54H64z"/></svg>`;
  const externalImage = `data:image/svg+xml,${encodeURIComponent(art)}`;
  const artBackground = `url('${externalImage}')`;

  const svg = (body, attributes = "") => `<svg viewBox="0 0 200 55" width="200" height="55" ${attributes}>${body}</svg>`;
  const label = (attributes, name = "Sample label") => `<text x="10" y="30" ${attributes}>${name}</text>`;
  const solid = (color) => ({ red: color.red, green: color.green, blue: color.blue, alpha: 1 });
  const css = (node, property) => getComputedStyle(node).getPropertyValue(property);
  const parse = (color) => window.RosewashCore.parseColor(color);
  const find = (sample, selector = "[data-target]") => sample.querySelector(selector);

  function check(condition, detail) {
    if (!condition) throw new Error(detail);
  }

  function sameColor(actual, expected, label) {
    const [a, b] = [parse(actual), parse(expected)];
    check(a && b && ["red", "green", "blue", "alpha"].every((key) => a[key] === b[key]), `${label}: ${actual} ≠ ${expected}`);
  }

  function blend(color, behind) {
    const mix = (key) => color[key] * color.alpha + behind[key] * (1 - color.alpha);
    return { red: mix("red"), green: mix("green"), blue: mix("blue"), alpha: 1 };
  }

  function background(node) {
    const layers = [];
    for (let element = node; element; element = element.parentElement) {
      const color = parse(css(element, "background-color"));
      if (color?.alpha) layers.push(color);
    }
    return layers.reduceRight((behind, color) => blend(color, behind), parse("#fff"));
  }

  // Use the rendered sRGB value including alpha instead of checking only that a style was written.
  function contrast(first, second) {
    function luminance({ red, green, blue }) {
      const linear = (value) => {
        const channel = value / 255;
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * linear(red) + 0.7152 * linear(green) + 0.0722 * linear(blue);
    }
    const [a, b] = [luminance(first), luminance(second)];
    return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  }

  function readable(node, property = "color", behind = background(node), minimum = 4.5) {
    const value = css(node, property);
    const color = parse(value);
    check(color, `${property} has no visible solid paint (${value})`);
    const opacity = ["fill", "stroke"].includes(property) ? Number(css(node, `${property}-opacity`)) : 1;
    const ratio = contrast(blend({ ...color, alpha: color.alpha * opacity }, behind), behind);
    check(ratio >= minimum, `${property} ${value} has ${ratio.toFixed(2)}:1 against rgb(${behind.red}, ${behind.green}, ${behind.blue}), needs ${minimum}:1`);
  }

  function svgLabel(node, behind) {
    const bounds = node.getBoundingClientRect();
    check(bounds.width > 0 && bounds.height > 0, "SVG label has no rendered area");
    readable(node, "fill", behind);
  }

  const cases = [
    {
      id: "page-fade", name: "Fixed fade above the page",
      markup: () => "Scroll to inspect the top edge",
      verify: (sample, mode) => {
        const fade = getComputedStyle(document.body, "::before");
        const color = parse(fade.backgroundColor);
        check(color.alpha === 0.85 && contrast(color, parse(mode.paper)) === 1, "Fixed header fade changed tone or opacity");
        check(fade.maskImage.startsWith("linear-gradient("), "Fade lost its mask");
      }
    },
    {
      id: "decorative-loop", name: "Muted loop behind a heading",
      markup: ({ paper, ink }) => `<section style="position:relative;background:${paper};height:80px">
        <div aria-hidden="true" data-layer style="position:absolute;inset:0;pointer-events:none">
          <video muted loop style="width:100%;height:100%;background:${paper}"></video>
          <div data-shade style="position:absolute;inset:0;background:linear-gradient(transparent,${paper})"></div>
        </div>
        <b data-target style="position:relative;color:${ink}">Night sky forecast</b>
      </section>`,
      verify: (sample) => {
        check(css(find(sample, "[data-layer]"), "filter").includes("invert("), "Decorative loop kept the opposite tone");
        check(css(find(sample, "[data-shade]"), "background-image").includes("gradient"), "The scrim was flattened");
        readable(find(sample));
      }
    },
    {
      id: "diagram-panels", name: "Outlined stages on transparent paper",
      markup: () => svg(`<rect data-panel x="4" y="5" width="94" height="38" fill="#fff" stroke="#ccc"/>
        <text data-target x="10" y="30" fill="#333">Draft</text>
        <rect data-status x="105" y="5" width="80" height="38" fill="#367ba8" stroke="#346e99"/>`),
      verify: (sample, mode) => {
        const panel = find(sample, "[data-panel]");
        const fill = parse(css(panel, "fill"));
        check(contrast(fill, parse(mode.paper)) < 1.5, "Panel became foreground ink");
        check(contrast(fill, parse(css(panel, "stroke"))) < 2, "Panel border became foreground ink");
        sameColor(css(find(sample, "[data-status]"), "fill"), "#367ba8", "Colored stage");
        svgLabel(find(sample), fill);
      }
    },
    {
      id: "footer-mark", name: "Footer lettering with animated paint",
      markup: ({ ink }) => `<footer style="--letter:${ink}"><svg width="140" height="30">
        <path d="M0 0h30v30H0z" fill="var(--letter)"/>
        <path data-target d="M40 0h80v30H40z" fill="#d15010"/>
      </svg></footer>`,
      verify: (sample) => {
        const mark = find(sample);
        mark.style.fill = "var(--letter)";
        readable(mark, "fill", background(mark), 3);
      }
    },
    {
      id: "menu-trigger", name: "Menu trigger with a temporary background",
      markup: () => '<header><nav><button data-target aria-expanded="false">Browse</button></nav></header>',
      verify: (sample) => {
        const trigger = find(sample);
        trigger.setAttribute("aria-expanded", "true");
        readable(trigger);
        trigger.setAttribute("aria-expanded", "false");
        check(parse(css(trigger, "background-color")).alpha === 0, "Closed menu kept its highlight");
      }
    },
    {
      id: "navigation-paper", name: "Navigation over a noninteractive layer at stack level zero",
      markup: () => '<nav class="directory" data-target><a href="#suite">Index</a></nav>',
      verify: (sample, mode) => {
        const paper = getComputedStyle(find(sample), "::before");
        sameColor(paper.backgroundColor, mode.paper, "Navigation background");
      }
    },
    {
      id: "glass-navigation", name: "Translucent navigation panel inside the main region",
      markup: () => '<main><div role="banner"><section class="catalog-bar" data-target><nav><a href="#suite">Catalog</a></nav></section></div></main>',
      verify: (sample, mode) => {
        const panel = getComputedStyle(find(sample), "::after");
        const { red, green, blue } = parse(mode.paper);
        sameColor(panel.backgroundColor, `rgba(${red}, ${green}, ${blue}, .75)`, "Navigation glass");
        check(panel.backdropFilter === "blur(8px)", "Navigation lost its blur");
      }
    },
    {
      id: "banner-paper", name: "Banner with a painted backdrop and a narrow decoration",
      markup: () => '<header class="masthead" data-target>Observatory</header>',
      verify: (sample, mode) => {
        const banner = find(sample);
        const paper = getComputedStyle(banner, "::after");
        sameColor(paper.backgroundColor, mode.paper, "Banner background");
        check(paper.backgroundImage === "none", "Banner retained its white fade");
        sameColor(getComputedStyle(banner, "::before").backgroundColor, "#fff", "Decoration");
      }
    },
    {
      id: "section-gradient-backdrop", name: "Section with a full-bleed gradient pseudo-element",
      markup: () => '<section class="sky-band" data-target><p>Almanac summary</p></section>',
      verify: (sample) => {
        const band = find(sample);
        check(getComputedStyle(band, "::before").backgroundImage === "none", "Section gradient pseudo-element stayed painted");
        readable(find(sample, "p"));
      }
    },
    {
      id: "masked-badge", name: "Empty masked badge with a generated gradient fill",
      markup: () => {
        const mask = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 16"><rect width="40" height="16" rx="4" fill="black"/></svg>');
        return `<span data-target role="img" aria-label="Beta" style="display:inline-block;width:40px;height:16px;background-image:linear-gradient(#fff,#eee);mask-image:url('${mask}')"></span>`;
      },
      verify: (sample) => {
        const badge = find(sample);
        check(css(badge, "background-image") === "none", "Masked badge kept its gradient");
        readable(badge, "background-color", background(badge.parentElement), 3);
      }
    },
    {
      id: "standalone-icon", name: "Standalone compact SVG icon using currentColor",
      markup: ({ ink }) => `<div class="feature-item"><svg width="36" height="36" viewBox="0 0 36 36" style="color:${ink}"><circle data-target cx="18" cy="18" r="12" fill="none" stroke="currentColor" stroke-width="2"/></svg></div>`,
      verify: (sample) => {
        readable(find(sample), "stroke", background(find(sample)), 3);
      }
    },
    {
      id: "disclosure-marks", name: "Summary disclosure bars drawn with pseudo-elements",
      markup: () => '<details><summary class="disclosure-row" data-target>Release notes</summary><p>Details</p></details>',
      verify: (sample) => {
        const row = find(sample);
        const bar = parse(getComputedStyle(row, "::before").backgroundColor);
        check(contrast(bar, background(row)) >= 3, "Disclosure icon bar disappeared");
      }
    },
    {
      id: "blend-caption", name: "Text with a clashing blend mode",
      markup: ({ ink }) => `<p data-target style="color:${ink};mix-blend-mode:${ink === "#e8e6e3" ? "plus-lighter" : "multiply"}">Footnote text</p>`,
      verify: (sample) => {
        const note = find(sample);
        check(css(note, "mix-blend-mode") === "normal", "Clashing blend mode was not reset");
        readable(note);
      }
    },
    {
      id: "page-canvas", name: "Page canvas",
      markup: () => "<p>The author’s page starts in the opposite appearance.</p>",
      verify: (_sample, mode) => {
        sameColor(css(document.documentElement, "background-color"), mode.paper, "Document canvas");
        sameColor(css(document.body, "background-color"), mode.paper, "Body canvas");
      }
    },
    {
      id: "prose", name: "Inherited article text",
      markup: () => "<article><p data-target>Training and evaluation</p></article>",
      verify: (sample) => readable(find(sample))
    },
    {
      id: "link", name: "Link on an elevated card",
      markup: ({ panel }) => `<section style="background:${panel}"><a href="#stage" data-target>Read the methodology</a></section>`,
      verify: (sample) => readable(find(sample))
    },
    {
      id: "article-links", name: "Resource links beside an article",
      markup: () => `<div style="display:grid;grid-template-columns:2fr 1fr;min-height:60vh">
        <article><p>Survey notes</p></article>
        <aside style="background:#a73859"><a data-target href="#stage">Index</a><br><a href="#suite">Maps</a></aside>
        </div>
        <section style="background:#a73859;width:33%;min-height:60vh"><a href="#suite">Offer</a></section>`,
      verify: (sample) => {
        const overlay = css(sample, "--rosewash-overlay");
        sameColor(css(find(sample, "aside"), "background-color"), overlay, "Side column");
        check(css(find(sample, "section"), "background-color") !== css(find(sample, "aside"), "background-color"),
          "Stacked card lost its accent");
        readable(find(sample));
      }
    },
    {
      id: "html-legend", name: "HTML legend with inline label color",
      markup: ({ ink }) => `<div class="fixture-legend"><span style="background:${series[0]};width:12px;height:12px"></span><p data-target style="color:${ink}">Baseline</p></div>`,
      verify: (sample) => readable(find(sample))
    },
    {
      id: "html-text-fill", name: "WebKit text fill without a gradient",
      markup: ({ ink }) => `<p data-target style="-webkit-text-fill-color:${ink}">Iteration time</p>`,
      verify: (sample) => readable(find(sample), "-webkit-text-fill-color")
    },
    {
      id: "gradient-text", name: "Gradient clipped to HTML text",
      markup: ({ ink }) => `<p data-target style="background-image:linear-gradient(${ink}, ${ink});background-clip:text;-webkit-text-fill-color:transparent">Training speed</p>`,
      verify: (sample) => readable(find(sample), "-webkit-text-fill-color")
    },
    {
      id: "svg-attribute", name: "SVG presentation fill",
      markup: ({ ink }) => svg(label(`data-target fill="${ink}"`, "Sampled tokens")),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-stylesheet", name: "SVG fill from a stylesheet",
      markup: () => svg(label('data-target class="fixture-css-fill"', "Elapsed time")),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-inline", name: "SVG inline important fill",
      markup: ({ ink }) => svg(label(`data-target style="fill:${ink} !important"`, "Peak throughput")),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-inherited", name: "SVG fill inherited from a group",
      markup: ({ ink }) => svg(`<g fill="${ink}">${label("data-target", "Early checkpoint")}</g>`),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-currentcolor", name: "SVG currentColor on a chart label",
      markup: ({ ink }) => svg(`<g style="color:${ink}">${label('data-target fill="currentColor"', "Median latency")}</g>`),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-variable", name: "SVG fill supplied by a CSS variable",
      markup: () => svg(label('data-target style="fill:var(--source-ink)"', "Final reward")),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-tspan", name: "SVG tspan overrides the parent fill",
      markup: ({ ink, paper }) => svg(`<text x="10" y="30" fill="${paper}"><tspan data-target fill="${ink}">Scale by batch</tspan></text>`),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-textpath", name: "SVG text on a referenced path",
      markup: ({ ink }) => svg(`<defs><path id="label-guide" d="M10 30 H190"/></defs><text><textPath data-target href="#label-guide" fill="${ink}">Step duration</textPath></text>`),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-stroke-text", name: "SVG stroke-only lettering",
      markup: ({ ink }) => svg(label(`data-target fill="none" stroke="${ink}" stroke-width=".8" paint-order="stroke"`, "Variance range")),
      verify: (sample) => {
        const target = find(sample);
        check(css(target, "fill") === "none", "Outline text gained a fill");
        readable(target, "stroke");
      }
    },
    {
      id: "svg-label-halo", name: "Line chart with a halo behind the label",
      markup: ({ ink, paper }) => svg(`<path d="M0 24H200" stroke="${series[0]}"/>
        ${label(`data-target fill="${ink}" stroke="${paper}" stroke-width="5" paint-order="stroke fill"`, "Daily average")}`),
      verify: (sample, mode) => {
        const target = find(sample);
        sameColor(css(target, "stroke"), mode.paper, "Label halo");
        svgLabel(target);
      }
    },
    {
      id: "svg-rect-surface", name: "Legend over its own SVG rect",
      markup: ({ ink, paper }) => svg(`<rect data-panel x="4" y="5" width="170" height="42" rx="4" fill="${paper}"/><g>${label(`data-target fill="${ink}"`, "Samples by worker")}</g>`),
      verify: (sample) => {
        const panelFill = parse(css(find(sample, "[data-panel]"), "fill"));
        check(panelFill?.alpha === 1, "The legend lost its opaque rect");
        svgLabel(find(sample), solid(panelFill));
      }
    },
    {
      id: "svg-inset-paper", name: "Inset plot with an external axis label",
      markup: () => svg(`<g><rect data-paper x="20" y="2" width="174" height="36" fill="#fff"/>
        <line data-guide x1="20" y1="18" x2="194" y2="18" stroke="#ccc"/>
        <circle data-point cx="70" cy="18" r="3" fill="#367ba8"/></g>
        <text data-target x="20" y="52" fill="#333">Elapsed time</text>`),
      verify: (sample, mode) => {
        sameColor(css(find(sample, "[data-paper]"), "fill"), mode.paper, "Inset background");
        const guide = parse(css(find(sample, "[data-guide]"), "stroke"));
        const ratio = contrast(guide, parse(mode.paper));
        check(ratio > 1.3 && ratio < 2, "Grid should remain visible and subtle");
        sameColor(css(find(sample, "[data-point]"), "fill"), "#367ba8", "Data point");
        svgLabel(find(sample));
      }
    },
    {
      id: "svg-scaled-paper", name: "Scaled plot with a shaded interval",
      markup: () => svg(`<rect data-paper width="200" height="55" fill="#fff"/>
        <path data-guide d="M5 50H185" stroke="#cbd1da"/>
        <rect data-band x="5" y="5" width="180" height="42" fill="#3977ab" fill-opacity=".8"/>
        ${label('data-target fill="#fff"', "Prediction interval")}`, 'style="width:200.25px"'),
      verify: (sample, mode) => {
        sameColor(css(find(sample, "[data-paper]"), "fill"), mode.paper, "Plot background");
        const guide = parse(css(find(sample, "[data-guide]"), "stroke"));
        const ratio = contrast(guide, parse(mode.paper));
        check(ratio > 1.3 && ratio < 2, "Guide lost its subtle contrast");
        const band = find(sample, "[data-band]");
        sameColor(css(band, "fill"), "#3977ab", "Interval shading");
        check(Number(css(band, "fill-opacity")) === 0.8, "Interval opacity changed");
        svgLabel(find(sample), blend({ ...parse("#3977ab"), alpha: 0.8 }, parse(mode.paper)));
      }
    },
    {
      id: "svg-local-cells", name: "Shaded cells on a transparent timetable",
      markup: () => svg(`<g><rect x="4" y="4" width="90" height="44" fill="#fff"/>
        <rect x="100" y="4" width="90" height="44" fill="#ccc"/>
        <rect x="144" y="4" width="46" height="44" fill="#aaa"/></g>
        <text data-target x="148" y="30" fill="#fff">Fri</text>`),
      verify: (sample, mode) => {
        if (mode.appearance === "light") {
          sample.querySelectorAll("rect").forEach((cell) =>
            sameColor(css(cell, "fill"), cell.getAttribute("fill"), "Cell shade"));
        }
        svgLabel(find(sample), parse(css(find(sample, "rect:last-child"), "fill")));
      }
    },
    {
      id: "svg-diagram-paint", name: "Route map with muted stops and outlined markers",
      markup: (_, mode) => `<div style="background:${mode.paper}">${svg(`
        <g opacity=".8"><path fill="#fff" stroke="#ccc" d="M8 6h26v18H8z"/>
          <circle cx="20" cy="14" r="3" fill="#ddd"/>
          <line x1="35" x2="80" y1="14" y2="14" stroke="#aaa"/>
          <ellipse cx="90" cy="14" rx="8" ry="5" fill="#f3d7cc"/>
          <polygon points="110,5 120,20 100,20" fill="#222"/>
          <polyline points="130,8 140,14 150,8" stroke="#444" fill="none"/></g>
        <text data-target x="10" y="48" fill="#999">Transfer</text>`)}</div>`,
      verify: (sample) => {
        for (const mark of sample.querySelectorAll("g > *")) {
          for (const property of ["fill", "stroke"]) {
            const value = mark.getAttribute(property);
            if (value && value !== "none") sameColor(css(mark, property), value, mark.localName);
          }
        }
        svgLabel(find(sample));
      }
    },
    {
      id: "svg-legend", name: "Compact two-tone symbols in a map key",
      markup: (_, mode) => `<div style="background:${mode.paper}">
        <figure><svg width="14" height="14"><circle r="6" cx="7" cy="7" fill="#ddd"/></svg>Low</figure>
        <svg width="24" height="24"><circle cx="12" cy="12" r="10" fill="#222"/>
          <path d="M6 12h12" stroke="#fff" stroke-width="3"/></svg>
        <svg width="24" height="24"><rect x="2" y="2" width="20" height="20" fill="#fff" stroke="#444"/></svg>
      </div>`,
      verify: (sample) => {
        sameColor(css(find(sample, "figure circle"), "fill"), "#ddd", "Legend swatch");
        sameColor(css(find(sample, "div > svg > circle"), "fill"), "#222", "Symbol base");
        sameColor(css(find(sample, "path"), "stroke"), "#fff", "Inset stripe");
        sameColor(css(find(sample, "rect"), "fill"), "#fff", "Marker fill");
        sameColor(css(find(sample, "rect"), "stroke"), "#444", "Marker outline");
      }
    },
    {
      id: "svg-css-surface", name: "Chart with an opaque CSS backdrop",
      markup: ({ ink, paper }) => svg(label(`data-target fill="${ink}"`, "Policy drift"), `style="background-color:${paper}"`),
      verify: (sample) => svgLabel(find(sample))
    },
    {
      id: "svg-grid-opacity", name: "Subtle grid in a transparent chart",
      markup: ({ ink }) => svg(`<path data-grid d="M5 40H195" stroke="${ink}" stroke-opacity=".15"/>${label(`data-target fill="${ink}"`, "Training step")}`),
      verify: (sample) => {
        svgLabel(find(sample));
        check(Number(css(find(sample, "[data-grid]"), "stroke-opacity")) === 0.15, "The decorative grid gained opacity");
      }
    },
    {
      id: "svg-gradient", name: "Data ramp using an SVG gradient",
      markup: ({ ink }) => svg(`<defs><linearGradient id="fixture-ramp"><stop stop-color="${series[0]}"/><stop offset="1" stop-color="${series[1]}"/></linearGradient></defs><rect data-ramp x="12" y="42" width="145" height="8" fill="url(#fixture-ramp)"/>${label(`data-target fill="${ink}"`, "Low to high")}`),
      verify: (sample) => {
        svgLabel(find(sample));
        check(css(find(sample, "[data-ramp]"), "fill").includes("#fixture-ramp"), "The data ramp lost its gradient");
        sample.querySelectorAll("stop").forEach((stop, index) => sameColor(css(stop, "stop-color"), series[index], "Gradient stop"));
      }
    },
    {
      id: "svg-series", name: "Distinct readable chart data colors",
      markup: ({ ink }) => svg(`<path data-series d="M10 48 L45 40 L60 44 L85 41" stroke="${series[0]}" fill="none" stroke-width="2"/><circle data-series cx="105" cy="43" r="4" fill="${series[1]}"/>${label(`data-target fill="${ink}"`, "Dataset comparison")}`),
      verify: (sample) => {
        svgLabel(find(sample));
        sample.querySelectorAll("[data-series]").forEach((mark, index) => {
          const property = index === 0 ? "stroke" : "fill";
          sameColor(css(mark, property), series[index], "Readable series paint");
          readable(mark, property, background(mark), 3);
        });
      }
    },
    {
      id: "svg-unreadable-axis", name: "Axis line and tick label against the new canvas",
      markup: ({ ink }) => svg(`<path data-axis d="M10 42H190" stroke="${ink}" fill="none" stroke-width="2"/>${label(`data-target fill="${ink}"`, "2,000 steps")}`),
      verify: (sample) => {
        svgLabel(find(sample));
        const axis = find(sample, "[data-axis]");
        readable(axis, "stroke", background(axis), 3);
        check(css(axis, "fill") === "none", "A stroke-only axis gained a fill");
      }
    },
    {
      id: "svg-illustration", name: "Standalone SVG illustration colors",
      markup: () => svg(`<path data-target fill="${series[0]}" d="M0 0h40v40H0z"/>`, 'role="img" aria-label="Color swatch"'),
      verify: (sample) => sameColor(css(find(sample), "fill"), series[0], "Illustration fill")
    },
    {
      id: "vector-mark", name: "Monochrome logo and multicolor artwork",
      markup: ({ ink }) => {
        const mark = `<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><circle cx="24" cy="24" r="18" fill="${ink}"/></svg>`;
        const badge = `<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">
          <path fill="white" d="M2 2h20v20H2z"/><path fill="#ddd" d="M22 2h6v20h-6z"/></svg>`;
        return `<a href="#sample"><img data-target alt="Emblem" src="data:image/svg+xml,${encodeURIComponent(mark)}">
          <img data-art alt="Palette" src="${externalImage}"></a>
          <ul><li><img data-icon alt="" src="data:image/svg+xml,${encodeURIComponent(badge)}">
          <button>Details</button></li></ul>`;
      },
      verify: async (sample) => {
        const mark = find(sample);
        const icon = find(sample, "[data-icon]");
        await Promise.all([mark.decode(), icon.decode()]);
        check((css(icon, "filter") !== "none") === (background(icon).red > 128), "List icon contrast");
        check(css(mark, "filter") !== "none", "The monochrome logo disappeared into the page");
        check(css(find(sample, "[data-art]"), "filter") === "none", "A multicolor image was filtered");
      }
    },
    {
      id: "light-effect", name: "Transparent decorative gradient behind an action",
      markup: ({ ink, paper }) => `<div style="position:relative">
        <aside data-light style="position:fixed;inset:0;pointer-events:none;background:radial-gradient(transparent 50%,#0001)"></aside>
        <div data-light style="position:absolute;inset:0;pointer-events:none;background:radial-gradient(#4488ff22,transparent)"></div>
        <a data-target href="#example" style="--primary:${ink};--primary-foreground:${paper};background:var(--primary);color:var(--primary-foreground)">Explore</a>
        <button data-other style="background:${paper};color:${ink}">Cancel</button></div>`,
      verify: (sample) => {
        for (const light of sample.querySelectorAll("[data-light]")) {
          check(css(light, "background-image").startsWith("radial-gradient("), "Gradient was flattened");
          check(parse(css(light, "background-color")).alpha === 0, "Gradient gained an opaque background");
        }
        const action = find(sample);
        readable(action);
        check(contrast(background(action), background(sample)) >= 3, "Primary action lost its emphasis");
        readable(find(sample, "[data-other]"));
      }
    },
    {
      id: "external-svg", name: "SVG used as a separate image",
      markup: () => `<img data-target width="128" height="54" alt="Two color swatches" src="${externalImage}">`,
      verify: async (sample) => {
        const image = find(sample);
        await image.decode();
        check(image.getAttribute("src") === externalImage, "The image source changed");
        check(css(image, "filter") === "none", "The media colors were filtered");
      }
    },
    {
      id: "canvas-pixels", name: "Small transparent canvas with a data mark",
      markup: () => '<canvas data-target width="128" height="54" aria-label="Data color swatch"></canvas>',
      setup: (sample) => {
        const context = find(sample).getContext("2d");
        context.fillStyle = series[0];
        context.fillRect(8, 8, 32, 12);
      },
      verify: (sample) => {
        const canvas = find(sample);
        const actual = canvas.getContext("2d").getImageData(10, 10, 1, 1).data;
        const { red, green, blue } = parse(series[0]);
        check(String(actual) === String([red, green, blue, 255]), "Canvas data paint changed");
        check(css(canvas, "filter") === "none", "A small chart received an image filter");
      }
    },
    {
      id: "html-media-background", name: "HTML legend outside a CSS image backdrop",
      markup: ({ ink }) => `<figure><div data-art style="height:28px;background-image:${artBackground}"></div><figcaption data-target style="color:${ink}">Figure legend on page paper</figcaption></figure>`,
      verify: (sample) => {
        const art = find(sample, "[data-art]");
        check(css(art, "background-image").includes(externalImage), "The image layer changed");
        readable(find(sample));
      }
    }
  ];

  function nextFrame() {
    return new Promise((resolve) => requestAnimationFrame(resolve));
  }

  document.addEventListener("DOMContentLoaded", async () => {
    const stage = document.querySelector("#stage");
    const summary = document.querySelector("#summary");
    const show = new URLSearchParams(location.search).get("show") || "plain-light";
    const orderedModes = [...modes.filter((mode) => mode.id !== show), ...modes.filter((mode) => mode.id === show)];
    const results = window.rosewashReadingResults = { ready: false, total: cases.length * modes.length, passed: 0, failed: 0, cases: [] };
    let engine;

    for (const mode of orderedModes) {
      engine?.clear();
      // Recreate author markup in the opposite appearance for each mode so there is a conversion to verify.
      const source = mode.appearance === "light"
        ? { paper: "#0b0a0e", ink: "#e8e6e3", panel: "#24232a" }
        : { paper: "#fdfdfd", ink: "#252228", panel: "#e6e5e8" };
      document.documentElement.style.setProperty("--source-paper", source.paper);
      document.documentElement.style.setProperty("--source-ink", source.ink);
      stage.innerHTML = cases.map((test) => `<section class="sample" id="${test.id}"><h2>${test.name}</h2>${test.markup(source, mode)}</section>`).join("");
      const samples = Array.from(stage.children);
      cases.forEach((test, index) => test.setup?.(samples[index]));
      // Let the new author document lay out before reading SVG label bounds.
      await nextFrame();
      engine = window.RosewashCore.createEngine({ document, window });
      engine.apply({
        appearance: mode.appearance,
        presetLight: mode.appearance === "light" ? mode.preset : "rose-pine",
        presetDark: mode.appearance === "dark" ? mode.preset : "rose-pine"
      });
      // The content script also refreshes computed styles once a page finishes loading.
      engine.refresh();
      const lastLabel = find(samples.at(-1));
      for (let frame = 0; frame < 120 && !lastLabel.hasAttribute("data-rosewash-tinted"); frame++) {
        await nextFrame();
      }

      for (const [index, test] of cases.entries()) {
        const entry = { mode: mode.id, id: test.id, name: test.name };
        try {
          await test.verify(samples[index], mode);
          entry.pass = true;
          results.passed++;
        } catch (error) {
          entry.pass = false;
          entry.detail = error.message;
          samples[index].dataset.result = "failed";
          results.failed++;
        }
        results.cases.push(entry);
      }
    }

    results.ready = true;
    document.body.dataset.fixtureReady = "true";
    summary.textContent = `${results.passed} of ${results.total} checks passed. Showing ${orderedModes.at(-1).id}.`;
  });
})();
