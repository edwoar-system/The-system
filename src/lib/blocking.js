// App blocking on the phone (build 1.8.0) and its database writes. The rules live in game/blocking.js;
// this file talks to Screen Time through react-native-device-activity and keeps the phone in step.
// Older builds and the website don't have Screen Time: everything native then says "not available",
// and the rules can still be edited (they start working on the iPhone).
import { useEffect, useRef } from "react";
import { AppState, Platform } from "react-native";
import { doc, runTransaction, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, currentDay } from "./day";
import { ALLOWED_SEL, DEFAULT_LIMITS, LOCK_SEL, MONITORS_KEY, ONLY_OK, ONLY_SEL, TAPPED_SEL, priceFactor, howMax, waysOf, actionsFor, blockedNow, exemptionsDue, lockActive, makePlan, offBlocked, planMonitors, selOf, stateAt, syncPlan, unlockPrice, unlockQuote } from "../game/blocking";
import { todayKey } from "../game/quests";
import { bonusOf, bookUnlock, earnStart, earnTarget, usageOf } from "../game/allowance";
import { needsFirst } from "../game/firstQuests";
import { commitGate, duePatch, loosens, splitPatch } from "../game/commit";
import { afterReset, resetBlocked, savedAfterReset } from "../game/blockReset";
import { isHard } from "../game/hard";
import { PASS_MIN, passState } from "../game/pass";
import { askState } from "../game/friendAsk";
import { MORNING_DEFAULT } from "../game/morning";
import { QUOTES } from "../game/quotes";
import { lockReward } from "../game/bonusPay";
import { shieldInstead } from "../game/battery";
import { boardKey } from "../game/penalty";
import { WAKE_ACT, WAKE_SHIELD, wakeActions, wakeArmFor, wakeLockToSave, wakeRan, wakeRunning } from "../game/wakeLock";
import { dayNum } from "../game/skills";
import { hasNative } from "./systemNative";
import { t } from "../i18n";

export { ALLOWED_SEL };
const COUNTS_KEY = "system_pick_counts";

let mod;
export function RNDA() {
  if (mod !== undefined) return mod;
  mod = null;
  if (Platform.OS !== "ios") return mod;
  try {
    if (!require("expo").requireOptionalNativeModule("ReactNativeDeviceActivity")) return mod;
    mod = require("react-native-device-activity");
  } catch {
    mod = null;
  }
  return mod;
}
const safe = (fn, fallback) => { try { return fn() ?? fallback; } catch { return fallback; } };

export const screenTimeAvailable = () => !!RNDA() && safe(() => RNDA().isAvailable?.() ?? true, false);
export const authStatus = () => safe(() => RNDA()?.getAuthorizationStatus?.(), null);
export const authorized = () => { const m = RNDA(); return !!m && authStatus() === m.AuthorizationStatus?.approved; };
export async function authorize() {
  const m = RNDA();
  if (!m) return false;
  try { await m.requestAuthorization("individual"); } catch { /* the user said no */ }
  try { await m.pollAuthorizationStatus({ pollIntervalMs: 500, maxAttempts: 10 }); } catch { /* keep the last status */ }
  return authorized();
}

// ---------- Picked apps (only on this phone) ----------

export const hasPick = (sel) => !!safe(() => RNDA()?.getFamilyActivitySelectionId(sel), null);
export function pickCounts() { return safe(() => RNDA()?.userDefaultsGet(COUNTS_KEY), {}) ?? {}; }
// The persisted picker saves the selection on the phone by id; we keep only how many apps it holds.
export function savePickCounts(sel, meta) {
  const m = RNDA();
  if (!m) return;
  const counts = { ...pickCounts(), [sel]: { apps: meta?.applicationCount ?? 0, cats: meta?.categoryCount ?? 0, sites: meta?.webDomainCount ?? 0 } };
  safe(() => m.userDefaultsSet(COUNTS_KEY, counts), null);
}
// Forget a pick on this phone (Apple's list opens with nothing ticked). SEL_IDS: where the library keeps them.
const SEL_IDS = "familyActivitySelectionIds";
export function forgetPicks(test) {
  const m = RNDA();
  if (!m) return;
  const gone = typeof test === "function" ? test : (id) => id === test;
  const drop = (all) => Object.fromEntries(Object.entries(all ?? {}).filter(([id]) => !gone(id)));
  safe(() => m.userDefaultsSet(SEL_IDS, drop(m.userDefaultsGet(SEL_IDS))), null);
  safe(() => m.userDefaultsSet(COUNTS_KEY, drop(pickCounts())), null);
}
// How many apps and categories a pick holds; one from before the app counted them is counted now.
export function pickCount(sel) {
  const c = pickCounts()[sel];
  if (c || !hasPick(sel)) return c ?? null;
  const meta = safe(() => RNDA().activitySelectionMetadata({ activitySelectionId: sel }), null);
  if (!meta) return null;
  savePickCounts(sel, meta);
  return { apps: meta.applicationCount ?? 0, cats: meta.categoryCount ?? 0, sites: meta.webDomainCount ?? 0 };
}
export const pickSize = (sel) => { const c = pickCounts()[sel]; return c ? c.apps + c.cats + c.sites : hasPick(sel) ? 1 : 0; };
// Saved app lists (`blocking.lists` = [{ id, name }]): the apps stay on this phone as selection `list_<id>`.
export const listSel = (id) => `list_${id}`;
// Add a list's apps to a rule's (or the lock's) apps: a union, so it only ever blocks more.
export function addListTo(sel, listId) {
  const m = RNDA();
  if (!m || !hasPick(listSel(listId))) return false;
  const r = safe(() => m.union({ activitySelectionId: sel }, { activitySelectionId: listSel(listId) }, { persistAsActivitySelectionId: sel }), null)
    ?? safe(() => (hasPick(sel) ? null : m.union({ activitySelectionId: listSel(listId) }, { activitySelectionId: listSel(listId) }, { persistAsActivitySelectionId: sel })), null);
  if (r) savePickCounts(sel, r);
  return !!r;
}
// Before the picker opens on a committed selection: remember it, so a looser pick can be put back.
export const selToken = (sel) => safe(() => RNDA()?.getFamilyActivitySelectionId(sel), null);
// Looser = apps taken out of a block list, or apps added to the always-allowed list.
export function selLooser(sel, before) {
  const m = RNDA();
  if (!m || !before) return false;
  const old = { activitySelectionToken: before };
  const now = { activitySelectionId: sel };
  return safe(() => (sel === ALLOWED_SEL ? !m.isSubsetOf(now, old) : !m.isSubsetOf(old, now)), false);
}
export function restoreSel(sel, before) {
  const m = RNDA();
  if (!m || !before) return;
  safe(() => m.setFamilyActivitySelectionId({ id: sel, familyActivitySelection: before }), null);
  const meta = safe(() => m.activitySelectionMetadata({ activitySelectionToken: before }), null);
  if (meta) savePickCounts(sel, meta);
}
// Wait mode for picked apps: the looser pick is kept on this phone and applied when its time comes.
const PENDING_SEL = "system_pending_sel";
export const pendingSels = () => safe(() => RNDA()?.userDefaultsGet(PENDING_SEL), {}) ?? {};
export function queueSel(sel, token, at) {
  const m = RNDA();
  if (!m) return;
  safe(() => m.userDefaultsSet(PENDING_SEL, { ...pendingSels(), [sel]: { token, at } }), null);
}
export function cancelSel(sel) {
  const m = RNDA();
  if (!m) return;
  const next = { ...pendingSels() };
  delete next[sel];
  safe(() => m.userDefaultsSet(PENDING_SEL, next), null);
}
function applyDueSels(m, now) {
  const list = pendingSels();
  let changed = false;
  for (const [sel, p] of Object.entries(list)) {
    if (p.at > now) continue;
    restoreSel(sel, p.token);
    delete list[sel];
    changed = true;
  }
  if (changed) safe(() => m.userDefaultsSet(PENDING_SEL, list), null);
}

