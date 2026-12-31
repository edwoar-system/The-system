// Ask your friends (Friends tab): post a short question, your friends answer it. Data: lib/asks.js.
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { answerAsk, closeAsk, deleteAsk, postAsk, useAsks } from "../lib/asks";
import { ASK_MAX, ASK_OPEN_MAX, answeredBy } from "../game/asks";
import { Frame, Label, SysButton } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import { doneFeel } from "../lib/haptics";
import { clearDraft, useDraft } from "../lib/draft";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function AskCard({ user, player, ask, mine }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const [reply, setReply] = useDraft(`ask-reply:${ask.id}`);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const answers = ask.answers ?? [];
  const replied = answeredBy(ask, user.uid);
  const send = async () => {
    setBusy(true); setErr(null);
    try { await answerAsk(ask.id, user.uid, player.name, reply); setReply(""); clearDraft(`ask-reply:${ask.id}`); doneFeel(); } catch { setErr(t.asks.failed); } finally { setBusy(false); }
  };
  return (
    <Frame cut={10} tone={!mine && !replied && ask.open ? color.frame : undefined} contentStyle={{ padding: 12, gap: 8 }}>
      <Pressable accessibilityRole="button" onPress={() => setOpen(!open)} style={{ gap: 4 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{mine ? t.asks.you : ask.name}</Text>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{ask.text}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, color: answers.length ? color.accent : color.muted }}>
          {answers.length ? fill(answers.length === 1 ? t.asks.answersOne : t.asks.answers, { n: answers.length }) : t.asks.noAnswers}{ask.open ? "" : ` · ${t.asks.closed}`}
        </Text>
      </Pressable>
      {open ? (
        <View style={{ gap: 8 }}>
          {answers.map((a, i) => (
            <View key={`${a.uid}${i}`} style={{ gap: 2, paddingLeft: 10, borderLeftWidth: 2, borderLeftColor: alpha(color.accent, 0.35) }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{a.uid === user.uid ? t.asks.you : a.name}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{a.text}</Text>
            </View>
          ))}
          {!mine && ask.open ? (
            <View style={{ gap: 6 }}>
              <TextInput value={reply} onChangeText={setReply} placeholder={t.asks.replyPh} placeholderTextColor={color.muted} multiline maxLength={ASK_MAX} accessibilityLabel={t.asks.replyPh}
                style={{ minHeight: 44, borderWidth: 1, borderColor: color.line, padding: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
              <SysButton label={t.asks.reply} disabled={busy || !reply.trim()} onPress={send} />
            </View>
          ) : null}
          {mine ? (
            <View style={{ flexDirection: "row", gap: 16 }}>
              {ask.open ? (
                <Pressable accessibilityRole="button" onPress={() => closeAsk(ask.id).catch(() => setErr(t.asks.failed))} style={{ minHeight: 36, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.asks.close}</Text>
                </Pressable>
              ) : null}
              <Pressable accessibilityRole="button" onPress={() => deleteAsk(ask.id).catch(() => setErr(t.asks.failed))} style={{ minHeight: 36, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.asks.remove}</Text>
              </Pressable>
            </View>
          ) : null}
          {err ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.gold }}>{err}</Text> : null}
        </View>
      ) : null}
    </Frame>
  );
}

export default function AsksSection({ user, player, friends }) {
  const { color, font } = useTheme();
  const { mine, theirs, error } = useAsks(user.uid);
  const [text, setText] = useDraft("ask");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const openMine = (mine ?? []).filter((a) => a.open).length;
  const post = async () => {
    setBusy(true); setMsg(null);
    try { await postAsk(user.uid, player.name, friends, text); setText(""); clearDraft("ask"); doneFeel(); setMsg(t.asks.posted); }
    catch (e) { setMsg(e.message === "no-friends" ? t.asks.noFriends : t.asks.failed); }
    finally { setBusy(false); }
  };
  const list = [...(theirs ?? []).map((a) => ({ a, mine: false })), ...(mine ?? []).map((a) => ({ a, mine: true }))]
    .sort((x, y) => (y.a.atMs ?? 0) - (x.a.atMs ?? 0)).slice(0, 12);
  return (
    <View style={{ gap: 10, paddingHorizontal: 14, marginTop: 22 }}>
      <Label tone={color.hi}>{t.asks.title}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.asks.sub}</Text>
      {error ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.gold }}>{t.asks.rulesMissing}</Text> : null}
      {openMine < ASK_OPEN_MAX ? (
        <View style={{ gap: 6 }}>
          <TextInput value={text} onChangeText={setText} placeholder={t.asks.ph} placeholderTextColor={color.muted} multiline maxLength={ASK_MAX} accessibilityLabel={t.asks.ph}
            style={{ minHeight: 60, borderWidth: 1, borderColor: color.line, padding: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14, textAlignVertical: "top" }} />
          <SysButton label={t.asks.post} disabled={busy || !text.trim()} onPress={post} />
        </View>
      ) : <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.asks.max, { n: ASK_OPEN_MAX })}</Text>}
      {msg ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.accent }}>{msg}</Text> : null}
      {list.map(({ a, mine: m }) => <AskCard key={a.id} user={user} player={player} ask={a} mine={m} />)}
    </View>
  );
}
