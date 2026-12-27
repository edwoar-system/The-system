// Autopilot (Dec 28, Edward: "a button that automates the app… the app starts controlling your day for a certain
// amount of days, and it's hard to not do it… set in how productive you need it to be… it really just blocks
// everything until you've done that certain thing… with a certain amount of coins you can still get out of it, or a
// certain thing to get out of it… how strict it is and how much free time you get… it really needs to ask a lot of
// questions before it can work").
//
// One interview (components/Autopilot.js), then for the days you picked the System runs the day:
//   - your work is the board: one main quest per kind of work, at planned times (school days and free days apart);
//   - every app except the always-allowed ones stays sealed until today's work is done (an App blocking rule with
//     `until: "quests"`), and then the phone is yours until the evening lock;
//   - how strict you made it decides what opens before the work is done and what stopping early costs.
// Sick, away and injuries still come first (game/boardRules.js): a run never asks for what a body can't do.
//
// Research it leans on:
//   - Commitment devices: people do choose to bind themselves and it changes what they do; hard ones (real costs)
//     need care about who loses out, soft ones (psychological costs) help too (Bryan, Karlan & Nelson 2010, Annual
//     Review of Economics). So you pick how hard, and the hardest level is capped at 14 days.
//   - Friction with a way to back out: the self-nudge app one sec cut real app openings by 57% over six weeks; the
//     option to back out was its strongest part and the short wait helped too (Grüning, Riedel & Lorenz-Spreen 2023,
//     PNAS). So Strict and Locked add seconds to think before any way in.
//   - If-then plans with a time and a place roughly double follow-through (Gollwitzer & Sheeran 2006): every kind of
//     work gets a time.
//   - Opal's Deep Focus can't be ended early, but keeps an emergency pass once a week. The emergency pass stays at
//     every level here (game/pass.js).
// What iOS allows: with your own (individual) Screen Time permission no app can lock you in completely; with the
// phone's passcode you can turn The System's Screen Time access off in Settings. The contract says so before you sign.
//
// players.autopilot = { v: 1, since (ms), start: "YYYY-MM-DD" (day 1), days, end: "YYYY-MM-DD" (the last day),
//   plan (cleanPlan), rules: { gate, night }, set: { blocking fields it set }, saved: { what they were },
//   marks: { "YYYY-MM-DD": "kept" | "missed" | "sick" | "away" }, stopAt?: ms (Strict: stopping waits a day) }
// Finished runs go to players.autopilotLog (the last 10, a summary each). Pure: lib/autopilot.js writes.
import { guildQuest, skillById } from "./guild";
import { LANGUAGE_SKILLS } from "./languages";
import { busyBlocks } from "./schedule";
import { dayTimes } from "./profile";
import { ALL_DAYS, DEFAULT_LIMITS, WEEKDAYS, atHour, newRuleId } from "./blocking";
import { dealOf, earnOf, readOf } from "./allowance";
import { friendOf } from "./friendAsk";
import { committed } from "./commit";
import { batteryOn } from "./battery";
import { addDays } from "./streak";

export const AP_DAYS = [3, 7, 14, 21, 30];
export const LOCKED_MAX_DAYS = 14;
export const WHY = ["school", "training", "skill", "phone"];
export const LEVELS = ["light", "steady", "hard", "allin"];
export const LEVEL_MIN = { light: 60, steady: 120, hard: 180, allin: 270 }; // work a day to start from (minutes)
export const STRICT = ["gentle", "firm", "strict", "locked"];
export const MIN_STEPS = [5, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];
export const MAX_WORK = 6;
export const TRAIN = "train"; // "Training": any sport you do counts
export const SCHOOL_STARTS = [14, 15, 15.5, 16, 16.5, 17, 18, 19];
export const FREE_STARTS = [8, 9, 10, 11, 12, 13, 14];
export const WEEKEND = ["same", "light", "off"];
export const APPS = ["all", "pick"];
export const BEFORE = ["none", "breaks", "cycle"]; // breaks before the work is done
export const AFTER = ["evening", 30, 60, 90, 120]; // when it's done: free until the evening lock, or a set amount
export const EVENING = [0, 30, 60, 90]; // the evening lock, minutes before bed (0 = none)
export const WAYS = ["coins", "earn", "read", "friend"];
export const BAD = ["half", "quarter", "full"]; // a tired day (Low battery or a rough morning)
export const BAD_FACTOR = { half: 0.5, quarter: 0.25, full: 1 };
export const STEPS = ["why", "level", "work", "times", "weekend", "strict", "days", "apps", "before", "after", "evening", "ways", "bad", "sign"];
export const COVER = 0.8; // the share of a block's minutes that counts it as done (as game/dayCheck.js COVER_SHARE)
export const STOP_WAIT_H = 24; // Strict: stopping early waits this long
export const EXIT_PER_DAY = 40; // Firm: stopping early costs this much per day left…
export const EXIT_MIN = 100; // …and at least this
export const LOG_MAX = 10;

