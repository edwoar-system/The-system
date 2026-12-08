// The morning path pages inside Philosophy: a long lesson (story, key words, examples, toolbox question, exercise,
// reflection), the list of lessons, your toolbox, "use the toolbox" situations and your own pasted lessons.
import { useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { COMBOS, PATH, comboById, myTools, nextLesson, parsePasted, pathById, pathCount, pathDone, readMinutes } from "../game/philo/path";
import { deleteOwnLesson, finishPath, saveOwnLesson, useOwnLessons } from "../lib/philoPath";
import { completeQuest } from "../lib/day";
import { didId } from "../game/didit";
import { doneFeel } from "../lib/haptics";
import { Frame, Label, SysButton } from "./sys";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { clearDraft, useDraft } from "../lib/draft";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Row({ title, sub, right, onPress, first, done }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 52, paddingVertical: 10, flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: first ? 0 : 1, borderTopColor: color.line }}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: done ? color.muted : "#FFFFFF" }}>{done ? `✓ ${title}` : title}</Text>
        {sub ? <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{sub}</Text> : null}
      </View>
      {right ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{right}</Text> : null}
    </Pressable>
  );
}

function Answer({ value, onChange, placeholder }) {
  const { color, font } = useTheme();
  return (
    <TextInput value={value} onChangeText={onChange} multiline placeholder={placeholder} placeholderTextColor={color.muted} accessibilityLabel={placeholder} maxLength={1000}
      style={{ minHeight: 80, padding: 10, fontFamily: font.body, fontSize: 15, lineHeight: 21, color: "#FFFFFF", borderWidth: 1, borderColor: color.frame, textAlignVertical: "top" }} />
  );
}

