// Autopilot (game/autopilot.js, lib/autopilot.js): the interview that sets it up (one question a screen, starting from
// what the System knows), the contract you hold to sign, and while it runs the page with today's plan, your apps, the
// record and the way out your level allows. Also the line in the MAIN QUESTS card and the Settings row.
import { useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton, alpha } from "./sys";
import { answerGoal, askStop, savePlanFor, startAutopilot, stopAutopilot } from "../lib/autopilot";
import { ALLOWED_SEL, PickerSheet, authorize, authorized, pickSize, savePickCounts, screenTimeAvailable } from "../lib/blocking";
import { getQuest } from "../lib/day";
import { showSystem } from "../lib/popup";
import { hasNative } from "../lib/systemNative";
import { doneFeel, lockFeel, tapFeel } from "../lib/haptics";
import {
  AFTER, AP_DAYS, BUILD_SHARE, HABIT_DAYS, apStep, buildStart, isBuild, smallWin, BAD, BEFORE, BLOCKS, DINNERS, DINNER_LEN, EVENING, FOCUS_MAX, FREE_STARTS, GOAL_MAX, LEVELS, LOCKED_MAX_DAYS, MAX_WORK, NOTE_MAX, SCHOOL_HOURS, STRICT, STRICT_RULES, TEST_MAX, TEST_NAME_MAX, TRAIN, WAYS, WEEKEND, WHY,
  apComeback, apDayN, apExitPrice, apFocus, apFocused, apOn, apPlanDay, hasWorkWeek, apRecord, apRun, apSettings, apStartHour, apStop, apTimes, apWeek, apWorkDay, canStartToday, cleanPlan, cleanTests, defaultAnswers, gateEnd, isAp,
  partsOf, stepMin, stepOk, stepsFor, suggestWork, trainNow, trainingSkills, withStrict, workChoices, workName, workTotal,
} from "../game/autopilot";
import { newRuleId, selOf } from "../game/blocking";
import { committed } from "../game/commit";
import { partProgress } from "../game/dayCheck";
import { skillById } from "../game/guild";
import { isHard } from "../game/hard";
import { boardKey } from "../game/penalty";
import { dayTimes } from "../game/profile";
import { todayKey } from "../game/quests";
import { hhmm } from "../game/schedule";
import { addDays } from "../game/streak";
import { useTheme } from "../theme";
import { t } from "../i18n";

const W = () => t.autopilot;
const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
export const dur = (min) => {
  const m = Math.round(min);
  if (m < 60) return fill(W().mins, { m });
  return m % 60 ? fill(W().hoursMins, { h: Math.floor(m / 60), m: m % 60 }) : fill(W().hours, { h: m / 60 });
};
const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
// Weekdays (0 = Monday) as text: three or more in a row as a range ("Mon–Fri"), else a list ("Tue, Thu").
const daysText = (wds) => {
  const d = [...new Set(wds)].sort((a, b) => a - b);
  const runs = [];
  for (const x of d) { const r = runs[runs.length - 1]; if (r && x === r[1] + 1) r[1] = x; else runs.push([x, x]); }
  return runs.flatMap(([a, b]) => (b - a >= 2 ? [`${W().wd[a]}–${W().wd[b]}`] : a === b ? [W().wd[a]] : [W().wd[a], W().wd[b]])).join(", ");
};
const partName = (x, w) => `${workName(x.wid, w)}${x.n > 1 ? ` ${x.k}/${x.n}` : ""} · ${dur(x.min)}${x.block ? `, ${fill(w.inBlock, { label: x.block })}` : ""}`;
// "Right after school or work" for the coming week: when each school day starts ("Mon–Thu 16:00, Fri 13:30").
function afterList(plan, player, start) {
  const run = { plan: { ...plan, startSchool: "after" } };
  const by = new Map();
  for (const d of apWeek(plan, player, start, 14).filter((x) => x.school)) {
    const h = hhmm(apStartHour(run, player, d.date));
    by.set(h, [...(by.get(h) ?? []), d.wd]);
  }
  return [...by.entries()].sort((a, b) => Math.min(...a[1]) - Math.min(...b[1])).map(([h, wds]) => `${daysText(wds)} ${h}`).join(", ");
}
const listText = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${t.config?.and?.trim?.() ?? "and"} ${items[items.length - 1]}`);
const native = () => Platform.OS === "ios" && screenTimeAvailable();

// ---------- Small pieces ----------

function Option({ title, sub, on, onPress, multi, disabled }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole={multi ? "checkbox" : "radio"} accessibilityState={{ checked: !!on, disabled: !!disabled }} disabled={disabled}
      onPress={() => { tapFeel(); onPress(); }}
      style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1,
        borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.blue, 0.16) : pressed ? alpha(color.accent, 0.08) : "transparent", opacity: disabled ? 0.45 : 1 })}>
      <View style={{ width: 18, height: 18, borderWidth: 1.5, borderColor: on ? color.frame : color.muted, borderRadius: multi ? 2 : 9, alignItems: "center", justifyContent: "center" }}>
        {on ? <View style={{ width: 8, height: 8, backgroundColor: "#FFFFFF", borderRadius: multi ? 1 : 4 }} /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 15, lineHeight: 20, color: "#FFFFFF" }}>{title}</Text>
        {sub ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

function Chips({ list, on, pick, label }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {list.map((k) => {
        const sel = on === k;
        return (
          <Pressable key={String(k)} accessibilityRole="radio" accessibilityState={{ selected: sel }} onPress={() => { tapFeel(); pick(k); }}
            style={{ minHeight: 44, minWidth: 56, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: sel ? color.frame : alpha(color.accent, 0.25), backgroundColor: sel ? alpha(color.blue, 0.2) : "transparent" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: sel ? "#FFFFFF" : color.text }}>{label(k)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Small({ children, tone }) {
  const { color, font } = useTheme();
  return <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: tone ?? color.muted }}>{children}</Text>;
}

// Hold to sign: fills over 1.2 seconds, a heavy tap when it locks.
function Hold({ label, onDone, disabled }) {
  const { color, font } = useTheme();
  const p = useRef(new Animated.Value(0)).current;
  const anim = useRef(null);
  const start = () => {
    if (disabled) return;
    tapFeel();
    anim.current = Animated.timing(p, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => { if (finished) { lockFeel(); onDone(); } p.setValue(0); });
  };
  const stop = () => { anim.current?.stop(); Animated.timing(p, { toValue: 0, duration: 150, useNativeDriver: false }).start(); };
  return (
    <Pressable accessibilityRole="button" accessibilityHint={W().holdHint} accessibilityState={{ disabled: !!disabled }} onPressIn={start} onPressOut={stop}
      style={{ minHeight: 58, justifyContent: "center", alignItems: "center", borderWidth: 1.5, borderColor: color.frame, overflow: "hidden", opacity: disabled ? 0.5 : 1, backgroundColor: alpha(color.btnTop, 0.9) }}>
      <Animated.View style={{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: alpha(color.purple, 0.45), width: p.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
      <Text style={{ fontFamily: font.bold, fontSize: 14, letterSpacing: 3, color: "#FFFFFF" }}>{label}</Text>
    </Pressable>
  );
}

// The page frame both views share.
function Page({ onClose, children, right }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", paddingRight: 12 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${W().back}`}</Text>
              </Pressable>
              {right ?? null}
            </View>
            {children}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}

