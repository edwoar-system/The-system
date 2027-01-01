// App blocking (Screen Time, build 1.8.0): pure rules. No React, no phone: lib/blocking.js does the phone side,
// and a simulator checks these rules over many days.
//
// players.blocking = {
//   on: false,                                 // master switch (nothing is blocked by default)
//   rules: [{ id, name, on, kind, apps, days, from, to, before, until, strength }],
//     kind: "window" (from–to) | "bedtime" (`before` minutes before bed until wake) | "morning" (wake until `to`)
//     apps: "pick" (apps picked on the phone, selection "sel_<id>") | "all" (everything except the allowed apps)
//     days: [1..7], 1 = Sunday (iOS numbering); a window that crosses midnight belongs to the day it starts
//     until: null | "morning" (lifted when the morning routine is done) | "quests" (when the main quests are done)
//     strength: "free" (unlock for free) | "coins" (unlock with coins) | "none" (no way out until it ends)
//   price, maxUnlocks, unlockMax,              // coins per 15 min, unlocks a day, longest unlock in minutes
//   unlock: { from, until, date, rules?, through? } // a bought/free unlock: lifts free and coin rules until `until`
//                                              // (rules = the ids it lifts; none = all of them; through = picked-apps
//                                              // rules whose apps get through the all-apps rules, which keep blocking
//                                              // everything else)
//   rule.price, rule.rise                      // a rule's own coins per 15 min, and +rise% for each unlock of it today
//   ruleUnlocks: { date, n: { [ruleId]: count } }
//   lockNow: { from, until, apps, strength }   // "Lock in now" and the Wind down sleep lock
//   exempt: { [ruleId]: until }                // a rule lifted early (morning routine or quests done)
//   unlocks: { date, n }                       // unlocks used today
//   shieldColor: "red" | "blue"                // the block screen's look (red by default)
// }
// Which apps were picked never leaves the phone: the database only has the rules.
//
// How the phone follows the rules: Screen Time "monitors" wake a small extension at set times, even when the app
// is closed. Every wake-up applies the FULL state for that moment (reset, then block what should be blocked), so
// overlapping rules, midnight and the order of wake-ups can't leave apps open by mistake. Repeating monitors only
// know the rules; temporary things (unlock, lock now, a lifted rule) get one-off monitors of their own.
import { dayTimes } from "./profile";
import { allowLooser, bonusOf, bonusesLooser, earnNow, optionAllow, questDeal, readNow, usageOf } from "./allowance";
import { friendNow } from "./friendAsk";

export const MAX_MONITORS = 20; // Apple's limit per app
export const RULE_SLOTS = 15; // the rules may use 15; 5 stay free for unlocks, lock-nows and lifted rules
export const MIN_MIN = 15; // Apple's shortest schedule
export const REASSERT_S = 60; // one-off wake-ups land a minute after a repeating boundary, so they win
export const ALL_DAYS = [1, 2, 3, 4, 5, 6, 7];
export const WEEKDAYS = [2, 3, 4, 5, 6];
export const STRENGTHS = ["free", "coins", "none"];
export const RANK = { free: 0, coins: 1, none: 2 };
export const DEFAULT_LIMITS = { price: 10, maxUnlocks: 3, unlockMax: 30, pause: 5 }; // pause = seconds to think before the seal can be held
export const UNLOCK_STEPS = [5, 15, 30, 60];
export const ALLOWED_SEL = "allowed"; // the always-allowed apps (picked on the phone)

const mod24 = (h) => ((h % 24) + 24) % 24;

// Local midnight of a moment.
export function midnight(ms) { const d = new Date(ms); d.setHours(0, 0, 0, 0); return d.getTime(); }
// The moment `h` hours (7.5 = 07:30) after the midnight of `dayMs` (DST-safe).
export function atHour(dayMs, h) { const d = new Date(midnight(dayMs)); d.setMinutes(Math.round(h * 60)); return d.getTime(); }
const iosDay = (ms) => new Date(ms).getDay() + 1;
const addDays = (ms, n) => { const d = new Date(ms); d.setDate(d.getDate() + n); return d.getTime(); };

// ---------- Rules ----------

let seq = 0;
export const newRuleId = () => `${Date.now().toString(36)}${(seq++).toString(36)}`;

export function makeRule(fields = {}) {
  return { id: newRuleId(), name: "", on: true, kind: "window", apps: "pick", days: [...ALL_DAYS], from: 21, to: 23, before: 60, until: null, strength: "coins", ...fields };
}

// Turn bedtime/morning rules into plain from–to hours (from the player's sleep times), and keep windows Apple
// accepts: at least 15 minutes, and an overnight window keeps 15 minutes on each side of midnight.
export function resolveRule(rule, profile, now = Date.now()) {
  const times = dayTimes(profile, now);
  let from = rule.from ?? 21;
  let to = rule.to ?? 23;
  let until = rule.until ?? null;
  if (rule.kind === "bedtime") { from = mod24(times.bed - (rule.before ?? 60) / 60); to = mod24(times.wake); }
  if (rule.kind === "morning") { from = mod24(times.wake); to = rule.to ?? 10; until = until ?? "morning"; }
  from = Math.round(mod24(from) * 60) / 60;
  to = Math.round(mod24(to) * 60) / 60;
  if (from === to) return { ...rule, from, to, until, valid: false };
  if (rule.kind === "morning" && to < from) return { ...rule, from, to, until, valid: false };
  if (to > from) { if ((to - from) * 60 < MIN_MIN) to = from + MIN_MIN / 60; }
  else { from = Math.min(from, 24 - (MIN_MIN + 1) / 60); to = Math.max(to, MIN_MIN / 60); }
  return { ...rule, from, to, until, valid: true };
}

export const overnight = (r) => r.to <= r.from;
export const lengthH = (r) => (overnight(r) ? 24 - r.from + r.to : r.to - r.from);

// The block window of a rule that starts on the day of `dayMs`: [start, end) or null.
export function windowOn(rule, dayMs) {
  if (!rule.on || rule.valid === false || !(rule.days ?? ALL_DAYS).includes(iosDay(dayMs))) return null;
  const start = atHour(dayMs, rule.from);
  const end = overnight(rule) ? atHour(addDays(dayMs, 1), rule.to) : atHour(dayMs, rule.to);
  return [start, end];
}

