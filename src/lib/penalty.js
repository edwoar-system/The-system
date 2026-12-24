// Penalty Zone in Firestore: players/{uid}.penalty, plus shields and the severity setting.
import { addDoc, collection, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, completeQuest, currentDay, getQuest } from "./day";
import { applyCheck, dayCheck } from "../game/dayCheck";
import { nextStreak } from "../game/streak";
import { todayKey } from "../game/quests";
import { DEADLINES, MIN_WAYS, REDEMPTIONS, camProved, deadlineFor, penaltyDue, penaltyUntil, redemptionById, redemptionReadyAt, redemptionSession, severityFor } from "../game/penalty";
import { didId } from "../game/didit";
import { setsMuscles } from "../game/routines";
import { saveProof } from "./proof";

const ref = (uid) => doc(db, "players", uid);

// Runs when the app opens and every minute: puts you in the zone after a missed deadline, or ends a served penalty.
export async function checkPenalty(uid) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    const player = snap.data() ?? {};
    const now = Date.now();
    const p = player.penalty;

    if (p?.status === "active" && now >= p.until) {
      tx.set(ref(uid), { penalty: { ...p, status: "served" }, blocking: { penaltyLock: null } }, { merge: true });
      return "served";
    }
    if (p?.status === "active") return null;

    // Yesterday's stored board (opened after midnight) or today's board (stored or not yet stored).
    const stored = player.day;
    const candidates = [];
    if (stored?.date && stored.date !== todayKey()) candidates.push(stored);
    candidates.push(currentDay(player, uid));

    for (const day of candidates) {
      const due = penaltyDue(day, player, now);
      if (!due) continue;
      // The day check first (game/dayCheck.js): what you trained anyway covers its quest; a big day excuses the rest.
      const lookup = (id) => getQuest(id, { ...player, day });
      const check = dayCheck(day, player, lookup);
      const checkedDay = { ...applyCheck(day, check), penaltyChecked: true };
      const write = day.date === todayKey() || day === stored ? { day: asReplace(player.day, checkedDay) } : {};
      const titles = (ids) => ids.map((id) => lookup(id)?.title).filter(Boolean);
      const checked = { covered: titles(check.covered.map((c) => c.id)), excused: titles(check.excused), extra: check.extra };
      if (!check.left.length) {
        // Saved by the check: the day counts as a full one (streak too), no coins for the covered quests.
        const later = !player.lastAllMainsDate || player.lastAllMainsDate < day.date;
        tx.set(ref(uid), {
          ...write,
          ...(later ? { streak: nextStreak(player, day.date, now), lastAllMainsDate: day.date } : {}),
          notice: { kind: "check", date: day.date, ...checked, seen: false },
        }, { merge: true });
        return "check";
      }
      if (due === "shield") {
        tx.set(ref(uid), { ...write, shields: (player.shields ?? 0) - 1, notice: { kind: "shield", date: day.date, seen: false } }, { merge: true });
        return "shield";
      }
      const missed = check.left;
      const severity = severityFor(player, day.date);
      const until = penaltyUntil(day.date, severity, player.profile, day.extraMin ?? 0);
      tx.set(ref(uid), {
        ...write,
        penalty: { status: "active", date: day.date, missed, missedTitles: titles(missed), check: checked, severity, until, seen: false, redemption: null, at: now },
        // Seals every app on the phone (except your always-allowed ones) until it ends or you redeem yourself.
        blocking: { penaltyLock: { from: now, until } },
      }, { merge: true });
      return "penalty";
    }
    return null;
  });
}

async function update(uid, fn) {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref(uid));
    const player = snap.data() ?? {};
    const out = fn(player);
    if (out) tx.set(ref(uid), out, { merge: true });
  });
}

