// The gym section around the split (game/gym.js): equipment and muscle filters for the exercise bank, your own
// workouts, progression (when to add weight), deloads, swaps for what's stuck, and a weekly challenge.
// Pure rules; lib/gym.js stores, components/GymHub.js + GymSession.js show.
//
// players.gymHist[exId] = [{ d: "YYYY-MM-DD", s: [{ w, r }] }]   last HIST_MAX sessions of that exercise
// players.gymWeek = { key: Monday, n: sessions, sets, vol: kg moved, prs, groups: [regions] }
// players.gymWeeks = [Monday keys with a session] (last 16) · players.gym.deloadAt = Monday key of the last deload
// players.workouts = [{ id, name, ex: [{ id, sets, reps }] }]  (your own named workouts, max MAX_WORKOUTS)
// players.gym.weekly = { key, claimed } (this week's challenge reward taken)
import { EXERCISES, exerciseById } from "./gym";
import { muscleById } from "./muscles";

export const HIST_MAX = 6;
export const MAX_WORKOUTS = 20;
export const EQUIP = ["free", "machine", "cable", "body", "band"];
export const DELOAD_AFTER = 6; // weeks of training before a lighter week is suggested
export const DELOAD_LOAD = 0.6; // deload: about 60% of the weight
export const DELOAD_SETS = 2;
export const WEEKLY_COINS = 30;
export const WEEKLY_XP = 50;

const MACHINE = /machine|leg press|leg curl|leg extension|pulldown|pec deck|hack squat|smith/i;
// Equipment of an exercise: its own `equip`, or worked out from the name.
export function equipOf(e) {
  if (!e) return "free";
  if (e.equip) return e.equip;
  if (e.bw || e.place === "home" || e.cat === "stretch" || e.cat === "skill") return "body";
  if (/band/i.test(e.name)) return "band";
  if (/cable|face pull|woodchop|pushdown|crunch/i.test(e.name) && !/hanging|reverse crunch/i.test(e.name)) return /machine/i.test(e.name) ? "machine" : "cable";
  if (MACHINE.test(e.name) || /adductor|abductor|seated calf/i.test(e.name)) return "machine";
  return "free";
}
// The body region an exercise works most (shoulders, chest, arms, core, back, legs).
export function regionOf(e) {
  const [top] = Object.entries(e?.muscles ?? {}).sort((a, b) => b[1] - a[1]);
  return (top && muscleById[top[0]]?.region) ?? "core";
}
export const mainMuscleIds = (e) => Object.entries(e?.muscles ?? {}).filter(([, k]) => k >= 0.9).map(([m]) => m);

