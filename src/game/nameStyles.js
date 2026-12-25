// Name styles from the shop: how your name looks on Status, on your friend page and in your friends' lists.
// Pure data; components/NameText.js draws it.
//
// v2 (Dec 25, Edward: "it looks too AI"). The first set was glow + gradient + sparkles on everything: purple-to-blue
// gradient text, neon glows and aurora light are exactly what AI-made design defaults to. These follow a few rules:
//   1. One idea per style, taken from something real: a print technique (riso, a hard offset shadow, a stamp),
//      a material (gold leaf, ice), or the System windows from the manhwa itself (a blue window with white text;
//      black with yellow for the Shadow Monarch; gold for the last form).
//   2. Colour for dark screens: off-white instead of pure white, colours a bit lighter and less saturated, and one
//      accent per style (dark background 60 %, the letters 30 %, one accent 10 %).
//   3. No purple-to-blue gradients, no neon glow, no sparkles. Metal only where it's metal: a short palette and one
//      bright line, the way light really sits on gold.
//   4. One motion per style, a physical one: a window opening and typing, a stamp pressing, two inks drifting out of
//      register, a light passing over gold. Lists stay still; only your own name on Status (and a friend's page) moves.
// Colours: Solo Leveling's windows, traditional Japanese colours (shu vermilion, ai indigo, sumi ink, sakura, kinari
// off-white, yamabuki yellow), real riso inks (Medium Blue #3255A4, Fluorescent Pink #FF48B0).
//
// A style can have:
//   fill: the letters' colour; stops: [[from 0–1, colour], …] hard-edged bands top → bottom (metal, ice, a split); each runs to the next;
//   glow: { color, r } a tight glow (only Glow keeps one); shadow: { color, x, y } a hard offset copy behind;
//   plate: { kind: window | black | paper, … } a panel the name sits in; seal: { char, bg, color } a hanko after it;
//   misprint: { color, x, y } a second ink, out of register; sheen: { every } light passing over metal;
//   rules: { color } thin lines above and below; slip: { color } slices that slip sideways now and then;
//   typeIn: the name types itself in; sink: the name sinks into the dark a little now and then (the Monarch);
//   crackle: the shadow lights up for a moment now and then (far-off lightning); particles: { kind, color, n }; tap: what a tap does.
// Old ids stay valid. Retired ones aren't sold any more, but whoever has one keeps it.

export const NAME_TIERS = ["common", "rare", "legendary"];
export const NAME_PRICES = { common: 100, rare: 300, legendary: 800 };

const OFF_WHITE = "#ECEAE4"; // kinari-like: white without the glare
const SHU = "#D9583A"; // vermilion, a little softer for a dark screen
const AI = "#3D5F86"; // indigo, lifted so it reads on black
const YAMABUKI = "#EDC152"; // the Shadow Monarch's yellow, softened
const GOLD = [[0, "#F2E2B0"], [0.44, "#FFF7DE"], [0.52, "#C99A47"]];

