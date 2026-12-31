// The Instead sheet: what a distraction nudge opens (lib/nudge.js; also "Try it" in App blocking).
// Edward's words: "You've been distracted, don't know what to do? You can think about this question for a while…",
// with other options for people who don't like questions. One suggestion at a time, from your own day, with one
// button that starts it. "Something else" shows another one; "Not for me" stops that kind for good.
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton } from "./sys";
import { ThoughtWriter } from "./Thoughts";
import { nudgeCtx, nudgeDone, nudgeDrop, nudgeNope } from "../lib/nudge";
import { kindReady, kindsOf, nudgeSettings, suggestion, PAY_MAX } from "../game/nudge";
import { questionById } from "../game/questions";
import { courseById } from "../game/courses";
import { go } from "../lib/nav";
import { doneFeel, tapFeel } from "../lib/haptics";
import { todayKey } from "../game/quests";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const W = () => t.instead;
const BREATH = 60; // seconds of box breathing (in 4, hold 4, out 4, hold 4)

// One minute of box breathing: the square grows, holds, shrinks, holds.
function Breathe({ onDone }) {
  const { color, font } = useTheme();
  const [sec, setSec] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setSec((s) => Math.min(BREATH, s + 1)), 1000);
    return () => clearInterval(id);
  }, []);
  const over = sec >= BREATH;
  const phase = Math.floor(sec / 4) % 4;
  const inPhase = (sec % 4) / 4;
  const size = phase === 0 ? 0.45 + 0.55 * inPhase : phase === 1 ? 1 : phase === 2 ? 1 - 0.55 * inPhase : 0.45;
  return (
    <View style={{ alignItems: "center", gap: 14, paddingVertical: 8 }}>
      <View style={{ width: 160, height: 160, alignItems: "center", justifyContent: "center" }}>
        <View style={{ width: 160 * size, height: 160 * size, borderWidth: 2, borderColor: color.accent, backgroundColor: alpha(color.accent, 0.10) }} />
      </View>
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bold, fontSize: 20, letterSpacing: 2, color: "#FFFFFF" }}>{over ? W().breathDone : W().phases[phase]}</Text>
      <Text style={{ fontFamily: font.num, fontSize: 14, color: color.muted }}>{fill(W().left, { s: BREATH - sec })}</Text>
      {over ? <SysButton label={W().didIt} onPress={onDone} style={{ alignSelf: "stretch" }} /> : null}
    </View>
  );
}