// What each level means for the gate (the rule that seals apps until the work is done) and for stopping early.
//   price: coins per 15 minutes before the work is done (and +rise% for each paid open today)
//   pause: seconds to think before a way in (App blocking's "pause")
//   stop: free | coins (Firm: EXIT_PER_DAY a day left) | wait (Strict: STOP_WAIT_H hours) | none (Locked)
export const STRICT_RULES = {
  gentle: { strength: "coins", price: 5, rise: 0, pause: 5, stop: "free", night: "coins" },
  firm: { strength: "coins", price: 15, rise: 50, pause: 10, stop: "coins", night: "coins", commit: { mode: "coins", coins: 50 } },
  strict: { strength: "coins", price: 30, rise: 50, pause: 20, stop: "wait", night: "none", commit: { mode: "wait", hours: 24 } },
  locked: { strength: "none", pause: 20, stop: "none", night: "none", commit: { mode: "wait", hours: 72 } },
};
// What a level starts the later questions on (you can change them).
export const STRICT_DEFAULTS = {
  gentle: { before: "cycle", ways: ["coins", "earn", "read"], bad: "half" },
  firm: { before: "breaks", ways: ["coins", "earn", "read"], bad: "half" },
  strict: { before: "none", ways: ["earn", "read"], bad: "half" },
  locked: { before: "none", ways: [], bad: "full", after: "evening" },
};
export const BREAKS = { breaks: { free: { n: 2, min: 10 } }, cycle: { cycle: { min: 5, every: 45 } } };
const NIGHT_PRICE = 20;

const DAY = 86400000;
const daysBetween = (a, b) => Math.round((Date.parse(`${b}T12:00:00`) - Date.parse(`${a}T12:00:00`)) / DAY);
export const isWeekend = (date) => { const d = new Date(`${date}T12:00:00`).getDay(); return d === 0 || d === 6; };
export const snapMin = (n) => MIN_STEPS.reduce((best, s) => (Math.abs(s - n) < Math.abs(best - n) ? s : best), MIN_STEPS[0]);
export const stepMin = (n, dir) => { const i = MIN_STEPS.indexOf(snapMin(n)); return MIN_STEPS[Math.max(0, Math.min(MIN_STEPS.length - 1, i + dir))]; };

// ---------- What counts as work ----------

// Skills that log minutes but aren't work you sit down for.
const NOT_WORK = new Set(["nophone", "craving", "cold", "hardfirst", "money", "gratitude", "silent", "breath", "newwords", "typing"]);
const MIND = new Set(["INT", "WIL"]);
const CORE = ["study", "reading", "deepwork", TRAIN, "meditation", "writing"];
const TRAIN_FALLBACK = ["gym", "running", "pushups", "core"];
export const isLanguage = (id) => LANGUAGE_SKILLS.includes(id);
// What a kind of work is called (words = t.autopilot: a shorter name for a few skills, "Training" for any sport).
export const workName = (id, words = {}) => (id === TRAIN ? words.train ?? "Training" : words.workNames?.[id] ?? skillById[id]?.name ?? id);

// The sports you do (your picked skills that are training), else a few that anyone can.
export function trainingSkills(player) {
  const mine = (player?.profile?.picked ?? []).filter((s) => ["STR", "AGI"].includes(skillById[s]?.stat));
  return [...new Set(mine.length ? mine : TRAIN_FALLBACK)].slice(0, 8);
}

// The choices in the interview: what matters most right now and your own learning skills first, then the usual ones.
export function workChoices(player) {
  const prio = (player?.priorities ?? []).map((p) => p.skill).filter(Boolean);
  const picked = player?.profile?.picked ?? [];
  const mine = [...prio, ...picked].filter((s) => MIND.has(skillById[s]?.stat) && !NOT_WORK.has(s));
  return [...new Set([...mine, ...CORE])].filter((id) => id === TRAIN || skillById[id]).slice(0, 14);
}

