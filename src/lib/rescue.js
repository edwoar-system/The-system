// Getting a wiped account back (game/rescue.js). Firestore keeps every version of a document for an hour: read yours
// as it was just before it was written over, keep that as a backup under your own account, and put the lost fields back.
import { collection, deleteField, doc, getDocs, query, runTransaction, serverTimestamp, setDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { firebaseConfig } from "./firebase-config";
import { lastSnap, looksWiped, msOf, putBack, xpFromLog } from "../game/rescue";

const BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/(default)/documents`;

// Firestore's REST values → plain ones.
function plain(v) {
  if (!v || "nullValue" in v) return null;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("stringValue" in v) return v.stringValue;
  if ("timestampValue" in v) return new Date(v.timestampValue);
  if ("mapValue" in v) return fields(v.mapValue.fields);
  if ("arrayValue" in v) return (v.arrayValue.values ?? []).map(plain);
  return null;
}
const fields = (f) => Object.fromEntries(Object.entries(f ?? {}).map(([k, v]) => [k, plain(v)]));

async function call(user, path, body) {
  const token = await user.getIdToken();
  const res = await fetch(`${BASE}${path}`, { method: body ? "POST" : "GET", headers: { Authorization: `Bearer ${token}`, ...(body ? { "Content-Type": "application/json" } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* not JSON: the status says enough */ }
  if (!res.ok) { const e = (Array.isArray(json) ? json[0] : json)?.error; throw new Error(`${e?.status ?? res.status}: ${e?.message ?? "no answer"}`.slice(0, 220)); }
  return json;
}
// Your player document as it was at that moment (null = it wasn't there).
async function versionAt(user, ms) {
  const at = new Date(ms).toISOString();
  try {
    const d = await call(user, `/players/${user.uid}?readTime=${encodeURIComponent(at)}`);
    return d?.fields ? fields(d.fields) : null;
  } catch (first) {
    // The same question the other way round, in case this one isn't allowed.
    const rows = await call(user, ":batchGet", { documents: [`projects/${firebaseConfig.projectId}/databases/(default)/documents/players/${user.uid}`], readTime: at }).catch(() => { throw first; });
    const hit = (rows ?? []).find((r) => r.found);
    return hit ? fields(hit.found.fields) : null;
  }
}

// { how: "server", old, at } from before it was written over, or { how: "log", xp, since } worked out from your weekly
// numbers and the quest log, or an Error with what the server said.
export async function findOldSave(user, player) {
  let why = null;
  try {
    let at = msOf(player.createdAt) - 1000;
    for (let i = 0; i < 6; i++) {
      const old = await versionAt(user, at);
      if (!old) break;
      if (!looksWiped(old)) {
        // Kept first, so the hour doesn't matter any more.
        await setDoc(doc(db, "players", user.uid, "backup", String(at)), { savedAt: serverTimestamp(), from: new Date(at), player: old });
        return { how: "server", old, at };
      }
      at = msOf(old.createdAt) - 1000; // written over more than once: one further back
    }
  } catch (e) { why = e?.message ?? String(e); }
  const s = lastSnap(player);
  const log = collection(db, "players", user.uid, "log");
  const snap = await getDocs(s ? query(log, where("date", ">", s.d)) : log);
  return { how: "log", xp: xpFromLog(player, snap.docs.map((d) => d.data())), since: s?.d ?? null, why };
}

export function restoreSave(user, found) {
  const ref = doc(db, "players", user.uid);
  return runTransaction(db, async (tx) => {
    const now = (await tx.get(ref)).data() ?? {};
    if (!looksWiped(now)) return { xp: now.xp ?? 0, level: now.level ?? 1, coins: now.coins ?? 0 }; // already back
    const old = found.how === "server" ? found.old : { xp: found.xp - (now.xp ?? 0) };
    const p = putBack(old, now);
    tx.set(ref, {
      ...p,
      playDays: p.playDays ?? deleteField(),
      createdAt: p.createdAt ?? new Date("2026-12-01T12:00:00"),
      rescued: { at: Date.now(), how: found.how },
      updatedAt: serverTimestamp(),
    }, { merge: true });
    return { xp: p.xp, level: p.level, coins: p.coins };
  });
}