// The window of this rule around `t` (it can have started yesterday), or null.
export function windowAt(rule, t) {
  for (const day of [midnight(t), midnight(addDays(t, -1))]) {
    const w = windowOn(rule, day);
    if (w && t >= w[0] && t < w[1]) return w;
  }
  return null;
}

// The plan the engine works on: the stored blocking settings with every rule resolved.
export function makePlan(blocking, profile, now = Date.now()) {
  const b = blocking ?? {};
  // The Penalty Zone seals everything like a lock that can't be ended (only your always-allowed apps stay open).
  const pen = b.penaltyLock?.until > now ? { ...b.penaltyLock, apps: "all", strength: "none", penalty: true } : null;
  return {
    on: !!b.on,
    rules: (b.rules ?? []).map((r) => resolveRule(r, profile, now)),
    unlock: b.unlock ?? null,
    lockNow: pen ?? b.lockNow ?? null,
    exempt: b.exempt ?? {},
    // Apple's adult-website filter (Safari and other browsers), kept on all day while blocking is on.
    adult: !!b.on && !!b.adult,
    // The block screen's look: "red" (default) or "blue".
    shield: b.shieldColor === "blue" ? "blue" : "red",
    // Monitors kept free for other things: the distraction nudges use one (lib/nudge.js, its own "nudge"), and so
    // does the phone-free start that begins when you stop your alarm ("wake", lib/blocking.js armWake).
    reserve: (b.nudge?.on ? 1 : 0) + (b.wakeAuto ? 1 : 0),
  };
}

export const baseOf = (plan) => ({ ...plan, unlock: null, lockNow: null, exempt: {} });

// ---------- State at a moment ----------

export const selOf = (ruleId) => `sel_${ruleId}`;
export const LOCK_SEL = "sel_lock";
// Open only the apps you pick (Dec 26, Edward: "you can also open only one app"): the unlock lifts no rule; the apps
// you picked (ONLY_SEL, Apple's picker) that the chosen option is allowed to open (ONLY_OK, worked out on the phone
// by lib/blocking.js `prepareOnly`) go on the whitelist, which Screen Time takes out of every block. A bit cheaper.
export const ONLY_SEL = "sel_pickonly";
export const ONLY_OK = "sel_pickonly_ok";
// The app you tapped on the block screen (build 1.11.0: the shield extension keeps it under this id): "only" can
// use it instead of your own pick.
export const TAPPED_SEL = "sel_tapped";
export const ONLY_FACTOR = 0.75;
const shieldOf = (ruleId) => `r_${ruleId}`;

// Rules blocking at `t` before temporary things: [{ rule, end }].
export function rulesAt(plan, t) {
  if (!plan?.on) return [];
  const out = [];
  for (const r of plan.rules ?? []) {
    const w = windowAt(r, t);
    if (w) out.push({ rule: r, end: w[1] });
  }
  return out;
}

export const lockActive = (plan, t) => !!(plan?.lockNow && t >= (plan.lockNow.from ?? 0) && t < plan.lockNow.until);
export const unlockActive = (plan, t) => !!(plan?.unlock && t >= (plan.unlock.from ?? 0) && t < plan.unlock.until);

// What should be blocked at `t`: { all, sels: [{ sel, shield }], allShield, through, ruleIds, lock }.
//   through = selections let through the all-apps block (an unlock of one picked-apps rule): on the whitelist with
//   the always-allowed apps, so opening one rule's apps leaves every other app blocked.
export function stateAt(plan, t) {
  let active = rulesAt(plan, t).filter(({ rule }) => !((plan.exempt?.[rule.id] ?? 0) > t));
  // An emergency pass (unlock.pass) opens everything: no-way-out rules and locks too (game/pass.js).
  const pass = unlockActive(plan, t) && plan.unlock.pass;
  if (pass) active = [];
  else if (unlockActive(plan, t)) {
    const ids = plan.unlock.rules;
    active = active.filter(({ rule }) => rule.strength === "none" || (ids && !ids.includes(rule.id)));
  }
  const lock = lockActive(plan, t) && !pass ? plan.lockNow : null;
  const strictest = (list) => [...list].sort((a, b) => RANK[b.rule.strength] - RANK[a.rule.strength] || b.end - a.end)[0];
  const allRules = active.filter(({ rule }) => rule.apps === "all");
  const all = allRules.length > 0 || lock?.apps === "all";
  const sels = active.filter(({ rule }) => rule.apps !== "all").map(({ rule }) => ({ sel: selOf(rule.id), shield: shieldOf(rule.id) }));
  if (lock && lock.apps !== "all") sels.push({ sel: LOCK_SEL, shield: "lock" });
  sels.sort((a, b) => (a.sel < b.sel ? -1 : 1));
  const allShield = !all ? null : lock?.apps === "all" ? "lock" : shieldOf(strictest(allRules).rule.id);
  // Never through a block that can't be opened (a no-way-out all-apps rule, or an all-apps lock).
  const passable = all && lock?.apps !== "all" && allRules.every(({ rule }) => rule.strength !== "none");
  const ids = new Set((plan.rules ?? []).map((r) => r.id));
  const through = passable && unlockActive(plan, t) && !pass ? [...new Set(plan.unlock.through ?? [])].filter((id) => ids.has(id)).map(selOf).sort() : [];
  // Only the apps you picked: never past a lock or a no-way-out all-apps rule (the quote doesn't offer it then).
  if (unlockActive(plan, t) && plan.unlock.only && !pass && !lock && !allRules.some(({ rule }) => rule.strength === "none")) through.push(ONLY_OK);
  // Typed websites (rule.sites) go to Apple's web filter: blocked in Safari and other browsers while the rule blocks.
  const sites = [...new Set(active.flatMap(({ rule }) => rule.sites ?? []))].sort().slice(0, MAX_SITES);
  return { all, sels, allShield, through, sites, adult: !!plan.adult, ruleIds: active.map(({ rule }) => rule.id).sort(), lock: !!lock };
}

