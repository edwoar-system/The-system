// Small icons under the body: a glass (tap = one glass of water, hold = undo), a moon (last night's sleep),
// steps from Apple Health (build 1.9.0, tap = Health page) and Wind down.
// The water you log fills the body map. Buffs and debuffs sit in one quiet line; the full list is on the body screen.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { ClipPath, Defs, Path, Rect } from "react-native-svg";
import { statusEffects } from "../game/effects";
import { quickLog, quickUndo } from "../lib/quick";
import { tapFeel } from "../lib/haptics";
import WindDown from "./WindDown";
import HealthPage from "./HealthPage";
import { SickSheet } from "./Sick";
import { activeInjuries } from "../game/injury";
import { fmtSteps, stepGoal, useSteps } from "../lib/health";
import { JOURNAL_FROM_HOUR } from "../game/journal";
import { saidGoodnight } from "../game/night";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Glass({ level, c, w }) {
  const y = 4 + 16 * (1 - Math.max(0, Math.min(1, level)));
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24">
      <Defs><ClipPath id="glassIn"><Path d="M6 4h12l-1.6 16H7.6z" /></ClipPath></Defs>
      <Rect x={0} y={y} width={24} height={24} fill={w} opacity={0.85} clipPath="url(#glassIn)" />
      <Path d="M6 4h12l-1.6 16H7.6z" fill="none" stroke={c} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  );
}
// Wind down: a moon setting over a line.
function Dusk({ c }) {
  return <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M3 18h18M6 21h12M16 14.5A5 5 0 0 1 9.5 8a5 5 0 1 0 6.5 6.5z" fill="none" stroke={c} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
}
// Sick or injured: a thermometer and a small cross.
function Thermo({ c }) {
  return <Svg width={22} height={20} viewBox="0 0 30 24"><Path d="M8 4a2 2 0 0 1 4 0v10.3a4 4 0 1 1-4 0zM10 15v-5M23 7v8M19 11h8" fill="none" stroke={c} strokeWidth={1.6} strokeLinecap="round" /></Svg>;
}
// Steps: a footprint.
function Foot({ c }) {
  return <Svg width={18} height={20} viewBox="0 0 24 24"><Path d="M8 3c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM6 14h4l-.5 4a2 2 0 0 1-3 0zM16 7c2 0 3 2.5 3 5s-1 4-3 4-3-1.5-3-4 1-5 3-5zM14 18h4l-.5 3a2 2 0 0 1-3 0z" fill="none" stroke={c} strokeWidth={1.5} strokeLinejoin="round" /></Svg>;
}
function Moon({ c }) {
  return <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke={c} strokeWidth={1.6} strokeLinejoin="round" /></Svg>;
}

export function waterLevel(player) {
  const { bars } = statusEffects(player);
  return bars.hydration.max ? bars.hydration.value / bars.hydration.max : 0;
}

