// The System on the rest of the iPhone (idea 5, Dec 26, Edward: "really outdo yourself… so it gets more immersed
// into the whole phone"). Pure: what the widgets, the Lock Screen and Dynamic Island (Live Activities), the app icon
// and the badge show. lib/widget.js writes the widget summary, lib/liveActivity.js runs the Live Activity,
// lib/appIcon.js and lib/badge.js the rest.
//
// players.onPhone = { live: { timer, lock, free, spread, zone, day }, badge: bool, icon: "classic" | "match" | skinId }
import { SKINS } from "./shop";
import { themes } from "../theme/themes";
import { styleFor, tintOf } from "./nameStyles";
import { activeRows, rowState, rowWhat } from "./inarow";
import { currentRound, roundsLeft } from "./spread";

// ---- Live Activities (Lock Screen + Dynamic Island). One at a time, the most urgent one wins. ----
// timer: a quest timer running in the quest window. lock: "Lock in now" or the sleep lock. free: apps opened for a
// while (an unlock). spread: the next round of "Spread it out". zone: the Penalty Zone countdown. day: the last
// hours before the main quests are due. The Penalty Zone and the last hours are pressure, so they're opt-in.
export const LIVE_KINDS = ["timer", "lock", "free", "spread", "zone", "day"];
export const LIVE_DEFAULTS = { timer: true, lock: true, free: true, spread: true, zone: false, day: false };
export const liveOn = (player, kind) => player?.onPhone?.live?.[kind] ?? LIVE_DEFAULTS[kind] ?? false;
export const DAY_WINDOW_H = 3; // "the last hours": from 3 hours before the deadline
export const MAX_LIVE_H = 8; // iOS ends a Live Activity after 8 hours

// SF Symbols per kind (the widget extension draws them).
export const LIVE_SYMBOL = { timer: "timer", lock: "lock.fill", free: "lock.open.fill", spread: "figure.strengthtraining.traditional", zone: "exclamationmark.triangle.fill", day: "flag.checkered" };

const two = (n) => String(n).padStart(2, "0");
export const clockText = (ms) => { const d = new Date(ms); return `${two(d.getHours())}:${two(d.getMinutes())}`; };
const say = (s, v = {}) => Object.entries(v).reduce((a, [k, x]) => a.split(`{${k}}`).join(String(x)), String(s ?? ""));

// The skin's colours for the widgets and the Live Activity (hex), plus the name's light.
export function phoneTheme(player) {
  const skin = SKINS[player?.skin] ? player.skin : "system";
  const c = { ...themes.system.color, ...(SKINS[skin]?.color ?? {}) };
  const n = nameLight(player, c);
  return {
    skin,
    bg: c.bg, panel: c.panelTop, panel2: c.panelBottom, line: c.accent, accent: c.accent, frame: c.frame, hi: c.hi,
    text: c.text, muted: c.muted, progress: c.purple, gold: c.gold, danger: c.danger, glow: c.glow,
    name: n.fill, nameGlow: n.glow, nameAura: n.aura,
  };
}
// The colours of your name style (a skin light, Neon in your colour, Aura in your strongest attribute…).
export function nameLight(player, c = themes.system.color) {
  const s = styleFor(player?.nameEffect ?? "none", tintOf(player));
  const first = s.fill ?? s.bands?.[0] ?? s.stops?.[0]?.[1] ?? c.hi;
  const mid = s.bands?.[Math.floor((s.bands?.length ?? 1) / 2)] ?? s.stops?.[Math.floor((s.stops?.length ?? 1) / 2)]?.[1] ?? first;
  return { fill: mid === first ? first : mid, glow: s.glow ?? c.accent, aura: s.aura ?? c.glow };
}

// Days in a row for the widget: the chain as one short string (d done, b bridged, m missed, t today, f future).
const CHAIN = { done: "d", bridged: "b", missed: "m", today: "t", future: "f" };
export function widgetRows(player, today, skillName = (s) => s) {
  return activeRows(player).slice(0, 3).map((r) => {
    const st = rowState(r, today, player);
    return { id: r.id, what: rowWhat(r, skillName).slice(0, 40), n: st.n, days: st.days, todayDone: st.todayDone, broken: st.broken, won: st.won, left: st.left, chain: st.chain.map((x) => CHAIN[x.s] ?? "f").join("") };
  });
}

