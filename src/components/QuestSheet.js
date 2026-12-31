// Quest details: what counts, the reward, and an optional log (a rep counter or a timer) before you complete it.
import { variationOfDay } from "../game/exFamilies";
import { boardKey } from "../game/penalty";
import { useEffect, useRef, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FREE_FIT_SWAPS, SMALL_FACTOR, TINY_FACTOR, completeQuest, currentDay, feelQuest, getQuest, markPart, rewardPreview, swapMain, swapToFit, undoLastQuest, dropSkill } from "../lib/day";
import { partMinutes, partsOf, smallOn } from "../game/boardRules";
import { undoState } from "../game/undo";
import { skillById } from "../game/guild";
import { interestSkills } from "../game/profile";
import { RANKS } from "../game/ladders";
import { skillView } from "../game/skills";
import { bestFor, betterResult, readResult, showResult } from "../game/trials";
import { saveBest } from "../lib/skills";
import { Coins, Frame, Label, SysButton } from "./sys";
import { swapPrice } from "../game/shop";
import { isHard } from "../game/hard";
import { setupMinutes } from "../game/effort";
import { courseForSkill, questPlace } from "../game/courses";
import { guideFor } from "../game/guides";
import Guide from "./Guide";
import { todayKey } from "../game/quests";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import { tapFeel } from "../lib/haptics";
import { quickReps, quickTarget, quickToday, setItemFor } from "../game/quick";
import { quickLog } from "../lib/quick";
import { DIFF_SETS, difficultyOf } from "../game/difficulty";
import { needsWhy, whyNow } from "../game/why";
import PlanInstead from "./PlanInstead";
import { gearOf, hasGear } from "../game/gear";
import GearAsk from "./GearAsk";
import WordOfDay, { WordCard } from "./WordOfDay";
import { wordOfDay } from "../game/words";
import { goalFor } from "../game/goals";
import KeyboardFit from "./KeyboardFit";
import QuestsToggle from "./QuestsToggle";
import ReadingBox from "./ReadingBox";
import Library from "./Library";
import Reader from "./Reader";
import PoemWriter from "./PoemWriter";
import { clearLiveTimer, setLiveTimer } from "../lib/liveActivity";
import { isReading } from "../game/pace";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const ROMAN = ["I", "II", "III"];
const pad = (n) => String(n).padStart(2, "0");
export const clock = (sec) => `${Math.floor(sec / 60)}:${pad(Math.floor(sec % 60))}`;

function Step({ label, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => ({ minWidth: 52, minHeight: 48, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: pressed ? alpha(color.accent, 0.18) : alpha(color.panelBottom, 0.7) })}>
      <Text style={{ fontFamily: font.num, fontSize: 20, color: color.hi }}>{label}</Text>
    </Pressable>
  );
}

// Set-based quests: log each set when you finish it. It counts for the skill and muscles right away,
// and the quest finishes by itself when the sets are done.
function SetsPanel({ user, player, item, day, onFinished }) {
  const { color, font } = useTheme();
  const reps = quickReps(player)[item.id] ?? [];
  const n = quickToday(player)[item.id] ?? 0;
  const target = quickTarget(item, day, DIFF_SETS[difficultyOf(player)]);
  const goal = target?.goal ?? item.goal;
  const [now, setNow] = useState(reps[reps.length - 1] ?? 10);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  async function log() {
    setBusy(true);
    setErr(null);
    try {
      const r = await quickLog(user.uid, item.id, now);
      if (r.completed) onFinished(r.completed); else tapFeel();
    } catch {
      setErr(t.sheet.failed);
    } finally { setBusy(false); }
  }
  return (
    <Frame cut={12} contentStyle={{ padding: 14, gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
        <Label tone={color.hi}>{t.sheet.sets}</Label>
        <Text style={{ fontFamily: font.num, fontSize: 16, color: "#FFFFFF" }}>{Math.min(n, goal)}<Text style={{ fontSize: 13, color: color.muted }}> / {goal}</Text></Text>
      </View>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: alpha(color.text, 0.86) }}>{t.sheet.whatSet}</Text>
      {reps.length ? (
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {reps.map((r, i) => (
            <View key={i} style={{ paddingHorizontal: 8, paddingVertical: 4, borderWidth: 1, borderColor: alpha(color.accent, 0.25) }}>
              <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.text }}>{fill(t.sheet.setN, { n: i + 1, reps: r })}</Text>
            </View>
          ))}
        </View>
      ) : null}
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
        <Step label="−" onPress={() => setNow((c) => Math.max(1, c - 1))} />
        <View style={{ alignItems: "center" }}>
          <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.num, fontSize: 48, lineHeight: 52, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{now}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.sheet.repsThisSet}</Text>
        </View>
        <Step label="+" onPress={() => setNow((c) => c + 1)} />
      </View>
      <SysButton label={fill(t.sheet.logSet, { n: n + 1 })} onPress={log} disabled={busy} />
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{target ? t.sheet.setsFinish : t.sheet.setsCount}</Text>
      {err ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.dangerSoft }}>{err}</Text> : null}
    </Frame>
  );
}

