// Keeps the iPhone's widgets and controls in step with The System (targets/widget reads it).
// The app writes a small summary to the shared App Group ("summary"); the widgets only read it.
// From the next build, buttons on the widgets and in Control Center work without opening the app: they write what
// you tapped to the App Group ("widgetQueue": +1 water, a day in a row ticked), and the app applies it here when it
// opens. Controls that open the app (Lock in, Quests) leave "pendingOpen" behind, read here too.
// Only on iPhone builds that have the widget (1.6.0+); elsewhere this does nothing.
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { currentDay, currentStreak, getQuest } from "./day";
import { quickToday } from "../game/quick";
import { WATER_GOAL } from "../game/effects";
import { levelFromXp } from "../game/economy";
import { todayKey } from "../game/quests";
import { deadlineOf, penaltyOn } from "../game/penalty";
import { shownTitle } from "../game/titles";
import { skillById } from "../game/guild";
import { openTarget, phoneTheme, queueToApply, widgetRows } from "../game/phone";

export const APP_GROUP = "group.com.edwardapps.thesystem";
export const QUEUE_KEY = "widgetQueue";
export const OPEN_KEY = "pendingOpen";

let storage;
function widgetStorage() {
  if (storage !== undefined) return storage;
  storage = null;
  if (Platform.OS !== "ios") return storage;
  try {
    // Only when the native module is in this build.
    if (!require("expo").requireOptionalNativeModule("ExtensionStorage")) return storage;
    const { ExtensionStorage } = require("@bacons/apple-targets");
    storage = {
      box: new ExtensionStorage(APP_GROUP),
      reload: () => ExtensionStorage.reloadWidget(),
      reloadControls: () => { try { ExtensionStorage.reloadControls?.(); } catch { /* older build */ } },
    };
  } catch {
    storage = null;
  }
  return storage;
}

const skillName = (s) => skillById[s]?.name ?? s;

export function widgetSummary(player, uid) {
  const day = currentDay(player, uid);
  const mains = day?.mains ?? [];
  const today = todayKey();
  const lv = levelFromXp(player?.xp ?? 0);
  const pen = player?.penalty;
  const title = (id) => String(getQuest(id, player)?.title ?? "").slice(0, 70);
  return {
    v: 2,
    date: today,
    level: lv.level,
    streak: currentStreak(player),
    coins: player?.coins ?? 0,
    done: mains.filter((m) => m.done).length,
    total: mains.length,
    // Kept for widgets from build 1.6.0: the open main quests' titles.
    next: mains.filter((m) => !m.done).map((m) => title(m.id)).filter(Boolean).slice(0, 3),
    quests: mains.slice(0, 4).map((m) => ({ id: m.id, title: title(m.id), done: !!m.done })),
    water: quickToday(player).water ?? 0,
    waterGoal: player?.profile?.waterGoal ?? WATER_GOAL,
    name: String(player?.name ?? "").slice(0, 24),
    title: shownTitle(player)?.name ?? "",
    xp: lv.xpIntoLevel,
    xpNext: lv.xpForLevel,
    theme: phoneTheme(player),
    rows: widgetRows(player, today, skillName),
    zoneUntil: pen?.status === "active" && pen.until > Date.now() ? pen.until : 0,
    deadline: day?.date && penaltyOn(player, day.date) ? deadlineOf(day.date, player?.profile, day.extraMin ?? 0) : 0,
  };
}

// What waits in the App Group: taps from widgets/controls, and a place a control asked to open.
export function readQueue() {
  const s = widgetStorage();
  if (!s) return [];
  try {
    const raw = s.box.get(QUEUE_KEY);
    if (!raw) return [];
    s.box.remove(QUEUE_KEY);
    const list = JSON.parse(raw);
    return Array.isArray(list) ? list : [];
  } catch { return []; }
}
export function readPendingOpen() {
  const s = widgetStorage();
  if (!s) return null;
  try {
    const raw = s.box.get(OPEN_KEY);
    if (!raw) return null;
    s.box.remove(OPEN_KEY);
    return openTarget(raw);
  } catch { return null; }
}

// Applies the taps: water for today, a day in a row on the day it was tapped.
async function applyTaps(uid, items) {
  const todo = queueToApply(items, todayKey(), (ms) => todayKey(new Date(ms)));
  if (!todo.length) return 0;
  const { quickLog } = require("./quick");
  const { tickRowOn } = require("./inarow");
  let n = 0;
  for (const it of todo) {
    try {
      if (it.kind === "water") await quickLog(uid, "water");
      else if (it.kind === "row" && it.id) await tickRowOn(uid, it.id, it.date);
      n += 1;
    } catch { /* one failed tap doesn't stop the rest */ }
  }
  return n;
}

// A control or the Action button asked to open a place.
function openPlace(target) {
  if (!target) return;
  if (target === "lock") { require("./blocking").openBlocking("lock"); return; }
  const { queueLink } = require("./links");
  queueLink(target === "rows" ? "quests" : target);
}

// In Shell: writes the summary when it changes, asks iOS to redraw the widgets, and picks up taps when the app opens.
export function useWidgetSync(uid, player) {
  const last = useRef("");
  const json = player ? JSON.stringify(widgetSummary(player, uid)) : "";
  useEffect(() => {
    if (!json || json === last.current) return;
    const s = widgetStorage();
    if (!s) return;
    last.current = json;
    try {
      s.box.set("summary", json);
      s.reload();
      s.reloadControls();
    } catch { /* the widget just stays as it was */ }
  }, [json]);

  const ready = !!player;
  useEffect(() => {
    if (!uid || !ready || !widgetStorage()) return undefined;
    let timers = [];
    const check = () => {
      const target = readPendingOpen();
      if (target) openPlace(target);
      const items = readQueue();
      if (items.length) applyTaps(uid, items).catch(() => {});
    };
    // An intent that opens the app can run a moment after the app is back, so look again shortly after.
    const onActive = () => { timers.forEach(clearTimeout); check(); timers = [700, 2000].map((ms) => setTimeout(check, ms)); };
    onActive();
    const sub = AppState.addEventListener("change", (st) => { if (st === "active") onActive(); });
    return () => { sub.remove(); timers.forEach(clearTimeout); };
  }, [uid, ready]);
}
