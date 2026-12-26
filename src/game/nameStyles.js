// Name styles from the shop: how your name looks on Status, on your friend page and in your friends' lists.
// Pure data; components/NameText.js draws it.
//
// v3 (Dec 25 night). v1 glowed but read as AI-made in the shop grid; v2 went flat (print, paper, a seal) and lost
// what Edward liked: colour and glow (his favourite was v1's glowing violet Shadow Monarch on Status). So v3 keeps
// the glow and does it like real light:
//   - Three layers of light around the letters: a tight bright glow, a softer halo and a wide bloom (how a neon
//     tube or a magic light looks: a pale hot core, then colour spreading out).
//   - Real colour: one clear colour per style, rich on a dark screen.
//   - Reactive: press and hold your name and it charges up (brighter, wider); let go for a flare and a System
//     readout of your aura. A quick tap plays the style's own moment.
//   - It grows with you (`auraPower`): brighter as you clear today's main quests, a wider aura as your streak grows,
//     and once every main quest is done it blazes. Status shows yours; a friend's page shows theirs.
// Commons glow and react to a press but don't move by themselves; rare ones move; legendary ones have a big moment.
//
// A style can have:
//   fill: the letters' colour | bands: colours top → bottom (smooth, drawn in slices) | stops: crisp bands (metal)
//   glow: the tight glow colour · aura: the wide bloom colour
//   pulse: the bloom breathes · flicker: "flame" | "storm" | "neon" (a neon tube: it lights up flickering, buzzes)
//   shimmer: { every } a light sweep over the letters · glitch: red/cyan copies jump out and slices slip sideways
//   particles: { kind, color } embers | motes | snow | smoke | petals · plate: "window" (a System window)
//   seal: { char, bg, color } a hanko after the name · rules: { color } thin lines above and below
//   typeIn: the name types itself in · tint: "neon" (you pick the colour) | "stat" (your strongest attribute)
//   tap: what a tap does · burst: { kind, color, ring } what flies out on a tap or after a full charge
// Every id ever sold stays valid.

export const NAME_TIERS = ["common", "rare", "legendary"];
export const NAME_PRICES = { common: 100, rare: 300, legendary: 800 };

// Neon colours you can pick for the Neon style: [letters, glow, bloom], like the gases and coatings of real tubes.
export const NEON_COLORS = {
  pink: ["#FFE8F8", "#FF5FD2", "#C2188F"],
  blue: ["#EAF6FF", "#4FB6FF", "#1257D6"],
  green: ["#EAFFF1", "#4DFF95", "#0B9F4E"],
  red: ["#FFEAE5", "#FF5A3C", "#C2200C"],
  yellow: ["#FFFBE5", "#FFD84A", "#C98A00"],
  violet: ["#F3EBFF", "#AE80FF", "#5B1FD6"],
  white: ["#FFFFFF", "#E2E9FF", "#6F82C0"],
};
export const NEON_IDS = Object.keys(NEON_COLORS);
// Aura: the colour of your strongest attribute.
export const STAT_AURA = {
  STR: ["#FFEDE6", "#FF7A4D", "#C2300C"],
  AGI: ["#EBFFF2", "#56F0A0", "#0C9A55"],
  VIT: ["#FFF6E5", "#FFC24D", "#C27A06"],
  INT: ["#EAF4FF", "#62B8FF", "#1450D0"],
  WIL: ["#F2EBFF", "#B08CFF", "#5420C8"],
  CHA: ["#FFEAF4", "#FF7EC0", "#C21E72"],
};

const GOLD = [[0, "#FFF4D2"], [0.44, "#FFFBEA"], [0.52, "#E0B154"], [0.78, "#C9923A"]];