// "Too easy / Just right / Too hard": one answer a day per skill (a second one replaces the first).
function FeelRow({ user, player, skill }) {
  const { color, font } = useTheme();
  const e = player.adapt?.[skill];
  const [picked, setPicked] = useState(e?.fbDate === todayKey() ? e.fb : null);
  const [busy, setBusy] = useState(false);
  async function feel(f) {
    setBusy(true);
    try { await feelQuest(user.uid, skill, f); tapFeel(); setPicked(f); } catch { /* try again */ } finally { setBusy(false); }
  }
  return (
    <View style={{ gap: 6, alignItems: "center" }}>
      <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: color.hi }}>{t.adapt.ask}</Text>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {["easy", "right", "hard"].map((f) => (
          <Pressable key={f} accessibilityRole="button" accessibilityState={{ selected: picked === f }} disabled={busy} onPress={() => feel(f)}
            style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: picked === f ? color.frame : alpha(color.accent, 0.22), backgroundColor: picked === f ? alpha(color.accent, 0.14) : "transparent" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: picked === f ? "#FFFFFF" : color.text }}>{t.adapt.feel[f]}</Text>
          </Pressable>
        ))}
      </View>
      {picked ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted, textAlign: "center" }}>{t.adapt.thanks[picked]}</Text> : null}
    </View>
  );
}