export const PickerSheet = (props) => {
  const m = RNDA();
  if (!m?.DeviceActivitySelectionSheetViewPersisted) return null;
  const V = m.DeviceActivitySelectionSheetViewPersisted;
  return <V style={{ width: 1, height: 1, position: "absolute" }} {...props} />;
};

// ---------- Shields (the screen you see when you open a blocked app) ----------

// Apple always lays its own dark glass over the colour we pick, so pure black isn't possible (and no picture
// behind it either). The dark blur (UIBlurEffect.Style.dark = 2) over black is the darkest neutral it gets
// (measured on a phone: about #151618; with no blur style Apple uses a grey material, about #202123).
// Two looks (`blocking.shieldColor`, Blocking → Block screen): red (the default since Dec 2026) and the first blue.
const LOOKS = {
  blue: {
    titleColor: { red: 230, green: 240, blue: 255 },
    subtitleColor: { red: 159, green: 203, blue: 255 },
    primaryButtonBackgroundColor: { red: 159, green: 203, blue: 255 },
    primaryButtonLabelColor: { red: 4, green: 8, blue: 18 },
    secondaryButtonLabelColor: { red: 159, green: 203, blue: 255 },
    iconTint: { red: 159, green: 203, blue: 255 },
  },
  red: {
    titleColor: { red: 255, green: 72, blue: 72 },
    subtitleColor: { red: 255, green: 170, blue: 170 },
    primaryButtonBackgroundColor: { red: 214, green: 38, blue: 44 },
    primaryButtonLabelColor: { red: 255, green: 255, blue: 255 },
    secondaryButtonLabelColor: { red: 255, green: 120, blue: 120 },
    iconTint: { red: 255, green: 72, blue: 72 },
  },
};
const C = { backgroundBlurStyle: 2, backgroundColor: { red: 0, green: 0, blue: 0 } };
const hhmm = (h) => { const m = Math.round(h * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };
const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const notifyUnlock = { title: t.blocking.shieldNoteTitle, body: t.blocking.shieldNoteBody, sound: "default", userInfo: { kind: "unlock", body: { kind: "unlock" } } };

// The block screen can't be interactive (Apple draws it from a fixed layout: icon, title, text, two buttons),
// so it carries the seal as its icon and a question + a short quote to stop and think. The seal you hold to
// break is in The System's unlock screen, one tap away.
const SHORT_QUOTES = QUOTES.filter((q) => q.text.length <= 90);

// The seal icon has to be a file in the shared App Group folder. Once copied it stays there, so every session
// first checks for it (copying it to a scratch file only works when it exists, and needs no waiting): the very
// first shields of a session then already show the seal, not Apple's lock symbol.
const ICONS = { blue: "seal-shield.png", red: "seal-shield-red.png" };
const ICON_FILES = { blue: () => require("../../assets/seal-shield.png"), red: () => require("../../assets/seal-shield-red.png") };
const iconReady = { blue: false, red: false };
const groupDir = (m) => { const d = safe(() => m.getAppGroupFileDirectory(), null); return d ? (d.endsWith("/") ? d : `${d}/`) : null; };
function iconOnPhone(m, look = "red") {
  if (iconReady[look]) return true;
  const dir = groupDir(m);
  if (!dir) return false;
  try { m.copyFile(`${dir}${ICONS[look]}`, `${dir}${ICONS[look]}.check`, true); iconReady[look] = true; } catch { /* not copied yet */ }
  return iconReady[look];
}
async function ensureShieldIcon(m, look = "red") {
  if (iconOnPhone(m, look)) return true;
  try {
    const { Asset } = require("expo-asset");
    const a = Asset.fromModule(ICON_FILES[look]());
    await a.downloadAsync();
    const dir = groupDir(m);
    const from = a.localUri ?? (String(a.uri ?? "").startsWith("file:") ? a.uri : null);
    if (!from || !dir) throw new Error(from ? "no shared folder" : "the icon file isn't on the phone");
    m.copyFile(from, `${dir}${ICONS[look]}`, true);
    iconReady[look] = true;
    safe(() => m.userDefaultsSet("system_icon_error", ""), null);
  } catch (e) {
    iconReady[look] = false;
    safe(() => m.userDefaultsSet("system_icon_error", String(e?.message ?? e).slice(0, 200)), null);
  }
  return iconReady[look];
}
// For System check: is the seal icon ready for the block screen, and if not, why.
export function shieldIconState(look = "red") {
  const m = RNDA();
  if (!m) return { ready: false, error: null };
  return { ready: iconOnPhone(m, look), error: safe(() => m.userDefaultsGet("system_icon_error"), null) || null };
}

// Low battery (game/battery.js): the block screen suggests your first small thing instead of the usual question.
// Set by useBlockingSync whenever the player changes, read when the shields are written.
let instead = null;
export const setShieldInstead = (skillName) => { instead = skillName || null; };

function shieldFor(strength, name, until, own = null, look = "red") {
  const seed = Math.floor(Date.now() / 3600000);
  const question = instead ? fill(t.battery.shieldLines[seed % t.battery.shieldLines.length], { skill: instead }) : t.blocking.questions[seed % t.blocking.questions.length];
  const q = SHORT_QUOTES[seed % SHORT_QUOTES.length];
  const line = own ? fill(own, { until }) : fill(strength === "none" ? t.blocking.shieldNone : strength === "coins" ? t.blocking.shieldCoins : t.blocking.shieldFree, { name, until });
  // Build 1.11.0: the block screen fills in how often you tried this app today and a new line each time
  // (targets/ShieldConfiguration; the lines come from writeShieldWords). Older builds get the hourly question.
  const middle = hasNative("tries") ? "{tries}\n{line}" : question;
  const subtitle = `${line}\n\n${middle}${q ? `\n\n“${q.text}” ${q.who}` : ""}`;
  const icon = iconReady[look] ? { iconAppGroupRelativePath: ICONS[look] } : { iconSystemName: strength === "none" ? "lock.fill" : "lock.shield" };
  const config = { ...C, ...(LOOKS[look] ?? LOOKS.red), title: t.blocking.shieldTitle, subtitle, ...icon, primaryButtonLabel: strength === "none" ? t.blocking.shieldOk : t.blocking.shieldOpen };
  if (strength !== "none") config.secondaryButtonLabel = t.blocking.shieldOk;
  // countTry: every press counts as a try at that app today; rememberTapped: the unlock button keeps the app you
  // tapped, so the unlock screen can open only that one (both from build 1.11.0, ignored before).
  const actions = strength === "none"
    ? { primary: { behavior: "close", countTry: true } }
    : { primary: { behavior: "close", countTry: true, rememberTapped: true, actions: [{ type: "sendNotification", payload: notifyUnlock }] }, secondary: { behavior: "close", countTry: true } };
  return { config, actions };
}

// The lines the block screen goes through (one per try, starting somewhere else each day) and its two sentences.
function writeShieldWords(m) {
  if (!hasNative("tries")) return;
  const base = instead ? t.battery.shieldLines.map((l) => fill(l, { skill: instead })) : t.blocking.questions;
  const k = dayNum(todayKey()) % base.length;
  safe(() => m.userDefaultsSet("system_shield_lines", [...base.slice(k), ...base.slice(0, k)]), null);
  safe(() => m.userDefaultsSet("system_shield_try1", t.blocking.shieldTry1), null);
  safe(() => m.userDefaultsSet("system_shield_tryn", t.blocking.shieldTryN), null);
}
// Tries today on the block screen (all apps together), for System check.
export function shieldTriesToday() {
  const st = safe(() => RNDA()?.userDefaultsGet("system_shield_tries"), null);
  return st?.date === todayKey() ? Number(st.total) || 0 : 0;
}

// The app you tapped "Unlock in The System" on, when that was in the last 10 minutes: { at, name } (name only when
// iOS gave it to the shield). The unlock screen can then open only that app (TAPPED_SEL).
const TAPPED_FRESH_MS = 3 * 60000; // longer ago: it could have been another app since
export function tappedApp(now = Date.now()) {
  const m = RNDA();
  if (!m || !hasNative("tapped")) return null;
  const at = Number(safe(() => m.userDefaultsGet("system_tapped_at"), 0)) || 0;
  if (!at || now - at > TAPPED_FRESH_MS || at > now + 60000 || !hasPick(TAPPED_SEL)) return null;
  const name = safe(() => m.userDefaultsGet("system_tapped_name"), null);
  return { at, name: typeof name === "string" && name.trim() ? name.trim().slice(0, 40) : null };
}

function writeShields(m, plan) {
  writeShieldWords(m);
  for (const r of plan.rules) {
    // Autopilot's rules (game/autopilot.js) say what they're for: the work first, or the evening lock.
    const own = r.auto === "ap" ? (r.kind === "bedtime" ? t.autopilot.shieldNight : t.autopilot.shieldGate) : null;
    const { config, actions } = shieldFor(r.strength, r.name || t.blocking.kinds[r.kind], hhmm(r.to), own, plan.shield);
    m.updateShieldWithId(config, actions, `r_${r.id}`);
    if (r.apps !== "all") { m.userDefaultsSet(`shieldConfigurationForSelection_${selOf(r.id)}`, config); m.userDefaultsSet(`shieldActionsForSelection_${selOf(r.id)}`, actions); }
  }
  if (plan.lockNow) {
    const until = new Date(plan.lockNow.until);
    const { config, actions } = shieldFor(plan.lockNow.strength, t.blocking.lockName, hhmm(until.getHours() + until.getMinutes() / 60), plan.lockNow.penalty ? t.penalty.shieldLine : null, plan.shield);
    m.updateShieldWithId(config, actions, "lock");
    m.userDefaultsSet(`shieldConfigurationForSelection_${LOCK_SEL}`, config);
    m.userDefaultsSet(`shieldActionsForSelection_${LOCK_SEL}`, actions);
  }
}

// ---------- The phone as `io` for syncPlan ----------

function phoneIO(m) {
  return {
    activities: () => safe(() => m.getActivities(), []),
    stop: (names) => safe(() => m.stopMonitoring(names), null),
    configure: (name, callbackName, actions) => m.configureActions({ activityName: name, callbackName, actions }),
    start: (name, schedule) => { const p = m.startMonitoring(name, schedule, []); p?.catch?.((e) => safe(() => m.userDefaultsSet("system_last_error", `${name}: ${e?.message ?? e}`), null)); },
    run: (actions) => runNow(m, actions),
    get: (k) => safe(() => m.userDefaultsGet(k), undefined),
    set: (k, v) => safe(() => m.userDefaultsSet(k, v), null),
  };
}

// Apply a list of Screen Time actions right now, from the app (the extension runs the same lists).
function runNow(m, actions) {
  for (const a of actions) {
    try {
      if (a.type === "clearWhitelist") m.clearWhitelist();
      else if (a.type === "addSelectionToWhitelist") {
        const sel = a.familyActivitySelection?.activitySelectionId;
        if (sel && pickSize(sel) > 0) m.addSelectionToWhitelistAndUpdateBlock({ activitySelectionId: sel }, "system");
      } else if (a.type === "resetBlocks") m.resetBlocks("system");
      else if (a.type === "disableBlockAllMode") m.disableBlockAllMode("system");
      else if (a.type === "enableBlockAllMode") {
        const cfg = m.userDefaultsGet(`shieldConfiguration_${a.shieldId}`);
        const act = m.userDefaultsGet(`shieldActions_${a.shieldId}`);
        if (cfg && act) m.updateShield(cfg, act, "system");
        m.enableBlockAllMode("system");
      } else if (a.type === "blockSelection") {
        if (pickSize(a.familyActivitySelectionId) > 0) m.blockSelection({ activitySelectionId: a.familyActivitySelectionId }, "system");
      } else if (a.type === "setWebContentFilterPolicy") m.setWebContentFilterPolicy(a.policy, "system");
      else if (a.type === "clearWebContentFilterPolicy") m.clearWebContentFilterPolicy("system");
    } catch { /* keep going: one missing selection mustn't stop the rest */ }
  }
}

// Make the phone follow the plan now (and a few times more, in case a restarted monitor fires late).
const timers = [];
export function syncPhone(plan, now = Date.now()) {
  const m = RNDA();
  if (!m || !authorized()) return null;
  timers.splice(0).forEach(clearTimeout);
  applyDueSels(m, now);
  if (!iconOnPhone(m, plan.shield)) ensureShieldIcon(m, plan.shield).then((ok) => { if (ok) writeShields(m, plan); });
  // Picked apps only: a rule whose apps weren't picked on this phone blocks nothing (the screen says so).
  writeShields(m, plan);
  try {
    m.clearWhitelist();
    if (pickSize(ALLOWED_SEL) > 0) m.addSelectionToWhitelistAndUpdateBlock({ activitySelectionId: ALLOWED_SEL }, "system");
  } catch { /* no allowed list */ }
  const res = syncPlan(phoneIO(m), plan, now);
  for (const d of [2000, 10000, 30000, 90000]) timers.push(setTimeout(() => runNow(m, actionsFor(stateAt(plan, Date.now()))), d));
  return res;
}

// ---------- The phone-free start when you stop your alarm (build 1.11.0) ----------
// Promised last night (players.commit) with "Start it when I stop my alarm" on (blocking.wakeAuto): the app arms it
// for that morning (03:00–13:00). Stopping a The System alarm in that window starts the "wake" monitor on the phone
// (modules/system-native systemStartWakeLock) without opening the app: everything sealed for the minutes you chose,
// no way out, under its own block screen ("wake", so a lock running at night keeps its own). Which start and end it
// applies depends on when you stop the alarm, so the arm carries the plan's states over the whole window (`starts`,
// `ends`) and the phone picks the right ones. While it runs, another monitor's change applies its start again
// (targets/ActivityMonitor), so a rule ending at your wake time can't lift it. When the app opens, the lock becomes
// the usual lockNow (why "nophone"), so the plan and the quest know it.
// The pure parts (the arm, the lock to save, the actions by time) are in game/wakeLock.js.
const wakeStartedAt = (m) => Number(safe(() => m.userDefaultsGet("system.wakeStarted"), 0)) || 0;
function wakeStarted(m, player, now) {
  if (!m || !hasNative("wakeLock")) return null;
  return wakeLockToSave(player, wakeStartedAt(m), safe(() => m.userDefaultsGet("system.wakeArm"), null), now);
}
let wakeSavedAt = 0;
function saveWakeLock(uid, lock, player) {
  if (Date.now() - wakeSavedAt < 15000) return;
  wakeSavedAt = Date.now();
  saveBlocking(uid, { lockNow: asReplace(player?.blocking?.lockNow, lock) }).catch(() => { wakeSavedAt = 0; });
}
function armWake(m, player, plan, now) {
  if (!m || !hasNative("wakeLock") || !authorized()) return;
  const started = wakeStartedAt(m);
  const prev = safe(() => m.userDefaultsGet("system.wakeArm"), null);
  // Running now: only its end follows the plan as it is now (the lock is in it once saved), and the arm stays so
  // the extension keeps it on.
  if (wakeRunning(prev, started, now)) {
    const end = started + (Number(prev.min) || 60) * 60000;
    safe(() => m.configureActions({ activityName: WAKE_ACT, callbackName: "intervalDidEnd", actions: actionsFor(stateAt(plan, end + 1000)) }), null);
    return;
  }
  const arm = wakeArmFor(player, now);
  if (!arm) {
    if (prev) safe(() => m.userDefaultsRemove("system.wakeArm"), null);
    // A finished "wake" monitor would only take a place among Apple's 20: let it go.
    if ((safe(() => m.getActivities(), []) ?? []).includes(WAKE_ACT)) safe(() => m.stopMonitoring([WAKE_ACT]), null);
    return;
  }
  if (wakeRan(arm, started)) return; // this morning's already ran: the phone won't start it twice
  const { config, actions } = shieldFor("none", t.blocking.lockName, "", fill(t.blocking.shieldWake, { n: arm.min }), plan.shield);
  safe(() => m.updateShieldWithId(config, actions, WAKE_SHIELD), null);
  const { starts, ends } = wakeActions(plan, arm);
  // The phone writes the right ones when it starts; these are there for an older copy of the arm.
  safe(() => m.configureActions({ activityName: WAKE_ACT, callbackName: "intervalDidStart", actions: starts[0].actions }), null);
  safe(() => m.configureActions({ activityName: WAKE_ACT, callbackName: "intervalDidEnd", actions: ends[0].actions }), null);
  safe(() => m.userDefaultsSet("system.wakeArm", { ...arm, starts, ends }), null);
}
// The lock the alarm started this morning, read from the phone (before the app has saved it): { from, until } or null.
export function wakeLockToday(now = Date.now()) {
  const m = RNDA();
  if (!m || !hasNative("wakeLock")) return null;
  const arm = safe(() => m.userDefaultsGet("system.wakeArm"), null);
  const started = wakeStartedAt(m);
  if (!wakeRan(arm, started) || todayKey(new Date(started)) !== todayKey(new Date(now))) return null;
  return { from: started, until: started + (Number(arm.min) || 60) * 60000 };
}
// For System check: armed for which morning, started when, and the last error.
export function wakeState() {
  const m = RNDA();
  if (!m || !hasNative("wakeLock")) return null;
  return { arm: safe(() => m.userDefaultsGet("system.wakeArm"), null), started: Number(safe(() => m.userDefaultsGet("system.wakeStarted"), 0)) || 0, error: safe(() => m.userDefaultsGet("system.wakeError"), null) };
}

// In Shell: keep the phone in step when the rules or sleep times change, and whenever the app opens or closes.
// Also lifts a morning/quests rule once that's done.
export function useBlockingSync(uid, player) {
  const live = useRef(player);
  live.current = player;
  const day = player ? currentDay(player, uid) : null;
  const morningDone = morningComplete(player, day);
  // A day without main quests (away, a rest day): nothing to do first, so nothing to wait for.
  const questsDone = !!day && !needsFirst(player) && (day.mains ?? []).every((m) => m.done);
  const inst = player ? shieldInstead(player, boardKey(player)) : null;
  const key = JSON.stringify([player?.blocking ?? null, player?.profile?.wake, player?.profile?.bed, player?.profile?.wakeGoal, player?.profile?.bedGoal, morningDone, questsDone, inst, player?.commit ?? null]);
  useEffect(() => {
    if (!uid || !player || !screenTimeAvailable()) return;
    setShieldInstead(inst);
    const now = Date.now();
    // The alarm started the phone-free lock while the app was closed: save it first, so this sync can't lift it
    // (the sync runs again when it comes back from the database).
    const wl = wakeStarted(RNDA(), player, now);
    if (wl) { saveWakeLock(uid, wl, player); if (wl.until > now) return; }
    const plan = makePlan(player.blocking, player.profile, now);
    if (applyDuePending(uid, player)) return;
    const due = exemptionsDue(plan, { morningDone, questsDone }, now);
    if (Object.keys(due).length) { saveBlocking(uid, { exempt: { ...(player.blocking?.exempt ?? {}), ...due } }).catch(() => {}); return; }
    syncPhone(plan, now);
    armWake(RNDA(), player, plan, now);
  }, [key, uid]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!uid) return undefined;
    const sub = AppState.addEventListener("change", (s) => {
      const p = live.current;
      if (!p || !screenTimeAvailable()) return;
      if (s === "active" && applyDuePending(uid, p)) return; // the sync runs again when the saved change comes back
      const wl = wakeStarted(RNDA(), p, Date.now());
      if (wl) { saveWakeLock(uid, wl, p); if (wl.until > Date.now()) return; }
      if (s === "active" || s === "background") { setShieldInstead(shieldInstead(p, boardKey(p))); syncPhone(makePlan(p.blocking, p.profile, Date.now())); }
    });
    return () => sub.remove();
  }, [uid]);
}

