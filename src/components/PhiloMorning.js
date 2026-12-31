// Quest screen, mornings (until noon), when switched on in Learn → Philosophy: today's thinker, how they thought,
// and a question to carry through the day. The 5-minute quest: think it over, write one honest answer
// (a philosophy session). "Got it" hides it for today.
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import Philosophy from "./Philosophy";
import { Frame, Label, SysButton } from "./sys";
import { completeQuest } from "../lib/day";
import { didId } from "../game/didit";
import { doneFeel } from "../lib/haptics";
import { thinkerOfDay } from "../game/philo";
import { PATH, nextLesson, readMinutes } from "../game/philo/path";
import { todayKey } from "../game/quests";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { clearDraft, useDraft } from "../lib/draft";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

export default function PhiloMorning({ user, player }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null);
  const [doing, setDoing] = useState(false);
  const [answer, setAnswer] = useDraft(`philo-morning:${todayKey()}`);
  const [busy, setBusy] = useState(false);
  const today = todayKey();
  if (!player?.philoMorning || player?.philoSeen === today || new Date().getHours() >= 12) return open ? <Philosophy user={user} player={player} start={open} onClose={() => setOpen(null)} /> : null;
  const x = thinkerOfDay(today, player?.profile?.schools);
  // Your choice in Philosophy: the next morning path lesson ("path"), or the thinker of the day (true).
  const lesson = player?.philoMorning === "path" ? nextLesson(player) : null;
  // The 5-minute quest: read, think, write one honest answer. Counts as a philosophy session.
  async function finish() {
    if (busy || !answer.trim()) return;
    setBusy(true);
    try {
      await completeQuest(user.uid, didId("philosophy", "train", 5), "did", null, { note: `${x.name}: ${answer.trim()}`.slice(0, 80) });
      clearDraft(`philo-morning:${todayKey()}`);
      doneFeel();
      await hide();
    } catch { setBusy(false); }
  }
  const hide = () => setDoc(doc(db, "players", user.uid), { philoSeen: today, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {});
  if (lesson) return (
    <>
      <Frame cut={10} contentStyle={{ padding: 12, gap: 6 }}>
        <Label tone={color.hi}>{fill(t.path.card, { n: PATH.indexOf(lesson) + 1 })}</Label>
        <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{lesson.who}</Text>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: color.text }}>{lesson.title}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.muted }}>{lesson.hook}</Text>
        <SysButton label={fill(t.path.read, { min: readMinutes(lesson) })} onPress={() => setOpen({ kind: "path", id: lesson.id })} />
        <Pressable accessibilityRole="button" onPress={hide} style={{ minHeight: 40, justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.philo.gotIt}</Text>
        </Pressable>
      </Frame>
      {open ? <Philosophy user={user} player={player} start={open} onClose={() => setOpen(null)} /> : null}
    </>
  );
  return (
    <>
      <Frame cut={10} contentStyle={{ padding: 12, gap: 6 }}>
        <Label tone={color.hi}>{t.philo.morningCard}</Label>
        <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{`${x.name} · ${x.schoolName}`}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.philo.means[x.school]}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.accent }}>{x.when}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{x.how}</Text>
        {x.question ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 21, color: "#FFFFFF" }}>{x.question}</Text> : null}
        {doing ? (
          <>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.philo.questHow}</Text>
            <TextInput value={answer} onChangeText={setAnswer} multiline placeholder={t.philo.questPh} placeholderTextColor={color.muted} accessibilityLabel={t.philo.questPh} maxLength={400}
              style={{ minHeight: 70, padding: 10, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: "#FFFFFF", borderWidth: 1, borderColor: color.frame, textAlignVertical: "top" }} />
            <SysButton label={t.philo.questDone} disabled={busy || !answer.trim()} onPress={finish} />
          </>
        ) : <SysButton label={t.philo.questStart} onPress={() => setDoing(true)} />}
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
