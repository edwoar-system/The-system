// Penalty Zone in Firestore: players/{uid}.penalty, plus shields and the severity setting.
import { addDoc, collection, doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { asReplace, completeQuest, currentDay, getQuest } from "./day";
import { applyCheck, dayCheck } from "../game/dayCheck";
import { nextStreak } from "../game/streak";
import { todayKey } from "../game/quests";
import { DEADLINES, MIN_WAYS, MIX_PARTS, REDEMPTIONS, WAY_SIZES, camProved, deadlineFor, learnOptions, penaltyDue, penaltyUntil, redemptionById, redemptionReadyAt, redemptionSessions, redemptionTitle, severityFor, waySize } from "../game/penalty";
import { COURSES } from "../game/courses";
import { skillById } from "../game/guild";
import { t } from "../i18n";
import { isHard } from "../game/hard";
import { didId } from "../game/didit";
import { gymOf } from "../game/routines";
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
        // Written whole: a merge kept the last one's camera reps, parts and start, so its push-ups counted for this one too.
        penalty: asReplace(player.penalty, { status: "active", date: day.date, missed, missedTitles: titles(missed), check: checked, severity, size: waySize({ ...player, penaltySeverity: severity }), until, seen: false, redemption: null, at: now }),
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
// Skills with a course (for "learn" and the learn part of a mix).
export const COURSE_SKILLS = [...new Set(COURSES.map((c) => c.skill))];
// Choosing a way: its time starts now. For learn and mix: what you'll learn (your first course or language) and the
// mix parts, and the minutes you already had in those skills (so practising in the app isn't counted twice).
export const chooseRedemption = (uid, id) => update(uid, (p) => {
  const r = redemptionById[id];
  if (p.penalty?.status !== "active" || !r) return null;
  const learn = r.learn || r.mix ? p.penalty.learn ?? learnOptions(p, COURSE_SKILLS)[0] : null;
  const skills = [...new Set([learn, "reading", "study", "meditation", ...learnOptions(p, COURSE_SKILLS)].filter(Boolean))];
  const base = Object.fromEntries(skills.map((s) => [s, p.skills?.[s]?.minutes ?? 0]));
  return { penalty: { ...p.penalty, redemption: id, startedAt: Date.now(), base, ...(learn ? { learn } : {}), ...(r.mix && !p.penalty.parts ? { parts: ["read", "learn"] } : {}) } };
});
// Changed your mind: pick another (its time starts again).
export const changeRedemption = (uid) => update(uid, (p) => (p.penalty?.status === "active" ? { penalty: { ...p.penalty, redemption: null, startedAt: null, camReps: 0 } } : null));
// What you learn for "learn" or a mix (one of learnOptions); the time keeps running.
export const setWayLearn = (uid, skill) => update(uid, (p) => (p.penalty?.status === "active" && learnOptions(p, COURSE_SKILLS).includes(skill) ? { penalty: { ...p.penalty, learn: skill } } : null));
// The parts of a mix: 2 or 3 of read, learn, study, meditate.
export const setWayParts = (uid, parts) => update(uid, (p) => {
  const list = [...new Set(parts)].filter((x) => MIX_PARTS.includes(x));
  return p.penalty?.status === "active" && list.length >= 2 && list.length <= 3 ? { penalty: { ...p.penalty, parts: list } } : null;
});
// How long the ways out take (Settings): counts from the next Penalty Zone. Not shorter in Hard mode.
export const setWaySize = (uid, size) => update(uid, (p) => {
  if (!WAY_SIZES.includes(size)) return null;
  if (isHard(p) && WAY_SIZES.indexOf(size) < WAY_SIZES.indexOf(waySize(p))) return null;
  return { waySize: size };
});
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
  let sessions = [];
  await update(uid, (p) => {
    if (p.penalty?.status !== "active" || !p.penalty.redemption) throw new Error("no-redemption");
    const r = redemptionById[p.penalty.redemption];
    if (Date.now() < (redemptionReadyAt(p.penalty, p) ?? 0) && !camProved(p.penalty, p)) throw new Error("too-soon");
    if (r?.photo && !photo) throw new Error("needs-photo");
    sessions = redemptionSessions(p.penalty, p, COURSE_SKILLS);
    // The words for DONE TODAY: the way out, or the part of the mix.
    const size = waySize(p, p.penalty);
    const name = (sk) => skillById[sk]?.name ?? sk;
    sessions = sessions.map((x) => ({ ...x, note: x.part
      ? String(t.penalty.parts[x.part] ?? x.part).split("{min}").join(String(x.minutes)).split("{what}").join(name(x.skill)).replace(/^./, (c) => c.toUpperCase())
      : redemptionTitle(r, size, t.penalty, p.penalty, name) }));
    return { penalty: { ...p.penalty, status: "redeemed", redeemedAt: Date.now() }, blocking: { penaltyLock: null }, redemptions: (p.redemptions ?? 0) + 1, lastQuestAt: Date.now() };
  });
  // Each part counts as its own session (a mix: reading and your course; learn: your course).
  for (const session of sessions) {
    const gym = session.sets ? { gym: gymOf(session.sets, session.minutes) } : {};
    await completeQuest(uid, didId(session.skill, "train", session.minutes), "did", null, { penalty: true, note: session.note, ...(session.ex ? { ex: session.ex } : {}), ...gym }).catch(() => null);
  }
  const log = await addDoc(collection(db, "players", uid, "log"), { questId: "redemption", slot: "penalty", title: "Redemption quest", coins: 0, xp: 0, date: todayKey(), at: serverTimestamp() }).catch(() => null);
  if (log && photo) saveProof(uid, log.id, photo).catch(() => {});
}