// Skin light: the name style "skin" takes the light of the skin you wear, so skin, buttons and name are one design.
// Per skin: the letters (fill | bands | stops), glow, bloom, and what fits that skin (its particles, a seal…).
export const SKIN_LIGHT = {
  system: { fill: "#F2F8FF", glow: "#8FD0FF", aura: "#2F7DFF", pulse: true },
  shadow: { fill: "#EEF2FA", glow: "#93A6D3", aura: "#3A4C8A" },
  frost: { fill: "#F0FCFD", glow: "#A3DDE6", aura: "#1C8CA5" },
  ember: { fill: "#FFF4EA", glow: "#F2B48A", aura: "#B8551F" },
  jade: { fill: "#EEFAF4", glow: "#93D4B4", aura: "#16815A" },
  mono: { fill: "#FFFFFF", glow: "#D0D0D0", aura: "#5A5F68" },
  redgate: { bands: ["#FFF0EC", "#FFC2B3", "#EE7A62", "#DD5A40"], glow: "#EE7A62", aura: "#A3261A", flicker: "flame", particles: { kind: "embers", color: "#F2A66A" }, tap: "burst", burst: { kind: "embers", color: "#F2A66A", ring: "#EE7A62" } },
  association: { stops: [[0, "#FFF7E2"], [0.5, "#F4E6C2"], [0.56, "#E2C277"]], glow: "#E2C277", aura: "#7A5A16", shimmer: { every: 4800 } },
  abyss: { fill: "#E3F7F4", glow: "#6FD2BF", aura: "#0F7368", pulse: true, particles: { kind: "motes", color: "#BDF2E8" } },
  sakura: { bands: ["#FFF3F6", "#F8D9E1", "#F0AFC1", "#E08AA3"], glow: "#F0AFC1", aura: "#B84A72", particles: { kind: "petals", color: "#F6CCD6" }, tap: "burst", burst: { kind: "petals", color: "#F6CCD6", ring: "#F0AFC1" } },
  snow: { fill: "#FFFFFF", glow: "#BFE3FF", aura: "#4C7FB8", particles: { kind: "snow", color: "#FFFFFF" }, tap: "burst", burst: { kind: "snow", color: "#FFFFFF", ring: "#BFE3FF" } },
  storm: { bands: ["#FFFFFF", "#E2ECFF", "#A6BDF2", "#7F98DC"], glow: "#A6BDF2", aura: "#2E4FA8", flicker: "storm", tap: "bolt", burst: { kind: "motes", color: "#E2ECFF", ring: "#A6BDF2" } },
  monarch: { bands: ["#FFF6DA", "#F7DE95", "#EDC152", "#D9A93A"], glow: "#EDC152", aura: "#8A6510", pulse: true, particles: { kind: "smoke", color: "#6B6760" }, tap: "rise", burst: { kind: "smoke", color: "#8A8578", ring: "#EDC152" } },
  sovereign: { stops: GOLD, glow: "#FFE08A", aura: "#A57414", shimmer: { every: 3600 }, rules: { color: "#E9C46A" }, particles: { kind: "motes", color: "#FFE9A8" }, tap: "gild", burst: { kind: "motes", color: "#FFF1B8", ring: "#F5D57A" } },
  sumi: { fill: "#F6F1E7", glow: "#E4DCCB", aura: "#9E3A22", seal: { char: "墨", bg: "#C8553A", color: "#F6EFE4" }, tap: "stamp" },
  aurora: { bands: ["#F0FFF9", "#BFEFD9", "#7FE0B5", "#5CC79C"], glow: "#7FE0B5", aura: "#1F7A5C", pulse: true },
};

