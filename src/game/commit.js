// Commitment (App blocking): once you set it, loosening your own blocking can't happen on a whim.
// Tightening is always instant. Loosening (a rule off, removed, weaker, fewer days, other times, blocking off,
// cheaper or looser limits, more always-allowed apps, a weaker commitment) goes through the commitment:
//   timer — before you can loosen anything, wait `seconds` with the screen open; then 5 minutes to make changes
//   wait  — the change is queued and happens after `hours` (cancel any time)
//   coins — the change costs `coins` coins
//   once  — one change per `days` days
// blocking.commit = { mode, hours, coins, days }; blocking.lastLoosen = ms;
// blocking.pending = [{ id, at, kind: rule (ruleId, rule|null) | set (patch) }]
import { DEFAULT_LIMITS, RANK, limitsLooser } from "./blocking";
import { allowLooser } from "./allowance";

export const COMMIT_MODES = ["off", "timer", "wait", "coins", "once"];
export const COMMIT_DEFAULTS = { seconds: 60, hours: 24, coins: 50, days: 7 };
export const COMMIT_CHOICES = { seconds: [30, 60, 180, 600], hours: [1, 12, 24, 48, 72], coins: [25, 50, 100, 200], days: [3, 7, 14, 30] };
export const COMMIT_KEY = { timer: "seconds", wait: "hours", coins: "coins", once: "days" };
export const EDIT_OPEN_MIN = 5; // after the timer: this long to make your changes
export const GRACE_MIN = 10; // a commitment you just set can be changed freely for this long (a mis-tap)
export const LIMIT_KEYS = ["price", "maxUnlocks", "unlockMax", "pause", "surge", "peak", "deal", "earn", "read", "adult"];

export const commitOf = (b) => ({ mode: "off", ...COMMIT_DEFAULTS, ...(b?.commit ?? {}) });
export const committed = (b) => commitOf(b).mode !== "off";

// Is the new version of a rule looser than the old one? (null = removed)
export function ruleLooser(o, n) {
  if (!o || !o.on) return false; // a rule that was off can be changed freely
  if (!n || !n.on) return true;
  if (RANK[n.strength] < RANK[o.strength]) return true;
  if ((n.price ?? 0) < (o.price ?? 0) || (n.rise ?? 0) < (o.rise ?? 0)) return true; // cheaper to unlock
  if (allowLooser(o, n)) return true; // more free opens, a free cycle, the cap later or gone
  if ((o.sites ?? []).some((d) => !(n.sites ?? []).includes(d))) return true; // a website taken out
  if (o.apps === "all" && n.apps !== "all") return true;
  if ((o.days ?? []).some((d) => !(n.days ?? []).includes(d))) return true;
  if (n.kind !== o.kind || n.from !== o.from || n.to !== o.to || (n.before ?? 60) !== (o.before ?? 60)) return true;
  if ((n.until ?? null) !== (o.until ?? null) && n.until) return true; // lifted early (morning routine / quests done)
  return false;
}

// A weaker commitment is loosening too: another mode, or a shorter wait, cheaper price, shorter period.
export function commitLooser(o, n) {
  const a = commitOf({ commit: o });
  const b = commitOf({ commit: n });
  if (a.mode === "off") return false;
  if (b.mode !== a.mode) return true;
  if (a.mode === "timer") return b.seconds < a.seconds;
  if (a.mode === "wait") return b.hours < a.hours;
  if (a.mode === "coins") return b.coins < a.coins;
  if (a.mode === "once") return b.days < a.days;
  return false;
}

