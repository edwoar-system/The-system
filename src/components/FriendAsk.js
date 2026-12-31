// Ask a friend (game/friendAsk.js, lib/friendAsk.js): the asker's screen in the unlock flow, the answer card your
// friends see (Friends tab), and the page anyone with the link can answer on (app/ok/[id].js, no login needed).
import { useState } from "react";
import { Image, Modal, Pressable, ScrollView, Share, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Frame, Glow, Label, SysButton } from "./sys";
import { ASK_MINUTES, REASON_MAX, askState, givenMinutes, pendingAskId } from "../game/friendAsk";
import { answerUnlockAsk, askLink, cancelUnlockAsk, sendUnlockAsk, useAsksToMe, useUnlockAsk } from "../lib/friendAsk";
import { useFriends } from "../lib/social";
import { pickProof } from "../lib/proof";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };

function Chip({ on, label, onPress, disabled }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ checked: !!on, disabled: !!disabled }} disabled={disabled} onPress={onPress}
      style={{ minHeight: 40, minWidth: 56, paddingHorizontal: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent", opacity: disabled ? 0.4 : 1 }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
    </Pressable>
  );
}

// ---- The asker: write why, pick how long, send; then wait for the answer ----
export function FriendAskFlow({ user, player, apps, max, onBack, onYes }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const { friends } = useFriends(user.uid);
  const [askId, setAskId] = useState(() => pendingAskId(player));
  const ask = useUnlockAsk(askId);
  const [reason, setReason] = useState("");
  const [minutes, setMinutes] = useState(Math.min(15, max));
  const [photo, setPhoto] = useState(null);
  const [inApp, setInApp] = useState(true);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const now = Date.now();
  const state = askId ? (ask === undefined ? "loading" : askState(ask, now)) : "write";
  const inAppFriends = (friends ?? []).map((f) => f.uid);
  const text = { fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text };

  const share = (id, a) => Share.share({ message: fill(t.friendAsk.shareText, { name: a?.name ?? player?.name ?? t.home.defaultName, apps: a?.apps ?? apps, min: a?.minutes ?? minutes, reason: a?.reason ?? reason.trim(), link: askLink(id) }) }).catch(() => {});
  async function send() {
    setBusy(true); setMsg(null);
    try {
      const id = await sendUnlockAsk(user.uid, { name: player?.name ?? t.home.defaultName, apps, reason, minutes, photo, to: inApp ? inAppFriends : [] });
      doneFeel();
      setAskId(id);
      share(id);
    } catch (e) { setMsg(e?.message === "empty" ? t.friendAsk.needReason : t.friendAsk.failed); } finally { setBusy(false); }
  }
  async function addPhoto(source) {
    try { const r = await pickProof(source); if (r?.uri) setPhoto(r.uri); else if (r?.denied) setMsg(t.friendAsk.noCamera); } catch { setMsg(t.friendAsk.failed); }
  }
  const again = async () => { if (askId) await cancelUnlockAsk(user.uid, askId).catch(() => null); setAskId(null); setPhoto(null); };

  return (
    <Modal animationType="fade" visible onRequestClose={onBack}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 30, paddingHorizontal: 18, maxWidth: 560, width: "100%", alignSelf: "center", gap: 14 }}>
          <Glow height={360} at={0.2} />
          <Pressable accessibilityRole="button" onPress={onBack} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.gate.back}`}</Text>
          </Pressable>
          <Label tone={color.hi}>{t.friendAsk.title}</Label>

          {state === "write" ? (
            <>
              <Text style={{ ...text, color: color.muted }}>{fill(t.friendAsk.sub, { apps })}</Text>
              <Label>{t.friendAsk.why}</Label>
              <TextInput value={reason} onChangeText={(v) => setReason(v.slice(0, REASON_MAX))} multiline placeholder={t.friendAsk.whyHint} placeholderTextColor={color.muted} accessibilityLabel={t.friendAsk.why}
                style={{ minHeight: 84, borderWidth: 1, borderColor: color.line, padding: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 15, textAlignVertical: "top" }} />
              <Label>{t.friendAsk.howLong}</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {ASK_MINUTES.filter((m) => m <= max).map((m) => <Chip key={m} on={minutes === m} label={`${m} min`} onPress={() => setMinutes(m)} />)}
              </View>
              <Label>{t.friendAsk.photo}</Label>
              {photo ? (
                <View style={{ gap: 6 }}>
                  <Image source={{ uri: photo }} style={{ width: "100%", height: 200, resizeMode: "cover" }} accessibilityIgnoresInvertColors />
                  <Pressable accessibilityRole="button" onPress={() => setPhoto(null)} style={{ minHeight: 40, justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.friendAsk.photoRemove}</Text>
                  </Pressable>
                </View>
              ) : (
                <View style={{ flexDirection: "row", gap: 6 }}>
                  <Chip label={t.friendAsk.camera} onPress={() => addPhoto("camera")} />
                  <Chip label={t.friendAsk.library} onPress={() => addPhoto("library")} />
                </View>
              )}
              {inAppFriends.length ? (
                <Pressable accessibilityRole="switch" accessibilityState={{ checked: inApp }} onPress={() => setInApp((x) => !x)} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 48 }}>
                  <Text style={{ flex: 1, ...text }}>{fill(t.friendAsk.inApp, { n: inAppFriends.length })}</Text>
                  <Chip on={inApp} label={inApp ? t.blocking.on : t.blocking.off} onPress={() => setInApp((x) => !x)} />
                </Pressable>
              ) : null}
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.friendAsk.linkNote}</Text>
              {msg ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{msg}</Text> : null}
              <SysButton label={t.friendAsk.send} disabled={busy || !reason.trim()} onPress={send} />
            </>
          ) : state === "loading" ? (
            <Text style={{ ...text, color: color.muted }}>{t.friendAsk.loading}</Text>
          ) : state === "open" ? (
            <>
              <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF" }}>{t.friendAsk.waiting}</Text>
              <Text style={{ ...text, color: color.muted }}>{fill(t.friendAsk.waitingSub, { min: ask.minutes, time: hm(ask.expiresMs) })}</Text>
              <Frame cut={10} contentStyle={{ padding: 12, gap: 4 }}><Text style={text}>{`“${ask.reason}”`}</Text></Frame>
              <SysButton label={t.friendAsk.shareAgain} onPress={() => share(askId, ask)} />
              <Pressable accessibilityRole="button" onPress={again} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.friendAsk.cancel}</Text>
              </Pressable>
            </>
          ) : state === "yes" ? (
            <>
              <Text style={{ fontFamily: font.bold, fontSize: 22, color: color.accent }}>{fill(t.friendAsk.yes, { name: ask.answer?.name ?? t.friendAsk.aFriend, min: ask.answer?.minutes ?? 0 })}</Text>
              {ask.answer?.text ? <Frame cut={10} contentStyle={{ padding: 12 }}><Text style={text}>{`“${ask.answer.text}”`}</Text></Frame> : null}
              <SysButton label={fill(t.friendAsk.open, { m: ask.answer?.minutes ?? 0 })} onPress={() => onYes(Math.min(max, ask.answer?.minutes ?? 0), askId)} />
            </>
          ) : (
            <>
              <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF" }}>
                {state === "no" ? fill(t.friendAsk.no, { name: ask?.answer?.name ?? t.friendAsk.aFriend }) : state === "expired" ? t.friendAsk.expired : state === "used" ? t.friendAsk.used : t.friendAsk.gone}
              </Text>
              {state === "no" && ask?.answer?.text ? <Frame cut={10} contentStyle={{ padding: 12 }}><Text style={text}>{`“${ask.answer.text}”`}</Text></Frame> : null}
              <SysButton label={t.friendAsk.again} onPress={again} />
            </>
          )}
        </ScrollView>
      </View>
    </Modal>
  );
}

// ---- The answer: what they ask, and yes (how long) or no, with a reason ----
export function AnswerCard({ ask, askName = false, onAnswered }) {
  const { color, font } = useTheme();
  const [text, setText] = useState("");
  const [name, setName] = useState("");
  const [minutes, setMinutes] = useState(ask.minutes);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const choices = [...new Set([...ASK_MINUTES.filter((m) => m < ask.minutes), ask.minutes])];
  async function answer(yes) {
    if (!yes && !text.trim()) { setErr(t.friendAsk.noNeedsReason); return; }
    setBusy(true); setErr(null);
    try { await answerUnlockAsk(ask.id, ask, { yes, text, minutes: givenMinutes(ask.minutes, minutes), name }); tapFeel(); onAnswered?.(yes); }
    catch { setErr(t.friendAsk.answerFailed); } finally { setBusy(false); }
  }
  const body = { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text };
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>{fill(t.friendAsk.asks, { name: ask.name, apps: ask.apps, min: ask.minutes })}</Text>
      <Text style={body}>{`“${ask.reason}”`}</Text>
      {ask.photo ? <Image source={{ uri: ask.photo }} style={{ width: "100%", height: 220, resizeMode: "cover" }} accessibilityIgnoresInvertColors /> : null}
      {askName ? (
        <TextInput value={name} onChangeText={(v) => setName(v.slice(0, 40))} placeholder={t.friendAsk.yourName} placeholderTextColor={color.muted} accessibilityLabel={t.friendAsk.yourName}
          style={{ minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 15 }} />
      ) : null}
      <TextInput value={text} onChangeText={(v) => setText(v.slice(0, REASON_MAX))} multiline placeholder={t.friendAsk.answerHint} placeholderTextColor={color.muted} accessibilityLabel={t.friendAsk.answerHint}
        style={{ minHeight: 64, borderWidth: 1, borderColor: color.line, padding: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 15, textAlignVertical: "top" }} />
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.friendAsk.give}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {choices.map((m) => <Chip key={m} on={minutes === m} label={`${m} min`} onPress={() => setMinutes(m)} />)}
      </View>
      {err ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{err}</Text> : null}
      <View style={{ flexDirection: "row", gap: 8 }}>
        <SysButton label={fill(t.friendAsk.yesBtn, { m: minutes })} disabled={busy} onPress={() => answer(true)} style={{ flex: 1 }} />
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => answer(false)} style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.dangerSoft, 0.5) }}>
          <Text style={{ fontFamily: font.bold, fontSize: 14, letterSpacing: 1, color: "#FF8A96" }}>{t.friendAsk.noBtn}</Text>
        </Pressable>
      </View>
    </View>
  );
}

// ---- Friends tab: requests your friends sent you ----
export function UnlockAsksSection({ user }) {
  const { color, font } = useTheme();
  const list = useAsksToMe(user.uid);
  const [done, setDone] = useState({});
  if (!list.length) return null;
  return (
    <Frame cut={12} style={{ marginHorizontal: 14, marginTop: 12 }} contentStyle={{ padding: 14, gap: 14 }}>
      <Label tone={color.gold}>{t.friendAsk.sectionTitle}</Label>
      {list.map((a) => (done[a.id] != null ? (
        <Text key={a.id} style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{fill(done[a.id] ? t.friendAsk.sentYes : t.friendAsk.sentNo, { name: a.name })}</Text>
      ) : <AnswerCard key={a.id} ask={a} onAnswered={(yes) => setDone((d) => ({ ...d, [a.id]: yes }))} />))}
    </Frame>
  );
}

// ---- The page behind the link (no login) ----
export function AnswerPage({ id }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const ask = useUnlockAsk(id);
  const [answered, setAnswered] = useState(null);
  const state = ask === undefined ? "loading" : askState(ask);
  const text = { fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text, textAlign: "center" };
  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 24, paddingBottom: insets.bottom + 40, paddingHorizontal: 18, maxWidth: 520, width: "100%", alignSelf: "center", gap: 16 }}>
        <Glow height={380} at={0.2} />
        <Text accessibilityRole="header" style={{ textAlign: "center", fontFamily: font.bold, fontSize: 15, letterSpacing: 6, color: "#FFFFFF" }}>{t.friendAsk.pageHeader}</Text>
        {answered != null ? (
          <Text style={text}>{fill(answered ? t.friendAsk.pageYes : t.friendAsk.pageNo, { name: ask?.name ?? "" })}</Text>
        ) : state === "loading" ? (
          <Text style={{ ...text, color: color.muted }}>{t.friendAsk.loading}</Text>
        ) : state === "open" ? (
          <Frame cut={12} contentStyle={{ padding: 16 }}>
            <AnswerCard ask={ask} askName onAnswered={(yes) => { doneFeel(); setAnswered(yes); }} />
          </Frame>
        ) : (
          <Text style={text}>{state === "expired" ? t.friendAsk.pageExpired : state === "gone" ? t.friendAsk.pageGone : t.friendAsk.pageDone}</Text>
        )}
        <Text style={{ textAlign: "center", fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{t.friendAsk.pageAbout}</Text>
      </ScrollView>
    </View>
  );
}
