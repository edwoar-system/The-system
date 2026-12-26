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
export { themes };