export function morningComplete(player, day) {
  // Ticked off on the board: also the short routine of a morning with little time, which has fewer things than your list.
  if (day?.start?.done) return true;
  const items = player?.morning?.items ?? MORNING_DEFAULT;
  return items.length > 0 && items.every((id) => day?.startTicks?.[id]);
}

// ---------- Database writes ----------

const ref = (uid) => doc(db, "players", uid);
export const saveBlocking = (uid, patch) => setDoc(ref(uid), { blocking: patch, updatedAt: serverTimestamp() }, { merge: true });

// Rules are saved whole (a list can't be merged), and only if they still fit Apple's 20 schedules.
export const saveRules = (uid, rules) => saveBlocking(uid, { rules });

// Save a change to your blocking through your commitment (game/commit.js). Tightening saves now;
// loosening waits (queued), costs coins, or uses this period's one change. Returns { queued, paid }.
export async function commitSave(uid, patch) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    const p = snap.data() ?? {};
    const b = p.blocking ?? {};
    const now = Date.now();
    if (!loosens(b, patch).length) { tx.set(ref(uid), { blocking: patch, updatedAt: serverTimestamp() }, { merge: true }); return { queued: 0, paid: 0 }; }
    const gate = commitGate(b, now);
    if (!gate.ok) throw new Error("once");
    if (gate.mode === "wait") {
      const { now: soon, queued } = splitPatch(b, patch, gate.at);
      tx.set(ref(uid), { blocking: { ...soon, pending: [...(b.pending ?? []), ...queued] }, updatedAt: serverTimestamp() }, { merge: true });
      return { queued: queued.length, paid: 0, at: gate.at };
    }
    if (gate.mode === "coins") {
      if ((p.coins ?? 0) < gate.coins) throw new Error("coins");
      tx.set(ref(uid), { blocking: patch, coins: p.coins - gate.coins, coinsSpent: (p.coinsSpent ?? 0) + gate.coins, updatedAt: serverTimestamp() }, { merge: true });
      return { queued: 0, paid: gate.coins };
    }
    // timer: the screen made you wait already; once: uses this period's change.
    tx.set(ref(uid), { blocking: { ...patch, ...(gate.mode === "once" ? { lastLoosen: now } : {}) }, updatedAt: serverTimestamp() }, { merge: true });
    return { queued: 0, paid: 0 };
  });
}
// A looser app pick on a committed rule (coins / once): pay for it or use the change. Wait mode queues it on the phone.
export async function commitPick(uid) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    const p = snap.data() ?? {};
    const b = p.blocking ?? {};
    const gate = commitGate(b, Date.now());
    if (!gate.ok) throw new Error("once");
    if (gate.mode === "coins") {
      if ((p.coins ?? 0) < gate.coins) throw new Error("coins");
      tx.set(ref(uid), { coins: p.coins - gate.coins, coinsSpent: (p.coinsSpent ?? 0) + gate.coins, updatedAt: serverTimestamp() }, { merge: true });
    } else if (gate.mode === "once") tx.set(ref(uid), { blocking: { lastLoosen: Date.now() }, updatedAt: serverTimestamp() }, { merge: true });
    return gate;
  });
}
export const cancelPending = (uid, player, id) => saveBlocking(uid, { pending: (player.blocking?.pending ?? []).filter((x) => x.id !== id) });
// Queued changes whose wait is over: applied when the app opens.
export function applyDuePending(uid, player) {
  const patch = duePatch(player?.blocking, Date.now());
  return patch ? saveBlocking(uid, patch) : null;
}