// slot: "main" | "guild" | "trial" | "start". done: already completed today.
export default function QuestSheet({ user, player, questId, slot, done, onClose, onResult, onUndone, onOpenSkill, onOpenCourse }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const q = questId ? getQuest(questId) : null;
  // Why this quest is here (so a skill you never meant to pick can be dropped).
  const skillName = q?.skill ? skillById[q.skill]?.name ?? q.skill : "";
  const isMain = slot === "main" || slot === "guild";
  const why = !q?.skill || done || q.trial ? null : q.autopilot ? t.sheet.whyAutopilot : questId.startsWith("cb:") ? t.sheet.whyComeback
    : slot === "side" ? t.sheet.whySide
    : goalFor(player?.profile, q.skill) ? null
    : interestSkills(player?.profile).has(q.skill) ? fill(t.sheet.whyPicked, { skill: skillName })
    : isMain ? t.sheet.whyWiden : null;
  const canDrop = !done && isMain && !!q?.skill && interestSkills(player?.profile).has(q.skill) && questId.startsWith("g:");
  const need = q?.trial?.need ?? null; // a rank test with a number: it asks for that, not for reps or a timer
  const best = need ? bestFor(q.skill, need, player) : null;
  const [result, setResult] = useState(() => (best ? showResult(best.value, need.unit).replace(/[^0-9:.,]/g, "").replace(/,/g, "") : ""));
  const [typedMin, setTypedMin] = useState("");
  const [wordOpen, setWordOpen] = useState(false); // "how long", typed instead of using the timer
  const [count, setCount] = useState(0);
  // Reps matter for workouts and climbs (and trials that test reps); for a run or stretching they're one tap away.
  const [showCount, setShowCount] = useState(() => ["workout", "climb"].includes(q?.type));
  const [elapsed, setElapsed] = useState(0); // seconds, while paused
  const [runningSince, setRunningSince] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [changeOpen, setChangeOpen] = useState(false);
  const [varShift, setVarShift] = useState(0);
  const [guideOpen, setGuideOpen] = useState(false);
  const [libBook, setLibBook] = useState(null); // a library book opened from "what to read"
  const [readBook, setReadBook] = useState(null); // a book open in the reader (game/books.js)
  const [poemOpen, setPoemOpen] = useState(false); // the poem writer, for a poetry quest
  const poemSaved = useRef(false);

  useEffect(() => {
    if (runningSince == null) return;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [runningSince]);

  // The timer on the Lock Screen and in the Dynamic Island (next build, lib/liveActivity.js): while it runs or is paused.
  const liveTitle = q?.title ?? "";
  const liveGoal = q?.minutes ? Math.round(q.minutes * 60) : 0;
  useEffect(() => {
    if (runningSince == null && elapsed === 0) { clearLiveTimer(); return; }
    const start = (runningSince ?? Date.now()) - elapsed * 1000;
    setLiveTimer({
      title: liveTitle,
      line: liveGoal ? fill(t.phone.live.timerLine, { min: Math.round(liveGoal / 60) }) : "",
      start, end: liveGoal ? start + liveGoal * 1000 : 0,
      paused: runningSince == null ? elapsed : null,
    });
  }, [runningSince, elapsed, liveTitle, liveGoal]);
  useEffect(() => () => clearLiveTimer(), []);

  if (!q) return null;
  const timerSeconds = elapsed + (runningSince != null ? Math.max(0, (now - runningSince) / 1000) : 0);
  const typed = Number(String(typedMin).replace(",", "."));
  const seconds = typed > 0 ? Math.round(typed * 60) : timerSeconds;
  const day = currentDay(player, user.uid);
  // Small days (easy start, "small quests", a rough morning): the small version comes first and pays more.
  const small = smallOn(player, day) && slot === "main" && !!q?.tiny;
  // Long quests in parts of about 15 minutes (game/boardRules.js): ticked one by one, the last one completes it.
  const nParts = isMain && !done ? partsOf(q) : 1;
  const partsDone = day?.parts?.[questId] ?? 0;
  async function part() {
    if (partsDone + 1 >= nParts) { complete(); return; }
    setBusy(true);
    setError(null);
    try { await markPart(user.uid, questId); tapFeel(); } catch { setError(t.sheet.failed); } finally { setBusy(false); }
  }
  const reward = rewardPreview(day, questId, player.profile);
  const skill = q.skill ? skillById[q.skill] : null;
  const v = q.skill && skill ? skillView(q.skill, player.skills?.[q.skill]) : null;
  const setItem = setItemFor(q);
  const setsLogged = setItem ? quickToday(player)[setItem.id] ?? 0 : 0;

  const kicker = [q.stat, skill?.name?.toUpperCase(),
    q.trial ? fill(t.sheet.trial, { rank: RANKS[q.trial.rank] }) : v ? fill(t.sheet.rank, { rank: v.letter }) : null,
    q.tier ? fill(t.sheet.tier, { n: ROMAN[q.tier] }) : null].filter(Boolean).join(" · ");

  function toggleTimer() {
    if (runningSince != null) { setElapsed(timerSeconds); setRunningSince(null); }
    else { setNow(Date.now()); setRunningSince(Date.now()); }
  }

  // Swap this main quest for another of the same stat: the first swap of the day is free.
  const swapCost = swapPrice(player.day?.date === boardKey(player) ? player.day.swaps ?? 0 : 0);
  async function swap() {
    setBusy(true);
    setError(null);
    try {
      await swapMain(user.uid, questId);
      onClose();
    } catch (e) {
      setError(e.message === "no-coins" ? t.sheet.swapNoCoins : e.message === "no-other" ? t.sheet.swapNone : t.sheet.swapFailed);
    } finally { setBusy(false); }
  }

  async function complete(tiny = false) {
    setBusy(true);
    setError(null);
    // Reps and time can both be logged. A rank test with a number logs that number, in its own unit.
    const secs = seconds >= 1 ? Math.round(seconds) : null;
    const reps = count > 0 ? count : null;
    const typedResult = need ? readResult(result, need.unit) : null;
    const main = need ? (typedResult > 0 ? { value: typedResult, unit: need.unit } : null)
      : reps != null ? { value: reps, unit: "reps" } : secs != null ? { value: secs, unit: "seconds" } : null;
    const log = main ? { ...main, ...(!need && reps != null ? { reps } : {}), ...(!need && secs != null ? { seconds: secs } : {}) } : null;
    try {
      // Sets already logged counted their minutes; don't count them twice.
      const r = await completeQuest(user.uid, questId, slot, setItem ? null : log, { ...(setsLogged ? { quick: true } : {}), ...(tiny === true ? { tiny: true } : {}) });
      // Close the sheet first: the clear window opens once it's gone (an iPhone sheet would cover it).
      onClose();
      setTimeout(() => onResult?.(r), Platform.OS === "web" ? 0 : 380);
    } catch (e) {
      if (e.message === "below-test") {
        // Not there yet: say so, and keep it as your best when it is one.
        setError(fill(betterResult(need, Number(player.maxes?.[q.skill]) || null, log.value) === log.value ? t.trial.belowBest : t.trial.below, { x: showResult(log.value, need.unit), need: showResult(need.value, need.unit) }));
        saveBest(user.uid, player, q.skill, need, log.value).catch(() => {});
      }
      else if (e.message === "ap-time") setError(fill(t.sheet.apTime, { n: e.need ?? Math.ceil((q.minutes ?? 0) * 0.8) }));
      else if (e.message === "already-done") onClose();
      else setError(t.sheet.failed);
    } finally {
      setBusy(false);
    }
  }

  // "Not for me: stop giving me X" (open mains: inside the Change panel).
  const notForMe = canDrop ? (
    <Pressable accessibilityRole="button" disabled={busy} onPress={async () => {
      setBusy(true);
      try { await dropSkill(user.uid, questId); tapFeel(); onClose(); }
      catch { setError(t.quests.error); }
      finally { setBusy(false); }
    }} style={{ minHeight: 40, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{fill(t.sheet.notForMe, { skill: skillName })}</Text>
    </Pressable>
  ) : null;

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}><KeyboardFit>
      <View style={{ flex: 1, backgroundColor: alpha(color.bg, 0.7), justifyContent: "flex-end" }}>
        <Pressable accessibilityLabel={t.sheet.close} onPress={onClose} style={{ flex: 1 }} />
        <View style={{ maxHeight: "88%", backgroundColor: color.bg, borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.35) }}>
          <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 18, gap: 16, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <View style={{ alignSelf: "center", width: 40, height: 4, backgroundColor: alpha(color.accent, 0.3) }} />
            <View style={{ gap: 6 }}>
              <Label tone={q.trial ? color.purple : color.accent}>{kicker}</Label>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 22, lineHeight: 28, color: "#FFFFFF" }}>{q.title}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.stats[q.stat]} · {t.quests.difficulty[q.difficulty]} · {fill(t.guild.min, { n: q.minutes })}{setupMinutes(q) ? ` ${fill(t.sheet.setup, { n: setupMinutes(q) })}` : ""}</Text>
              {onOpenSkill && skill ? (
                <Pressable accessibilityRole="button" onPress={() => onOpenSkill(q.skill)} style={{ alignSelf: "flex-start", minHeight: 36, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{fill(t.sheet.openSkill, { skill: skill.name })}</Text>
                </Pressable>
              ) : null}
            </View>

            {/* What to do comes first, right under the title (KISS, Dec 25). */}
            {q.counts ? (
              <View style={{ gap: 4 }}>
                <Label>{t.sheet.whatCounts}</Label>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: alpha(color.text, 0.86) }}>{q.counts}</Text>
              </View>
            ) : null}

            {/* A language with a course: the quest is done in the course (passing a set finishes it). */}
            {!done && !q.trial && onOpenCourse && questPlace(q.skill) ? (
              <SysButton label={q.skill === "philosophy" ? t.course.openPhilosophy : t.course.openCourse} onPress={() => onOpenCourse(questPlace(q.skill).id)} />
            ) : null}
            {/* New to it? The skill's starter guide (or its course) is right here. */}
            {!done && q.skill && guideFor(q.skill) ? (
              <Pressable accessibilityRole="button" onPress={() => setGuideOpen(true)} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.sheet.learnHere}</Text>
              </Pressable>
            ) : !done && q.skill && onOpenCourse && !questPlace(q.skill) && courseForSkill(q.skill) ? (
              <Pressable accessibilityRole="button" onPress={() => onOpenCourse(courseForSkill(q.skill).id)} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.sheet.learnCourse}</Text>
              </Pressable>
            ) : null}
            {guideOpen ? <Guide user={user} player={player} skill={q.skill} onClose={() => setGuideOpen(false)} /> : null}
            {/* Reading: your book and how far you are, or three picks with why and how long (game/reading.js). */}
            {!done && isReading(q) && user && player ? <ReadingBox user={user} player={player} onOpenBook={setLibBook} onRead={setReadBook} /> : null}
            {libBook ? <Library user={user} player={player} startBook={libBook} onClose={() => setLibBook(null)} /> : null}
            {readBook ? <Reader user={user} player={player} bookId={readBook} onClose={() => setReadBook(null)} /> : null}
            {/* A poem: write it right here; saving it finishes this quest (components/PoemWriter.js). */}
            {!done && q.skill === "poetry" && user && player ? (
              <View style={{ gap: 4 }}>
                <SysButton label={t.poemWriter.questButton} onPress={() => setPoemOpen(true)} />
                <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.poemWriter.questSub}</Text>
              </View>
            ) : null}
            {poemOpen ? <PoemWriter user={user} player={player} way="free" onSaved={() => { poemSaved.current = true; }} onClose={() => { setPoemOpen(false); if (poemSaved.current) onClose?.(); }} /> : null}

            {/* What the quest does for you, and the 2-minute version for days without time or energy. */}
            {q.why && (done || !needsWhy(q)) ? (
              <View style={{ gap: 4 }}>
                <Label>{t.sheet.why}</Label>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: alpha(color.text, 0.86) }}>{q.why}</Text>
              </View>
            ) : null}

            {/* A hard quest comes with a reason to start now (and a quote to go with it). */}
            {!done && !q.trial && needsWhy(q) ? (() => { const w = whyNow(q, todayKey()); return (
              <View style={{ gap: 6, padding: 12, borderLeftWidth: 2, borderLeftColor: color.purple, backgroundColor: alpha(color.purple, 0.07) }}>
                <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 3, color: color.purple }}>{t.sheet.whyNow}</Text>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{q.why ? `${q.why} ${w.line}` : w.line}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text, fontStyle: "italic" }}>{`"${w.quote.text}"`}<Text style={{ fontStyle: "normal", color: color.muted }}>{`  ${w.quote.who}`}</Text></Text>
              </View>
            ); })() : null}

            {!done && q.tiny && slot === "main" ? (
              <View style={{ gap: 8, padding: 12, borderWidth: 1, borderColor: small ? color.frame : alpha(color.accent, 0.22), backgroundColor: small ? alpha(color.accent, 0.08) : "transparent" }}>
                <Label tone={small ? color.hi : undefined}>{small ? t.small.title : t.sheet.tinyTitle}</Label>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: small ? 16 : 14, lineHeight: small ? 23 : 20, color: "#FFFFFF" }}>{q.tiny}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{small ? `${day?.rough ? `${t.small.lowDay} ` : ""}${t.small.sub}` : fill(t.sheet.tinySub, { p: Math.round(TINY_FACTOR * 100) })}</Text>
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => complete(true)}
                  style={({ pressed }) => ({ minHeight: small ? 48 : 42, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? alpha(color.accent, 0.2) : small ? alpha(color.accent, 0.12) : "transparent" })}>
                  <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 1.5, color: "#FFFFFF" }}>{small ? t.small.do : t.sheet.tinyDone}</Text>
                </Pressable>
                {small ? <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{fill(t.sheet.tinySub, { p: Math.round(SMALL_FACTOR * 100) })}</Text> : null}
              </View>
            ) : null}
            {!done && (day?.rules ?? []).some((n) => n.id === "taster" && n.quest === questId) && q.skill ? (
              <View style={{ gap: 6, padding: 12, borderWidth: 1, borderColor: alpha(color.gold, 0.4) }}>
                <Label tone={color.gold}>{t.small.tryTitle}</Label>
                <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.small.tryLine}</Text>
                <QuestsToggle user={user} player={player} skill={q.skill} />
              </View>
            ) : null}
            {nParts > 1 ? (
              <View style={{ gap: 8, padding: 12, borderWidth: 1, borderColor: alpha(color.purple, 0.35) }}>
                <Label tone={color.purple}>{fill(t.parts.progress, { k: Math.min(nParts, partsDone + 1), n: nParts })}</Label>
                <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{fill(t.parts.sub, { m: partMinutes(q) })}</Text>
                <View style={{ flexDirection: "row", gap: 4 }}>
                  {Array.from({ length: nParts }, (_, i) => <View key={i} style={{ flex: 1, height: 6, backgroundColor: i < partsDone ? color.purple : alpha(color.purple, 0.16) }} />)}
                </View>
                <SysButton label={partsDone + 1 >= nParts ? t.parts.last : fill(t.parts.done, { k: partsDone + 1 })} disabled={busy} onPress={part} />
              </View>
            ) : null}

            {q.skill && gearOf(q.skill) && hasGear(player?.profile, q.skill) === undefined ? <GearAsk user={user} player={player} skill={q.skill} boxed /> : null}
            {q.skill && goalFor(player?.profile, q.skill) ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 18, color: color.gold }}>{fill(t.tune.forGoal, { goal: goalFor(player.profile, q.skill).text })}</Text> : null}
            {why ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{why}</Text> : null}
            {q.skill === "newwords" ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
                <WordCard w={wordOfDay(user.uid, todayKey())} />
                <SysButton label={t.words.open} onPress={() => setWordOpen(true)} />
              </Frame>
            ) : null}
            {wordOpen ? <WordOfDay user={user} player={player} onClose={() => setWordOpen(false)} /> : null}
            {q.at ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{t.gear.atLine[q.at]}</Text> : null}
            {q.gearFor ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.gear.afterThis}</Text> : null}

            {q.focus || q.limit || q.method ? (
              <View style={{ gap: 4 }}>
                <Label tone={color.accent}>{t.sheet.yourWay}</Label>
                {q.method ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: alpha(color.text, 0.86) }}>{q.method === "own" ? q.ownMethod : `${t.methods.names[q.method]}: ${t.methods.how[q.method]}`}</Text> : null}
                {q.focus ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{fill(t.sheet.focusLine, { x: q.focus })}</Text> : null}
                {q.limit ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: alpha(color.text, 0.86) }}>{fill(t.sheet.limitLine, { x: q.limit })}</Text> : null}
              </View>
            ) : null}

            {/* Variation of the day: one set of something different (game/exFamilies.js variationOfDay). */}
            {!done && (q.skill === "pushups" || q.skill === "pullups") && !q.trial ? (() => {
              const v = variationOfDay(q.skill, player, todayKey(), varShift);
              if (!v) return null;
              return (
                <View style={{ gap: 4, paddingLeft: 12, borderLeftWidth: 2, borderLeftColor: color.accent }}>
                  <Label tone={color.accent}>{t.sheet.variationTitle}</Label>
                  <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{v.name}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>
                    {[v.focus, v.more.length ? fill(t.sheet.variationMore, { list: v.more.join(", ").toLowerCase() }) : null, t.sheet.variationHow].filter(Boolean).join(" ")}
                  </Text>
                  <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setVarShift((x) => x + 1); }} hitSlop={6} style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{t.sheet.variationAnother}</Text>
                  </Pressable>
                </View>
              );
            })() : null}


            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingVertical: 10, borderTopWidth: 1, borderBottomWidth: 1, borderColor: color.line }}>
              <Label>{t.sheet.reward}</Label>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                {q.trial ? null : <Coins value={reward.coins} sign="+" size={18} />}
                <Text style={{ fontFamily: font.num, fontSize: 18, color: color.accent }}>+{reward.xp} <Text style={{ fontSize: 13 }}>{t.status.exp}</Text></Text>
              </View>
            </View>

            {!done && need ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
                <Label tone={color.hi}>{t.trial.result}</Label>
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <TextInput value={result} onChangeText={(x) => setResult(x.replace(/[^0-9:.,]/g, "").slice(0, 7))} keyboardType={["min5k", "plankMin", "sec100swim", "secCube"].includes(need.unit) && Platform.OS === "ios" ? "numbers-and-punctuation" : "decimal-pad"} returnKeyType="done" placeholder="–" placeholderTextColor={color.muted}
                    accessibilityLabel={t.assess.units[need.unit]}
                    style={{ width: 118, minHeight: 56, textAlign: "center", fontFamily: font.num, fontSize: 26, color: "#FFFFFF", borderWidth: 1, borderColor: color.frame, backgroundColor: alpha(color.panelBottom, 0.7) }} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 19, color: "#FFFFFF" }}>{fill(need.kind === "max" ? t.trial.atMost : t.trial.atLeast, { x: showResult(need.value, need.unit) })}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{[t.assess.units[need.unit], ["min5k", "plankMin"].includes(need.unit) ? t.trial.clockHint : null].filter(Boolean).join(". ").replace(/\.\./, ".")}</Text>
                  </View>
                </View>
                {need.alt ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.trial.emptyOk}</Text> : null}
              </Frame>
            ) : !done && setItem ? (
              <SetsPanel user={user} player={player} item={setItem} day={day} onFinished={(r) => { onClose(); setTimeout(() => onResult?.(r), Platform.OS === "web" ? 0 : 380); }} />
            ) : !done ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 12 }}>
                <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                  <Label tone={color.hi}>{t.sheet.log}</Label>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: q.autopilot ? color.gold : color.muted }}>{q.autopilot ? fill(t.sheet.apNeed, { n: Math.ceil((q.minutes ?? 0) * 0.8) }) : t.sheet.optional}</Text>
                </View>
                {/* Reps and time, both optional: count, run the timer, or just type how long it took. */}
                {showCount ? (<>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.sheet.count.toUpperCase()}</Text>
                  <View style={{ gap: 10 }}>
                    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                      <Step label="−" onPress={() => setCount((c) => Math.max(0, c - 1))} />
                      <View style={{ alignItems: "center" }}>
                        <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.num, fontSize: 56, lineHeight: 60, color: "#FFFFFF", fontVariant: ["tabular-nums"] }}>{count}</Text>
                        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.sheet.reps}</Text>
                      </View>
                      <Step label="+" onPress={() => setCount((c) => c + 1)} />
                    </View>
                    <View style={{ flexDirection: "row", gap: 6, justifyContent: "center" }}>
                      {[5, 10, 25].map((n) => <Step key={n} label={`+${n}`} onPress={() => setCount((c) => c + n)} />)}
                      <Step label="0" onPress={() => setCount(0)} />
                    </View>
                  </View>
                <View style={{ height: 1, backgroundColor: color.line }} />
                </>) : q.autopilot && !q.skills ? null : (
                  <Pressable accessibilityRole="button" onPress={() => setShowCount(true)} hitSlop={8}>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{t.sheet.addCount}</Text>
                  </Pressable>
                )}
                <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.sheet.timer.toUpperCase()}</Text>
                  <View style={{ alignItems: "center", gap: 10 }}>
                    <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.num, fontSize: 56, lineHeight: 60, color: typed > 0 ? color.muted : "#FFFFFF", fontVariant: ["tabular-nums"] }}>{clock(timerSeconds)}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.sheet.goal, { n: q.minutes })}</Text>
                    <View style={{ flexDirection: "row", gap: 8, alignSelf: "stretch" }}>
                      <SysButton label={runningSince != null ? t.sheet.pause : t.sheet.start} onPress={toggleTimer} style={{ flex: 1 }} />
                      <Pressable accessibilityRole="button" onPress={() => { setElapsed(0); setRunningSince(null); }}
                        style={{ minHeight: 50, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.sheet.reset}</Text>
                      </Pressable>
                    </View>
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10, alignSelf: "stretch" }}>
                      <Text style={{ fontFamily: font.body, fontSize: 13, color: color.text }}>{t.sheet.orType}</Text>
                      <TextInput value={typedMin} onChangeText={(v) => setTypedMin(v.replace(/[^0-9.,]/g, "").slice(0, 5))} keyboardType="decimal-pad" placeholder="0" placeholderTextColor={color.muted} accessibilityLabel={t.sheet.orType}
                        style={{ width: 70, minHeight: 44, textAlign: "center", fontFamily: font.num, fontSize: 18, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
                      <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.sheet.minutesShort}</Text>
                    </View>
                  </View>
              </Frame>
            ) : null}

            {error ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.dangerSoft }}>{error}</Text> : null}
            {done ? (
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.frame, textAlign: "center" }}>{t.sheet.done}</Text>
            ) : null}
            {/* How was it? The System adjusts this skill's quests (game/adapt.js). */}
            {done && q.skill && !q.did && !q.trial && !q.planned && !q.challenge && !q.rehab ? <FeelRow user={user} player={player} skill={q.skill} /> : null}
            {!done && q.adapted ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, textAlign: "center" }}>{fill(q.adapted < 1 ? t.adapt.shorter : t.adapt.longer, { base: q.baseMinutes, min: q.minutes })}</Text> : null}
            {canDrop && !(slot === "main" && !done) ? notForMe : null}
            {done && undoState(player, questId).ok ? (
              <Pressable accessibilityRole="button" disabled={busy} onPress={async () => {
                setBusy(true);
                try { const r = await undoLastQuest(user.uid); tapFeel(); onUndone?.(r); onClose(); }
                catch (e) { setError(t.undo[e.message] ?? t.quests.error); }
                finally { setBusy(false); }
              }} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.undo.button}</Text>
              </Pressable>
            ) : null}
            {done ? null : small ? (
              <Pressable accessibilityRole="button" disabled={busy} onPress={complete} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.small.full}</Text>
              </Pressable>
            ) : (
              <SysButton label={q.trial ? t.trial.save : nParts > 1 ? t.sheet.completeAll : t.sheet.complete} onPress={complete} disabled={busy} />
            )}
            {/* KISS: every way out of an open main quest behind one link: swap it, can't today (free, fits where you
                are), something else planned / a hard session stands in, or stop getting this skill. */}
            {slot === "main" && !done && q.autopilot ? (
              <Text style={{ textAlign: "center", fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.sheet.apPart}</Text>
            ) : slot === "main" && !done ? (
              changeOpen ? (
                <View style={{ gap: 6, padding: 12, borderWidth: 1, borderColor: color.line }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 1.5, color: color.hi }}>{t.sheet.changeTitle}</Text>
                  {isHard(player) ? (
                    <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.hard.noSwap}</Text>
                  ) : !questId.startsWith("pl:") ? (
                    <>
                      <Pressable accessibilityRole="button" disabled={busy} onPress={swap} style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.24) }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{swapCost ? fill(t.sheet.swapCost, { n: swapCost }) : t.sheet.swapFree}</Text>
                      </Pressable>
                      <Text style={{ marginTop: 6, fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{fill(t.sheet.cantWhy, { n: Math.max(0, FREE_FIT_SWAPS - (day?.fitSwaps ?? 0)) })}</Text>
                      {["away", "done", "other"].map((k) => (
                        <Pressable key={k} accessibilityRole="button" disabled={busy || (day?.fitSwaps ?? 0) >= FREE_FIT_SWAPS} onPress={async () => {
                          setBusy(true); setError(null);
                          try { await swapToFit(user.uid, questId, k === "away" ? "out" : null); tapFeel(); onClose(); }
                          catch (e) { setError(e.message === "no-free" ? t.sheet.cantNoFree : e.message === "no-other" ? t.sheet.swapNone : t.quests.error); }
                          finally { setBusy(false); }
                        }} style={{ minHeight: 44, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.24), opacity: (day?.fitSwaps ?? 0) >= FREE_FIT_SWAPS ? 0.5 : 1 }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{t.sheet.cant[k]}</Text>
                        </Pressable>
                      ))}
                    </>
                  ) : null}
                  <PlanInstead user={user} player={player} day={day} questId={questId} onClose={onClose} onResult={onResult} />
                  {notForMe}
                  <Pressable accessibilityRole="button" onPress={() => setChangeOpen(false)} style={{ minHeight: 40, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.sheet.changeClose}</Text>
                  </Pressable>
                </View>
              ) : (
                <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setChangeOpen(true); }} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.sheet.changeOpen}</Text>
                </Pressable>
              )
            ) : null}
          </ScrollView>
        </View>
      </View>
    </KeyboardFit></Modal>
  );
}
