// Quest screen: this week's activity targets (sport, reading, mind) with a dot per day, and a nudge when you
// need today to still make it. Without a plan: one card to set it up (Tune → How active you are).
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import Tune from "./Tune";
import { Frame, Label, SysButton } from "./sys";
import { AREAS, hasPlan, weekState } from "../game/activity";
import { todayKey } from "../game/quests";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

export default function ActivityWeek({ user, player }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [edit, setEdit] = useState(false);
  const today = todayKey();
  const rows = AREAS.map((a) => [a, weekState(player, a, today)]).filter(([, s]) => s && s.want > 0);
  const anyPlan = AREAS.some((a) => hasPlan(player?.profile, a));

  const editor = edit ? (
    <Modal animationType="slide" visible onRequestClose={() => setEdit(false)}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
          <Tune user={user} player={player} only="activity" />
          <SysButton label={t.activity.done} onPress={() => setEdit(false)} />
        </ScrollView>
      </View>
    </Modal>
  ) : null;

  if (!anyPlan) {
    if (!player?.firstDone || player?.hide?.actPlan) return null;
    return (
      <>
        <Frame kind="quiet" cut={10} contentStyle={{ padding: 12, gap: 8 }}>
          <Label tone={color.hi}>{t.activity.title}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.activity.setUp}</Text>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <SysButton label={t.activity.setUpBtn} onPress={() => setEdit(true)} style={{ flex: 1 }} />
            <Pressable accessibilityRole="button" accessibilityLabel={t.activity.close} onPress={() => setDoc(doc(db, "players", user.uid), { hide: { actPlan: true }, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {})}
              style={{ minWidth: 44, minHeight: 44, alignItems: "center", justifyContent: "center" }}>
              <Text style={{ fontSize: 18, color: color.muted }}>×</Text>
            </Pressable>
          </View>
        </Frame>
        {editor}
      </>
    );
  }
  if (!rows.length) return editor;

  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => setEdit(true)}>
        <Frame kind="quiet" cut={10} contentStyle={{ padding: 12, gap: 8 }}>
          <Label tone={color.hi}>{t.activity.title}</Label>
          {rows.map(([a, s], idx) => (
            <View key={a} style={{ gap: 4 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: s.done >= s.target ? color.accent : "#FFFFFF" }}>
                  {fill(t.activity.row, { area: t.activity.areas[a], done: s.done, target: s.target })}
                </Text>
                {s.target < s.want ? <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{fill(t.activity.toGoal, { want: s.want })}</Text> : null}
                <View style={{ flexDirection: "row", gap: 4 }}>
                  {Array.from({ length: s.target }, (_, i) => (
                    <View key={i} style={{ width: 10, height: 10, borderRadius: 5, borderWidth: 1, borderColor: color.accent, backgroundColor: i < s.done ? color.accent : "transparent" }} />
                  ))}
                </View>
              </View>
              {s.done >= s.target ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.accent }}>{t.activity.made}</Text>
                : s.behind && rows.findIndex(([, x]) => x.behind && x.done < x.target) === idx ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.gold }}>{fill(t.activity.behind, { n: s.need, left: s.left })}</Text> : null}
            </View>
          ))}
        </Frame>
      </Pressable>
      {editor}
    </>
  );
}
