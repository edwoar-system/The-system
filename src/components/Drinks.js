// What did you drink? (game/drinks.js). Opens from the water button: hold it, or tap its arrow. Your day stands on
// top as a row of glasses, each in the colour of what was in it; a drink below adds a glass, and tapping a glass
// changes it ("that one was a cola") or takes it back.
import { useEffect, useId, useState } from "react";
import { Animated, Easing, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, ClipPath, Defs, G, Line, Path, Rect } from "react-native-svg";
import { DRINKS, drinksToday } from "../game/drinks";
import { statusEffects } from "../game/effects";
import { changeDrink, quickLog, quickUndo } from "../lib/quick";
import { doneFeel, tapFeel } from "../lib/haptics";
import { nativeDriver } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// What each drink looks like in a glass.
export const DRINK_TONE = { water: "#60AAFF", tea: "#C98A3A", coffee: "#7B4B2C", milk: "#F3EEE2", soda: "#A3432F", juice: "#F2A03D", shake: "#D8B08C", energy: "#B9D84A" };
const TUMBLER = "M6 4h12l-1.6 16H7.6z";

// A tumbler with today's drinks in it, water at the bottom (the water button). layers = [[tone, share of the glass]].
export function GlassMark({ layers, line, size = 22 }) {
  const id = `glass${useId().replace(/[^a-z0-9]/gi, "")}`;
  // Bottom up: each layer starts where the one below it ends (20 = the bottom of the glass, 16 = its height).
  const rects = layers.map(([tone, share], i) => ({ tone, h: 16 * share, top: 20 - 16 * layers.slice(0, i + 1).reduce((a, [, x]) => a + x, 0) }));
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      <Defs><ClipPath id={id}><Path d={TUMBLER} /></ClipPath></Defs>
      <G clipPath={`url(#${id})`}>{rects.map((r, i) => <Rect key={i} x={0} y={r.top} width={24} height={r.h + 0.4} fill={r.tone} opacity={0.9} />)}</G>
      <Path d={TUMBLER} fill="none" stroke={line} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  );
}
// The layers of today's glass: how full it is, split over what you drank.
export function glassLayers(now, goal) {
  const total = DRINKS.reduce((n, d) => n + (now[d] ?? 0), 0);
  if (!total || !goal) return [];
  const full = Math.min(1, total / goal);
  return DRINKS.filter((d) => now[d]).map((d) => [DRINK_TONE[d], (full * now[d]) / total]);
}

// Each drink in what you drink it from.
function Vessel({ id, line, size = 34 }) {
  const s = { fill: "none", stroke: line, strokeWidth: 1.5, strokeLinejoin: "round", strokeLinecap: "round" };
  const c = DRINK_TONE[id];
  const parts = {
    water: <><Path d="M7.6 11h10.8l-1 11.2H8.6z" fill={c} opacity={0.9} /><Path d="M6.5 4h13l-1.8 18.5H8.3z" {...s} /></>,
    tea: <><Path d="M4.6 13h13.8c-.3 4.4-2.9 7.2-6.9 7.2S4.9 17.4 4.6 13z" fill={c} opacity={0.9} /><Path d="M4 10h15v2.5a7.5 7.5 0 0 1-15 0zM19 11.5h1.6a2.3 2.3 0 0 1 0 4.6h-2.4M3 23h17" {...s} /><Path d="M8.5 10V5.5" {...s} strokeWidth={1} /><Rect x={6.7} y={2.5} width={3.6} height={3} {...s} strokeWidth={1.2} /></>,
    coffee: <><Path d="M5.7 11.5h11.6v7a2.7 2.7 0 0 1-2.7 2.7H8.4a2.7 2.7 0 0 1-2.7-2.7z" fill={c} opacity={0.95} /><Path d="M5 9h13v9.5a3.3 3.3 0 0 1-3.3 3.3H8.3A3.3 3.3 0 0 1 5 18.5zM18 11.5h1.8a2.4 2.4 0 0 1 2.4 2.4v1.2a2.4 2.4 0 0 1-2.4 2.4H18" {...s} /><Path d="M9 6.5c0-1.6 1.4-1.6 1.4-3.2M13 6.5c0-1.6 1.4-1.6 1.4-3.2" {...s} strokeWidth={1.2} /></>,
    milk: <><Path d="M7.7 13h10.6v8.8H7.7z" fill={c} opacity={0.95} /><Path d="M7 10l2.6-4.8h6.8L19 10v12.5H7zM7 10h12M9.6 5.2V2.8h6.8v2.4" {...s} /></>,
    soda: <><Path d="M7.2 11.5h11.6v7H7.2z" fill={c} opacity={0.95} /><Path d="M8.5 3.5h9l1.7 3v13l-1.7 3h-9l-1.7-3v-13zM6.8 6.5h12.4M6.8 19.5h12.4" {...s} /><Circle cx={11} cy={14} r={0.8} fill="#FFFFFF" /><Circle cx={14.5} cy={16} r={0.8} fill="#FFFFFF" /><Circle cx={15.2} cy={13} r={0.6} fill="#FFFFFF" /></>,
    juice: <><Path d="M7.4 12h10.2l-.9 10.2H8.3z" fill={c} opacity={0.95} /><Path d="M6.5 7h12l-1.5 15.5H8z" {...s} /><Path d="M12 21L15.8 3" {...s} strokeWidth={1.2} /><Path d="M15.5 7a4 4 0 0 1 7.4-1.8" {...s} /><Line x1={19} y1={7} x2={20} y2={3.6} {...s} strokeWidth={1} /></>,
    shake: <><Path d="M8.3 13h9.4l-.7 9H9z" fill={c} opacity={0.95} /><Path d="M7.3 8.5h11.4l-1.1 14H8.4zM6.8 5h12.4v3.5H6.8zM13 5V2.5h4V5" {...s} /></>,
    energy: <><Path d="M8.7 8h8.6v12H8.7z" fill={c} opacity={0.9} /><Path d="M9.5 2.5h7l1.5 2.5v16l-1.5 2h-7L8 21V5z" {...s} /><Path d="M13.9 8.5l-3 6h2.3l-1 5 3.4-6.5h-2.3z" fill="#101410" /></>,
  };
  return <Svg width={size} height={size} viewBox="0 0 26 26">{parts[id]}</Svg>;
}

