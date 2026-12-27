// Question of the day (Dec 26–27, Edward: "daily questions to think about and write about… an exercise to stay
// alive"). game/questions.js has the exercises (two buckets, the bad faith check…) and the open questions;
// lib/thoughts.js saves the answers. Here:
//   ThoughtCard   on the quest board (a "What The System shows" part, `thought`), until answered or "Not today";
//   ThoughtToday  the same question, bigger, at the top of Philosophy and of the Question of the day page;
//   ThoughtWriter the full-screen page you write in (two columns for the two buckets), with what you wrote last time;
//   ThoughtsBody  today's question, one you pick yourself, and Your thoughts (everything you wrote, newest first);
//   ThoughtsHome  ThoughtsBody as its own page (Learn › Question of the day).
import { useEffect, useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import KeyboardFit from "./KeyboardFit";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton } from "./sys";
import { EXERCISES, OPEN, answered, exerciseById, questionById, questionOfDay, stepsOf } from "../game/questions";
import { lastThought, removeThought, saveThought, useThoughts } from "../lib/thoughts";
import { setShow } from "../lib/reveal";
import { shows } from "../game/reveal";
import { showClear } from "../lib/popup";
import { clearDraft, useDraft } from "../lib/draft";
import { doneFeel, tapFeel } from "../lib/haptics";
import { boardKey } from "../game/penalty";
import { skillById } from "../game/guild";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const W = () => t.thoughts;
const dateText = (date) => {
  const d = new Date(`${date}T12:00:00`);
  return Number.isNaN(d.getTime()) ? date : d.toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};

// Today's question for this player, and whether it's been answered today.
export function todayThought(uid, player) {
  const date = boardKey(player ?? {});
  const q = questionOfDay(uid, date, player?.thoughtsDone);
  const n = player?.thoughtDay?.date === date ? player.thoughtDay.n ?? 0 : 0;
  return { q, date, answered: n > 0, n };
}

// The title line of a question: an exercise's name, or "A question".
const headOf = (q) => (q?.kind === "exercise" ? fill(W().exerciseHead, { name: q.name, who: q.who }) : W().openHead);

// ---------- The board card ----------

export function ThoughtCard({ user, player, style }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null);
  const { q, date, answered: done } = todayThought(user.uid, player);
  // One philosophy card at a time: the morning philosopher (until noon) comes first.
  const morning = !!player?.philoMorning && player?.philoSeen !== date && new Date().getHours() < 12;
  const hidden = !q || done || player?.thoughtSeen === date || morning || !shows(player, "thought", date);
  const notToday = () => { tapFeel(); setDoc(doc(db, "players", user.uid), { thoughtSeen: date, updatedAt: serverTimestamp() }, { merge: true }).catch(() => {}); };
  return (
    <>
      {hidden ? null : (
        <Frame kind="quiet" style={style} contentStyle={{ padding: 12, gap: 6 }}>
          <Label tone={color.hi}>{W().card}</Label>
          {q.kind === "exercise" ? (
            <>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{headOf(q)}</Text>
              <Text numberOfLines={3} style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{q.idea}</Text>
            </>
          ) : <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>{q.q}</Text>}
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 2 }}>
            <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(q); }}
              style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: color.accent, backgroundColor: pressed ? "rgba(159,203,255,0.2)" : "rgba(159,203,255,0.08)" })}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{q.kind === "exercise" ? W().doIt : W().thinkIt}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={notToday} hitSlop={6} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{W().notToday}</Text>
            </Pressable>
          </View>
        </Frame>
      )}
      {open ? <ThoughtWriter key={open.id} user={user} player={player} q={open} date={date} onClose={() => setOpen(null)} /> : null}
    </>
  );
}

// ---------- The writer ----------

