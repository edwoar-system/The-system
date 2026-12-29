// Settings → Reset (Dec 29): puts one part of the app back to how it started. Only how the app looks and behaves;
// nothing you earned, bought, wrote or logged. App blocking has its own (lib/blocking.js resetBlocking).
import AsyncStorage from "@react-native-async-storage/async-storage";
import { deleteField, doc, serverTimestamp, updateDoc } from "firebase/firestore";
import { db } from "./firebase";

const save = async (uid, patch) => { await updateDoc(doc(db, "players", uid), { ...patch, updatedAt: serverTimestamp() }); return true; };
const gone = (keys) => Object.fromEntries(keys.map((k) => [k, deleteField()]));

// Settings → Look and feel: your own on/off switches, simple mode, progress effects, sound and vibration, the seal,
// and the skin you're wearing (you keep every skin).
export const LOOK_KEYS = ["shows", "simple", "progress", "feel", "sealLook", "skin"];
export const resetLook = (uid) => save(uid, gone(LOOK_KEYS));

// Which notifications you get and how often (game/notify.js NOTIFY_DEFAULTS). Your own lines and reminders stay.
export const resetNotify = (uid) => save(uid, gone(["notify"]));

// Learn's rooms: which ones are big and which you put away (lib/rooms.js, only on this phone).
export async function resetRooms() {
  const keys = (await AsyncStorage.getAllKeys()).filter((k) => k.startsWith("rooms:"));
  for (const k of keys) await AsyncStorage.removeItem(k);
  return true;
}