export const markPenaltySeen = (uid) => update(uid, (p) => (p.penalty ? { penalty: { ...p.penalty, seen: true } } : null));
export const chooseRedemption = (uid, id) => update(uid, (p) => (p.penalty?.status === "active" && redemptionById[id] ? { penalty: { ...p.penalty, redemption: id, startedAt: Date.now() } } : null));
// Changed your mind: pick another (its time starts again).
export const changeRedemption = (uid) => update(uid, (p) => (p.penalty?.status === "active" ? { penalty: { ...p.penalty, redemption: null, startedAt: null, camReps: 0 } } : null));
// Reps the camera counted for a push-up or squat redemption (they add up over several tries).
export const addCamReps = (uid, n) => update(uid, (p) => (p.penalty?.status === "active" && n > 0 ? { penalty: { ...p.penalty, camReps: (p.penalty.camReps ?? 0) + n } } : null));
export const dismissNotice = (uid) => update(uid, (p) => (p.notice ? { notice: { ...p.notice, seen: true } } : null));
export const setPenaltySeverity = (uid, s) => update(uid, () => ({ penaltySeverity: s, penaltySeverityNext: null, penaltySeverityFrom: null }));

// After setup: a harder or lighter zone starts tomorrow. Off is the exception: the Penalty Zone is optional, so turning
// it off works right away and also lets you out of a zone you're in.
export const scheduleSeverity = (uid, s) => update(uid, (player) => {
  const today = todayKey();
  const now = severityFor(player, today);
  if (s === "off") {
    const p = player.penalty;
    return { penaltySeverity: "off", penaltySeverityNext: null, penaltySeverityFrom: null,
      ...(p?.status === "active" ? { penalty: { ...p, status: "served", seen: true }, blocking: { penaltyLock: null } } : {}) };
  }
  if (s === now) return { penaltySeverity: now, penaltySeverityNext: null, penaltySeverityFrom: null };
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return { penaltySeverity: now, penaltySeverityNext: s, penaltySeverityFrom: todayKey(d) };
});

// Your deadline (21:00 … midnight): a change counts from tomorrow, so you can't dodge tonight's deadline.
export const scheduleDeadline = (uid, h) => update(uid, (player) => {
  if (!DEADLINES.includes(h)) return null;
  const today = todayKey();
  const now = deadlineFor(player.profile, today);
  if (h === now) return { profile: { deadline: now, deadlineNext: null, deadlineFrom: null } };
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return { profile: { deadline: now, deadlineNext: h, deadlineFrom: todayKey(d) } };
});
// Switch a way out (redemption quest) off or back on. At least MIN_WAYS stay on.
export const setWayOff = (uid, id, off) => update(uid, (player) => {
  if (!redemptionById[id]) return null;
  const was = new Set(player.waysOff ?? []);
  if (off) was.add(id); else was.delete(id);
  if (REDEMPTIONS.length - was.size < MIN_WAYS) return null;
  return { waysOff: [...was] };
});

// No coins, only freedom. But the work counts: the redemption is logged as a session of its skill (EXP, minutes,
// rank sessions, muscles, reps), which can fill or complete an open quest of that skill today (game/dayCheck.js).
// Finishing needs the minimum time to have passed, and a photo for the ones that ask for one.
export async function finishRedemption(uid, photo = null) {
  let session = null;
  await update(uid, (p) => {
    if (p.penalty?.status !== "active" || !p.penalty.redemption) throw new Error("no-redemption");
    const r = redemptionById[p.penalty.redemption];
    if (Date.now() < (redemptionReadyAt(p.penalty) ?? 0) && !camProved(p.penalty)) throw new Error("too-soon");
    if (r?.photo && !photo) throw new Error("needs-photo");
    session = redemptionSession(p.penalty);
    return { penalty: { ...p.penalty, status: "redeemed", redeemedAt: Date.now() }, blocking: { penaltyLock: null }, redemptions: (p.redemptions ?? 0) + 1, lastQuestAt: Date.now() };
  });
  if (session) {
    const gym = session.sets ? { gym: { muscles: setsMuscles(session.sets), minutes: session.minutes } } : {};
    await completeQuest(uid, didId(session.skill, "train", session.minutes), "did", null, { penalty: true, note: session.title, ...(session.ex ? { ex: session.ex } : {}), ...gym }).catch(() => null);
  }
  const log = await addDoc(collection(db, "players", uid, "log"), { questId: "redemption", slot: "penalty", title: "Redemption quest", coins: 0, xp: 0, date: todayKey(), at: serverTimestamp() }).catch(() => null);
  if (log && photo) saveProof(uid, log.id, photo).catch(() => {});
}
