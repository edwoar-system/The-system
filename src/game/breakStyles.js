// How the seal breaks (Unlock.js → GlassShatter.js): your pick in App blocking → Block screen (players.sealLook =
// { style, color }). Each style: a geometry (the glass cut, or tiles), a motion and its own colour; "auto" colour =
// the style's own. Free to choose; preview before you keep it.
export const BREAK_STYLES = [
  { id: "glass", geo: "shards", motion: "fall", tint: "white" },       // a hit phone screen; the pieces fall (the original)
  { id: "burst", geo: "shards", motion: "burst", tint: "blue" },       // blown outwards, spinning
  { id: "heat", geo: "shards", motion: "melt", tint: "ember", glow: true }, // glowing cracks; the pieces heat up and melt away
  { id: "ice", geo: "shards", motion: "slide", tint: "ice", frost: true },  // a frozen screen; slabs slide down
  { id: "hex", geo: "tiles", shape: "hex", size: 30, motion: "flip", tint: "blue" },   // a honeycomb shield flips away in a wave
  { id: "tri", geo: "tiles", shape: "tri", size: 70, motion: "wave", tint: "purple" }, // triangles knocked loose by a wave
  { id: "pixels", geo: "tiles", shape: "square", size: 40, motion: "dissolve", tint: "white" }, // squares wink out like ash
];
export const breakStyleById = Object.fromEntries(BREAK_STYLES.map((s) => [s.id, s]));
export const BREAK_COLORS = {
  white: "#FFFFFF", blue: "#9FCBFF", red: "#FF5A6B", gold: "#F2C94C", purple: "#B58CFF", pink: "#FFB3D1",
  ember: "#FF8A3D", ice: "#BFE6FF",
};
// Colours you can pick (auto = the style's own).
export const PICK_COLORS = ["auto", "white", "blue", "red", "gold", "purple", "pink"];

// The look to draw: { style (with its geometry and motion), color (hex) }.
export function sealLookOf(look) {
  const style = breakStyleById[look?.style] ?? breakStyleById.glass;
  const key = look?.color && look.color !== "auto" && BREAK_COLORS[look.color] ? look.color : style.tint;
  return { style, color: BREAK_COLORS[key] ?? "#FFFFFF" };
}
