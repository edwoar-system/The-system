// Today's goals on the quest board: what would make today a good day (not chores — those are to-dos).
// Set in the morning check-in or here; tick one when it happens. They start fresh every day.
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { addGoal, removeGoal, toggleGoal, GOALS_MAX } from "../lib/dayGoals";
import { showSystem } from "../lib/popup";
import { doneFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

export default function TodayGoals({ user, day, bare = false }) {
  const { color, font } = useTheme();
  const goals = day?.goals ?? [];
  const [adding, setAdding] = useState(false);
  const [text, setText] = useState("");
  const [err, setErr] = useState(false);
  const reached = goals.filter((g) => g.done).length;

  async function add() {
    const v = text.trim();
    if (!v) { setAdding(false); return; }
    setErr(false);
    try { await addGoal(user.uid, v); setText(""); setAdding(false); } catch { setErr(true); }
  }
  async function tick(g) {
    try {
      const r = await toggleGoal(user.uid, g.id);
      if (r?.done) {
        doneFeel();
        const reward = [r.coins ? `+${r.coins} ${t.dayGoals.coins}` : null, r.xp ? `+${r.xp} EXP` : null].filter(Boolean).join("  ");
        showSystem({ title: r.all ? t.dayGoals.allReached : t.dayGoals.reached, lines: [g.text, ...(reward ? [reward] : [])], tone: "buff" });
      }
    } catch { setErr(true); }
  }

  if (bare && !goals.length) return null;
  return (
    <View style={bare ? { paddingHorizontal: 14, paddingVertical: 8, gap: 8 } : { marginTop: 12, marginHorizontal: 14, backgroundColor: alpha(color.surface, 0.62), borderLeftWidth: 2, borderLeftColor: alpha(color.gold, 0.45), padding: 12, gap: 8 }}>
      {bare ? null : <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
        <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 11, letterSpacing: 3, color: color.hi }}>{t.dayGoals.title}</Text>
        {goals.length ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: reached ? color.gold : color.muted }}>{`${reached}/${goals.length}`}</Text> : null}
      </View>}
      {!bare && !goals.length && !adding ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.dayGoals.empty}</Text> : null}
      {goals.map((g) => (
        <View key={g.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: !!g.done }} accessibilityLabel={g.text} onPress={() => tick(g)} hitSlop={6}
            style={{ flex: 1, flexDirection: "row", alignItems: "center", gap: 10, minHeight: 32 }}>
          <View style={{ width: 26, height: 26, borderWidth: 1.5, borderColor: g.done ? color.gold : color.frame, alignItems: "center", justifyContent: "center", backgroundColor: g.done ? alpha(color.gold, 0.15) : "transparent" }}>
            {g.done ? <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M5 12l5 5 9-10" stroke={color.gold} strokeWidth={2.6} fill="none" strokeLinecap="round" strokeLinejoin="round" /></Svg> : null}
          </View>
          <Text style={{ flex: 1, fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 19, color: g.done ? color.gold : "#FFFFFF" }}>{g.text}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={t.dayGoals.remove} onPress={() => removeGoal(user.uid, g.id).catch(() => setErr(true))} hitSlop={8} style={{ minWidth: 28, minHeight: 28, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.body, fontSize: 16, color: color.muted }}>×</Text>
          </Pressable>
        </View>
      ))}
      {bare ? null : adding ? (
        <TextInput autoFocus value={text} onChangeText={setText} onSubmitEditing={add} onBlur={add} placeholder={t.dayGoals.placeholder} placeholderTextColor={alpha(color.muted, 0.75)} maxLength={80} returnKeyType="done"
          style={{ minHeight: 42, paddingHorizontal: 10, fontFamily: font.body, fontSize: 14, color: "#FFFFFF", borderWidth: 1, borderColor: color.line }} />
      ) : goals.length < GOALS_MAX ? (
        <Pressable accessibilityRole="button" onPress={() => setAdding(true)} hitSlop={6} style={{ minHeight: 32, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.dayGoals.add}</Text>
        </Pressable>
      ) : null}
      {err ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.dangerSoft }}>{t.dayGoals.failed}</Text> : null}
    </View>
  );
}
