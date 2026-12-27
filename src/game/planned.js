// "I have something else planned today": an open main quest makes way for your own plan (say what, how long).
// It stays a main quest: done counts like any main (coins by its length, the all-clear, the streak), and when it
// matches a skill or an activity ("Hockey training") it trains that skill too. Free, at most PLAN_MAX a day,
// not in Hard mode. And the other way round: a hard session you logged ("pushed my limit", or a long training)
// can stand in for one open main quest a day (game/didit.js standIn…).
// Pure rules; lib/day.js planInstead / completeQuest(…, { standIn }) write, QuestSheet and DidIt ask.

export const PLAN_MAX = 2; // plans a day
export const PLAN_MINUTES = [15, 30, 45, 60];
export const PLAN_TEXT_MIN = 3;
export const PLAN_TEXT_MAX = 60;
// Quests that can't make way: the phone-free hour you committed to, a "never miss twice" comeback, a plan itself.
// Not for the phone-free hour, a comeback, a plan, or Autopilot work (that's the plan you signed).
const FIXED = (id) => id === "nophone" || id.startsWith("cb:") || id.startsWith("pl:") || id.startsWith("ap:");

export function canPlanInstead(day, questId, { hard = false } = {}) {
  if (hard) return { ok: false, why: "hard" };
  if (!questId || FIXED(questId)) return { ok: false, why: "kind" };
  const m = (day?.mains ?? []).find((x) => x.id === questId);
  if (!m || m.done) return { ok: false, why: "done" };
  if ((day?.planned ?? []).length >= PLAN_MAX) return { ok: false, why: "max" };
  return { ok: true };
}

// What you typed, cleaned: null when it's too short to mean something.
export function cleanPlan({ text, minutes, skill = null, act = null } = {}) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim().slice(0, PLAN_TEXT_MAX);
  if (t.length < PLAN_TEXT_MIN) return null;
  const m = PLAN_MINUTES.includes(Number(minutes)) ? Number(minutes) : 30;
  return { text: t, minutes: m, ...(skill ? { skill } : {}), ...(act ? { act } : {}) };
}

// The board with the plan in the quest's place (same position, so the order of the day stays).
export function withPlan(day, questId, plan, stat, id) {
  return {
    ...day,
    mains: day.mains.map((m) => (m.id === questId && !m.done ? { id: `pl:${id}`, done: false } : m)),
    planned: [...(day.planned ?? []), { id, ...plan, stat: stat ?? "WIL", was: questId }],
  };
}

// The quest for a plan on today's board.
export function plannedQuest(id, day, skillById, how = "") {
  const x = (day?.planned ?? []).find((p) => `pl:${p.id}` === id);
  if (!x) return null;
  const s = x.skill ? skillById[x.skill] : null;
  return {
    id, title: x.text, how, minutes: x.minutes, difficulty: "normal",
    stat: s?.stat ?? x.stat ?? "WIL", type: s ? s.type ?? x.skill : "planned",
    ...(s ? { skill: x.skill } : {}), ...(x.act ? { act: x.act } : {}), planned: true, own: true,
  };
}
