// "Slowly stop" (game/taper.js): start, log and stop. An app taper writes its daily cap onto its blocking rule
// (only ever tighter); stopping leaves that cap on the rule (loosening it goes through the rule editor, where your
// commitment counts).
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { TAPER_MAX, activeTapers, logTap, newTaper, rulesWithTapers } from "../game/taper";
import { todayKey } from "../game/quests";

const ref = (uid) => doc(db, "players", uid);

export async function startTaper(uid, preset, fields) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    if (activeTapers(p).length >= TAPER_MAX) throw new Error("max");
    const t = newTaper(preset, fields, todayKey());
    if (!t) throw new Error("name");
    if (t.kind === "app" && !(p.blocking?.rules ?? []).some((r) => r.id === t.ruleId)) throw new Error("rule");
    const tapers = [...(p.tapers ?? []), t];
    tx.set(ref(uid), {
      tapers,
      ...(t.kind === "app" ? { blocking: { ...(p.blocking ?? {}), rules: rulesWithTapers(p.blocking.rules, tapers) } } : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return t;
  });
}

export async function logTaper(uid, id, dir) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    const tapers = (p.tapers ?? []).map((t) => (t.id === id && t.kind !== "app" ? logTap(t, todayKey(), dir) : t));
    tx.set(ref(uid), { tapers, updatedAt: serverTimestamp() }, { merge: true });
    return tapers.find((t) => t.id === id) ?? null;
  });
}

export async function stopTaper(uid, id) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    tx.set(ref(uid), { tapers: (p.tapers ?? []).filter((t) => t.id !== id), updatedAt: serverTimestamp() }, { merge: true });
  });
}