// The exercise bank: search text, a region and an equipment (null = all). A to Z.
export function searchBank({ q = "", region = null, equip = null, muscle = null } = {}) {
  const words = String(q).trim().toLowerCase().split(/\s+/).filter(Boolean);
  return EXERCISES.filter((e) => {
    if (region && regionOf(e) !== region) return false;
    if (equip && equipOf(e) !== equip) return false;
    if (muscle && !(e.muscles?.[muscle] >= 0.5)) return false;
    if (!words.length) return true;
    const hay = `${e.name} ${Object.keys(e.muscles ?? {}).map((m) => muscleById[m]?.name ?? "").join(" ")} ${e.cat ?? ""}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

// ---- Progression ----
const topOf = (sets) => (sets ?? []).reduce((b, x) => (!b || (x.w ?? 0) > (b.w ?? 0) || ((x.w ?? 0) === (b.w ?? 0) && (x.r ?? 0) > (b.r ?? 0)) ? x : b), null);
const BIG_LEGS = new Set(["squat", "frontSquat", "deadlift", "rdl", "legPress", "hackSquat", "smithSquat", "sumoDeadlift", "trapBar", "hipThrust", "rackPull"]);
export const stepFor = (id) => (BIG_LEGS.has(id) ? 5 : 2.5);

// What to aim for today, from the last sessions of this exercise:
//   { kind: "add", w } every set hit the target twice in a row → more weight (bodyweight: +1 rep)
//   { kind: "same" }   keep going until you hit it
//   { kind: "stuck", alt } no better top set in the last 4 → try a swap
//   null               no history yet
export function suggestNext(id, hist, target) {
  const h = (hist ?? []).filter((x) => x?.s?.length);
  if (!h.length) return null;
  const ex = exerciseById[id];
  const reps = target?.reps ?? ex?.reps ?? 8;
  const hit = (x) => x.s.length >= (target?.sets ?? 1) && x.s.every((y) => (y.r ?? 0) >= reps);
  const last = h[h.length - 1];
  const top = topOf(last.s);
  if (h.length >= 2 && hit(h[h.length - 1]) && hit(h[h.length - 2])) {
    if (ex?.bw && !(top?.w > 0)) return { kind: "add", reps: reps + 1 };
    return { kind: "add", w: Math.round(((top?.w ?? 0) + stepFor(id)) * 10) / 10 };
  }
  if (h.length >= 4) {
    const score = (x) => { const t = topOf(x.s); return (t?.w ?? 0) * (1 + (t?.r ?? 0) / 30); };
    const recent = h.slice(-4).map(score);
    if (Math.max(...recent.slice(1)) <= recent[0]) return { kind: "stuck", alt: swapFor(id) };
  }
  return { kind: "same", w: top?.w ?? 0 };
}
// A swap: another exercise for the same main muscle and region, preferably other equipment.
export function swapFor(id, avoid = []) {
  const e = exerciseById[id];
  if (!e) return null;
  const main = mainMuscleIds(e);
  const pool = EXERCISES.filter((x) => x.id !== id && !avoid.includes(x.id) && x.cat !== "stretch" && regionOf(x) === regionOf(e) && mainMuscleIds(x).some((m) => main.includes(m)));
  pool.sort((a, b) => (equipOf(a) === equipOf(e) ? 1 : 0) - (equipOf(b) === equipOf(e) ? 1 : 0) || a.name.localeCompare(b.name));
  return pool[0]?.id ?? null;
}

// ---- Your first weeks in the gym ----
// Never logged a workout here: no totals of zero, no weekly challenge yet.
export const newToGym = (player) => !(player?.gymWeeks ?? []).length;
// The first two weeks go easy: two sets of each exercise instead of the whole plan (21 sets on day one leaves you too sore
// to come back; ACSM 2026: two or three sets are enough, turning up again is what counts). Not when you say you're fit.
export const FIRST_WEEKS = 2;
export const FIRST_SETS = 2;
export function firstWeeks(player, today) {
  if (["fit", "very"].includes(player?.profile?.activity?.fit)) return false;
  return (player?.gymWeeks ?? []).filter((k) => k < mondayOf(today)).length < FIRST_WEEKS;
}
// A first weight, when there's no "last time" yet: the empty bar is 20 kg. Anything else depends too much on you (null).
const BARBELL = new Set(["bench", "squat", "row", "ohp", "frontSquat", "rdl", "hipThrust", "declineBench", "closeGrip", "goodMorning"]);
export const startWeight = (id) => (BARBELL.has(id) && exerciseById[id] ? 20 : null);
// The plan that fits: gym or home, how many days you want to move, and how used to it you are.
export function splitForYou(player, place = "gym") {
  const a = player?.profile?.activity ?? {};
  const days = Math.max(2, Math.min(6, a.sport?.want ?? 3));
  const used = ["fit", "very"].includes(a.fit);
  const id = place === "home" ? (used && days >= 3 ? "homePPL" : "homeFull") : !used || days <= 3 ? "fullBody" : days === 4 ? "upperLower" : "ppl";
  return { id, days: !used || id === "fullBody" || place === "home" ? Math.min(3, days) : days, used };
}
// Gym days spread over the week (0 = Monday): never two in a row when there's room.
export const spreadDays = (n) => ({ 1: [0], 2: [0, 3], 3: [0, 2, 4], 4: [0, 1, 3, 4], 5: [0, 1, 2, 4, 5], 6: [0, 1, 2, 3, 4, 5] })[n] ?? [0, 2, 4];

// ---- Weeks, deloads ----
export function mondayOf(dateKey) {
  const d = new Date(`${dateKey}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// Weeks trained since the last deload: a lighter week is due after DELOAD_AFTER of them.
export function deloadDue(player, today) {
  const since = player?.gym?.deloadAt ?? "";
  const weeks = (player?.gymWeeks ?? []).filter((k) => k > since && k < mondayOf(today));
  return weeks.length >= DELOAD_AFTER;
}
export const deloadNow = (player, today) => player?.gym?.deloadAt === mondayOf(today);
// The Monday of the week before (YYYY-MM-DD).
export function weekBefore(today) {
  const d = new Date(`${mondayOf(today)}T12:00:00`);
  d.setDate(d.getDate() - 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}
// The last n Mondays up to this week's (oldest first), each with whether you trained that week.
export function lastWeeks(player, today, n = 8) {
  const trained = new Set(player?.gymWeeks ?? []);
  const d = new Date(`${mondayOf(today)}T12:00:00`);
  const out = [];
  for (let i = 0; i < n; i++) {
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    out.unshift({ key, trained: trained.has(key), now: i === 0 });
    d.setDate(d.getDate() - 7);
  }
  return out;
}

// Sports logged without details ("I did something" with the activity picked): a practice or a match.
export const SPORT_ACTS = ["run", "ride", "swam", "climbed", "footballed", "hockey", "hockeymatch", "tennised", "padel", "basket", "volleyball", "boxed", "martial", "golfed", "danceclass"];

// After a session: the new history, this week's totals and the trained weeks (pure).
// session = false: sets logged from "I did something" (they add to the week's sets and volume, not a session).
export function afterSession(player, done, dateKey, prs = 0, session = true) {
  const hist = { ...(player?.gymHist ?? {}) };
  done.forEach((e) => { hist[e.id] = [...(hist[e.id] ?? []), { d: dateKey, s: e.sets.map((x) => ({ w: x.w ?? 0, r: x.r ?? 0 })) }].slice(-HIST_MAX); });
  const key = mondayOf(dateKey);
  const w = player?.gymWeek?.key === key ? player.gymWeek : { key, n: 0, sets: 0, vol: 0, prs: 0, groups: [] };
  const sets = done.reduce((n, e) => n + e.sets.length, 0);
  const vol = done.reduce((n, e) => n + e.sets.reduce((m, x) => m + (x.w ?? 0) * (x.r ?? 0), 0), 0);
  const groups = [...new Set([...(w.groups ?? []), ...done.map((e) => regionOf(exerciseById[e.id]))])];
  const week = { key, n: (w.n ?? 0) + (session ? 1 : 0), sets: (w.sets ?? 0) + sets, vol: Math.round((w.vol ?? 0) + vol), prs: (w.prs ?? 0) + prs, groups };
  const weeks = [...new Set([...(player?.gymWeeks ?? []), key])].sort().slice(-16);
  return { gymHist: hist, gymWeek: week, gymWeeks: weeks };
}

// ---- Weekly challenge: one a week, the same one for everyone that week, as big as your own weeks ----
// (40 sets or 10,000 kg was the same for someone's first week as for their hundredth.)
const perWeek = (p) => Math.max(1, Math.min(6, (p?.gym?.mode === "free" ? p.gym.perWeek : p?.gym?.weekdays?.length) || p?.gym?.perWeek || 3));
// What you lifted in the week before, from the last sessions of every exercise.
function volumeBefore(p, today) {
  const key = weekBefore(today);
  const end = mondayOf(today);
  return Object.values(p?.gymHist ?? {}).flat().filter((h) => h?.d >= key && h.d < end).reduce((n, h) => n + (h.s ?? []).reduce((m, x) => m + (x.w ?? 0) * (x.r ?? 0), 0), 0);
}
export const WEEKLY = [
  { id: "sessions", goal: (p) => Math.max(2, Math.min(5, perWeek(p))), value: (w) => w.n ?? 0 },
  { id: "sets", goal: (p) => Math.max(15, Math.min(60, Math.round((perWeek(p) * 12) / 5) * 5)), value: (w) => w.sets ?? 0 },
  { id: "volume", goal: (p, today) => { const was = volumeBefore(p, today); return was ? Math.ceil((was * 1.02) / 250) * 250 : 4000; }, value: (w) => w.vol ?? 0 },
  { id: "pr", goal: () => 1, value: (w) => w.prs ?? 0 },
  { id: "groups", goal: () => 5, value: (w) => (w.groups ?? []).length },
];
const hash = (s) => { let h = 0; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
export function weeklyChallenge(player, today) {
  const key = mondayOf(today);
  // In your first two weeks: just come twice (once when the week is nearly over). A record needs something to beat.
  const picked = WEEKLY[hash(key) % WEEKLY.length];
  const early = (player?.gymWeeks ?? []).filter((k) => k < key).length < FIRST_WEEKS;
  const c = early || (picked.id === "pr" && !Object.keys(player?.gymBest ?? {}).length) ? WEEKLY[0] : picked;
  const week = player?.gymWeek?.key === key ? player.gymWeek : {};
  const late = (new Date(`${today}T12:00:00`).getDay() + 6) % 7 >= 4;
  const goal = early ? (late && (player?.gymWeeks ?? []).every((k) => k >= key) ? 1 : 2) : c.goal(player, today);
  const value = c.value(week);
  return { key, id: c.id, goal, value: Math.min(value, goal), done: value >= goal, claimed: player?.gym?.weekly?.key === key && !!player.gym.weekly.claimed };
}

// ---- Your own workouts ----
export function makeWorkout(name, ids = []) {
  return { id: `w${Date.now().toString(36)}`, name: String(name).trim().slice(0, 40) || "Workout", ex: ids.filter((id) => exerciseById[id]).map((id) => ({ id, sets: exerciseById[id].sets ?? 3, reps: exerciseById[id].reps ?? 10 })) };
}

// A split from scratch: your own days and names.
export const emptySplit = (weekdays = [0, 2, 4], firstName = "Day 1") => ({ template: "own", days: [{ name: firstName, ex: [] }], weekdays, log: "sets", next: 0 });
