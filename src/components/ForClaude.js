// Copy for Claude (game/forClaude.js): your last two weeks as plain text, to paste into a chat with Claude.
// Settings › Help. Nothing is sent anywhere: on the iPhone it goes to the share sheet (Copy, or straight into the
// Claude app), on the website to the clipboard. The text is shown first, so you see exactly what you share.
import { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Share, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { collection, getDocs, limit, orderBy, query } from "firebase/firestore";
import SwipeBack from "./SwipeBack";
import { Frame, SysButton } from "./sys";
import { db } from "../lib/firebase";
import { getQuest } from "../lib/day";
import { doneFeel, tapFeel } from "../lib/haptics";
import { claudeText } from "../game/forClaude";
import { recentThoughts } from "../lib/thoughts";
import { todayKey } from "../game/quests";
import { useTheme } from "../theme";
import { t } from "../i18n";

async function readLog(uid) {
  const snap = await getDocs(query(collection(db, "players", uid, "log"), orderBy("at", "desc"), limit(250)));
  return snap.docs.map((d) => d.data());
}
// Course progress (players/{uid}/courses/{id}): sets passed and the cards' review boxes.
async function readCourses(uid) {
  const snap = await getDocs(collection(db, "players", uid, "courses"));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
async function readJournals(uid) {
  const snap = await getDocs(query(collection(db, "players", uid, "journal"), orderBy("date", "desc"), limit(3)));
  return snap.docs.map((d) => d.data());
}

export function ForClaudeSheet({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [notes, setNotes] = useState(false);
  const [data, setData] = useState(null); // { log, journals, thoughts, failed }
  const [msg, setMsg] = useState(null);
  useEffect(() => {
    let alive = true;
    setData(null);
    Promise.all([readLog(user.uid).catch(() => null), notes ? readJournals(user.uid).catch(() => []) : Promise.resolve([]), notes ? recentThoughts(user.uid, 3) : Promise.resolve([]), readCourses(user.uid).catch(() => [])])
      .then(([log, journals, thoughts, courses]) => { if (alive) setData({ log: log ?? [], journals, thoughts, courses, failed: log == null }); });
    return () => { alive = false; };
  }, [user.uid, notes]);
  const text = data ? claudeText(player, {
    today: todayKey(), now: Date.now(), log: data.log, journals: data.journals, thoughts: data.thoughts, courses: data.courses, withNotes: notes, words: t.forClaude, holidays: t.holidays,
    titleOf: (id) => getQuest(id, player)?.title ?? null,
  }) : "";
  async function send() {
    if (!text) return;
    tapFeel();
    try {
      if (Platform.OS === "web") {
        await navigator.clipboard.writeText(text);
        setMsg(t.forClaude.ui.copied);
      } else {
        const r = await Share.share({ message: text });
        if (r?.action !== Share.dismissedAction) setMsg(t.forClaude.ui.shared);
      }
      doneFeel();
    } catch { setMsg(t.forClaude.ui.copyFailed); }
  }
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.forClaude.ui.back}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: "#FFFFFF" }}>{t.forClaude.ui.title}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.forClaude.ui.sub}</Text>
            <Pressable accessibilityRole="switch" accessibilityState={{ checked: notes }} onPress={() => { tapFeel(); setNotes((v) => !v); }}
              style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 52 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{t.forClaude.ui.notes}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.forClaude.ui.notesSub}</Text>
              </View>
              <View style={{ width: 46, height: 26, borderWidth: 1, borderColor: notes ? color.accent : "rgba(159,203,255,0.35)", backgroundColor: notes ? "rgba(159,203,255,0.25)" : "transparent", justifyContent: "center", paddingHorizontal: 3 }}>
                <View style={{ width: 18, height: 18, backgroundColor: notes ? "#FFFFFF" : color.muted, alignSelf: notes ? "flex-end" : "flex-start" }} />
              </View>
            </Pressable>
            <SysButton label={Platform.OS === "web" ? t.forClaude.ui.copy : t.forClaude.ui.share} disabled={!data} onPress={send} />
            {msg ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.purple }}>{msg}</Text> : null}
            {data?.failed ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.gold }}>{t.forClaude.ui.logFailed}</Text> : null}
            <Frame cut={10} contentStyle={{ padding: 12 }}>
              <Text selectable style={{ fontFamily: Platform.OS === "ios" ? "Menlo" : "monospace", fontSize: 11, lineHeight: 16, color: color.text }}>{data ? text : t.forClaude.ui.loading}</Text>
            </Frame>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.forClaude.ui.never}</Text>
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
