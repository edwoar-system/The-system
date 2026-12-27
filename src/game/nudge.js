// Instead of scrolling (Dec 27, Edward: "When you see someone has been on their phone or on distracting apps, you
// give them a message: you've been distracted, don't know what to do? You can think about this question for a
// while… and maybe other options, because not everyone likes questions like those. Things adjusted to the player").
//
// How it works (lib/nudge.js does the phone part): Screen Time counts the minutes you spend in the apps you picked
// (selection NUDGE_SEL) from your wake time to your bedtime. At the first mark (say 30 min) and then every `every`
// minutes, up to `max` a day, the phone's own Screen Time extension sends a notification with ONE suggestion.
// The words are written by the app ahead of time (again whenever it opens or your day changes), so the extension
// only has to send them; nothing about your apps leaves the phone. Tapping it opens the Instead sheet.
// What it suggests is yours to pick (KINDS), comes from your own day (your next quest, your course, your book,
// today's question), steps aside when it can't fit (an injury, a sick day, Low battery), and leans towards what you
// actually do after a nudge (learn = { kind: { s shown, d done, n "something else" } }). Pure.

export const NUDGE_SEL = "sel_nudge";
// No "_" in the name (the library splits its event keys on it), and not r_/o_, so the blocking plan leaves it alone.
export const NUDGE_ACTIVITY = "nudge";
export const FIRSTS = [15, 30, 45, 60, 90];
export const EVERYS = [15, 30, 60];
export const MAXES = [1, 2, 3, 4, 6];
export const KINDS = ["question", "quest", "learn", "read", "breathe", "outside", "move", "water", "tidy", "plan", "reach"];
export const NUDGE_DEFAULT = { on: false, first: 30, every: 30, max: 4, sound: false, kinds: null };
export const PAY_MAX = 3; // "I did it" pays 1 coin, the first 3 a day

const near = (list, v, d) => (list.includes(v) ? v : d);
export function nudgeSettings(blocking) {
  const n = { ...NUDGE_DEFAULT, ...(blocking?.nudge ?? {}) };
  return { ...n, on: !!n.on, first: near(FIRSTS, n.first, 30), every: near(EVERYS, n.every, 30), max: near(MAXES, n.max, 4), sound: !!n.sound, kinds: Array.isArray(n.kinds) ? n.kinds.filter((k) => KINDS.includes(k)) : null };
}

// The minutes of use at which a nudge comes: the first mark, then every `every` minutes. Names are the minutes,
// so the extension can tell a bigger one from a smaller one ("120" > "90").
export function nudgeEvents(s) {
  const out = [];
  for (let i = 0; i < s.max; i++) out.push(s.first + i * s.every);
  return out.filter((m) => m <= 12 * 60);
}

// From wake time to bedtime (decimal hours from game/profile dayTimes), as a daily schedule. A bedtime after
// midnight ends the day at 23:59 (one schedule can't run past midnight); a broken one too.
export function nudgeWindow(times) {
  const r5 = (h) => Math.round(h * 12) / 12;
  const wake = Number.isFinite(times?.wake) ? r5(Math.max(0, Math.min(times.wake, 22))) : 7;
  let bed = Number.isFinite(times?.bed) ? r5(times.bed) : 23;
  if (bed >= 24 || bed <= wake + 1) bed = 23 + 59 / 60;
  const comp = (h) => ({ hour: Math.floor(h + 1e-9), minute: Math.round((h - Math.floor(h + 1e-9)) * 60) % 60 });
  return { start: comp(wake), end: comp(bed), from: wake, to: bed };
}

// What it suggests unless you pick yourself: built from what you told the System.
export function defaultKinds(player) {
  const picked = player?.profile?.picked ?? player?.profile?.interests ?? [];
  const has = (list) => picked.some((s) => list.includes(s));
  const out = ["quest"];
  if (has(["philosophy", "stoic", "journal", "meditation"])) out.push("question");
  if (has(LANG) || (player?.morningCourses ?? []).length) out.push("learn");
  if (player?.profile?.read !== "none" && (has(["reading"]) || player?.reading?.title)) out.push("read");
  out.push("breathe", "outside", "move");
  return out;
}
const LANG = ["japanese", "korean", "mandarin", "spanish", "french", "german", "italian", "portuguese", "russian", "latin", "chinese", "dutch", "english", "swedish"];
export const kindsOf = (player, s) => (s.kinds && s.kinds.length ? s.kinds : defaultKinds(player));

