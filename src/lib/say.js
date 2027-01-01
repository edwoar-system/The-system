// Saves what you typed in one line (game/say.js): one thing after the other, each the way its own screen saves it.
import { completeQuest, currentDay, getQuest, logYesterday } from "./day";
import { quickLog } from "./quick";
import { logSleep } from "./habits";
import { addTodo } from "./todos";
import { saveGymSets } from "./gym";
import { didId, openQuestFor, sameSize } from "../game/didit";
import { exerciseById } from "../game/gym";
import { exSaved, savedSets, setsMuscles } from "../game/routines";

// The open quest on today's board this one is good for (the same skill, and long enough). tick: it's about as long as
// that quest, so the quest itself is done. Longer is logged as what it was, and the day check ticks the quest
// (game/dayCheck.js), so no minute gets lost.
export function questFor(uid, player, x) {
  if (x.kind !== "did" || x.level === "play" || x.ex) return null;
  const look = (id) => getQuest(id, player);
  const open = openQuestFor(currentDay(player, uid), x.skill, look);
  const q = open ? look(open.id) : null;
  return q && x.minutes >= (q.minutes ?? 0) * 0.8 ? { ...open, tick: sameSize(q, x.minutes) } : null;
}

async function logDid(uid, player, x, used) {
  const id = didId(x.skill, x.level, x.minutes, x.act);
  const open = questFor(uid, player, x);
  if (open?.tick && !used.has(open.id)) {
    used.add(open.id);
    try { return { id: open.id, r: await completeQuest(uid, open.id, open.slot) }; } catch (e) { if (e?.message !== "already-done") throw e; }
  }
  const sets = x.ex ? Object.fromEntries(Object.entries(x.ex).map(([k, v]) => [k, exSaved(v, exerciseById[k]?.reps ?? 10)])) : null;
  const gym = sets ? { ex: sets, gym: { muscles: setsMuscles(Object.fromEntries(Object.entries(x.ex).map(([k, v]) => [k, v.sets]))), minutes: x.minutes } } : {};
  const r = await completeQuest(uid, id, "did", null, { ...gym, ...(x.own ? { own: x.own } : {}) });
  // Sets with weights also go to the gym history, like in "I did something".
  const heavy = Object.entries(sets ?? {}).filter(([, v]) => v.ws).map(([k, v]) => ({ id: k, sets: savedSets(v).filter((z) => z.r > 0) })).filter((v) => v.sets.length);
  if (heavy.length) saveGymSets(uid, player, heavy, {}, false).catch(() => {});
  return { id, r };
}

// Returns { done: [{ id, r, x }] (x = what you typed), late: [result], drinks, todos, slept, failed: [item] }. One that fails doesn't stop
// the rest: it comes back in failed.
export async function logSaid(uid, player, { late = false, items }) {
  const out = { done: [], late: [], drinks: 0, todos: [], slept: null, failed: [] };
  const used = new Set();
  const lastDrink = items.filter((x) => x.kind === "drink").at(-1);
  for (const x of items) {
    try {
      if (x.kind === "did" && late) out.late.push(await logYesterday(uid, didId(x.skill, x.level, x.minutes, x.act), x.own ? { own: x.own } : {}));
      else if (x.kind === "did") out.done.push({ ...(await logDid(uid, player, x, used)), x });
      else if (x.kind === "drink") {
        // Only the last glass shows the water window, and not when a quest window comes after it.
        for (let i = 0; i < x.n; i++) {
          const quiet = !(x === lastDrink && i === x.n - 1 && !items.some((y) => y.kind === "did"));
          const r = await quickLog(uid, "water", null, { drink: x.drink, quiet, at: x.at });
          out.drinks += 1;
          if (r.completed) out.done.push({ id: r.completedQuest, r: r.completed });
        }
      } else if (x.kind === "sleep") { await logSleep(uid, x.bed, x.wake); out.slept = x; }
      else if (x.kind === "todo") { await addTodo(uid, x.title, x.date); out.todos.push(x); }
    } catch (e) { out.failed.push({ ...x, why: e?.message }); }
  }
  return out;
}