export const stateKey = (s) => `${s.all ? `ALL:${s.allShield}` : "-"}|${s.sels.map((x) => `${x.sel}:${x.shield}`).join(",")}|W:${s.adult ? "A:" : ""}${(s.sites ?? []).join(",")}|T:${(s.through ?? []).join(",")}`;

// The plan's states over a stretch of time, one entry per change: [[from, state], ...]. For things that start at a
// moment only the phone knows (the lock that starts when you stop your alarm): the phone picks the entry it needs.
export function statesBetween(plan, from, to) {
  const edges = new Set([from]);
  const add = (b) => { if (b > from && b <= to) edges.add(b); };
  if (plan?.on) {
    for (const rule of plan.rules ?? []) {
      if (!rule.on || rule.valid === false) continue;
      for (let d = addDays(midnight(from), -1); d <= addDays(midnight(to), 1); d = addDays(d, 1)) {
        if (!(rule.days ?? []).includes(iosDay(d))) continue;
        for (const p of parts(rule)) { const day = p.shift ? addDays(d, 1) : d; add(partStart(day, p)); add(partEnd(day, p)); }
      }
    }
  }
  for (const u of [plan?.lockNow?.from, plan?.lockNow?.until, plan?.unlock?.from, plan?.unlock?.until, ...Object.values(plan?.exempt ?? {})]) if (Number.isFinite(u)) add(u);
  const out = [];
  for (const b of [...edges].sort((x, y) => x - y)) {
    const st = stateAt(plan, b === from ? b : b + 1000); // just after a change (a rule's own end second included)
    if (!out.length || stateKey(out[out.length - 1][1]) !== stateKey(st)) out.push([b, st]);
  }
  return out;
}