export const NAME_STYLES = {
  none: { name: "Plain", tier: "common" },
  skin: { name: "Skin light", tier: "common", tint: "skin", free: true },
  glow: { name: "Glow", tier: "common", fill: "#F4F9FF", glow: "#8CC4FF", aura: "#2F6FE0" },
  shadow: { name: "Shadow", tier: "common", fill: "#F3EBFF", glow: "#A98BFF", aura: "#5A22D0" },
  frost: { name: "Frost", tier: "common", fill: "#F0FDFF", glow: "#6FE6F8", aura: "#1592B8" },
  flame: { name: "Flame", tier: "common", fill: "#FFF4E6", glow: "#FFA35C", aura: "#D9480F" },
  jade: { name: "Jade", tier: "common", fill: "#EEFFF6", glow: "#66EBA8", aura: "#0F8F5C" },
  gold: { name: "Gold", tier: "common", stops: GOLD, glow: "#F7C95A", aura: "#8A5A12" },
  blood: { name: "Crimson", tier: "common", bands: ["#FFE6E6", "#FF9E9E", "#F24E4E", "#D6343F"], glow: "#FF5A64", aura: "#8A0A16" },

  mana: { name: "System", tier: "rare", fill: "#F2F8FF", glow: "#8FD0FF", aura: "#2F7DFF", plate: "window", typeIn: true, pulse: true, tap: "type",
    burst: { kind: "motes", color: "#CFEAFF", ring: "#6FB6FF" } },
  holo: { name: "Neon", tier: "rare", tint: "neon", flicker: "neon", tap: "neon" },
  sakura: { name: "Sakura", tier: "rare", bands: ["#FFF3F8", "#FFD3E5", "#FFA9CC", "#EE77AB"], glow: "#FFA3C9", aura: "#C8397A",
    particles: { kind: "petals", color: "#FFB9D4" }, tap: "burst", burst: { kind: "petals", color: "#FFC6DC", ring: "#FF9EC6" } },
  inferno: { name: "Inferno", tier: "rare", bands: ["#FFF6C4", "#FFD866", "#FF9F3D", "#F2552C", "#DA3F22"], glow: "#FF8A3D", aura: "#C9300F", flicker: "flame",
    particles: { kind: "embers", color: "#FFB35C" }, tap: "burst", burst: { kind: "embers", color: "#FFC46B", ring: "#FF7A2F" } },
  glacier: { name: "Glacier", tier: "rare", bands: ["#FFFFFF", "#E2FCFF", "#AEEFFF", "#6FD3F2", "#4AB0DC"], glow: "#A6F2FF", aura: "#1C9CC9",
    shimmer: { every: 4200 }, particles: { kind: "snow", color: "#EAFDFF" }, tap: "burst", burst: { kind: "snow", color: "#E6FBFF", ring: "#8FE9F5" } },
  glitch: { name: "System Error", tier: "rare", fill: "#EAF4FF", glow: "#7CC4FF", aura: "#1F5FD0", glitch: true, tap: "glitch" },
  hanko: { name: "Hanko", tier: "rare", fill: "#F5EFE6", glow: "#F2B8A0", aura: "#8E2A16", seal: { char: "道", bg: "#D9583A", color: "#F6EFE4" }, tap: "stamp" },

  monarch: { name: "Shadow Monarch", tier: "legendary", bands: ["#F5EEFF", "#DCC6FF", "#B488FF", "#9563F5", "#7E4AEC"], glow: "#B48CFF", aura: "#4A12A8", pulse: true,
    particles: { kind: "smoke", color: "#8A4DFF" }, tap: "rise", burst: { kind: "smoke", color: "#A672FF", ring: "#8B55F0" } },
  sovereign: { name: "Sovereign", tier: "legendary", stops: GOLD, glow: "#FFE08A", aura: "#A57414", shimmer: { every: 3600 }, rules: { color: "#E9C46A" },
    particles: { kind: "motes", color: "#FFE9A8" }, tap: "gild", burst: { kind: "motes", color: "#FFF1B8", ring: "#F5D57A" } },
  thunder: { name: "Thunder", tier: "legendary", bands: ["#FFFFFF", "#E6F5FF", "#A8D8FF", "#5AA8FF", "#3A78E6"], glow: "#9FD8FF", aura: "#2459E0", flicker: "storm",
    tap: "bolt", burst: { kind: "motes", color: "#E2F4FF", ring: "#9FD8FF" } },
  aura: { name: "Aura", tier: "legendary", tint: "stat", pulse: true, grows: true, particles: { kind: "motes" }, tap: "burst", burst: { kind: "motes", ring: true } },
};

export const NAME_IDS = Object.keys(NAME_STYLES);
// What the shop sells (all of them; kept as a function so a style can be retired later without breaking owners).
export const shopNames = (owned = []) => NAME_IDS.filter((id) => !NAME_STYLES[id].retired || owned.includes(id));
export const nameStyleOf = (id) => NAME_STYLES[id] ?? NAME_STYLES.none;
export const namePrice = (id) => (id === "none" || !NAME_STYLES[id] || NAME_STYLES[id].free ? 0 : NAME_PRICES[NAME_STYLES[id].tier] ?? NAME_PRICES.common);
// Glows at all (everything but Plain): these react to a press.
export const nameGlows = (id) => !!NAME_STYLES[id] && id !== "none";
// Moves by itself: rare and legendary styles, and a skin light whose skin moves (particles, breathing, flicker).
export const nameMoves = (id, tint) => {
  if (!NAME_STYLES[id]) return false;
  if (NAME_STYLES[id].tint === "skin") { const l = SKIN_LIGHT[tint] ?? SKIN_LIGHT.system; return !!(l.particles || l.pulse || l.flicker || l.shimmer || l.tap); }
  return NAME_STYLES[id].tier !== "common";
};

