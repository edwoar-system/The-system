// Your iPhone settings (players.onPhone, game/phone.js) and what follows them on the phone: the app icon in your
// skin (next build) and the red number on the app icon (works now, with notifications allowed).
import { useEffect, useRef } from "react";
import { Platform } from "react-native";
import { doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { appIconNow, appIconsAvailable, setAppIcon } from "./systemNative";
import { currentDay } from "./day";
import { setBadge } from "./notify";
import { badgeCount, badgeOn, iconWanted } from "../game/phone";
import { todayKey } from "../game/quests";

const ref = (uid) => doc(db, "players", uid);
const save = (uid, fields) => updateDoc(ref(uid), { ...fields, updatedAt: serverTimestamp() });
export const setLiveOn = (uid, kind, on) => save(uid, { [`onPhone.live.${kind}`]: !!on });
export const setBadgeOn = (uid, on) => save(uid, { "onPhone.badge": !!on });
// "classic" | "match" | a skin id you own
export const setIconPick = (uid, pick) => save(uid, { "onPhone.icon": String(pick) });

// In Shell: the app icon follows your pick (iOS shows its own short note when an app changes its icon).
export function useAppIcon(player) {
  const ready = !!player;
  const want = ready ? iconWanted(player) : null;
  const done = useRef(undefined);
  useEffect(() => {
    if (!ready || !appIconsAvailable() || done.current === want) return;
    done.current = want;
    if ((appIconNow() ?? null) === want) return;
    setAppIcon(want).catch(() => {});
  }, [ready, want]);
}

// In Shell: the red number = main quests still open today, only when you switched it on (0 clears it).
export function useBadge(uid, player) {
  const n = player && Platform.OS !== "web" && badgeOn(player) ? badgeCount(player, currentDay(player, uid), todayKey()) : 0;
  const last = useRef(null);
  useEffect(() => {
    if (Platform.OS === "web" || !player || last.current === n) return;
    last.current = n;
    setBadge(n).catch(() => {});
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [n, !!player]);
}