// Websites you type yourself (Apple's web filter takes at most 50): "https://www.Example.com/read/1" → "example.com".
export const MAX_SITES = 50;
export function cleanSite(raw) {
  const d = String(raw ?? "").trim().toLowerCase().replace(/^[a-z]+:\/\//, "").replace(/^www\./, "").split(/[/?#\s]/)[0].replace(/:\d+$/, "");
  return /^[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(d) ? d : null;
}
export const parseSites = (text) => [...new Set(String(text ?? "").split(/[\s,;]+/).map(cleanSite).filter(Boolean))];

// The Screen Time actions that make the phone match a state (same list for the app and the extension).
// The whitelist (always-allowed apps + what an unlock lets through) is rebuilt first, so an unlock's ending wake-up
// takes its apps off it again even when the app is closed.
const toWhitelist = (sel) => ({ type: "addSelectionToWhitelist", familyActivitySelection: { activitySelectionId: sel } });
export function actionsFor(state) {
  const list = [{ type: "clearWhitelist" }, toWhitelist(ALLOWED_SEL), ...(state.through ?? []).map(toWhitelist), { type: "resetBlocks" }, { type: "disableBlockAllMode" }];
  for (const { sel, shield } of state.sels) list.push({ type: "blockSelection", familyActivitySelectionId: sel, shieldId: shield });
  if (state.all) list.push({ type: "enableBlockAllMode", shieldId: state.allShield });
  // One web policy at a time: the adult filter ("auto") also blocks the typed websites that block right now.
  if (state.adult) list.push({ type: "setWebContentFilterPolicy", policy: { type: "auto", domains: state.sites ?? [] } });
  else list.push((state.sites ?? []).length ? { type: "setWebContentFilterPolicy", policy: { type: "specific", domains: state.sites } } : { type: "clearWebContentFilterPolicy" });
  return list;
}

// ---------- Monitors ----------

// Clock components of an hour value (not of a moment, so a daylight-saving day can't shift a daily schedule).
const hComps = (h) => (h >= 24 ? { hour: 23, minute: 59, second: 59 } : { hour: Math.floor(h), minute: Math.round((h % 1) * 60) % 60, second: 0 });
const fullComps = (ms) => { const d = new Date(ms); return { year: d.getFullYear(), month: d.getMonth() + 1, day: d.getDate(), hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() }; };

// The parts of a rule inside single days: [{ s, e, shift }] (e = 24 means 23:59:59; shift 1 = the next day).
function parts(rule) {
  return overnight(rule) ? [{ s: rule.from, e: 24, shift: 0 }, { s: 0, e: rule.to, shift: 1 }] : [{ s: rule.from, e: rule.to, shift: 0 }];
}
const partStart = (dayMs, p) => atHour(dayMs, p.s);
const partEnd = (dayMs, p) => (p.e === 24 ? atHour(addDays(dayMs, 1), 0) - 1000 : atHour(dayMs, p.e));

// All monitors for a plan: repeating ones for the rules, one-offs for what's temporary.
// Returns { monitors: [{ name, kind, schedule, startActions, endActions, at? }], current, error, dropped }.
export function planMonitors(plan, now = Date.now()) {
  const base = baseOf(plan);
  const repeating = [];
  const today = midnight(now);
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i)); // a date for every weekday
  const dateOf = (iso) => week.find((d) => iosDay(d) === iso);
  // Boundaries within two minutes of each other can be run in any order by iOS: each one applies the state
  // after the last of them, so the order doesn't matter (e.g. 23:59:59 and 00:00 around midnight).
  const bounds = [];
  if (plan.on) {
    for (const rule of plan.rules ?? []) {
      if (!rule.on || rule.valid === false) continue;
      for (let d = addDays(today, -1); d <= addDays(today, 8); d = addDays(d, 1)) {
        if (!(rule.days ?? []).includes(iosDay(d))) continue;
        for (const p of parts(rule)) { const day = p.shift ? addDays(d, 1) : d; bounds.push(partStart(day, p), partEnd(day, p)); }
      }
    }
  }
  const settle = (t) => bounds.reduce((m, b) => (b >= t && b - t <= 120000 && b > m ? b : m), t);
  const baseAt = (t) => stateAt(base, settle(t));
  if (plan.on) {
    for (const rule of plan.rules ?? []) {
      if (!rule.on || rule.valid === false || !(rule.days ?? []).length) continue;
      const tag = rule.apps === "all" ? "all" : selOf(rule.id);
      parts(rule).forEach((p, pi) => {
        const days = (rule.days ?? ALL_DAYS).map((d) => (p.shift ? (d % 7) + 1 : d));
        const occ = days.map((d) => { const day = dateOf(d); return { d, start: partStart(day, p), end: partEnd(day, p) }; });
        const sKeys = new Set(occ.map((o) => stateKey(baseAt(o.start))));
        const eKeys = new Set(occ.map((o) => stateKey(baseAt(o.end))));
        if (days.length === 7 && sKeys.size === 1 && eKeys.size === 1) {
          const o = occ[0];
          repeating.push({
            name: `r_${rule.id}_${pi}_daily__${tag}`, kind: "daily", rule: rule.id,
            schedule: { intervalStart: hComps(p.s), intervalEnd: hComps(p.e), repeats: true },
            startActions: actionsFor(baseAt(o.start)), endActions: actionsFor(baseAt(o.end)),
            occurs: (d) => ({ start: partStart(d, p), end: partEnd(d, p) }),
          });
        } else {
          for (const o of occ) {
            repeating.push({
              name: `r_${rule.id}_${pi}_d${o.d}__${tag}`, kind: "weekly", rule: rule.id, weekday: o.d,
              schedule: { intervalStart: { weekday: o.d, ...hComps(p.s) }, intervalEnd: { weekday: o.d, ...hComps(p.e) }, repeats: true },
              startActions: actionsFor(baseAt(o.start)), endActions: actionsFor(baseAt(o.end)),
              occurs: (d) => (iosDay(d) === o.d ? { start: partStart(d, p), end: partEnd(d, p) } : null),
            });
          }
        }
      });
    }
  }

  // Temporary things: a wake-up when each ends, and a re-assert after every repeating boundary while it lasts
  // (a repeating wake-up only knows the rules, so it would undo an unlock or a lock-now).
  const wakes = []; // { at, prio } — prio 0 must stay (ends, lock re-asserts), 1 may be dropped (unlock re-asserts)
  const ends = new Set();
  if (plan.lockNow?.until > now) ends.add(plan.lockNow.until);
  if (plan.unlock?.until > now) ends.add(plan.unlock.until);
  for (const u of Object.values(plan.exempt ?? {})) if (u > now) ends.add(u);
  for (const u of ends) wakes.push({ at: u, prio: 0 });
  const lastEnd = Math.max(0, ...ends);
  if (lastEnd > now) {
    const seen = new Set(ends);
    for (const m of repeating) {
      for (let d = addDays(today, -1); d <= lastEnd; d = addDays(d, 1)) {
        const o = m.occurs(d);
        if (!o) continue;
        for (const b of [o.start, o.end]) {
          const t = b + REASSERT_S * 1000;
          if (b <= now || b >= lastEnd || seen.has(t)) continue;
          seen.add(t);
          const want = stateAt(plan, t);
          const would = stateAt(base, t);
          if (stateKey(want) === stateKey(would)) continue;
          // Missing this one would leave apps open (a lock, a "none" rule): keep. Only blocking more is droppable.
          const opens = (would.all && !want.all) || want.sels.some((x) => !would.sels.some((y) => y.sel === x.sel)) || (want.all && !would.all);
          wakes.push({ at: t, prio: opens ? 0 : 1 });
        }
      }
    }
  }
  // Two wake-ups close together could run in the wrong order (iOS can be late by a few seconds): keep the later.
  wakes.sort((x, y) => x.at - y.at);
  for (let i = wakes.length - 2; i >= 0; i--) if (wakes[i + 1].at - wakes[i].at < 120000) wakes.splice(i, 1);
  // One-off monitors carry two wake-ups each when they're 15+ minutes apart (start and end of the interval).
  const cap = MAX_MONITORS - (plan.reserve ?? 0);
  const budget = cap - repeating.length;
  const pack = (list) => {
    const sorted = [...list].sort((x, y) => x.at - y.at);
    const out = [];
    for (let i = 0; i < sorted.length; i++) {
      const a1 = sorted[i];
      const a2 = sorted[i + 1];
      if (a2 && a2.at - a1.at >= MIN_MIN * 60000) {
        out.push({ name: `o_${out.length}__${LOCK_SEL}`, kind: "once", at: a2.at, schedule: { intervalStart: fullComps(a1.at), intervalEnd: fullComps(a2.at), repeats: false }, startActions: actionsFor(stateAt(plan, a1.at)), endActions: actionsFor(stateAt(plan, a2.at)) });
        i++;
      } else {
        out.push({ name: `o_${out.length}__${LOCK_SEL}`, kind: "once", at: a1.at, schedule: { intervalStart: fullComps(a1.at - MIN_MIN * 60000), intervalEnd: fullComps(a1.at), repeats: false }, startActions: [], endActions: actionsFor(stateAt(plan, a1.at)) });
      }
    }
    return out;
  };
  let onceList = pack(wakes);
  let dropped = 0;
  if (onceList.length > budget) {
    const must = wakes.filter((w) => w.prio === 0);
    const may = wakes.filter((w) => w.prio === 1);
    let keep = may.length;
    while (keep > 0 && pack([...must, ...may.slice(0, keep)]).length > budget) keep--;
    dropped = may.length - keep;
    onceList = pack([...must, ...may.slice(0, keep)]);
  }
  let error = null;
  if (onceList.length > budget) { error = "tooMany"; dropped += onceList.length - Math.max(0, budget); onceList = onceList.slice(0, Math.max(0, budget)); }
  let monitors = [...repeating, ...onceList];
  if (monitors.length > cap) { error = "tooMany"; monitors = monitors.slice(0, cap); }
  return { monitors: monitors.map(({ occurs, ...m }) => m), current: actionsFor(stateAt(plan, now)), error, dropped, repeatingCount: repeating.length };
}

// How many schedule slots the rules need (Apple allows 20 per app; rules may use RULE_SLOTS).
// A rule on every day takes 1 (2 if it crosses midnight); a rule on some days takes 1 per day (and part).
export function monitorCount(plan, now = Date.now()) { return planMonitors({ ...baseOf(plan), on: true }, now).repeatingCount; }
export const fitsSlots = (plan, now = Date.now()) => monitorCount(plan, now) <= RULE_SLOTS;