// What you agree to, line by line (the sign step and the running page show the same).
export function contractLines(plan, player, start, end) {
  const w = W();
  const S = STRICT_RULES[plan.strict] ?? STRICT_RULES.firm;
  const { bed } = dayTimes(player?.profile);
  const out = [];
  out.push(fill(w.c.days, { n: plan.days, from: dateText(start), to: dateText(end) }));
  const item = (x) => (plan.sessions && partsOf(x.min, plan) > 1 ? fill(w.c.sessions, { name: workName(x.id, w), t: dur(x.min), n: partsOf(x.min, plan) }) : `${workName(x.id, w)} ${dur(x.min)}`);
  if (plan.goal) out.push(fill(w.c.goal, { goal: plan.goal }));
  out.push(fill(w.c.work, { list: listText(plan.work.map(item)), t: dur(workTotal(plan.work)) }));
  // Build up (game/autopilot.js apStep): where it starts and how it grows.
  if (isBuild(plan)) out.push(fill(w.c.build, { start: dur(buildStart(plan.work)), t: dur(workTotal(plan.work)) }));
  // Round 3 (plan.smart): blocks, hardest first, what exactly, tests, dinner.
  if (plan.smart) {
    out.push(fill(w.c.blocks, { n: plan.block }));
    out.push(w.c.hardFirst);
    const tests = cleanTests(plan.tests).filter((x) => x.date >= start);
    if (tests.length && plan.work.some((x) => x.id === "study")) out.push(fill(w.c.tests, { list: listText(tests.map((x) => `${x.name} (${dateText(x.date)})`)) }));
    if (plan.dinner != null) out.push(fill(w.c.dinner, { from: hhmm(plan.dinner), to: hhmm(plan.dinner + DINNER_LEN) }));
  }
  const free = hhmm(plan.startFree);
  const times = !hasWorkWeek(player) ? fill(w.c.timesFree, { free })
    : plan.startSchool === "after" ? fill(w.c.timesAfter, { free }) : plan.startSchool === "morning" ? fill(w.c.timesMorning, { free }) : fill(w.c.times, { school: hhmm(plan.startSchool), free });
  out.push(`${w.c.weekend[plan.weekend]} ${times}`);
  // Training with an injury (game/autopilot.js trainNow): what counts now, or that it's off.
  if (plan.work.some((x) => x.id === TRAIN)) {
    const tn = trainNow(player, plan.work.find((x) => x.id === TRAIN)?.skills);
    if (tn.rest || (tn.changed && !tn.skills.length)) out.push(w.c.trainOff);
    else if (tn.changed) out.push(fill(tn.cut < 1 ? w.c.trainHalf : w.c.trainSome, { list: listText(tn.skills.map((x) => skillById[x]?.name ?? x)) }));
  }
  out.push(w.c.sealed[plan.apps]);
  if (plan.strict !== "locked") {
    out.push(w.c.before[plan.before]);
    const ways = plan.ways.map((k) => w.c.wayNames[k]);
    out.push(ways.length ? fill(w.c.ways, { list: listText(ways) }) : w.c.waysNone);
  } else {
    out.push(w.c.waysNone);
    // Build 1.11.0: Locked also keeps apps from being deleted while it runs (lib/autopilot.js).
    if (hasNative("noDelete")) out.push(w.c.noDelete);
  }
  const end2 = gateEnd(plan, player?.profile);
  out.push(plan.after === "evening" ? fill(w.c.after.evening, { time: hhmm(plan.evening ? end2 : (bed < 6 ? 24 : bed)) }) : fill(w.c.after.amount, { n: plan.after }));
  if (plan.evening) out.push(fill(w.c.evening, { time: hhmm(end2) }));
  out.push(fill(w.c.stop[S.stop], { n: apExitPrice({ start, end, days: plan.days }, todayKey()) }));
  if (w.c.loosen[plan.strict]) out.push(w.c.loosen[plan.strict]);
  out.push(fill(w.c.bad, { what: w.bad[plan.bad].toLowerCase() }));
  return out;
}

// The coming week planned (game/autopilot.js apWeek): a school day and a free day as they'd go, and the days where
// not everything fits before the gate ends. warnOnly: just the warning (the sign step).
function WeekPreview({ plan, player, start, warnOnly }) {
  const { color, font } = useTheme();
  const w = W();
  // Two weeks: a holiday week still shows a school day as it will be.
  const week = apWeek(plan, player, start, 14);
  const school = week.find((d) => d.work && d.school);
  const free = week.find((d) => d.work && !d.school);
  const short = week.filter((d) => d.work && d.short.length);
  const off = week.some((d) => d.off?.length);
  const ends = [...new Set(short.map((d) => hhmm(d.gateEnd)))];
  const warn = short.length ? (
    <View style={{ gap: 4 }}>
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyBold, fontSize: 14, lineHeight: 20, color: color.gold }}>{fill(w.short, { days: daysText(short.map((d) => d.wd)), end: ends.join("/") })}</Text>
      <Small tone={color.gold}>{w.shortFix}</Small>
    </View>
  ) : null;
  if (warnOnly) return warn;
  // The day's work in order, with what's on your week in between (muted), so a gap explains itself.
  const rows = (d) => {
    const first = Math.min(...d.parts.map((x) => x.at));
    const hosts = new Set(d.parts.filter((x) => x.block).map((x) => x.at));
    const busy = (d.busy ?? []).filter((b) => b.end > first && b.start < d.done && !hosts.has(b.start)).map((b) => ({ key: `b${b.id}`, at: b.start, end: b.end, name: b.label || w.busy, muted: true }));
    // Dinner, when nothing else is on then (your own training block at 18:00 means dinner moves, not the block).
    const din = plan.smart && plan.dinner != null ? [plan.dinner, plan.dinner + DINNER_LEN] : null;
    const clash = din && ((d.busy ?? []).some((x) => x.start < din[1] && x.end > din[0]) || d.parts.some((x) => x.at < din[1] && x.end > din[0]));
    const eat = din && !clash && din[1] > first && din[0] < d.done ? [{ key: "dinner", at: din[0], end: din[1], name: w.dinnerRow, muted: true }] : [];
    return [...d.parts.map((x) => ({ key: x.id, at: x.at, end: x.end, name: partName(x, w), gold: !x.fit })), ...busy, ...eat].sort((a, b) => a.at - b.at);
  };
  const day = (d, title) => (
    <View key={d.date} style={{ gap: 4 }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{fill(title, { day: w.wd[d.wd] })}</Text>
      {rows(d).map((r) => (
        <View key={r.key} style={{ flexDirection: "row", gap: 10 }}>
          <Text style={{ width: 100, fontFamily: font.num, fontSize: 13, lineHeight: 19, color: r.gold ? color.gold : r.muted ? color.muted : color.text }}>{`${hhmm(r.at)}–${hhmm(r.end)}`}</Text>
          <Text style={{ flex: 1, fontFamily: r.muted ? font.body : font.bodyMedium, fontSize: 13, lineHeight: 19, color: r.gold ? color.gold : r.muted ? color.muted : color.text }}>{r.name}</Text>
        </View>
      ))}
      <Small tone={d.short.length ? color.gold : undefined}>
        {d.free >= 0.25 ? fill(w.previewDone, { done: hhmm(d.done), free: dur(Math.round(d.free * 12) * 5), end: hhmm(d.gateEnd) }) : fill(w.previewTight, { done: hhmm(d.done), end: hhmm(d.gateEnd) })}
      </Small>
    </View>
  );
  return (
    <Frame cut={12} contentStyle={{ padding: 14, gap: 12 }}>
      <Label tone={color.hi}>{w.weekTitle}</Label>
      {isBuild(plan) ? <Small>{w.previewBuild}</Small> : null}
      {school ? day(school, w.previewSchool) : null}
      {free ? day(free, w.previewFree) : null}
      {off ? <Small>{w.previewOff}</Small> : null}
      {warn ?? <Small tone={color.text}>{w.allFits}</Small>}
    </Frame>
  );
}

