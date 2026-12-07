// The day check: before a missed deadline opens the Penalty Zone, the System looks three times.
//   1. Same skill: an open main quest whose skill you trained today anyway (a course, "I did something", an extra
//      quest, a gym session, a penalty task) for at least COVER_SHARE of its minutes counts as done.
//   2. A big day: what's still open is excused when the training you did beyond your main quests today is at
//      least EFFORT_FACTOR × the minutes still open, and at least EFFORT_MIN minutes. A day full of real effort
//      isn't punished because the effort went to other things.
//   3. Only then the zone opens, for what's really left, and it shows what was checked.
// Minutes come from players.skills[skill].recent[day] (every way of training writes there). Pure rules;
// lib/penalty.js runs it at the deadline and lib/day.js (coverMains) during the day for check 1.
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
export function freeTraining(day, player, getQuest) {
  const trained = trainedOn(player, day?.date);
  const take = (skill, min) => { if (skill && trained[skill]) trained[skill] = Math.max(0, trained[skill] - (min ?? 0)); };
  for (const m of day?.mains ?? []) {
    if (!m.done) continue;
    if (m.by === "did") { const d = (day.did ?? []).find((x) => x.stood === m.id); if (d) take(d.skill, d.minutes); continue; }
    const q = getQuest(m.id);
    take(q?.skill, q?.minutes);
  }
  return trained;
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
    if (!coverable(m.id, q) || !trained[q.skill]) continue;
    const used = Math.min(q.minutes ?? 0, trained[q.skill]);
    out[m.id] = Math.round(used);
    trained[q.skill] -= used;
  }
  return out;
}

export function dayCheck(day, player, getQuest) {
  const trained = freeTraining(day, player, getQuest);
  const mains = day?.mains ?? [];
  const covered = [];
  const rest = [];
  for (const m of mains) {
    if (m.done) continue;
    const q = getQuest(m.id);
    const need = Math.max(COVER_MIN, Math.round((q?.minutes ?? 0) * COVER_SHARE));
    if (coverable(m.id, q) && (trained[q.skill] ?? 0) >= need) {
      covered.push({ id: m.id, skill: q.skill, min: Math.round(trained[q.skill]) });
      trained[q.skill] = Math.max(0, trained[q.skill] - (q.minutes ?? 0));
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
  return { ...day, mains: (day.mains ?? []).map((m) => (ok.has(m.id) && !m.done ? { ...m, done: true, by: "check" } : m)), dayCheck: { covered: check.covered, excused: check.excused, extra: check.extra } };
}
