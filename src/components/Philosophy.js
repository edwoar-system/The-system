// Philosophy in the Learn tab: schools, lessons you read right here, and "for situations" (for yourself or a
// friend). A lesson: in short, the text, key words, use it today, a question, and a check. Passing the check
// marks it read (once, with the reading's reward). Content: game/philo. One window with its own back stack.
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { PROBLEMS, SCHOOLS, SITUATIONS, THINKERS, problemById, schoolById, thinkerOfDay } from "../game/philo";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import { todayKey } from "../game/quests";
import { completeQuest, currentDay } from "../lib/day";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Coins, Frame, Label, SysButton } from "./sys";
import SwipeBack from "./SwipeBack";
import { Combo, ComboList, OwnLesson, OwnList, PathHome, PathLesson, PathList, Toolbox } from "./PhiloPath";
import { PATH, comboById, nextLesson, pathById, pathCount } from "../game/philo/path";
import Fold, { FoldList } from "./Fold";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import SkillLink from "./SkillLink";
import { ThoughtToday, ThoughtsBody } from "./Thoughts";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const readSet = (player, school) => {
  const legacy = player?.philosophy?.[school] ?? 0;
  return new Set([...(player?.philoRead?.[school] ?? []), ...Array.from({ length: legacy }, (_, i) => i)]);
};
// The same option order every time for a question (no jumping around between renders).
function shuffled(q) {
  const opts = [q.right, ...q.wrong];
  let h = 0;
  for (const ch of q.q) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const k = h % opts.length;
  return [...opts.slice(k), ...opts.slice(0, k)];
}

function Row({ title, sub, right, onPress, first, done }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => ({ minHeight: 54, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: first ? 0 : 1, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1, gap: 2, paddingVertical: 10 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: done ? color.muted : "#FFFFFF" }}>{done ? `✓ ${title}` : title}</Text>
        {sub ? <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.muted }}>{sub}</Text> : null}
      </View>
      {right ? <Text style={{ fontFamily: font.num, fontSize: 12, color: color.purple }}>{right}</Text> : null}
      <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>›</Text>
    </Pressable>
  );
}

function Section({ label, children }) {
  const { color } = useTheme();
  return (
    <View style={{ gap: 8 }}>
      <Label tone={color.hi}>{label}</Label>
      {children}
    </View>
  );
}

// A list with small diamond bullets.
function Bullets({ items, strong }) {
  const { color, font } = useTheme();
  return (
    <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
      {items.map((x, i) => (
        <View key={i} style={{ flexDirection: "row", gap: 10 }}>
          <View style={{ width: 6, height: 6, marginTop: 8, backgroundColor: color.frame, transform: [{ rotate: "45deg" }] }} />
          <Text style={{ flex: 1, fontFamily: strong ? font.bodyMedium : font.body, fontSize: 15, lineHeight: 22, color: strong ? "#FFFFFF" : color.text }}>{x}</Text>
        </View>
      ))}
    </Frame>
  );
}

function Thinker({ x }) {
  const { color, font } = useTheme();
  return (
    <View style={{ gap: 3, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line }}>
      <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{x.name}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 12, color: color.accent }}>{x.when}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{x.how}</Text>
    </View>
  );
}

function Body({ children, muted, italic }) {
  const { color, font } = useTheme();
  return <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 25, color: muted ? color.muted : color.text, fontStyle: italic ? "italic" : "normal" }}>{children}</Text>;
}