// Starting work for your answers: what each reason asks for, the level's minutes shared out by weight.
export function suggestWork(why = [], level = "steady", player = null) {
  const choices = workChoices(player);
  const lang = choices.find(isLanguage) ?? null;
  const skill = lang ?? choices.find((s) => s !== TRAIN && !CORE.includes(s)) ?? null;
  const out = [];
  const add = (id, w) => { if (id && !out.some((x) => x.id === id)) out.push({ id, w }); };
  if (why.includes("school")) add("study", 3);
  if (why.includes("skill")) add(skill ?? "deepwork", 2);
  if (why.includes("training")) add(TRAIN, 2);
  if (why.includes("phone")) { add("reading", 1); add("meditation", 1); }
  if (!out.length) { add("study", 2); add("reading", 1); }
  const total = LEVEL_MIN[level] ?? LEVEL_MIN.steady;
  const sum = out.reduce((a, x) => a + x.w, 0);
  return out.slice(0, MAX_WORK).map(({ id, w }) => ({ id, min: Math.max(id === "meditation" ? 5 : 10, snapMin((total * w) / sum)) }));
}

export function cleanWork(list, player = null) {
  const seen = new Set();
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    const id = x?.id;
    if (!id || seen.has(id) || !(id === TRAIN || skillById[id]) || NOT_WORK.has(id)) continue;
    seen.add(id);
    out.push({ id, min: snapMin(Number(x.min) || 30), ...(id === TRAIN ? { skills: Array.isArray(x.skills) && x.skills.length ? x.skills.filter((s) => skillById[s]).slice(0, 8) : trainingSkills(player) } : {}) });
    if (out.length >= MAX_WORK) break;
  }
  return out;
}
export const workTotal = (work) => (work ?? []).reduce((a, w) => a + (w.min ?? 0), 0);

// ---------- The interview ----------

// When school (or work) usually ends on a weekday, plus half an hour: the first school-day choice.
export function guessSchoolStart(player) {
  const ends = (player?.schedule ?? []).filter((b) => (b.days ?? []).some((d) => d <= 4) && b.end <= 18).map((b) => b.end);
  const h = ends.length ? Math.max(...ends) + 0.5 : 16;
  return SCHOOL_STARTS.reduce((best, s) => (Math.abs(s - h) < Math.abs(best - h) ? s : best), 16);
}
export function guessWhy(player) {
  const p = new Set([...(player?.profile?.picked ?? []), ...(player?.priorities ?? []).map((x) => x.skill)]);
  const out = [];
  if (p.has("study") || p.has("maths") || (player?.schedule ?? []).length) out.push("school");
  if ([...p].some(isLanguage)) out.push("skill");
  return out.length ? out : ["school"];
}

// The answers the interview starts on, from what the System knows already.
export function defaultAnswers(player = null) {
  const why = guessWhy(player);
  const level = "steady";
  return {
    why, level, work: suggestWork(why, level, player), startSchool: guessSchoolStart(player), startFree: 10, weekend: "light",
    strict: "firm", days: 7, start: "tomorrow", apps: "all", after: "evening", evening: 60, ...STRICT_DEFAULTS.firm,
  };
}

// Choosing a level moves the later answers to what fits it (Locked: no breaks, no ways in, free after the work).
export function withStrict(answers, strict) {
  const d = STRICT_DEFAULTS[strict] ?? STRICT_DEFAULTS.firm;
  const days = strict === "locked" ? Math.min(answers.days ?? 7, LOCKED_MAX_DAYS) : answers.days;
  return { ...answers, strict, ...d, days, ...(strict === "locked" ? { after: "evening" } : {}) };
}

// The steps the interview shows (Locked has no choice about breaks, ways in or free time: they're skipped).
export const stepsFor = (answers) => STEPS.filter((s) => !(answers?.strict === "locked" && ["before", "after", "ways"].includes(s)));