// What a patch to `blocking` loosens: a list of what goes through the commitment ([] = instant).
// patch: { rules?, on?, commit?, ...limits }
export function loosens(b, patch, now = Date.now()) {
  const out = [];
  const grace = b?.commit?.at && now - b.commit.at < GRACE_MIN * 60000;
  if (patch.rules) {
    const next = Object.fromEntries(patch.rules.map((r) => [r.id, r]));
    for (const o of b?.rules ?? []) if (ruleLooser(o, next[o.id] ?? null)) out.push({ kind: "rule", id: o.id });
  }
  if (patch.on === false && b?.on) out.push({ kind: "off" });
  if (patch.lockWhile === false && b?.lockWhile) out.push({ kind: "lockWhile" }); // the settings lock off
  const lim = Object.fromEntries(LIMIT_KEYS.filter((k) => k in patch).map((k) => [k, patch[k]]));
  if (Object.keys(lim).length && limitsLooser({ ...DEFAULT_LIMITS, ...b }, { ...DEFAULT_LIMITS, ...b, ...lim })) out.push({ kind: "limits" });
  if ("commit" in patch && !grace && commitLooser(b?.commit, patch.commit)) out.push({ kind: "commit" });
  return out;
}

// Can a loosening change go through now? { ok, mode, coins?, at?, nextAt? }
export function commitGate(b, now = Date.now()) {
  const c = commitOf(b);
  if (c.mode === "off") return { ok: true, mode: "off" };
  if (c.mode === "timer") return { ok: true, mode: "timer", seconds: c.seconds };
  if (c.mode === "wait") return { ok: true, mode: "wait", at: now + c.hours * 3600000, hours: c.hours };
  if (c.mode === "coins") return { ok: true, mode: "coins", coins: c.coins };
  const nextAt = (b?.lastLoosen ?? 0) + c.days * 86400000;
  return nextAt > now ? { ok: false, mode: "once", nextAt, days: c.days } : { ok: true, mode: "once", days: c.days };
}

// Wait mode: the loosening part of a patch is queued; the rest (tightening) can happen now.
// Returns { now: patch to save now, queued: [items] }.
export function splitPatch(b, patch, at) {
  const now = { ...patch };
  const queued = [];
  if (patch.rules) {
    const next = Object.fromEntries(patch.rules.map((r) => [r.id, r]));
    const keep = [];
    for (const o of b?.rules ?? []) {
      const n = next[o.id] ?? null;
      if (ruleLooser(o, n)) { queued.push({ kind: "rule", ruleId: o.id, rule: n, at }); keep.push(o); } else if (n) keep.push(n);
    }
    for (const r of patch.rules) if (!(b?.rules ?? []).some((o) => o.id === r.id)) keep.push(r); // new rules: instant
    now.rules = keep;
  }
  if (patch.on === false && b?.on) { queued.push({ kind: "set", patch: { on: false }, at }); delete now.on; }
  if (patch.lockWhile === false && b?.lockWhile) { queued.push({ kind: "set", patch: { lockWhile: false }, at }); delete now.lockWhile; }
  const lim = Object.fromEntries(LIMIT_KEYS.filter((k) => k in patch).map((k) => [k, patch[k]]));
  if (Object.keys(lim).length && limitsLooser({ ...DEFAULT_LIMITS, ...b }, { ...DEFAULT_LIMITS, ...b, ...lim })) {
    queued.push({ kind: "set", patch: lim, at });
    LIMIT_KEYS.forEach((k) => delete now[k]);
  }
  const grace = b?.commit?.at && Date.now() - b.commit.at < GRACE_MIN * 60000;
  if ("commit" in patch && !grace && commitLooser(b?.commit, patch.commit)) { queued.push({ kind: "set", patch: { commit: patch.commit }, at }); delete now.commit; }
  return { now, queued: queued.map((q, i) => ({ ...q, id: `${at}_${i}` })) };
}

// Queued changes whose time has come, applied to `blocking`. Returns a patch (or null when nothing is due).
export function duePatch(b, now = Date.now()) {
  const list = b?.pending ?? [];
  const due = list.filter((p) => p.at <= now);
  if (!due.length) return null;
  let rules = b.rules ?? [];
  const patch = {};
  for (const p of due) {
    if (p.kind === "rule") rules = p.rule ? (rules.some((r) => r.id === p.ruleId) ? rules.map((r) => (r.id === p.ruleId ? p.rule : r)) : [...rules, p.rule]) : rules.filter((r) => r.id !== p.ruleId);
    else Object.assign(patch, p.patch);
  }
  if (due.some((p) => p.kind === "rule")) patch.rules = rules;
  patch.pending = list.filter((p) => p.at > now);
  return patch;
}