// First what you came for: today's question and the philosophies, each with what it says in one line. The rest is one
// line each, open when you want it (Dec 31, Edward: "for every philosophy, already what they mean… it needs to be
// placed at a better place").
function Home({ user, player, go, onFlashcards }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null);
  const today = thinkerOfDay(todayKey(), player?.profile?.schools);
  const f = t.philo;
  const next = nextLesson(player);
  const morning = player?.philoMorning === true || player?.philoMorning === "thinker" ? "thinker" : player?.philoMorning === "path" ? "path" : "off";
  const fold = (id, title, value, body) => <Fold key={id} title={title} value={value} open={open === id} onToggle={() => setOpen(open === id ? null : id)}>{open === id ? body() : null}</Fold>;
  const small = { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted };
  return (
    <>
      {/* Question of the day: a question or an exercise to think about and write on (components/Thoughts.js). */}
      <Section label={t.thoughts.card}>
        <ThoughtToday user={user} player={player} onAll={() => go({ kind: "thoughts" })} />
      </Section>
      <Section label={f.schools}>
        <Text style={small}>{f.schoolsSub}</Text>
        <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
          {SCHOOLS.map((s, i) => {
            const n = readSet(player, s.id).size;
            return (
              <Pressable key={s.id} accessibilityRole="button" onPress={() => go({ kind: "school", id: s.id })}
                style={({ pressed }) => ({ paddingVertical: 12, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: i ? 1 : 0, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
                <View style={{ flex: 1, gap: 3 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{s.name}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{f.means[s.id]}</Text>
                </View>
                {n ? <Text style={{ fontFamily: font.num, fontSize: 12, color: color.purple }}>{`${Math.min(n, s.lessons.length)}/${s.lessons.length}`}</Text> : null}
                <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>›</Text>
              </Pressable>
            );
          })}
        </Frame>
      </Section>
      <Section label={f.more}>
        <FoldList>
          {fold("path", f.pathName, next ? fill(f.pathValue, { who: next.who, n: pathCount(player), of: PATH.length }) : fill(f.pathDone, { n: PATH.length }), () => <PathHome user={user} player={player} go={go} />)}
          {fold("problems", f.problemsName, fill(f.problemsValue, { n: PROBLEMS.length }), () => (
            <>
              <Text style={small}>{f.struggleSub}</Text>
              {PROBLEMS.map((p, i) => <Row key={p.id} first={i === 0} title={p.problem} sub={p.schools.map((s) => schoolById[s]?.name).filter(Boolean).join(", ")} onPress={() => go({ kind: "problem", id: p.id })} />)}
            </>
          ))}
          {fold("situations", f.situationsName, SITUATIONS.slice(0, 3).map((s) => f.situationNames[s.id]).join(", "), () => (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {SITUATIONS.map((s) => (
                <Pressable key={s.id} accessibilityRole="button" onPress={() => go({ kind: "situation", id: s.id })}
                  style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.28), backgroundColor: pressed ? alpha(color.accent, 0.14) : "transparent" })}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{f.situationNames[s.id]}</Text>
                </Pressable>
              ))}
            </View>
          ))}
          {fold("thinkers", fill(f.thinkersName, { n: THINKERS.length }), f.thinkersValue, () => THINKERS.map((x, i) => (
            <Row key={x.name} first={i === 0} title={x.name} sub={x.how} onPress={() => go({ kind: "school", id: x.school })} />
          )))}
          {onFlashcards ? fold("flash", f.flashName, f.flashValue, () => (
            <>
              <Text style={small}>{f.flashSub}</Text>
              <SysButton label={f.flashGo} onPress={onFlashcards} />
            </>
          )) : null}
          {fold("morning", f.morningName, morning === "off" ? f.morningNone : f.morningKinds[morning], () => (
            <>
              <Text style={small}>{f.morningSub}</Text>
              {/* Your choice: nothing, the thinker of the day (short), or the next morning path lesson (long). */}
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {[["off", false], ["thinker", true], ["path", "path"]].map(([k, v]) => {
                  const sel = morning === k;
                  return (
                    <Pressable key={k} accessibilityRole="radio" accessibilityState={{ checked: sel }} onPress={() => { tapFeel(); setDoc(doc(db, "players", user.uid), { philoMorning: v, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {}); }}
                      style={{ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: sel ? color.frame : color.line, backgroundColor: sel ? alpha(color.accent, 0.14) : "transparent" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: sel ? "#FFFFFF" : color.text }}>{f.morningKinds[k]}</Text>
                    </Pressable>
                  );
                })}
              </View>
              <Pressable accessibilityRole="button" onPress={() => go({ kind: "school", id: today.school })} style={{ gap: 3 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1.5, color: color.hi }}>{f.todayThinker}</Text>
                <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{`${today.name} · ${today.schoolName}`}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{today.how}</Text>
                {today.question ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 21, color: color.accent }}>{today.question}</Text> : null}
              </Pressable>
            </>
          ))}
        </FoldList>
      </Section>
    </>
  );
}