// ---------- Rules for the player ----------

// When does what blocks now end? { until, rules: [...] } or null.
export function blockedNow(plan, t = Date.now()) {
  const s = stateAt(plan, t);
  if (!s.all && !s.sels.length) return null;
  const rules = rulesAt(plan, t).filter(({ rule }) => s.ruleIds.includes(rule.id));
  const ends = rules.map((r) => r.end);
  if (s.lock) ends.push(plan.lockNow.until);
  return { until: Math.max(...ends), rules, lock: s.lock, state: s };
}

// Unlocks can get dearer (each part is a setting the player turns on and tunes):
//   surge: { on, afterMin, pct }  → +pct% for every `afterMin` minutes already unlocked today
//   peak:  { on, morningH, morningPct, eveningH, eveningPct } → dearer in the first hours after waking
//          and the last hours before bed
// "Used today" is the unlock time bought through The System (Screen Time doesn't tell apps how long each app ran).
export const RECOMMENDED_PRICING = {
  surge: { on: true, afterMin: 60, pct: 50 },
  peak: { on: true, morningH: 2, morningPct: 50, eveningH: 2, eveningPct: 50 },
};
export function priceFactor(limits, profile, t = Date.now(), date) {
  const parts = [];
  const s = limits?.surge;
  if (s?.on) {
    const used = limits?.used?.date === date ? limits.used.min ?? 0 : 0;
    const steps = Math.floor(used / Math.max(1, s.afterMin ?? 60));
    if (steps > 0) parts.push({ kind: "surge", pct: steps * (s.pct ?? 50), used: Math.round(used) });
  }
  const p = limits?.peak;
  if (p?.on) {
    const times = dayTimes(profile, t);
    const d = new Date(t);
    const h = d.getHours() + d.getMinutes() / 60;
    const inside = (from, len) => len > 0 && ((h - mod24(from) + 24) % 24) < len;
    if (inside(times.wake, p.morningH ?? 2)) parts.push({ kind: "morning", pct: p.morningPct ?? 50 });
    else if (inside(times.bed - (p.eveningH ?? 2), p.eveningH ?? 2)) parts.push({ kind: "evening", pct: p.eveningPct ?? 50 });
  }
  return { factor: 1 + parts.reduce((a, x) => a + x.pct, 0) / 100, parts };
}

// A rule's coins per 15 minutes now: its own price (or the general one), +rise% for each unlock of it today.
export function rulePrice(rule, limits, date) {
  if (rule.strength !== "coins") return 0;
  const base = rule.price ?? { ...DEFAULT_LIMITS, ...(limits ?? {}) }.price;
  const n = limits?.ruleUnlocks?.date === date ? limits.ruleUnlocks.n?.[rule.id] ?? 0 : 0;
  return Math.round(base * (1 + ((rule.rise ?? 0) / 100) * n) * 10) / 10;
}

