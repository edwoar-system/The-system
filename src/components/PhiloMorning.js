// Quest screen, mornings (until noon), when switched on in Learn → Philosophy: today's thinker, how they thought,
// and a question to carry through the day. "Got it" hides it for today.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import Philosophy from "./Philosophy";
import { Frame, Label } from "./sys";
import { thinkerOfDay } from "../game/philo";
import { todayKey } from "../game/quests";
import { useTheme } from "../theme";
import { t } from "../i18n";

export default function PhiloMorning({ user, player }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null);
  const today = todayKey();
  if (!player?.philoMorning || player?.philoSeen === today || new Date().getHours() >= 12) return open ? <Philosophy user={user} player={player} start={open} onClose={() => setOpen(null)} /> : null;
  const x = thinkerOfDay(today, player?.profile?.schools);
  const hide = () => setDoc(doc(db, "players", user.uid), { philoSeen: today, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  return (
    <>
      <Frame cut={10} contentStyle={{ padding: 12, gap: 6 }}>
        <Label tone={color.hi}>{t.philo.morningCard}</Label>
        <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{`${x.name} · ${x.schoolName}`}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.accent }}>{x.when}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{x.how}</Text>
        {x.question ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 21, color: "#FFFFFF" }}>{x.question}</Text> : null}
        <View style={{ flexDirection: "row", gap: 16, marginTop: 2 }}>
          <Pressable accessibilityRole="button" onPress={() => setOpen({ kind: "school", id: x.school })} style={{ minHeight: 40, justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.philo.readMore}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" onPress={hide} style={{ minHeight: 40, justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.philo.gotIt}</Text>
          </Pressable>
        </View>
      </Frame>
      {open ? <Philosophy user={user} player={player} start={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
