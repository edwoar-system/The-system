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
// Round 3 (Dec 28, Edward: "make it so I can just put it in for a few days and then be as productive as possible"),
// for plans made from now on (plan.smart):
//   - A goal for the run and the tests coming up (step "goal"): specific, hard goals beat "do your best" (Locke &
//     Latham 2002). The goal is on the run's page, and the end asks whether you reached it.
//   - Every block says what exactly to do (apFocus): your own line for it (planned the evening before: making a
//     specific plan for an unfinished goal stops it nagging, Masicampo & Baumeister 2011), else the System's pick, so
//     a day never starts with choosing (Edward: wanting to be efficient → choice paralysis → nothing).
//   - Study before tests is spread out (studyFocus): practice testing and distributed practice are the two techniques
//     rated high utility (Dunlosky et al. 2013). Each test comes back every few days, the last day is a self-test and
//     an early night, several subjects in one day are mixed over its blocks.
//   - Hardest first (DEMAND): a short meditation to start, then the hard mind work, then training, then reading. Hard
//     thinking goes best at your own best time (the synchrony effect, e.g. Goldstein et al. 2007 in teenagers).
//   - Blocks of 25–90 minutes (plan.block, 45 to start) with 15 minutes between them, the phone still locked: a phone
//     break left people slower and less able afterwards than other breaks (Kang & Kurtzberg 2019).
//   - Dinner stays free (plan.dinner): a plan that runs through dinner gets missed.
//   - Small wins you can see (Amabile & Kramer 2011): the minutes you focused, per day and in total (run.mins).
//   - The evening before: a line on what got in the way (reflection, Di Stefano et al. 2014) and tomorrow's lines.
// What iOS allows: with your own (individual) Screen Time permission no app can lock you in completely; with the
// phone's passcode you can turn The System's Screen Time access off in Settings. The contract says so before you sign.
//
// players.autopilot = { v: 1, since (ms), start: "YYYY-MM-DD" (day 1), days, end: "YYYY-MM-DD" (the last day),
//   plan (cleanPlan), rules: { gate, night }, set: { blocking fields it set }, saved: { what they were },
//   marks: { "YYYY-MM-DD": "kept" | "missed" | "sick" | "away" }, stopAt?: ms (Strict: stopping waits a day),
//   mins: { "YYYY-MM-DD": focused minutes that day }, focus: { "YYYY-MM-DD": { [work id]: what exactly } },
//   notes: { "YYYY-MM-DD": what got in the way } }
// Finished runs go to players.autopilotLog (the last 10, a summary each). Pure: lib/autopilot.js writes.
import { guildQuest, skillById } from "./guild";
import { LANGUAGE_SKILLS } from "./languages";
import { busyBlocks, freeSlots, hhmm } from "./schedule";
import { GOES_BLOCK, SCHOOL_BLOCK } from "./holidays";
import { activeInjuries, injuryLoad } from "./injury";
import { hurts } from "./sick";
import { dayTimes } from "./profile";
import { ALL_DAYS, DEFAULT_LIMITS, WEEKDAYS, atHour, newRuleId } from "./blocking";
import { dealOf, earnOf, readOf } from "./allowance";
import { friendOf } from "./friendAsk";
import { committed } from "./commit";
import { batteryOn } from "./battery";
import { addDays } from "./streak";
import { currentBook } from "./reading";