function Box({ value, onChange, placeholder, big, label }) {
  const { color, font } = useTheme();
  return (
    <TextInput value={value} onChangeText={(v) => onChange(v.slice(0, 1500))} multiline placeholder={placeholder} placeholderTextColor={color.muted} accessibilityLabel={label ?? placeholder}
      style={{ minHeight: big ? 180 : 84, padding: 10, fontFamily: font.body, fontSize: 15, lineHeight: 22, color: "#FFFFFF", borderWidth: 1, borderColor: color.line, backgroundColor: "rgba(5,10,24,0.6)", textAlignVertical: "top" }} />
  );
}

// What you wrote, read back (Your thoughts, last time, the saved screen).
function Answers({ q, answers, small }) {
  const { color, font } = useTheme();
  const steps = stepsOf(q);
  const one = (s) => (
    <View key={s.id} style={{ gap: 2 }}>
      {q?.kind === "exercise" ? <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1, color: color.muted }}>{(s.label ?? s.q).toUpperCase()}</Text> : null}
      <Text selectable style={{ fontFamily: font.body, fontSize: small ? 13 : 15, lineHeight: small ? 19 : 22, color: color.text }}>{answers?.[s.id] || "–"}</Text>
    </View>
  );
  const buckets = steps.filter((s) => s.bucket);
  return (
    <View style={{ gap: 8 }}>
      {steps.filter((s) => !s.bucket || s.bucket === 1).map((s) => (s.bucket === 1 ? (
        <View key="buckets" style={{ flexDirection: "row", gap: 10 }}>{buckets.map((b) => <View key={b.id} style={{ flex: 1 }}>{one(b)}</View>)}</View>
      ) : one(s)))}
    </View>
  );
}