function School({ player, id, go }) {
  const { color, font } = useTheme();
  const s = schoolById[id];
  const read = readSet(player, id);
  return (
    <>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 25, color: color.hi }}>{t.philo.means[id]}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.accent }}>{`${s.who}. ${s.when}`}</Text>
      {s.define?.length ? <Section label={t.philo.whatItIs}>{s.define.map((p, i) => <Body key={i}>{p}</Body>)}</Section> : null}
      {s.whenHelps?.length ? <Section label={t.philo.whenHelps}><Bullets items={s.whenHelps} strong /></Section> : null}
      {s.why?.length ? <Section label={t.philo.whyHelps}><Bullets items={s.why} /></Section> : null}
      {s.use?.length ? <Section label={t.philo.howUse}><Bullets items={s.use} /></Section> : null}
      {s.ask?.length ? <Section label={t.philo.askYourself}><Bullets items={s.ask} strong /></Section> : null}
      <Section label={t.philo.overview}>
        {s.overview.map((p, i) => <Body key={i}>{p}</Body>)}
      </Section>
      {s.thinkers?.length ? (
        <Section label={t.philo.theThinkers}>
          <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingBottom: 4 }}>{s.thinkers.map((x) => <Thinker key={x.name} x={x} />)}</Frame>
        </Section>
      ) : null}
      {s.myths?.length ? <Section label={t.philo.myths}><Bullets items={s.myths} /></Section> : null}
      <Section label={t.philo.ideas}>
        <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
          {s.ideas.map((x, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 10 }}>
              <View style={{ width: 6, height: 6, marginTop: 8, backgroundColor: color.frame, transform: [{ rotate: "45deg" }] }} />
              <Text style={{ flex: 1, fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>{x}</Text>
            </View>
          ))}
        </Frame>
      </Section>
      <Section label={fill(t.philo.lessons, { n: Math.min(read.size, s.lessons.length), of: s.lessons.length })}>
        <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
          {s.lessons.map((l, i) => <Row key={l.title} first={i === 0} done={read.has(i)} title={`${i + 1}. ${l.title}`} sub={l.intro} onPress={() => go({ kind: "lesson", id, n: i })} />)}
        </Frame>
      </Section>
    </>
  );
}

function Check({ quiz, onPassed }) {
  const { color, font } = useTheme();
  const [picked, setPicked] = useState({});
  const passed = quiz.every((q, i) => picked[i] === q.right);
  useEffect(() => { if (passed) onPassed?.(); }, [passed, onPassed]);
  return (
    <Section label={t.philo.check}>
      {quiz.map((q, i) => {
        const p = picked[i];
        return (
          <Frame key={i} cut={10} contentStyle={{ padding: 14, gap: 8 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{q.q}</Text>
            {shuffled(q).map((o) => {
              const right = o === q.right;
              const shown = p === o;
              const tone = shown ? (right ? color.accent : color.dangerSoft) : alpha(color.accent, 0.24);
              return (
                <Pressable key={o} accessibilityRole="radio" accessibilityState={{ checked: shown }} disabled={p === q.right}
                  onPress={() => { tapFeel(); setPicked((x) => ({ ...x, [i]: o })); }}
                  style={{ minHeight: 44, paddingHorizontal: 12, paddingVertical: 10, justifyContent: "center", borderWidth: 1, borderColor: tone, backgroundColor: shown ? alpha(color.accent, 0.08) : "transparent" }}>
                  <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: shown ? "#FFFFFF" : color.text }}>{o}</Text>
                </Pressable>
              );
            })}
            {p ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: p === q.right ? color.accent : color.muted }}>{`${p === q.right ? t.philo.right : t.philo.wrong} ${q.why}`}</Text> : null}
          </Frame>
        );
      })}
      {passed ? <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.purple, textAlign: "center" }}>{t.philo.wellDone}</Text> : null}
    </Section>
  );
}

