// Days in a row together (Dec 26): you and up to 3 friends do the same thing every day. Each keeps their own row
// (players.rows, game/inarow.js, with `together: id`); rowsTogether/{id} only shares how each is doing:
//   { what, days, mode, owner, members: [uid], invited: [uid], names: { uid: name }, p: { uid: shareOf(row) }, atMs }
// Each member writes only their own p.<uid> (rule in firestore.rules). Joining adds your own row in the same
// transaction; leaving takes you out (the last one out deletes it).
import { useEffect, useState } from "react";
import { addDoc, collection, doc, onSnapshot, query, runTransaction, serverTimestamp, updateDoc, where } from "firebase/firestore";
import { db } from "./firebase";
import { DEFAULT_REMIND, MAX_ROWS, TOGETHER_MAX, addRow, sameShare, shareOf } from "../game/inarow";
import { todayKey } from "../game/quests";

const ref = (id) => doc(db, "rowsTogether", id);
const playerRef = (uid) => doc(db, "players", uid);

// Start: the shared doc first (its id goes on your row). `item` = what RowSheet starts.
export async function startTogether(me, myName, item, friends) {
  const invited = friends.slice(0, TOGETHER_MAX - 1);
  const what = item.skill ? { skill: item.skill } : { text: String(item.text ?? "").trim().slice(0, 60) };
  const created = await addDoc(collection(db, "rowsTogether"), {
    what, days: item.days, mode: item.mode, owner: me, members: [me], invited: invited.map((f) => f.uid),
    names: { [me]: myName ?? "Player", ...Object.fromEntries(invited.map((f) => [f.uid, f.name ?? "Player"])) },
    p: {}, start: todayKey(), atMs: Date.now(), at: serverTimestamp(),
  });
  return created.id;
}

export async function joinTogether(me, myName, id) {
  return runTransaction(db, async (tx) => {
    const d = (await tx.get(ref(id))).data();
    const pl = (await tx.get(playerRef(me))).data() ?? {};
    if (!d || !d.invited?.includes(me)) throw new Error("not-invited");
    if ((d.members ?? []).length >= TOGETHER_MAX) throw new Error("full");
    if ((pl.rows ?? []).filter((r) => r.status === "on").length >= MAX_ROWS) throw new Error("rows-full");
    const rows = addRow(pl.rows, { skill: d.what?.skill ?? null, text: d.what?.text ?? "", days: d.days, mode: d.mode, remind: DEFAULT_REMIND, together: id }, todayKey());
    tx.update(ref(id), { members: [...d.members, me], invited: d.invited.filter((x) => x !== me), names: { ...d.names, [me]: myName ?? d.names?.[me] ?? "Player" } });
    tx.set(playerRef(me), { rows, updatedAt: serverTimestamp() }, { merge: true });
  });
}

export async function declineTogether(me, id) {
  return runTransaction(db, async (tx) => {
    const d = (await tx.get(ref(id))).data();
    if (!d) return;
    tx.update(ref(id), { invited: d.invited.filter((x) => x !== me) });
  });
}

// Leaving (when you stop your row): out of members, your progress removed; the last one out deletes it.
export async function leaveTogether(me, id) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(id));
    const d = snap.data();
    if (!d || !d.members?.includes(me)) return;
    if (d.members.length === 1) { tx.delete(ref(id)); return; }
    tx.update(ref(id), { members: d.members.filter((x) => x !== me), p: Object.fromEntries(Object.entries(d.p ?? {}).filter(([k]) => k !== me)) });
  });
}

// Your progress for your friends: written only when it changed (compared with what the doc already holds), and the
// same thing at most once a session, so a refused write (rules not pasted yet) can't repeat itself.
const sent = new Map();
export function shareProgress(me, id, row, player, doc_) {
  const mine = shareOf(row, todayKey(), player);
  if (!doc_?.members?.includes(me) || sameShare(doc_.p?.[me], mine) || sameShare(sent.get(id), mine)) return null;
  sent.set(id, mine);
  return updateDoc(ref(id), { [`p.${me}`]: { ...mine, at: Date.now() } });
}

export function useTogether(id) {
  const [d, setD] = useState(undefined); // undefined = loading, null = gone (or no access)
  useEffect(() => {
    if (!id) return;
    return onSnapshot(ref(id), (s) => setD(s.exists() ? { id: s.id, ...s.data() } : null), () => setD(null));
  }, [id]);
  return d;
}

export function useTogetherInvites(uid) {
  const [list, setList] = useState([]);
  useEffect(() => {
    if (!uid) return;
    return onSnapshot(query(collection(db, "rowsTogether"), where("invited", "array-contains", uid)),
      (snap) => setList(snap.docs.map((x) => ({ id: x.id, ...x.data() }))), () => setList([]));
  }, [uid]);
  return list;
}
