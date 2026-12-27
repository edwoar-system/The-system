// Copy for Claude (Dec 26, Edward: "connect you to the app, so you know what I'm doing… just for me"): a plain-text
// picture of the last two weeks to paste into a chat with Claude. Made on the phone from your own data; nothing is
// sent anywhere unless you paste it. Never in it: your email or id, friends' names, or anything Screen Time knows.
// Journal notes only when you tick them. Pure: components/ForClaude.js reads the log and passes it in.
import { apDayN, apRun, apSummary } from "./autopilot";
import { levelFromXp } from "./economy";
import { skillById } from "./guild";
import { dayNum } from "./skills";
import { activeInjuries, injuryDays, injuryPhase } from "./injury";
import { activeRows, rowState, rowWhat } from "./inarow";
import { batterySettings } from "./battery";
import { difficultyOf } from "./difficulty";
import { paceOf } from "./pace";
import { isHard } from "./hard";
import { severityFor } from "./penalty";
import { liveStreak } from "./streak";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const skillName = (id) => skillById[id]?.name ?? id;
const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim() : `${m} min`);
const addDays = (key, n) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const clip = (s, n = 140) => { const x = String(s ?? "").replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };

// Minutes a did:<skill>:<level>:<min> entry stands for.
const didMinutes = (id) => { const m = String(id ?? "").match(/^did:[^:]+:[^:]+:(\d+)/); return m ? Number(m[1]) : 0; };

// The minutes each skill was trained per day in the last `days` days (skills[s].recent), newest first.
export function trainedBySkill(player, today, days = 14) {
  const from = dayNum(today) - days + 1;
  const out = [];
  for (const [id, s] of Object.entries(player?.skills ?? {})) {
    const total = Object.entries(s?.recent ?? {}).reduce((a, [d, m]) => (Number(d) >= from ? a + (Number(m) || 0) : a), 0);
    const daysOn = (s?.days ?? []).filter((d) => d >= from).length;
    if (total > 0 || daysOn > 0) out.push({ id, min: Math.round(total), days: daysOn });
  }
  return out.sort((a, b) => b.min - a.min || b.days - a.days);
}

// The quest log grouped per day: what got done (log = entries from players/{uid}/log, newest first).
export function logByDay(log, today, days = 14) {
  const from = addDays(today, -(days - 1));
  const by = new Map();
  for (const e of log ?? []) {
    if (!e?.date || e.date < from || e.date > today || e.slot === "shop") continue;
    const d = by.get(e.date) ?? { date: e.date, mains: 0, n: 0, coins: 0, titles: [] };
    d.n += 1;
    if (e.slot === "main") d.mains += 1;
    d.coins += Math.max(0, e.coins ?? 0);
    if (e.title && d.titles.length < 6 && !d.titles.includes(e.title)) d.titles.push(e.title);
    by.set(e.date, d);
  }
  return [...by.values()].sort((a, b) => (a.date < b.date ? 1 : -1));
}

