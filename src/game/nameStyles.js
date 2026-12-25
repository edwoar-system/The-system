// Name styles from the shop (Dec 2026, Edward: "more glowy, more special, that you'd actually want it"): how your
// name looks on Status, on your friend page and in your friends' lists. Pure data; components/NameText.js draws it.
//
// A style can have:
//   fill: one colour for the letters, or bands: colours top → bottom (a metal or fire gradient, drawn in slices)
//   glow: a tight glow, aura: a wide glow behind it (both colours)
//   pulse: the aura breathes · flicker: the aura flickers like a flame ("storm" = calm, then a sudden flash)
//   shimmer: { every } a light sweep over the letters every few seconds
//   glitch: red and cyan copies jump out now and then (like the System glitching)
//   particles: { kind, color } around the letters: embers | sparkles | petals | smoke | motes | bolts | snow
//   burst: { kind, color, ring } what a tap on your name does (moving styles only)
// Common = colour and glow, they stand still. Rare = they move. Legendary = everything, and a tap does something big.
// Old ids (glow, shadow, frost, flame) stay, so names people bought before keep working.

export const NAME_TIERS = ["common", "rare", "legendary"];
export const NAME_PRICES = { common: 100, rare: 300, legendary: 800 };

export const NAME_STYLES = {
  none: { name: "Plain", tier: "common" },
  glow: { name: "Glow", tier: "common", fill: "#F2F8FF", glow: "#7CB6FF", aura: "#2F6FE0" },
  shadow: { name: "Shadow", tier: "common", fill: "#EFE6FF", glow: "#9B6BFF", aura: "#4B1FB8" },
  frost: { name: "Frost", tier: "common", fill: "#EAFDFF", glow: "#5FE0F5", aura: "#138FB0" },
  flame: { name: "Flame", tier: "common", fill: "#FFF2E4", glow: "#FF9A4D", aura: "#D2420F" },
  gold: { name: "Gold", tier: "common", bands: ["#FFF7D6", "#FFE7A0", "#F2C960", "#C99633", "#E7BC5A"], glow: "#F5C451", aura: "#7A4E0E" },
  blood: { name: "Crimson", tier: "common", bands: ["#FFE1E1", "#FF8F8F", "#E83A3A", "#A3121C"], glow: "#FF4D4D", aura: "#7A0610" },

  mana: { name: "Mana", tier: "rare", fill: "#F4FAFF", glow: "#8FD0FF", aura: "#2F7DFF", pulse: true,
    particles: { kind: "sparkles", color: "#CFEAFF" }, burst: { kind: "sparkles", color: "#BFE3FF", ring: "#6FB6FF" } },
  holo: { name: "Holo", tier: "rare", bands: ["#FFFFFF", "#E4ECF5", "#B9C6D6", "#8E9DB2", "#C7D2E0"], glow: "#D6E8FF", aura: "#5A7CA8",
    shimmer: { every: 2400 }, burst: { kind: "sparkles", color: "#FFFFFF", ring: "#D6E8FF" } },
  inferno: { name: "Inferno", tier: "rare", bands: ["#FFF6C4", "#FFD866", "#FF9F3D", "#F2552C", "#B8241A"], glow: "#FF8A3D", aura: "#C9300F", flicker: true,
    particles: { kind: "embers", color: "#FFB35C" }, burst: { kind: "embers", color: "#FFC46B", ring: "#FF7A2F" } },
  glacier: { name: "Glacier", tier: "rare", bands: ["#FFFFFF", "#E2FCFF", "#AEEFFF", "#6FD3F2", "#3FA8D6"], glow: "#A6F2FF", aura: "#1C9CC9",
    shimmer: { every: 4200 }, particles: { kind: "snow", color: "#EAFDFF" }, burst: { kind: "shards", color: "#D8FAFF", ring: "#8FE9F5" } },
  sakura: { name: "Sakura", tier: "rare", bands: ["#FFF3F8", "#FFD3E5", "#FFA9CC", "#EE77AB"], glow: "#FFA3C9", aura: "#C8397A",
    particles: { kind: "petals", color: "#FFB9D4" }, burst: { kind: "petals", color: "#FFC6DC", ring: "#FF9EC6" } },
  glitch: { name: "System Error", tier: "rare", fill: "#EAF4FF", glow: "#7CC4FF", aura: "#1F5FD0", glitch: true,
    burst: { kind: "glitch", color: "#7CC4FF", ring: "#FF3B5C" } },

  monarch: { name: "Shadow Monarch", tier: "legendary", bands: ["#F5EEFF", "#D6BEFF", "#A672FF", "#6A2FE0", "#3D148C"], glow: "#B48CFF", aura: "#4A12A8", pulse: true,
    particles: { kind: "smoke", color: "#8A4DFF" }, burst: { kind: "smoke", color: "#A672FF", ring: "#7B45E8", big: true } },
  sovereign: { name: "Sovereign", tier: "legendary", bands: ["#FFFDF0", "#FFEDB0", "#F5D57A", "#D3A640", "#9C7020", "#E9C46A"], glow: "#FFE08A", aura: "#A57414",
    shimmer: { every: 2800 }, particles: { kind: "motes", color: "#FFE9A8" }, burst: { kind: "motes", color: "#FFF1B8", ring: "#F5D57A", big: true } },
  thunder: { name: "Thunder", tier: "legendary", bands: ["#FFFFFF", "#E6F5FF", "#A8D8FF", "#5AA8FF", "#2D6BE0"], glow: "#9FD8FF", aura: "#2459E0", flicker: "storm",
    particles: { kind: "bolts", color: "#E2F4FF" }, burst: { kind: "bolts", color: "#FFFFFF", ring: "#9FD8FF", big: true } },
};

export const NAME_IDS = Object.keys(NAME_STYLES);
export const nameStyleOf = (id) => NAME_STYLES[id] ?? NAME_STYLES.none;
export const namePrice = (id) => (id === "none" || !NAME_STYLES[id] ? 0 : NAME_PRICES[NAME_STYLES[id].tier] ?? NAME_PRICES.common);
// Moves at all (rare and legendary): only these get particles, the shimmer and a tap.
export const nameMoves = (id) => {
  const s = NAME_STYLES[id];
  return !!(s && (s.pulse || s.flicker || s.shimmer || s.glitch || s.particles));
};
// Slices of a gradient: the band each slice gets, top → bottom (more slices than colours = smoother).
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