// What should be live on the Lock Screen right now, or null.
//   ctx.timer: { title, line, start (ms), end (ms, 0 = none), paused (seconds or -1) } from the quest window
//   ctx.day: today's board (for "the last hours"), ctx.deadline (ms), ctx.words = t.phone.live,
//   ctx.zoneWay: the chosen way out's words (or ""), ctx.spreadLine(round) → words for a round.
export function liveWanted(player, now = Date.now(), ctx = {}) {
  const w = ctx.words ?? {};
  const th = ctx.theme ?? phoneTheme(player);
  const base = { start: 0, end: 0, paused: -1, done: 0, total: 0, tint: th.accent, line: "" };
  const make = (kind, fields) => ({ ...base, kind, symbol: LIVE_SYMBOL[kind], ...fields });
  const timer = ctx.timer;
  if (timer && liveOn(player, "timer")) {
    return make("timer", { title: String(timer.title ?? "").slice(0, 60), line: String(timer.line ?? "").slice(0, 80), start: Math.round(timer.start ?? now), end: Math.round(timer.end ?? 0), paused: timer.paused == null ? -1 : Math.max(0, Math.round(timer.paused)) });
  }
  const b = player?.blocking;
  const lock = b?.lockNow;
  if (lock?.until > now && now >= (lock.from ?? 0) && liveOn(player, "lock")) {
    return make("lock", { title: w.lockTitle ?? "Locked in", line: say(w.lockLine, { time: clockText(lock.until) }), start: Math.round(lock.from ?? now), end: Math.round(lock.until) });
  }
  const un = b?.unlock;
  if (un?.until > now && now >= (un.from ?? 0) && liveOn(player, "free")) {
    return make("free", { title: w.freeTitle ?? "Apps open", line: say(w.freeLine, { time: clockText(un.until) }), start: Math.round(un.from ?? now), end: Math.round(un.until) });
  }
  const sp = player?.spread;
  if (sp && sp.date === ctx.today && now < (sp.until ?? 0) && liveOn(player, "spread")) {
    const all = sp.rounds ?? [];
    const left = roundsLeft(sp);
    const round = currentRound(sp, now);
    if (round && left.length) {
      const next = round.at > now ? round.at : 0;
      return make("spread", {
        title: say(next ? w.spreadNext : w.spreadNow, { n: round.i + 1, of: all.length }),
        line: ctx.spreadLine ? String(ctx.spreadLine(round) ?? "").slice(0, 80) : "",
        start: next ? Math.round(now) : 0, end: next ? Math.round(next) : 0,
        done: all.length - left.length, total: all.length,
      });
    }
  }
  const pen = player?.penalty;
  if (pen?.status === "active" && pen.until > now && liveOn(player, "zone")) {
    return make("zone", { title: w.zoneTitle ?? "Penalty Zone", line: ctx.zoneWay ? say(w.zoneWay, { way: ctx.zoneWay }) : say(w.zoneLine, { time: clockText(pen.until) }), start: Math.round(pen.at ?? now), end: Math.round(pen.until), tint: th.danger });
  }
  const day = ctx.day;
  const mains = day?.mains ?? [];
  const open = mains.filter((m) => !m.done).length;
  if (liveOn(player, "day") && ctx.deadline && mains.length && open > 0 && now < ctx.deadline && now >= ctx.deadline - DAY_WINDOW_H * 3600000) {
    return make("day", { title: say(w.dayTitle, { done: mains.length - open, of: mains.length }), line: say(w.dayLine, { time: clockText(ctx.deadline) }), start: Math.round(ctx.deadline - DAY_WINDOW_H * 3600000), end: Math.round(ctx.deadline), done: mains.length - open, total: mains.length });
  }
  return null;
}
// The same activity, only changed? (start a new one only when the kind changes)
export const liveKey = (s) => (s ? JSON.stringify([s.kind, s.title, s.line, s.start, s.end, s.paused, s.done, s.total, s.tint]) : "");