// What counts as Training, with an injury taken into account (game/autopilot.js trainNow).
function trainLine(player, w) {
  const names = (l) => l.map((s) => skillById[s]?.name ?? s).join(", ");
  const n = trainNow(player);
  if (n.rest) return w.trainRest;
  if (n.changed) return fill(n.cut < 1 ? w.trainInjuryHalf : w.trainInjury, { list: names(n.skills) });
  return fill(w.trainSub, { list: names(trainingSkills(player)) });
}

// One line to type (the goal, a test's name, a block's line).
function inputStyle(color, font) {
  return { minHeight: 46, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) };
}

// A test or deadline: its name and a day in the coming four weeks.
function TestAdder({ onAdd }) {
  const { color, font } = useTheme();
  const w = W();
  const [name, setName] = useState("");
  const [date, setDate] = useState(null);
  const days = useMemo(() => Array.from({ length: 28 }, (_, k) => addDays(todayKey(), k + 1)), []);
  const ok = name.trim().length > 0 && !!date;
  return (
    <Frame cut={12} contentStyle={{ padding: 12, gap: 10 }}>
      <TextInput value={name} onChangeText={setName} placeholder={w.testName} placeholderTextColor={color.muted} maxLength={TEST_NAME_MAX} accessibilityLabel={w.testName} style={inputStyle(color, font)} />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6 }}>
        {days.map((d) => {
          const on = d === date;
          return (
            <Pressable key={d} accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={dateText(d)} onPress={() => { tapFeel(); setDate(d); }}
              style={{ minWidth: 52, minHeight: 48, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 11, color: on ? "#FFFFFF" : color.muted }}>{new Date(`${d}T12:00:00`).toLocaleDateString(undefined, { weekday: "short" })}</Text>
              <Text style={{ fontFamily: font.num, fontSize: 15, color: on ? "#FFFFFF" : color.text }}>{new Date(`${d}T12:00:00`).getDate()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>
      <SysButton label={w.testAdd} disabled={!ok} onPress={() => { onAdd({ name, date }); setName(""); setDate(null); }} />
    </Frame>
  );
}

// The last run: how it went, its goal (did you reach it?), and the same plan again.
const lastRunOf = (player) => { const log = player?.autopilotLog ?? []; return log.length ? log[log.length - 1] : null; };
function LastRun({ user, entry }) {
  const { color, font } = useTheme();
  const w = W();
  const [hit, setHit] = useState(entry.goalHit ?? null);
  const n = Math.max(0, (entry.work ?? entry.days ?? 0) - (entry.sick ?? 0) - (entry.away ?? 0));
  return (
    <Frame kind="hero" cut={14} contentStyle={{ padding: 16, gap: 8 }}>
      <Label tone={color.hi}>{w.lastTitle}</Label>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 16, color: "#FFFFFF" }}>{`${dateText(entry.start)} – ${dateText(entry.end)}`}</Text>
      <Small tone={color.text}>{[fill(w.lastKept, { kept: entry.kept ?? 0, n }), entry.mins ? fill(w.lastFocused, { t: dur(entry.mins) }) : null].filter(Boolean).join(" · ")}</Small>
      {entry.goal ? (
        <View style={{ gap: 8, paddingTop: 4 }}>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{fill(hit ? w.goalWas : w.goalAsk, { goal: entry.goal })}</Text>
          {hit ? <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: hit === "yes" ? color.purple : color.gold }}>{w.goalHit[hit]}</Text> : (
            <View style={{ flexDirection: "row", gap: 6 }}>
              {["yes", "partly", "no"].map((k) => (
                <Pressable key={k} accessibilityRole="button" onPress={() => { tapFeel(); setHit(k); answerGoal(user.uid, entry.at, k).catch(() => setHit(null)); }}
                  style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3) }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{w.goalBtn[k]}</Text>
                </Pressable>
              ))}
            </View>
          )}
        </View>
      ) : null}
    </Frame>
  );
}

// ---------- The interview ----------