// Today's main quests, for the quest deal (game/allowance.js).
export function questCtx(player, uid) {
  const day = player ? currentDay(player, uid) : null;
  const mains = day?.mains ?? [];
  return { mainsDone: mains.filter((m) => m.done).length, mainsAll: mains.length };
}
// Picked-apps rules whose pick (on this phone) holds only apps and websites: they can open on their own
// (unlockQuote `appsOnly`). A pick with whole categories, or one we don't know the size of, can't.
export function appsOnlyRules(rules) {
  return (rules ?? []).filter((r) => {
    if (r.apps === "all") return false;
    const c = pickCount(selOf(r.id));
    return !!c && c.cats === 0 && c.apps + c.sites > 0;
  }).map((r) => r.id);
}
// Everything unlockQuote needs from outside the rules.
export const unlockCtx = (player, uid) => ({ ...questCtx(player, uid), earnReps: earnStart(player), appsOnly: appsOnlyRules(player?.blocking?.rules), web: !screenTimeAvailable() });

// Open only the apps you pick (game/blocking.js ONLY_SEL): what the chosen option may open of your pick, worked out
// with Screen Time's own set maths and kept as ONLY_OK (quote.only = { in, out }, unlockQuote). Returns { n } (apps and
// websites that open) or null when it can't be worked out (no pick, web, an old build).
const by = (id) => ({ activitySelectionId: id });
const TMP = `${ONLY_SEL}_tmp`;
function toOk(m, sources, inside, out) {
  const count = (r) => (r ? (r.applicationCount ?? 0) + (r.webDomainCount ?? 0) : 0);
  const keep = (id) => ({ persistAsActivitySelectionId: id });
  // Several selections together, kept as `into`.
  const together = (sels, into) => sels.reduce((r, sel, k) => m.union(by(k ? into : sel), by(sel), keep(into)), null);
  try {
    let res = together(sources, ONLY_OK);
    if (inside) { together(inside.map(selOf), TMP); res = m.intersection(by(ONLY_OK), by(TMP), keep(ONLY_OK)); }
    for (const id of out) res = m.difference(by(ONLY_OK), by(selOf(id)), keep(ONLY_OK));
    savePickCounts(ONLY_OK, res);
    return { n: count(res) };
  } catch {
    return null;
  }
}
export function prepareOnly(quote, src = ONLY_SEL) {
  const m = RNDA();
  if (!m || !quote?.only || !hasPick(src)) return null;
  return toOk(m, [src], quote.only.in, quote.only.out);
}
// One whole block that holds a category, while an all-apps block is on: iOS lets single apps through that, never a
// category, and doesn't say which apps are in one. So you tick the block's categories once in Apple's list with every
// app in them included (kept as catSel(id)): from then on the block opens on its own and everything else stays shut.
export const catSel = (id) => `cats_${id}`;
// Ticked, and still the block's own categories (all of them, no others)?
export function catsReady(id) {
  const m = RNDA();
  const mine = pickCount(selOf(id));
  const seen = m && hasPick(catSel(id)) ? safe(() => m.activitySelectionMetadata(by(catSel(id))), null) : null;
  if (!mine || !seen || !(seen.applicationCount > 0)) return false;
  const both = safe(() => m.intersection(by(catSel(id)), by(selOf(id)), {}), null)?.categoryCount ?? 0;
  return both === mine.cats && both === (seen.categoryCount ?? 0);
}
export function prepareBlock(quote) {
  const m = RNDA();
  if (!m || quote?.needs !== "cats" || !catsReady(quote.chosen)) return null;
  return toOk(m, [selOf(quote.chosen), catSel(quote.chosen)], null, quote.walls ?? []);
}
// The option that opens the app you tapped or picked: the first (best) one that opens all of it, else the one that
// opens the most of it. quotes = game/blocking.js onlyQuotes. Returns { pick, n } with ONLY_OK set for it, or null.
// sealedPicks (for the tapped app) = the picked-apps rules that block now. iOS sometimes gives the block screen another
// token for the same app than its own picker did (known since iOS 17.5): then it's in none of them, opening it would do
// nothing, and you pick it yourself. Not checked when it's blocked with its category (build 1.12.0: "cat").
const inOneOf = (m, src, ids) => ids.some((id) => {
  const r = safe(() => m.intersection({ activitySelectionId: src }, { activitySelectionId: selOf(id) }, {}), null);
  return (r?.applicationCount ?? 0) + (r?.webDomainCount ?? 0) > 0;
});
export function bestOnly(quotes, src = ONLY_SEL, sealedPicks = null) {
  const m = RNDA();
  if (!m) return null;
  if (src === TAPPED_SEL && sealedPicks && safe(() => m.userDefaultsGet("system_tapped_how"), null) !== "cat" && !inOneOf(m, src, sealedPicks)) return null;
  const c = src === ONLY_SEL ? pickCounts()[ONLY_SEL] : null;
  // A ticked category would open everything in it (iOS lets the whole category through): never with "only this app".
  if (c?.cats > 0) return { n: 0, cats: true };
  const want = c ? c.apps + c.sites : 1;
  let best = null;
  for (const q of quotes ?? []) {
    const n = prepareOnly(q, src)?.n ?? 0;
    if (n > 0 && (!best || n > best.n)) best = { pick: q.chosen, n, q };
    if (n > 0 && n >= want) break;
  }
  if (!best) return null;
  prepareOnly(best.q, src);
  return { pick: best.pick, n: best.n };
}
// What an unlock leaves open: what = "pass" | "all" | "app" (the one you picked) | "block" (with its names).
export function openNow(player, now = Date.now()) {
  const b = player?.blocking;
  const u = b?.unlock;
  if (!u || now < (u.from ?? 0) || now >= (u.until ?? 0)) return null;
  const ids = u.block ? [u.block] : u.rules ?? [];
  const what = u.pass ? "pass" : u.only && !u.block ? "app" : ids.length ? "block" : "all";
  return { until: u.until, what, rules: (b.rules ?? []).filter((r) => ids.includes(r.id)) };
}
// What this phone really blocks and lets through right now (counts only), for System check.
export function phoneBlocks() {
  const last = safe(() => RNDA()?.userDefaultsGet("lastBlockUpdate"), null);
  if (!last) return null;
  return { all: !!last.blockingAllModeEnabled, sealed: (Number(last.blocklistAppCount) || 0) + (Number(last.blocklistCategoryCount) || 0), through: Number(last.whitelistAppCount) || 0 };
}

