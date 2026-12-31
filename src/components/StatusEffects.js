// Status: your buffs and debuffs today, with the hydration and sleep bars. Tap an effect to see why.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { EFFECT_CAP, statusEffects } from "../game/effects";
import { quickLog } from "../lib/quick";
import { tapFeel } from "../lib/haptics";
import DrinkSheet from "./Drinks";
import { Frame, Label } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), s);

function Bar({ label, value, max, text, tone, action }) {
  const { color, font } = useTheme();
  const pct = max ? Math.max(0, Math.min(1, value / max)) : 0;
  return (
    <View style={{ gap: 5 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{label}</Text>
        <Text style={{ fontFamily: font.num, fontSize: 13, color: color.muted }}>{text}</Text>
        {action}
      </View>
      <View accessibilityRole="progressbar" accessibilityValue={{ min: 0, max, now: Math.min(value, max) }}
        style={{ height: 6, backgroundColor: alpha(color.accent, 0.1) }}>
        <View style={{ width: `${pct * 100}%`, height: "100%", backgroundColor: tone }} />
      </View>
    </View>
  );
}

// bare: no frame or title, for inside the Body screen.
export default function StatusEffects({ user, player, onOpenHabits, bare = false }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const [drinks, setDrinks] = useState(false);
  const { effects, bars } = statusEffects(player);
  const sum = Math.max(-EFFECT_CAP, Math.min(EFFECT_CAP, effects.reduce((a, e) => a + e.pct, 0)));

  async function glass() {
    if (busy) return;
    setBusy(true);
    try { await quickLog(user.uid, "water"); tapFeel(); } catch { /* try again */ } finally { setBusy(false); }
  }

  const Wrap = bare ? View : Frame;
  const wrapProps = bare ? { style: { gap: 12 } } : { cut: 14, contentStyle: { padding: 16, gap: 14 } };
  return (
    <Wrap {...wrapProps}>
      <View style={{ flexDirection: "row", justifyContent: bare ? "center" : "space-between", alignItems: "baseline" }}>
        {bare ? null : <Label tone={color.hi}>{t.effects.title}</Label>}
        {sum ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: sum > 0 ? color.accent : "#F6B45A" }}>{fill(t.effects.total, { sign: sum > 0 ? "+" : "−", n: Math.abs(sum) })}</Text> : null}
      </View>

      <Bar label={t.effects.hydration} value={bars.hydration.value} max={bars.hydration.max} text={`${bars.hydration.value} / ${bars.hydration.max}`}
        tone={color.purple}
        action={(
          <View style={{ flexDirection: "row" }}>
            <Pressable accessibilityRole="button" accessibilityLabel={t.effects.addGlass} disabled={busy} onPress={glass} onLongPress={() => setDrinks(true)}
              style={({ pressed }) => ({ minHeight: 36, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: pressed ? alpha(color.accent, 0.18) : "transparent" })}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 11, color: color.text }}>{t.effects.addGlass}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={t.bodyIcons.drinks} onPress={() => setDrinks(true)} hitSlop={4}
              style={({ pressed }) => ({ minHeight: 36, width: 36, alignItems: "center", justifyContent: "center", borderWidth: 1, borderLeftWidth: 0, borderColor: alpha(color.accent, 0.3), backgroundColor: pressed ? alpha(color.accent, 0.18) : "transparent" })}>
              <Svg width={13} height={13} viewBox="0 0 24 24"><Path d="M5 9l7 7 7-7" fill="none" stroke={color.text} strokeWidth={2.4} /></Svg>
            </Pressable>
          </View>
        )} />

      {bars.sleep ? (
        <Bar label={t.effects.sleep} value={bars.sleep.value} max={bars.sleep.max} text={`${bars.sleep.value} h`}
          tone={bars.sleep.value >= 7.5 ? color.accent : bars.sleep.value < 6 ? "#F6B45A" : "#4F8DFF"} />
      ) : (
        <Pressable accessibilityRole="button" onPress={onOpenHabits} style={{ flexDirection: "row", justifyContent: "space-between", minHeight: 32, alignItems: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{t.effects.sleep}</Text>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{`${t.effects.sleepNone} · ${t.effects.logSleep} ›`}</Text>
        </Pressable>
      )}

      {effects.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {effects.map((e) => {
            const tone = e.kind === "buff" ? color.accent : e.kind === "debuff" ? "#F6B45A" : color.muted;
            return (
              <Pressable key={e.id} accessibilityRole="button" accessibilityState={{ expanded: open === e.id }} onPress={() => setOpen(open === e.id ? null : e.id)}
                style={{ minHeight: 34, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: tone, backgroundColor: e.kind === "buff" ? alpha(color.accent, 0.08) : "transparent" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: tone }}>
                  {`${e.kind === "buff" ? "▲" : e.kind === "debuff" ? "▼" : "•"} ${t.effects.names[e.id]}${e.pct ? ` ${e.pct > 0 ? "+" : "−"}${Math.abs(e.pct)}%` : ""}`}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : (
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.effects.none}</Text>
      )}
      {open ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{fill(t.effects.why[open], effects.find((e) => e.id === open)?.vars)}</Text> : null}
      {drinks ? <DrinkSheet user={user} player={player} onClose={() => setDrinks(false)} /> : null}
    </Wrap>
  );
}