export const AP_DAYS = [3, 7, 14, 21, 30, 42, 66]; // 42 and 66: Build up only (it takes weeks)
export const LOCKED_MAX_DAYS = 14;
export const WHY = ["school", "training", "skill", "phone"];
export const LEVELS = ["build", "light", "steady", "hard", "allin"];
// Work a day to start from (minutes). Build up: where you're going (it starts at a quarter, apStep).
export const LEVEL_MIN = { build: 180, light: 60, steady: 120, hard: 180, allin: 270 };
export const STRICT = ["gentle", "firm", "strict", "locked"];
export const MIN_STEPS = [5, 10, 15, 20, 30, 45, 60, 75, 90, 120, 150, 180, 240];
export const MAX_WORK = 6;
export const TRAIN = "train"; // "Training": any sport you do counts
// School days start right after that day's school or work (its last block + 30 minutes), before it (30 minutes after
// you wake; what doesn't fit before school goes after it), or at a set hour. Free days at a set hour.
export const SCHOOL_HOURS = [14, 15, 15.5, 16, 16.5, 17, 17.5, 18, 18.5, 19, 20];
export const SCHOOL_STARTS = ["after", "morning", ...SCHOOL_HOURS];
export const FREE_STARTS = [8, 9, 10, 11, 12, 13, 14];
// A kind of work longer than this is planned as sessions of about SESSION_LEN (240 min: 3 × 80, 150: 2 × 75).
export const SESSION_MAX = 120;
export const SESSION_LEN = 90;
export const sessionsOf = (min) => (min > SESSION_MAX ? Math.ceil(min / SESSION_LEN) : 1);
// A plan with blocks (round 3): as many blocks as fit the minutes best (90 in blocks of 45: 2; 60: 1; 120: 3 × 40).
export const partsOf = (min, plan) => (plan?.block ? Math.max(1, Math.round((min || 0) / plan.block)) : sessionsOf(min));
export const WEEKEND = ["same", "light", "off"];
export const APPS = ["all", "pick"];
export const BEFORE = ["none", "breaks", "cycle"]; // breaks before the work is done
export const AFTER = ["evening", 30, 60, 90, 120]; // when it's done: free until the evening lock, or a set amount
export const EVENING = [0, 30, 60, 90]; // the evening lock, minutes before bed (0 = none)
export const WAYS = ["coins", "earn", "read", "friend"];
export const BAD = ["half", "quarter", "full"]; // a tired day (Low battery or a rough morning)
export const BAD_FACTOR = { half: 0.5, quarter: 0.25, full: 1 };
// Build up (Dec 28, Edward: "Rome wasn't built in a day: start with easy things, small wins, and build up"). Level
// "build": the work you set is where you're going. Week 1 is a quarter of it; work of SMALL_WIN minutes or less (a
// short meditation, a little reading) is whole from day one: those are the daily habits. After a week you keep (5 of
// every 7 work days) one step more; a so-so week stays; a lost one (2 of 7 or fewer) goes a step back. Sick and away
// days don't count. Gradual overload that waits for you; tiny daily habits at a fixed place in the day (Fogg, Tiny
// Habits; Lally et al. 2010: a median of 66 days until a habit runs by itself, missing a day now and then is fine).
export const BUILD_SHARE = [0.25, 0.4, 0.55, 0.7, 0.85, 1];
export const SMALL_WIN = 15;
export const HABIT_DAYS = 66;
export const isBuild = (plan) => plan?.level === "build";
export const smallWin = (w) => (w?.min ?? 0) <= SMALL_WIN;
export const STEPS = ["goal", "why", "level", "work", "times", "weekend", "strict", "days", "apps", "before", "after", "evening", "ways", "bad", "sign"];
// Round 3 (plan.smart): blocks, dinner, the goal, tests.
export const BLOCKS = [25, 45, 60, 90]; // a block's minutes: longer work is split into blocks (15 minutes between)
export const BLOCK_DEFAULT = 45;
export const DINNERS = [17, 17.5, 18, 18.5, 19, 19.5, 20]; // dinner starts (DINNER_LEN long); null = no set time
export const DINNER_DEFAULT = 18;
export const DINNER_LEN = 0.75;
export const GOAL_MAX = 80;
export const TEST_MAX = 6;
export const TEST_NAME_MAX = 40;
export const FOCUS_MAX = 80;
export const NOTE_MAX = 140;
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
// With an injury and none of your own sports allowed: these count (only those it allows), for half the minutes.
const TRAIN_SAFE = ["swim", "cycle", "rowing", "core", "pushups", "pullups", "yoga", "stretch"];
export const INJURY_TRAIN = 0.5;
export const isLanguage = (id) => LANGUAGE_SKILLS.includes(id);
// What a kind of work is called (words = t.autopilot: a shorter name for a few skills, "Training" for any sport).
export const workName = (id, words = {}) => (id === TRAIN ? words.train ?? "Training" : words.workNames?.[id] ?? skillById[id]?.name ?? id);

// The sports you do (your picked skills that are training), else a few that anyone can.
export function trainingSkills(player) {
  const mine = (player?.profile?.picked ?? []).filter((s) => ["STR", "AGI"].includes(skillById[s]?.stat));
  return [...new Set(mine.length ? mine : TRAIN_FALLBACK)].slice(0, 8);
}

// What counts as Training today with your injuries (game/injury.js): your own sports that don't use the injured
// part; none of them → a few that don't, for half the minutes; "no sport for now" → none (the board drops it).
// Returns { skills, cut, rest, changed }.
export function trainNow(player, skills = null) {
  const base = skills?.length ? skills : trainingSkills(player);
  const inj = activeInjuries(player);
  if (!inj.length) return { skills: base, cut: 1, rest: false, changed: false };
  const load = injuryLoad(inj);
  if (load.rest) return { skills: [], cut: 0, rest: true, changed: true };
  const ok = (s) => !!skillById[s] && !hurts({ ...(guildQuest(`g:${s}`) ?? {}), skill: s }, load);
  const mine = base.filter(ok);
  if (mine.length) return { skills: mine, cut: 1, rest: false, changed: mine.length < base.length };
  const safe = TRAIN_SAFE.filter(ok);
  return { skills: safe, cut: safe.length ? INJURY_TRAIN : 0, rest: false, changed: true };
}

// The choices in the interview: what matters most right now and your own learning skills first, then the usual ones.
export function workChoices(player) {
  const prio = (player?.priorities ?? []).map((p) => p.skill).filter(Boolean);
  const picked = player?.profile?.picked ?? [];
  const mine = [...prio, ...picked].filter((s) => MIND.has(skillById[s]?.stat) && !NOT_WORK.has(s));
  return [...new Set([...mine, ...CORE])].filter((id) => id === TRAIN || skillById[id]).slice(0, 14);
}