// Unlock for `minutes`: checks the strength, limits, allowances and coins again inside a transaction.
// The unlock replaces the last one whole (asReplace): a merge write kept its old keys, so after one emergency pass
// every later unlock was a pass too and opened everything (found Dec 29), and yesterday's opens stayed counted.
// how: pay | read | free | quests | earn (UnlockSheet). proof: { readMs } for read, { reps } for earn.
export async function unlockFor(uid, minutes, pick = null, how = "pay", proof = {}) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    const p = snap.data() ?? {};
    const now = Date.now();
    // Ask a friend: only with a yes that isn't used yet; it opens for the minutes they gave.
    let askRef = null;
    let given = Infinity;
    if (how === "friend") {
      if (!proof.askId) throw new Error("friend");
      askRef = doc(db, "unlockAsks", proof.askId);
      const a = (await tx.get(askRef)).data();
      if (!a || a.uid !== uid || askState(a, now) !== "yes") throw new Error("friend");
      given = a.answer?.minutes ?? 0;
      if (given < 1) throw new Error("friend");
    }
    const date = todayKey();
    const plan = makePlan(p.blocking, p.profile, now);
    const quote = unlockQuote(plan, p.blocking, now, date, p.profile, pick, unlockCtx(p, uid));
    if (!quote.ok) throw new Error(quote.reason);
    if (!waysOf(quote).includes(how)) throw new Error(how === "pay" ? "limit" : "gone");
    if (how === "read" && (proof.readMs ?? 0) < (quote.read?.min ?? 0) * 60000 - 1500) throw new Error("read");
    if (how === "earn" && (proof.reps ?? 0) < earnTarget(quote.earn, proof.ex ?? "pushup")) throw new Error("earn");
    // Only the apps you picked, or a whole block that holds a category (needs: "cats"): offered for this option, and
    // worked out on this phone just before (prepareOnly, prepareBlock).
    const only = !!proof.only;
    const block = !only && quote.needs === "cats";
    if (only && !quote.only) throw new Error("only");
    if ((only || block) && !(pickSize(ONLY_OK) > 0)) throw new Error(block ? "cats" : "only");
    const m = Math.max(1, Math.min(Number(minutes) || 0, howMax(quote, how), given));
    const price = unlockPrice(quote, m, how, only);
    if ((p.coins ?? 0) < price) throw new Error("coins");
    const paid = quote.coins && how === "pay";
    const used = p.blocking?.unlocks?.date === date ? p.blocking.unlocks.n ?? 0 : 0;
    const usedMin = p.blocking?.used?.date === date ? p.blocking.used.min ?? 0 : 0;
    const until = now + Math.round(m * 60000);
    const rules = (p.blocking?.rules ?? []).filter((r) => quote.ruleIds.includes(r.id));
    const booked = bookUnlock(usageOf(p.blocking, date), bonusOf(p.blocking, date), { rules, how: quote.coins ? how : "pay", minutes: m, freeHow: quote.freeHow, now, until });
    // Only "Everything" opens everything; one block opens that block, also when another one starts in the meantime.
    const everything = quote.chosen === "all";
    const blocking = {
      ...(p.blocking ?? {}),
      unlock: only || block ? { from: now, until, date, how, rules: [], only: true, ...(block ? { block: quote.chosen } : {}) }
        : { from: now, until, date, how, ...(everything ? {} : { rules: quote.ruleIds }), ...(quote.through?.length && !everything ? { through: quote.through } : {}) },
      unlocks: paid ? { date, n: used + 1 } : p.blocking?.unlocks ?? { date, n: used },
      ruleUnlocks: booked.usage, // rise per paid unlock, free opens, minutes towards the cap, cooldowns
      bonus: booked.bonus, // the all-quests gift and earn-it uses today
      used: { date, min: usedMin + m }, // unlocked minutes today (for the "more you use, the dearer" surcharge)
      ...(askRef ? { asking: null } : {}),
    };
    if (planMonitors(makePlan(blocking, p.profile, now), now).error) throw new Error("full");
    tx.set(ref(uid), { blocking: asReplace(p.blocking, blocking), coins: (p.coins ?? 0) - price, updatedAt: serverTimestamp() }, { merge: true });
    if (askRef) tx.update(askRef, { used: true });
    return { price, until, how, minutes: m };
  });
}

