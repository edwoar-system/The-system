// The day check: before a missed deadline opens the Penalty Zone, the System looks three times.
//   1. Same skill: an open main quest whose skill you trained today anyway (a course, "I did something", an extra
//      quest, a gym session, a penalty task) for at least COVER_SHARE of its minutes counts as done.
//      Or by exercises: the sets you logged today (a gym session, "I did something" with its exercises, quick
//      taps) of exercises that belong to a set-based main (push-ups, pull-ups, legs, core…) count as its sets.
//      Enough of them and the main is done: go climbing, log your pull-ups and hangs, and the pull-up quest
//      ticks itself. Each set counts for one main only.
//   2. A big day: what's still open is excused when the training you did beyond your main quests today is at
//      least EFFORT_FACTOR × the minutes still open, and at least EFFORT_MIN minutes. A day full of real effort
//      isn't punished because the effort went to other things.
//   3. Only then the zone opens, for what's really left, and it shows what was checked.
// Minutes come from players.skills[skill].recent[day] (every way of training writes there). Pure rules;
// lib/penalty.js runs it at the deadline and lib/day.js (coverMains) during the day for check 1.
import { DIFF_SETS, difficultyOf } from "./difficulty";
import { exerciseById } from "./gym";
import { setItemFor } from "./quick";
import { SKILL_FIRST, exFromSaved } from "./routines";
import { dayNum } from "./skills";

export const COVER_SHARE = 0.8;
export const COVER_MIN = 5;
export const EFFORT_FACTOR = 1.5;
export const EFFORT_MIN = 60;
// Habits that log minutes but aren't effort on their own.
const NOT_EFFORT = new Set(["water", "sleep", "light", "posture"]);

// Minutes trained per skill on a day, all ways together.
export function trainedOn(player, dateKey) {
  const d = String(dayNum(dateKey));
  const out = {};
  for (const [skill, e] of Object.entries(player?.skills ?? {})) {
    const m = e?.recent?.[d];
    if (m > 0) out[skill] = m;
  }
  return out;
}

// day: the board; getQuest(id) → quest. Returns { covered: [{ id, skill, min }], excused: [id], left: [id],
// extra (minutes beyond the mains), need (minutes still open) }.
// What's left of today's training once the done mains have taken theirs (a done main put its own minutes in; a
// covered one used its skill's; a stand-in used its session's), per skill.
// A quest that any of several skills can fill (Autopilot's "Training", game/autopilot.js: `skills`), else its own.
const skillsOf = (q) => (Array.isArray(q?.skills) && q.skills.length ? q.skills : q?.skill ? [q.skill] : []);
const haveOf = (trained, q) => skillsOf(q).reduce((a, s) => a + (trained[s] ?? 0), 0);
// Takes up to `min` minutes from the quest's skills, in order. Returns what it took.
function takeFrom(trained, q, min) {
  let left = min ?? 0;
  for (const s of skillsOf(q)) {
    if (left <= 0) break;
    const got = Math.min(left, trained[s] ?? 0);
    if (got > 0) { trained[s] -= got; left -= got; }
  }
  return (min ?? 0) - left;
}

export function freeTraining(day, player, getQuest) {
  const trained = trainedOn(player, day?.date);
  const take = (skill, min, q = null) => { if (q?.skills?.length) { takeFrom(trained, q, min); return; } if (skill && trained[skill]) trained[skill] = Math.max(0, trained[skill] - (min ?? 0)); };
  for (const m of day?.mains ?? []) {
    if (!m.done) continue;
    if (m.by === "did") { const d = (day.did ?? []).find((x) => x.stood === m.id); if (d) take(d.skill, d.minutes); continue; }
    const q = getQuest(m.id);
    // Covered by exercises: its minutes come out of the session that held the sets.
    take(m.via?.from ?? q?.skill, q?.minutes, m.via?.from ? null : q);
  }
  return trained;
}

