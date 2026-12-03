// Fold the extension's captured declarations into shared CSS rules so visitors
// can switch the six snapshots by changing one attribute per document.
import { createReadStream, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { extname } from "node:path";
import "../src/content/core.js";

const cache = new URL("../.tmp/bake-themes/", import.meta.url);
const snapshots = new URL("../website/snapshots/", import.meta.url);
const core = globalThis.RosewashCore;
const themes = ["light", "dark"].flatMap(mode =>
  core.listPresets(mode).filter(p => p[mode].tint !== false).map(p => p.id + "-" + mode)
);
const read = (dir, name) => readFileSync(new URL(name, dir), "utf8");

function intern(map, key) {
  if (!map.has(key)) map.set(key, map.size.toString(36));
  return map.get(key);
}

const home = read(snapshots, "../index.html");
const allSites = [...home.matchAll(/data-snapshot="\.\/snapshots\/([a-z0-9-]+)\.html"/g)].map(match => match[1]);
const siteOption = process.argv.find(arg => arg.startsWith("--site="));
const sites = siteOption ? [siteOption.slice("--site=".length)] : allSites;
if (sites.some(site => !allSites.includes(site))) throw new Error("Unknown snapshot: " + sites[0]);
function compile(site) {
  const samples = themes.map(theme => JSON.parse(read(cache, site + "_" + theme)));
  const colors = new Map();
  const groups = new Map();
  const groupForNode = new Map();
  const keys = new Set(samples.flatMap(Object.keys));

  // Many nodes share a color in every palette. Store that sequence only once,
  // even when it occurs on different nodes or different CSS properties.
  for (const id of keys) {
    const perTheme = samples.map(snapshot => snapshot[id] || {});
    const properties = [...new Set(perTheme.flatMap(Object.keys))].sort();
    const bindings = properties.map(property => {
      const values = perTheme.map(row => row[property] ?? null);
      return [property, intern(colors, JSON.stringify(values))];
    });
    groupForNode.set(id, intern(groups, JSON.stringify(bindings)));
  }

  const entries = [...colors].map(([values, id]) => [id, JSON.parse(values)]);
  const css = themes.map((theme, i) => {
    const declarations = entries.filter(([, values]) => values[i] !== null)
      .map(([id, values]) => "--pv-" + id + ":" + values[i]);
    return 'html[data-rosewash-theme="' + theme + '"]{' + declarations.join(";") + "}";
  });

  const valuesById = new Map(entries);
  for (const [signature, group] of groups) {
    const rules = new Map();
    for (const [property, color] of JSON.parse(signature)) {
      const values = valuesById.get(color);
      // A property overridden by only some themes must retain the page's
      // native declaration in all others, including the original preview.
      const condition = values.every(v => v !== null) ? "[data-rosewash-theme]"
        : ":is(" + themes.filter((_, i) => values[i] !== null)
          .map(theme => '[data-rosewash-theme="' + theme + '"]').join(",") + ")";
      if (!rules.has(condition)) rules.set(condition, []);
      rules.get(condition).push(property + ":var(--pv-" + color + ")!important");
    }
    for (const [condition, declarations] of rules) {
      const scope = 'html' + condition;
      // Original sites use ID and !important selectors. Match the priority of
      // the captured inline overrides without editing any original declaration.
      css.push(':is(' + scope + ',' + scope + ' *)[data-pv="' + group
        + '"]:not(#pv-a#pv-b#pv-c){' + declarations.join(";") + "}");
    }
  }

  const original = read(snapshots, site + ".html");
  const credits = original.match(/<!-- Offline snapshot[^]*?-->/)?.[0] || "";
  const html = read(cache, site + "_source")
    .replace(/ data-rw-index="(\d+)"/g, (_, id) =>
      groupForNode.has(id) ? ' data-pv="' + groupForNode.get(id) + '"' : "")
    .replace(/<link[^>]+href="[^"]*\.themes\.css"[^>]*>/g, "")
    .replace("</head>", '<link rel="stylesheet" href="' + site + '.themes.css"></head>')
    .replace(/<!doctype html>/i, "<!doctype html>\n" + credits);
  writeFileSync(new URL(site + ".html", snapshots), html);
  writeFileSync(new URL(site + ".themes.css", snapshots), css.join("\n") + "\n");
  console.log(site, groupForNode.size, "elements,", groups.size, "style groups,", colors.size, "color sequences");
}

// Run this script after changing a snapshot or the tint engine. Use --site=name
// to refresh one snapshot. Open its loopback URL in Ardia to capture the styles.
if (process.argv.includes("--from-cache")) {
  for (const site of sites) compile(site);
} else {
  mkdirSync(cache, { recursive: true });
  const siteRoot = new URL("../website/", import.meta.url);
  const mime = { ".html": "text/html;charset=utf-8", ".css": "text/css", ".svg": "image/svg+xml",
    ".js": "text/javascript", ".woff2": "font/woff2", ".woff": "font/woff", ".jpg": "image/jpeg", ".png": "image/png" };
  const server = createServer(async (req, res) => {
    try {
      const origin = "http://127.0.0.1:" + server.address().port;
      const pathname = new URL(req.url, origin).pathname;
      if (req.headers.host !== new URL(origin).host) return res.writeHead(403).end();
      if (req.method === "POST") {
        if (req.headers.origin !== origin) return res.writeHead(403).end();
        if (pathname === "/finish") {
          for (const site of sites) compile(site);
          res.end("Complete");
          server.close();
          return;
        }
        const [, action, site, key] = pathname.split("/");
        if (action !== "save" || !sites.includes(site) || !(key === "source" || themes.includes(key))) {
          return res.writeHead(404).end();
        }
        const chunks = [];
        for await (const chunk of req) chunks.push(chunk);
        writeFileSync(new URL(site + "_" + key, cache), Buffer.concat(chunks));
        return res.end();
      }
      if (pathname === "/sites") return res.end(JSON.stringify(sites));
      const file = pathname === "/" ? new URL("capture-snapshot-styles.html", import.meta.url)
        : pathname === "/core.js" ? new URL("../src/content/core.js", import.meta.url)
        : new URL("." + pathname, siteRoot);
      if (pathname !== "/" && pathname !== "/core.js" && !file.href.startsWith(siteRoot.href)) return res.writeHead(404).end();
      if (!statSync(file, { throwIfNoEntry: false })?.isFile()) return res.writeHead(404).end();
      res.setHeader("Content-Type", mime[extname(file.pathname)] || "application/octet-stream");
      createReadStream(file).pipe(res);
    } catch (error) {
      res.writeHead(500).end(error.message);
    }
  });
  server.listen(0, "127.0.0.1", () => console.log("Open in Ardia: http://127.0.0.1:" + server.address().port));
}