// What you can unlock right now: one option per rule that blocks (cheapest first). Opening a rule's apps also
// lifts the rules that block all apps (they'd still block them); "all" lifts everything that can be lifted.
// ctx = { mainsDone, mainsAll } (today's main quests, for the quest deal; game/allowance.js), appsOnly = ids of
// picked-apps rules whose pick holds only apps and websites (no whole categories), from the phone: such a rule
// opens on its own (its apps get through the all-apps rules, `through`). Categories can't get through Apple's
// all-apps block, so those rules still lift the all-apps rules with them.
// Returns { ok, options, chosen, ruleIds, coins, pricePer15, factor, parts, max, stillBlocked, left, free, freeHow,
// deal, earn, read, paidOk, cool } — or { ok: false, reason: none | limit | cooling, until? }.
//   options: [{ id, ruleIds, per15, coins, free, cool, capLeft }] (free = minutes a free open gives now)
//   free/freeHow: the chosen option's free open · deal: { pct, free, done, all } · earn: { ok, left, reps, min }
//   paidOk: false when today's paid unlocks are used up (free ways can still be open)
export function unlockQuote(plan, limits, t = Date.now(), date, profile, pick = null, ctx = {}) {
  const s = stateAt(plan, t);
  const active = rulesAt(plan, t).filter(({ rule }) => s.ruleIds.includes(rule.id));
  const liftable = active.filter(({ rule }) => rule.strength !== "none").map(({ rule }) => rule);
  // A lock you can still end (it has its own price) isn't "no way out": say that you end it first.
  const lockEnds = s.lock && plan.lockNow?.strength !== "none";
  if (!liftable.length) return { ok: false, reason: lockEnds && !active.length ? "lock" : active.length || s.lock ? "none" : "nothing", ...(lockEnds ? { until: plan.lockNow.until } : {}) };
  const l = { ...DEFAULT_LIMITS, ...(limits ?? {}) };
  const used = limits?.unlocks?.date === date ? limits.unlocks.n ?? 0 : 0;
  const usage = usageOf(limits, date);
  const bonus = bonusOf(limits, date);
  const alls = liftable.filter((r) => r.apps === "all");
  const sum = (rules) => Math.round(rules.reduce((a, r) => a + rulePrice(r, limits, date), 0) * 10) / 10;
  const option = (id, rules, through = null) => {
    const a = optionAllow(rules, usage, t);
    return { id, ruleIds: rules.map((r) => r.id), per15: sum(rules), coins: rules.some((r) => r.strength === "coins"),
      free: a.free, freeHow: a.freeHow, cool: a.cool > t ? a.cool : 0, capLeft: a.capLeft, nextFree: a.nextFree, ...(through ? { through } : {}) };
  };
  const options = [];
  if (alls.length) options.push(option("rest", alls));
  // One block opens on its own, always (Dec 29, Edward: "it cancels all blocks when you want to unlock only one"): it
  // never lifts the all-apps blocks with it. Under those, iOS lets single apps through but no category: a block of
  // single apps goes through as it is; one with a whole category (or not known) needs its apps ticked once on the
  // phone (needs: "cats", lib/blocking.js catSel). Only this block's price counts.
  const appsOnly = new Set(ctx.appsOnly ?? []);
  // Behind a no-way-out all-apps rule or an all-apps lock nothing opens: don't sell it.
  if (active.some(({ rule }) => rule.apps === "all" && rule.strength === "none")) return { ok: false, reason: "none" };
  if (s.lock && plan.lockNow?.apps === "all") return { ok: false, reason: lockEnds ? "lock" : "none", until: plan.lockNow.until };
  const blocks = liftable.filter((x) => x.apps !== "all");
  for (const r of blocks) {
    const ready = !alls.length || appsOnly.has(r.id);
    if (ready || !ctx.web) options.push({ ...option(r.id, [r], alls.length ? [r.id] : null), ...(ready ? {} : { needs: "cats" }) }); // the website has no Apple list to tick in
  }
  if (blocks.length + (alls.length ? 1 : 0) > 1) options.push(option("all", liftable));
  // Open ones first, then the ones with a free open, then the cheapest.
  options.sort((a, b) => (a.cool ? 1 : 0) - (b.cool ? 1 : 0) || (b.free > 0) - (a.free > 0) || a.per15 - b.per15 || a.ruleIds.length - b.ruleIds.length);
  const open = options.filter((o) => !o.cool);
  if (!open.length) return { ok: false, reason: "cooling", until: Math.min(...options.map((o) => o.cool)), options };
  const chosen = open.find((o) => o.id === pick) ?? open[0]; // default: the best open one
  // Autopilot's Strict gate (game/autopilot.js): no paying your way in, only the other ways (`rule.pay === false`).
  // A block that goes through a Strict all-apps gate doesn't get you past it with coins either.
  const noPay = [...chosen.ruleIds, ...(chosen.through ? alls.map((r) => r.id) : [])].some((id) => (plan.rules ?? []).find((r) => r.id === id)?.pay === false);
  const paidOk = !noPay && !(chosen.coins && l.maxUnlocks > 0 && used >= l.maxUnlocks);
  const deal = chosen.coins ? questDeal(limits, ctx, bonus) : null;
  const earn = chosen.coins ? earnNow(limits, bonus, ctx.earnReps) : null;
  const read = chosen.coins ? readNow(limits, bonus) : null;
  const friend = chosen.coins ? friendNow(limits, bonus) : null;
  const anyFree = chosen.free > 0 || (deal?.free ?? 0) > 0 || earn?.ok || read?.ok || friend?.ok;
  if (!paidOk && !anyFree) return { ok: false, reason: noPay ? "work" : "limit", max: l.maxUnlocks, options };
  const stillBlocked = active.length > chosen.ruleIds.length || s.lock;
  // Only the apps you pick (ONLY_SEL), as { in, out }: the pick, only what's in the blocks of `in` (null: anything),
  // without the apps of the blocks of `out`. This option's own blocks when they hold single apps; else the phone can't
  // look inside them, and it's the pick without the other blocks' apps, priced as the dearest block it can be in.
  // Never past a lock, or next to a no-way-out block with a whole category (it could be in there).
  const chosenSet = new Set(chosen.ruleIds);
  const picks = active.filter(({ rule }) => rule.apps !== "all").map(({ rule }) => rule);
  const mine = picks.filter((r) => chosenSet.has(r.id)).map((r) => r.id);
  const others = picks.filter((r) => !chosenSet.has(r.id));
  const unknown = others.filter((r) => !appsOnly.has(r.id));
  const walls = others.filter((r) => r.strength === "none" && appsOnly.has(r.id)).map((r) => r.id);
  const inside = mine.length > 0 && mine.every((id) => appsOnly.has(id)) && (chosen.through || !alls.length);
  const dearer = unknown.some((r) => rulePrice(r, limits, date) > chosen.per15);
  const only = s.lock || unknown.some((r) => r.strength === "none") ? null
    : inside ? { in: mine, out: walls }
      : dearer ? null : { in: null, out: others.filter((r) => appsOnly.has(r.id)).map((r) => r.id) };
  const f = chosen.coins ? priceFactor(limits, profile, t, date) : { factor: 1, parts: [] };
  return { ok: true, options, chosen: chosen.id, ruleIds: chosen.ruleIds, coins: chosen.coins, pricePer15: chosen.per15, factor: f.factor, parts: f.parts,
    max: Math.max(1, Math.min(l.unlockMax, chosen.capLeft)), capLeft: chosen.capLeft, stillBlocked, left: l.maxUnlocks > 0 ? l.maxUnlocks - used : null,
    free: chosen.free, freeHow: chosen.freeHow, nextFree: chosen.nextFree, through: chosen.through ?? null, needs: chosen.needs ?? null, walls, deal, earn, read, friend, paidOk, only };
}
// Opening one app (UnlockSheet's default): a quote for every option that can open single apps, best first, so the
// phone can find the block your app is in (lib/blocking.js bestOnly) and you never have to know it. `first` = the
// block you came from (App blocking), looked at first.
export function onlyQuotes(plan, limits, t = Date.now(), date, profile, ctx = {}, first = null) {
  const options = unlockQuote(plan, limits, t, date, profile, null, ctx).options ?? [];
  return options.filter((o) => !o.cool).sort((a, b) => (b.id === first) - (a.id === first))
    .map((o) => unlockQuote(plan, limits, t, date, profile, o.id, ctx)).filter((q) => q.ok && q.only);
}
// Coins for `minutes` (any number, 8.5 too): the price per 15 minutes, pro rata, times the surcharges, minus the
// quest deal. how: pay (default) | free | quests | earn | read (no coins).
export function unlockPrice(quote, minutes, how = "pay", only = false) {
  if (!quote?.coins || how !== "pay") return 0;
  const deal = 1 - (quote.deal?.pct ?? 0) / 100;
  return Math.ceil((minutes / 15) * quote.pricePer15 * (quote.factor ?? 1) * deal * (only && quote.only ? ONLY_FACTOR : 1) - 1e-9);
}
// The longest unlock each way allows (minutes).
export function howMax(quote, how) {
  if (!quote?.ok) return 0;
  if (how === "free") return Math.min(quote.max, quote.free ?? 0);
  if (how === "quests") return Math.min(quote.max, quote.deal?.free ?? 0);
  if (how === "earn") return Math.min(quote.max, quote.earn?.min ?? 0);
  if (how === "read") return Math.min(quote.max, quote.read?.free ?? 0);
  if (how === "friend") return Math.min(quote.max, quote.friend?.max ?? 0);
  return quote.max;
}
// Which ways are open now, in the order the unlock screen shows them.
export function waysOf(quote) {
  if (!quote?.ok) return [];
  if (!quote.coins) return ["pay"]; // a free-strength rule: opening it costs nothing anyway
  const out = [];
  if (quote.free > 0) out.push("free");
  if ((quote.deal?.free ?? 0) > 0) out.push("quests");
  if (quote.earn?.ok) out.push("earn");
  if (quote.read?.ok) out.push("read");
  if (quote.friend?.ok) out.push("friend");
  if (quote.paidOk) out.push("pay");
  return out;
}

