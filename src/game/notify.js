// Which notifications the phone should have scheduled, worked out from the player. Pure: no native calls.
// Everything is local (scheduled on the phone), so nothing needs a server.
import { playDay, revealMode } from "./reveal";
import { myLines, pickLine } from "./voice";
import { questById, todayKey } from "./quests";
import { URGENT } from "./urgent";
import { dayEndHour, deadlineHour, isInPenalty, penaltyOn } from "./penalty";
import { quietUntil } from "./night";
import { ladderById, RANKS } from "./ladders";
import { guildQuest, skillById } from "./guild";
import { dayNum, skillView, trialState, TRIAL_DAYS } from "./skills";
import { quoteOfDay } from "./quotes";
import { quickById, quickToday } from "./quick";
import { dayTimes, dutyQuest } from "./profile";
import { busyBlocks, hhmm, isBusy, outsideBusy } from "./schedule";
import { isHard } from "./hard";
import { programQuest } from "./programs";
import { splitQuest } from "./gym";
import { reminderDone } from "./reminders";
import { plannedOn } from "./weekplan";
import { needsWhy, whyNow } from "./why";
import { roundAmounts, spreadOn } from "./spread";
import { t } from "../i18n";
import { activeRows, rowState, rowWhat } from "./inarow";
import { batteryOn, batterySettings, batteryTimes, isMindSkill } from "./battery";
import { apTimes, apToday, autopilotQuest } from "./autopilot";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

export const NOTIFY_KINDS = ["morning", "nudge", "comeback", "logit", "almost", "breaks", "schedule", "deadline", "bedtime", "penalty", "water", "trial", "rust", "apptime"];
export const NOTIFY_DEFAULTS = { ...Object.fromEntries(NOTIFY_KINDS.map((k) => [k, true])), often: "normal" };
// How often (players.notify.often): open-quest nudges a day and "come back" check-ins after you leave the app.
export const OFTEN = ["few", "normal", "lots"];
const NUDGES = { few: (w) => [w + 6], normal: (w) => [w + 4, w + 8], lots: (w) => [w + 3, w + 5, w + 7, w + 9, w + 11, w + 13] };
const COMEBACK_GAPS = { few: [7], normal: [4, 8], lots: [2.5, 5, 7.5] }; // hours after you last had the app open
const MAX_SCHEDULED = 60; // iPhone keeps at most 64 waiting notifications
export const WATER_HOURS = [10, 12, 14, 16, 18];
const LOOK_AHEAD_DAYS = 2; // today and tomorrow; rescheduled every time the app opens or the player changes
const MAX_RUST = 3;

// In Hard mode every reminder is on and can't be turned off.
export const notifySettings = (player) => (isHard(player) ? { ...NOTIFY_DEFAULTS } : { ...NOTIFY_DEFAULTS, ...(player?.notify ?? {}) });

// A quest's title from its id, for "still open" reminders.
function questTitle(id, player) {
  if (questById[id]) return questById[id].title;
  if (id.startsWith("g:")) return guildQuest(id)?.title;
  if (id.startsWith("d:")) return dutyQuest(id)?.title;
  if (id.startsWith("p:")) return programQuest(id, player)?.title;
  if (id.startsWith("gs:")) return splitQuest(id, player?.gym)?.title;
  return null;
}
// The quest itself (for "why now" on hard ones you asked for).
function questOf(id, player) {
  if (id.startsWith("g:")) return guildQuest(id);
  if (id.startsWith("p:")) return programQuest(id, player);
  if (id.startsWith("gs:")) return splitQuest(id, player?.gym);
  return null;
}
const listOf = (titles) => (titles.length > 3 ? `${titles.slice(0, 3).join(", ")} +${titles.length - 3}` : titles.join(", "));
// A short quote under a reminder, different each time.
const quoteLine = (key, n, player) => { const q = quoteOfDay(key, n, player?.profile?.schools, player?.favQuotes); return `"${q.text}" (${q.who})`; };
// Your chosen voice (game/voice.js): your own lines, a coach, calm, or a quote.
const voiceLine = (key, n, player) => pickLine(myLines(player, t.notify.library), key, n) ?? quoteLine(key, n, player);

