// Alarms and nights: pure rules. The System sets its own alarms (AlarmKit, iOS 26+, build 1.7.0);
// apps can't see the Clock app's alarms. lib/alarms.js schedules them and writes what happened.
//
// players.alarms = [{ id (uuid), h (hours, 7.5 = 07:30), days ([1..7], 1 = Sunday), on, once? (ms, a one-off) }]
// players.nights[date of the morning] = { bed, alarm, stop, snoozes, sleepStart, sleepEnd, asleepMin }
import { todayKey } from "./quests";

export const MAX_NIGHTS = 14;
export const WEEKDAYS = [2, 3, 4, 5, 6]; // Mon–Fri in iOS numbering
export const ALL_DAYS = [2, 3, 4, 5, 6, 7, 1]; // shown Monday first

export const hm = (h) => ({ hour: Math.floor(h), minute: Math.round((h % 1) * 60) % 60 });
export const iosDay = (d) => d.getDay() + 1; // JS 0 = Sunday → iOS 1 = Sunday

// When this alarm rings next (ms), or null.
export function nextRing(alarm, now = Date.now()) {
  if (!alarm?.on) return null;
  if (alarm.once) return alarm.once > now ? alarm.once : null;
  const days = alarm.days?.length ? alarm.days : ALL_DAYS;
  const { hour, minute } = hm(alarm.h ?? 7);
  for (let i = 0; i < 8; i++) {
    const d = new Date(now);
    d.setDate(d.getDate() + i);
    d.setHours(hour, minute, 0, 0);
    if (d.getTime() > now && days.includes(iosDay(d))) return d.getTime();
  }
  return null;
}

// The first alarm to ring: { alarm, at } or null.
export function nextAlarm(alarms, now = Date.now()) {
  let best = null;
  for (const a of alarms ?? []) {
    const at = nextRing(a, now);
    if (at && (!best || at < best.at)) best = { alarm: a, at };
  }
  return best;
}

// The morning a moment belongs to: before 15:00 it's that day, later it's the next morning.
export function morningOf(ms) {
  const d = new Date(ms);
  if (d.getHours() >= 15) d.setDate(d.getDate() + 1);
  return todayKey(d);
}

// Stop/snooze presses (from the phone) per morning: { [date]: { stop, snoozes } }.
// The first stop of a morning counts as getting up.
export function wakesFromEvents(events) {
  const out = {};
  for (const e of [...(events ?? [])].sort((a, b) => a.at - b.at)) {
    if (!e?.at) continue;
    const key = morningOf(e.at);
    const n = (out[key] = out[key] ?? { snoozes: 0 });
    if (e.kind === "snooze") n.snoozes += 1;
    else if (e.kind === "stop" && !n.stop) n.stop = e.at;
  }
  return out;
}

// Apple Health sleep samples → one night: asleep from, to, and minutes asleep (overlaps counted once).
// value 1 asleep, 3 core, 4 deep, 5 REM; 0 in bed and 2 awake don't count.
const ASLEEP = new Set([1, 3, 4, 5]);
export function nightFromSamples(samples) {
  const parts = (samples ?? []).filter((s) => ASLEEP.has(s.value) && s.end > s.start).sort((a, b) => a.start - b.start);
  if (!parts.length) return null;
  let total = 0;
  let curS = parts[0].start;
  let curE = parts[0].end;
  for (const p of parts.slice(1)) {
    if (p.start <= curE) curE = Math.max(curE, p.end);
    else { total += curE - curS; curS = p.start; curE = p.end; }
  }
  total += curE - curS;
  return { sleepStart: parts[0].start, sleepEnd: Math.max(...parts.map((p) => p.end)), asleepMin: Math.round(total / 60000) };
}

// The Health window for the night before a morning: 18:00 the day before until 14:00.
export function healthWindow(dateKey) {
  const [y, m, d] = dateKey.split("-").map(Number);
  return { from: new Date(y, m - 1, d - 1, 18).getTime(), to: new Date(y, m - 1, d, 14).getTime() };
}

// Best guess of last night for a morning: Health first, then goodnight → alarm stop.
export function nightSummary(night) {
  if (!night) return null;
  const start = night.sleepStart ?? night.bed ?? null;
  const end = night.sleepEnd ?? night.stop ?? null;
  const hours = night.asleepMin ? night.asleepMin / 60 : start && end && end > start ? (end - start) / 3600e3 : null;
  return { start, end, hours, up: night.stop ?? night.sleepEnd ?? null, snoozes: night.snoozes ?? 0, fromHealth: !!night.asleepMin };
}

// Keep the newest MAX_NIGHTS nights.
export function trimNights(nights) {
  const keys = Object.keys(nights ?? {}).sort().slice(-MAX_NIGHTS);
  return Object.fromEntries(keys.map((k) => [k, nights[k]]));
}

export const fmtHM = (ms) => { if (!ms) return "–"; const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
export const fmtDur = (h) => { if (h == null) return "–"; const m = Math.round(h * 60); return `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, "0")}`; };