// One lesson, from the path or pasted by you.
export function PathLesson({ user, player, lesson, ownId = null, go, onDone }) {
  const { color, font } = useTheme();
  const id = ownId ? `own:${ownId}` : lesson.id;
  const done = pathDone(player, id);
  const [answer, setAnswer] = useDraft(`path:${id}`, player?.philoPath?.answers?.[id] ?? "");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const n = ownId ? null : PATH.findIndex((l) => l.id === lesson.id);
  const nextId = n != null && PATH[n + 1] ? PATH[n + 1].id : null;
  async function finish() {
    setBusy(true); setMsg(null);
    try { await finishPath(user.uid, id, answer, readMinutes(lesson), lesson.who ?? lesson.title); clearDraft(`path:${id}`); doneFeel(); setMsg(t.path.saved); onDone?.(); }
    catch { setMsg(t.path.failed); } finally { setBusy(false); }
  }
  const P = ({ children }) => <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 25, color: color.text }}>{children}</Text>;
  return (
    <View style={{ gap: 14 }}>
      <Text style={{ fontFamily: font.body, fontSize: 13, color: color.accent }}>{[ownId ? t.path.ownLabel : fill(t.path.dayOf, { n: n + 1, of: PATH.length }), lesson.dates, fill(t.path.minutes, { n: readMinutes(lesson) })].filter(Boolean).join(" · ")}</Text>
      {ownId || (lesson.who && lesson.who !== lesson.title) ? <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>{ownId ? lesson.title : lesson.who}</Text> : null}
      {lesson.hook ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 25, color: "#FFFFFF" }}>{lesson.hook}</Text> : null}
      {lesson.sections.map((s, i) => (
        <View key={i} style={{ gap: 10 }}>
          {s.h ? <Text accessibilityRole="header" style={{ marginTop: 6, fontFamily: font.bold, fontSize: 18, lineHeight: 24, color: "#FFFFFF" }}>{s.h}</Text> : null}
          {s.blocks.map((b, j) => (b.k === "term" ? (
            <Frame key={j} cut={8} contentStyle={{ padding: 12, gap: 2 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF" }}>{b.word}</Text>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{b.reading}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{b.meaning}</Text>
            </Frame>
          ) : b.k === "bullet" ? (
            <View key={j} style={{ flexDirection: "row", gap: 10, paddingLeft: 4 }}>
              <View style={{ width: 6, height: 6, marginTop: 10, backgroundColor: color.frame, transform: [{ rotate: "45deg" }] }} />
              <View style={{ flex: 1 }}><P>{b.text}</P></View>
            </View>
          ) : b.k === "quote" ? (
            <Text key={j} style={{ paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: color.frame, fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 24, color: "#FFFFFF" }}>{b.text}</Text>
          ) : <P key={j}>{b.text}</P>))}
        </View>
      ))}
      {lesson.tool ? (
        <Frame cut={12} tone={color.gold} contentStyle={{ padding: 14, gap: 6 }}>
          <Label tone={color.gold}>{t.path.toolLabel}</Label>
          <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 23, color: "#FFFFFF" }}>{lesson.tool.q}</Text>
          {lesson.tool.rule ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{lesson.tool.rule}</Text> : null}
        </Frame>
      ) : null}
      {lesson.exercise ? (
        <View style={{ gap: 6 }}>
          <Label tone={color.hi}>{t.path.exercise}</Label>
          <P>{lesson.exercise}</P>
        </View>
      ) : null}
      <View style={{ gap: 8 }}>
        <Label tone={color.hi}>{t.path.reflect}</Label>
        {lesson.reflect ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 24, color: "#FFFFFF" }}>{lesson.reflect}</Text> : null}
        <Answer value={answer} onChange={setAnswer} placeholder={t.path.answerPh} />
        <SysButton label={done ? t.path.saveAgain : t.path.finish} disabled={busy || !answer.trim()} onPress={finish} />
        <Text style={{ fontFamily: font.body, fontSize: 12, color: msg ? color.accent : color.muted }}>{msg ?? t.path.finishSub}</Text>
      </View>
      {nextId && done && go ? <SysButton label={fill(t.path.next, { who: pathById[nextId].who })} tone={color.line} onPress={() => go({ kind: "path", id: nextId }, true)} /> : null}
      {ownId && go ? (
        <Pressable accessibilityRole="button" onPress={() => deleteOwnLesson(user.uid, ownId).then(() => go(null)).catch(() => {})} style={{ minHeight: 40, justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.path.deleteOwn}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

// On Philosophy home: today's lesson, the list, the toolbox, situations, your own lessons.
export function PathHome({ user, player, go }) {
  const { color, font } = useTheme();
  const next = nextLesson(player);
  const own = useOwnLessons(user?.uid) ?? [];
  return (
    <View style={{ gap: 10 }}>
      <Label tone={color.hi}>{t.path.title}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{fill(t.path.sub, { n: pathCount(player), of: PATH.length })}</Text>
      {next ? (
        <Pressable accessibilityRole="button" onPress={() => go({ kind: "path", id: next.id })}>
          <Frame cut={12} tone={color.frame} contentStyle={{ padding: 14, gap: 4 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1.5, color: color.hi }}>{fill(t.path.today, { n: PATH.indexOf(next) + 1, min: readMinutes(next) })}</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{next.who}</Text>
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: color.text }}>{next.title}</Text>
          </Frame>
        </Pressable>
      ) : <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.purple }}>{t.path.allDone}</Text>}
      <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
        <Row first title={t.path.all} sub={fill(t.path.allSub, { n: PATH.length })} onPress={() => go({ kind: "pathList" })} />
        <Row title={t.path.toolbox} sub={fill(t.path.toolboxSub, { n: myTools(player).length })} onPress={() => go({ kind: "toolbox" })} />
        <Row title={t.path.useTitle} sub={t.path.useSub} onPress={() => go({ kind: "comboList" })} />
        <Row title={t.path.own} sub={own.length ? fill(t.path.ownCount, { n: own.length }) : t.path.ownSub} onPress={() => go({ kind: "ownList" })} />
      </Frame>
    </View>
  );
}

export function PathList({ player, go }) {
  const { color } = useTheme();
  return (
    <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
      {PATH.map((l, i) => <Row key={l.id} first={i === 0} done={pathDone(player, l.id)} title={`${i + 1}. ${l.who}`} sub={l.title} right={fill(t.path.minutes, { n: readMinutes(l) })} onPress={() => go({ kind: "path", id: l.id })} />)}
      <View style={{ height: 6, backgroundColor: color.bg }} />
    </Frame>
  );
}

export function Toolbox({ player, go }) {
  const { color, font } = useTheme();
  const mine = new Set(myTools(player).map((l) => l.id));
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{t.path.toolboxIntro}</Text>
      {PATH.filter((l) => l.tool && l.id !== "toolbox").map((l) => (
        <Pressable key={l.id} accessibilityRole="button" onPress={() => go({ kind: "path", id: l.id })}>
          <Frame cut={10} tone={mine.has(l.id) ? color.gold : undefined} contentStyle={{ padding: 12, gap: 3, opacity: mine.has(l.id) ? 1 : 0.55 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: mine.has(l.id) ? color.gold : color.muted }}>{mine.has(l.id) ? l.who : `${l.who} · ${t.path.locked}`}</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{l.tool.q}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{l.tool.rule}</Text>
          </Frame>
        </Pressable>
      ))}
    </View>
  );
}