// ---- The red number on the app icon: main quests still open today (opt-in). ----
export const badgeOn = (player) => !!player?.onPhone?.badge;
export function badgeCount(player, day, today) {
  if (!badgeOn(player) || !day || day.date !== today) return 0;
  return (day.mains ?? []).filter((m) => !m.done).length;
}

// ---- App icons: one per skin (from the next app build). "classic" = the normal icon, "match" = the skin you wear. ----
export const ICON_SKINS = Object.keys(SKINS).filter((id) => id !== "system");
const pascal = (id) => id.replace(/(^|[-_ ])(\w)/g, (_, __, c) => c.toUpperCase());
export const iconName = (skin) => (skin && skin !== "system" && ICON_SKINS.includes(skin) ? `Skin${pascal(skin)}` : null);
// Skins you can use as an icon: the ones you own (and the classic one).
export const iconChoices = (player) => ["system", ...ICON_SKINS.filter((id) => (player?.skins ?? []).includes(id))];
export function iconWanted(player) {
  const pick = player?.onPhone?.icon ?? "classic";
  if (pick === "classic") return null;
  const skin = pick === "match" ? player?.skin : pick;
  return iconChoices(player).includes(skin) ? iconName(skin) : null;
}

// ---- Taps on widgets, controls and the Action button wait in the App Group until the app opens. ----
// The widget writes [{ kind: "water" | "row", id?, at (ms) }]; this keeps what still counts: water from today
// only (it's for today), a row tick on the day it was tapped (once per row and day).
export function queueToApply(items, today, todayOf = (ms) => today) {
  const out = [];
  const seen = new Set();
  for (const it of Array.isArray(items) ? items : []) {
    const kind = String(it?.kind ?? "");
    const at = Number(it?.at) || 0;
    const date = at ? todayOf(at) : today;
    if (kind === "water") { if (date === today) out.push({ kind, date }); continue; }
    if (kind === "row") {
      const key = `${it.id ?? ""}|${date}`;
      if (seen.has(key) || date > today) continue;
      seen.add(key);
      out.push({ kind, id: String(it.id ?? ""), date });
    }
  }
  return out.slice(0, 40);
}
// The controls and the Action button that open the app ask for a place: only these.
export const OPEN_TARGETS = ["quests", "lock", "water", "status", "rows"];
export const openTarget = (raw) => (OPEN_TARGETS.includes(String(raw ?? "").trim().toLowerCase()) ? String(raw).trim().toLowerCase() : null);

// ---- The Lock Screen wallpaper (components/Wallpaper.js) ----
export const WALL_LAYOUTS = ["goal", "window", "name"];
// Words into lines of at most `max` characters (a word longer than a line is cut with a hyphen); at most
// `maxLines` lines, the last one ending in "…" when something didn't fit.
export function wrapText(text, max, maxLines = 99) {
  const words = String(text ?? "").trim().split(/\s+/).filter(Boolean);
  const lines = [];
  let cur = "";
  for (let w of words) {
    while (w.length > max) {
      if (cur) { lines.push(cur); cur = ""; }
      lines.push(`${w.slice(0, max - 1)}-`);
      w = w.slice(max - 1);
    }
    if (!w) continue;
    if (!cur) cur = w;
    else if (`${cur} ${w}`.length <= max) cur = `${cur} ${w}`;
    else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length <= maxLines) return lines;
  const out = lines.slice(0, maxLines);
  const last = out[maxLines - 1];
  out[maxLines - 1] = `${last.length >= max ? last.slice(0, max - 1) : last}…`;
  return out;
}
// The goal for the wallpaper: the middle of your 9×9 chart (goal + the 8 things around it, in the chart's order),
// else your first big goal, else nothing yet.
export function wallGoal(player) {
  const c = player?.tools?.chart;
  const goal = String(c?.goal ?? "").trim();
  const pillars = Array.from({ length: 8 }, (_, k) => String(c?.pillars?.[k] ?? "").trim().slice(0, 40));
  if (goal) return { goal: goal.slice(0, 60), pillars, fromChart: true };
  const prio = (player?.priorities ?? [])[0];
  const text = typeof prio === "string" ? prio : prio?.text ?? prio?.name ?? "";
  return { goal: String(text ?? "").trim().slice(0, 60), pillars, fromChart: pillars.some(Boolean) };
}
