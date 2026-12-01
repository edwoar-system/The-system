// Competition mode: a tug of war between two friends. Pure rules; lib/duel.js writes duels/{id}.
//
// Reps duel (push-ups, squats, pull-ups): everyone is measured against their OWN max (their best single set),
// so 40 push-ups for someone whose max is 40 counts the same as 80 for someone whose max is 80.
// An attempt may use as many sets as you like within ATTEMPT_MIN minutes, counted by the camera.
// Lock-in duel: real minutes of locked phone (the same for everyone).
//
// A round goes back and forth: each turn has to beat the last one (by STEP), until someone can't or runs
// out of time; the other one pulls the rope. The bar never has to go past CAP (110% / 3 h): reaching the cap
// is enough, and if both reach it the round is a draw. First to `pulls` wins, or whoever leads when time is up.
//
// duels/{id} = { kind: "reps"|"lockin", ex, a, b, players: [a, b], names, max: { uid: reps }, status: "invited"|"active"|"done"|"declined",
//   turn: uid, bar: number|null (pct or minutes to beat; null = the round's first turn), answerH, pulls, rope: { uid: n },
//   round: n, turns: [{ by, value, pct, sets, at, round, result: "beat"|"fail"|"start"|"timeout"|"draw"|"gaveup" }],
//   dueMs, endsMs, winner, createdAtMs }

export const DUEL_EXERCISES = {
  pushup: { skill: "pushups", word: "push-ups" },
  squat: { skill: "pistol", word: "squats" },
  pullup: { skill: "pullups", word: "pull-ups" },
};
export const ATTEMPT_MIN = 10; // minutes for one reps attempt, any number of sets
export const ANSWER_HOURS = [2, 24, 72];
export const PULLS = [1, 3, 5];
export const DUEL_DAYS = 7;
export const CAP = { reps: 110, lockin: 180 };
export const STEP = { reps: 5, lockin: 10 }; // +5 percentage points; +10% of the minutes (at least 5)
export const LOCKIN_MIN = 15;

// Your max for a duel: the best of what you told the System and what the camera saw. Never lower than either.
export function duelMax(player, ex) {
  const e = DUEL_EXERCISES[ex];
  if (!e) return null;
  const said = Number(player?.maxes?.[e.skill]) || 0;
  const seen = Number(player?.camMax?.[ex]?.n) || 0;
  const best = Math.max(said, seen);
  return best > 0 ? best : null;
}

// Exact (rounding only for display), so a turn never passes with one rep too few.
export const pctOf = (reps, max) => (max ? (reps / max) * 100 : 0);
export const fmtPct = (p) => `${Math.round(p)}%`;

// What the next turn needs: { need (pct or minutes), atCap }.
export function needed(duel) {
  const cap = CAP[duel.kind];
  if (duel.bar == null) return { need: duel.kind === "lockin" ? LOCKIN_MIN : 1, atCap: false, first: true };
  const raw = duel.kind === "lockin" ? Math.max(duel.bar + 5, Math.ceil(duel.bar * (1 + STEP.lockin / 100))) : duel.bar + STEP.reps;
  return { need: Math.min(cap, raw), atCap: raw >= cap, first: false };
}

// Reps you need for that (rounded up, so equal maxes need equal reps).
export const repsNeeded = (needPct, max) => Math.ceil((needPct / 100) * max - 1e-9);

const other = (duel, uid) => (uid === duel.a ? duel.b : duel.a);
const lead = (rope, a, b) => ((rope?.[a] ?? 0) > (rope?.[b] ?? 0) ? a : (rope?.[b] ?? 0) > (rope?.[a] ?? 0) ? b : null);

function endRound(duel, winner, now, turn) {
  const rope = winner ? { ...duel.rope, [winner]: (duel.rope?.[winner] ?? 0) + 1 } : { ...duel.rope };
  const loser = winner ? other(duel, winner) : duel.turn;
  const done = winner && rope[winner] >= duel.pulls;
  return {
    ...duel, rope, turns: [...(duel.turns ?? []), turn],
    bar: null, round: (duel.round ?? 1) + 1,
    // The one who lost the round starts the next one (sets the bar).
    turn: done ? null : loser, dueMs: done ? null : now + duel.answerH * 3600e3,
    status: done ? "done" : "active", winner: done ? winner : null,
  };
}