function Lesson({ user, player, id, n, go }) {
  const { color, font } = useTheme();
  const s = schoolById[id];
  const l = s.lessons[n];
  const already = readSet(player, id).has(n);
  const [passed, setPassed] = useState(false);
  const [state, setState] = useState(null); // null | saving | { coins, xp } | error
  async function markRead() {
    setState("saving");
    const qid = `g:philo:${id}:${n}`;
    // On today's board (as a main quest or an extra one): that quest is done with it.
    const day = currentDay(player, user.uid);
    const open = (list) => (list ?? []).some((x) => x.id === qid && !x.done);
    try {
      const r = await completeQuest(user.uid, qid, open(day.mains) ? "main" : open(day.guild) ? "guild" : "lesson");
      doneFeel();
      setState({ coins: r.coins, xp: r.xp });
    } catch (e) {
      setState(e.message === "already-done" ? { coins: 0, xp: 0 } : "error");
    }
  }
  const next = s.lessons[n + 1] ? { kind: "lesson", id, n: n + 1 } : null;
  return (
    <>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{`${s.name}  ·  ${l.source}`}</Text>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: color.hi }}>{l.intro}</Text>
      <Section label={t.philo.inShort}><Body>{l.summary}</Body></Section>
      <Section label={t.philo.text}>
        <Frame cut={12} contentStyle={{ padding: 16, gap: 12 }}>
          {l.text.map((p, i) => <Body key={i}>{p}</Body>)}
        </Frame>
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{l.note || t.philo.defaultNote}</Text>
      </Section>
      <Section label={t.philo.terms}>
        {l.terms.map(([k, v]) => (
          <Text key={k} style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>
            <Text style={{ fontFamily: font.bodyBold, color: "#FFFFFF" }}>{`${k}: `}</Text>{v}
          </Text>
        ))}
      </Section>
      <Section label={t.philo.useIt}><Body>{l.practice}</Body></Section>
      <Section label={t.philo.think}><Body italic>{l.question}</Body></Section>
      <Check key={`${id}${n}`} quiz={l.quiz} onPassed={setPassed.bind(null, true)} />
      {already && !(state && typeof state === "object") ? <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.purple, textAlign: "center" }}>{t.philo.alreadyRead}</Text> : null}
      {state && typeof state === "object" ? (
        <View style={{ flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 12 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.purple }}>{t.philo.marked}</Text>
          {state.coins ? <Coins value={state.coins} sign="+" size={14} /> : null}
          {state.xp ? <Text style={{ fontFamily: font.num, fontSize: 13, color: color.accent }}>{`+${state.xp} EXP`}</Text> : null}
        </View>
      ) : null}
      {!already && !(state && typeof state === "object") ? (
        <SysButton label={state === "saving" ? t.philo.saving : passed ? t.philo.markRead : t.philo.passFirst} onPress={markRead} disabled={!passed || state === "saving"} />
      ) : null}
      {state === "error" ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.philo.failed}</Text> : null}
      {next ? (
        <Pressable accessibilityRole="button" onPress={() => go(next, true)} style={{ minHeight: 48, justifyContent: "center", alignItems: "flex-end" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{fill(t.philo.next, { title: s.lessons[n + 1].title })}</Text>
        </Pressable>
      ) : null}
    </>
  );
}

function Problem({ player, id, go }) {
  const { color, font } = useTheme();
  const p = problemById[id];
  const [sid, n] = p.start;
  const first = schoolById[sid]?.lessons[n];
  return (
    <>
      <Body>{p.why}</Body>
      {first ? (
        <Section label={t.philo.startHere}>
          <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
            <Row first done={readSet(player, sid).has(n)} title={first.title} sub={`${schoolById[sid].name}: ${first.intro}`} onPress={() => go({ kind: "lesson", id: sid, n })} />
          </Frame>
        </Section>
      ) : null}
      {p.schools.map((s) => schoolById[s]).filter(Boolean).map((s) => (
        <Section key={s.id} label={s.name}>
          <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: color.hi }}>{t.philo.means[s.id]}</Text>
            {s.define?.[0] ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{s.define[0]}</Text> : null}
            {s.ask?.[0] ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 21, color: color.accent }}>{s.ask[0]}</Text> : null}
            <SysButton label={fill(t.philo.openSchool, { name: s.name })} tone={color.line} onPress={() => go({ kind: "school", id: s.id })} />
          </Frame>
        </Section>
      ))}
    </>
  );
}

