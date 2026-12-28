// The System's own native module (modules/system-native, from build 1.7.0): AlarmKit alarms (iOS 26+)
// and Apple Health sleep. Older builds and the website don't have it: everything here then says "not available".
import { Platform } from "react-native";

let mod;
function N() {
  if (mod !== undefined) return mod;
  mod = null;
  if (Platform.OS !== "ios") return mod;
  try {
    mod = require("expo").requireOptionalNativeModule("SystemNative") ?? null;
  } catch {
    mod = null;
  }
  return mod;
}

const safe = (fn, fallback) => { try { return fn() ?? fallback; } catch { return fallback; } };

export const alarmsAvailable = () => safe(() => !!N()?.alarmsAvailable?.(), false);
export const healthAvailable = () => safe(() => !!N()?.healthAvailable?.(), false);
export const newAlarmId = () => safe(() => N()?.newId?.(), null);
export const systemAlarmIds = () => safe(() => N()?.alarmIds?.(), []);

export async function alarmAuthorize() {
  try { return (await N()?.alarmAuthorize?.()) ?? "unavailable"; } catch { return "denied"; }
}
export async function scheduleOnce(id, atMs, title) {
  try { return !!(await N()?.alarmOnce?.(id, atMs / 1000, title)); } catch { return false; }
}
export async function scheduleWeekly(id, hour, minute, days, title) {
  try { return !!(await N()?.alarmWeekly?.(id, hour, minute, days, title)); } catch { return false; }
}
export async function cancelSystemAlarm(id) {
  try { return !!(await N()?.alarmCancel?.(id)); } catch { return false; }
}

// Stop/snooze presses since last time, then cleared on the phone.
export function takeAlarmEvents() {
  const m = N();
  if (!m) return [];
  const list = safe(() => m.alarmEvents?.(), []);
  if (list.length) safe(() => m.clearAlarmEvents?.(), null);
  return list;
}

export async function sleepAuthorize() {
  try { return !!(await N()?.sleepAuthorize?.()); } catch { return false; }
}
export async function sleepSamples(fromMs, toMs) {
  try { return (await N()?.sleepSamples?.(fromMs, toMs)) ?? []; } catch { return []; }
}

// Build 1.9.0: Health steps and exercise minutes, and the camera rep counter.
export async function healthAuthorize() {
  const m = N();
  try {
    if (m?.healthAuthorize) return !!(await m.healthAuthorize());
    return !!(await m?.sleepAuthorize?.()); // 1.7.0/1.8.0: sleep only
  } catch { return false; }
}
export const healthStepsAvailable = () => safe(() => typeof N()?.healthDaily === "function", false);
// [{ day (ms, local midnight), value }] for n days from a local midnight.
export async function healthDaily(kind, fromMs, days) {
  try { return (await N()?.healthDaily?.(kind, fromMs, days)) ?? []; } catch { return []; }
}
export const repCameraAvailable = () => safe(() => !!N()?.repCameraAvailable?.(), false);
// AlarmKit permission right now: "authorized" | "denied" | "notDetermined" | null (not available).
export const alarmAuthState = () => safe(() => N()?.alarmAuthState?.() ?? null, null);

// Next build (idea 5): Live Activities on the Lock Screen and in the Dynamic Island, and app icons per skin.
// attrs = { name, bg, accent, text, muted } (fixed for the activity), state = what liveWanted (game/phone.js) returns.
export const liveAvailable = () => safe(() => !!N()?.liveAvailable?.(), false);
export async function liveStart(attrs, state) {
  try { return (await N()?.liveStart?.(attrs, state)) ?? null; } catch { return null; }
}
export async function liveUpdate(id, state) {
  try { return !!(await N()?.liveUpdate?.(id, state)); } catch { return false; }
}
// id "" = end every Live Activity of the app.
export async function liveEnd(id) {
  try { return !!(await N()?.liveEnd?.(id ?? "")); } catch { return false; }
}
// [{ id, kind }] of the Live Activities running now (after the app restarts, it picks them up again).
export const liveList = () => safe(() => N()?.liveList?.() ?? [], []);
export const appIconsAvailable = () => safe(() => typeof N()?.setAppIcon === "function" && !!N()?.appIconsSupported?.(), false);
// The icon now: null = the normal one.
export const appIconNow = () => safe(() => N()?.appIconName?.() ?? null, null);
export async function setAppIcon(name) {
  try { return !!(await N()?.setAppIcon?.(name ?? "")); } catch { return false; }
}

// Build 1.11.0: what this build can do (features), and Locked Autopilot's "no deleting apps".
// Older builds have neither function: no features, and the switch does nothing.
let feats = null;
export function nativeFeatures() {
  if (feats) return feats;
  feats = new Set(safe(() => N()?.features?.(), []) ?? []);
  return feats;
}
export const hasNative = (name) => nativeFeatures().has(name);
export const setNoAppDelete = (on) => safe(() => !!N()?.setNoAppDelete?.(!!on), false);