// Spend an emergency pass: everything opens for PASS_MIN minutes (game/pass.js). Settings stay as they are.
export async function spendPass(uid) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    const p = snap.data() ?? {};
    const now = Date.now();
    const st = passState(p, now);
    if (!st.ok) throw new Error(st.reason === "week" ? "pass-week" : "pass-none");
    const until = now + PASS_MIN * 60000;
    const blocking = { ...(p.blocking ?? {}), unlock: { from: now, until, date: todayKey(), pass: true } };
    tx.set(ref(uid), { blocking: asReplace(p.blocking, blocking), passes: st.n - 1, passUsedAt: now, updatedAt: serverTimestamp() }, { merge: true });
    return { until };
  });
}

// Lock in now (or the Wind down sleep lock): apps "all" | "pick", strength, until (ms).
export async function lockNow(uid, player, { until, apps, strength, why = null }) {
  const now = Date.now();
  const lock = { from: now, until, apps, strength, ...(why ? { why } : {}) };
  const plan = makePlan({ ...(player.blocking ?? {}), lockNow: lock }, player.profile, now);
  if (planMonitors(plan, now).error) throw new Error("full");
  await saveBlocking(uid, { lockNow: asReplace(player.blocking?.lockNow, lock) });
  return lock;
}

// A "Lock in now" kept to its end pays once (game/bonusPay.js lockReward). Returns the reward or null.
export async function payLock(uid) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    const today = todayKey();
    const r = lockReward(p, Date.now(), today);
    if (!r) return null;
    tx.set(ref(uid), {
      lockPaid: { from: r.from, date: today, day: r.paidToday + r.coins },
      ...(r.coins ? { coins: (p.coins ?? 0) + r.coins, feats: { locks: (p.feats?.locks ?? 0) + 1 } } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return r;
  });
}