export default function DrinkSheet({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const w = t.drinks;
  const [pick, setPick] = useState(null); // a glass you tapped: its kind, to change it or take it back
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const { bars } = statusEffects(player);
  const goal = bars.hydration.max;
  const now = drinksToday(player);
  const glasses = DRINKS.flatMap((d) => Array.from({ length: now[d] ?? 0 }, () => d));
  const total = glasses.length;
  const chosen = pick && now[pick.kind] ? pick : null; // gone once that kind has run out
  const [up] = useState(() => new Animated.Value(80));
  useEffect(() => { Animated.timing(up, { toValue: 0, duration: 220, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start(); }, [up]);

  async function run(fn) {
    if (busy) return;
    setBusy(true); setFailed(false);
    try { await fn(); setPick(null); } catch { setFailed(true); } finally { setBusy(false); }
  }
  const choose = (id) => {
    tapFeel();
    if (chosen) { run(() => (chosen.kind === id ? Promise.resolve() : changeDrink(user.uid, chosen.kind, id))); return; }
    run(async () => { const r = await quickLog(user.uid, "water", null, { drink: id, quiet: true }); if (r.count === goal) doneFeel(); });
  };
  const cells = Math.max(goal, total);

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={w.done} onPress={onClose} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: alpha(color.bg, 0.6) }} />
        <Animated.View style={{ transform: [{ translateY: up }], width: "100%", maxWidth: 560, alignSelf: "center", backgroundColor: color.btnBottom, borderTopWidth: 1, borderTopColor: color.frame, paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 12) + 4, gap: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
            <Text accessibilityRole="header" style={{ flexShrink: 1, fontFamily: font.bold, fontSize: 19, color: "#FFFFFF" }}>{w.title}</Text>
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: total >= goal ? color.accent : color.muted }}>{fill(w.total, { n: total, goal })}</Text>
          </View>

          {/* Your day in glasses. */}
          <View style={{ flexDirection: "row", flexWrap: "wrap", marginHorizontal: -2 }}>
            {Array.from({ length: cells }, (_, i) => {
              const kind = glasses[i] ?? null;
              const on = chosen?.at === i;
              return (
                <Pressable key={i} accessibilityRole="button" accessibilityLabel={kind ? fill(w.glass, { name: w.small[kind] }) : w.empty} accessibilityState={{ selected: on, disabled: !kind }} disabled={!kind || busy}
                  onPress={() => { tapFeel(); setPick(on ? null : { kind, at: i }); }}
                  style={{ width: "10%", minHeight: 44, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: on ? color.frame : "transparent" }}>
                  <GlassMark size={28} line={kind ? (on ? "#FFFFFF" : color.text) : alpha(color.accent, 0.3)} layers={kind ? [[DRINK_TONE[kind], 0.82]] : []} />
                </Pressable>
              );
            })}
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12, minHeight: 36 }}>
            <Text accessibilityLiveRegion="polite" style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: failed ? color.gold : chosen ? color.text : color.muted }}>
              {failed ? w.failed : chosen ? fill(w.changeHint, { name: w.small[chosen.kind] }) : total ? w.addHint : w.firstHint}
            </Text>
            {chosen ? (
              <Pressable accessibilityRole="button" disabled={busy} onPress={() => { tapFeel(); run(() => quickUndo(user.uid, "water", chosen.kind)); }} hitSlop={6} style={{ minHeight: 36, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{w.takeBack}</Text>
              </Pressable>
            ) : null}
          </View>

          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {DRINKS.map((id) => {
              const same = chosen?.kind === id;
              return (
                <Pressable key={id} accessibilityRole="button" accessibilityLabel={fill(chosen ? w.changeTo : w.add, { name: w.names[id] })} disabled={busy} onPress={() => choose(id)}
                  style={({ pressed }) => ({ flexGrow: 1, flexBasis: "22%", minHeight: 82, alignItems: "center", justifyContent: "center", gap: 6, paddingVertical: 8, borderWidth: 1,
                    borderColor: same ? color.frame : alpha(color.accent, 0.22), backgroundColor: pressed ? alpha(color.accent, 0.18) : same ? alpha(color.accent, 0.12) : alpha(color.accent, 0.03) })}>
                  <Vessel id={id} line={color.text} />
                  <Text numberOfLines={1} style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>{w.names[id]}</Text>
                </Pressable>
              );
            })}
          </View>
          <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 48, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: color.accent }}>{w.done}</Text>
          </Pressable>
        </Animated.View>
      </View>
    </Modal>
  );
}