export default function BodyIcons({ user, player, onSleep, onMore }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  const [wind, setWind] = useState(false);
  const [health, setHealth] = useState(false);
  const [sick, setSick] = useState(false);
  const isSick = !!player?.sick?.since;
  const isHurt = activeInjuries(player).length > 0;
  const steps = useSteps(user?.uid, player);
  const goal = stepGoal(player);
  const { effects, bars } = statusEffects(player);
  // Wind down lights up in the evening, and shows a tick once you've said goodnight.
  const evening = new Date().getHours() >= JOURNAL_FROM_HOUR;
  const asleep = !!saidGoodnight(player);
  const h = bars.hydration;
  async function glass(undo = false) {
    if (busy) return;
    setBusy(true);
    try { await (undo ? quickUndo(user.uid, "water") : quickLog(user.uid, "water")); tapFeel(); } catch { /* try again */ } finally { setBusy(false); }
  }
  // The pills share the row's width, so all of them (the thermometer too) fit on any phone.
  const pill = { minHeight: 40, flexGrow: 1, flexShrink: 1, minWidth: 0, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingHorizontal: 6, borderWidth: 1, borderColor: "rgba(159,203,255,0.24)" };
  const effectLine = effects.filter((e) => e.pct).map((e) => `${e.pct > 0 ? "▲" : "▼"} ${t.effects.names[e.id]} ${e.pct > 0 ? "+" : "−"}${Math.abs(e.pct)}%`).join("  ");
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={fill(t.bodyIcons.water, { n: h.value, of: h.max })} accessibilityHint={t.bodyIcons.waterHint}
          onPress={() => glass(false)} onLongPress={() => h.value > 0 && glass(true)} disabled={busy}
          style={({ pressed }) => ({ ...pill, backgroundColor: pressed ? "rgba(96,170,255,0.18)" : "transparent" })}>
          <Glass level={h.max ? h.value / h.max : 0} c={color.text} w="#60AAFF" />
          <Text numberOfLines={1} style={{ fontFamily: font.num, fontSize: 14, color: h.value >= h.max ? color.accent : color.text }}>{`${h.value}/${h.max}`}</Text>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={bars.sleep ? fill(t.bodyIcons.sleep, { h: bars.sleep.value }) : t.bodyIcons.sleepNone} onPress={onSleep}
          style={({ pressed }) => ({ ...pill, backgroundColor: pressed ? "rgba(159,203,255,0.14)" : "transparent" })}>
          <Moon c={color.text} />
          <Text numberOfLines={1} style={{ fontFamily: font.num, fontSize: 14, color: bars.sleep ? color.text : color.muted }}>{bars.sleep ? `${bars.sleep.value}h` : t.bodyIcons.log}</Text>
        </Pressable>
        {steps ? (
          <Pressable accessibilityRole="button" accessibilityLabel={fill(t.health.pill, { n: steps.today ?? 0, goal })} onPress={() => setHealth(true)}
            style={({ pressed }) => ({ ...pill, backgroundColor: pressed ? "rgba(159,203,255,0.14)" : "transparent" })}>
            <Foot c={(steps.today ?? 0) >= goal ? color.accent : color.text} />
            <Text numberOfLines={1} style={{ fontFamily: font.num, fontSize: 14, color: (steps.today ?? 0) >= goal ? color.accent : color.text }}>{fmtSteps(steps.today)}</Text>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={t.bodyIcons.windDown} onPress={() => setWind(true)}
          style={({ pressed }) => ({ ...pill, borderColor: evening && !asleep ? color.frame : pill.borderColor, backgroundColor: pressed ? "rgba(159,203,255,0.14)" : "transparent" })}>
          <Dusk c={evening ? "#FFFFFF" : color.text} />
          {asleep ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: "#FFFFFF" }}>✓</Text> : null}
        </Pressable>
        {/* Sick or injured: a thermometer with a small cross (a broken bone goes here too). */}
        <Pressable accessibilityRole="button" accessibilityLabel={isSick ? t.sick.pillOn : isHurt ? t.sick.pillHurt : t.sick.pill} onPress={() => setSick(true)}
          style={({ pressed }) => ({ ...pill, borderColor: isSick || isHurt ? color.gold : pill.borderColor, backgroundColor: pressed ? "rgba(159,203,255,0.14)" : "transparent" })}>
          <Thermo c={isSick || isHurt ? color.gold : color.muted} />
        </Pressable>
      </View>
      {effectLine ? (
        <Pressable accessibilityRole="button" onPress={onMore} style={{ minHeight: 28, justifyContent: "center" }}>
          <Text numberOfLines={2} style={{ fontFamily: font.bodyBold, fontSize: 11, lineHeight: 15, color: color.muted }}>{effectLine}</Text>
        </Pressable>
      ) : null}
      {wind ? <WindDown user={user} player={player} onClose={() => setWind(false)} /> : null}
      {health ? <HealthPage user={user} player={player} onClose={() => setHealth(false)} /> : null}
      {sick ? <SickSheet user={user} player={player} onClose={() => setSick(false)} /> : null}
    </View>
  );
}