export function ThoughtWriter({ user, player, q, date, onClose, onSeeAll, onSaved }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const steps = stepsOf(q);
  const key = `thought:${date}:${q.id}`;
  const [raw, setRaw] = useDraft(key);
  const answers = useMemo(() => { try { return raw ? JSON.parse(raw) : {}; } catch { return {}; } }, [raw]);
  const set = (id, v) => setRaw(JSON.stringify({ ...answers, [id]: v }));
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(null);
  const [err, setErr] = useState(false);
  const [last, setLast] = useState(null);
  const [lastOpen, setLastOpen] = useState(false);
  const ok = answered(q, answers);
  useEffect(() => {
    let live = true;
    lastThought(user.uid, player, q.id, date).then((x) => { if (live) setLast(x); });
    return () => { live = false; };
  }, [user.uid, q.id]); // eslint-disable-line react-hooks/exhaustive-deps

  async function save() {
    if (busy || !ok) return;
    setBusy(true);
    setErr(false);
    try {
      const r = await saveThought(user.uid, player, q, answers, date);
      clearDraft(key);
      doneFeel();
      setSaved(r);
      onSaved?.(r);
      if (r?.r?.allClear) showClear({ title: r.r.title ?? W().card, coins: r.coins, bonus: r.r.bonus, xp: r.xp, streak: r.r.streak, allClear: true, loot: r.r.loot ?? null });
    } catch {
      setErr(true);
    } finally {
      setBusy(false);
    }
  }

  const head = (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 14, minHeight: 48 }}>
      <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={{ minHeight: 44, justifyContent: "center" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${W().back}`}</Text>
      </Pressable>
      <Text numberOfLines={1} style={{ flex: 1, textAlign: "center", fontFamily: font.bold, fontSize: 12, letterSpacing: 2.5, color: color.muted }}>{W().card}</Text>
      {saved ? <View style={{ width: 64 }} /> : (
        <Pressable accessibilityRole="button" accessibilityState={{ disabled: !ok || busy }} disabled={!ok || busy} onPress={save}
          style={({ pressed }) => ({ minHeight: 40, minWidth: 64, paddingHorizontal: 14, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: ok ? color.accent : color.line, backgroundColor: ok ? "rgba(159,203,255,0.16)" : "transparent", opacity: busy ? 0.5 : 1, transform: [{ scale: pressed ? 0.97 : 1 }] })}>
          <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 1.5, color: ok ? "#FFFFFF" : color.muted }}>{W().save}</Text>
        </Pressable>
      )}
    </View>
  );

  const step = (s, i) => (
    <View key={s.id} style={{ gap: 6 }}>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>{steps.length > 1 ? `${i + 1}. ${s.q}` : s.q}</Text>
      <Box value={answers[s.id] ?? ""} onChange={(v) => set(s.id, v)} placeholder={W().boxPh} label={s.q} big={steps.length === 1} />
    </View>
  );
  const buckets = steps.filter((s) => s.bucket);
  let n = 0;
  const body = steps.filter((s) => !s.bucket || s.bucket === 1).map((s) => {
    if (s.bucket !== 1) { n += 1; return step(s, n - 1); }
    n += 1;
    const at = n;
    return (
      <View key="buckets" style={{ gap: 6 }}>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>{fill(W().bucketsAsk, { n: at })}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {buckets.map((b, k) => (
            <View key={b.id} style={{ flex: 1, gap: 4 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 1.5, color: k === 0 ? color.gold : color.muted }}>{b.label.toUpperCase()}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{b.q}</Text>
              <Box value={answers[b.id] ?? ""} onChange={(v) => set(b.id, v)} placeholder={W().bucketPh} label={`${b.label}: ${b.q}`} />
            </View>
          ))}
        </View>
      </View>
    );
  });

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <KeyboardFit>
        <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top + 4, paddingBottom: insets.bottom + 6, maxWidth: 640, width: "100%", alignSelf: "center" }}>
          {head}
          <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ padding: 16, paddingBottom: 40, gap: 14 }}>
            {saved ? (
              <>
                <Label tone={color.gold}>{W().savedTitle}</Label>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: "#FFFFFF" }}>
                  {saved.counted ? fill(saved.quest ? W().savedQuest : W().savedLine, { n: saved.minutes, skill: skillById.philosophy?.name ?? "Philosophy", coins: saved.coins, xp: saved.xp }) : W().savedMore}
                </Text>
                <Text style={{ fontFamily: font.bold, fontSize: 17, lineHeight: 24, color: "#FFFFFF" }}>{q.kind === "exercise" ? q.name : q.q}</Text>
                <Answers q={q} answers={answers} />
                <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{W().where}</Text>
                <View style={{ flexDirection: "row", gap: 8 }}>
                  {onSeeAll ? (
                    <Pressable accessibilityRole="button" onPress={onSeeAll} style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.accent }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{W().seeAll}</Text>
                    </Pressable>
                  ) : null}
                  <Pressable accessibilityRole="button" onPress={onClose} style={{ flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.line }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{W().close}</Text>
                  </Pressable>
                </View>
              </>
            ) : (
              <>
                <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 2, color: color.hi }}>{headOf(q).toUpperCase()}</Text>
                {q.kind === "exercise" ? <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 23, color: color.text }}>{q.idea}</Text> : null}
                {q.kind === "open" ? <Text style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 28, color: "#FFFFFF" }}>{q.q}</Text> : null}
                {q.kind === "open" ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{W().openHow}</Text> : null}
                {q.kind === "open" ? <Box value={answers.a ?? ""} onChange={(v) => set("a", v)} placeholder={W().boxPh} label={q.q} big /> : body}
                {last ? (
                  <View style={{ borderLeftWidth: 2, borderLeftColor: color.gold, paddingLeft: 10, gap: 6 }}>
                    <Pressable accessibilityRole="button" accessibilityState={{ expanded: lastOpen }} onPress={() => { tapFeel(); setLastOpen((x) => !x); }} style={{ minHeight: 40, justifyContent: "center" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{`${fill(W().lastTime, { date: dateText(last.date) })} ${lastOpen ? "▴" : "▾"}`}</Text>
                    </Pressable>
                    {lastOpen ? <Answers q={q} answers={last.answers} small /> : null}
                  </View>
                ) : null}
                <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: err ? color.gold : color.muted }}>{err ? W().failed : ok ? W().ready : W().notYet}</Text>
                <SysButton label={W().save} disabled={!ok || busy} onPress={save} />
              </>
            )}
          </ScrollView>
        </View>
      </KeyboardFit>
    </Modal>
  );
}

// ---------- Today's question, bigger (Philosophy home, the Question of the day page) ----------

// A random open question (exported for the nudges too) you haven't answered in a while (another one, after today's).
export function anotherOpen(player, not) {
  const done = player?.thoughtsDone ?? {};
  const ids = OPEN.map((_, i) => `o${i}`).filter((id) => id !== not && !done[id]);
  const list = ids.length ? ids : OPEN.map((_, i) => `o${i}`).filter((id) => id !== not);
  return questionById(list[Math.floor(Math.random() * list.length)]);
}

export function ThoughtToday({ user, player, onWrite, onAll, compact }) {
  const { color, font } = useTheme();
  const [own, setOwn] = useState(null); // its own writer when nobody else opens one (Philosophy home)
  const { q, date, answered: done } = todayThought(user.uid, player);
  if (!q) return null;
  const onBoard = shows(player, "thought", date);
  const write = onWrite ?? ((x, d) => setOwn({ q: x, date: d }));
  return (
    <>
    {own ? <ThoughtWriter key={`${own.q.id}${own.date}`} user={user} player={player} q={own.q} date={own.date} onClose={() => setOwn(null)} onSeeAll={onAll ? () => { setOwn(null); onAll(); } : undefined} /> : null}
    <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
      <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 2, color: color.hi }}>{headOf(q).toUpperCase()}</Text>
      {q.kind === "exercise" ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{q.idea}</Text>
        : <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: "#FFFFFF" }}>{q.q}</Text>}
      {done ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{W().doneToday}</Text> : null}
      <SysButton label={done ? W().again : q.kind === "exercise" ? W().doIt : W().thinkIt} onPress={() => write(done ? anotherOpen(player, q.id) : q, date)} />
      {onAll ? (
        <Pressable accessibilityRole="button" onPress={onAll} style={{ minHeight: 40, justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{W().allLink}</Text>
        </Pressable>
      ) : null}
      {compact ? null : (
        <Pressable accessibilityRole="switch" accessibilityState={{ checked: onBoard }} onPress={() => { tapFeel(); setShow(user.uid, player, "thought", !onBoard).catch(() => {}); }}
          style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{W().onBoard}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{W().onBoardSub}</Text>
          </View>
          <View style={{ width: 46, height: 26, borderWidth: 1, borderColor: onBoard ? color.accent : "rgba(159,203,255,0.35)", backgroundColor: onBoard ? "rgba(159,203,255,0.25)" : "transparent", justifyContent: "center", paddingHorizontal: 3 }}>
            <View style={{ width: 18, height: 18, backgroundColor: onBoard ? "#FFFFFF" : color.muted, alignSelf: onBoard ? "flex-end" : "flex-start" }} />
          </View>
        </Pressable>
      )}
    </Frame>
    </>
  );
}

// ---------- Everything: today, pick your own, Your thoughts ----------

export function ThoughtsBody({ user, player }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(null); // { q, date }
  const [bump, setBump] = useState(0);
  const [shown, setShown] = useState(null); // a thought opened in the list
  const [more, setMore] = useState(false);
  const list = useThoughts(user.uid, bump);
  const today = todayThought(user.uid, player);
  const write = (q, date = today.date) => setOpen({ q, date });
  const close = () => { setOpen(null); setBump((x) => x + 1); };
  const items = list ?? [];
  return (
    <>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{W().sub}</Text>
      <View style={{ gap: 8 }}>
        <Label tone={color.hi}>{W().todayLabel}</Label>
        <ThoughtToday user={user} player={player} onWrite={write} />
      </View>
      <View style={{ gap: 8 }}>
        <Label tone={color.hi}>{W().pickLabel}</Label>
        <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{W().pickSub}</Text>
        <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
          {EXERCISES.map((e, i) => (
            <Pressable key={e.id} accessibilityRole="button" onPress={() => { tapFeel(); write(exerciseById[e.id]); }}
              style={({ pressed }) => ({ minHeight: 54, paddingVertical: 9, flexDirection: "row", alignItems: "center", gap: 12, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{e.name}</Text>
                <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.muted }}>{`${e.who}: ${e.idea}`}</Text>
              </View>
              {player?.thoughtsDone?.[e.id] ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.gold }}>✓</Text> : null}
              <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>›</Text>
            </Pressable>
          ))}
        </Frame>
        <Pressable accessibilityRole="button" onPress={() => { tapFeel(); write(anotherOpen(player, today.q?.id)); }}
          style={({ pressed }) => ({ minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.line, backgroundColor: pressed ? "rgba(159,203,255,0.12)" : "transparent" })}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{W().randomOpen}</Text>
        </Pressable>
      </View>
      <View style={{ gap: 8 }}>
        <Label tone={color.hi}>{fill(W().yours, { n: items.length >= 60 ? "60+" : items.length })}</Label>
        {list == null ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{W().loading}</Text>
          : !items.length ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{W().empty}</Text> : (
            <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
              {(more ? items : items.slice(0, 10)).map((x, i) => {
                const q = questionById(x.id) ?? { id: x.id, kind: x.kind, name: x.name, q: x.q, steps: [] };
                const isOpen = shown === x.key;
                const first = Object.values(x.answers ?? {}).find((v) => v) ?? "";
                return (
                  <View key={x.key} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: color.line, paddingVertical: 10, gap: 6 }}>
                    <Pressable accessibilityRole="button" accessibilityState={{ expanded: isOpen }} onPress={() => { tapFeel(); setShown(isOpen ? null : x.key); }} style={{ gap: 2 }}>
                      <Text style={{ fontFamily: font.body, fontSize: 11, letterSpacing: 1, color: color.muted }}>{dateText(x.date).toUpperCase()}</Text>
                      <Text style={{ fontFamily: font.bold, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{x.kind === "exercise" ? (x.name ?? q.name) : (x.q ?? q.q)}</Text>
                      {isOpen ? null : <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{first}</Text>}
                    </Pressable>
                    {isOpen ? (
                      <>
                        <Answers q={q} answers={x.answers} small />
                        <View style={{ flexDirection: "row", gap: 16 }}>
                          {questionById(x.id) ? (
                            <Pressable accessibilityRole="button" onPress={() => write(q)} style={{ minHeight: 40, justifyContent: "center" }}>
                              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{W().answerAgain}</Text>
                            </Pressable>
                          ) : null}
                          <Pressable accessibilityRole="button" onPress={() => { removeThought(user.uid, x.key).then(() => { setShown(null); setBump((b) => b + 1); }).catch(() => {}); }} style={{ minHeight: 40, justifyContent: "center" }}>
                            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{W().remove}</Text>
                          </Pressable>
                        </View>
                      </>
                    ) : null}
                  </View>
                );
              })}
              {!more && items.length > 10 ? (
                <Pressable accessibilityRole="button" onPress={() => setMore(true)} style={{ minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderTopColor: color.line }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{fill(W().showAll, { n: items.length })}</Text>
                </Pressable>
              ) : null}
            </Frame>
          )}
      </View>
      {open ? <ThoughtWriter key={`${open.q.id}${open.date}`} user={user} player={player} q={open.q} date={open.date} onClose={close} /> : null}
    </>
  );
}

export default function ThoughtsHome({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48, paddingHorizontal: 16, maxWidth: 620, width: "100%", alignSelf: "center", gap: 16 }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.learn.title}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: "#FFFFFF" }}>{W().title}</Text>
            <ThoughtsBody user={user} player={player} />
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