export function ComboList({ go }) {
  return (
    <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
      {COMBOS.map((c, i) => <Row key={c.id} first={i === 0} title={c.title} sub={c.situation} onPress={() => go({ kind: "combo", id: c.id })} />)}
    </Frame>
  );
}

// Run a situation through the toolbox: one question per thinker, write a line each.
export function Combo({ user, id }) {
  const { color, font } = useTheme();
  const c = comboById[id];
  const [notes, setNotes] = useState(c.steps.map(() => ""));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  async function finish() {
    setBusy(true);
    try {
      await completeQuest(user.uid, didId("philosophy", "train", 10), "did", null, { note: `${c.title}: ${notes.find((x) => x.trim()) ?? ""}`.slice(0, 80) });
      doneFeel(); setMsg(t.path.saved);
    } catch { setMsg(t.path.failed); } finally { setBusy(false); }
  }
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: "#FFFFFF" }}>{c.situation}</Text>
      {c.steps.map(([who, q], i) => (
        <View key={i} style={{ gap: 6 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{`${i + 1}. ${pathById[who]?.who ?? who}`}</Text>
          <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{q}</Text>
          <TextInput value={notes[i]} onChangeText={(v) => setNotes((list) => list.map((x, j) => (j === i ? v : x)))} multiline maxLength={300} placeholder={t.path.linePh} placeholderTextColor={color.muted} accessibilityLabel={q}
            style={{ minHeight: 44, padding: 10, fontFamily: font.body, fontSize: 14, color: "#FFFFFF", borderWidth: 1, borderColor: color.line }} />
        </View>
      ))}
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{c.after}</Text>
      <SysButton label={t.path.comboDone} disabled={busy || !notes.some((x) => x.trim())} onPress={finish} />
      {msg ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.accent }}>{msg}</Text> : null}
    </View>
  );
}

export function OwnList({ user, player, go }) {
  const { color, font } = useTheme();
  const own = useOwnLessons(user?.uid) ?? [];
  const [title, setTitle] = useDraft("own-lesson:title");
  const [text, setText] = useDraft("own-lesson:text");
  const [busy, setBusy] = useState(false);
  return (
    <View style={{ gap: 12 }}>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{t.path.ownIntro}</Text>
      {own.length ? (
        <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
          {own.map((o, i) => <Row key={o.id} first={i === 0} done={pathDone(player, `own:${o.id}`)} title={o.title || parsePasted(o.text).title} sub={parsePasted(o.text).hook} onPress={() => go({ kind: "own", id: o.id })} />)}
        </Frame>
      ) : null}
      <Label tone={color.hi}>{t.path.ownAdd}</Label>
      <TextInput value={title} onChangeText={setTitle} placeholder={t.path.ownTitlePh} placeholderTextColor={color.muted} accessibilityLabel={t.path.ownTitlePh} maxLength={120}
        style={{ minHeight: 44, paddingHorizontal: 10, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: color.line }} />
      <TextInput value={text} onChangeText={setText} multiline placeholder={t.path.ownTextPh} placeholderTextColor={color.muted} accessibilityLabel={t.path.ownTextPh} maxLength={60000}
        style={{ minHeight: 160, maxHeight: 360, padding: 10, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: "#FFFFFF", borderWidth: 1, borderColor: color.line, textAlignVertical: "top" }} />
      <SysButton label={t.path.ownSave} disabled={busy || text.trim().length < 40} onPress={async () => {
        setBusy(true);
        try { const ref = await saveOwnLesson(user.uid, title || parsePasted(text).title, text); setTitle(""); setText(""); clearDraft("own-lesson:title", "own-lesson:text"); go({ kind: "own", id: ref.id }); } catch { /* keep the text */ } finally { setBusy(false); }
      }} />
    </View>
  );
}

export function OwnLesson({ user, player, id, go }) {
  const own = useOwnLessons(user?.uid);
  const o = own?.find((x) => x.id === id);
  if (!o) return null;
  const lesson = { ...parsePasted(o.text, o.title), title: o.title || parsePasted(o.text).title };
  return <PathLesson user={user} player={player} lesson={lesson} ownId={id} go={(p) => (p ? go(p, true) : go({ kind: "ownList" }, true))} />;
}