export default function Instead({ user, player, data, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const s = nudgeSettings(player?.blocking);
  const ctx = nudgeCtx(user.uid, player);
  // The notification's own suggestion first (with its quest/course/question), then the rest of yours.
  if (data?.q && questionById(data.q)?.kind === "open") ctx.question = { id: data.q, text: questionById(data.q).q };
  if (data?.course && courseById[data.course]) ctx.course = { id: data.course, name: courseById[data.course].name };
  const ready = kindsOf(player, s).filter((k) => kindReady(k, ctx));
  const [cur, setCur] = useState(() => (data?.s && kindReady(data.s, ctx) ? data.s : ready[0] ?? "breathe"));
  const [stage, setStage] = useState(null); // "breathe" | "plan" | "write" | { done }
  const [todo, setTodo] = useState("");
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState(null);
  const closing = useRef(null);
  useEffect(() => () => clearTimeout(closing.current), []);

  const others = ready.filter((k) => k !== cur);
  // The next one in your list (round and round), never the one on screen.
  const next = () => (others.length ? ready[(ready.indexOf(cur) + 1) % ready.length] ?? others[0] : cur);
  const [wrote, setWrote] = useState(null); // the question was answered: the done card when the writer closes
  const another = async (drop) => {
    tapFeel();
    const was = cur;
    setStage(null);
    setNote(drop ? fill(W().dropped, { kind: W().kinds[was] }) : null);
    setCur(next());
    (drop ? nudgeDrop(user.uid, player, was) : nudgeNope(user.uid, player, was)).catch(() => {});
  };

  async function done(kind = cur, extra = {}) {
    if (busy) return;
    setBusy(true);
    try {
      const r = await nudgeDone(user.uid, kind, extra);
      doneFeel();
      setStage({ done: true, coins: r?.coins ?? 0, n: r?.n ?? 1 });
      closing.current = setTimeout(onClose, 2600);
    } catch {
      setNote(W().failed);
    } finally {
      setBusy(false);
    }
  }
  // Leave for a place in the app that does it (the quest, the course): that counts too, without the coin.
  const leaveTo = (place, kind) => { nudgeDone(user.uid, kind, { noCoin: true }).catch(() => {}); onClose(); setTimeout(() => go(place), 350); };

  const text = suggestion(cur, ctx, W());
  const q = cur === "question" && ctx.question ? questionById(ctx.question.id) : null;
  const action = () => {
    tapFeel();
    if (cur === "question" && q) setStage("write");
    else if (cur === "quest" && ctx.quest) leaveTo({ tab: "quests", focus: { id: ctx.quest.id, slot: ctx.quest.slot ?? "main" } }, "quest");
    else if (cur === "learn" && ctx.course) leaveTo({ tab: "learn", course: ctx.course.id }, "learn");
    else if (cur === "breathe") setStage("breathe");
    else if (cur === "plan") setStage("plan");
    else done(cur);
  };
  const label = W().go[cur] ?? W().didIt;
  const paid = player?.nudgeDay?.date === todayKey() ? player.nudgeDay.paid ?? 0 : 0;

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${W().back}`}</Text>
            </Pressable>
            <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 3, color: color.gold }}>{W().sheetTag}</Text>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: "#FFFFFF" }}>{W().sheetTitle}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{W().sheetSub}</Text>
            {stage?.done ? (
              <Frame kind="hero" cut={12} contentStyle={{ padding: 16, gap: 8 }}>
                <Label tone={color.gold}>{W().niceTag}</Label>
                <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>{W().nice}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>
                  {`${stage.coins ? fill(W().coin, { n: stage.coins }) : ""}${fill(W().broken, { n: stage.n })}`}
                </Text>
              </Frame>
            ) : (
              <Frame kind="hero" cut={12} contentStyle={{ padding: 16, gap: 10 }}>
                <Label tone={color.hi}>{W().kinds[cur].toUpperCase()}</Label>
                {stage === "breathe" ? <Breathe onDone={() => done("breathe")} /> : (
                  <>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 18, lineHeight: 26, color: "#FFFFFF" }}>{text}</Text>
                    {stage === "plan" ? (
                      <>
                        <TextInput value={todo} onChangeText={(v) => setTodo(v.slice(0, 120))} placeholder={W().planPh} placeholderTextColor={color.muted} accessibilityLabel={W().planPh} autoFocus
                          style={{ minHeight: 48, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: color.line, backgroundColor: alpha(color.panelBottom, 0.6) }} />
                        <SysButton label={W().planAdd} disabled={!todo.trim() || busy} onPress={() => done("plan", { todo: todo.trim() })} />
                      </>
                    ) : <SysButton label={label} disabled={busy} onPress={action} />}
                  </>
                )}
              </Frame>
            )}
            {stage?.done ? (
              <SysButton label={W().close} onPress={onClose} />
            ) : (
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable accessibilityRole="button" disabled={!others.length} onPress={() => another(false)}
                  style={({ pressed }) => ({ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.line, opacity: others.length ? 1 : 0.4, backgroundColor: pressed ? alpha(color.accent, 0.12) : "transparent" })}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{W().other}</Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={ready.length < 2} onPress={() => another(true)}
                  style={({ pressed }) => ({ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.line, opacity: ready.length < 2 ? 0.4 : 1, backgroundColor: pressed ? alpha(color.accent, 0.12) : "transparent" })}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{W().notForMe}</Text>
                </Pressable>
              </View>
            )}
            {note ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.gold }}>{note}</Text> : null}
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>
              {[data?.at ? fill(data.test ? W().countedTest : W().counted, { n: data.at }) : null, stage?.done ? null : paid < PAY_MAX ? fill(W().payLine, { n: PAY_MAX - paid }) : W().payDone].filter(Boolean).join(" ")}
            </Text>
            <Pressable accessibilityRole="button" onPress={() => { onClose(); setTimeout(() => go({ blocking: true }), 350); }} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{W().change}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </SwipeBack>
      {stage === "write" && q ? (
        <ThoughtWriter user={user} player={player} q={q} date={ctx.date} onClose={() => setStage(wrote ? { done: true, coins: 0, n: wrote.n } : null)}
          onSaved={() => { nudgeDone(user.uid, "question", { noCoin: true }).then((r) => setWrote({ n: r?.n ?? 1 })).catch(() => setWrote({ n: 1 })); }} />
      ) : null}
    </Modal>
  );
}
