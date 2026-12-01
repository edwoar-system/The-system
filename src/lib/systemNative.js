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