// Normalised answers: what a run keeps (unknown values fall back, Locked forces its limits).
export function cleanPlan(a = {}, player = null) {
  const strict = STRICT.includes(a.strict) ? a.strict : "firm";
  const locked = strict === "locked";
  const days = AP_DAYS.includes(a.days) ? Math.min(a.days, locked ? LOCKED_MAX_DAYS : 30) : 7;
  return {
    why: (Array.isArray(a.why) ? a.why : []).filter((w) => WHY.includes(w)),
    level: LEVELS.includes(a.level) ? a.level : "steady",
    work: cleanWork(a.work, player),
    startSchool: SCHOOL_STARTS.includes(a.startSchool) ? a.startSchool : 16,
    startFree: FREE_STARTS.includes(a.startFree) ? a.startFree : 10,
    weekend: WEEKEND.includes(a.weekend) ? a.weekend : "light",
    strict, days,
    apps: APPS.includes(a.apps) ? a.apps : "all",
    before: locked ? "none" : BEFORE.includes(a.before) ? a.before : "none",
    after: locked ? "evening" : AFTER.includes(a.after) ? a.after : "evening",
    evening: EVENING.includes(a.evening) ? a.evening : 60,
    ways: locked ? [] : [...new Set((a.ways ?? []).filter((w) => WAYS.includes(w)))],
    bad: BAD.includes(a.bad) ? a.bad : "half",
  };
}
export function stepOk(step, answers) {
  if (step === "why") return (answers?.why ?? []).length > 0;
  if (step === "work") return cleanWork(answers?.work).length > 0;
  return true;
}

// ---------- A run ----------

export const apRun = (player) => (player?.autopilot?.v === 1 && player.autopilot.start ? player.autopilot : null);
export const apOn = (player, date) => { const r = apRun(player); return !!r && date >= r.start && date <= r.end; };
export const apOver = (player, date) => { const r = apRun(player); return !!r && date > r.end; };
export const apDayN = (run, date) => daysBetween(run.start, date) + 1;
export const apDaysLeft = (run, date) => (date < run.start ? run.days : Math.max(0, daysBetween(date, run.end) + 1));
export const apWorkDay = (run, date) => !(run?.plan?.weekend === "off" && isWeekend(date));
// The run that shapes this day's board, if any.
export const apToday = (player, date) => { const r = apRun(player); return r && apOn(player, date) && apWorkDay(r, date) ? r : null; };
// A tired day: Low battery on, or a rough morning (check-in 1–2).
export const apBadDay = (player, date) => batteryOn(player, date) || (player?.day?.date === date && !!player.day.rough);
export function apFactor(run, player, date) {
  let f = 1;
  if (run?.plan?.weekend === "light" && isWeekend(date)) f *= 0.5;
  if (apBadDay(player, date)) f *= BAD_FACTOR[run?.plan?.bad] ?? 1;
  return f;
}
export const apIds = (run) => (run?.plan?.work ?? []).map((w) => `ap:${w.id}`);
export const isAp = (id) => typeof id === "string" && id.startsWith("ap:");
const at5 = (n) => Math.max(5, Math.round(n / 5) * 5);
export const apMinutes = (w, run, player, date) => at5((w?.min ?? 0) * apFactor(run, player, date));

// A school day (busy blocks that day, game/schedule.js) starts at your school-day time, any other day at the free one.
export const apStartHour = (run, player, date) => (busyBlocks(player, date).length ? run.plan.startSchool : run.plan.startFree);
// Planned start per work quest: one after another from the start hour, 15 minutes between them. The board fits them
// around busy blocks (game/schedule.js suggestTimes uses these as the quest's usual hour).
export function apTimes(run, player, date) {
  let h = apStartHour(run, player, date);
  const out = {};
  for (const w of run?.plan?.work ?? []) {
    out[`ap:${w.id}`] = Math.round(h * 4) / 4;
    h += apMinutes(w, run, player, date) / 60 + 0.25;
  }
  return out;
}

// A run that ended today can still have done work on today's board: its log entry keeps enough of the plan to
// show it (players.autopilotLog[].plan).
function pastRunFor(player, id) {
  const log = player?.autopilotLog ?? [];
  for (let i = log.length - 1; i >= 0; i--) if (log[i]?.plan?.work?.some((x) => `ap:${x.id}` === id)) return log[i];
  return null;
}

// The quest for `ap:<work>`. words = t.autopilot (titles).
export function autopilotQuest(id, player, words = {}, date = null) {
  const run = apRun(player) ?? pastRunFor(player, id);
  const w = run?.plan?.work?.find((x) => `ap:${x.id}` === id);
  if (!w) return null;
  const day = date ?? (player?.day?.date || run.start);
  const minutes = apMinutes(w, run, player, day);
  const train = w.id === TRAIN;
  const skills = train ? (w.skills?.length ? w.skills : trainingSkills(player)) : null;
  const skill = train ? skills[0] : w.id;
  const name = workName(w.id, words);
  const fill = (s, v) => Object.entries(v).reduce((acc, [k, x]) => acc.split(`{${k}}`).join(String(x)), String(s ?? ""));
  // The type of the skill's own quest: coins follow its "mountain" (Tune) and the repeat rule like any quest.
  const type = guildQuest(`g:${skill}`)?.type ?? "autopilot";
  return {
    id, type, autopilot: true, stat: train ? "STR" : skillById[w.id]?.stat ?? "INT", difficulty: run.plan.level === "allin" ? "hard" : "normal",
    minutes, skill, ...(skills ? { skills } : {}), at: apTimes(run, player, day)[id] ?? null,
    title: fill(words.questTitle ?? "{name} · {min} min", { name, min: minutes }),
    how: fill(train ? words.questHowTrain ?? words.questHow ?? "" : words.questHow ?? "", { min: Math.ceil(minutes * COVER) }),
    tiny: null,
  };
}

