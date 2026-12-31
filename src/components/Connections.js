// Settings → Connected apps: what the System is connected to, and the ones that work with a username
// (chess.com, GitHub). Games or code pushed today can be logged as a session in one tap.
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import HealthPage from "./HealthPage";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton } from "./sys";
import { chessStats, githubStats, saveLink } from "../lib/connections";
import { completeQuest } from "../lib/day";
import { didId } from "../game/didit";
import { doneFeel } from "../lib/haptics";
import { healthAvailable } from "../lib/systemNative";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Linked({ user, player, k, title, sub, load, render, logSkill }) {
  const { color, font } = useTheme();
  const saved = player?.links?.[k] ?? "";
  const [name, setName] = useState(saved);
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [logged, setLogged] = useState(false);
  useEffect(() => {
    if (!saved) { setData(null); return; }
    let live = true;
    setErr(null);
    load(saved).then((d) => { if (live) setData(d); }).catch((e) => { if (live) setErr(e?.message === "not-found" ? t.connect.notFound : t.connect.failed); });
    return () => { live = false; };
  }, [saved]); // eslint-disable-line react-hooks/exhaustive-deps
  async function log() {
    try { await completeQuest(user.uid, didId(logSkill, "train", 30), "did", null, { note: title }); doneFeel(); setLogged(true); } catch { setErr(t.connect.failed); }
  }
  return (
    <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
      <Label tone={color.hi}>{title}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{sub}</Text>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput value={name} onChangeText={setName} placeholder={t.connect.username} placeholderTextColor={color.muted} autoCapitalize="none" autoCorrect={false} accessibilityLabel={t.connect.username}
          onSubmitEditing={() => saveLink(user.uid, k, name)}
          style={{ flex: 1, minHeight: 42, paddingHorizontal: 10, fontFamily: font.body, fontSize: 14, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3) }} />
        <Pressable accessibilityRole="button" onPress={() => saveLink(user.uid, k, name)} style={{ minHeight: 42, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: color.frame }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{saved && saved === name.trim() ? t.connect.saved : t.connect.save}</Text>
        </Pressable>
      </View>
      {err ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.gold }}>{err}</Text> : null}
      {data ? render(data) : null}
      {data?.today && !logged ? <SysButton label={t.connect.logToday} onPress={log} /> : null}
      {logged ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.connect.loggedIt}</Text> : null}
    </Frame>
  );
}

export default function Connections({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [health, setHealth] = useState(false);
  const line = (s) => <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{s}</Text>;
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{`‹ ${t.windDown.back}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.connect.title}</Text>
            <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.hi}>{t.connect.already}</Label>
              {line(t.connect.alreadyList)}
              {healthAvailable() ? <SysButton label={t.connect.openHealth} tone={color.line} onPress={() => setHealth(true)} /> : null}
            </Frame>
            <Linked user={user} player={player} k="chess" title="Chess.com" sub={t.connect.chessSub} load={chessStats} logSkill="chess"
              render={(d) => (
                <>
                  {line(fill(t.connect.chessRatings, { rapid: d.rapid ?? "–", blitz: d.blitz ?? "–", bullet: d.bullet ?? "–" }))}
                  {d.puzzles ? line(fill(t.connect.chessPuzzles, { n: d.puzzles })) : null}
                  {line(fill(t.connect.chessToday, { n: d.today }))}
                </>
              )} />
            <Linked user={user} player={player} k="github" title="GitHub" sub={t.connect.githubSub} load={githubStats} logSkill="coding"
              render={(d) => (
                <>
                  {line(fill(t.connect.githubLine, { days: d.days30, commits: d.commits30 }))}
                  {line(d.today ? t.connect.githubToday : t.connect.githubNotToday)}
                </>
              )} />
            <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.hi}>{t.connect.soon}</Label>
              {line(t.connect.soonList)}
            </Frame>
          </ScrollView>
        </View>
      </SwipeBack>
      {health ? <HealthPage user={user} player={player} onClose={() => setHealth(false)} /> : null}
    </Modal>
  );
}
