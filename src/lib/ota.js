// Updates without guessing (Dec 29, Edward: "the things changed back"): a new TestFlight build starts on the code it
// was built with, and an update only takes over on the start after it was downloaded. So: look for an update when the
// app starts, download it, and offer a restart (a pill at the top). Not on the website.
import { useEffect, useState } from "react";
import { Platform } from "react-native";
import * as Updates from "expo-updates";

export function useOtaReady() {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (Platform.OS === "web" || __DEV__ || !Updates.isEnabled) return undefined;
    let live = true;
    (async () => {
      try {
        const r = await Updates.checkForUpdateAsync();
        if (!r.isAvailable) return;
        const f = await Updates.fetchUpdateAsync();
        if (live && f.isNew) setReady(true);
      } catch { /* offline: the next start tries again */ }
    })();
    return () => { live = false; };
  }, []);
  return ready;
}

export const restartForUpdate = () => Updates.reloadAsync().catch(() => {});