// KISS (Dec 25): the unlock screen shows the best ways first (waysOf's order: free now, the quest gift, earn it,
// read first, a friend, paying last) and folds the rest under "More ways". Three or fewer: nothing folds.
export function splitWays(ways, show = 3) {
  const list = ways ?? [];
  return list.length <= show ? { top: list, more: [] } : { top: list.slice(0, show), more: list.slice(show) };
}

// In Hard mode limits only get stricter: a dearer price, fewer unlocks, shorter unlocks, surcharges kept.
export function limitsLooser(old = {}, next = {}) {
  const o = { ...DEFAULT_LIMITS, ...old };
  const n = { ...DEFAULT_LIMITS, ...next };
  const cap = (x) => (x > 0 ? x : Infinity);
  if (n.price < o.price) return true;
  if (cap(n.maxUnlocks) > cap(o.maxUnlocks)) return true;
  if (n.unlockMax > o.unlockMax) return true;
  if ((n.pause ?? 0) < (o.pause ?? 0)) return true;
  if (o.surge?.on && (!n.surge?.on || (n.surge.pct ?? 0) < (o.surge.pct ?? 0) || (n.surge.afterMin ?? 60) > (o.surge.afterMin ?? 60))) return true;
  if (o.peak?.on && (!n.peak?.on || (n.peak.morningPct ?? 0) < (o.peak.morningPct ?? 0) || (n.peak.eveningPct ?? 0) < (o.peak.eveningPct ?? 0)
    || (n.peak.morningH ?? 0) < (o.peak.morningH ?? 0) || (n.peak.eveningH ?? 0) < (o.peak.eveningH ?? 0))) return true;
  if (bonusesLooser(old, next)) return true; // the quest deal, earn it, read first: more generous
  if (old.adult && !next.adult) return true; // the adult filter turned off
  return false;
}

// A rule that is blocking right now with strength "none" can't be changed or turned off until it ends;
// in Hard mode nothing can be loosened. Returns the reason, or null if the change is fine.
// lockWhile (blocking.lockWhile, "Lock my settings while something is blocked"): a rule that is blocking right now
// can't be loosened until it stops blocking (its window ends or you unlock it the normal way).
export function changeBlocked(plan, oldRule, newRule, { hard = false, now = Date.now(), lockWhile = false } = {}) {
  if (!oldRule) return null;
  // What an Autopilot run added (game/autopilot.js) only changes through Autopilot.
  if (oldRule.auto === "ap") return "autopilot";
  const active = !!windowAt(oldRule, now) && plan.on;
  if (active && oldRule.strength === "none") return "lockedNow";
  if (lockWhile && active && !unlockActive(plan, now) && ruleLooser(oldRule, newRule)) return "lockWhile";
  if (hard && ruleLooser(oldRule, newRule)) return "hard";
  return null;
}
function ruleLooser(oldRule, newRule) {
  if (!newRule || !newRule.on) return true;
  if (RANK[newRule.strength] < RANK[oldRule.strength]) return true;
  if ((newRule.price ?? 0) < (oldRule.price ?? 0) || (newRule.rise ?? 0) < (oldRule.rise ?? 0)) return true;
  if (allowLooser(oldRule, newRule)) return true;
  if ((oldRule.sites ?? []).some((d) => !(newRule.sites ?? []).includes(d))) return true;
  if (newRule.apps !== oldRule.apps && oldRule.apps === "all") return true;
  if ((oldRule.days ?? []).some((d) => !(newRule.days ?? []).includes(d))) return true;
  if (newRule.kind !== oldRule.kind || newRule.from !== oldRule.from || newRule.to !== oldRule.to || newRule.before !== oldRule.before) return true;
  return false;
}
// The master switch can't go off while a "none" rule or a "none" lock is blocking, nor in Hard mode.
export function offBlocked(plan, { hard = false, now = Date.now(), lockWhile = false } = {}) {
  if (hard) return "hard";
  if ((plan?.rules ?? []).some((r) => r.on && r.auto === "ap")) return "autopilot";
  if (lockWhile && plan.on && blockedNow(plan, now) && !unlockActive(plan, now)) return "lockWhile";
  if (rulesAt(plan, now).some(({ rule }) => rule.strength === "none")) return "lockedNow";
  if (lockActive(plan, now) && plan.lockNow.strength === "none") return "lockedNow";
  return null;
}

