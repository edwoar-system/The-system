// Updates without guessing (Dec 29, Edward: "the things changed back", "it still doesn't work" on an old version). A
// new version only takes over on a full restart, and an iPhone keeps the app in memory for days, so switching back to
// the app never looked for one. Now it looks every time the app comes to the front, downloads it and offers a restart
// (components/UpdatePill.js: top of the app, the unlock screen, Settings). Not on the website, which is always new.
import { useEffect, useSyncExternalStore } from "react";
import { AppState, Platform } from "react-native";
import * as Updates from "expo-updates";

const GAP_MS = 2 * 60000; // not again within two minutes of a look that worked
export const canUpdate = () => Platform.OS !== "web" && !__DEV__ && !!Updates.isEnabled;

let state = { ready: false, looking: false, at: 0, said: null }; // said: "latest" | "failed"
const subs = new Set();
const set = (patch) => { state = { ...state, ...patch }; subs.forEach((f) => f()); };
const subscribe = (f) => { subs.add(f); return () => subs.delete(f); };
export const useOta = () => useSyncExternalStore(subscribe, () => state, () => state);

export async function lookForUpdate() {
  if (!canUpdate() || state.looking || state.ready) return state;
  set({ looking: true, said: null });
  try {
    const found = await Updates.checkForUpdateAsync();
    const got = found.isAvailable ? await Updates.fetchUpdateAsync() : null;
    set({ looking: false, at: Date.now(), ready: !!got?.isNew, said: got?.isNew ? null : "latest" });
  } catch {
    set({ looking: false, said: "failed" }); // offline or busy: the next time you open the app it tries again
  }
  return state;
}

// Mounted once, in the root layout.
export function useOtaWatch() {
  useEffect(() => {
    if (!canUpdate()) return undefined;
    lookForUpdate();
    const sub = AppState.addEventListener("change", (s) => { if (s === "active" && Date.now() - state.at > GAP_MS) lookForUpdate(); });
    return () => sub.remove();
  }, []);
}

export const restartForUpdate = () => Updates.reloadAsync().catch(() => {});
// What's running: { app: "1.11.0", at: Date | null, builtIn }.
export function runningVersion() {
  if (Platform.OS === "web") return null;
  return { app: Updates.runtimeVersion ?? null, at: Updates.createdAt ? new Date(Updates.createdAt) : null, builtIn: !!Updates.isEmbeddedLaunch };
}