export const NAME_STYLES = {
  none: { name: "Plain", tier: "common" },
  glow: { name: "Glow", tier: "common", fill: "#E6EFFC", glow: { color: "#6F9BD6", r: 0.2 } },
  shadow: { name: "Shadow", tier: "common", fill: OFF_WHITE, shadow: { color: AI, x: 0.07, y: 0.07 } },
  frost: { name: "Frost", tier: "common", stops: [[0, "#FFFFFF"], [0.36, "#C9E4EE"]], shadow: { color: "#2F5568", x: 0, y: 0.05 } },
  flame: { name: "Flame", tier: "common", stops: [[0, "#F3BE62"], [0.5, "#E06A45"]], shadow: { color: "#3D1408", x: 0, y: 0.05 } },
  gold: { name: "Gold", tier: "common", stops: GOLD, shadow: { color: "#3E2A0C", x: 0, y: 0.05 } },
  blood: { name: "Crimson", tier: "common", retired: true, fill: "#D9505E", shadow: { color: "#3B0B12", x: 0.06, y: 0.06 } },

  mana: { name: "System", tier: "rare", fill: "#EEF4FF", plate: { kind: "window" }, typeIn: true, tap: "type" },
  holo: { name: "Riso", tier: "rare", fill: "#3255A4", plate: { kind: "paper", color: "#E9E0CC", edge: "#D2C5AB" }, misprint: { color: "#FF48B0", x: 0.07, y: 0.05 }, tap: "snap" },
  hanko: { name: "Hanko", tier: "rare", fill: OFF_WHITE, seal: { char: "道", bg: SHU, color: "#F6EFE4" }, tap: "stamp" },
  sakura: { name: "Sakura", tier: "rare", fill: "#F7DADF", shadow: { color: "#8C3A55", x: 0.05, y: 0.05 }, particles: { kind: "petals", color: "#F4C3CE", n: 4 }, tap: "petals" },
  glitch: { name: "Error", tier: "rare", fill: OFF_WHITE, slip: { color: "#E5484D" }, tap: "glitch" },
  inferno: { name: "Ember", tier: "rare", retired: true, stops: [[0, "#F3BE62"], [0.5, "#E06A45"]], particles: { kind: "embers", color: "#F0A25A", n: 6 }, tap: "embers" },
  glacier: { name: "Ice", tier: "rare", retired: true, stops: [[0, "#FFFFFF"], [0.36, "#C9E4EE"]], particles: { kind: "snow", color: "#EAF6FA", n: 6 }, tap: "snow" },

  monarch: { name: "Shadow Monarch", tier: "legendary", fill: YAMABUKI, plate: { kind: "black", color: YAMABUKI }, sink: true, tap: "rise" },
  sovereign: { name: "Sovereign", tier: "legendary", stops: GOLD, shadow: { color: "#3E2A0C", x: 0, y: 0.05 }, rules: { color: "#D9B45E" }, sheen: { every: 5200 }, tap: "gild" },
  thunder: { name: "Thunder", tier: "legendary", fill: "#F3F6FC", shadow: { color: "#4F7FD9", x: 0, y: 0.09 }, crackle: true, tap: "bolt" },
};

export const NAME_IDS = Object.keys(NAME_STYLES);
// What the shop sells: everything but the retired ones (unless you own one).
export const shopNames = (owned = []) => NAME_IDS.filter((id) => !NAME_STYLES[id].retired || owned.includes(id));
export const nameStyleOf = (id) => NAME_STYLES[id] ?? NAME_STYLES.none;
export const namePrice = (id) => (id === "none" || !NAME_STYLES[id] ? 0 : NAME_PRICES[NAME_STYLES[id].tier] ?? NAME_PRICES.common);
// Moves at all (the rare and legendary ones): only these get a motion and a tap.
export const nameMoves = (id) => {
  const s = NAME_STYLES[id];
  return !!(s && (s.typeIn || s.misprint || s.sheen || s.slip || s.sink || s.crackle || s.particles || s.seal || s.tap));
};

// Hard-edged bands: the colour of each of n slices (top → bottom) from stops [[from, colour], …].
export function stepSlices(stops, n = 12) {
  if (!Array.isArray(stops) || !stops.length) return [];
  return Array.from({ length: n }, (_, i) => {
    const p = (i + 0.5) / n;
    let c = stops[0][1];
    for (const [at, col] of stops) if (at <= p) c = col;
    return c;
  });
}
// The same stops as crisp bands: [{ from, to, color }] (0–1, top → bottom), touching bands of one colour merged.
export function stopBands(stops) {
  if (!Array.isArray(stops) || !stops.length) return [];
  const out = [];
  stops.forEach(([at, col], i) => {
    const to = i + 1 < stops.length ? stops[i + 1][0] : 1;
    if (to <= at) return;
    const last = out[out.length - 1];
    if (last && last.color === col && Math.abs(last.to - at) < 1e-9) last.to = to;
    else out.push({ from: at, to, color: col });
  });
  return out;
}
// Smooth bands (kept for anything that wants a soft gradient).
export function bandSlices(bands, n = 8) {
  if (!Array.isArray(bands) || !bands.length) return [];
  if (bands.length === 1) return [bands[0]];
  return Array.from({ length: n }, (_, i) => {
    const pos = (i / (n - 1)) * (bands.length - 1);
    const a = Math.floor(pos);
    const b = Math.min(bands.length - 1, a + 1);
    return mix(bands[a], bands[b], pos - a);
  });
}
// Mix two #RRGGBB colours (t = 0 → a, 1 → b).
export function mix(a, b, t) {
  const pa = hex(a);
  const pb = hex(b);
  const c = pa.map((v, i) => Math.round(v + (pb[i] - v) * t));
  return `#${c.map((v) => v.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}
const hex = (s) => {
  const h = String(s).replace("#", "");
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16) || 0);
};
// Relative luminance and contrast (WCAG), to check every style's letters stay readable on the dark screen.
export function luminance(c) {
  const [r, g, b] = hex(c).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export const contrast = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
