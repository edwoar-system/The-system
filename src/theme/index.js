import { createContext, useContext } from "react";
import { themes, DEFAULT_THEME } from "./themes";

const ThemeContext = createContext(themes[DEFAULT_THEME]);

export function ThemeProvider({ name = DEFAULT_THEME, children }) {
  return <ThemeContext.Provider value={themes[name] ?? themes[DEFAULT_THEME]}>{children}</ThemeContext.Provider>;
}

// A skin from the shop: the System theme with its colours swapped, and for full themes its own frame
// shape and backdrop too.
const skinCache = {};
// `skinId` (the skin's own id) lets the name's "Skin light" and the buttons follow it; `button` = its button design.
export function SkinProvider({ skin, id, children }) {
  const base = themes[DEFAULT_THEME];
  const skinId = String(id ?? "system").replace(/^pv-/, "");
  const value = id && skin
    ? (skinCache[id] ??= { ...base, color: { ...base.color, ...skin.color }, shape: skin.shape ?? base.shape, backdrop: skin.backdrop ?? base.backdrop, glowOff: skin.glow === false, button: skin.button ?? null, skinId })
    : base;
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export const useTheme = () => useContext(ThemeContext);

// "#RRGGBB" + opacity → "rgba(…)": a skin's colour used see-through (borders, washes, bar tracks). Screens never write
// a blue of their own: alpha(color.accent, 0.24), so every skin carries through. Remembered, it's asked for a lot.
const seen = new Map();
export const alpha = (hex, a) => {
  const key = `${hex}${a}`;
  const hit = seen.get(key);
  if (hit) return hit;
  const h = String(hex ?? "").replace("#", "");
  if (h.length !== 6) return hex;
  const out = `rgba(${parseInt(h.slice(0, 2), 16)},${parseInt(h.slice(2, 4), 16)},${parseInt(h.slice(4, 6), 16)},${a})`;
  if (seen.size < 2000) seen.set(key, out);
  return out;
};
// Two colours mixed into one solid one: mix(color.bg, color.accent, 0.3) = 30% of the accent on the background.
export const mix = (a, b, f) => {
  const n = (hex) => [1, 3, 5].map((i) => parseInt(String(hex).slice(i, i + 2), 16));
  const [x, y] = [n(a), n(b)];
  if ([...x, ...y].some(Number.isNaN)) return a;
  return `#${x.map((v, i) => Math.round(v + (y[i] - v) * f).toString(16).padStart(2, "0")).join("")}`;
};
export { themes };