// Starting work for your answers: what each reason asks for, the level's minutes shared out by weight.
export function suggestWork(why = [], level = "steady", player = null, want = null) {
  // Build up: a short meditation (and a little reading for "less phone") are the small wins; the rest is where
  // you're going, as much as Hard.
  if (level === "build") {
    const wins = [{ id: "meditation", min: 10 }, ...(why.includes("phone") ? [{ id: "reading", min: 15 }] : [])];
    const rest = suggestWork(why.filter((x) => x !== "phone"), "hard", player, LEVEL_MIN.build - workTotal(wins));
    const kept = rest.filter((x) => !wins.some((y) => y.id === x.id));
    // A kind that's already a small win: its minutes go to the first other one, so the total stays where you're going.
    const lost = workTotal(rest) - workTotal(kept);
    if (lost && kept.length) kept[0] = { ...kept[0], min: snapMin(kept[0].min + lost) };
    return [...wins, ...kept].slice(0, MAX_WORK);
  }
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
  const total = want ?? LEVEL_MIN[level] ?? LEVEL_MIN.steady;
  const sum = out.reduce((a, x) => a + x.w, 0);
  const least = (id) => (id === "meditation" ? 5 : 10);
  const list = out.slice(0, MAX_WORK).map(({ id, w }) => ({ id, w, min: Math.max(least(id), snapMin((total * w) / sum)) }));
  // Rounding each part to the steps can miss the level (three parts of 120 gave 105): move parts a step at a time,
  // the one that gets closest first (the most important one on a tie), until nothing gets closer.
  for (let guard = 0; guard < 12; guard++) {
    const diff = total - workTotal(list);
    if (!diff) break;
    let best = null;
    for (const x of list) {
      const n = stepMin(x.min, diff > 0 ? 1 : -1);
      if (n === x.min || n < least(x.id)) continue;
      const after = Math.abs(diff - (n - x.min));
      if (after < Math.abs(diff) && (!best || after < best.after || (after === best.after && x.w > best.x.w))) best = { x, n, after };
    }
    if (!best) break;
    best.x.min = best.n;
  }
  return list.map(({ id, min }) => ({ id, min }));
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

// School days start right after school or work (each day from its own last block, apStartHour), unless that leaves
// less than 2 hours before the evening lock on some day (a late shift): then before it.
export function guessSchoolStart(player) {
  const { bed } = dayTimes(player?.profile);
  const lock = Math.min(23.75, (bed < 6 ? 24 : bed) - 1);
  const late = (player?.schedule ?? []).some((b) => (b.days ?? []).length && isWorkBlock(b) && b.end + 0.5 > lock - 2);
  return late ? "morning" : "after";
}
// Free days: an hour after you wake, not before 10:00.
export function guessFreeStart(player) {
  const { wake } = dayTimes(player?.profile);
  return FREE_STARTS.find((h) => h >= Math.max(10, wake + 1)) ?? FREE_STARTS[FREE_STARTS.length - 1];
}
// What the reasons start on: school when your schedule has school (or you picked study or maths), a skill when you
// learn a language or practise something, training when you picked two sports or more (and an injury allows sport). With only work on
// your schedule it's not school: deep work.
export function guessWhy(player) {
  const p = new Set([...(player?.profile?.picked ?? []), ...(player?.priorities ?? []).map((x) => x.skill)]);
  const labels = (player?.schedule ?? []).map((b) => b.label ?? "");
  const school = labels.some((l) => SCHOOL_BLOCK.test(l)) || p.has("study") || p.has("maths");
  const sports = [...p].filter((s) => ["STR", "AGI"].includes(skillById[s]?.stat)).length;
  const out = [];
  if (school) out.push("school");
  // A language, or something you practise (music, coding, chess…: your INT skills that aren't school or reading).
  if ([...p].some((s) => isLanguage(s) || (skillById[s]?.stat === "INT" && !CORE.includes(s) && !NOT_WORK.has(s) && s !== "maths"))) out.push("skill");
  if (sports >= 2 && !trainNow(player).rest) out.push("training");
  if (out.length) return out;
  return labels.some((l) => GOES_BLOCK.test(l)) ? ["skill"] : ["school"];
}
// Work on Saturday or Sunday: weekends count as normal days.
const weekendWork = (player) => (player?.schedule ?? []).some((b) => GOES_BLOCK.test(b.label ?? "") && (b.days ?? []).some((d) => d >= 5));

// The answers the interview starts on, from what the System knows already.
export function defaultAnswers(player = null) {
  const why = guessWhy(player);
  const level = "steady";
  return {
    why, level, work: suggestWork(why, level, player), startSchool: guessSchoolStart(player), startFree: guessFreeStart(player),
    weekend: weekendWork(player) ? "same" : "light",
    strict: "firm", days: 7, start: "tomorrow", apps: "all", after: "evening", evening: 60, ...STRICT_DEFAULTS.firm,
    goal: "", tests: [], block: BLOCK_DEFAULT, dinner: DINNER_DEFAULT,
  };
}

// Choosing a level moves the later answers to what fits it (Locked: no breaks, no ways in, free after the work).
export function withStrict(answers, strict) {
  const d = STRICT_DEFAULTS[strict] ?? STRICT_DEFAULTS.firm;
  const days = strict === "locked" ? Math.min(answers.days ?? 7, LOCKED_MAX_DAYS) : answers.days;
  return { ...answers, strict, ...d, days, ...(strict === "locked" ? { after: "evening" } : {}) };
}

// The steps the interview shows (Locked has no choice about breaks, ways in or free time: they're skipped).
// Running the same plan again: only the goal (a new run, a new goal) and the contract.
export const stepsFor = (answers, again = false) => (again ? ["goal", "sign"] : STEPS.filter((s) => !(answers?.strict === "locked" && ["before", "after", "ways"].includes(s))));

// Normalised answers: what a run keeps (unknown values fall back, Locked forces its limits).
export function cleanPlan(a = {}, player = null) {
  const strict = STRICT.includes(a.strict) ? a.strict : "firm";
  const locked = strict === "locked";
  const days = AP_DAYS.includes(a.days) ? Math.min(a.days, locked ? LOCKED_MAX_DAYS : a.level === "build" ? 66 : 30) : 7;
  return {
    why: (Array.isArray(a.why) ? a.why : []).filter((w) => WHY.includes(w)),
    level: LEVELS.includes(a.level) ? a.level : "steady",
    work: cleanWork(a.work, player),
    startSchool: SCHOOL_STARTS.includes(a.startSchool) ? a.startSchool : "after",
    sessions: true, // long work is planned as sessions (apParts)
    startFree: FREE_STARTS.includes(a.startFree) ? a.startFree : 10,
    weekend: WEEKEND.includes(a.weekend) ? a.weekend : "light",
    strict, days,
    apps: APPS.includes(a.apps) ? a.apps : "all",
    before: locked ? "none" : BEFORE.includes(a.before) ? a.before : "none",
    after: locked ? "evening" : AFTER.includes(a.after) ? a.after : "evening",
    evening: EVENING.includes(a.evening) ? a.evening : 60,
    ways: locked ? [] : [...new Set((a.ways ?? []).filter((w) => WAYS.includes(w)))],
    bad: BAD.includes(a.bad) ? a.bad : "half",
    // Round 3: what you want done, the tests coming up, blocks, dinner, hardest first and a line for each block.
    smart: true,
    goal: cleanText(a.goal, GOAL_MAX),
    tests: cleanTests(a.tests),
    block: BLOCKS.includes(a.block) ? a.block : BLOCK_DEFAULT,
    dinner: a.dinner === null || a.dinner === "none" ? null : DINNERS.includes(a.dinner) ? a.dinner : DINNER_DEFAULT,
  };
}
// One line of your own: trimmed, single spaces, at most `max` characters.
export const cleanText = (v, max) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
// Tests and deadlines: a name and a date each, by date, at most TEST_MAX.
export function cleanTests(list) {
  const out = [];
  for (const x of Array.isArray(list) ? list : []) {
    const name = cleanText(x?.name, TEST_NAME_MAX);
    if (!name || !DATE_RE.test(String(x?.date ?? "")) || Number.isNaN(Date.parse(`${x.date}T12:00:00`))) continue;
    out.push({ name, date: x.date });
  }
  return out.sort((a, b) => a.date.localeCompare(b.date)).slice(0, TEST_MAX);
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
// The day after a missed day ("never miss twice", as the streak): a comeback day gets what a tired day gets, so the
// way back in is small. The last work day before this one decides; a work day without a board counts as missed.
export function apComeback(run, player, date) {
  if (!run?.plan || (BAD_FACTOR[run.plan.bad] ?? 1) === 1) return false;
  let prev = addDays(date, -1);
  while (prev >= run.start && !apWorkDay(run, prev)) prev = addDays(prev, -1);
  if (prev < run.start) return false;
  const mark = run.marks?.[prev] ?? (player?.day?.date === prev ? apMark(run, player.day) : "missed");
  return mark === "missed";
}
// Build up: the step on `date` (0 = week 1), from the weeks before it. Not a build: the last step (all of it).
export function apStep(run, date) {
  const top = BUILD_SHARE.length - 1;
  if (!isBuild(run?.plan) || !date || !run?.start) return top;
  const weeks = Math.max(0, Math.floor(daysBetween(run.start, date) / 7));
  let step = 0;
  for (let k = 0; k < weeks; k++) {
    let work = 0;
    let kept = 0;
    for (let i = 0; i < 7; i++) {
      const d = addDays(run.start, k * 7 + i);
      const m = run.marks?.[d];
      if (!apWorkDay(run, d) || m === "sick" || m === "away") continue;
      work += 1;
      if (m === "kept") kept += 1;
    }
    if (!work) continue;
    if (kept * 7 >= work * 5) step = Math.min(step + 1, top);
    else if (kept * 7 <= work * 2) step = Math.max(step - 1, 0);
  }
  return step;
}
export const buildShare = (w, run, date) => (isBuild(run?.plan) && !smallWin(w) ? BUILD_SHARE[apStep(run, date)] : 1);
// A day of week 1 (the small wins whole, the rest a quarter), for the contract and the work question.
export const buildStart = (work = []) => work.reduce((s, x) => s + (smallWin(x) ? x.min : at5(x.min * BUILD_SHARE[0])), 0);
export function apFactor(run, player, date) {
  let f = 1;
  if (run?.plan?.weekend === "light" && isWeekend(date)) f *= 0.5;
  if (apBadDay(player, date) || apComeback(run, player, date)) f *= BAD_FACTOR[run?.plan?.bad] ?? 1;
  return f;
}
export const isAp = (id) => typeof id === "string" && id.startsWith("ap:");
const at5 = (n) => Math.max(5, Math.round(n / 5) * 5);
// A kind of work's minutes today (all its sessions together).
export const apMinutes = (w, run, player, date) => at5((w?.min ?? 0) * apFactor(run, player, date) * buildShare(w, run, date));
// The quests a plan makes: one per kind of work, or its sessions (`ap:study`, `ap:study~2`, `ap:study~3`). The
// number of sessions comes from the plan, so it's the same every day (a short day makes them shorter). Plans from
// before sessions (no plan.sessions) keep one quest per kind of work.
// date: that day's parts (Build up: fewer blocks while it's small); none: all a run can have (looking up an id).
export function apParts(run, date = null) {
  const split = !!run?.plan?.sessions;
  const parts = (run?.plan?.work ?? []).flatMap((w) => {
    const n = split ? partsOf(date ? (w.min ?? 0) * buildShare(w, run, date) : w.min, run.plan) : 1;
    return Array.from({ length: n }, (_, i) => ({ id: i ? `ap:${w.id}~${i + 1}` : `ap:${w.id}`, w, k: i + 1, n }));
  });
  // Hardest first (plan.smart): the order of the day and of the board. Sessions of one kind of work stay together.
  if (!run?.plan?.smart) return parts;
  return parts.map((p, i) => ({ p, i })).sort((a, b) => demandOf(a.p.w.id) - demandOf(b.p.w.id) || a.i - b.i).map((x) => x.p);
}
// What a kind of work asks of you, for its place in the day: a short meditation as the start, then the hard mind
// work (study, deep work, languages, maths, your INT skills), then training, then reading and the rest.
export function demandOf(id) {
  if (id === "meditation") return 0;
  if (id === TRAIN) return 2;
  if (id === "reading") return 3;
  if (["study", "deepwork", "writing", "maths"].includes(id) || isLanguage(id) || skillById[id]?.stat === "INT") return 1;
  return 3;
}
export const apIds = (run, date = null) => apParts(run, date).map((p) => p.id);
const partOf = (run, id, date = null) => apParts(run, date).find((p) => p.id === id) ?? null;
// One quest's minutes today. Training with an injury that only allows other sports: half (trainNow).
export function apPartMinutes(part, run, player, date) {
  const cut = part.w.id === TRAIN ? trainNow(player, part.w.skills).cut || 1 : 1;
  return at5((apMinutes(part.w, run, player, date) * cut) / part.n);
}

// Your school or work today: busy blocks called school, work, class, a shift… (game/holidays.js GOES_BLOCK), or
// any of 3 hours or more. Climbing at 18:00 doesn't make a day a school day; a day with none is a free day.
const isWorkBlock = (b) => GOES_BLOCK.test(b.label ?? "") || (!b.calendar && b.end - b.start >= 3);
export const workBlocks = (player, date) => busyBlocks(player, date).filter(isWorkBlock);
// Training on your week (a block called Climbing, Football, Gym, Training…, or one of your sports by name): Training
// happens there instead of in your free time. With an injury only a sport it allows counts.
const SPORT_BLOCK = /\b(train|training|gym|sports?|fitness|workout|football|voetbal|soccer|hockey|tennis|padel|climb\w*|boulder\w*|klimmen|swim\w*|zwem\w*|run|running|hardlopen|judo|karate|box|boxing|kickbox\w*|mma|yoga|danc\w*|dansen|basketbal\w*|volleybal\w*|rowing|roeien|cycling|fietsen|wielrennen|athletics|atletiek|crossfit|pilates|ski|skiing|surf|surfing|skate|skating|golf|rugby|handbal\w*|turnen|gymnastics|calisthenics|windsurf\w*|sailing|zeilen|triathlon)\b/i;
export function sportBlocks(player, date, skills = null) {
  const n = trainNow(player, skills);
  if (!n.skills.length) return [];
  const names = n.skills.map((x) => (skillById[x]?.name ?? x).toLowerCase());
  return busyBlocks(player, date).filter((b) => {
    const l = (b.label ?? "").toLowerCase();
    return !!l && (names.some((x) => l.includes(x)) || (!n.changed && SPORT_BLOCK.test(l)));
  });
}
// Does your week have school or work at all (Settings › Your day › Your week)? A holiday doesn't change the answer.
export const hasWorkWeek = (player) => (player?.schedule ?? []).some((b) => (b.days ?? []).length && isWorkBlock(b));
const quarterUp = (h) => Math.ceil(h * 4 - 1e-6) / 4;
// When today's work starts: a free day at your free-day hour; a school day right after its last school or work block
// (+ 30 minutes), before it (30 minutes after you wake) or at your set hour. Never before you're up.
export function apStartHour(run, player, date) {
  const up = dayTimes(player?.profile).wake + 0.5;
  const plan = run?.plan ?? {};
  const work = workBlocks(player, date);
  if (!work.length) return Math.max(plan.startFree ?? 10, up);
  const s = plan.startSchool;
  if (s === "morning") return up;
  if (typeof s === "number") return Math.max(s, up);
  return Math.max(quarterUp(Math.max(...work.map((b) => b.end)) + 0.5), up);
}
// Today's plan: each quest in the first free time that fits it (game/schedule.js freeSlots: not in a busy block, not
// before you're up), from the start hour on, before the gate ends, 15 minutes after the one before. A gap too short
// for the next quest can still take a later, shorter one. When nothing after the start fits, free time earlier in
// the day does (an evening shift: the morning). What doesn't fit at all goes after the rest, with fit: false.
// Training an injury takes off: off, no time.
// Returns { parts: [{ id, wid, k, n, min, at, end, fit, early?, off? }], done, gateEnd, from }.
export function apPlanDay(run, player, date, nowHour = null) {
  const gEnd = gateEnd(run.plan, player?.profile);
  const floor = nowHour ?? 0;
  const from = Math.max(apStartHour(run, player, date), floor);
  // Dinner (plan.smart): its time stays free.
  const dinner = run.plan?.smart && run.plan.dinner != null ? [run.plan.dinner, run.plan.dinner + DINNER_LEN] : null;
  const free = freeSlots(player, date)
    .flatMap((s) => (dinner && s.start < dinner[1] && s.end > dinner[0] ? [{ start: s.start, end: dinner[0] }, { start: dinner[1], end: s.end }] : [s]))
    .map((s) => ({ start: Math.max(s.start, floor), end: Math.min(s.end, gEnd) }));
  const slots = [
    ...free.map((s) => ({ start: Math.max(s.start, from), end: s.end })),
    ...free.map((s) => ({ start: s.start, end: Math.min(s.end, from - 0.25), early: true })),
  ].filter((s) => s.end - s.start >= 0.1);
  // On the quarter hour, never before the free time starts.
  const startIn = (s) => { const q = Math.round(s.start * 4) / 4; return q < s.start - 1e-6 ? q + 0.25 : q; };
  const parts = [];
  const sports = apParts(run, date).some((p) => p.w.id === TRAIN) ? sportBlocks(player, date, run.plan.work.find((w) => w.id === TRAIN)?.skills) : [];
  for (const p of apParts(run, date)) {
    if (p.w.id === TRAIN && !trainNow(player, p.w.skills).skills.length) { parts.push({ id: p.id, wid: p.w.id, k: p.k, n: p.n, min: 0, at: null, end: null, fit: true, off: true }); continue; }
    const min = apPartMinutes(p, run, player, date);
    const need = min / 60;
    // Training on your week that's long enough (80% of it): it goes there, no free time needed.
    const sb = p.w.id === TRAIN ? sports.find((b) => (b.end - b.start) * 60 >= min * COVER - 1e-6) : null;
    if (sb) {
      sports.splice(sports.indexOf(sb), 1);
      parts.push({ id: p.id, wid: p.w.id, k: p.k, n: p.n, min, at: sb.start, end: Math.min(sb.end, sb.start + need), fit: true, block: sb.label });
      continue;
    }
    const slot = slots.find((s) => s.end - startIn(s) >= need - 1e-6);
    const at = slot ? startIn(slot) : null;
    if (slot) slot.start = at + need + 0.25;
    parts.push({ id: p.id, wid: p.w.id, k: p.k, n: p.n, min, at, end: at == null ? null : at + need, fit: !!slot, ...(slot?.early ? { early: true } : {}) });
  }
  // What didn't fit: one after another after everything that did.
  let last = Math.max(from, ...parts.filter((x) => x.fit && !x.off).map((x) => x.end + 0.25));
  for (const x of parts.filter((y) => !y.fit)) {
    x.at = Math.ceil(last * 4 - 1e-6) / 4;
    x.end = x.at + x.min / 60;
    last = x.end + 0.25;
  }
  const on = parts.filter((x) => !x.off);
  const done = on.length ? Math.max(...on.map((x) => x.end)) : from;
  return { parts, done, gateEnd: gEnd, from };
}
// Planned start per work quest (the board's suggestTimes keeps them as the quests' usual hour).
export function apTimes(run, player, date) {
  return Object.fromEntries(apPlanDay(run, player, date).parts.filter((x) => !x.off).map((x) => [x.id, x.at]));
}

// A run that ended today can still have done work on today's board: its log entry keeps enough of the plan to
// show it (players.autopilotLog[].plan).
function pastRunFor(player, id) {
  const log = player?.autopilotLog ?? [];
  for (let i = log.length - 1; i >= 0; i--) if (log[i]?.plan?.work && partOf(log[i], id)) return log[i];
  return null;
}

// The quest for `ap:<work>`. words = t.autopilot (titles).
export function autopilotQuest(id, player, words = {}, date = null) {
  const live = apRun(player);
  const run = (live && partOf(live, id) ? live : null) ?? pastRunFor(player, id);
  if (!run) return null;
  const day = date ?? (player?.day?.date || run.start);
  const part = partOf(run, id, day) ?? partOf(run, id);
  if (!part) return null;
  const w = part.w;
  const minutes = apPartMinutes(part, run, player, day);
  const train = w.id === TRAIN;
  // Training: your sports that an injury allows (none allowed: the full list, and the board takes it off).
  const now = train ? trainNow(player, w.skills) : null;
  const skills = train ? (now.skills.length ? now.skills : w.skills?.length ? w.skills : trainingSkills(player)) : null;
  const skill = train ? skills[0] : w.id;
  const name = workName(w.id, words);
  const fill = (s, v) => Object.entries(v).reduce((acc, [k, x]) => acc.split(`{${k}}`).join(String(x)), String(s ?? ""));
  // The type of the skill's own quest: coins follow its "mountain" (Tune) and the repeat rule like any quest.
  const type = guildQuest(`g:${skill}`)?.type ?? "autopilot";
  const planned = apPlanDay(run, player, day).parts.find((x) => x.id === id);
  const how0 = fill(train ? words.questHowTrain ?? words.questHow ?? "" : words.questHow ?? "", { min: Math.ceil(minutes * COVER) });
  const how1 = train && planned?.block ? `${fill(words.questHowBlock ?? "", { label: planned.block, time: hhmm(planned.at) })} ${how0}`.trim() : how0;
  // What exactly (plan.smart): your own line for it, else the System's pick.
  const focus = run.plan?.smart ? apFocus(run, player, day, part, words) : null;
  const how = focus?.text ? `${focus.text} ${how1}`.trim() : how1;
  return {
    id, type, autopilot: true, stat: train ? "STR" : skillById[w.id]?.stat ?? "INT", difficulty: run.plan.level === "allin" ? "hard" : "normal",
    minutes, skill, ...(skills ? { skills } : {}), at: planned && !planned.off ? planned.at : null,
    ...(part.n > 1 ? { session: part.k, sessions: part.n } : {}),
    ...(train && planned?.block ? { inBlock: planned.block } : {}),
    ...(focus?.text ? { focus: focus.text, focusFrom: focus.src } : {}),
    title: part.n > 1 ? fill(words.questTitleN ?? "{name} {k}/{n} · {min} min", { name, k: part.k, n: part.n, min: minutes }) : fill(words.questTitle ?? "{name} · {min} min", { name, min: minutes }),
    how: train && now?.changed && now.skills.length ? `${how} ${fill(words.questHowInjury ?? "", { list: now.skills.map((s) => skillById[s]?.name ?? s).join(", ") })}`.trim() : how,
    tiny: null,
  };
}

// ---------- What exactly (round 3) ----------

// Study before tests, spread out: the tests still ahead (not today's), each coming back every few days in turn, the
// one tomorrow first as a last review, and a test in 3 days or less every day. n = study blocks today. dayN = the run's
// day (1, 2…), so the turn moves on each day. Returns [{ name, date, days, last }] (at most n; empty without tests).
export function studyFocus(tests, date, n = 1, dayN = 1) {
  const ahead = cleanTests(tests).filter((x) => x.date > date).map((x) => ({ ...x, days: daysBetween(date, x.date) }));
  if (!ahead.length || n < 1) return [];
  const near = ahead.filter((x) => x.days <= 3);
  const rest = ahead.filter((x) => x.days > 3);
  const turn = rest.length ? rest.map((_, i) => rest[(i + dayN - 1) % rest.length]) : [];
  const out = [...near, ...turn].slice(0, n).map((x) => ({ ...x, last: x.days === 1 }));
  // More blocks than subjects: the nearest one again.
  while (out.length < n) out.push({ ...ahead[0], last: ahead[0].days === 1 });
  return out;
}

// What to do in one block today: your own line for that kind of work (run.focus[date][work id], planned the evening
// before or that morning), else the System's pick from what it knows. words = t.autopilot (focus.*).
// Returns { text, src: "you" | "test" | "goal" | "book" | "lang" | "train" | "plain" }.
export function apFocus(run, player, date, part, words = {}) {
  const f = words.focus ?? {};
  const fill = (s, v) => Object.entries(v).reduce((acc, [k, x]) => acc.split(`{${k}}`).join(String(x)), String(s ?? ""));
  const id = part.w.id;
  const mine = cleanText(run?.focus?.[date]?.[id], FOCUS_MAX);
  if (mine) return { text: fill(f.mine ?? "{text}", { text: mine }), src: "you" };
  const dayN = Math.max(1, apDayN(run, date));
  if (id === "study") {
    const blocks = apParts(run).filter((p) => p.w.id === "study").length;
    const pick = studyFocus(run.plan?.tests, date, blocks, dayN)[part.k - 1];
    if (pick) return { text: fill(pick.last ? f.testLast : f.test, { name: pick.name, when: pick.days === 1 ? f.tomorrow ?? "tomorrow" : fill(f.inDays ?? "in {n} days", { n: pick.days }) }), src: "test" };
    return { text: f.study ?? "", src: "plain" };
  }
  if ((id === "deepwork" || id === "writing") && run.plan?.goal) return { text: fill(f.goal, { goal: run.plan.goal }), src: "goal" };
  if (id === "reading") {
    const b = currentBook(player);
    return b ? { text: fill(f.book, { title: b.title }), src: "book" } : { text: f.reading ?? "", src: "plain" };
  }
  if (isLanguage(id)) return { text: fill(f.lang, { name: workName(id, words) }), src: "lang" };
  if (id === TRAIN) {
    const now = trainNow(player, part.w.skills);
    const list = now.skills.length ? now.skills : part.w.skills ?? [];
    // A different one of your sports each day (and each block).
    const s = list.length ? list[(dayN - 1 + part.k - 1) % list.length] : null;
    return s ? { text: fill(f.train, { name: skillById[s]?.name ?? s }), src: "train" } : { text: "", src: "plain" };
  }
  return { text: f[id] ?? f.skill ?? "", src: "plain" };
}

// The minutes you focused on a finished board of the run: the Autopilot work that's done, at that day's length.
export function apDayMinutes(run, board, player, words = {}) {
  if (!run || !board?.date) return 0;
  return (board.mains ?? []).filter((m) => isAp(m.id) && m.done).reduce((sum, m) => sum + (autopilotQuest(m.id, { ...player, autopilot: run }, words, board.date)?.minutes ?? 0), 0);
}
// All of it so far: the days that ended (run.mins) and today's done work.
export function apFocused(run, player, today, board = null, words = {}) {
  const past = Object.entries(run?.mins ?? {}).filter(([d]) => d !== today).reduce((s, [, n]) => s + (Number(n) || 0), 0);
  const now = board?.date === today ? apDayMinutes(run, board, player, words) : 0;
  return { total: past + now, today: now, days: Object.keys(run?.mins ?? {}).filter((d) => d !== today).length + (now ? 1 : 0) };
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
// A run can start today only when today's work still fits before the gate ends (planned from now, in free time).
export function canStartToday(plan, player, now = new Date(), today = null) {
  const date = today ?? `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
  const h = now.getHours() + now.getMinutes() / 60;
  const run = { v: 1, start: date, end: date, days: 1, plan, marks: {} };
  const d = apPlanDay(run, { ...player, lowBattery: null, day: null }, date, h + 0.25);
  return d.parts.some((x) => !x.off) && d.parts.every((x) => x.fit);
}

// The interview's look at the coming days (a week, or two to get past a holiday): each day's plan (no tired days),
// so you can see your free time and what doesn't fit before you sign.
// Returns [{ date, wd (0 = Monday), work, school, parts, off, done, free, gateEnd, short, busy }].
export function apWeek(plan, player, start, n = 7) {
  // Every day kept: a preview has no comeback days.
  const run = { v: 1, start, end: addDays(start, n - 1), days: n, plan, marks: Object.fromEntries(Array.from({ length: n }, (_, i) => [addDays(start, i), "kept"])) };
  const p = { ...player, lowBattery: null, day: null };
  return Array.from({ length: n }, (_, i) => {
    const date = addDays(start, i);
    const wd = (new Date(`${date}T12:00:00`).getDay() + 6) % 7;
    if (!apWorkDay(run, date)) return { date, wd, work: false, school: false, parts: [], done: null, free: null, gateEnd: gateEnd(plan, player?.profile), short: [] };
    const d = apPlanDay(run, p, date);
    return { date, wd, work: true, school: workBlocks(p, date).length > 0, parts: d.parts.filter((x) => !x.off), off: d.parts.filter((x) => x.off), done: d.done, free: Math.max(0, d.gateEnd - d.done), gateEnd: d.gateEnd, short: d.parts.filter((x) => !x.fit), busy: busyBlocks(p, date) };
  });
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