// Presets (from the decided design): nothing blocked by default; these only fill in rules.
export function preset(name, names = {}, profile = null) {
  if (name === "recommended") return [
    makeRule({ kind: "morning", name: "", apps: "pick", to: 10, until: "morning", strength: "coins" }),
    makeRule({ kind: "bedtime", name: "", apps: "all", before: 60, strength: "coins" }),
  ];
  // Productive morning: every app except your always-allowed ones, from when you wake until noon. Opening something
  // costs 15 coins per 15 minutes and gets dearer each time (+50%).
  if (name === "morningFocus") {
    const wake = Math.round((dayTimes(profile).wake ?? 7) * 12) / 12;
    return [makeRule({ kind: "window", name: names.morning ?? "Productive morning", apps: "all", from: Math.min(wake, 11), to: 12, strength: "coins", price: 15, rise: 50 })];
  }
  // Almost everything, with prices (tiers): you pick the apps of the first two; the last blocks all other apps.
  if (name === "tiers") return [
    makeRule({ kind: "window", name: names.social ?? "Social", apps: "pick", from: 0, to: 23 + 59 / 60, strength: "coins", price: 20, rise: 50 }),
    makeRule({ kind: "window", name: names.fun ?? "Fun", apps: "pick", from: 0, to: 23 + 59 / 60, strength: "coins", price: 10, rise: 25 }),
    makeRule({ kind: "window", name: names.rest ?? "Everything else", apps: "all", from: 0, to: 23 + 59 / 60, strength: "coins", price: 3, rise: 0 }),
  ];
  // A few free opens, then coins that rise, then a break (game/allowance.js): "3 × 5 min free, then pay, and after
  // an hour it seals for two". You pick the apps (Instagram, TikTok…).
  if (name === "socialFree") return [
    makeRule({ kind: "window", name: names.socialFree ?? "Social, a few free opens", apps: "pick", from: 0, to: 23 + 59 / 60, strength: "coins", price: 20, rise: 50,
      free: { n: 3, min: 5 }, cap: { after: 60, cool: 120 } }),
  ];
  // Short breaks: the picked apps open for free for 5 minutes every 35 minutes; in between they cost coins.
  if (name === "breaks") return [
    makeRule({ kind: "window", name: names.breaks ?? "Short breaks", apps: "pick", from: 0, to: 23 + 59 / 60, strength: "coins", price: 10, rise: 25,
      cycle: { min: 5, every: 35 } }),
  ];
  if (name === "strict") return [
    makeRule({ kind: "morning", name: "", apps: "all", to: 10, until: "morning", strength: "coins" }),
    makeRule({ kind: "bedtime", name: "", apps: "all", before: 60, strength: "none" }),
  ];
  return [];
}

// When a rule's "until" is met (morning routine or main quests done), lift it for the rest of its window.
export function exemptionsDue(plan, { morningDone = false, questsDone = false } = {}, t = Date.now()) {
  const out = {};
  for (const { rule, end } of rulesAt(plan, t)) {
    if ((plan.exempt?.[rule.id] ?? 0) >= end) continue;
    if ((rule.until === "morning" && morningDone) || (rule.until === "quests" && questsDone)) out[rule.id] = end;
  }
  return out;
}

// A rule with no way out never starts halfway through its first window. One tap on "Morning and bedtime, strict" at half
// past ten sealed every app until the morning, before you had picked the apps that always work. Gives the exemptions to
// save with new rules ({ id: until }, {} = none): the rule begins at its next start.
export function firstStart(rules, profile, now = Date.now()) {
  const out = {};
  for (const r of rules) {
    const w = r.on && r.strength === "none" ? windowAt(resolveRule(r, profile, now), now) : null;
    if (w) out[r.id] = w[1];
  }
  return out;
}
// Is something blocked right now that lifts when your morning routine is done?
export function waitsForMorning(b, profile, now = Date.now()) {
  if (!b?.on) return false;
  return (b.rules ?? []).map((r) => resolveRule(r, profile, now)).some((r) => r.on && r.until === "morning" && !((b.exempt?.[r.id] ?? 0) > now) && !!windowAt(r, now));
}
// The rules that shut every app (only the always-allowed ones stay open).
export const shutsAll = (b) => (b?.on ? (b.rules ?? []).filter((r) => r.on && r.apps === "all") : []);

// ---------- Keeping the phone in step ----------

// Makes the phone's Screen Time monitors match the plan and applies the state for now. `io` is a thin wrapper
// around react-native-device-activity (lib/blocking.js) or the simulator's fake phone:
//   io.activities() → names, io.stop(names), io.configure(name, callback, actions), io.start(name, schedule),
//   io.run(actions), io.get(key), io.set(key, value).
// Monitors that didn't change are left alone (restarting one inside its window fires it again).
export const MONITORS_KEY = "system_monitors";
const ours = (name) => name.startsWith("r_") || name.startsWith("o_");
export function syncPlan(io, plan, now = Date.now()) {
  const res = planMonitors(plan, now);
  const prev = io.get(MONITORS_KEY) ?? {};
  const want = {};
  for (const m of res.monitors) want[m.name] = JSON.stringify([m.schedule, m.startActions, m.endActions]);
  const running = (io.activities() ?? []).filter(ours);
  const stale = [...new Set([...running, ...Object.keys(prev)])].filter((n) => ours(n) && want[n] !== prev[n]);
  if (stale.length) io.stop(stale);
  const errors = [];
  for (const m of res.monitors) {
    if (prev[m.name] === want[m.name] && running.includes(m.name)) continue;
    io.configure(m.name, "intervalDidStart", m.startActions);
    io.configure(m.name, "intervalDidEnd", m.endActions);
    try { io.start(m.name, m.schedule); } catch (e) { errors.push({ name: m.name, error: String(e?.message ?? e) }); delete want[m.name]; }
  }
  io.set(MONITORS_KEY, want);
  io.run(res.current);
  return { ...res, errors };
}

export const ruleKey = (r) => JSON.stringify([r.kind, r.apps, r.from, r.to, r.before ?? 60, r.until ?? null, r.strength, [...(r.days ?? [])].sort(), r.price ?? null, r.rise ?? 0, r.on, [...(r.sites ?? [])].sort(), r.free ?? null, r.cycle ?? null, r.cap ?? null]);
// The same rule twice (same times, days, apps kind, strength, price): returns the ids of the extra copies.
// Picked-apps copies keep the one that has apps (`hasApps(rule)`), else the first.
export function duplicateRules(rules, hasApps = () => false) {
  const groups = {};
  for (const r of rules ?? []) {
    if (r.auto) continue; // Autopilot's rules are never "extra copies" to remove
    const key = ruleKey(r);
    (groups[key] = groups[key] ?? []).push(r);
  }
  const extra = [];
  for (const list of Object.values(groups)) {
    if (list.length < 2) continue;
    const keep = list.find((r) => r.apps === "pick" && hasApps(r)) ?? list[0];
    list.forEach((r) => { if (r !== keep && !(r.apps === "pick" && hasApps(r))) extra.push(r.id); });
  }
  return extra;
}