// A turn: value = reps (reps duel) or minutes (lock-in). Returns the new duel.
export function playTurn(duel, uid, value, now = Date.now(), sets = null) {
  if (duel.status !== "active" || duel.turn !== uid) throw new Error("not-your-turn");
  if (duel.dueMs && now > duel.dueMs) throw new Error("too-late");
  const pct = duel.kind === "reps" ? pctOf(value, duel.max?.[uid]) : value;
  const { need, first } = needed(duel);
  const base = { by: uid, value, pct, at: now, round: duel.round ?? 1, ...(sets ? { sets } : {}) };
  if (first) {
    if (pct <= 0) throw new Error("nothing");
    const bar = Math.min(pct, CAP[duel.kind]);
    return { ...duel, bar, turns: [...(duel.turns ?? []), { ...base, result: "start" }], turn: other(duel, uid), dueMs: now + duel.answerH * 3600e3 };
  }
  if (pct < need) return endRound(duel, other(duel, uid), now, { ...base, result: "fail" });
  // Both reached the cap: nobody can go higher, so the round is a draw.
  if (duel.bar >= CAP[duel.kind] && need >= CAP[duel.kind]) return endRound(duel, null, now, { ...base, result: "draw" });
  return { ...duel, bar: Math.min(pct, CAP[duel.kind]), turns: [...(duel.turns ?? []), { ...base, result: "beat" }], turn: other(duel, uid), dueMs: now + duel.answerH * 3600e3 };
}

export function giveUp(duel, uid, now = Date.now()) {
  if (duel.status !== "active" || duel.turn !== uid) throw new Error("not-your-turn");
  return endRound(duel, other(duel, uid), now, { by: uid, value: 0, pct: 0, at: now, round: duel.round ?? 1, result: "gaveup" });
}

// Missed answers and the end of the duel's time. Anyone may run this; it changes nothing if nothing is due.
export function settle(duel, now = Date.now()) {
  let d = duel;
  for (let i = 0; i < 20 && d.status === "active"; i++) {
    if (d.endsMs && now > d.endsMs) {
      const w = lead(d.rope, d.a, d.b);
      return { ...d, status: "done", winner: w, turn: null, dueMs: null, draw: !w };
    }
    if (d.dueMs && now > d.dueMs) {
      const late = d.turn;
      // The missed turn counts at its deadline, so later deadlines run from there.
      d = endRound(d, other(d, late), d.dueMs, { by: late, value: 0, pct: 0, at: d.dueMs, round: d.round ?? 1, result: "timeout" });
      continue;
    }
    break;
  }
  return d;
}

export function newDuel({ kind, ex, a, b, names, maxA, answerH = 24, pulls = 3, now = Date.now() }) {
  return {
    kind, ex: kind === "reps" ? ex : null, a, b, players: [a, b], names,
    max: kind === "reps" ? { [a]: maxA } : {},
    status: "invited", turn: a, bar: null, answerH, pulls, rope: { [a]: 0, [b]: 0 }, round: 1, turns: [],
    dueMs: null, endsMs: null, winner: null, createdAtMs: now,
  };
}

// The invited friend says yes: the clock starts and the challenger makes the first move.
export function acceptDuel(duel, uid, maxB, now = Date.now()) {
  if (duel.status !== "invited" || uid !== duel.b) throw new Error("not-invited");
  return {
    ...duel, status: "active", max: duel.kind === "reps" ? { ...duel.max, [uid]: maxB } : duel.max,
    turn: duel.a, dueMs: now + duel.answerH * 3600e3, endsMs: now + DUEL_DAYS * 86400e3,
  };
}

// Where the rope is for me: -pulls (lost) … 0 … +pulls (won).
export const ropeFor = (duel, uid) => (duel.rope?.[uid] ?? 0) - (duel.rope?.[other(duel, uid)] ?? 0);
export const opponent = other;

// Rep times (ms) → sets: a pause of SET_GAP or more starts a new set. Returns rep counts per set.
export const SET_GAP = 10000;
export function splitSets(times, gap = SET_GAP) {
  const sets = [];
  let last = null;
  for (const t of times) {
    if (last == null || t - last >= gap) sets.push(0);
    sets[sets.length - 1] += 1;
    last = t;
  }
  return sets;
}