function Situation({ player, id, go }) {
  const { color, font } = useTheme();
  const sit = SITUATIONS.find((s) => s.id === id);
  return (
    <>
      <Body>{t.philo.situationAdvice[id]}</Body>
      <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
        {sit.refs.map(([sid, n], i) => {
          const l = schoolById[sid].lessons[n];
          return <Row key={`${sid}${n}`} first={i === 0} done={readSet(player, sid).has(n)} title={l.title} sub={`${schoolById[sid].name}: ${l.intro}`} onPress={() => go({ kind: "lesson", id: sid, n })} />;
        })}
      </Frame>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.philo.forFriend}</Text>
    </>
  );
}

export default function Philosophy({ user, player, onClose, start, onFlashcards }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [stack, setStack] = useState(start ? [{ kind: "home" }, start] : [{ kind: "home" }]);
  const top = stack[stack.length - 1];
  const go = (page, replace = false) => setStack((s) => (replace ? [...s.slice(0, -1), page] : [...s, page]));
  const back = () => (stack.length > 1 ? setStack((s) => s.slice(0, -1)) : onClose());
  const title = useMemo(() => {
    if (top.kind === "school") return schoolById[top.id].name;
    if (top.kind === "lesson") return schoolById[top.id].lessons[top.n].title;
    if (top.kind === "situation") return t.philo.situationNames[top.id];
    if (top.kind === "problem") return problemById[top.id].problem;
    if (top.kind === "path") return pathById[top.id].title;
    if (top.kind === "pathList") return t.path.all;
    if (top.kind === "toolbox") return t.path.toolbox;
    if (top.kind === "comboList") return t.path.useTitle;
    if (top.kind === "combo") return comboById[top.id].title;
    if (top.kind === "ownList") return t.path.own;
    if (top.kind === "own") return t.path.ownLabel;
    if (top.kind === "thoughts") return t.thoughts.title;
    return t.philo.title;
  }, [top]);
  const backLabel = stack.length > 1 ? (stack[stack.length - 2].kind === "home" ? t.philo.title : stack[stack.length - 2].kind === "school" ? schoolById[stack[stack.length - 2].id].name : t.philo.back) : t.learn.title;
  return (
    <Modal animationType="slide" visible onRequestClose={back}>
      <SwipeBack home onBack={back}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView key={`${top.kind}${top.id ?? ""}${top.n ?? ""}`} keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48, paddingHorizontal: 16, maxWidth: 620, width: "100%", alignSelf: "center", gap: 16 }}>
            <Pressable accessibilityRole="button" onPress={back} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${backLabel}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: "#FFFFFF" }}>{title}</Text>
            {top.kind === "home" ? <SkillLink skill="philosophy" from={{ tab: "learn" }} style={{ marginTop: -8 }} /> : null}
            {top.kind === "home" ? <Home user={user} player={player} go={go} onFlashcards={onFlashcards} /> : null}
            {top.kind === "problem" ? <Problem player={player} id={top.id} go={go} /> : null}
            {top.kind === "school" ? <School player={player} id={top.id} go={go} /> : null}
            {top.kind === "lesson" ? <Lesson key={`${top.id}${top.n}`} user={user} player={player} id={top.id} n={top.n} go={go} /> : null}
            {top.kind === "situation" ? <Situation player={player} id={top.id} go={go} /> : null}
            {top.kind === "path" ? <PathLesson key={top.id} user={user} player={player} lesson={pathById[top.id]} go={go} /> : null}
            {top.kind === "pathList" ? <PathList player={player} go={go} /> : null}
            {top.kind === "toolbox" ? <Toolbox player={player} go={go} /> : null}
            {top.kind === "comboList" ? <ComboList go={go} /> : null}
            {top.kind === "combo" ? <Combo key={top.id} user={user} id={top.id} /> : null}
            {top.kind === "ownList" ? <OwnList user={user} player={player} go={go} /> : null}
            {top.kind === "own" ? <OwnLesson key={top.id} user={user} player={player} id={top.id} go={go} /> : null}
            {top.kind === "thoughts" ? <ThoughtsBody user={user} player={player} /> : null}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