// ---- Exercises → set-based mains ----
// The category an exercise needs to count for a skill (plus the skill's own list, SKILL_FIRST). Push-ups and
// pull-ups take bodyweight work only: a bench press isn't a push-up session.
const LINK_CAT = { pushups: "push", dips: "push", pullups: "pull", core: "core", stretch: "stretch", mobility: "stretch", pistol: "legs", legs: "legs", grip: "grip", fingers: "grip", balance: "balance" };
const HOME_ONLY = new Set(["pushups", "pullups", "dips"]);
export function exCountsFor(skill, exId) {
  if ((SKILL_FIRST[skill] ?? []).includes(exId)) return true;
  const cat = LINK_CAT[skill];
  const e = exerciseById[exId];
  if (!cat || !e) return false;
  return (e.cat === cat || (e.also ?? []).includes(cat)) && (!HOME_ONLY.has(skill) || e.place === "home");
}

// The sets a quest asks for: your difficulty's sets for push-ups and pull-ups (as the quest window counts),
// otherwise what the title says ("3 sets", "4×20 squats, 3×10 lunges" = 7). null: not a set-based quest.
export function setsNeeded(q, player) {
  if (!q || q.trial) return null;
  if (setItemFor(q)) return DIFF_SETS[difficultyOf(player)] ?? 3;
  const title = q.title ?? "";
  const sets = title.match(/\b(\d+) sets\b/);
  if (sets) return Number(sets[1]);
  const times = [...title.matchAll(/\b(\d+)\s*[×x]\s*\d+/g)].reduce((a, m) => a + Number(m[1]), 0);
  return times || null;
}

// Today's logged sets per exercise, with where they came from: [{ ex, sets, from }]. Gym sessions (gymHist),
// "I did something" with exercises (not one that already stood in for a main), and quick taps as sets of the
// quest's own exercise. Sets an exercise-covered main used are taken off.
export function exercisePool(day, player) {
  const pool = [];
  for (const [id, hist] of Object.entries(player?.gymHist ?? {})) {
    const n = (hist ?? []).filter((h) => h?.d === day?.date).reduce((a, h) => a + (h.s?.length ?? 0), 0);
    if (n) pool.push({ ex: id, sets: n, from: "gym" });
  }
  for (const d of day?.did ?? []) {
    if (!d?.ex || d.stood) continue;
    for (const [id, x] of Object.entries(d.ex)) {
      if (x?.ws) continue; // logged with weights: also in gymHist, counted there
      const n = Math.min(20, exFromSaved(x).sets || 0);
      if (n) pool.push({ ex: id, sets: n, from: d.skill });
    }
  }
  if (player?.quick?.date === day?.date) {
    for (const [item, n] of Object.entries(player.quick.counts ?? {})) {
      if (n > 0 && (item === "pushups" || item === "pullups")) pool.push({ ex: item === "pushups" ? "pushup" : "pullup", sets: n, from: item, quick: true });
    }
  }
  // What exercise-covered mains already used.
  for (const m of day?.mains ?? []) {
    for (const [id, n] of Object.entries(m.done && m.via?.ex ? m.via.ex : {})) {
      let left = n;
      for (const p of pool) { if (left <= 0) break; if (p.ex === id) { const k = Math.min(p.sets, left); p.sets -= k; left -= k; } }
    }
  }
  return pool.filter((p) => p.sets > 0);
}

// Sets of the pool that count for a skill, up to `need`, taken out of the pool: { got, ex: { id: n }, from }.
function takeSets(pool, skill, need, dry = false) {
  let got = 0;
  const ex = {};
  const fromSets = {};
  for (const p of pool) {
    if (got >= need) break;
    if (!exCountsFor(skill, p.ex) && !(p.quick && p.from === skill)) continue;
    const k = Math.min(p.sets, need - got);
    if (!dry) p.sets -= k;
    got += k;
    ex[p.ex] = (ex[p.ex] ?? 0) + k;
    if (!p.quick) fromSets[p.from] = (fromSets[p.from] ?? 0) + k;
  }
  const from = Object.entries(fromSets).sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
  return { got, ex, from };
}

