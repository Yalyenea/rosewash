import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync, statSync } from "node:fs";
import { fileURLToPath } from "node:url";
import "../src/content/core.js";
import { messages } from "../website/content.js";
import { contrastRatio, websiteColors } from "../website/colors.js";
import { palettes } from "../website/palettes.js";

const siteRoot = new URL("../website/", import.meta.url);
const publicRoot = new URL("https://rosewash.yfff.me/");
const visited = new Set();

function checkAsset(reference, parent = publicRoot) {
  const url = new URL(reference, parent);
  if (url.origin !== publicRoot.origin || visited.has(url.pathname)) return;
  visited.add(url.pathname);
  const file = new URL("." + url.pathname, siteRoot);
  assert.ok(statSync(file).isFile(), `Missing website asset ${url.pathname}`);

  // Follow the same static references a browser loads, including lazy gallery
  // images and the social preview fetched by link unfurlers.
  let pattern;
  if (url.pathname.endsWith(".html")) {
    pattern = /\b(?:src|href|poster|data-src|data-zoom-src)="([^"#]+)"|<meta [^>]*(?:property="og:image"|name="twitter:image")[^>]* content="([^"]+)"/g;
  } else if (url.pathname.endsWith(".css")) {
    pattern = /url\(["']?([^)"']+)["']?\)/g;
  } else if (url.pathname.endsWith(".js")) {
    execFileSync(process.execPath, ["--check", fileURLToPath(file)]);
    pattern = /\bimport\s+(?:[^;"']*?\s+from\s+)?["']([^"']+)["']/g;
  } else return;
  for (const match of readFileSync(file, "utf8").matchAll(pattern)) {
    const next = new URL(match[1] || match[2], url);
    if (next.pathname !== "/") checkAsset(next.href);
  }
}

function translationKeys(dictionary, prefix = "") {
  return Object.entries(dictionary).flatMap(([key, value]) => {
    const path = prefix + key;
    if (typeof value === "object") return translationKeys(value, path + ".");
    assert.ok(typeof value === "string" && value.trim(), `Empty translation at ${path}`);
    return [path];
  }).sort();
}

checkAsset("index.html");
const keys = translationKeys(messages.en);
assert.deepEqual(translationKeys(messages.zh), keys, "Website language keys differ");
const html = readFileSync(new URL("index.html", siteRoot), "utf8");
for (const [, key] of html.matchAll(/\b(?:data-i18n(?:-aria)?|data-alt)="([^"]+)"/g)) {
  assert.ok(keys.includes(key), `Missing translation for ${key}`);
}
const app = readFileSync(new URL("app.js", siteRoot), "utf8");
for (const [, id] of app.matchAll(/getElementById\("([^"]+)"\)/g)) {
  assert.ok(html.includes(`id="${id}"`), `Missing website element #${id}`);
}

const core = globalThis.RosewashCore;
let variants = 0;
for (const [id, palette] of Object.entries(palettes)) {
  for (const mode of ["light", "dark"]) {
    const tokens = palette[mode];
    if (!tokens) continue;
    const preset = core.PRESETS[id][mode];
    for (const key of ["base", "surface", "overlay", "text", "link", "muted"]) {
      assert.equal(tokens[key], preset[key], `Website token differs from extension: ${id}/${mode}/${key}`);
    }
    const colors = websiteColors(palette, mode);
    for (const ink of ["text", "sub", "link"]) {
      for (const paper of ["base", "surface", "overlay", "accentSoft"]) {
        const ratio = core.contrastRatio(core.parseColor(colors[ink]), core.parseColor(colors[paper]));
        assert.ok(ratio >= 4.5, `${id}/${mode}: ${ink} on ${paper} is ${ratio}:1`);
        assert.ok(Math.abs(contrastRatio(colors[ink], colors[paper]) - ratio) < 1e-10, "Displayed contrast differs from the extension");
      }
    }
    variants++;
  }
}
const initial = websiteColors(palettes["rose-pine"], "light");
for (const key of ["text", "link"]) {
  const ratio = contrastRatio(initial[key], initial.surface).toFixed(2);
  assert.ok(html.includes(`id="${key}-ratio">${ratio}:1</span>`), `Initial ${key} contrast should be ${ratio}:1`);
}
console.log(`Website checked: ${visited.size} assets, ${keys.length} bilingual strings, ${variants} palette variants.`);