// Seeded random so the urgent times for a day stay the same when the plan is rebuilt.
function seeded(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

const at = (base, dayOffset, hour, minute = 0) => new Date(base.getFullYear(), base.getMonth(), base.getDate() + dayOffset, hour, minute, 0, 0);
const fromDayNum = (n, hour) => {
  const d = new Date(n * 86400000);
  return new Date(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate(), hour, 0, 0, 0);
};

// Urgent quest times for one day: spread over your waking hours (an hour after waking until an hour
// before bed, within 8:00–22:00), one per slot.
// busy: today's busy blocks (game/schedule). Urgent quests are spread over the free time only.
export function urgentTimes(uid, dateKey, count, base, profile = null, busy = []) {
  const rand = seeded(`${uid}:${dateKey}`);
  const { wake, bed } = dayTimes(profile);
  const start = Math.max(URGENT.dayStartHour, wake + 1) * 60;
  const end = Math.min(URGENT.dayEndHour, bed - 1) * 60;
  // Free stretches (minutes) between start and end.
  const free = [];
  let cur = start;
  busy.map((x) => ({ s: x.start * 60, e: x.end * 60 })).sort((x, y) => x.s - y.s).forEach(({ s: bs, e: be }) => {
    if (bs > cur) free.push([cur, Math.min(bs, end)]);
    cur = Math.max(cur, be);
  });
  if (cur < end) free.push([cur, end]);
  const spans = free.filter(([x, y]) => y - x >= 20);
  const total = spans.reduce((n, [x, y]) => n + (y - x), 0);
  if (total < 30) return [];
  // Walk along the free minutes as if they were one line, one urgent quest per equal slot.
  const toClock = (m) => { for (const [x, y] of spans) { if (m <= y - x) return x + m; m -= y - x; } return null; };
  const slot = total / Math.max(1, count);
  return Array.from({ length: count }, (_, i) => {
    const minute = toClock(Math.round(i * slot + 10 + rand() * Math.max(0, slot - 25)));
    return minute == null ? null : at(base, 0, Math.floor(minute / 60), Math.round(minute % 60));
  }).filter(Boolean);
}

// The list of notifications to schedule: { id, date, title, body, data }.
export function notificationPlan(player, uid, now = new Date()) {
  if (!player) return [];
  const s = notifySettings(player);
  // A new player in their first days (game/reveal.js) gets few nudges unless they chose how often.
  const own = isHard(player) ? null : player?.notify?.often;
  const often = OFTEN.includes(own) ? own
    : revealMode(player) === "grow" && playDay(player, todayKey(now)) < 5 ? "few" : OFTEN.includes(s.often) ? s.often : "normal";
  const out = [];
  // After "I'm going to sleep", nothing until your wake time.
  const quiet = quietUntil(player, now.getTime());
  const add = (n) => { if (n.date > now && !(quiet && n.date.getTime() < quiet)) out.push(n); };
  const today = todayKey(now);
  const day = player.day?.date === today ? player.day : null;
  const openMains = day ? day.mains.filter((m) => !m.done).length : 3;

  for (let d = 0; d < LOOK_AHEAD_DAYS; d++) {
    const base = at(now, d, 12);
    const key = todayKey(base);
    const mainsOpen = d === 0 ? openMains : 3;

    // Sub-scenarios (urgent quests) only come while you're home with the app open, so none are scheduled here.
    // Evening (bedtime quest) an hour before bed; the main-quest deadline at midnight (+ any extra time).
    const evening = dayEndHour(player.profile);
    const eveningAt = at(base, 0, Math.floor(evening), Math.round((evening % 1) * 60));
    const end = deadlineHour(d === 0 ? day : { date: key }, player.profile);
    const endAt = at(base, 0, Math.floor(end), Math.round((end % 1) * 60));
    const hard = isHard(player, base.getTime());
    const busy = busyBlocks(player, key);
    const openTitles = d === 0 && day ? day.mains.filter((m) => !m.done).map((m) => questTitle(m.id, player)).filter(Boolean) : [];
    // What drives you (Tune) changes the first line of a nudge.
    const total = d === 0 && day ? day.mains.length : 3;
    const drive = player.profile?.drive ? `${fill(t.notify.drive[player.profile.drive], { done: total - mainsOpen, total })} ` : "";
    const openLine = drive + (openTitles.length ? fill(t.notify.stillOpen, { list: listOf(openTitles) }) : fill(t.notify.waiting, { n: mainsOpen }));
    // Low battery (game/battery.js): a few calm reminders below take the place of every push.
    const bat = batteryOn(player, key);

    // Nudges while main quests are open: twice a day, every hour in Hard mode. Never during busy blocks.
    if (!bat && s.nudge && mainsOpen > 0) {
      const { wake } = dayTimes(player.profile);
      const hours = hard
        ? Array.from({ length: 24 }, (_, i) => Math.ceil(wake) + 2 + i).filter((h) => h <= end - 1.5)
        : (NUDGES[often] ?? NUDGES.normal)(wake).map(Math.round).filter((h) => h <= end - 1.5);
      // Normal nudges move to just after a busy block; hourly Hard ones in a busy block are skipped.
      const times = hard ? hours.filter((h) => !isBusy(busy, h)) : [...new Set(hours.map((h) => outsideBusy(busy, h, end - 1.5)).filter((h) => h != null))];
      times.forEach((h, i) => add({ id: `nudge-${key}-${Math.round(h * 60)}`, date: at(base, 0, Math.floor(h), Math.round((h % 1) * 60)), title: hard ? t.notify.nudgeHardTitle : t.notify.nudgeTitle,
        body: `${openLine}\n${voiceLine(key, i + 1, player)}`, data: { kind: "quests" } }));
    }
    // Hard quests you asked for yourself (guild, program, gym split): the System keeps at you about them,
    // with a reason to go now. Two alerts per quest at most, outside your busy blocks.
    if (!bat && s.nudge && d === 0 && day) {
      const { wake } = dayTimes(player.profile);
      const slots = [wake + 3, wake + 6, wake + 9, end - 2].map((h) => Math.round(h * 4) / 4).filter((h) => h <= end - 1 && !isBusy(busy, h));
      day.mains.filter((m) => !m.done).map((m) => questOf(m.id, player)).filter((q) => q && needsWhy(q)).slice(0, 2).forEach((q, k) => {
        const w = whyNow(q, key);
        slots.map((h) => at(base, 0, Math.floor(h), Math.round((h % 1) * 60) + k * 7)).filter((date) => date > now).slice(0, 2).forEach((date, i) => add({
          id: `hardq-${key}-${q.id}-${i}`, date, title: fill(t.notify.hardTitle, { title: q.title }),
          body: `${w.line}\n"${w.quote.text}" (${w.quote.who})`, data: { kind: "quests" },
        }));
      });
    }
    // Low battery: at most `remind` a day, spread over the day and out of busy blocks, each naming one small thing.
    if (bat && mainsOpen > 0) {
      const b = batterySettings(player);
      const { wake } = dayTimes(player.profile);
      const last = Math.min(evening, end);
      // "Japanese for 15 minutes": the skill and the short length, not the quest's long title.
      const named = d === 0 && day ? day.mains.filter((m) => !m.done).map((m) => {
        const q = questOf(m.id, player);
        return q?.skill && isMindSkill(q.skill) ? fill(t.battery.notifyQuest, { skill: skillById[q.skill]?.name ?? q.skill, min: b.min }) : questTitle(m.id, player);
      }).filter(Boolean) : [];
      batteryTimes(b.remind, { wake, evening: last }, (h) => outsideBusy(busy, h, last - 1)).forEach((h, i) => {
        const quest = named.length ? named[i % named.length] : null;
        add({ id: `battery-${key}-${i}`, date: at(base, 0, Math.floor(h), Math.round((h % 1) * 60)), title: t.battery.notifyTitle,
          body: quest ? fill(pickLine(t.battery.notifyLines, `${key}:bat`, i) ?? t.battery.notifyLines[0], { quest }) : fill(t.battery.notifyLater, { n: b.n, min: b.min }),
          data: { kind: "quests" } });
      });
    }
    // Your weekly plan: 20 minutes before each planned skill ("Golf at 07:00").
    if (s.schedule !== false) {
      plannedOn(player, base).forEach(({ skill, time }) => {
        if (!time || !skillById[skill]) return;
        const [hh, mm] = time.split(":").map(Number);
        const date = new Date(at(base, 0, hh, mm).getTime() - 20 * 60000);
        if (date > now) add({ id: `plan-${skill}-${key}`, date, title: fill(t.notify.planTitle, { skill: skillById[skill].name, time }), body: t.notify.planBody, data: { kind: "quests" } });
      });
    }
    // Autopilot (game/autopilot.js): each kind of work at its planned time while it's still open, moved past a busy
    // block like the board does (the "schedule" switch).
    const apr = apToday(player, key);
    if (apr && s.schedule !== false) {
      const open = d === 0 && day ? new Set(day.mains.filter((m) => !m.done).map((m) => m.id)) : null;
      Object.entries(apTimes(apr, player, key)).forEach(([id, h0]) => {
        if (open && !open.has(id)) return;
        const q = autopilotQuest(id, player, t.autopilot, key);
        const h = outsideBusy(busy, h0, end - 0.5);
        if (!q || h == null) return;
        add({ id: `ap-${key}-${id}`, date: at(base, 0, Math.floor(h), Math.round((h % 1) * 60)), title: fill(t.autopilot.notifyTitle, { title: q.title }), body: q.focus || t.autopilot.notifyBody, data: { kind: "quests" } });
      });
    }
    // Your schedule: a reminder 10 minutes before each busy block.
    if (s.schedule) {
      busy.filter((b) => b.label).forEach((b) => {
        const start = at(base, 0, Math.floor(b.start), Math.round((b.start % 1) * 60));
        add({ id: `sched-${key}-${b.id ?? b.start}`, date: new Date(start.getTime() - 10 * 60000), title: fill(t.notify.schedTitle, { label: b.label }),
          body: fill(t.notify.schedBody, { label: b.label, from: hhmm(b.start), to: hhmm(b.end) }), data: { kind: "quests" } });
      });
    }
    // Last call an hour before the day ends, with what's still open.
    if (!bat && s.deadline && mainsOpen > 0) {
      add({ id: `deadline-${key}`, date: new Date(endAt.getTime() - 3600000), title: t.notify.deadlineTitle,
        body: fill(mainsOpen === 1 ? t.notify.deadlineOne : t.notify.deadlineMany, { n: mainsOpen, list: openTitles.length ? listOf(openTitles) : t.notify.yourQuests, time: hhmm(end) }), data: { kind: "quests" } });
    }
    // The day ends: get ready for bed (and a reminder of anything you forgot).
    if (s.bedtime && !(d === 0 && day?.end?.done)) {
      add({ id: `bedtime-${key}`, date: eveningAt, title: t.notify.bedTitle,
        body: `${!bat && mainsOpen > 0 && openTitles.length ? `${fill(t.notify.forgot, { list: listOf(openTitles), time: end >= 24 ? t.settings.deadlines[24].toLowerCase() : hhmm(end) })} ` : ""}${t.notify.bedBody}\n${voiceLine(key, 9, player)}`, data: { kind: "quests" } });
      if (hard) add({ id: `bedtime2-${key}`, date: new Date(eveningAt.getTime() + 30 * 60000), title: t.notify.bedTitle2, body: t.notify.bedBody2, data: { kind: "quests" } });
    }
    if (s.penalty && mainsOpen > 0 && penaltyOn(player, key) && !(d === 0 && (isInPenalty(player) || day?.first))) {
      add({ id: `penalty-${key}`, date: new Date(endAt.getTime() + 60000), title: t.notify.penaltyTitle, body: t.notify.penaltyBody, data: { kind: "status" } });
    }
    if (!bat && s.water) {
      const goal = quickById.water.goal;
      const had = d === 0 ? quickToday(player).water ?? 0 : 0;
      if (had < goal) {
        WATER_HOURS.filter((h) => !isBusy(busy, h)).forEach((h) => add({ id: `water-${key}-${h}`, date: at(base, 0, h), title: t.notify.waterTitle,
          body: fill(t.notify.waterBody, { n: had, goal }), data: { kind: "quests" } }));
      }
    }
    // Days in a row (game/inarow.js): a reminder at the row's time on days it isn't done yet.
    activeRows(player).forEach((row) => {
      if (!row.remind || row.start > key) return;
      const st = rowState(row, todayKey(now), player);
      if (st.broken || st.won || (d === 0 && st.todayDone)) return;
      const [hh, mm] = String(row.remind).split(":").map(Number);
      if (!Number.isFinite(hh) || !Number.isFinite(mm)) return;
      // The day it will be: today = the next one; tomorrow = one more if today is done, two if not yet.
      const n = Math.min(st.days, d === 0 ? st.n + 1 : st.n + (st.todayDone ? 1 : 2));
      add({ id: `row-${row.id}-${key}`, date: at(base, 0, hh, mm), title: fill(t.rows.notifyTitle, { n, of: st.days, what: rowWhat(row, (x) => skillById[x]?.name ?? x) }),
        body: pickLine(t.rows.notifyLines, `${key}:row`, d + st.n) ?? t.rows.notifyLines[0], data: { kind: "quests" } });
    });
    // Your own reminders ("don't forget"): daily ones every day, one-off ones on their date.
    (player.reminders ?? []).forEach((r) => {
      if (r.repeat !== "daily" && r.date !== key) return;
      if (d === 0 && reminderDone(player, r.id, key)) return; // already ticked off today
      const [hh, mm] = String(r.time).split(":").map(Number);
      if (!Number.isFinite(hh) || !Number.isFinite(mm)) return;
      add({ id: `rem-${r.id}-${key}`, date: at(base, 0, hh, mm), title: t.notify.reminderTitle, body: r.text, data: { kind: "status" } });
    });
    // Check-ins (each its own switch). The plan is rebuilt whenever the app opens or your data changes, so
    // "now" is when you were last here.
    const { wake } = dayTimes(player.profile);
    const doneSomething = d === 0 && day ? (day.did ?? []).length > 0 || day.mains.some((m) => m.done) : false;
    const lineOf = (list, n) => pickLine(list, `${key}:${n}`, n) ?? list?.[0] ?? "";
    const inDay = (date) => { const h = date.getHours() + date.getMinutes() / 60; return h >= wake + 1 && h < Math.min(end - 1, evening) && !isBusy(busy, h); }; // not in your evening wind-down
    // Come back: you left the app and quests are still open. Pleading, funny, soft: one line per check-in.
    if (!bat && s.comeback && d === 0 && mainsOpen > 0) {
      (COMEBACK_GAPS[often] ?? COMEBACK_GAPS.normal).forEach((g, i) => {
        const date = new Date(now.getTime() + g * 3600000);
        if (todayKey(date) === key && inDay(date)) add({ id: `back-${key}-${i}`, date, title: t.notify.backTitle, body: lineOf(t.notify.back, i + now.getHours()), data: { kind: "quests" } });
      });
    }
    // Log it: nothing logged yet by the evening. Did you do something? Ten seconds.
    if (!bat && s.logit && !doneSomething) {
      const h = Math.min(19.5, end - 2);
      const date = at(base, 0, Math.floor(h), Math.round((h % 1) * 60));
      if (inDay(date)) add({ id: `logit-${key}`, date, title: t.notify.logTitle, body: lineOf(t.notify.logLines, d + 3), data: { kind: "log" } });
    }
    // Almost: one main quest left (of 2+), then you can chill.
    if (!bat && s.almost && d === 0 && day && mainsOpen === 1 && day.mains.length > 1) {
      const date = new Date(now.getTime() + 90 * 60000);
      if (todayKey(date) === key && inDay(date)) add({ id: `almost-${key}`, date, title: t.notify.almostTitle, body: fill(lineOf(t.notify.almostLines, now.getHours()), { quest: openTitles[0] ?? t.notify.yourQuests }), data: { kind: "quests" } });
    }

    // Morning: the day's quote and your start quest, around your wake time (never the exact same minute).
    if (s.morning) {
      const { wake } = dayTimes(player.profile);
      const minute = Math.round(wake * 60 + seeded(`${uid}:${key}:m`)() * 30);
      const q = quoteOfDay(key, 0, player.profile?.schools, player.favQuotes);
      add({ id: `morning-${key}`, date: at(base, 0, Math.floor(minute / 60), minute % 60), title: t.notify.morningTitle,
        body: `${q.text} (${q.who}) ${t.notify.morningBody}`, data: { kind: "quests" } });
    }
  }

  // Low battery: no pushing about trials or rust either.
  const batNow = batteryOn(player, today);
  // Rank trials: the evening two days before the 7-day week runs out (so today and tomorrow are left).
  if (s.trial && !batNow) {
    Object.entries(player.trials ?? {}).forEach(([id, tr]) => {
      const L = ladderById[id];
      const st = L ? trialState(tr, L, player.skills?.[id]?.ticks) : null;
      if (!st || st.started == null || st.complete) return;
      add({ id: `trial-${id}`, date: fromDayNum(st.started + TRIAL_DAYS - 2, 18), title: t.notify.trialTitle,
        body: fill(t.notify.trialBody, { skill: skillById[id]?.name ?? id, rank: RANKS[st.rank] }), data: { kind: "skill", skill: id } });
    });
  }

  // Rust: two days before a trained skill starts to rust (the nearest few only).
  if (s.rust && !batNow) {
    const todayN = dayNum(today);
    Object.keys(player.skills ?? {})
      .filter((id) => ladderById[id])
      .map((id) => skillView(id, player.skills[id], todayN))
      .filter((v) => v.trained && v.rustIn != null && v.rustIn >= 2)
      .sort((a, b) => a.rustIn - b.rustIn)
      .slice(0, MAX_RUST)
      .forEach((v) => add({ id: `rust-${v.id}`, date: fromDayNum(todayN + v.rustIn - 2, 18), title: t.notify.rustTitle,
        body: fill(t.notify.rustBody, { skill: skillById[v.id]?.name ?? v.id }), data: { kind: "skill", skill: v.id } }));
  }

  // Breaks: during a long "Lock in now" (an hour or more), a short break every 50 minutes.
  const lock = player.blocking?.lockNow;
  if (s.breaks && lock?.until && lock.until - (lock.from ?? 0) >= 60 * 60000 && lock.why !== "nophone") {
    for (let k = 1; k < 8; k++) {
      const date = new Date((lock.from ?? 0) + k * 50 * 60000);
      if (date.getTime() >= lock.until - 10 * 60000) break;
      add({ id: `break-${lock.from}-${k}`, date, title: t.notify.breakTitle, body: pickLine(t.notify.breakLines, `${lock.from}`, k) ?? "", data: { kind: "status" } });
    }
  }

  // App time from the shop: a warning 5 minutes before the end, and when it's over.
  const app = player.appTime;
  if (s.apptime && app?.end > now.getTime()) {
    if (app.end - 5 * 60000 > now.getTime()) add({ id: `app-5-${app.end}`, date: new Date(app.end - 5 * 60000), title: t.notify.appSoonTitle, body: t.notify.appSoonBody, data: { kind: "status" } });
    add({ id: `app-end-${app.end}`, date: new Date(app.end), title: t.notify.appEndTitle, body: t.notify.appEndBody, data: { kind: "status" } });
  }

  // Spread it out (game/spread.js): a nudge for each round and block still to come (the "schedule" switch).
  const sp = player.spread;
  if (s.schedule && spreadOn(sp, sp?.date, now.getTime())) {
    (sp.rounds ?? []).forEach((r, i) => {
      if (r.done) return;
      const a = roundAmounts(sp, i);
      const body = sp.items.filter((x) => x.kind === "ex" && a[x.id]).map((x) => (x.unit === "secs" ? `${a[x.id]} s ${x.name.toLowerCase()}` : `${a[x.id]} ${x.name.toLowerCase()}`)).join(", ");
      if (body) add({ id: `spread-r-${sp.start}-${i}`, date: new Date(r.at), title: fill(t.spread.notifyTitle, { n: i + 1 }), body, data: { kind: "quests" } });
    });
    (sp.blocks ?? []).forEach((b, i) => {
      if (b.done) return;
      const what = sp.items.find((x) => x.id === b.item)?.name ?? "";
      add({ id: `spread-b-${sp.start}-${i}`, date: new Date(b.at), title: fill(t.spread.notifyBlock, { what }), body: fill(t.spread.notifyBlockBody, { min: b.minutes }), data: { kind: "quests" } });
    });
  }

  return out.sort((a, b) => a.date - b.date).slice(0, MAX_SCHEDULED);
}