// Open set-based mains and how many of their sets your logged exercises did: { questId: { a, b } } (the board).
export function exProgress(day, player, getQuest) {
  const pool = exercisePool(day, player);
  const out = {};
  for (const m of day?.mains ?? []) {
    if (m.done) continue;
    const q = getQuest(m.id);
    const need = coverable(m.id, q) ? setsNeeded(q, player) : null;
    if (!need) continue;
    const t = takeSets(pool, q.skill, need);
    if (t.got) out[m.id] = { a: t.got, b: need };
  }
  return out;
}

// Quests that can be covered by training (not habits with their own counters, not the phone-free hour).
const coverable = (id, q) => !!q?.skill && id !== "nophone" && !NOT_EFFORT.has(q.skill) && !q.trial;

// Open mains, partly done by training of their skill today: { questId: minutes } (for the board's bars).
export function partProgress(day, player, getQuest) {
  const trained = freeTraining(day, player, getQuest);
  const out = {};
  for (const m of day?.mains ?? []) {
    if (m.done) continue;
    const q = getQuest(m.id);
    if (!coverable(m.id, q) || !haveOf(trained, q)) continue;
    const used = takeFrom(trained, q, Math.min(q.minutes ?? 0, haveOf(trained, q)));
    out[m.id] = Math.round(used);
  }
  return out;
}

export function dayCheck(day, player, getQuest) {
  const trained = freeTraining(day, player, getQuest);
  const mains = day?.mains ?? [];
  const pool = exercisePool(day, player);
  const covered = [];
  const rest = [];
  for (const m of mains) {
    if (m.done) continue;
    const q = getQuest(m.id);
    const need = Math.max(COVER_MIN, Math.round((q?.minutes ?? 0) * COVER_SHARE));
    const sets = coverable(m.id, q) ? setsNeeded(q, player) : null;
    if (coverable(m.id, q) && haveOf(trained, q) >= need) {
      covered.push({ id: m.id, skill: q.skill, min: Math.round(haveOf(trained, q)) });
      takeFrom(trained, q, q.minutes ?? 0);
    } else if (sets && takeSets(pool, q.skill, sets, true).got >= sets) {
      const t = takeSets(pool, q.skill, sets);
      const via = { ex: t.ex, ...(t.from ? { from: t.from } : {}) };
      covered.push({ id: m.id, skill: q.skill, sets, via });
      if (t.from && trained[t.from]) trained[t.from] = Math.max(0, trained[t.from] - (q.minutes ?? 0));
    } else rest.push({ id: m.id, min: q?.minutes ?? 15 });
  }
  const extra = Math.round(Object.entries(trained).filter(([s]) => !NOT_EFFORT.has(s)).reduce((a, [, v]) => a + v, 0));
  const need = rest.reduce((a, r) => a + r.min, 0);
  // The phone-free hour is a promise, not effort: training can't excuse it.
  const excusable = rest.length && !rest.some((r) => r.id === "nophone") && extra >= Math.max(EFFORT_MIN, EFFORT_FACTOR * need);
  return { covered, excused: excusable ? rest.map((r) => r.id) : [], left: excusable ? [] : rest.map((r) => r.id), extra, need };
}

// The board after the check: covered and excused mains done (`by: "check"`, no coins: the training already counted).
export function applyCheck(day, check) {
  const ok = new Set([...check.covered.map((c) => c.id), ...check.excused]);
  const via = Object.fromEntries(check.covered.filter((c) => c.via).map((c) => [c.id, c.via]));
  return { ...day, mains: (day.mains ?? []).map((m) => (ok.has(m.id) && !m.done ? { ...m, done: true, by: "check", ...(via[m.id] ? { via: via[m.id] } : {}) } : m)), dayCheck: { covered: check.covered, excused: check.excused, extra: check.extra } };
}