export function AutopilotSetup({ user, player, onClose }) {
  const { color, font } = useTheme();
  const w = W();
  const [a, setA] = useState(() => defaultAnswers(player));
  const [touched, setTouched] = useState(false); // work changed by hand: level and reasons stop re-suggesting it
  const [i, setI] = useState(0);
  const [when, setWhen] = useState("tomorrow");
  const [ids, setIds] = useState(() => ({ gate: newRuleId(), night: newRuleId() }));
  // A run before: start on how it went and "run it again" (the same plan, a new goal). again = the short way.
  const last = useMemo(() => lastRunOf(player), []); // eslint-disable-line react-hooks/exhaustive-deps
  const [mode, setMode] = useState(() => (last ? "choose" : "new"));
  const [again, setAgain] = useState(false);
  const [picker, setPicker] = useState(null);
  const [, bump] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const steps = stepsFor(a, again);
  const step = steps[Math.min(i, steps.length - 1)];
  const at = steps.indexOf(step);
  const plan = cleanPlan(a, player);
  const phone = native();
  const allowedOk = phone && authorized();
  const gateSel = selOf(ids.gate);
  const picked = phone ? pickSize(gateSel) : 0;
  const okToday = canStartToday(plan, player);
  const set = (patch) => setA((x) => {
    const n = { ...x, ...patch };
    if (!touched && ("level" in patch || "why" in patch)) n.work = suggestWork(n.why, n.level, player);
    // Build up takes weeks; the other levels stay at a month at most.
    if (patch.level === "build" && (n.days ?? 0) < 21) n.days = 42;
    if ("level" in patch && patch.level !== "build" && (n.days ?? 0) > 30) n.days = 30;
    return n;
  });
  const okStep = stepOk(step, a) && !(step === "apps" && a.apps === "pick" && phone && !picked);
  const next = () => { tapFeel(); setErr(null); setI(Math.min(steps.length - 1, at + 1)); };
  const back = () => { if (at <= 0) { if (last) { setAgain(false); setMode("choose"); } else onClose(); } else { setErr(null); setI(at - 1); } };

  async function sign() {
    if (busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await startAutopilot(user.uid, a, when === "today" && okToday ? "today" : "tomorrow", ids);
      doneFeel();
      showSystem({ title: w.title, lines: [fill(w.started, { when: r.today ? w.startedToday : w.startedTomorrow })], tone: "buff" });
      onClose();
    } catch (e) {
      setErr(e?.message === "slots" ? fill(w.errors.slots, { n: e.n ?? "" }) : e?.message === "running" ? w.errors.running : w.errors.failed);
      setBusy(false);
    }
  }

  function runAgain() {
    tapFeel();
    const p = last?.again?.plan ?? {};
    setA({ ...defaultAnswers(player), ...p, goal: "", tests: cleanTests(p.tests).filter((x) => x.date > todayKey()), start: "tomorrow" });
    setTouched(true);
    // Apps picked on the phone were kept under the old gate's id: the new gate uses it again.
    if (p.apps === "pick" && last?.again?.gate) setIds((x) => ({ ...x, gate: last.again.gate }));
    setAgain(true); setI(0); setMode("new");
  }
  if (mode === "choose") {
    return (
      <Page onClose={onClose}>
        <Label tone={color.hi}>{w.title}</Label>
        <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{w.chooseTitle}</Text>
        <LastRun user={user} entry={last} />
        {last?.again?.plan?.work?.length ? (
          <View style={{ gap: 6 }}>
            <SysButton label={w.again} onPress={runAgain} />
            <Small>{fill(w.againSub, { n: last.again.plan.days ?? last.days, level: w.levels[last.again.plan.level] ?? "", strict: w.strict[last.again.plan.strict] ?? "" })}</Small>
          </View>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setMode("new"); }} style={{ minHeight: 48, justifyContent: "center", alignSelf: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: color.accent }}>{w.newOne}</Text>
        </Pressable>
      </Page>
    );
  }

  const q = w.q[step];
  const work = a.work ?? [];
  const choices = workChoices(player).filter((id) => !work.some((x) => x.id === id));
  const kept = step === "sign" ? apSettings(player.blocking, plan, { hard: isHard(player) }).kept : [];
  const start = when === "today" && okToday ? todayKey() : addDays(todayKey(), 1);
  const hasSchool = hasWorkWeek(player);

  return (
    <Page onClose={back} right={(
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Text style={{ fontFamily: font.num, fontSize: 15, color: color.muted }}>{fill(w.stepOf, { n: at + 1, of: steps.length })}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={w.close} onPress={onClose} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 18, color: color.muted }}>✕</Text>
        </Pressable>
      </View>
    )}>
      <View style={{ height: 3, backgroundColor: alpha(color.accent, 0.15) }}>
        <View style={{ height: 3, width: `${Math.round(((at + 1) / steps.length) * 100)}%`, backgroundColor: color.purple }} />
      </View>
      <Label tone={color.hi}>{w.title}</Label>
      <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{q.title}</Text>
      {q.sub ? <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{q.sub}</Text> : null}

      {step === "goal" ? (
        <View style={{ gap: 12 }}>
          <TextInput value={a.goal ?? ""} onChangeText={(v) => setA((x) => ({ ...x, goal: v }))} placeholder={w.goalPlaceholder} placeholderTextColor={color.muted} maxLength={GOAL_MAX}
            accessibilityLabel={w.goalLabel} style={inputStyle(color, font)} />
          <Label tone={color.hi}>{w.testsTitle}</Label>
          <Small>{w.testsSub}</Small>
          {cleanTests(a.tests).map((x) => (
            <View key={`${x.name}-${x.date}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
              <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{x.name}</Text>
              <Text style={{ fontFamily: font.num, fontSize: 14, color: color.text }}>{dateText(x.date)}</Text>
              <Pressable accessibilityRole="button" accessibilityLabel={fill(w.remove, { name: x.name })} onPress={() => { tapFeel(); setA((y) => ({ ...y, tests: cleanTests(y.tests).filter((z) => !(z.name === x.name && z.date === x.date)) })); }}
                style={{ width: 40, height: 44, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 16, color: color.muted }}>✕</Text>
              </Pressable>
            </View>
          ))}
          {cleanTests(a.tests).length < TEST_MAX ? <TestAdder onAdd={(x) => setA((y) => ({ ...y, tests: cleanTests([...(y.tests ?? []), x]) }))} /> : null}
          {cleanTests(a.tests).length && !(a.work ?? []).some((x) => x.id === "study") ? <Small tone={color.gold}>{w.testsNoStudy}</Small> : null}
        </View>
      ) : null}

      {step === "why" ? (
        <View style={{ gap: 8 }}>
          {WHY.map((k) => <Option key={k} multi title={w.why[k]} on={a.why.includes(k)} onPress={() => set({ why: a.why.includes(k) ? a.why.filter((x) => x !== k) : [...a.why, k] })} />)}
        </View>
      ) : null}

      {step === "level" ? (
        <View style={{ gap: 8 }}>
          {LEVELS.map((k) => <Option key={k} title={w.levels[k]} sub={w.levelSub[k]} on={a.level === k} onPress={() => set({ level: k })} />)}
        </View>
      ) : null}

      {step === "work" ? (
        <View style={{ gap: 10 }}>
          <Frame cut={12} contentStyle={{ paddingVertical: 4 }}>
            {work.map((x, k) => {
              const name = workName(x.id, w);
              return (
                <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: k === work.length - 1 ? 0 : 1, borderBottomColor: color.line }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{name}</Text>
                    {x.id === TRAIN ? <Small tone={trainNow(player).changed ? color.gold : undefined}>{trainLine(player, w)}</Small> : null}
                    {partsOf(x.min, plan) > 1 ? <Small>{fill(w.partsSub, { n: partsOf(x.min, plan), m: dur(Math.round(x.min / partsOf(x.min, plan) / 5) * 5) })}</Small> : null}
                  </View>
                  {[["−", -1, w.less], ["+", 1, w.more]].map(([sym, dir, lbl]) => (
                    <Pressable key={sym} accessibilityRole="button" accessibilityLabel={fill(lbl, { name })} onPress={() => { tapFeel(); setTouched(true); setA((y) => ({ ...y, work: y.work.map((z) => (z.id === x.id ? { ...z, min: stepMin(z.min, dir) } : z)) })); }}
                      style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3) }}>
                      <Text style={{ fontFamily: font.num, fontSize: 18, color: color.hi }}>{sym}</Text>
                    </Pressable>
                  ))}
                  <Text style={{ width: 72, textAlign: "center", fontFamily: font.num, fontSize: 15, color: "#FFFFFF" }}>{dur(x.min)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={fill(w.remove, { name })} onPress={() => { tapFeel(); setTouched(true); setA((y) => ({ ...y, work: y.work.filter((z) => z.id !== x.id) })); }}
                    style={{ width: 36, height: 40, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 16, color: color.muted }}>✕</Text>
                  </Pressable>
                </View>
              );
            })}
          </Frame>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: color.gold }}>{fill(w.total, { t: dur(workTotal(work)) })}</Text>
          {isBuild(a) ? <Small tone={color.text}>{fill(w.buildWork, { start: dur(buildStart(work)) })}</Small> : null}
          <View style={{ gap: 6 }}>
            <Label tone={color.hi}>{w.blocksTitle}</Label>
            <Chips list={BLOCKS} on={a.block} pick={(n) => set({ block: n })} label={(n) => fill(w.mins, { m: n })} />
            <Small>{fill(w.blocksSub, { n: a.block })}</Small>
          </View>
          {work.length < MAX_WORK ? (
            <View style={{ gap: 6 }}>
              <Label>{w.add}</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {choices.map((id) => (
                  <Pressable key={id} accessibilityRole="button" onPress={() => { tapFeel(); setTouched(true); setA((y) => ({ ...y, work: [...y.work, { id, min: id === "meditation" ? 10 : 30 }] })); }}
                    style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.25) }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{`+ ${workName(id, w)}`}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : <Small>{w.maxWork}</Small>}
        </View>
      ) : null}

      {step === "times" ? (
        <View style={{ gap: 12 }}>
          {hasSchool ? (
            <View style={{ gap: 8 }}>
              <Label tone={color.hi}>{w.schoolDays}</Label>
              <Option title={w.schoolStart.after} sub={fill(w.schoolStartSub.after, { list: afterList(plan, player, start) })} on={a.startSchool === "after"} onPress={() => set({ startSchool: "after" })} />
              <Option title={w.schoolStart.morning} sub={`${fill(w.schoolStartSub.morning, { time: hhmm(dayTimes(player.profile).wake + 0.5) })}${player.profile?.energy === "morning" ? ` ${w.morningBest}` : ""}`} on={a.startSchool === "morning"} onPress={() => set({ startSchool: "morning" })} />
              <Option title={w.schoolStart.at} on={typeof a.startSchool === "number"} onPress={() => set({ startSchool: typeof a.startSchool === "number" ? a.startSchool : 16 })} />
              {typeof a.startSchool === "number" ? <Chips list={SCHOOL_HOURS} on={a.startSchool} pick={(h) => set({ startSchool: h })} label={hhmm} /> : null}
            </View>
          ) : null}
          <Label tone={color.hi}>{w.freeDays}</Label>
          <Chips list={FREE_STARTS} on={a.startFree} pick={(h) => set({ startFree: h })} label={hhmm} />
          {!hasSchool ? <Small>{w.schoolNone}</Small> : null}
          <Label tone={color.hi}>{w.dinnerTitle}</Label>
          <Chips list={[...DINNERS, "none"]} on={a.dinner === null ? "none" : a.dinner} pick={(h) => set({ dinner: h === "none" ? null : h })} label={(h) => (h === "none" ? w.dinnerNone : hhmm(h))} />
          <Small>{w.dinnerSub}</Small>
          <WeekPreview plan={plan} player={player} start={start} />
        </View>
      ) : null}

      {step === "weekend" ? (
        <View style={{ gap: 8 }}>{WEEKEND.map((k) => <Option key={k} title={w.weekend[k]} on={a.weekend === k} onPress={() => set({ weekend: k })} />)}</View>
      ) : null}

      {step === "strict" ? (
        <View style={{ gap: 8 }}>
          {STRICT.map((k) => <Option key={k} title={w.strict[k]} sub={w.strictSub[k]} on={a.strict === k} onPress={() => setA((x) => withStrict(x, k))} />)}
          <Small tone={color.text}>{w.always}</Small>
        </View>
      ) : null}

      {step === "days" ? (
        <View style={{ gap: 12 }}>
          <Chips list={AP_DAYS.filter((n) => (a.strict !== "locked" || n <= LOCKED_MAX_DAYS) && (isBuild(a) ? n >= 14 : n <= 30))} on={a.days} pick={(n) => set({ days: n })} label={(n) => fill(w.days, { n })} />
          {a.strict === "locked" ? <Small>{w.lockedMax}</Small> : null}
          <Label tone={color.hi}>{w.startTitle}</Label>
          <View style={{ gap: 8 }}>
            {["tomorrow", "today"].map((k) => <Option key={k} title={w.start[k]} sub={k === "today" && !okToday ? w.todayLate : w.startSub[k]} on={when === k} disabled={k === "today" && !okToday} onPress={() => setWhen(k)} />)}
          </View>
        </View>
      ) : null}

      {step === "apps" ? (
        <View style={{ gap: 8 }}>
          <Option title={w.apps.all} on={a.apps === "all"} onPress={() => set({ apps: "all" })} />
          <Option title={w.apps.pick} sub={!phone ? w.webPick : null} on={a.apps === "pick"} disabled={!phone} onPress={() => set({ apps: "pick" })} />
          {phone && !allowedOk ? <SysButton label={t.blocking.allow} onPress={async () => { await authorize(); bump((n) => n + 1); }} /> : null}
          {phone && allowedOk && a.apps === "pick" ? (
            <Pressable accessibilityRole="button" onPress={() => setPicker(gateSel)} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{picked ? fill(w.picked, { n: picked }) : w.pickApps}</Text>
            </Pressable>
          ) : null}
          {phone && allowedOk ? (
            committed(player.blocking) ? <Small>{`${pickSize(ALLOWED_SEL) ? fill(w.allowed, { n: pickSize(ALLOWED_SEL) }) : w.allowedNone}. ${w.allowedLocked}`}</Small> : (
              <Pressable accessibilityRole="button" onPress={() => setPicker(ALLOWED_SEL)} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, color: color.text }}>{pickSize(ALLOWED_SEL) ? fill(w.allowed, { n: pickSize(ALLOWED_SEL) }) : w.allowedNone}</Text>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{w.allowedChange}</Text>
              </Pressable>
            )
          ) : null}
          {phone ? <Small>{w.allowedHint}</Small> : <Small>{w.webApps}</Small>}
        </View>
      ) : null}

      {step === "before" ? (
        <View style={{ gap: 8 }}>{BEFORE.map((k) => <Option key={k} title={w.before[k]} on={a.before === k} onPress={() => set({ before: k })} />)}</View>
      ) : null}

      {step === "after" ? (
        <View style={{ gap: 8 }}>
          {AFTER.map((k) => <Option key={String(k)} title={k === "evening" ? w.after.evening : fill(w.after.amount, { n: k })} sub={k === "evening" ? w.afterSub.evening : k === 30 ? w.afterSub.amount : null} on={a.after === k} onPress={() => set({ after: k })} />)}
        </View>
      ) : null}

      {step === "evening" ? (
        <View style={{ gap: 10 }}>
          <Chips list={EVENING} on={a.evening} pick={(n) => set({ evening: n })} label={(n) => (n ? fill(w.evening.on, { n }) : w.evening.off)} />
          <Small>{a.evening ? fill(w.eveningSub, { bed: hhmm(dayTimes(player.profile).bed), lock: hhmm(gateEnd(plan, player.profile)) }) : w.eveningNone}</Small>
        </View>
      ) : null}

      {step === "ways" ? (
        <View style={{ gap: 8 }}>
          {WAYS.map((k) => (
            <Option key={k} multi title={w.ways[k]} sub={fill(w.waysSub[k], { n: STRICT_RULES[a.strict]?.price ?? 15 })} on={a.ways.includes(k)}
              onPress={() => set({ ways: a.ways.includes(k) ? a.ways.filter((x) => x !== k) : [...a.ways, k] })} />
          ))}
          {!a.ways.length ? <Small>{w.waysNone}</Small> : null}
        </View>
      ) : null}

      {step === "bad" ? (
        <View style={{ gap: 8 }}>{BAD.map((k) => <Option key={k} title={w.bad[k]} on={a.bad === k} onPress={() => set({ bad: k })} />)}</View>
      ) : null}

      {step === "sign" ? (
        <View style={{ gap: 12 }}>
          <Frame kind="hero" cut={14} contentStyle={{ padding: 16, gap: 8 }}>
            {contractLines(plan, player, start, addDays(start, plan.days - 1)).map((l, k) => (
              <View key={k} style={{ flexDirection: "row", gap: 8 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 13, color: color.purple }}>·</Text>
                <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{l}</Text>
              </View>
            ))}
          </Frame>
          <WeekPreview plan={plan} player={player} start={start} warnOnly />
          {again ? (
            <View style={{ gap: 8 }}>
              {okToday ? ["tomorrow", "today"].map((k) => <Option key={k} title={w.start[k]} sub={w.startSub[k]} on={when === k} onPress={() => setWhen(k)} />) : null}
              <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setAgain(false); setI(1); }} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{w.changeRest}</Text>
              </Pressable>
            </View>
          ) : null}
          {kept.length ? <Small tone={color.gold}>{fill(w.kept, { list: kept.map((k) => w.keptNames[k] ?? k).join(", ") })}</Small> : null}
          <Small>{phone ? w.c.honest : w.c.web}</Small>
          {err ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.gold }}>{err}</Text> : null}
          <Hold label={busy ? w.starting : w.hold} disabled={busy} onDone={sign} />
        </View>
      ) : (
        <SysButton label={w.next} disabled={!okStep} onPress={next} />
      )}
      {picker ? (
        <PickerSheet familyActivitySelectionId={picker} includeEntireCategory={picker === ALLOWED_SEL}
          onSelectionChange={(e) => { savePickCounts(picker, e.nativeEvent); bump((n) => n + 1); }}
          onDismissRequest={() => { setPicker(null); bump((n) => n + 1); }} />
      ) : null}
    </Page>
  );
}

// ---------- While it runs ----------

function Squares({ rec }) {
  const { color, font } = useTheme();
  const w = W();
  return (
    <View style={{ gap: 8 }}>
      <View accessible accessibilityLabel={rec.map((r) => `${dateText(r.date)}: ${r.mark ? w.marks[r.mark] : !r.work ? w.marks.free : r.today ? w.marks.today : w.marks.later}`).join(", ")}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {rec.map((r) => {
          const kept = r.mark === "kept";
          const missed = r.mark === "missed";
          const soft = r.mark === "sick" || r.mark === "away";
          return (
            <View key={r.date} style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center", borderWidth: r.today ? 2 : 1,
              borderColor: kept ? color.purple : missed ? alpha(color.dangerSoft, 0.7) : r.today ? "#FFFFFF" : !r.work ? alpha(color.accent, 0.12) : alpha(color.accent, 0.3),
              backgroundColor: kept ? color.purple : missed ? "rgba(255,46,69,0.18)" : "transparent", opacity: r.future && !r.today ? 0.6 : 1 }}>
              <Text style={{ fontFamily: font.num, fontSize: 11, color: kept ? "#FFFFFF" : soft ? color.gold : color.muted }}>{soft ? "·" : missed ? "✕" : r.n}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// What exactly, for each kind of work on a day of the run: your own line (or the System's pick, shown faded), and
// one line on what got in the way today. Before noon it plans today, after it tomorrow (the evening before: the
// run's page and Wind down). date: a day to plan; null = that choice.
export function PlanCard({ user, player, date = null }) {
  const { color, font } = useTheme();
  const w = W();
  const run = apRun(player);
  const today = todayKey();
  const h = new Date().getHours();
  const day = date ?? (h < 12 && run && apOn(player, today) && apWorkDay(run, today) ? today : addDays(today, 1));
  const [lines, setLines] = useState(() => ({ ...(run?.focus?.[day] ?? {}) }));
  const [note, setNote] = useState(() => run?.notes?.[today] ?? "");
  const [state, setState] = useState(null); // saving | saved | error
  const parts = useMemo(() => (run && day >= run.start && day <= run.end && apWorkDay(run, day) ? apPlanDay(run, player, day).parts.filter((x) => !x.off) : []), [run, player, day]);
  if (!run?.plan?.smart || !parts.length) return null;
  // One line per kind of work, with its blocks' times; the System's pick as the faded hint.
  const bare = { ...run, focus: {} };
  const kinds = [];
  for (const x of parts) {
    let k = kinds.find((y) => y.id === x.wid);
    if (!k) {
      const part = { w: run.plan.work.find((y) => y.id === x.wid) ?? { id: x.wid }, k: x.k, n: x.n };
      k = { id: x.wid, times: [], hint: apFocus(bare, player, day, part, w).text };
      kinds.push(k);
    }
    k.times.push(hhmm(x.at));
  }
  const evening = day !== today;
  async function save() {
    if (state === "saving") return;
    setState("saving");
    try { await savePlanFor(user.uid, day, lines, evening ? note : null, today); doneFeel(); setState("saved"); } catch { setState("error"); }
  }
  return (
    <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
      <Label tone={color.hi}>{evening ? fill(w.planTomorrow, { day: dateText(day) }) : w.planToday}</Label>
      <Small>{w.planSub}</Small>
      {kinds.map((k) => (
        <View key={k.id} style={{ gap: 4 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{`${workName(k.id, w)} · ${k.times.join(", ")}`}</Text>
          {/* The System's pick, in full: it counts when you leave the line empty. */}
          {k.hint ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: (lines[k.id] ?? "").trim() ? color.muted : color.text, textDecorationLine: (lines[k.id] ?? "").trim() ? "line-through" : "none" }}>{fill(w.planPick, { text: k.hint })}</Text> : null}
          <TextInput value={lines[k.id] ?? ""} onChangeText={(v) => { setLines((x) => ({ ...x, [k.id]: v })); setState(null); }} placeholder={w.planPh} placeholderTextColor={color.muted}
            maxLength={FOCUS_MAX} accessibilityLabel={fill(w.planFor, { name: workName(k.id, w) })} style={inputStyle(color, font)} />
        </View>
      ))}
      {evening ? (
        <View style={{ gap: 4 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{w.planNote}</Text>
          <TextInput value={note} onChangeText={(v) => { setNote(v); setState(null); }} placeholder={w.planNotePh} placeholderTextColor={color.muted} maxLength={NOTE_MAX}
            accessibilityLabel={w.planNote} style={inputStyle(color, font)} />
        </View>
      ) : null}
      <SysButton label={state === "saved" ? w.planSaved : state === "saving" ? w.planSaving : w.planSave} disabled={state === "saving" || state === "saved"} onPress={save} />
      {state === "error" ? <Small tone={color.gold}>{w.errors.failed}</Small> : null}
    </Frame>
  );
}

export function AutopilotPage({ user, player, onClose, onOpenQuest }) {
  const { color, font } = useTheme();
  const w = W();
  const run = apRun(player);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [sure, setSure] = useState(null);
  const [, bump] = useState(0);
  const today = todayKey();
  const day = player.day?.date === boardKey(player) ? player.day : null;
  const gq = (id) => getQuest(id, player);
  const progress = useMemo(() => (day ? partProgress(day, player, gq) : {}), [day, player]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!run) return null;
  const waiting = today < run.start;
  const workDay = apWorkDay(run, today);
  const active = apOn(player, today) && workDay;
  const mains = (day?.mains ?? []).filter((m) => isAp(m.id));
  const times = apTimes(run, player, today);
  const left = mains.filter((m) => !m.done).reduce((s, m) => s + Math.max(0, (gq(m.id)?.minutes ?? 0) - (progress[m.id] ?? 0)), 0);
  const allDone = !!day?.mains?.length && day.mains.every((m) => m.done);
  const rec = apRecord(run, today, day);
  const kept = rec.filter((r) => r.mark === "kept").length;
  const focused = apFocused(run, player, today, day, w);
  // Days that count so far: the past work days, and today once it's kept.
  const sofar = rec.filter((r) => r.work && !r.future && r.mark !== "sick" && r.mark !== "away" && (!r.today || r.mark === "kept")).length;
  const kind = apStop(run);
  const price = apExitPrice(run, today);
  const plan = run.plan;
  const phone = native();
  const end = gateEnd(plan, player.profile);

  async function go(fn, done) {
    if (busy) return;
    setBusy(true); setMsg(null);
    try { await fn(); doneFeel(); setSure(null); if (done) { showSystem({ title: w.title, lines: [done], tone: "info" }); onClose(); } }
    catch (e) { setMsg(e?.message === "no-coins" ? fill(w.noCoins, { n: price }) : e?.message === "no-shield" ? w.noShield : w.errors.failed); }
    finally { setBusy(false); }
  }

  const apps = !phone ? w.appsWeb : waiting ? w.appsWaiting : !active ? w.freeDay : allDone ? (plan.after === "evening" ? fill(w.appsFree, { time: hhmm(end) }) : fill(w.appsAmount, { n: plan.after })) : w.appsSealed;

  return (
    <Page onClose={onClose}>
      <Label tone={color.hi}>{w.title}</Label>
      <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{waiting ? w.waiting : fill(w.dayOf, { n: apDayN(run, today), of: run.days })}</Text>
      <Small>{`${w.strict[plan.strict]} · ${w.levels[plan.level]} · ${fill(w.ends, { date: dateText(run.end) })}`}</Small>
      {plan.goal ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: color.text }}>{fill(w.goalLine, { goal: plan.goal })}</Text> : null}
      {isBuild(plan) && today >= run.start ? (
        <View style={{ gap: 2 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, lineHeight: 20, color: color.gold }}>
            {fill(w.buildNow, { week: Math.floor((apDayN(run, today) - 1) / 7) + 1, step: apStep(run, today) + 1, of: BUILD_SHARE.length, pct: Math.round(BUILD_SHARE[apStep(run, today)] * 100) })}
          </Text>
          {plan.work.some(smallWin) ? <Small>{fill(w.buildWins, { list: listText(plan.work.filter(smallWin).map((x) => `${workName(x.id, w)} ${dur(x.min)}`)), n: kept, of: HABIT_DAYS })}</Small> : null}
        </View>
      ) : null}

      {phone && !authorized() ? (
        <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
          <Small tone={color.gold}>{w.noAccess}</Small>
          <SysButton label={w.allowAgain} onPress={async () => { await authorize(); bump((n) => n + 1); }} />
        </Frame>
      ) : null}

      {active && !waiting ? (
        <Frame kind="hero" cut={14} contentStyle={{ paddingVertical: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6 }}>
            <Label tone={color.hi}>{w.todayTitle}</Label>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: allDone ? color.purple : color.gold }}>{allDone ? w.todayDone : fill(w.left, { t: dur(left) })}</Text>
          </View>
          {apComeback(run, player, today) ? <View style={{ paddingHorizontal: 14, paddingBottom: 8 }}><Small tone={color.gold}>{t.boardWhy.autopilotComeback}</Small></View> : null}
          {mains.map((m, k) => {
            const q = gq(m.id);
            if (!q) return null;
            const did = Math.min(q.minutes, progress[m.id] ?? 0);
            const row = (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, opacity: m.done ? 0.6 : 1 }}>
                <Text style={{ width: 48, fontFamily: font.num, fontSize: 14, color: color.muted }}>{times[m.id] != null ? hhmm(times[m.id]) : ""}</Text>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{q.title}</Text>
                  {q.focus && !m.done ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{q.focus}</Text> : null}
                  {!m.done && did > 0 ? (
                    <View style={{ height: 3, backgroundColor: alpha(color.accent, 0.15) }}><View style={{ height: 3, width: `${Math.round((did / q.minutes) * 100)}%`, backgroundColor: color.purple }} /></View>
                  ) : null}
                </View>
                <Text style={{ fontFamily: font.num, fontSize: 13, color: m.done ? color.purple : color.muted }}>{m.done ? "✓" : fill(w.minDone, { n: Math.round(did), of: q.minutes })}</Text>
              </View>
            );
            return onOpenQuest && !m.done ? <Pressable key={m.id} accessibilityRole="button" onPress={() => onOpenQuest(m.id)}>{row}</Pressable> : <View key={m.id}>{row}</View>;
          })}
        </Frame>
      ) : !waiting ? <Small>{w.freeDay}</Small> : null}

      <PlanCard user={user} player={player} />

      <Frame cut={12} contentStyle={{ padding: 14, gap: 6 }}>
        <Label tone={color.hi}>{w.appsTitle}</Label>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{apps}</Text>
      </Frame>

      <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <Label tone={color.hi}>{w.recordTitle}</Label>
          {sofar ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.purple }}>{fill(w.recordLine, { kept, n: sofar })}</Text> : null}
        </View>
        <Squares rec={rec} />
        {focused.total ? <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.purple }}>{fill(focused.today ? w.focusedToday : w.focused, { t: dur(focused.total), today: dur(focused.today) })}</Text> : null}
      </Frame>

      <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
        <Label tone={color.hi}>{w.rulesTitle}</Label>
        {contractLines(plan, player, run.start, run.end).map((l, k) => <Small key={k} tone={color.text}>{`· ${l}`}</Small>)}
      </Frame>

      <View style={{ gap: 8 }}>
        <Label>{w.stopTitle}</Label>
        {kind === "none" ? <Small>{fill(w.stopNone, { date: dateText(run.end) })}</Small> : null}
        {kind === "wait" ? (
          run.stopAt ? (
            <>
              <Small tone={color.gold}>{fill(w.stopWaiting, { time: new Date(run.stopAt).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" }) })}</Small>
              <SysButton label={w.stopCancel} disabled={busy} onPress={() => go(() => askStop(user.uid, true))} />
            </>
          ) : <SysButton label={w.stopWait} disabled={busy} onPress={() => go(() => askStop(user.uid))} />
        ) : null}
        {kind === "free" || kind === "coins" ? (
          sure ? (
            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Small tone={color.text}>{w.stopSure}</Small>
              {(plan.bad ?? "full") !== "full" ? <Small>{[sofar ? fill(w.stopRecord, { kept, n: sofar }) : null, w.stopNudge].filter(Boolean).join(" ")}</Small> : null}
              <View style={{ flexDirection: "row", gap: 8 }}>
                <SysButton label={w.stopNo} style={{ flex: 1 }} onPress={() => setSure(null)} />
                <SysButton label={w.stopYes} style={{ flex: 1 }} disabled={busy} onPress={() => go(() => stopAutopilot(user.uid, sure), w.stopped)} />
              </View>
            </Frame>
          ) : (
            <>
              <SysButton label={kind === "free" ? w.stopFree : fill(w.stopCoins, { n: price })} disabled={busy} onPress={() => setSure(kind === "free" ? "free" : "coins")} />
              {kind === "coins" && (player.streakShields ?? 0) > 0 ? (
                <Pressable accessibilityRole="button" onPress={() => setSure("shield")} style={{ minHeight: 44, justifyContent: "center", alignSelf: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{w.stopShield}</Text>
                </Pressable>
              ) : null}
            </>
          )
        ) : null}
        {msg ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{msg}</Text> : null}
      </View>
    </Page>
  );
}

// Opens the right one: the interview, or the page of the run.
export function AutopilotSheet({ user, player, onClose, onOpenQuest }) {
  return apRun(player) ? <AutopilotPage user={user} player={player} onClose={onClose} onOpenQuest={onOpenQuest} /> : <AutopilotSetup user={user} player={player} onClose={onClose} />;
}

// ---------- On the board, in Settings ----------

// In the MAIN QUESTS card while a run is on: the day, whether the apps are sealed, and the plan.
export function AutopilotLine({ player, date, onOpen }) {
  const { color, font } = useTheme();
  const w = W();
  const run = apRun(player);
  if (!run) return null;
  const waiting = date < run.start;
  if (!waiting && !apOn(player, date)) return null;
  const day = player.day?.date === date ? player.day : null;
  const workDay = apWorkDay(run, date);
  const allDone = !!day?.mains?.length && day.mains.every((m) => m.done);
  const sub = waiting ? w.startSub.tomorrow : !workDay ? w.lineFreeDay : allDone
    ? (run.plan.after === "evening" ? fill(w.lineFree, { time: hhmm(gateEnd(run.plan, player.profile)) }) : fill(w.lineAmount, { n: run.plan.after })) : w.lineSealed;
  return (
    <Pressable accessibilityRole="button" onPress={() => { tapFeel(); onOpen(); }}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: color.line, backgroundColor: alpha(color.purple, 0.08) }}>
      <View style={{ width: 8, height: 8, backgroundColor: allDone ? color.purple : "#FFFFFF", transform: [{ rotate: "45deg" }] }} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: color.purple }}>{waiting ? w.lineWaiting : fill(w.line, { n: apDayN(run, date), of: run.days })}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.text }}>{sub}</Text>
      </View>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{`${w.plan} ›`}</Text>
    </Pressable>
  );
}

// Settings › Penalty Zone and difficulty: on or off at a glance, and the sheet.
export function AutopilotSetting({ user, player }) {
  const { color, font } = useTheme();
  const w = W();
  const [open, setOpen] = useState(false);
  const run = apRun(player);
  const today = todayKey();
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(true); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 }}>
        <View style={{ width: 10, height: 10, backgroundColor: run ? color.purple : color.muted, transform: [{ rotate: "45deg" }] }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{w.setting}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>
            {run ? (today < run.start ? `${w.waiting} · ${w.levels[run.plan.level]} · ${w.strict[run.plan.strict]}`
              : fill(w.settingOn, { n: apDayN(run, today), of: run.days, level: w.levels[run.plan.level], strict: w.strict[run.plan.strict] })) : w.settingOff}
          </Text>
        </View>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: run ? color.purple : color.accent }}>{run ? w.isOn : `${w.set} ›`}</Text>
      </Pressable>
      {open ? <AutopilotSheet user={user} player={player} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
