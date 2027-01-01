// Your activity plan: how often you do things now, how often you want to, and a weekly target that climbs
// towards that step by step. Pure rules.
//
// profile.activity = { fit, sport: { now, want, min }, read: { now, want }, mind: { now, want } } (days a week)
// players.actWeek = { key: Monday, days: { sport: [dates], read: [...], mind: [...] } }  (this week, written by completeQuest)
// players.actHist = [{ key, sport, read, mind }]  (days done in past weeks, newest last, at most HIST_MAX)
//
// The formula (Goldilocks, like a coach): week 1 = what you do now + 1 (at least 1). Every week after:
//   reached the target       → +1 day (never above what you want)
//   half or more of it       → same target again
//   less than half           → 1 day less (never below what you did at the start, and at least 1)
// So nobody jumps from 0 to 6 days, and a bad week doesn't throw you back to zero.
import { INTERESTS } from "./profile";

export const AREAS = ["sport", "read", "mind"];
export const HIST_MAX = 12;
export const FIT = ["start", "some", "fit", "very"];
export const SESSION_MIN = [15, 30, 45, 60, 90];

const group = (id) => INTERESTS.find((g) => g.id === id)?.skills ?? [];
// Which skills count for each area. A day counts when you did at least one of them.
export const AREA_SKILLS = {
  sport: [...new Set([...group("strength"), ...group("climbing"), ...group("endurance"), ...group("sport"), "yoga", "stretch", "dance", "hike", "planche", "frontlever"])],
  read: ["reading", "philosophy", "docu"],
  mind: ["meditation", "breath", "journal", "gratitude", "silent"],
};
export const areaOf = (skill) => AREAS.find((a) => AREA_SKILLS[a].includes(skill)) ?? null;

export function mondayOf(dateKey) {
  const d = new Date(`${dateKey}T12:00:00`);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const plan = (profile, area) => profile?.activity?.[area] ?? null;
export const hasPlan = (profile, area) => { const p = plan(profile, area); return !!p && p.want != null && p.now != null; };

// The target for each week, from the start through the weeks in hist, and this week's target last.
// sickLog: weeks with 2+ sick days keep the same target (being ill never lowers it).
export function targets(profile, area, hist = [], sickLog = []) {
  const p = plan(profile, area);
  if (!p || p.want == null || p.now == null) return [];
  const want = Math.max(0, Math.min(7, p.want));
  const floor = Math.max(1, Math.min(p.now, want));
  let t = Math.min(want, Math.max(1, p.now + (want > p.now ? 1 : 0)));
  if (want <= p.now) t = want; // already there (or wants less): just keep it up
  const out = [];
  const startKey = p.since ?? null;
  for (const h of hist) {
    if (startKey && h.key < startKey) continue; // weeks before the plan was made don't count
    out.push(t);
    const done = h[area] ?? 0;
    const sickDays = sickLog.filter((d) => d >= h.key && d <= nextMonday(h.key)).length;
    if (sickDays >= 2 && done < t) continue;
    if (done >= t) t = Math.min(want, t + 1);
    else if (done < t / 2) t = Math.max(floor, t - 1);
  }
  out.push(t);
  return out;
}

export const weekTarget = (profile, area, hist, sickLog = []) => targets(profile, area, hist, sickLog).at(-1) ?? null;

// This week so far for one area: { target, done, want, left (days left incl. today), behind }.
export function weekState(player, area, today) {
  if (!hasPlan(player?.profile, area)) return null;
  const key = mondayOf(today);
  const week = player.actWeek?.key === key ? player.actWeek : null;
  const days = (week?.days?.[area] ?? []).filter((d) => d >= key); // (weeks from before Jan 1 2027 can hold older days)
  const done = days.length;
  const target = weekTarget(player.profile, area, player.actHist ?? [], player.sickLog ?? []);
  const dow = (new Date(`${today}T12:00:00`).getDay() + 6) % 7; // 0 = Monday
  const left = 7 - dow;
  const doneToday = days.includes(today);
  const need = Math.max(0, target - done);
  // Behind = you need a day today to still make it (days left, not counting today if it's already done).
  const behind = need > 0 && need >= left - (doneToday ? 1 : 0);
  return { target, done, want: plan(player.profile, area).want, left, need, behind, doneToday, days };
}

// completeQuest: record today for the quest's area, rolling over to a new week when needed.
// Returns the fields to write, or null when nothing changes.
export function recordActivity(player, skill, today) {
  const area = areaOf(skill);
  if (!area) return null;
  const key = mondayOf(today);
  let hist = player.actHist ?? [];
  let week = player.actWeek;
  if (week?.key && week.key !== key) {
    // A new week: last week goes into the history (with 0 for an area you didn't do).
    hist = [...hist, { key: week.key, ...Object.fromEntries(AREAS.map((a) => [a, (week.days?.[a] ?? []).filter((d) => d >= week.key).length])) }].slice(-HIST_MAX);
    // Whole weeks with nothing at all in between count as 0 too.
    let k = nextMonday(week.key);
    while (k < key && hist.length < HIST_MAX * 4) { hist = [...hist, { key: k, sport: 0, read: 0, mind: 0 }].slice(-HIST_MAX); k = nextMonday(k); }
    week = null;
  }
  // Every area in it: a merge write keeps what isn't named, so a new week used to start with last week's reading days.
  const days = { ...Object.fromEntries(AREAS.map((a) => [a, []])), ...(week?.days ?? {}) };
  if ((days[area] ?? []).includes(today)) return hist === (player.actHist ?? []) ? null : { actHist: hist, actWeek: { key, days } };
  days[area] = [...(days[area] ?? []), today];
  return { actWeek: { key, days }, ...(hist !== (player.actHist ?? []) ? { actHist: hist } : {}) };
}

function nextMonday(key) {
  const d = new Date(`${key}T12:00:00`);
  d.setDate(d.getDate() + 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Weeks until you reach what you want if every week goes well.
export function weeksToGoal(profile, area, hist) {
  const p = plan(profile, area);
  const t = weekTarget(profile, area, hist);
  return p && t != null ? Math.max(0, p.want - t) : null;
}

// Skills to push on the board when an area is behind this week (the board picks them more often).
export function behindSkills(player, today) {
  const out = [];
  if (player?.sick?.since) return out; // sick: no pushing
  for (const a of AREAS) if (weekState(player, a, today)?.behind) out.push(...AREA_SKILLS[a]);
  return out;
}