// End a lock early: free → free, coins → the unlock price for the time left, none → not possible.
export function endLockPrice(player, now = Date.now()) {
  const l = player?.blocking?.lockNow;
  if (!l || l.until <= now) return null;
  if (l.strength === "none") return { ok: false };
  const left = (l.until - now) / 60000;
  const f = priceFactor(player.blocking, player.profile, now, todayKey());
  return { ok: true, price: l.strength === "coins" ? Math.ceil((left / 15) * (player.blocking?.price ?? DEFAULT_LIMITS.price) * f.factor) : 0 };
}
export async function endLock(uid) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    const p = snap.data() ?? {};
    const q = endLockPrice(p);
    if (!q?.ok) throw new Error("none");
    if ((p.coins ?? 0) < q.price) throw new Error("coins");
    tx.set(ref(uid), { blocking: { ...(p.blocking ?? {}), lockNow: null }, coins: (p.coins ?? 0) - q.price, updatedAt: serverTimestamp() }, { merge: true });
    return q.price;
  });
}

// The master switch (refused while a "none" rule or lock is blocking, or in Hard mode).
export async function setBlockingOn(uid, player, on, hard) {
  const plan = makePlan(player.blocking, player.profile, Date.now());
  if (!on) { const why = offBlocked(plan, { hard, lockWhile: !!player.blocking?.lockWhile }); if (why) throw new Error(why); }
  return commitSave(uid, { on });
}

