// Days off school (game/holidays.js): your region's school holidays, public holidays, your own days off.
import { doc, runTransaction, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";
import { REGIONS, addOwnDays, removeOwnDays } from "../game/holidays";
import { todayKey } from "../game/quests";

const ref = (uid) => doc(db, "players", uid);
export const setHolidayRegion = (uid, region) => updateDoc(ref(uid), { "profile.holidays.region": REGIONS.includes(region) ? region : null, updatedAt: serverTimestamp() });
export const setPublicDays = (uid, on) => updateDoc(ref(uid), { "profile.holidays.publicDays": !!on, updatedAt: serverTimestamp() });
export function addDaysOff(uid, item) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    tx.update(ref(uid), { "profile.holidays.own": addOwnDays(p.profile?.holidays?.own, item, todayKey()), updatedAt: serverTimestamp() });
  });
}
export function removeDaysOff(uid, id) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    tx.update(ref(uid), { "profile.holidays.own": removeOwnDays(p.profile?.holidays?.own, id), updatedAt: serverTimestamp() });
  });
}
