// Which rooms you opened lately (game/rooms.js), kept on this phone.
import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export function useRooms(scope) {
  const key = `rooms:${scope}`;
  const [used, setUsed] = useState({});
  useEffect(() => {
    let live = true;
    AsyncStorage.getItem(key).then((s) => { if (live && s) { try { setUsed(JSON.parse(s)); } catch { /* broken: start over */ } } }).catch(() => {});
    return () => { live = false; };
  }, [key]);
  const mark = (id) => setUsed((u) => {
    const next = { ...u, [id]: Date.now() };
    AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
    return next;
  });
  // Long-press: back under More until you open it again (-1: not one of yours, not a starting one either).
  const away = (id) => setUsed((u) => {
    const next = { ...u, [id]: -1 };
    AsyncStorage.setItem(key, JSON.stringify(next)).catch(() => {});
    return next;
  });
  return { used, mark, away };
}
