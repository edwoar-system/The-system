// Copy for Claude (Dec 26, Edward: "connect you to the app, so you know what I'm doing… just for me"): a plain-text
// picture of the last two weeks to paste into a chat with Claude. Made on the phone from your own data; nothing is
// sent anywhere unless you paste it. Never in it: your email or id, friends' names, or anything Screen Time knows.
// Journal notes only when you tick them. Pure: components/ForClaude.js reads the log and passes it in.
// Dec 28 (Edward: "I want the Claude summary to have more info"): also your day times and week, days off, plans and
// to-dos, reading, courses, skill ranks and what you skip, training details (maxes, records, recent sets, the split,
// moves), slowly stop, a challenge, and usual training times.
import { passesOf } from "./pass";
import { apDayN, apRun, apSummary } from "./autopilot";
import { levelFromXp } from "./economy";
import { skillById } from "./guild";
import { dayNum, skillView } from "./skills";
import { activeInjuries, injuryDays, injuryPhase } from "./injury";
import { activeRows, rowState, rowWhat } from "./inarow";
import { batterySettings } from "./battery";
import { difficultyOf } from "./difficulty";
import { paceOf } from "./pace";
import { isHard } from "./hard";
import { severityFor } from "./penalty";
import { liveStreak } from "./streak";
import { rawTimes } from "./profile";
import { blocksOn } from "./schedule";
import { dayOff } from "./holidays";
import { weekDone, weekItems } from "./week";
import { AREAS, weekState } from "./activity";
import { usualHour } from "./rhythm";
import { activeTapers, limitAt } from "./taper";
import { activeChallenge, challengeDay } from "./challenges";
import { exerciseById } from "./gym";
import { STAGES, moveName } from "./moves";
import { bookById } from "./library";
import { courseById, courseStats, dueCards } from "./courses";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const skillName = (id) => skillById[id]?.name ?? id;
const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const mins = (m) => (m >= 60 ? `${Math.floor(m / 60)} h ${m % 60 ? `${m % 60} min` : ""}`.trim() : `${m} min`);
const addDays = (key, n) => { const d = new Date(`${key}T12:00:00`); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const clip = (s, n = 140) => { const x = String(s ?? "").replace(/\s+/g, " ").trim(); return x.length > n ? `${x.slice(0, n - 1)}…` : x; };
// 7.5 → "07:30" (hours past midnight wrap round).
const hh = (h) => { if (h == null || !Number.isFinite(Number(h))) return "?"; const x = ((Number(h) % 24) + 24) % 24; const m = Math.round((x % 1) * 60); return `${String(Math.floor(x) + (m === 60 ? 1 : 0)).padStart(2, "0")}:${String(m === 60 ? 0 : m).padStart(2, "0")}`; };
const kg = (w) => `${Math.round((Number(w) || 0) * 100) / 100}`;
// Sets as short text: "60 kg × 8/8/7" when the weight stays the same, else "60×8, 62.5×6"; bodyweight "× 12/10".
export function setsText(sets) {
  const list = (sets ?? []).filter((x) => (x?.r ?? 0) > 0);
  if (!list.length) return "";
  const ws = [...new Set(list.map((x) => Number(x.w) || 0))];
  if (ws.length === 1) return `${ws[0] ? `${kg(ws[0])} kg ` : ""}× ${list.map((x) => x.r).join("/")}`;
  return list.map((x) => `${kg(x.w)}×${x.r}`).join(", ");
}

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

  // About my days: sleep times, the activity plan, philosophy I like.
  const pr = p.profile ?? {};
  const rt = rawTimes(pr);
  head(w.aboutTitle);
  add(fill(w.times, { wake: hh(rt.wake), bed: hh(rt.bed), goal: rt.bedGoal != null || rt.wakeGoal != null ? fill(w.timesGoal, { bed: hh(rt.bedGoal ?? rt.bed), wake: hh(rt.wakeGoal ?? rt.wake) }) : "" }));
  const acts = AREAS.map((a) => ({ a, s: weekState(p, a, today) })).filter((x) => x.s);
  if (acts.length) add(fill(w.activity, { list: acts.map(({ a, s }) => fill(w.activityOne, { area: w.areas[a] ?? a, done: s.done, target: s.target, want: s.want })).join(" · ") }));
  if (pr.schools?.length) add(fill(w.schools, { list: pr.schools.join(", ") }));

  // My week: the blocks I'm busy (school, work, sport), and days off coming up.
  const sched = Array.isArray(p.schedule) ? p.schedule : [];
  const off = [];
  const hw = ctx.holidays ?? {};
  const offName = (o) => (o.kind === "own" ? o.name || hw.ownDefault : o.kind === "school" ? hw.school?.[o.name] ?? hw.schoolHoliday : hw.public?.[o.name] ?? hw.publicHoliday) || o.name || o.kind;
  for (let i = 0; i < 21; i++) {
    const key = addDays(today, i);
    const o = dayOff(p, key);
    const x = o ? { ...o, from: o.from ?? key, to: o.to ?? key } : null;
    if (x && !off.some((y) => y.name === x.name && y.from === x.from)) off.push(x);
  }
  if (sched.length || off.length) {
    head(w.weekTitle);
    for (let d = 0; d < 7; d++) {
      const bl = blocksOn(sched, d);
      if (bl.length) add(`${w.days[d]}: ${bl.map((b) => `${clip(b.label || w.busy, 30)} ${hh(b.start)}–${hh(b.end)}`).join(", ")}`);
    }
    if (off.length) add(fill(w.daysOff, { list: off.slice(0, 4).map((o) => `${offName(o)} (${o.from === o.to ? dateText(o.from) : `${dateText(o.from)} – ${dateText(o.to)}`})`).join("; ") }));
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

  // Plans: this week's list and open to-dos.
  const nowDate = new Date(ctx.now);
  const wk = weekItems(p, nowDate);
  const todos = (p.todos ?? []).filter((x) => x && !x.done).slice(0, 10);
  if (wk.length || todos.length) {
    head(w.plansTitle);
    if (wk.length) add(fill(w.weekList, { list: wk.map((x) => `${x.skill ? skillName(x.skill) : clip(x.text, 40)} ${Math.min(weekDone(p, x, nowDate), x.times ?? 1)}/${x.times ?? 1}`).join(" · ") }));
    if (todos.length) add(fill(w.todos, { list: todos.map((x) => `${clip(x.text, 50)}${x.date && x.date > today ? ` (${dateText(x.date)})` : ""}`).join("; ") }));
  }

  // Reading: the book now, others started, finished, speed; poems written.
  const rd = p.reading;
  const started = Object.entries(p.books ?? {}).filter(([id, b]) => id !== rd?.bookId && (b?.pct ?? 0) > 0 && (b?.pct ?? 0) < 0.995 && bookById[id]);
  const fin = (p.booksDone ?? []).map((id) => bookById[id]?.title ?? id);
  const poems = (p.myPoems ?? []).length;
  if (rd?.title || started.length || fin.length || poems) {
    head(w.readTitle);
    if (rd?.title) {
      const pct = rd.bookId && p.books?.[rd.bookId]?.pct != null ? Math.round(p.books[rd.bookId].pct * 100) : null;
      add(fill(w.readNow, { title: rd.title, author: rd.author ? `, ${rd.author}` : "", where: pct != null ? fill(w.readPct, { pct }) : rd.pages ? fill(w.readPage, { page: rd.page ?? 0, pages: rd.pages }) : "" }));
    }
    if (started.length) add(fill(w.readStarted, { list: started.slice(0, 5).map(([id, b]) => `${bookById[id].title} ${b.name ? `(${b.name})` : `${Math.round(b.pct * 100)}%`}`).join(", ") }));
    if (fin.length) add(fill(w.readDone, { n: fin.length, list: fin.slice(-8).join(", ") }));
    const wpm = p.readWpm ?? {};
    if (wpm.fiction || wpm.nonfiction) add(fill(w.readSpeed, { list: [wpm.fiction ? `${wpm.fiction} wpm ${w.fiction}` : null, wpm.nonfiction ? `${wpm.nonfiction} wpm ${w.nonfiction}` : null].filter(Boolean).join(", ") }));
    if (poems) add(fill(w.poemsWritten, { n: poems }));
  }

  // Courses: how far, what's due.
  const courses = (ctx.courses ?? []).map((c) => ({ c, course: courseById[c.id] })).filter((x) => x.course)
    .map(({ c, course }) => ({ course, st: courseStats(course, c), due: dueCards(course, c, dayNum(today)).length }))
    .filter((x) => x.st.passed > 0 || x.due > 0).sort((a, b) => b.st.learned - a.st.learned);
  const mornings = (p.morningCourses ?? []).map((id) => courseById[id]?.name).filter(Boolean);
  if (courses.length || mornings.length) {
    head(w.coursesTitle);
    for (const x of courses.slice(0, 6)) add(fill(w.course, { name: x.course.name, passed: x.st.passed, sets: x.st.sets, learned: x.st.learned, total: x.st.total, due: x.due }));
    if (mornings.length) add(fill(w.mornings, { list: mornings.join(", ") }));
  }

  // Skills: rank and hours, usual time, and what gets skipped (game/adapt.js).
  const views = Object.entries(p.skills ?? {}).filter(([id, e]) => skillById[id] && (e?.sessions ?? 0) > 0)
    .map(([id, e]) => ({ id, v: skillView(id, e, dayNum(today)), at: usualHour(e) }))
    .sort((a, b) => b.v.minutes - a.v.minutes);
  if (views.length) {
    head(w.ranksTitle);
    add(views.slice(0, 14).map(({ id, v, at }) => fill(w.rank, { skill: skillName(id), letter: v.letter ?? "F", rusty: v.rusty ? ` ${w.rusty}` : "", hours: Math.round(v.hours * 10) / 10, n: v.sessions, last: v.since == null ? "?" : v.since === 0 ? w.today : v.since === 1 ? w.yesterday : fill(w.daysAgo, { n: v.since }), at: at != null ? fill(w.usually, { at: hh(at) }) : "" })).join("\n"));
    const ad = Object.entries(p.adapt ?? {}).filter(([id, a]) => skillById[id] && String(a?.r ?? "").length >= 4).map(([id, a]) => {
      const r = String(a.r); const d = [...r].filter((c) => c === "1").length;
      return { id, d, n: r.length, rate: d / r.length };
    });
    const skipped = ad.filter((x) => x.rate <= 0.4).sort((a, b) => a.rate - b.rate);
    const always = ad.filter((x) => x.rate >= 0.9 && x.n >= 6);
    if (skipped.length) add(fill(w.skipped, { list: skipped.slice(0, 5).map((x) => `${skillName(x.id)} (${x.d} of ${x.n})`).join(", ") }));
    if (always.length) add(fill(w.always, { list: always.slice(0, 5).map((x) => skillName(x.id)).join(", ") }));
  }

  // Training details: maxes, records, recent sets, the split, moves.
  const maxes = Object.entries(p.maxes ?? {}).filter(([, v]) => Number(v) > 0).map(([k, v]) => `${skillName(k)} ${v}`);
  const cam = Object.entries(p.camMax ?? {}).filter(([, v]) => (v?.n ?? 0) > 0).map(([k, v]) => fill(w.camera, { name: exerciseById[k]?.name ?? k, n: v.n }));
  const best = Object.entries(p.gymBest ?? {}).filter(([k, v]) => exerciseById[k] && (v?.w ?? 0) > 0).sort(([, a], [, b]) => (b.w ?? 0) - (a.w ?? 0));
  const from14 = addDays(today, -13);
  const recent = new Map();
  for (const [id, list] of Object.entries(p.gymHist ?? {})) {
    for (const e of list ?? []) {
      if (!e?.d || e.d < from14 || e.d > today) continue;
      const txt = setsText(e.s);
      if (txt) recent.set(e.d, [...(recent.get(e.d) ?? []), `${exerciseById[id]?.name ?? id} ${txt}`]);
    }
  }
  const moves = [];
  for (const [skill, m] of Object.entries(p.moves ?? {})) {
    for (const [id, x] of Object.entries(m ?? {})) if (STAGES.includes(x?.stage)) moves.push({ skill, id, x });
  }
  moves.sort((a, b) => ((b.x.last ?? "") > (a.x.last ?? "") ? 1 : -1));
  const gw = p.gymWeek;
  const split = (p.gym?.days ?? []).map((d) => d?.name).filter(Boolean);
  if (maxes.length || cam.length || best.length || recent.size || moves.length || split.length) {
    head(w.trainTitle);
    if (maxes.length || cam.length) add(fill(w.maxes, { list: [...maxes, ...cam].join(", ") }));
    if (best.length) add(fill(w.bests, { list: best.slice(0, 8).map(([k, v]) => `${exerciseById[k].name} ${kg(v.w)} kg × ${v.r}`).join(", ") }));
    if (split.length) add(fill(w.split, { list: split.join(" / "), next: split[(p.gym?.next ?? 0) % split.length] ?? split[0] }));
    if (gw?.key && gw.key >= addDays(today, -6)) add(fill(w.gymWeek, { n: gw.n ?? 0, sets: gw.sets ?? 0, vol: gw.vol ?? 0 }));
    for (const [d, list] of [...recent.entries()].sort(([a], [b]) => (a < b ? 1 : -1)).slice(0, 6)) add(`${dateText(d)}: ${list.slice(0, 8).join("; ")}`);
    if (moves.length) add(fill(w.moves, { list: moves.slice(0, 8).map(({ skill, id, x }) => `${moveName(skill, id, p)} (${skillName(skill)}, ${w.stages[x.stage] ?? x.stage}, ${mins(Math.round(x.min ?? 0))})`).join(", ") }));
  }

  // Slowly stop and a challenge.
  const tapers = activeTapers(p);
  const ch = activeChallenge(p, today);
  if (tapers.length || ch) {
    head(w.cutTitle);
    for (const x of tapers) add(fill(w.taper, { name: clip(x.name, 40), limit: limitAt(x, x.step ?? 0), unit: x.unit ?? "", step: x.step ?? 0, steps: x.steps ?? 0, goal: x.goal }));
    if (ch) add(fill(w.challenge, { name: clip(ch.name ?? ch.id ?? "", 50), n: challengeDay(ch, today), of: ch.days ?? "?" }));
  }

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
    add(fill(w.block, { rules: (b.rules ?? []).filter((r) => r.on !== false).length, n: u?.n ?? 0, min: u?.min ?? 0, passes: passesOf(p) }));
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