// Can this kind be suggested today? ctx = { quest, course, book, question, injured, legsHurt, sick, battery }.
export function kindReady(kind, ctx) {
  if (kind === "quest") return !!ctx.quest;
  if (kind === "learn") return !!ctx.course;
  if (kind === "question") return !!ctx.question;
  if (kind === "move") return !ctx.sick && !ctx.legsHurt && !ctx.battery;
  if (kind === "outside") return !ctx.sick;
  return true;
}

// How likely you are to do it after a nudge (what you did, what you waved away), with a little room to try others.
export function kindScore(learn, kind) {
  const x = learn?.k?.[kind] ?? {};
  return ((x.d ?? 0) + 1) / ((x.s ?? 0) + (x.n ?? 0) + 2) + 0.08;
}

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };

// One kind per mark, weighted by kindScore, never the same twice in a row when there's a choice. Stable all day.
export function pickKinds(kinds, n, learn, seed) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const pool = kinds.length > 1 ? kinds.filter((k) => k !== out[i - 1]) : kinds;
    if (!pool.length) break;
    const w = pool.map((k) => kindScore(learn, k));
    let r = (hash(`${seed}:${i}`) / 4294967296) * w.reduce((a, b) => a + b, 0);
    let pick = pool[pool.length - 1];
    for (let j = 0; j < pool.length; j++) { r -= w[j]; if (r <= 0) { pick = pool[j]; break; } }
    out.push(pick);
  }
  return out;
}

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// The suggestion's words: words = t.instead (i18n), ctx as in kindReady (names already resolved).
export function suggestion(kind, ctx, words) {
  const s = words.say;
  if (kind === "question") return fill(s.question, { q: ctx.question.text });
  if (kind === "quest") return fill(s.quest, { quest: ctx.quest.title });
  if (kind === "learn") return fill(s.learn, { course: ctx.course.name });
  if (kind === "read") return ctx.book ? fill(s.readBook, { book: ctx.book }) : s.read;
  if (kind === "move") return ctx.injured ? s.walk : s.move;
  return s[kind] ?? "";
}

// The notifications for today: [{ at: minutes, kind, title, body, data }].
export function nudgePlan(player, s, ctx, words, seed) {
  const marks = nudgeEvents(s);
  const ready = kindsOf(player, s).filter((k) => kindReady(k, ctx));
  const kinds = pickKinds(ready.length ? ready : ["breathe"], marks.length, player?.nudgeLearn, seed);
  return marks.map((at, i) => {
    const kind = kinds[i] ?? "breathe";
    return {
      at, kind,
      title: i === 0 ? words.noteTitle : words.noteAgain,
      body: `${i === 0 ? words.lead : words.leadAgain} ${suggestion(kind, ctx, words)}`,
      data: { kind: "nudge", s: kind, at, q: kind === "question" ? ctx.question?.id ?? null : null, quest: kind === "quest" ? ctx.quest?.id ?? null : null, slot: kind === "quest" ? ctx.quest?.slot ?? null : null, course: kind === "learn" ? ctx.course?.id ?? null : null },
    };
  });
}

// What a nudge did: shown (it fired), done (you did it), nope (you asked for something else). Keeps it small.
export function learnUp(learn, kind, field, date) {
  const k = { ...(learn?.k ?? {}) };
  const x = { s: 0, d: 0, n: 0, ...(k[kind] ?? {}) };
  x[field] = (x[field] ?? 0) + 1;
  // Old habits fade: past 30 shown, everything halves (so a change in you shows up within weeks).
  if (x.s > 30) { x.s = Math.round(x.s / 2); x.d = Math.round(x.d / 2); x.n = Math.round(x.n / 2); }
  k[kind] = x;
  return { ...(learn ?? {}), k, at: date };
}

// "I did it" pays a coin, the first PAY_MAX a day; leaving for a quest or a course pays nothing here (they pay
// themselves). day = { date, n: scrolls broken today, paid: coins paid today }.
export function payNow(day, date, noCoin = false) {
  const same = day?.date === date;
  const n = same ? day.n ?? 0 : 0;
  const paid = same ? day.paid ?? 0 : 0;
  const pay = !noCoin && paid < PAY_MAX ? 1 : 0;
  return { pay, day: { date, n: n + 1, paid: paid + pay } };
}

// Which marks fired since `since` (ms), from the extension's own records: { "30": ms, … }.
export function firedSince(records, since) {
  return Object.entries(records ?? {}).filter(([, ms]) => Number(ms) > since).map(([at, ms]) => ({ at: Number(at), ms: Number(ms) })).sort((a, b) => a.ms - b.ms);
}