// ---------- App blocking ----------

const quarter = (h) => Math.round(h * 4) / 4;
// When the gate starts and ends: from your wake time (as it is when the run starts) to the evening lock, or to
// bedtime without one; never past 23:45 (the window ends on the day it starts) and at least 2 hours long.
export const gateStart = (profile) => quarter(dayTimes(profile).wake);
export function gateEnd(plan, profile) {
  const { bed } = dayTimes(profile);
  const end = (bed < 6 ? 24 : bed) - (plan.evening ?? 0) / 60;
  return Math.min(23.75, Math.max(gateStart(profile) + 2, quarter(end)));
}

// The rules a run adds (game/blocking.js rule shape), marked auto: "ap" so App blocking leaves them alone and the
// end of the run takes them out. ids: { gate, night } to keep the ids picked apps were saved under.
// The gate is a plain window (a "morning" rule would read a missing `until` as "until the morning routine").
export function apRules(plan, profile, names = {}, ids = {}) {
  const S = STRICT_RULES[plan.strict] ?? STRICT_RULES.firm;
  const coins = S.strength === "coins";
  const gate = {
    id: ids.gate ?? newRuleId(), name: names.gate ?? "Autopilot", on: true, kind: "window", apps: plan.apps,
    // Weekends off: the gate starts 3 minutes after the night lock ends, so that lock's end looks the same every day
    // and stays one daily schedule (else Apple's 20 schedules run out: 7 instead of 13).
    days: plan.weekend === "off" ? [...WEEKDAYS] : [...ALL_DAYS], from: gateStart(profile) + (plan.weekend === "off" ? 0.05 : 0), to: gateEnd(plan, profile), before: 60,
    until: plan.after === "evening" ? "quests" : null, strength: S.strength,
    ...(coins ? { price: S.price, rise: S.rise } : {}),
    ...(coins && BREAKS[plan.before] ? BREAKS[plan.before] : {}),
    ...(coins && !plan.ways.includes("coins") ? { pay: false } : {}),
    auto: "ap",
  };
  const night = plan.evening ? {
    id: ids.night ?? newRuleId(), name: names.night ?? "Autopilot: evening", on: true, kind: "bedtime", apps: "all", days: [...ALL_DAYS],
    from: 21, to: 7, before: plan.evening, until: null, strength: S.night,
    ...(S.night === "coins" ? { price: NIGHT_PRICE, rise: 50 } : {}), auto: "ap",
  } : null;
  return { gate, night };
}

// The moment a run that starts tomorrow begins: tomorrow at your wake time. Until then its rules are lifted
// (blocking.exempt), so tonight stays as it was.
export function startMoment(profile, today) {
  const { wake } = dayTimes(profile);
  return atHour(Date.parse(`${addDays(today, 1)}T12:00:00`), wake);
}
// A run can start today only with time left for today's work before the gate ends.
export function canStartToday(plan, profile, now = new Date()) {
  const h = now.getHours() + now.getMinutes() / 60;
  return h + workTotal(plan.work) / 60 + 0.5 <= gateEnd(plan, profile);
}

// Is your own commitment weaker than the one a level asks for? Modes from easy to hard to get around (a wait beats a
// price: coins are easy to earn), then the amount within one mode. A stronger one of yours stays.
const MODE_RANK = { off: 0, timer: 1, coins: 2, once: 3, wait: 4 };
const MODE_KEY = { timer: "seconds", coins: "coins", once: "days", wait: "hours" };
export function commitWeaker(cur, want) {
  const a = cur?.mode && MODE_RANK[cur.mode] != null ? cur : { mode: "off" };
  if (MODE_RANK[a.mode] !== MODE_RANK[want.mode]) return MODE_RANK[a.mode] < MODE_RANK[want.mode];
  const k = MODE_KEY[want.mode];
  return !!k && (Number(a[k]) || 0) < (Number(want[k]) || 0);
}