// A style with its colours filled in: Neon takes the colour you picked, Aura the colour of your strongest attribute.
export function styleFor(id, tint) {
  const s = nameStyleOf(id);
  if (!s.tint) return s;
  if (s.tint === "skin") return { ...s, ...(SKIN_LIGHT[tint] ?? SKIN_LIGHT.system) };
  const set = s.tint === "neon" ? NEON_COLORS[tint] ?? NEON_COLORS.pink : STAT_AURA[tint] ?? STAT_AURA.INT;
  const [fill, glow, aura] = set;
  return { ...s, fill, glow, aura, particles: s.particles ? { ...s.particles, color: glow } : undefined, burst: s.burst ? { ...s.burst, color: fill, ring: glow } : undefined };
}
// Your strongest attribute (for Aura), from the attribute EXP.
export function topStat(statXp) {
  let best = "INT";
  let max = -1;
  for (const k of Object.keys(STAT_AURA)) { const v = Number(statXp?.[k] ?? 0); if (v > max) { max = v; best = k; } }
  return best;
}
// A player's name colour for their card: the Neon colour they picked, or their strongest attribute for Aura.
export function tintOf(player) {
  const s = NAME_STYLES[player?.nameEffect];
  if (s?.tint === "neon") return NEON_COLORS[player?.nameColor] ? player.nameColor : "pink";
  if (s?.tint === "stat") return topStat(player?.statXp);
  if (s?.tint === "skin") return SKIN_LIGHT[player?.skin] ? player.skin : "system";
  return null;
}

// The screen effect when every main quest is cleared (components/ScreenFx.js): the edges light up in the style's bloom
// colour and its marks cross the screen (dust for styles without their own); Thunder strikes once.
export const FX_KINDS = ["smoke", "petals", "snow", "embers", "motes", "sparkles"];
export function fxLook(effect, tint, accent = "#7FB2FF") {
  const s = styleFor(NAME_STYLES[effect] ? effect : "none", tint);
  const kind = s.particles?.kind ?? s.burst?.kind ?? "motes";
  return {
    edge: s.aura ?? s.glow ?? accent,
    mark: s.burst?.color ?? s.particles?.color ?? s.glow ?? accent,
    kind: FX_KINDS.includes(kind) ? kind : "motes",
    strike: s.tap === "bolt",
  };
}

// How strong your name glows: brighter with today's main quests (done / of), a wider aura with your streak
// (3, 7, 14, 30 days), and it blazes once every main quest is done. Level 1–6 for the System readout.
export const AURA_STREAKS = [3, 7, 14, 30];
export function auraPower({ done = 0, of = 0, streak = 0 } = {}) {
  const today = of > 0 ? Math.max(0, Math.min(1, done / of)) : 0;
  const tier = AURA_STREAKS.filter((n) => streak >= n).length;
  const cleared = of > 0 && done >= of;
  return { done, of, streak, today, tier, cleared, level: 1 + tier + (cleared ? 1 : 0), glow: 0.45 + 0.55 * today, size: 1 + tier * 0.16, nextStreak: AURA_STREAKS[tier] ?? null };
}
// The look in lists and shop chips (no player behind it): a good steady glow.
export const PREVIEW_POWER = { today: 0.8, tier: 1, cleared: false, level: 2, glow: 0.92, size: 1.1, nextStreak: 7 };
export const FULL_POWER = auraPower({ done: 3, of: 3, streak: 30 });

// Hard-edged bands from stops: [{ from, to, color }] (0–1, top → bottom), touching bands of one colour merged.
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
// Hard bands as n slice colours (top → bottom).
export function stepSlices(stops, n = 12) {
  if (!Array.isArray(stops) || !stops.length) return [];
  return Array.from({ length: n }, (_, i) => {
    const p = (i + 0.5) / n;
    let c = stops[0][1];
    for (const [at, col] of stops) if (at <= p) c = col;
    return c;
  });
}
// Smooth bands: the colour of each of n slices (more slices than colours = smoother).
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
