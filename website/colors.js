// The static site ships independently of the extension. Its checks compare these
// rendered sRGB colors and ratios with the extension's own contrast calculation.
function channels(hex) {
  return [1, 3, 5].map((start) => parseInt(hex.slice(start, start + 2), 16));
}

function hexColor(rgb) {
  return "#" + rgb.map((channel) => Math.round(channel).toString(16).padStart(2, "0")).join("");
}

function mix(base, ink, amount) {
  return base.map((channel, i) => channel + (ink[i] - channel) * amount);
}

function luminance(hex) {
  const [r, g, b] = channels(hex).map((channel) => {
    const v = channel / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrastRatio(first, second) {
  const a = luminance(first);
  const b = luminance(second);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

export function websiteColors(palette, mode) {
  const tokens = palette[mode];
  const [r, g, b, alpha] = tokens.accentSoft.match(/[\d.]+/g).map(Number);
  const accentSoft = hexColor(mix(channels(tokens.surface), [r, g, b], alpha));
  const surfaces = [tokens.base, tokens.surface, tokens.overlay, accentSoft];
  // The least contrasting paper bounds all lighter (or darker) site surfaces.
  const dark = mode === "dark";
  const sorted = surfaces.sort((a, b) => luminance(a) - luminance(b));
  const paper = dark ? sorted.at(-1) : sorted[0];
  const end = dark ? [255, 255, 255] : [0, 0, 0];
  function readable(ink) {
    const original = channels(ink);
    for (let step = 0; step <= 255; step++) {
      const candidate = hexColor(mix(original, end, step / 255));
      if (contrastRatio(candidate, paper) >= 4.5) return candidate;
    }
    throw new Error(`No readable ink for ${palette.label} (${mode})`);
  }
  const secondary = palette.label === "Rose Pine"
    ? (dark ? "#b4aec8" : "#716a80")
    : hexColor(mix(channels(tokens.base), channels(tokens.text), 0.8));
  return { ...tokens, accentSoft, text: readable(tokens.text), link: readable(tokens.link), sub: readable(secondary) };
}
