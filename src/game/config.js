// Things Edward sets for everyone in the Firebase console, without a new update (Firestore `config/app`, read by
// lib/config.js; nobody can write it from the app):
//   notice: { id, title, text, from?, until?, tone? }   a System message, shown once per id (text: lines split by "|")
//   boost:  { label, xp, coins, from?, to }             quests pay ×xp EXP and ×coins coins (1 to 3) until `to`
// Dates are "2027-01-05" strings or Firestore timestamps, both inclusive. A boost needs an end date, so a forgotten
// one can't run forever. Anything malformed is ignored.
import { todayKey } from "./quests";

export const NOTICE_TITLE = 60;
export const NOTICE_LINE = 200;
export const NOTICE_LINES = 4;
export const BOOST_MAX = 3;
export const SEEN_KEEP = 20;

// "2027-01-05" from a date key string, a Firestore timestamp ({ toDate } or { seconds }), or nothing.
export function dateKeyOf(v) {
  if (v == null || v === "") return null;
  if (typeof v === "string") return /^\d{4}-\d{2}-\d{2}$/.test(v.trim()) ? v.trim() : null;
  if (typeof v?.toDate === "function") return todayKey(v.toDate());
  if (typeof v?.seconds === "number") return todayKey(new Date(v.seconds * 1000));
  if (v instanceof Date) return todayKey(v);
  return null;
}

function within(from, to, today) {
  const f = dateKeyOf(from);
  const u = dateKeyOf(to);
  if (from != null && from !== "" && !f) return false; // a date that can't be read: off, not "always"
  if (to != null && to !== "" && !u) return false;
  return (!f || f <= today) && (!u || u >= today);
}

// The notice to show now (not seen yet, inside its dates), or null.
export function activeNotice(cfg, today = todayKey(), seen = []) {
  const n = cfg?.notice;
  if (!n || typeof n !== "object") return null;
  const id = String(n.id ?? "").trim().slice(0, 40);
  const title = String(n.title ?? "").trim().slice(0, NOTICE_TITLE);
  const lines = String(n.text ?? "").split("|").map((s) => s.trim()).filter(Boolean).slice(0, NOTICE_LINES).map((s) => s.slice(0, NOTICE_LINE));
  if (!id || (!title && !lines.length)) return null;
  if (!within(n.from, n.until, today)) return null;
  if ((seen ?? []).includes(id)) return null;
  return { id, title, lines, tone: n.tone === "warn" ? "debuff" : n.tone === "buff" ? "buff" : "info" };
}

const factor = (v) => {
  const x = Number(v);
  if (!Number.isFinite(x)) return 1;
  return Math.round(Math.max(1, Math.min(BOOST_MAX, x)) * 4) / 4; // steps of 0.25
};

// The boost running today, or null. { label, xp, coins, to }
export function activeBoost(cfg, today = todayKey()) {
  const b = cfg?.boost;
  if (!b || typeof b !== "object" || b.on === false) return null;
  const xp = factor(b.xp);
  const coins = factor(b.coins);
  if (xp === 1 && coins === 1) return null;
  const to = dateKeyOf(b.to);
  if (!to || !within(b.from, b.to, today)) return null;
  return { label: String(b.label ?? "").trim().slice(0, 40), xp, coins, to };
}

// What a quest pays with the boost on (rounded like the rest of the economy).
export function boosted(boost, { coins = 0, xp = 0 }) {
  if (!boost) return { coins, xp };
  return { coins: Math.round(coins * boost.coins), xp: Math.round(xp * boost.xp) };
}

// noticesSeen after showing `id`: the newest SEEN_KEEP ids.
export const seenWith = (seen, id) => [...(seen ?? []).filter((x) => x !== id), id].slice(-SEEN_KEEP);
