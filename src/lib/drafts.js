// Writing you haven't finished stays (Dec 28, Edward: "I was writing, had to go, and when I came back it was gone").
// useAutosave: for things that are saved as they are (the 9×9 chart, Ikigai): saved a moment after you stop typing,
// when you leave the screen and when the app goes to the background. useDraft: for things saved as a new entry
// (WOOP, 5 whys): the half-written one is kept on this phone until you save it.
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

// Returns touch(): call it on a change you want kept (an edit, not the first load).
export function useAutosave(value, save, ms = 800) {
  const dirty = useRef(false);
  const latest = useRef(value);
  const saveRef = useRef(save);
  useEffect(() => { latest.current = value; saveRef.current = save; });
  useEffect(() => {
    if (!dirty.current) return undefined;
    const id = setTimeout(() => { dirty.current = false; saveRef.current(latest.current); }, ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  useEffect(() => {
    const flush = () => { if (dirty.current) { dirty.current = false; saveRef.current(latest.current); } };
    const sub = AppState.addEventListener("change", (s) => { if (s !== "active") flush(); });
    return () => { sub.remove(); flush(); };
  }, []);
  return () => { dirty.current = true; };
}

export function useDraft(key, initial) {
  const init = useRef(initial);
  const [v, setV] = useState(initial);
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(`draft:${key}`).then((s) => {
      if (!live || !s) return;
      try { setV({ ...init.current, ...JSON.parse(s) }); } catch { /* broken: start over */ }
    }).catch(() => {});
    return () => { live = false; };
  }, [key]);
  const set = (next) => setV((cur) => {
    const n = typeof next === "function" ? next(cur) : next;
    AsyncStorage.setItem(`draft:${key}`, JSON.stringify(n)).catch(() => {});
    return n;
  });
  const clear = () => { AsyncStorage.removeItem(`draft:${key}`).catch(() => {}); setV(init.current); };
  return [v, set, clear];
}