// Reset app blocking (game/blockReset.js): your rules, locks, lists, limits and the apps you ticked go, on the account
// and on this phone; coins, EXP and streak stay. A commitment still counts: "coins" is paid here, the timer and the
// question come from the screen.
export async function resetBlocking(uid) {
  const after = await runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    const now = Date.now();
    const stop = resetBlocked(p.blocking, p.profile, { hard: isHard(p), now });
    if (stop) throw new Error(`reset:${stop.why}`);
    const gate = commitGate(p.blocking ?? {}, now);
    if (!gate.ok) throw new Error("once");
    const cost = gate.mode === "coins" ? gate.coins : 0;
    if ((p.coins ?? 0) < cost) throw new Error("coins");
    const blocking = afterReset(p.blocking, p.autopilot, now);
    const saved = savedAfterReset(p.autopilot);
    // A Slowly stop plan for an app is a daily cap on a rule: without the rule it would count every day as kept.
    const ids = new Set(blocking.rules.map((r) => r.id));
    const tapers = (p.tapers ?? []).filter((x) => x.kind !== "app" || ids.has(x.ruleId));
    tx.set(ref(uid), {
      blocking: p.blocking ? asReplace(p.blocking, blocking) : blocking,
      ...(blocking.rules.length && saved ? { autopilot: { saved } } : {}),
      ...(tapers.length !== (p.tapers ?? []).length ? { tapers } : {}),
      ...(cost ? { coins: p.coins - cost, coinsSpent: (p.coinsSpent ?? 0) + cost } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return { blocking, profile: p.profile };
  });
  cleanPhone(after.blocking, after.profile);
  return true;
}
// Wipes what the phone keeps for blocking (picks, waiting picks, schedules, blocks), then builds it up again from
// what's left, so nothing from before can linger.
function cleanPhone(blocking, profile) {
  const m = RNDA();
  if (!m) return;
  const keep = new Set((blocking.rules ?? []).map((r) => selOf(r.id)));
  forgetPicks((id) => !keep.has(id));
  safe(() => m.userDefaultsSet(PENDING_SEL, {}), null);
  for (const k of ["system_tapped_at", "system_tapped_name"]) safe(() => m.userDefaultsRemove(k), null);
  const mine = (safe(() => m.getActivities(), []) ?? []).filter((n) => n.startsWith("r_") || n.startsWith("o_"));
  // Stopping a schedule can still run its end actions: take those away first.
  for (const n of mine) safe(() => m.cleanUpAfterActivity(n), null);
  if (mine.length) safe(() => m.stopMonitoring(mine), null);
  safe(() => m.userDefaultsSet(MONITORS_KEY, {}), null);
  safe(() => m.clearWhitelist(), null);
  safe(() => m.disableBlockAllMode("reset"), null);
  safe(() => m.resetBlocks("reset"), null);
  safe(() => m.clearWebContentFilterPolicy("reset"), null);
  syncPhone(makePlan(blocking, profile));
}

export { blockedNow, lockActive };

// Open the App blocking screen from anywhere (Settings, Wind down, a shield notification); Shell shows it.
const openers = new Set();
export const onOpenBlocking = (fn) => { openers.add(fn); return () => openers.delete(fn); };
// part: opens on that page or line (Blocking.js PAGES and MORE): "lock" from the Lock in button, "reset" from Settings → Reset.
export const openBlocking = (part = null) => openers.forEach((fn) => fn(typeof part === "string" ? part : null));
// The unlock screen (UnlockSheet), from the block screen's notification, the shop and thesystem://do/unlock.
const gateOpeners = new Set();
export const onOpenGate = (fn) => { gateOpeners.add(fn); return () => gateOpeners.delete(fn); };
export const openGate = (pick = null) => gateOpeners.forEach((fn) => fn(pick));