// The App blocking settings a run sets (on top of its rules). Ways in are only turned ON when nothing protects
// your settings (no commitment, not Hard mode): a run never loosens what you locked yourself. Turning ways off,
// a longer pause and a stronger commitment are always fine.
// Returns { set, saved, kept }: kept = loosenings it left as they were.
export function apSettings(blocking, plan, { hard = false } = {}) {
  const b = blocking ?? {};
  const S = STRICT_RULES[plan.strict] ?? STRICT_RULES.firm;
  const loosenOk = !committed(b) && !hard;
  const set = {};
  const kept = [];
  if (!b.on) set.on = true;
  const way = (key, cur) => {
    const want = plan.ways.includes(key);
    if (cur.on === want) return;
    if (want && !loosenOk) { kept.push(key); return; }
    set[key] = { ...cur, on: want };
  };
  way("earn", earnOf(b));
  way("read", readOf(b));
  way("friend", friendOf(b));
  if (typeof plan.after === "number") {
    const deal = dealOf(b);
    if (deal.on && (deal.free ?? 0) === plan.after) { /* already so */ }
    else if (loosenOk || (deal.on && (deal.free ?? 0) > plan.after)) set.deal = { ...deal, on: true, free: plan.after };
    else kept.push("deal");
  }
  const pause = b.pause ?? DEFAULT_LIMITS.pause;
  if (S.pause > pause) set.pause = S.pause;
  if (S.commit && commitWeaker(b.commit, S.commit)) set.commit = { ...S.commit, at: 0 };
  const saved = Object.fromEntries(Object.keys(set).map((k) => [k, b[k] === undefined ? null : b[k]]));
  return { set, saved, kept };
}

// At the end: what goes back. A setting you changed yourself during the run stays as you left it.
export function apRestore(blocking, run) {
  const b = blocking ?? {};
  const patch = {};
  for (const [k, v] of Object.entries(run?.set ?? {})) {
    if (JSON.stringify(b[k] ?? null) !== JSON.stringify(v ?? null)) continue;
    patch[k] = run.saved?.[k] ?? null; // null = it wasn't set before (lib/autopilot.js deletes it)
  }
  const ids = new Set(Object.values(run?.rules ?? {}).filter(Boolean));
  const rules = (b.rules ?? []).filter((r) => !ids.has(r.id) && r.auto !== "ap");
  const exempt = Object.fromEntries(Object.entries(b.exempt ?? {}).filter(([id]) => !ids.has(id)));
  return { ...patch, rules, exempt };
}

// ---------- Stopping early, the record ----------

export const apStop = (run) => (STRICT_RULES[run?.plan?.strict] ?? STRICT_RULES.firm).stop;
export const apExitPrice = (run, date) => Math.max(EXIT_MIN, apDaysLeft(run, date) * EXIT_PER_DAY);
export const apStopDue = (run, now = Date.now()) => !!run?.stopAt && now >= run.stopAt;

// What a finished board says about that day: kept (every main done), sick, away, or missed. null = not a work day.
export function apMark(run, board) {
  if (!run || !board?.date || board.date < run.start || board.date > run.end || !apWorkDay(run, board.date)) return null;
  const notes = new Set((board.rules ?? []).map((n) => n.id));
  if (board.sick || notes.has("sick")) return "sick";
  if (notes.has("travel") || notes.has("holiday") || notes.has("nightOut")) return "away";
  return (board.mains ?? []).length && board.mains.every((m) => m.done) ? "kept" : "missed";
}
// The record so far (today = the board that's open now: kept once its mains are done).
export function apRecord(run, today, board = null) {
  const out = [];
  for (let i = 0; i < (run?.days ?? 0); i++) {
    const date = addDays(run.start, i);
    const work = apWorkDay(run, date);
    let mark = run.marks?.[date] ?? null;
    if (!mark && date === today && board?.date === today) mark = apMark(run, board) === "kept" ? "kept" : null;
    if (!mark && date < today && work) mark = "missed";
    out.push({ date, n: i + 1, work, mark, today: date === today, future: date > today });
  }
  return out;
}
export function apSummary(run, today, board = null) {
  const rec = apRecord(run, today, board);
  const count = (m) => rec.filter((r) => r.mark === m).length;
  return { days: run?.days ?? 0, work: rec.filter((r) => r.work).length, kept: count("kept"), missed: count("missed"), sick: count("sick"), away: count("away") };
}
