// Drafts: text you've typed but not sent stays on this phone (AsyncStorage) until you send it, so closing a
// screen or the app never loses half a journal. useDraft(key) works like useState(""); clearDraft(key) after
// saving for real. Keys carry the date where the text belongs to one day ("journal:2026-12-08:well").
import { useEffect, useRef, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const PREFIX = "draft:";
const memory = new Map(); // instant within a session; AsyncStorage for after a restart

export function useDraft(key, initial = "") {
  const [value, setValue] = useState(() => (key && memory.has(key) ? memory.get(key) : initial));
  const touched = useRef(false);
  useEffect(() => {
    if (!key || memory.has(key)) return undefined;
    let live = true;
    AsyncStorage.getItem(PREFIX + key).then((v) => { if (live && v != null && !touched.current) { memory.set(key, v); setValue(v); } }).catch(() => {});
    return () => { live = false; };
  }, [key]);
  const timer = useRef(null);
  const set = (v) => {
    touched.current = true;
    setValue(v);
    if (!key) return;
    memory.set(key, v);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => { (v ? AsyncStorage.setItem(PREFIX + key, v) : AsyncStorage.removeItem(PREFIX + key)).catch(() => {}); }, 400);
  };
  useEffect(() => () => clearTimeout(timer.current), []);
  return [value, set];
}

// A draft's text right now (this session first, else what's stored), for screens that put several together.
export async function readDraft(key) {
  if (memory.has(key)) return memory.get(key) ?? "";
  try { return (await AsyncStorage.getItem(PREFIX + key)) ?? ""; } catch { return ""; }
}

export function clearDraft(...keys) {
  for (const key of keys) {
    memory.delete(key);
    AsyncStorage.removeItem(PREFIX + key).catch(() => {});
  }
}
