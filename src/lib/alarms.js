// Alarms and nights: writes, and keeping the phone's alarms in step with players.alarms.
// The phone only has these from build 1.7.0 on iOS 26+; elsewhere the list is kept but nothing rings.
import { useEffect, useRef } from "react";
import { AppState } from "react-native";
import { deleteField, doc, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { alarmsAvailable, cancelSystemAlarm, newAlarmId, scheduleOnce, scheduleWeekly, sleepAuthorize, sleepSamples, systemAlarmIds, takeAlarmEvents } from "./systemNative";
import { MAX_NIGHTS, healthWindow, hm, nightFromSamples, wakesFromEvents } from "../game/alarms";
import { todayKey } from "../game/quests";
import { t } from "../i18n";

const UUID = /^[0-9A-F]{8}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{4}-[0-9A-F]{12}$/i;
const ref = (uid) => doc(db, "players", uid);

export const saveAlarms = (uid, alarms) => setDoc(ref(uid), { alarms, updatedAt: serverTimestamp() }, { merge: true });

// Add or change fields of one night (deep merge, so other fields stay).
export const saveNight = (uid, dateKey, fields) => setDoc(ref(uid), { nights: { [dateKey]: fields }, updatedAt: serverTimestamp() }, { merge: true });

// Make the phone's alarms match the list: schedule what's on and missing, cancel what's gone or off.
export async function syncSystemAlarms(alarms) {
  if (!alarmsAvailable()) return;
  const wanted = (alarms ?? []).filter((a) => a.on && (!a.once || a.once > Date.now()));
  const have = new Set(systemAlarmIds());
  for (const id of have) if (!wanted.some((a) => a.id === id)) await cancelSystemAlarm(id);
  for (const a of wanted) {
    if (have.has(a.id)) continue;
    if (a.once) await scheduleOnce(a.id, a.once, t.alarms.ringTitle);
    else { const { hour, minute } = hm(a.h); await scheduleWeekly(a.id, hour, minute, a.days?.length ? a.days : [1, 2, 3, 4, 5, 6, 7], t.alarms.ringTitle); }
  }
}

// Stop/snooze presses → nights[morning].stop / snoozes. One-off alarms that rang are taken off the list.
export async function recordWakes(uid, player) {
  const events = takeAlarmEvents();
  const nights = player?.nights ?? {};
  const patch = {};
  for (const [key, w] of Object.entries(wakesFromEvents(events))) {
    const old = nights[key] ?? {};
    patch[key] = { ...(w.stop && !old.stop ? { stop: w.stop } : {}), snoozes: (old.snoozes ?? 0) + w.snoozes };
  }
  const alarms = player?.alarms ?? [];
  const left = alarms.filter((a) => !a.once || a.once > Date.now() - 60000);
  const writes = {};
  if (Object.keys(patch).length) writes.nights = patch;
  if (left.length !== alarms.length) writes.alarms = left;
  if (Object.keys(writes).length) await setDoc(ref(uid), { ...writes, updatedAt: serverTimestamp() }, { merge: true });
  // Keep only the last two weeks of nights.
  const keys = [...new Set([...Object.keys(nights), ...Object.keys(patch)])].sort();
  const old = keys.slice(0, Math.max(0, keys.length - MAX_NIGHTS));
  if (old.length) await updateDoc(ref(uid), Object.fromEntries(old.map((k) => [`nights.${k}`, deleteField()])));
}

// Last night from Apple Health (times and minutes only; the samples themselves stay on the phone).
export async function recordHealthNight(uid, dateKey = todayKey()) {
  const { from, to } = healthWindow(dateKey);
  const night = nightFromSamples(await sleepSamples(from, Math.min(to, Date.now())));
  if (night) await saveNight(uid, dateKey, night);
  return night;
}

export async function connectHealth(uid) {
  const ok = await sleepAuthorize();
  if (ok) {
    await setDoc(ref(uid), { health: { sleep: true }, updatedAt: serverTimestamp() }, { merge: true });
    await recordHealthNight(uid).catch(() => {});
  }
  return ok;
}

export const disconnectHealth = (uid) => setDoc(ref(uid), { health: { sleep: false }, updatedAt: serverTimestamp() }, { merge: true });

// In Shell: keep alarms in step, and read wakes and Health sleep when the app opens or comes back.
export function useNightSync(uid, player) {
  const live = useRef(player);
  live.current = player;
  const alarmKey = JSON.stringify(player?.alarms ?? []);
  useEffect(() => {
    const list = JSON.parse(alarmKey);
    // Alarms made on the website have short ids; the phone needs UUIDs, so give them one first.
    if (alarmsAvailable() && list.some((a) => !UUID.test(a.id))) {
      saveAlarms(uid, list.map((a) => (UUID.test(a.id) ? a : { ...a, id: newAlarmId() ?? a.id }))).catch(() => {});
      return;
    }
    syncSystemAlarms(list).catch(() => {});
  }, [alarmKey, uid]);
  useEffect(() => {
    if (!uid) return undefined;
    const run = () => {
      const p = live.current;
      if (!p) return;
      recordWakes(uid, p).catch(() => {});
      const today = todayKey();
      const h = new Date().getHours();
      if (p.health?.sleep && h >= 5 && !p.nights?.[today]?.asleepMin) recordHealthNight(uid, today).catch(() => {});
    };
    run();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active") run(); });
    return () => sub.remove();
  }, [uid]);
}
