// Error reports (Dec 26): errors from every phone and the website go to Firestore `errors/{id}`, so they can be
// fixed without anyone having to write in. Only what helps fixing: the message, where it happened, a few lines of
// the stack, the app version and platform, and the uid (no other personal data). At most 5 per app start, each
// message once; "you're offline" kinds of errors are left out. Edward reads them in the Firebase console
// (Firestore › errors); tester accounts see the latest in Settings › Tester tools. Rule: create-only, your own uid.
// `expireAt` (30 days on) lets a Firestore TTL policy delete old ones by itself (needs the Blaze plan; without
// the policy they just stay).
import { Platform } from "react-native";
import Constants from "expo-constants";
import { Timestamp, addDoc, collection, getDocs, limit, orderBy, query, serverTimestamp } from "firebase/firestore";
import { auth, db } from "./firebase";
import { errorReport } from "../game/errors";

const MAX_PER_START = 5;
const KEEP_DAYS = 30;
const sent = new Set();
let count = 0;

function version() {
  const v = { app: Constants.expoConfig?.version ?? null, runtime: null, update: null, embedded: null };
  if (Platform.OS === "web") return v;
  try {
    const U = require("expo-updates");
    v.runtime = U.runtimeVersion ?? null;
    v.update = U.updateId ? String(U.updateId).slice(0, 8) : null;
    v.embedded = !!U.isEmbeddedLaunch;
  } catch { /* fine without */ }
  return v;
}

// Sends one error (never throws, never waits).
export function reportError(err, where = "app", extra = null) {
  try {
    const uid = auth.currentUser?.uid;
    if (!uid || count >= MAX_PER_START) return;
    const doc = errorReport(err, where, extra);
    if (!doc) return;
    const key = `${doc.where}|${doc.msg}`;
    if (sent.has(key)) return;
    sent.add(key);
    count += 1;
    addDoc(collection(db, "errors"), {
      uid, ...doc, platform: Platform.OS, ...version(), at: serverTimestamp(),
      expireAt: Timestamp.fromMillis(Date.now() + KEEP_DAYS * 86400000),
    }).catch(() => {});
  } catch { /* reporting must never break anything */ }
}

// Catches what no screen catches: errors in taps, timers and promises. Once, at start.
let installed = false;
export function installErrorReports() {
  if (installed) return;
  installed = true;
  try {
    if (Platform.OS === "web") {
      if (typeof window === "undefined" || !window.addEventListener) return;
      window.addEventListener("error", (e) => reportError(e?.error ?? e?.message, "web"));
      window.addEventListener("unhandledrejection", (e) => reportError(e?.reason, "promise"));
      return;
    }
    const EU = global.ErrorUtils;
    if (EU?.getGlobalHandler && EU?.setGlobalHandler) {
      const before = EU.getGlobalHandler();
      EU.setGlobalHandler((error, fatal) => {
        reportError(error, fatal ? "fatal" : "js");
        before?.(error, fatal);
      });
    }
    // Promises nobody caught (Hermes): reported, nothing else changes.
    const H = global.HermesInternal;
    if (!__DEV__ && H?.enablePromiseRejectionTracker) {
      H.enablePromiseRejectionTracker({ allRejections: true, onUnhandled: (_id, reason) => reportError(reason, "promise"), onHandled: () => {} });
    }
  } catch { /* fine without */ }
}

// Tester tools: the latest reports (the rule lets only tester accounts read them).
export async function latestErrors(n = 20) {
  const snap = await getDocs(query(collection(db, "errors"), orderBy("at", "desc"), limit(n)));
  return snap.docs.map((d) => ({ id: d.id, ...d.data() }));
}
