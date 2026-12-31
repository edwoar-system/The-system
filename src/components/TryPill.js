// While a skin is tried on (lib/skinTry.js): a small pill over the tab bar with its name and the seconds left.
// Tap = the shop (to keep it), ✕ = stop now.
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { SKINS } from "../game/shop";
import { stopTry } from "../lib/skinTry";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

export default function TryPill({ tryOn, onShop }) {
  const { color, font } = useTheme();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  const left = Math.max(0, Math.ceil((tryOn.until - now) / 1000));
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 14, bottom: 12 }}>
      <View style={{ flexDirection: "row", alignItems: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: alpha(color.bg, 0.92) }}>
        <Pressable accessibilityRole="button" onPress={onShop} style={{ minHeight: 40, paddingHorizontal: 14, justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 1.5, color: color.hi }}>{fill(t.shop.trying, { name: (SKINS[tryOn.id]?.name ?? "").toUpperCase(), s: left })}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t.shop.tryStop} onPress={stopTry} hitSlop={6}
          style={{ width: 40, minHeight: 40, alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderLeftColor: color.line }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: color.muted }}>✕</Text>
        </Pressable>
      </View>
    </View>
  );
}
