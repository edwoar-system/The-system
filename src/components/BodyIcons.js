// Small icons under the body: a glass (tap = one glass of water; hold it or tap its arrow for another drink, or to
// change or take back a glass: components/Drinks.js), a moon (last night's sleep),
// steps from Apple Health (build 1.9.0, tap = Health page) and Wind down. Sick or injured: HowToday.js, same page.
// The water you log fills the body map. Buffs and debuffs sit in one quiet line; the full list is on the body screen.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { statusEffects } from "../game/effects";
import { drinksToday } from "../game/drinks";
import { quickLog } from "../lib/quick";
import { tapFeel } from "../lib/haptics";
import DrinkSheet, { GlassMark, glassLayers } from "./Drinks";
import WindDown from "./WindDown";
import HealthPage from "./HealthPage";
import { fmtSteps, stepGoal, useSteps } from "../lib/health";
import { JOURNAL_FROM_HOUR } from "../game/journal";
import { saidGoodnight } from "../game/night";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// Wind down: a moon setting over a line.
function Dusk({ c }) {
  return <Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M3 18h18M6 21h12M16 14.5A5 5 0 0 1 9.5 8a5 5 0 1 0 6.5 6.5z" fill="none" stroke={c} strokeWidth={1.6} strokeLinejoin="round" strokeLinecap="round" /></Svg>;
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
  const [drinks, setDrinks] = useState(false);
  const [wind, setWind] = useState(false);
  const [health, setHealth] = useState(false);
  const steps = useSteps(user?.uid, player);
  const goal = stepGoal(player);
  const { effects, bars } = statusEffects(player);
  // Wind down lights up in the evening, and shows a tick once you've said goodnight.
  const evening = new Date().getHours() >= JOURNAL_FROM_HOUR;
  const asleep = !!saidGoodnight(player);
  const h = bars.hydration;
  async function glass() {
    if (busy) return;
    setBusy(true);
    try { await quickLog(user.uid, "water"); tapFeel(); } catch { /* try again */ } finally { setBusy(false); }
  }
  const openDrinks = () => { tapFeel(); setDrinks(true); };
  // Equal buttons, each with its name under it (an icon alone didn't say what it does).
  const pill = { minHeight: 54, flex: 1, minWidth: 0, alignItems: "center", justifyContent: "center", gap: 3, paddingHorizontal: 4, borderWidth: 1, borderColor: alpha(color.accent, 0.24) };
  const line = { flexDirection: "row", alignItems: "center", gap: 5, height: 22 };
  const Name = ({ children }) => <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{children}</Text>;
  const effectLine = effects.filter((e) => e.pct).map((e) => `${e.pct > 0 ? "▲" : "▼"} ${t.effects.names[e.id]} ${e.pct > 0 ? "+" : "−"}${Math.abs(e.pct)}%`).join("  ");
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <View style={{ ...pill, flex: 1.35, flexDirection: "row", paddingHorizontal: 0, gap: 0 }}>
          <Pressable accessibilityRole="button" accessibilityLabel={fill(t.bodyIcons.water, { n: h.value, of: h.max })} accessibilityHint={t.bodyIcons.waterHint}
            onPress={glass} onLongPress={openDrinks} disabled={busy}
            style={({ pressed }) => ({ flex: 1, alignSelf: "stretch", alignItems: "center", justifyContent: "center", gap: 3, paddingLeft: 6, backgroundColor: pressed ? alpha(color.accent, 0.18) : "transparent" })}>
            <View style={line}>
              <GlassMark layers={glassLayers(drinksToday(player), h.max)} line={color.text} />
              <Text numberOfLines={1} style={{ fontFamily: font.num, fontSize: 14, color: h.value >= h.max ? color.accent : color.text }}>{`${h.value}/${h.max}`}</Text>
            </View>
            <Name>{t.bodyIcons.names.water}</Name>
          </Pressable>
          {/* The other drinks, for who doesn't know you can hold the glass. */}
          <Pressable accessibilityRole="button" accessibilityLabel={t.bodyIcons.drinks} onPress={openDrinks} hitSlop={{ right: 3 }}
            style={({ pressed }) => ({ width: 30, alignSelf: "stretch", alignItems: "center", justifyContent: "center", borderLeftWidth: 1, borderLeftColor: alpha(color.accent, 0.16), backgroundColor: pressed ? alpha(color.accent, 0.18) : "transparent" })}>
            <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M5 9l7 7 7-7" fill="none" stroke={color.muted} strokeWidth={2.4} /></Svg>
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={bars.sleep ? fill(t.bodyIcons.sleep, { h: bars.sleep.value }) : t.bodyIcons.sleepNone} onPress={onSleep}
          style={({ pressed }) => ({ ...pill, backgroundColor: pressed ? alpha(color.accent, 0.14) : "transparent" })}>
          <View style={line}>
            <Moon c={color.text} />
            {bars.sleep ? <Text numberOfLines={1} style={{ fontFamily: font.num, fontSize: 14, color: color.text }}>{`${bars.sleep.value}h`}</Text> : null}
          </View>
          <Name>{bars.sleep ? t.bodyIcons.names.sleep : t.bodyIcons.names.sleepLog}</Name>
        </Pressable>
        {steps ? (
          <Pressable accessibilityRole="button" accessibilityLabel={fill(t.health.pill, { n: steps.today ?? 0, goal })} onPress={() => setHealth(true)}
            style={({ pressed }) => ({ ...pill, backgroundColor: pressed ? alpha(color.accent, 0.14) : "transparent" })}>
            <View style={line}>
              <Foot c={(steps.today ?? 0) >= goal ? color.accent : color.text} />
              <Text numberOfLines={1} style={{ fontFamily: font.num, fontSize: 14, color: (steps.today ?? 0) >= goal ? color.accent : color.text }}>{fmtSteps(steps.today)}</Text>
            </View>
            <Name>{t.bodyIcons.names.steps}</Name>
          </Pressable>
        ) : null}
        <Pressable accessibilityRole="button" accessibilityLabel={t.bodyIcons.windDown} onPress={() => setWind(true)}
          style={({ pressed }) => ({ ...pill, borderColor: evening && !asleep ? color.frame : pill.borderColor, backgroundColor: pressed ? alpha(color.accent, 0.14) : "transparent" })}>
          <View style={line}>
            <Dusk c={evening ? "#FFFFFF" : color.text} />
            {asleep ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: "#FFFFFF" }}>✓</Text> : null}
          </View>
          <Name>{t.bodyIcons.names.wind}</Name>
        </Pressable>
      </View>
      {effectLine ? (
        <Pressable accessibilityRole="button" onPress={onMore} style={{ minHeight: 28, justifyContent: "center" }}>
          <Text numberOfLines={2} style={{ fontFamily: font.bodyBold, fontSize: 11, lineHeight: 15, color: color.muted }}>{effectLine}</Text>
        </Pressable>
      ) : null}
      {drinks ? <DrinkSheet user={user} player={player} onClose={() => setDrinks(false)} /> : null}
      {wind ? <WindDown user={user} player={player} onClose={() => setWind(false)} /> : null}
      {health ? <HealthPage user={user} player={player} onClose={() => setHealth(false)} /> : null}
    </View>
  );
}
