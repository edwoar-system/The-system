// App blocking → "Reset app blocking" (Dec 29, Edward: "a button to reset every rule, so everything is back to how it
// was before, and then I can try again"). Everything you set in App blocking goes; coins, EXP and your streak stay.
// It's the biggest loosening there is, so it can't be a way around what you locked yourself: it follows the master
// switch (Hard mode, a no-way-out rule, "lock my settings"), never ends a lock for free, and goes through your
// commitment (lib/blocking.js resetBlocking). Autopilot's rules and what it set stay while it runs.
import { blockedNow, lockActive, makePlan, rulesAt, unlockActive } from "./blocking";
import { commitOf } from "./commit";

// Why a reset can't happen now: { why: "hard" | "penalty" | "lock" | "noWayOut" | "lockWhile" | "wait", until?, hours? },
// or null when it can.
export function resetBlocked(blocking, profile, { hard = false, now = Date.now() } = {}) {
  const b = blocking ?? {};
  const plan = makePlan(b, profile, now);
  if (lockActive(plan, now) && plan.lockNow.strength !== "free") return { why: plan.lockNow.penalty ? "penalty" : "lock", until: plan.lockNow.until };
  if (hard) return { why: "hard" };
  // Autopilot's own rules stay, so they don't stop you from clearing yours.
  const mine = rulesAt(plan, now).filter(({ rule }) => rule.strength === "none" && rule.auto !== "ap");
  if (mine.length) return { why: "noWayOut", until: Math.max(...mine.map((x) => x.end)) };
  if (b.lockWhile && plan.on && blockedNow(plan, now) && !unlockActive(plan, now)) return { why: "lockWhile", until: blockedNow(plan, now).until };
  const c = commitOf(b);
  if (c.mode === "wait") return { why: "wait", hours: c.hours };
  return null;
}

// Is there anything to reset?
export const RESET_SKIP = ["on", "unlocks", "used", "ruleUnlocks", "bonus", "exempt", "unlock", "shieldTries", "lastLoosen"];
export function anythingSet(blocking) {
  const b = blocking ?? {};
  if ((b.rules ?? []).some((r) => r.auto !== "ap") || (b.lists ?? []).length) return true;
  return Object.entries(b).some(([k, v]) => !RESET_SKIP.includes(k) && k !== "rules" && k !== "lists" && v != null);
}

// The blocking map after the reset: a fresh install's, plus what a running Autopilot put there and a Penalty Zone
// that's still on. `run` = players.autopilot.
export function afterReset(blocking, run = null, now = Date.now()) {
  const b = blocking ?? {};
  const rules = (b.rules ?? []).filter((r) => r.auto === "ap");
  const ids = new Set(rules.map((r) => r.id));
  const set = rules.length ? Object.fromEntries(Object.keys(run?.set ?? {}).filter((k) => b[k] != null).map((k) => [k, b[k]])) : {};
  const exempt = Object.fromEntries(Object.entries(b.exempt ?? {}).filter(([id]) => ids.has(id)));
  return {
    ...set,
    on: rules.length > 0,
    rules,
    ...(Object.keys(exempt).length ? { exempt } : {}),
    ...(b.penaltyLock?.until > now ? { penaltyLock: b.penaltyLock } : {}),
  };
}
// What Autopilot puts back when it ends: after a reset that's "nothing set", not your old settings.
export const savedAfterReset = (run) => (run?.saved ? Object.fromEntries(Object.keys(run.saved).map((k) => [k, null])) : null);
