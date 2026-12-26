// Local notifications on the phone: permission, scheduling the plan from game/notify.js, and taps.
// Nothing runs on the website.
import { Platform } from "react-native";
import * as Notifications from "expo-notifications";
import { notificationPlan } from "../game/notify";
import { badgeOn } from "../game/phone";
import { slotsFor } from "../game/pace";

export const notifySupported = Platform.OS !== "web";

export function setupNotifications() {
  if (!notifySupported) return;
  Notifications.setNotificationHandler({
    // The badge-only one (no words) shows nothing.
    handleNotification: async (n) => {
      const c = n?.request?.content ?? {};
      const words = !!(c.title || c.body);
      return { shouldShowBanner: words, shouldShowList: words, shouldPlaySound: words, shouldSetBadge: false };
    },
  });
}

// "granted" | "denied" | "undetermined" | "unsupported"
export async function notifyPermission() {
  if (!notifySupported) return "unsupported";
  const p = await Notifications.getPermissionsAsync();
  if (p.granted || p.ios?.status === Notifications.IosAuthorizationStatus.PROVISIONAL) return "granted";
  return p.canAskAgain === false || p.status === "denied" ? "denied" : "undetermined";
}

export async function askNotifyPermission() {
  if (!notifySupported) return "unsupported";
  const now = await notifyPermission();
  if (now !== "undetermined") return now;
  const p = await Notifications.requestPermissionsAsync();
  return p.granted ? "granted" : "denied";
}

// Replaces everything scheduled with the current plan. Skips the work when the plan didn't change.
let lastPlan = null;
export async function syncNotifications(player, uid) {
  if (!notifySupported || !player || !uid) return;
  if ((await notifyPermission()) !== "granted") return;
  const plan = notificationPlan(player, uid);
  // The red number on the app icon (opt-in, game/phone.js): at the start of a new day it shows how many main quests
  // wait (a silent notification sets it), and the app puts the real number there once it opens.
  const badge = badgeOn(player) ? { at: nextDayStart(), n: slotsFor(player) } : null;
  const sig = plan.map((n) => `${n.id}@${n.date.getTime()}:${n.body}`).join("|") + (badge ? `|B${badge.n}@${badge.at}` : "");
  if (sig === lastPlan) return;
  lastPlan = sig;
  await Notifications.cancelAllScheduledNotificationsAsync();
  for (const n of plan) {
    await Notifications.scheduleNotificationAsync({
      identifier: n.id,
      content: { title: n.title, body: n.body, data: n.data },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: n.date },
    });
  }
  if (badge) {
    await Notifications.scheduleNotificationAsync({
      identifier: "badge-day",
      content: { badge: badge.n },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: new Date(badge.at) },
    }).catch(() => {});
  }
}

// 00:01 tomorrow (local time).
function nextDayStart(now = new Date()) {
  const d = new Date(now);
  d.setDate(d.getDate() + 1);
  d.setHours(0, 1, 0, 0);
  return d.getTime();
}

// The app icon's number now (0 clears it). Only does something with permission for notifications.
export async function setBadge(n) {
  if (!notifySupported) return false;
  try { return await Notifications.setBadgeCountAsync(Math.max(0, n | 0)); } catch { return false; }
}

// Calls handler(data) when a notification is tapped, including the one that opened the app.
export function onNotificationTap(handler) {
  if (!notifySupported) return () => {};
  let alive = true;
  Notifications.getLastNotificationResponseAsync().then((r) => {
    if (!alive || !r?.notification) return;
    // Clear it, so the same tap isn't handled again on the next launch.
    Notifications.clearLastNotificationResponseAsync?.();
    handler(r.notification.request.content.data ?? {}, r.notification.request.identifier);
  }).catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener((r) => {
    Notifications.clearLastNotificationResponseAsync?.();
    handler(r.notification.request.content.data ?? {}, r.notification.request.identifier);
  });
  return () => { alive = false; sub.remove(); };
}