// The whole text. ctx = { today, now, log, journals, titleOf(id), words (i18n t.forClaude), withNotes }.
export function claudeText(player, ctx) {
  const w = ctx.words;
  const today = ctx.today;
  const p = player ?? {};
  const lines = [];
  const add = (s = "") => lines.push(s);
  const head = (s) => { add(""); add(s); };

  // Who and where they stand.
  const lv = levelFromXp(p.xp ?? 0).level;
  add(fill(w.header, { name: p.name ?? "Player", date: `${dateText(today)} ${hm(ctx.now)}` }));
  add(fill(w.stats, { level: lv, xp: p.xp ?? 0, streak: liveStreak(p, today, ctx.now), coins: p.coins ?? 0 }));
  const bat = batterySettings(p);
  const modes = [
    fill(w.difficulty, { d: difficultyOf(p) }),
    fill(w.pace, { p: paceOf(p) }),
    fill(w.zone, { s: severityFor(p, today) }),
    bat ? fill(w.battery, { n: bat.n, min: bat.min }) : null,
    isHard(p) ? w.hard : null,
  ].filter(Boolean);
  add(modes.join(" · "));
  // Autopilot (game/autopilot.js): which day, how strict, the record so far.
  const ap = apRun(p);
  if (ap) {
    const s = apSummary(ap, today, p.day?.date === today ? p.day : null);
    add(fill(w.autopilot, { n: today < ap.start ? 0 : apDayN(ap, today), of: ap.days, strict: ap.plan?.strict ?? "", work: (ap.plan?.work ?? []).map((x) => `${x.id} ${x.min} min`).join(", "), kept: s.kept, missed: s.missed }));
  }

  // Body and situation.
  const inj = activeInjuries(p);
  if (inj.length || p.sick || p.away) {
    head(w.bodyTitle);
    for (const x of inj) {
      add(fill(w.injury, { part: x.part, kind: x.kind ?? "strain", since: dateText(x.since), day: injuryDays(x, today), phase: injuryPhase(x, today)?.phase ?? "", sport: x.sport ?? "around" }));
    }
    if (p.sick) add(fill(w.sick, { kind: p.sick.kind, level: p.sick.level, since: p.sick.since ? dateText(p.sick.since) : "?" }));
    if (p.away) add(fill(w.away, { kind: p.away.kind, from: dateText(p.away.from), to: dateText(p.away.to) }));
  }

  // Today.
  const day = p.day?.date === today ? p.day : null;
  head(fill(w.todayTitle, { date: dateText(today) }));
  if (day) {
    const done = day.mains.filter((m) => m.done).length;
    add(fill(w.mains, { done, of: day.mains.length }));
    for (const m of day.mains) add(`  ${m.done ? "✓" : "·"} ${ctx.titleOf(m.id) ?? m.id}`);
    if (day.side?.id) add(fill(w.side, { mark: day.side.done ? "✓" : "·", title: ctx.titleOf(day.side.id) ?? day.side.id }));
    for (const g of (day.guild ?? []).filter((x) => x.done)) add(fill(w.extra, { title: ctx.titleOf(g.id) ?? g.id }));
    const did = day.did ?? [];
    if (did.length) {
      add(w.loggedTitle);
      for (const x of did.slice(0, 12)) add(`  ${skillName(x.skill)}${x.act ? ` (${x.act})` : ""}: ${x.level ?? "train"}, ${mins(x.minutes ?? didMinutes(x.id))}${x.note ? `, "${clip(x.note, 60)}"` : ""}`);
    }
    const goals = day.goals ?? [];
    if (goals.length) add(fill(w.goalsToday, { list: goals.map((g) => `${g.done ? "✓" : "·"} ${clip(g.text, 50)}`).join("; ") }));
    const c = day.checkin;
    if (c && !c.skipped) {
      add(fill(w.checkin, { quality: c.quality ?? "?", hours: c.hours ?? "?", feel: c.feel ?? "?" }));
      if (ctx.withNotes && c.note) add(fill(w.morningNote, { note: clip(c.note, 200) }));
    }
    if (day.rules?.length) add(fill(w.rules, { list: day.rules.map((r) => r.id).join(", ") }));
  } else add(w.noBoard);

  // The last two weeks.
  const days = logByDay(ctx.log, today, 14);
  head(w.daysTitle);
  if (!days.length) add(w.noLog);
  for (const d of days) add(fill(w.dayLine, { date: dateText(d.date), n: d.n, mains: d.mains, coins: d.coins, list: d.titles.map((x) => clip(x, 50)).join("; ") }));
  const trained = trainedBySkill(p, today, 14);
  if (trained.length) {
    head(w.trainedTitle);
    add(trained.slice(0, 14).map((x) => fill(w.trained, { skill: skillName(x.id), min: mins(x.min), days: x.days })).join(" · "));
  }

  // What they're working on.
  const rows = activeRows(p);
  if (rows.length) {
    head(w.rowsTitle);
    for (const r of rows) {
      const st = rowState(r, today, p);
      add(fill(w.row, { what: rowWhat(r, skillName), n: st.n, of: st.days, mode: r.mode ?? "strict", today: st.todayDone ? w.yes : w.no, broken: st.broken ? ` ${w.broken}` : "" }));
    }
  }
  const prios = (p.priorities ?? []).map((x) => x?.text).filter(Boolean);
  if (prios.length) { head(w.priosTitle); add(prios.map((x, i) => `${i + 1}. ${clip(x, 60)}`).join("  ")); }
  const goals = (p.profile?.goals ?? []).map((g) => g?.text).filter(Boolean);
  if (goals.length) { head(w.goalsTitle); add(goals.map((x) => `· ${clip(x, 80)}`).join("\n")); }
  if (p.profile?.picked?.length) { head(w.skillsTitle); add(p.profile.picked.map(skillName).join(", ")); }

  // Sleep, last 7 mornings (Apple Health or the check-ins).
  const nights = Object.entries(p.nights ?? {}).filter(([d]) => d >= addDays(today, -6) && d <= today).sort(([a], [b]) => (a < b ? 1 : -1));
  const sleepLines = nights.map(([d, n]) => {
    const start = n.sleepStart ?? n.bed;
    const end = n.sleepEnd ?? n.stop;
    if (!start && !end && !n.asleepMin) return null;
    return fill(w.night, { date: dateText(d), from: start ? hm(start) : "?", to: end ? hm(end) : "?", asleep: n.asleepMin ? `, ${mins(n.asleepMin)} asleep` : "" });
  }).filter(Boolean);
  if (sleepLines.length) { head(w.sleepTitle); sleepLines.forEach((l) => add(l)); }

  // App blocking: only The System's own numbers.
  const b = p.blocking;
  if (b?.on) {
    const u = b.ruleUnlocks?.date === today ? b.ruleUnlocks : null;
    head(w.blockTitle);
    add(fill(w.block, { rules: (b.rules ?? []).filter((r) => r.on !== false).length, n: u?.n ?? 0, min: u?.min ?? 0, passes: p.passes ?? 0 }));
  }

  // Journal notes, only when ticked.
  if (ctx.withNotes && (ctx.journals ?? []).length) {
    head(w.journalTitle);
    for (const j of ctx.journals.slice(0, 3)) {
      add(fill(w.journal, { date: dateText(j.date), well: clip(j.well, 160) || "–", better: clip(j.better, 160) || "–", tomorrow: clip(j.tomorrow, 120) || "–" }));
    }
  }

  // Question of the day: the last answers, only when ticked (they're as private as the journal).
  if (ctx.withNotes && (ctx.thoughts ?? []).length) {
    head(w.thoughtsTitle);
    for (const x of ctx.thoughts.slice(0, 3)) {
      const said = Object.values(x.answers ?? {}).filter(Boolean).map((v) => clip(v, 160)).join(" | ");
      add(fill(w.thought, { date: dateText(x.date), q: clip(x.kind === "exercise" ? x.name : x.q, 100) || "–", a: said || "–" }));
    }
  }

  head(w.footer);
  return lines.join("\n");
}
