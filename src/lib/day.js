import { playDayUp } from "../game/reveal";
import { weekLogUp } from "../game/friendWeek";
import { batteryKept, batteryOn, batterySettings, shortQuest } from "../game/battery";
import { collection, deleteDoc, deleteField, doc, runTransaction, serverTimestamp, setDoc, updateDoc } from "firebase/firestore";
import { gearQuest } from "../game/gear";
import { weekToday } from "../game/week";
import { comebackFor, comebackQuest } from "../game/comeback";
import { db } from "./firebase";
import { GOALS_MAX, cleanGoals } from "./dayGoals";
import { effortMinutes, exFromSaved, setsMinutes } from "../game/routines";
import { isReading, paceOf, readOf, slotsFor, smallRead } from "../game/pace";
import { currentBook } from "../game/reading";
import { habitState, startHour } from "../game/rhythm";
import { memberNews, progressOpts } from "../game/progress";
import { playFx } from "./fx";
import { boostNow } from "./config";
import { boosted } from "../game/config";
import { allMainsBonus, levelFromXp, questCoins, questXp } from "../game/economy";
import { QUESTS, SIDE_BONUS, pickMainQuests, pickSideQuest, questById, todayKey, widenBy } from "../game/quests";
import { PROGRAM_DONE_BONUS, dueSessions, programById, programQuest, weekKey } from "../game/programs";
import { OUTING, guildQuest, nextPhilo, outingDue, skillById, withPrefs } from "../game/guild";
import { goalSkills } from "../game/goals";
import { cleanOwn, didQuest, standInFor, standInOk, STAND_IN_MAX } from "../game/didit";
import { activityById } from "../game/activities";
import { canPlanInstead, cleanPlan, plannedQuest, withPlan } from "../game/planned";
import { prioSkills, withTopPriority } from "../game/priorities";
import { BONUS, nightKept, sleepPay } from "../game/bonusPay";
import { addToWeek, feelEntry, recordDay, withAdapt } from "../game/adapt";
import { advanceWeek, recordDay as taperRecord, rulesWithTapers } from "../game/taper";
import { dayCheck } from "../game/dayCheck";
import { cleanWake, wakeMinutes, wakeQuest } from "../game/wakeLock";

import { ladderById } from "../game/ladders";
import { dayNum, habitRank, isHabit, keptParts, maxRank, ownSession, passTrial, recordTraining, skillView, SKILL_RULES, trialAllowed, trialQuest, trialState, weekNum } from "../game/skills";
import { betterResult, meetsNeed } from "../game/trials";
import { tierForRank } from "../game/tiers";
import { dutiesDue, dutyQuest, interestOfSkill, interestSkills, mountainFactor, pickedGroups } from "../game/profile";
import { hitsTired, questLoad, tireAt, tiredSet } from "../game/muscles";
import { MAX_SHIELDS, swapPrice } from "../game/shop";
import { rollLoot } from "../game/loot";
import { gymToday, nextFilledDay, setsLoad, splitQuest } from "../game/gym";
import { mondayOf } from "../game/gymPlus";
import { EXTRA_STEP, deadlineOf, extraPrice, penaltyDue, boardKey } from "../game/penalty";
import { needsFirst } from "../game/firstQuests";
import { isHard } from "../game/hard";
import { liveStreak, nextStreak, shieldCover } from "../game/streak";
import { fitsSituation, isOutdoor } from "../game/effort";
import { WEATHER_BONUS } from "../game/weather";
import { effectFactor } from "../game/effects";
import { weatherNow } from "./weather";
import { DIFF_SETS, DIFF_TIER, difficultyOf } from "../game/difficulty";
import { setItemFor } from "../game/quick";
import { trainMuscles, untrainMuscles } from "./muscles";
import { dropSmall, landed, minutesToday, smallLine, smallRef } from "./train";
import { CHALLENGE_COINS, CHALLENGE_XP, FULL_MORNING_COINS, FULL_MORNING_XP, isFullMorning, morningById, morningPay } from "../game/morning";
import { plannedOn } from "../game/weekplan";
import { applyMoves } from "../game/moves";
import { UNDO_MIN, UNDO_SKIP, undoDay, undoSkill, undoState } from "../game/undo";
import { MAX_PASSES, passesOf } from "../game/pass";
import { behindSkills, mondayOf as mondayOfKey, recordActivity } from "../game/activity";
import { keepStreak, sickNow } from "../game/sick";
import { applyBoardRules, easyStartOn, partsOf, smallOn } from "../game/boardRules";
import { rehabQuest } from "../game/injury";
import { awayQuest, lifeDay } from "../game/away";
import { challengeQuest, markDay } from "../game/challenges";
import { COVER, apDayMinutes, apMark, apRun, autopilotQuest, isAp } from "../game/autopilot";
import { t as words } from "../i18n";
import { showSystem } from "./popup";

// Slowly stop on a new day: yesterday recorded, a new week judged; the blocking rules follow the app tapers' caps.
function taperDay(player, lastDate, today) {
  const recorded = lastDate ? taperRecord(player.tapers, player, lastDate) : player.tapers;
  const { tapers, changes } = advanceWeek(recorded, today);
  const apps = changes.some((c) => c.kind === "down" && tapers.find((tp) => tp.id === c.id)?.kind === "app");
  return { tapers, ...(changes.length ? { taperNews: { date: today, changes } } : {}), ...(apps && player.blocking?.rules ? { blocking: { ...player.blocking, rules: rulesWithTapers(player.blocking.rules, tapers) } } : {}) };
}

export const MAX_GUILD_QUESTS = 6;

// Any quest by id: the fixed catalogue, a guild quest ("g:...") or a rank-trial part ("t:...").
// Your gym split, for gym quests ("gs:<day>") looked up without the player at hand (Shell keeps it current).
// Your own programs too ("p:..."). Shell keeps this current with setQuestCache(player).
let playerCache = null;
export const setQuestCache = (player) => { playerCache = player ?? null; };
export const setGymCache = (gym) => { playerCache = { ...(playerCache ?? {}), gym }; };

// Every quest as the board shows it: "small reads" in Settings turns reading quests into 10 short minutes.
export function getQuest(id, player = null) {
  const pl = player ?? playerCache;
  let q = rawQuest(id, player);
  // Autopilot work keeps the minutes you set (its own tired-day rule shortens it, game/autopilot.js apFactor).
  if (q && !q.autopilot && readOf(pl) === "small") q = smallRead(q);
  // Low battery (game/battery.js): mind quests are short, the title says how long.
  if (q && !q.autopilot && batteryOn(pl, boardKey(pl ?? {}))) q = shortQuest(q, batterySettings(pl)?.min);
  // Reading: the book you're on now, so the board can say what to read (game/reading.js).
  if (q && isReading(q) && !q.did) q = { ...q, book: currentBook(pl)?.title ?? null };
  // Set-based quests count your difficulty's sets in the quest window (DIFF_SETS: 2 / 3 / 4 / 5), so the title says
  // the same number ("3 sets of 50% of your max" said 3 while the window asked for 5).
  if (q && typeof id === "string" && (/^g:[^:]+(:0)?$/.test(id) || questById[id]) && setItemFor(q)) {
    const n = DIFF_SETS[difficultyOf(pl)];
    if (n && /\b\d+ sets\b/.test(q.title ?? "")) q = { ...q, title: q.title.replace(/\b\d+ sets\b/, `${n} sets`) };
  }
  // "50% of your max": the number when your max is known, else what to do without one (a new player has none).
  if (q?.title?.includes(" of 50% of your max") && q.skill) {
    const max = Number(pl?.maxes?.[q.skill]) || 0;
    q = { ...q, title: q.title.replace(" of 50% of your max", max >= 2 ? ` of ${Math.max(1, Math.round(max / 2))}` : `, ${words.board.noMax}`) };
  }
  return q;
}
function rawQuest(id, player = null) {
  // The phone block when you get up, as long as you chose (game/wakeLock.js).
  if (id === "nophone") { const pl = player ?? playerCache; return wakeQuest(questById.nophone, wakeMinutes(pl, pl?.day?.date === boardKey(pl ?? {}) ? pl.day : null), words.wakeLock); }
  // What the System has learned about a skill moves its quests' length (game/adapt.js).
  if (questById[id]) return withAdapt(questById[id], (player ?? playerCache)?.adapt, (player ?? playerCache)?.profile);
  if (id.startsWith("gs:")) return splitQuest(id, (player ?? playerCache)?.gym);
  if (id.startsWith("p:")) return programQuest(id, player ?? playerCache);
  if (id.startsWith("t:")) return trialQuest(id);
  if (id.startsWith("d:")) return dutyQuest(id);
  if (id.startsWith("cb:")) return comebackQuest(id);
  if (id.startsWith("did:")) return didQuest(id);
  if (id.startsWith("rh:")) return rehabQuest(id, words.injury, player ?? playerCache, todayKey());
  if (id.startsWith("aw:")) return awayQuest(id, words.away);
  if (id.startsWith("ch:") || id.startsWith("chs:")) return challengeQuest(id, player ?? playerCache, words.challenge);
  // Autopilot work (game/autopilot.js): minutes you set, at a planned time.
  if (id.startsWith("ap:")) return autopilotQuest(id, player ?? playerCache, words.autopilot);
  // Something else you planned today, in place of a main quest (game/planned.js).
  if (id.startsWith("pl:")) return plannedQuest(id, (player ?? playerCache)?.day, skillById, words.planned.how);
  // Your own side quests: something from "This week", or a to-do.
  if (id.startsWith("wk:")) {
    const x = ((player ?? playerCache)?.week?.items ?? []).find((i) => `wk:${i.id}` === id);
    return x ? { id, title: x.text ?? x.skill, how: "Your plan for this week.", minutes: 30, difficulty: "normal", stat: "WIL", type: "week", own: true } : null;
  }
  if (id.startsWith("todo:")) {
    const x = ((player ?? playerCache)?.todos ?? []).find((i) => `todo:${i.id}` === id);
    return x ? { id, title: x.title, how: "A to-do you made today's side quest.", minutes: 15, difficulty: "easy", stat: "VIT", type: "chore", own: true } : null;
  }
  const profile = (player ?? playerCache)?.profile;
  return gearQuest(withAdapt(withPrefs(guildQuest(id), profile), (player ?? playerCache)?.adapt, profile), profile);
}

const rankXp = (from, to) => {
  let xp = 0;
  for (let r = from + 1; r <= to; r++) xp += SKILL_RULES.rankUpXp * r;
  return xp;
};

// Today's quest board lives in the player document as `day`. A new board is made the first time you open the app each day.
// Muscles that are still tired steer the picks; on a gym day the split's day takes the STR slot (or the last one).
// Program sessions due today come first; the rest comes from your focus (your interests), widening with your streak.
// What today's board was built from: when your Tune answers or difficulty change, the board offers to update.
export const boardSource = (player) => JSON.stringify([player?.profile?.picked ?? player?.profile?.interests ?? [], player?.profile?.levels ?? {}, difficultyOf(player), slotsFor(player), readOf(player)]);

// The day as a whole: a merge write keeps keys the new day doesn't have (yesterday's journal, did list,
// type counts…), so every key that was there and isn't anymore is deleted explicitly, also inside nested maps.
export function asReplace(old, next) {
  if (!old || typeof old !== "object" || Array.isArray(old) || !next || typeof next !== "object" || Array.isArray(next)) return next;
  const out = { ...next };
  for (const k of Object.keys(old)) {
    if (!(k in next) || next[k] === undefined) out[k] = deleteField();
    else if (isPlainMap(old[k]) && isPlainMap(next[k])) out[k] = asReplace(old[k], next[k]);
  }
  return out;
}
const isPlainMap = (v) => !!v && typeof v === "object" && !Array.isArray(v) && Object.getPrototypeOf(v) === Object.prototype;
// What the fields of a write looked like before it: whole values, and of a map only the keys that are written (null =
// it wasn't there). putBack() is the other way round.
export function snapshot(player, write) {
  const was = {};
  for (const k of Object.keys(write)) {
    if (UNDO_SKIP.includes(k)) continue;
    const old = player?.[k];
    was[k] = old === undefined || old === null ? null : isPlainMap(write[k]) && isPlainMap(old) ? Object.fromEntries(Object.keys(write[k]).map((j) => [j, old[j] ?? null])) : old;
  }
  return was;
}
const putBack = (now, was) => (isPlainMap(was) ? Object.fromEntries(Object.entries(was).map(([j, v]) => [j, v === null ? deleteField() : asReplace(now?.[j], v)])) : was);

export function newDay(player, uid) {
  const date = todayKey();
  // New players clear their first quests first (game/firstQuests.js): no real quests until the System knows them.
  if (needsFirst(player)) {
    return { date, start: { id: "start", done: true }, end: { id: "end", done: true }, mains: [], guild: [], programs: [], typeCounts: {}, mainCoins: 0, bonusPaid: false, first: true, source: boardSource(player) };
  }
  const tired = tiredSet(player?.fatigue);
  const slots = slotsFor(player); // how much you want (game/pace.js): chill 1, steady 3, driven 4
  // Your skills, and the skills of what matters most right now (game/priorities.js).
  const liked = new Set([...interestSkills(player?.profile), ...prioSkills(player)]);
  // Program sessions are side quests of their own (day.programs): extra, never in the way of your main quests or streak.
  const programs = dueSessions(player, date);
  const outside = Math.min(slots, widenBy(currentStreak(player)));
  // Every skill you're into has a guild quest, at the tier your rank in it unlocks.
  const programSkills = new Set(programs.map((id) => programQuest(id, player)?.skill).filter(Boolean));
  const tierQuest = (id) => {
    if (id === "philosophy") return nextPhilo(player, dayNum(date));
    // Your answer to "how good are you at it?": new keeps it at tier 0, experienced starts a tier higher.
    const level = player?.profile?.levels?.[interestOfSkill(id)];
    const byRank = tierForRank(skillView(id, player?.skills?.[id]).rank);
    // Your difficulty setting moves it once more (Easy one tier down, Hard and Extreme one up).
    const base = level === 0 ? 0 : level === 2 ? Math.min(2, byRank + 1) : byRank;
    const tier = Math.max(0, Math.min(2, base + DIFF_TIER[difficultyOf(player)]));
    return guildQuest(tier ? `g:${id}:${tier}` : `g:${id}`) ?? guildQuest(`g:${id}`);
  };
  const extra = [...liked].filter((id) => !programSkills.has(id) && !OUTING.has(id) && id !== "nophone").map(tierQuest).filter(Boolean);
  const mains = pickMainQuests({ date, uid, lastDoneByStat: player?.lastDoneByStat ?? {}, mainSlots: slots, liked, tired, outside, extra, goal: new Set([...goalSkills(player?.profile), ...(player ? behindSkills(player, date) : []), ...prioSkills(player)]) });
  // Fixed gym days: that day of the split replaces your strength quest. "Times a week" (gym.mode free): it's on the
  // board as an extra (planned) quest until you've been the number of times you chose this week.
  const gym = player?.gym?.mode === "free" ? null : gymToday(player?.gym, date, (muscles) => Object.entries(muscles).some(([m, k]) => k >= 0.7 && tired.has(m)));
  if (gym) {
    const at = mains.findIndex((id) => !id.startsWith("p:") && getQuest(id, player)?.stat === "STR");
    let free = -1;
    mains.forEach((id, k) => { if (!id.startsWith("p:")) free = k; });
    const i = at >= 0 ? at : free;
    if (i >= 0) mains[i] = `gs:${gym.index}`;
  }
  // What matters most right now: the first priority's skill gets a place every day (unless it's tired).
  withTopPriority(mains, player, (s) => (OUTING.has(s) ? null : tierQuest(s)?.id ?? null), (id) => getQuest(id, player), (q) => hitsTired(q, tired)).forEach((id, k) => { mains[k] = id; });
  // Committed last night: phone-free first hour (chosen the day before, never at random).
  if (player?.commit?.date === date && player.commit.nophone && !mains.includes("nophone")) mains.push("nophone");
  // Never miss twice: a tracked habit missed yesterday comes back today, worth more.
  const back = comebackFor(player, date);
  if (back && !mains.includes(`cb:${back}`)) mains.unshift(`cb:${back}`);
  // Weekly duties on (or past) their day become real main quests, on top of the usual ones.
  dutiesDue(player, date, weekNum(dayNum(date))).forEach((id) => mains.push(`d:${id}`));
  // The side quest: optional, outside your focus, a bonus for stepping out of your comfort zone.
  // Something you planned for today in "This week" (free text) takes its place.
  const weekNow = weekToday(player);
  const weekText = weekNow.find((x) => !x.skill);
  // Guild quests you planned for this weekday (weekly plan) or this week: on the board already.
  const plannedGuild = [...new Set([...plannedOn(player, new Date()).map((x) => x.skill), ...weekNow.filter((x) => x.skill).map((x) => x.skill)])].map((skill) => {
    const byRank = tierForRank(skillView(skill, player?.skills?.[skill]).rank);
    const tier = Math.max(0, Math.min(2, byRank));
    return tier && guildQuest(`g:${skill}:${tier}`) ? `g:${skill}:${tier}` : `g:${skill}`;
  }).filter((id) => guildQuest(id));
  const gymWeekN = player?.gymWeek?.key === mondayOf(date) ? player.gymWeek.n ?? 0 : 0;
  const freeDay = player?.gym?.mode === "free" ? nextFilledDay(player.gym) : null;
  if (freeDay != null && gymWeekN < (player.gym.perWeek ?? 3)) plannedGuild.push(`gs:${freeDay}`);
  const outing = outingDue(player, liked, dayNum(date));
  if (outing && guildQuest(outing) && !plannedGuild.includes(outing)) plannedGuild.push(outing);
  const sideRaw = sickNow(player) || paceOf(player) === "chill" ? null : weekText ? `wk:${weekText.id}` : liked.size ? pickSideQuest({ date, uid, liked, tired, avoid: mains }) : null;
  // The board's rules (game/boardRules.js): sick, injuries, a challenge, the easy start, small quests.
  const ruledRaw = applyBoardRules({ mains, side: sideRaw, guild: plannedGuild, programs }, { player, date, getQuest });
  // Reading "not for me" (game/pace.js): no reading quests on your board.
  const noRead = readOf(player) === "none" ? (id) => isAp(id) || !isReading(getQuest(id, player)) : () => true;
  const ruled = { ...ruledRaw, mains: ruledRaw.mains.filter(noRead), guild: ruledRaw.guild.filter(noRead), side: ruledRaw.side && noRead(ruledRaw.side) ? ruledRaw.side : null };
  const side = ruled.side;
  return {
    date,
    start: { id: "start", done: false },
    end: { id: "end", done: false },
    mains: ruled.mains.map((id) => ({ id, done: false })),
    ...(sickNow(player) ? { sick: true } : {}),
    ...(ruled.notes.length ? { rules: ruled.notes } : {}),
    ...(ruled.small ? { small: true } : {}),
    ...(side ? { side: { id: side, done: false } } : {}),
    ...(gym ? { gym: { planned: gym.planned, index: gym.index, swapped: gym.swapped, allTired: !!gym.allTired } } : {}),
    guild: ruled.guild.map((id) => ({ id, done: false, planned: true })),
    programs: ruled.programs.map((id) => ({ id, done: false })),
    typeCounts: {},
    mainCoins: 0,
    bonusPaid: false,
    source: boardSource(player),
  };
}

// Rebuilds today's open main quests from your current answers. Done ones, program sessions and duties stay.
export async function refreshOpenMains(uid) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : null;
    if (!day) return { changed: 0 };
    const fresh = newDay(player, uid);
    const keep = (m) => m.done || m.id.startsWith("p:") || m.id.startsWith("d:") || m.id.startsWith("gs:") || m.id.startsWith("cb:") || m.id.startsWith("pl:");
    const taken = new Set(day.mains.filter(keep).map((m) => m.id));
    const pool = fresh.mains.map((m) => m.id).filter((id) => !taken.has(id) && !id.startsWith("d:") && !id.startsWith("cb:"));
    let changed = 0;
    const mains = day.mains.map((m) => {
      if (keep(m) || !pool.length) return m;
      const id = pool.shift();
      if (id !== m.id) changed += 1;
      return { id, done: false };
    });
    const side = day.side && !day.side.done && !day.side.chosen && fresh.side ? fresh.side : day.side;
    tx.set(ref, { day: asReplace(player.day, { ...day, mains, ...(side ? { side } : {}), source: boardSource(player) }), updatedAt: serverTimestamp() }, { merge: true });
    return { changed };
  });
}

// "Not for me": stop giving quests of this skill (out of your picked skills and goal links), and put another
// quest in place of this one. Free: a quest you never asked for shouldn't cost a swap.
export async function dropSkill(uid, questId) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : null;
    const skill = getQuest(questId, player)?.skill;
    if (!skill) throw new Error("not-open");
    const prof = player.profile ?? {};
    const picked = [...interestSkills(prof)].filter((x) => x !== skill);
    const goals = (prof.goals ?? []).map((g) => ({ ...g, skills: (g.skills ?? []).filter((x) => x !== skill) }));
    const profile = { ...prof, picked, interests: pickedGroups(picked), goals };
    let mains = day?.mains ?? null;
    if (day) {
      const fresh = newDay({ ...player, profile }, uid);
      const onBoard = new Set(day.mains.map((m) => m.id));
      const pool = fresh.mains.map((m) => m.id).filter((id) => !onBoard.has(id) && getQuest(id, player)?.skill !== skill);
      mains = day.mains.flatMap((m) => (m.id !== questId || m.done ? [m] : pool.length ? [{ id: pool.shift(), done: false }] : []));
    }
    tx.set(ref, { profile: asReplace(prof, profile), ...(day ? { day: asReplace(player.day, { ...day, mains }) } : {}), updatedAt: serverTimestamp() }, { merge: true });
    return { skill };
  });
}

// The streak as it stands today (rules in game/streak.js: never miss twice, strict in Hard mode).
export function currentStreak(player) {
  return liveStreak(player);
}

export function currentDay(player, uid) {
  const day = player?.day?.date === boardKey(player) ? player.day : newDay(player, uid);
  return day.guild ? day : { ...day, guild: [] };
}

// Saves today's board the first time it's needed, so it stays the same all day
// (it's picked from how tired your muscles are, which changes as you train).
export async function ensureDay(uid) {
  const ref = doc(db, "players", uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return;
    const player = snap.data();
    if (player.day?.date === boardKey(player)) return;
    // Yesterday's board still waiting for the penalty check: leave it, the check runs first.
    if (player.day && penaltyDue(player.day, player)) return;
    // Streak shield: covers one missed day more than the rules allow (game/streak.js).
    const covered = shieldCover(player);
    const shield = covered ? { streakShields: player.streakShields - 1, lastAllMainsDate: covered, shieldUsed: covered } : {};
    // Sick: today is a sick day, and the streak stays where it was.
    const today = todayKey();
    const sickKeep = sickNow(player) ? { sickLog: [...new Set([...(player.sickLog ?? []), today])].slice(-60), ...(keepStreak(player, today) ?? {}) }
      // Away or the morning after a night out (game/away.js): the streak holds too.
      : lifeDay(player, today) ? (keepStreak(player, today) ?? {})
      // Low battery (game/battery.js): one thing done yesterday keeps it.
      : batteryKept(player.day) ? (keepStreak(player, today) ?? {}) : {};
    // The System learns from the last board: which quests got done, per skill (game/adapt.js). Not sick days.
    const last = player.day && player.day.date < today ? player.day : null;
    const adapt = last ? recordDay(player.adapt, last, (id) => getQuest(id, player), { sick: (player.sickLog ?? []).includes(last.date) || !!last.rules?.some((n) => n.id === "sick"), week: mondayOf(today) }) : null;
    const learned = adapt ? { ...player, adapt } : player;
    // Shared anonymously (only when you turned it on): the same counts, added up per week (lib/stats.js sends them).
    const statsWeek = adapt && player.shareStats ? addToWeek(player.statsWeek, last, (id) => getQuest(id, player), mondayOf(last.date)) : null;
    // Slowly stop (game/taper.js): the day that ended is written down; a new week moves the steps (and an app
    // taper's cap on its blocking rule, only ever tighter).
    const taperUp = player.tapers?.length ? taperDay(player, last?.date ?? null, today) : null;
    // Autopilot (game/autopilot.js): the day that ended goes on the run's record (kept, missed, sick or away).
    const run = apRun(player);
    const apMarkNow = run && last ? apMark(run, last) : null;
    // …and the minutes you focused that day (round 3: the run's page adds them up).
    const apMins = apMarkNow ? apDayMinutes(run, last, player, words.autopilot) : 0;
    const apUp = apMarkNow ? { autopilot: { marks: { [last.date]: apMarkNow }, ...(apMins ? { mins: { [last.date]: apMins } } : {}) } } : {};
    // Today's board sees the mark (a comeback day after a missed one, game/autopilot.js apComeback).
    const forBoard = apMarkNow ? { ...learned, autopilot: { ...run, marks: { ...(run.marks ?? {}), [last.date]: apMarkNow } } } : learned;
    // What you drank goes with the day that ended (the counts start again today).
    const drank = last && player.quick?.date === last.date ? player.quick.counts?.water ?? 0 : 0;
    if (drank) tx.set(doc(db, "players", uid, "journal", last.date), { date: last.date, glasses: drank, drinks: player.quick.drinks ?? {} }, { merge: true });
    tx.set(ref, { ...apUp, day: asReplace(player.day, newDay(forBoard, uid)), ...shield, ...sickKeep, ...(adapt ? { adapt } : {}), ...(statsWeek ? { statsWeek } : {}), ...(taperUp ?? {}), updatedAt: serverTimestamp() }, { merge: true });
  });
}

// Swaps an open main quest for another of the same stat. The first swap of the day is free, then 10, 20, 40...
export async function swapMain(uid, questId) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : newDay(player, uid);
    if (isHard(player)) throw new Error("hard");
    if (isAp(questId)) throw new Error("autopilot");
    const i = day.mains.findIndex((m) => m.id === questId);
    if (i < 0 || day.mains[i].done) throw new Error("not-open");
    const q = getQuest(questId, player);
    const swaps = day.swaps ?? 0;
    const cost = swapPrice(swaps);
    if ((player.coins ?? 0) < cost) throw new Error("no-coins");
    const onBoard = new Set(day.mains.map((m) => m.id));
    const tired = tiredSet(player.fatigue);
    const pool = QUESTS.filter((x) => x.stat === (q?.stat ?? "STR") && !x.side && !x.kind && !onBoard.has(x.id));
    const rested = pool.filter((x) => !hitsTired(x, tired));
    const from = rested.length ? rested : pool;
    if (!from.length) throw new Error("no-other");
    const next = from[Math.floor(Math.random() * from.length)];
    const mains = day.mains.map((m, k) => (k === i ? { id: next.id, done: false } : m));
    tx.set(ref, { day: asReplace(player.day, { ...day, mains, swaps: swaps + 1 }), coins: (player.coins ?? 0) - cost, updatedAt: serverTimestamp() }, { merge: true });
    return { id: next.id, cost };
  });
}

// A main quest that doesn't fit where you are (travelling, at school...) or the weather: swap it for one that does,
// free, up to 3 times a day. Same stat when possible.
export const FREE_FIT_SWAPS = 3;
export async function swapToFit(uid, questId, situation, outdoorOk = true) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : newDay(player, uid);
    const used = day.fitSwaps ?? 0;
    if (isAp(questId)) throw new Error("autopilot");
    if (used >= FREE_FIT_SWAPS) throw new Error("no-free");
    const i = day.mains.findIndex((m) => m.id === questId && !m.done);
    if (i < 0) throw new Error("not-open");
    const q = getQuest(questId, player);
    const onBoard = new Set(day.mains.map((m) => m.id));
    const ok = (x) => !x.side && !x.kind && !onBoard.has(x.id) && fitsSituation(x, situation) && (outdoorOk || !isOutdoor(x));
    const same = QUESTS.filter((x) => ok(x) && x.stat === q?.stat);
    const pool = same.length ? same : QUESTS.filter(ok);
    if (!pool.length) throw new Error("no-other");
    const next = pool[Math.floor(Math.random() * pool.length)];
    const mains = day.mains.map((m, k) => (k === i ? { id: next.id, done: false } : m));
    tx.set(ref, { day: asReplace(player.day, { ...day, mains, fitSwaps: used + 1 }), updatedAt: serverTimestamp() }, { merge: true });
    return { id: next.id };
  });
}

// Open main quests whose skill you trained enough today some other way (a course, "I did something", a penalty
// task…) are done (game/dayCheck.js check 1): the normal reward, minutes not counted twice. Returns the results.
export async function coverMains(uid, player) {
  const day = player?.day?.date === boardKey(player) ? player.day : null;
  if (!day) return [];
  const check = dayCheck(day, player, (id) => getQuest(id, player));
  const out = [];
  for (const c of check.covered) {
    try { out.push({ id: c.id, r: await completeQuest(uid, c.id, "main", null, { quick: true, covered: true, via: c.via }) }); } catch { /* done meanwhile */ }
  }
  return out;
}

// "Too easy / Just right / Too hard" on a done quest: the System adjusts that skill's quests (game/adapt.js).
export async function feelQuest(uid, skill, feel) {
  if (!skillById[skill]) return null;
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const today = todayKey();
    const entry = feelEntry(player.adapt?.[skill], feel, mondayOf(today), today);
    tx.set(ref, { adapt: { ...(player.adapt ?? {}), [skill]: entry }, updatedAt: serverTimestamp() }, { merge: true });
    return entry;
  });
}

// "I have something else planned today" (game/planned.js): the open main quest makes way for your plan.
// plan = { text, minutes, skill?, act? }. Free, PLAN_MAX a day, not in Hard mode. Returns the plan's quest id.
export async function planInstead(uid, questId, plan) {
  const ref = doc(db, "players", uid);
  const clean = cleanPlan(plan);
  if (!clean) throw new Error("text");
  if (clean.skill && !skillById[clean.skill]) delete clean.skill;
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : null;
    if (!day) throw new Error("not-open");
    const can = canPlanInstead(day, questId, { hard: isHard(player) });
    if (!can.ok) throw new Error(can.why);
    const id = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const stat = getQuest(questId, player)?.stat ?? "WIL";
    tx.set(ref, { day: asReplace(player.day, withPlan(day, questId, clean, stat, id)), updatedAt: serverTimestamp() }, { merge: true });
    return { id: `pl:${id}` };
  });
}

// Pay coins for more time today: pushes the deadline back 30 minutes (twice at most). Only before the deadline.
export async function buyExtraTime(uid, title) {
  const ref = doc(db, "players", uid);
  const logRef = doc(collection(db, "players", uid, "log"));
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : newDay(player, uid);
    if (Date.now() >= deadlineOf(day.date, player.profile, day.extraMin ?? 0)) throw new Error("too-late");
    const cost = extraPrice(day, isHard(player));
    if (cost == null) throw new Error("max");
    if ((player.coins ?? 0) < cost) throw new Error("no-coins");
    tx.set(ref, { day: asReplace(player.day, { ...day, extraMin: (day.extraMin ?? 0) + EXTRA_STEP }), coins: player.coins - cost, coinsSpent: (player.coinsSpent ?? 0) + cost, updatedAt: serverTimestamp() }, { merge: true });
    tx.set(logRef, { questId: "shop:extra-time", title, coins: -cost, slot: "shop", date: day.date, at: serverTimestamp() });
    return { cost };
  });
}

// The start-the-day and get-ready-for-bed quests are short checklists: tick each part; returns the ticks so far.
export const START_PARTS = ["bed", "water"];
export const END_PARTS = ["teeth", "phone", "tomorrow"];
export async function tickStart(uid, part, which = "start") {
  const ref = doc(db, "players", uid);
  const key = which === "end" ? "endTicks" : "startTicks";
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : newDay(player, uid);
    const ticks = { ...(day[key] ?? {}), [part]: true };
    // Five minutes of stretching in your morning is stretching: it counts for the skill, your muscles and the day.
    const it = which === "end" || day[key]?.[part] ? null : morningById[part];
    const minutes = it?.train ?? it?.minutes;
    const line = it?.skill ? smallRef(uid, "m", it.skill, day.date) : null;
    const was = line ? (await tx.get(line)).data() ?? null : null;
    tx.set(ref, {
      ...(line ? landed(player, { skill: it.skill, minutes, load: it.ex ? setsLoad([{ id: it.ex, sets: 1 }]) : null }).fields : {}),
      day: asReplace(player.day, { ...day, [key]: ticks }), updatedAt: serverTimestamp(),
    }, { merge: true });
    if (line) tx.set(line, smallLine(was, { skill: it.skill, minutes, date: day.date, titleOf: () => words.diaryLine.morning.split("{name}").join(String(words.morning.items[part] ?? part).replace(/^[A-Z]/, (c) => c.toLowerCase())) }));
    return ticks;
  });
}

// Long quests in parts (game/boardRules.js partsOf): one more part done. Returns { k, n } (k = parts done now).
export async function markPart(uid, questId) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : null;
    if (!day) throw new Error("no-day");
    const n = partsOf(getQuest(questId, player));
    const k = Math.min(n, (day.parts?.[questId] ?? 0) + 1);
    tx.set(ref, { day: asReplace(player.day, { ...day, parts: { ...(day.parts ?? {}), [questId]: k } }), updatedAt: serverTimestamp() }, { merge: true });
    return { k, n };
  });
}

// The morning check-in: how you slept, what today is, whether there's time for the morning quests, your plan.
// Opened the app in the night and it's not morning yet: the check-in waits (players.morning.notYet) instead of
// being skipped, and comes back at `until` (ms).
export function notYetMorning(uid, until) {
  return setDoc(doc(db, "players", uid), { morning: { notYet: { date: todayKey(), until } }, updatedAt: serverTimestamp() }, { merge: true });
}

export async function saveCheckin(uid, checkin) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : newDay(player, uid);
    // Goals typed in the morning go to today's goals (day.goals), next to any added earlier.
    const { goals: goalTexts, ...rest } = checkin;
    const goals = [...(day.goals ?? []), ...cleanGoals(goalTexts)].slice(0, GOALS_MAX);
    // Phone-free first hour chosen now: it becomes a main quest (if last night's commitment didn't put it there).
    const { nophone, nophoneMin, ...kept } = rest;
    const mains = nophone && !day.mains.some((m) => m.id === "nophone") ? [...day.mains, { id: "nophone", done: false }] : day.mains;
    // A rough morning (feeling 1 or 2 out of 5): today the quests start small (game/boardRules.js smallOn).
    const rough = kept.feel != null && kept.feel <= 2;
    // Last night, paid once (game/bonusPay.js): in bed and up on time, and the night block kept.
    const now = Date.now();
    const sleep = day.sleepPaid ? null : sleepPay(player, day.date, now);
    const night = day.sleepPaid ? null : nightKept(player, day.date, now);
    const paid = sleep && (sleep.bed != null || sleep.up != null || night != null) ? { bed: !!sleep.bed, up: !!sleep.up, night: !!night } : null;
    const coins = paid ? sleep.coins + (night ? BONUS.night : 0) : 0;
    tx.set(ref, {
      day: asReplace(player.day, { ...day, mains, goals, ...(rough ? { small: true, rough: true } : {}), ...(paid ? { sleepPaid: paid } : {}), checkin: { ...kept, ...(nophone ? { nophone: true, nophoneMin: cleanWake(nophoneMin) } : {}), at: now } }),
      ...(coins ? { coins: (player.coins ?? 0) + coins } : {}),
      // In bed on time: a day for the Sleep skill (its ladder is made of exactly that).
      ...(paid?.bed && !minutesToday(player, "sleep") ? landed(player, { skill: "sleep", minutes: 10 }).fields : {}),
      updatedAt: serverTimestamp(),
    }, { merge: true });
    // The board is replaced tomorrow; what you said this morning stays with the day (game/journal.js, your year).
    if (!kept.skipped) {
      tx.set(doc(db, "players", uid, "journal", day.date), { date: day.date, morning: { quality: kept.quality ?? null, hours: kept.hours ?? null, feel: kept.feel ?? null, note: String(kept.note ?? "").slice(0, 200) } }, { merge: true });
    }
    return paid ? { ...paid, coins } : null;
  });
}

// Today's morning challenge done: a few coins and EXP on top of the morning.
export async function doChallenge(uid) {
  const ref = doc(db, "players", uid);
  return runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const day = player.day?.date === boardKey(player) ? player.day : newDay(player, uid);
    if (day.challengeDone) throw new Error("already-done");
    tx.set(ref, { day: asReplace(player.day, { ...day, challengeDone: true }), coins: (player.coins ?? 0) + CHALLENGE_COINS, xp: (player.xp ?? 0) + CHALLENGE_XP, updatedAt: serverTimestamp() }, { merge: true });
    return { coins: CHALLENGE_COINS, xp: CHALLENGE_XP };
  });
}

// Commit tonight to a phone-free first hour tomorrow (or take it back). It becomes one of tomorrow's main quests.
export async function commitTomorrow(uid, on, min = 60) {
  const tomorrow = todayKey(new Date(Date.now() + 86400000));
  return updateDoc(doc(db, "players", uid), { commit: on ? { date: tomorrow, nophone: true, min: cleanWake(min) } : deleteField(), updatedAt: serverTimestamp() });
}

// The tiny version of a quest pays this share of the full reward.
export const TINY_FACTOR = 0.3;
// On a small day (easy start, "small quests", a rough morning) the small version IS the quest: it pays more.
export const SMALL_FACTOR = 0.6;

// Puts a guild quest on today's board.
export async function acceptQuest(uid, questId) {
  const q = getQuest(questId);
  if (!q) throw new Error("unknown-quest");
  const ref = doc(db, "players", uid);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const player = snap.data() ?? {};
    if (q.tier && q.tier > tierForRank(skillView(q.skill, player.skills?.[q.skill]).rank)) throw new Error("tier-locked");
    const day = JSON.parse(JSON.stringify(currentDay(player, uid)));
    if (day.guild.some((g) => g.id === questId && !g.done)) throw new Error("already-on-board");
    if (day.guild.filter((g) => !g.done).length >= MAX_GUILD_QUESTS) throw new Error("board-full");
    day.guild.push({ id: questId, done: false });
    tx.set(ref, { day: asReplace(player.day, day), updatedAt: serverTimestamp() }, { merge: true });
  });
}

// Preview of what a quest pays right now (diminishing returns included).
// profile: the player's questionnaire answers (for the personal mountain factor).
export function rewardPreview(day, questId, profile = null) {
  const q = getQuest(questId);
  const times = day?.typeCounts?.[q.type] ?? 0;
  const mountain = mountainFactor(profile, q.type);
  return boosted(boostNow(day?.date), { coins: q.trial ? 0 : questCoins({ ...q, timesAlreadyToday: times, mountain }), xp: questXp({ ...q, timesAlreadyToday: times }) });
}

// Completes a quest: coins, XP, stat XP and the all-mains bonus in one transaction.
// slot: "start" | "main" | "guild" | "trial". log: optional { value, unit } ("reps" or "seconds").
// opts.quick: finished by quick logs, which already counted the minutes toward the skill and muscles.
// Which lessons of a school you've read: the set in philoRead, and the count of the unbroken run from the
// start in philosophy (the next reading the guild quest offers).
function philoProgress(player, school, n) {
  const legacy = player.philosophy?.[school] ?? 0;
  const read = [...new Set([...(player.philoRead?.[school] ?? []), ...Array.from({ length: legacy }, (_, i) => i), n])].sort((a, b) => a - b);
  let next = 0;
  while (read.includes(next)) next += 1;
  return { philosophy: { ...(player.philosophy ?? {}), [school]: next }, philoRead: { ...(player.philoRead ?? {}), [school]: read } };
}

// The minutes of work in logged sets ({ id: { s, r, rs } }), with silly numbers capped.
function workMinutes(ex, player) {
  const clean = Object.fromEntries(Object.entries(ex ?? {}).slice(0, 20).map(([id, x]) => {
    const v = exFromSaved(x);
    const cap = (n) => Math.max(0, Math.min(500, Number(n) || 0));
    return [id, { sets: Math.min(20, cap(v.sets)), reps: cap(v.reps), ...(v.each ? { each: v.each.slice(0, 20).map(cap) } : {}) }];
  }));
  // Time of the sets or the effort of the reps (game/routines.js effortMinutes), whichever is more.
  return Object.keys(clean).length ? Math.min(240, Math.max(setsMinutes(clean), effortMinutes(clean, player))) : 0;
}

export async function completeQuest(uid, questId, slot, log = null, opts = {}) {
  const ref = doc(db, "players", uid);
  const logRef = doc(collection(db, "players", uid, "log"));
  let q = getQuest(questId);
  const standIn = slot === "main" && Number.isInteger(opts.standIn);
  const result = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const player = snap.data() ?? {};
    if (questId.startsWith("gs:") || questId.startsWith("p:") || questId.startsWith("pl:") || isAp(questId)) q = getQuest(questId, player);
    if (!q) throw new Error("unknown-quest");
    // A logged gym session counts what you actually did: its muscles and (at most the planned) minutes.
    if (opts.gym) q = { ...q, muscles: opts.gym.muscles, load: opts.gym.load ?? null, minutes: Math.min(q.minutes, opts.gym.minutes ?? q.minutes) };
    const day = JSON.parse(JSON.stringify(currentDay(player, uid)));
    const dayBefore = JSON.parse(JSON.stringify(day)); // for undo (a misclick)
    const today = dayNum(day.date);
    let trial = null; // the updated trial when this is a trial part
    let maxes = null; // your bests, when a trial's result says more
    let duties = null; // the updated duties list when this is a duty

    const ownSide = {};
    if (slot === "start") {
      if (day.start.done) throw new Error("already-done");
      day.start.done = true;
    } else if (slot === "end") {
      if (day.end?.done) throw new Error("already-done");
      day.end = { id: "end", done: true };
    } else if (slot === "main") {
      const m = day.mains.find((x) => x.id === questId && !x.done);
      if (!m) throw new Error("already-done");
      // Autopilot work counts its minutes: the timer (or the time you type) for at least COVER of them; training it
      // anywhere else today finishes it through the day check (opts.covered). No tiny versions, no stand-ins.
      if (q.autopilot && !opts.covered && ((log?.seconds ?? 0) < q.minutes * 60 * COVER || standIn || opts.tiny)) {
        const e = new Error("ap-time");
        e.need = Math.ceil(q.minutes * COVER);
        throw e;
      }
      m.done = true;
      // Covered by training of its skill today (game/dayCheck.js): its minutes are counted already (opts.quick).
      if (opts.covered) m.by = "check";
      // Covered by exercises you logged: which sets it used, and the session they came from (game/dayCheck.js).
      if (opts.covered && opts.via?.ex) {
        const ex = Object.fromEntries(Object.entries(opts.via.ex).slice(0, 12).map(([id, n]) => [String(id).slice(0, 40), Math.max(0, Math.min(20, Number(n) || 0))]));
        m.via = { ex, ...(opts.via.from ? { from: String(opts.via.from).slice(0, 40) } : {}) };
      }
      // A hard session you logged stands in for this main (game/didit.js): it paid already, the main just counts.
      if (standIn) {
        const d = day.did?.[opts.standIn];
        if (!standInOk(d) || (day.standIns ?? 0) >= STAND_IN_MAX || !standInFor(m.id)) throw new Error("no-stand-in");
        d.stood = questId;
        m.by = "did";
        day.standIns = (day.standIns ?? 0) + 1;
      }
    } else if (slot === "guild") {
      const g = day.guild.find((x) => x.id === questId && !x.done);
      if (!g) throw new Error("already-done");
      g.done = true;
    } else if (slot === "side") {
      if (!day.side || day.side.id !== questId || day.side.done) throw new Error("already-done");
      day.side.done = true;
      // Your own side quest: count it in "This week", or tick the to-do.
      if (questId.startsWith("wk:") && player.week?.items) ownSide.week = { ...player.week, items: player.week.items.map((x) => (`wk:${x.id}` === questId ? { ...x, done: (x.done ?? 0) + 1 } : x)) };
      if (questId.startsWith("todo:") && player.todos) ownSide.todos = player.todos.map((x) => (`todo:${x.id}` === questId ? { ...x, done: true, doneOn: day.date, paid: true } : x));
    } else if (slot === "lesson") {
      // A philosophy lesson read and checked in the Learn tab (no quest on the board needed). Pays once.
      if (!q.school) throw new Error("unknown-quest");
      if ((player.philoRead?.[q.school] ?? []).includes(q.reading) || q.reading < (player.philosophy?.[q.school] ?? 0)) throw new Error("already-done");
      day.lessons = [...(day.lessons ?? []), q.id];
    } else if (slot === "did") {
      // Something you did on your own (game/didit.js): kept for today's log and the evening journal.
      if (!q.did) throw new Error("unknown-quest");
      const note = String(opts.note ?? "").trim().slice(0, 80);
      const ex = opts.ex && Object.keys(opts.ex).length ? opts.ex : null;
      const mv = opts.moves && Object.keys(opts.moves).length ? Object.fromEntries(Object.entries(opts.moves).map(([id, v]) => [id, Math.max(0, Number(v.min) || 0)])) : null;
      const own = cleanOwn(opts.own);
      day.did = [...(day.did ?? []), { skill: q.skill, level: q.did, minutes: q.minutes, at: Date.now(), ...(note ? { note } : {}), ...(ex ? { ex } : {}), ...(opts.routine ? { routine: opts.routine } : {}), ...(q.act ? { act: q.act } : {}), ...(mv ? { moves: mv } : {}), ...(own ? { own } : {}), ...(opts.penalty ? { penalty: true } : {}) }];
    } else if (slot === "program") {
      // Boards from before programs had their own list keep the session among the mains.
      const p = (day.programs ?? []).find((x) => x.id === questId && !x.done) ?? day.mains.find((x) => x.id === questId && !x.done);
      if (!p) throw new Error("already-done");
      p.done = true;
    }
    if (slot === "duty" || (slot === "main" && questId.startsWith("d:"))) {
      const week = weekNum(today);
      const d = player.duties ?? {};
      const todayList = d.date === day.date ? [...(d.today ?? [])] : [];
      const weekList = d.week === week ? [...(d.thisWeek ?? [])] : [];
      const list = q.freq === "daily" ? todayList : weekList;
      if (list.includes(q.duty)) throw new Error("already-done");
      list.push(q.duty);
      duties = { date: day.date, today: todayList, week, thisWeek: weekList };
      // Ticked from the duties list while it's also a main quest today: the main counts as done too.
      const m = day.mains.find((x) => x.id === questId && !x.done);
      if (slot === "duty" && m) m.done = true;
    }
    if (slot === "trial") {
      // The trial starts by itself with its first part, and what was done before stays done (game/skills.js).
      const ladder = ladderById[q.skill];
      const was = player.skills?.[q.skill];
      const run = player.trials?.[q.skill];
      if (!ladder || !trialAllowed(skillView(q.skill, was), q.trial.rank)) throw new Error("no-trial");
      const kept = keptParts(run, q.trial.rank);
      const st = trialState({ rank: q.trial.rank, done: kept }, ladder, was);
      const part = st.parts.find((p) => p.key === q.trial.key);
      if (!part || part.done) throw new Error("already-done");
      const need = q.trial.need;
      if (need && !need.alt && log?.value != null && !meetsNeed(need, log.value)) throw new Error("below-test");
      const done = { ...kept, [part.key]: { day: today, value: log?.value ?? null } };
      const all = trialState({ rank: q.trial.rank, done }, ladder, { ...was, sessions: (was?.sessions ?? 0) + 1, minutes: (was?.minutes ?? 0) + q.minutes }).complete;
      trial = { rank: q.trial.rank, started: run?.rank === q.trial.rank ? run.started ?? today : today, done, board: run ? run.board !== false : false, complete: all };
      if (need && log?.value > 0) maxes = { ...(player.maxes ?? {}), [q.skill]: betterResult(need, Number(player.maxes?.[q.skill]), log.value) };
    }

    const times = day.typeCounts[q.type] ?? 0;
    // Sets and reps you logged pay for the work they are, even when the time you picked was shorter (more sets or reps
    // = more coins and EXP; game/routines.js setsMinutes).
    const work = slot === "did" && opts.ex && !opts.penalty ? workMinutes(opts.ex, player) : 0;
    const pay = work > q.minutes ? { ...q, minutes: work } : q;
    // Trial parts pay EXP but no coins: the rank is the reward, and a high placement shouldn't flood you with coins.
    // The tiny version (2-minute rule) counts as done, so the habit and streak live, but pays less.
    const tinyF = opts.tiny ? (smallOn(player, day) ? SMALL_FACTOR : TINY_FACTOR) : 1;
    // A stand-in pays nothing itself: the session it stands for was paid when you logged it.
    // A boost Edward set for everyone (config/app, game/config.js) multiplies both.
    const boost = boostNow(day.date);
    const coins = slot === "trial" || standIn || opts.penalty ? 0 : Math.round(questCoins({ ...pay, timesAlreadyToday: times, mountain: mountainFactor(player.profile, q.type) }) * tinyF * (boost?.coins ?? 1));
    // Status effects (hydrated, well-rested, bad sleep…) move EXP by up to 15%.
    const xp = standIn ? 0 : Math.round(questXp({ ...pay, timesAlreadyToday: times }) * effectFactor(player) * tinyF * (boost?.xp ?? 1));
    if (!standIn) day.typeCounts[q.type] = times + 1;
    if (slot === "main") day.mainCoins += coins;

    let bonus = slot === "side" ? Math.round(coins * SIDE_BONUS) : 0;
    // The phone-free first hour you promised last night, kept (game/bonusPay.js).
    if (questId === "nophone" && player.commit?.date === day.date && player.commit.nophone) bonus += BONUS.commit;
    // The full morning routine (all nine items, every one ticked) pays extra coins and EXP.
    const morningFull = slot === "start" && isFullMorning(player, day);
    if (morningFull) bonus += FULL_MORNING_COINS;
    if (slot === "start") bonus += morningPay(player, day);
    // Out in bad weather anyway (an outdoor quest while the weather is bad): 25% more.
    const rough = isOutdoor(q) && slot !== "trial" ? weatherNow()?.bad : null;
    if (rough) bonus += Math.round(coins * WEATHER_BONUS);
    // Program session: the program moves on (missed ones wait, so it's always the next session).
    let programs = null;
    let programDone = null;
    if (q.program) {
      const st = player.programs?.[q.program] ?? { started: day.date, done: 0 };
      const wk = weekKey(day.date);
      const total = programById(q.program, player)?.sessions.length ?? 0;
      const done = Math.max(st.done ?? 0, q.session + 1);
      programs = { ...(player.programs ?? {}), [q.program]: { ...st, done, lastDone: day.date, week: { key: wk, count: (st.week?.key === wk ? st.week.count : 0) + 1 } } };
      if (done >= total && (st.done ?? 0) < total) { programDone = q.program; bonus += PROGRAM_DONE_BONUS; }
    }
    let streak = player.streak ?? 0;
    let lastAllMainsDate = player.lastAllMainsDate ?? null;
    if (slot === "main" && !day.bonusPaid && day.mains.every((x) => x.done)) {
      bonus += allMainsBonus(day.mainCoins);
      day.bonusPaid = true;
      // Streak = days in a row with every main quest done.
      streak = nextStreak(player, day.date);
      lastAllMainsDate = day.date;
    }
    // Easy start (game/boardRules.js): every full day brings the real quests closer.
    const easyUp = lastAllMainsDate === day.date && (player.lastAllMainsDate ?? null) !== day.date && easyStartOn(player) ? { easyDays: (player.easyDays ?? 0) + 1 } : null;
    // A challenge day counts when every challenge item on the board is done (game/challenges.js).
    let challengeUp = null;
    if (q.challenge && !q.support && player.challenge && !player.challenge.done?.[day.date]) {
      const doneIds = new Set([...day.mains, ...(day.guild ?? [])].filter((x) => x.done).map((x) => x.id));
      if (player.challenge.items.every((it) => doneIds.has(`ch:${it.id}`) || !day.mains.some((m) => m.id === `ch:${it.id}`))) challengeUp = { challenge: markDay(player.challenge, day.date) };
    }

    // Now and then a clear drops loot on top (game/loot.js); at most a few a day.
    const loot = standIn || opts.penalty ? null : rollLoot({ seed: `${uid}:${day.date}:${slot}:${questId}`, q, coins, xp, dropsToday: day.loot ?? 0, shields: player.streakShields ?? 0, slot });
    if (loot) day.loot = (day.loot ?? 0) + 1;

    // Skill progress: the quest's minutes count toward its skill. Something short you log yourself on a day you already
    // trained it is part of that session (sets through the day: three rounds aren't three workouts).
    const session = slot !== "did" || ownSession(player.skills?.[q.skill], q.minutes, today);
    let skills = null;
    let skillUp = null;
    let habitNew = null;
    let collNews = null;
    // Hardest ever: into the record book (players.limitLog, last 50).
    const limitNew = slot === "did" && q.did === "max" ? { date: day.date, skill: q.skill, min: q.minutes, ...(q.act ? { act: q.act } : {}), ...(cleanOwn(opts.own) ? { own: cleanOwn(opts.own) } : {}), ...(typeof opts.note === "string" && opts.note.trim() ? { note: opts.note.trim().slice(0, 80) } : {}) } : null;
    if (q.skill && ladderById[q.skill] && !opts.quick && !standIn) {
      const ladder = ladderById[q.skill];
      const skillBefore = player.skills?.[q.skill]?.rank ?? 0;
      // The start hour teaches the System when you usually do this (game/rhythm.js); quick taps and logs for later don't.
      let entry = recordTraining(player.skills?.[q.skill], q.minutes, today, opts.quick ? null : startHour(new Date(), q.minutes), session);
      // A new habit (14 of the last 21 days): said once.
      if (habitState(entry, today).state === "habit" && habitState(player.skills?.[q.skill], today).state !== "habit" && !(player.habitsSeen ?? []).includes(q.skill)) habitNew = q.skill;
      // Your collection (game/progress.js): a skill that became a habit joins it; more training days rank it up.
      const news = memberNews(player.skills?.[q.skill]?.days, entry.days);
      if (news && progressOpts(player).collection !== "off") collNews = { skill: q.skill, ...news };
      // Playing around keeps the skill fresh but isn't a rank session.
      if (q.did === "play") entry = { ...entry, sessions: player.skills?.[q.skill]?.sessions ?? 0 };
      // The last thing missing was counted by the app itself (the 24th session): the trial is done with this session.
      if (!trial && !isHabit(ladder) && q.did !== "play") {
        const run = player.trials?.[q.skill];
        const v = skillView(q.skill, player.skills?.[q.skill], today);
        const next = run && trialAllowed(v, run.rank) ? run.rank : v.rank + 1;
        const st = v.rusty || next > maxRank(ladder) ? null : trialState({ rank: next, done: run?.rank === next ? run.done : keptParts(run, next) }, ladder, entry);
        if (st?.complete && st.parts.some((p) => p.auto)) trial = { rank: next, complete: true, counted: true };
      }
      if (trial?.complete) entry = passTrial(entry, ladder, trial.rank).entry;
      if (isHabit(ladder)) entry = { ...entry, rank: habitRank({ ...entry, rank: skillBefore }, ladder, today) };
      const best = player.skillBest?.[q.skill] ?? 0;
      if (entry.rank > skillBefore) skillUp = { id: q.skill, rank: entry.rank, xp: rankXp(Math.max(best, skillBefore), entry.rank) };
      // Merge writes keep old map keys: what isn't in the entry anymore is deleted (the days that dropped out of the last
      // two weeks, and "rusty" after you passed its trial again: it used to stay rusty forever).
      skills = { [q.skill]: asReplace(player.skills?.[q.skill], entry) };
    }

    // Muscles: the quest's load goes into this week's body map and each muscle's fatigue.
    const trained = opts.quick || standIn ? null : trainMuscles(player, questLoad(q), today, { full: tireAt(q) });

    const totalXp = (player.xp ?? 0) + xp + (skillUp?.xp ?? 0) + (loot?.xp ?? 0) + (morningFull ? FULL_MORNING_XP : 0);
    const before = levelFromXp(player.xp ?? 0).level;
    const after = levelFromXp(totalXp).level;

    // Feats: counters for titles (game/titles.js).
    const f = player.feats ?? {};
    const feats = {
      quests: (f.quests ?? 0) + 1,
      bestStreak: Math.max(f.bestStreak ?? 0, streak),
      ...(morningFull ? { mornings: (f.mornings ?? 0) + 1 } : {}),
      ...(q.difficulty === "hard" ? { hard: (f.hard ?? 0) + 1 } : {}),
      ...(slot === "side" ? { sides: (f.sides ?? 0) + 1 } : {}),
      ...(rough ? { rough: (f.rough ?? 0) + 1 } : {}),
      ...(loot ? { loot: (f.loot ?? 0) + 1 } : {}),
      ...(programDone ? { programs: (f.programs ?? 0) + 1 } : {}),
    };

    // Moves and tricks trained (breakdance flares, snowboard 180s…): minutes, sessions and how far you are with each.
    // Your activity plan: this day counts for the quest's area (sport, reading, mind).
    const actUp = q.skill && !standIn ? recordActivity(player, q.skill, day.date) : null;
    const movesUp = q.skill && opts.moves && Object.keys(opts.moves).length ? applyMoves(player.moves?.[q.skill], opts.moves, day.date) : null;

    // A "get the gear" quest done: from now on that skill's real quests come.
    const gearDone = q.gearFor ? { profile: { gear: { [q.gearFor]: true } } } : {};
    const write = {
      day: asReplace(player.day, day),
      feats,
      ...ownSide,
      ...gearDone,
      coins: (player.coins ?? 0) + coins + bonus + (loot?.coins ?? 0),
      ...(loot?.shield ? { streakShields: Math.min(MAX_SHIELDS, (player.streakShields ?? 0) + loot.shield) } : {}),
      // A level up brings an emergency pass (you hold at most 2).
      ...(levelFromXp(totalXp).level > levelFromXp(player.xp ?? 0).level ? { passes: Math.min(MAX_PASSES, passesOf(player) + 1) } : {}),
      xp: totalXp,
      level: after,
      statXp: { [q.stat]: (player.statXp?.[q.stat] ?? 0) + xp },
      lastDoneByStat: { [q.stat]: day.date },
      streak,
      lastAllMainsDate,
      lastQuestAt: Date.now(),
      ...(q.skill ? { lastDoneBySkill: { [q.skill]: day.date } } : {}),
      ...(skills ? { skills } : {}),
      ...(trained ? trained.fields : {}),
      ...(q.gymDay != null && !standIn && player.gym?.days?.length ? { gym: { next: (q.gymDay + 1) % player.gym.days.length } } : {}),
      ...(duties ? { duties } : {}),
      ...(programs ? { programs } : {}),
      ...(easyUp ?? {}),
      ...(challengeUp ?? {}),
      ...(actUp ?? {}),
      ...(movesUp ? { moves: { [q.skill]: movesUp.next } } : {}),
      ...(skillUp?.xp ? { skillBest: { [q.skill]: skillUp.rank } } : {}),
      ...(habitNew ? { habitsSeen: [...(player.habitsSeen ?? []), habitNew].slice(-60) } : {}),
      ...(limitNew ? { limitLog: [...(player.limitLog ?? []), limitNew].slice(-50) } : {}),
      ...(playDayUp(player, day.date) ?? {}),
      // This week with friends (game/friendWeek.js): days you showed up, days every main was done, minutes.
      weekLog: weekLogUp(player, day.date, { cleared: lastAllMainsDate === day.date, minutes: standIn ? 0 : q.minutes ?? 0 }),
      ...(trial ? { trials: { [q.skill]: trial.complete ? deleteField() : asReplace(player.trials?.[q.skill], { rank: trial.rank, started: trial.started, done: trial.done, board: trial.board }) } } : {}),
      ...(maxes ? { maxes } : {}),
      ...(q.school ? philoProgress(player, q.school, q.reading) : {}),
      updatedAt: serverTimestamp(),
    };
    // Undo (a misclick): what every changed field looked like before, and what was added (game/undo.js). Of a map only
    // the keys this quest touched, so what you log in the minutes after it stays when you take the quest back.
    const was = snapshot(player, write);
    was.day = dayBefore;
    write.undo = asReplace(player.undo, { questId, slot, at: Date.now(), logId: logRef.id, coins: write.coins - (player.coins ?? 0), xp: totalXp - (player.xp ?? 0), part: true,
      skill: skills ? q.skill : null, minutes: skills ? q.minutes : 0, session, day: today, stat: q.stat, statXp: xp, load: trained ? questLoad(q) : null, full: tireAt(q), before: was });
    tx.set(ref, write, { merge: true });

    return {
      undoable: true, date: day.date, programDone, coins, xp, bonus, levelUp: after > before ? after : null, stat: q.stat, streak, skillUp, trialDone: !!trial?.complete && !skillUp && skillView(q.skill, player.skills?.[q.skill]).rusty,
      loot, allClear: slot === "main" && lastAllMainsDate === day.date && (player.lastAllMainsDate ?? null) !== day.date, title: (slot === "did" && cleanOwn(opts.own)) || q.title, morningFull,
      muscles: trained ? trained.report : null, moveFirsts: movesUp?.firsts ?? [],
      didIndex: slot === "did" ? day.did.length - 1 : null, standIn, habitNew, limit: limitNew, collNews, theme: progressOpts(player).collection, fxOn: progressOpts(player).fx,
    };
  });
  if (result.limit) {
    const name = result.limit.own ?? (result.limit.act ? activityById[result.limit.act]?.name : null) ?? skillById[result.limit.skill]?.name ?? result.limit.skill;
    showSystem({ title: words.did.limitTitle, tone: "buff", lines: [words.did.limitLine.split("{what}").join(name).split("{min}").join(String(result.limit.min)), words.did.limitNext] });
  }
  if (result.collNews) {
    // A skill joined your collection or ranked up, in your theme's words (ARISE, a new star, a new trophy).
    const c = words.collection;
    const name = skillById[result.collNews.skill]?.name ?? result.collNews.skill;
    const rank = c.ranks[result.theme]?.[result.collNews.rank - 1] ?? "";
    const say = (s) => String(s ?? "").split("{skill}").join(name).split("{rank}").join(rank);
    const k = result.collNews.kind === "join" ? "join" : "rank";
    showSystem({ title: say(c.news[result.theme]?.[`${k}Title`]), tone: "buff", lines: [say(c.news[result.theme]?.[`${k}Line`]), say(c.news[result.theme]?.[`${k}Next`])].filter(Boolean) });
  } else if (result.habitNew) {
    const name = skillById[result.habitNew]?.name ?? result.habitNew;
    showSystem({ title: words.rhythm.habitTitle, tone: "buff", lines: [words.rhythm.habitLine.split("{skill}").join(name), words.rhythm.habitNext] });
  }
  // Every main quest cleared: your name's light over the whole app (components/ScreenFx.js; off in Settings).
  // A level up already has its own moment (LevelUp.js).
  if (result.fxOn && result.allClear) playFx("cleared");

  // Quest log (Settings > History, and the check-in answers). Separate write: if it fails, the reward still counts.
  setDoc(logRef, {
    questId, slot, title: q.title, type: q.type, stat: q.stat, ...(log?.value != null ? { value: log.value, unit: log.unit ?? null } : {}), ...(log?.reps != null ? { reps: log.reps } : {}), ...(log?.seconds != null ? { seconds: log.seconds } : {}),
    ...(opts.quick ? { quick: true } : {}),
    coins: result.coins, xp: result.xp, bonus: result.bonus, ...(result.loot ? { loot: result.loot.kind } : {}), date: result.date, at: serverTimestamp(),
  }).catch(() => {});
  // Finished by quick taps or reviews: this line says it, theirs go (lib/train.js).
  if (opts.quick && q.skill) dropSmall(uid, q.skill, result.date);

  return { ...result, logId: logRef.id, slot };
}

// Forgot to log something yesterday ("went out with friends"): it counts for yesterday's training (skill minutes,
// sessions, the activity week, stats) and pays its EXP, but no coins, loot or board changes; today's board stays
// as it is and yesterday's penalty check has already run. At most LATE_MAX a day, only for yesterday.
export const LATE_MAX = 5;
export async function logYesterday(uid, questId, opts = {}) {
  const ref = doc(db, "players", uid);
  const logRef = doc(collection(db, "players", uid, "log"));
  const q = getQuest(questId);
  if (!q?.did) throw new Error("unknown-quest");
  const result = await runTransaction(db, async (tx) => {
    const player = (await tx.get(ref)).data() ?? {};
    const today = currentDay(player, uid).date;
    const yNum = dayNum(today) - 1;
    const y = new Date(`${today}T12:00:00`);
    y.setDate(y.getDate() - 1);
    const yDate = todayKey(y);
    const late = player.late?.date === today ? player.late : { date: today, n: 0, did: [] };
    if (late.n >= LATE_MAX) throw new Error("late-max");
    const note = String(opts.note ?? "").trim().slice(0, 80);
    const own = cleanOwn(opts.own);
    const entry = { skill: q.skill, level: q.did, minutes: q.minutes, date: yDate, ...(note ? { note } : {}), ...(q.act ? { act: q.act } : {}), ...(own ? { own } : {}) };
    const xp = Math.round(questXp({ ...q, timesAlreadyToday: 0 }));
    const write = { late: { date: today, n: late.n + 1, did: [...(late.did ?? []), entry].slice(-LATE_MAX) }, updatedAt: serverTimestamp() };
    if (q.skill && ladderById[q.skill]) {
      const s = player.skills?.[q.skill] ?? {};
      const days = [...new Set([...(s.days ?? []), yNum])].sort((a, b) => a - b).slice(-SKILL_RULES.keepDays);
      write.skills = { [q.skill]: {
        minutes: (s.minutes ?? 0) + q.minutes,
        sessions: (s.sessions ?? 0) + (q.did === "play" ? 0 : 1),
        days,
        recent: { [yNum]: (s.recent?.[yNum] ?? 0) + q.minutes },
      } };
      if ((player.lastDoneBySkill?.[q.skill] ?? "") < yDate) write.lastDoneBySkill = { [q.skill]: yDate };
    }
    // Your muscles worked yesterday too: that day on the body, and the tiredness that's left of it (about 18:00).
    const evening = new Date(y);
    evening.setHours(18, 0, 0, 0);
    Object.assign(write, trainMuscles(player, questLoad(q), yNum, { ago: Math.max(0, (Date.now() - evening.getTime()) / 3600000), full: tireAt(q) })?.fields ?? {});
    // The active days and the week with friends, when yesterday was in this week (a Sunday logged on Monday stays in last
    // week's history). Also when it's the first thing of this week.
    if (q.skill && mondayOfKey(yDate) === mondayOfKey(today)) {
      Object.assign(write, recordActivity(player, q.skill, yDate) ?? {});
      write.weekLog = weekLogUp(player, yDate, { minutes: q.minutes });
    }
    write.lastQuestAt = Date.now();
    const totalXp = (player.xp ?? 0) + xp;
    write.xp = totalXp;
    write.level = levelFromXp(totalXp).level;
    write.statXp = { [q.stat]: (player.statXp?.[q.stat] ?? 0) + xp };
    tx.set(ref, write, { merge: true });
    return { xp, date: yDate, title: own || q.title, left: LATE_MAX - late.n - 1 };
  });
  setDoc(logRef, { questId, slot: "did", title: result.title, type: q.type, stat: q.stat, coins: 0, xp: result.xp, bonus: 0, date: result.date, late: true, at: serverTimestamp() }).catch(() => {});
  return result;
}

// Undo the last quest you completed (a misclick), within a few minutes and only if you haven't spent the coins.
// Everything it changed goes back: the board, streak, skill time, muscles, moves, coins and EXP; its log entry goes.
export async function undoLastQuest(uid) {
  const ref = doc(db, "players", uid);
  const u = await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const p = snap.data() ?? {};
    const st = undoState(p);
    if (!st.ok) throw new Error(st.reason);
    const w = p.undo;
    const out = { undo: deleteField(), updatedAt: serverTimestamp() };
    for (const [k, v] of Object.entries(w.before ?? {})) {
      if (v === null) out[k] = deleteField();
      else if (k === "day") out[k] = asReplace(p[k], p.day?.date === v?.date ? undoDay(v, p.day) : v);
      else out[k] = w.part ? putBack(p[k], v) : asReplace(p[k], v); // (without `part`: a quest from before Jan 1 2027)
    }
    // Something else logged since (a set of push-ups, a coffee, yesterday's climb): that stays, only the quest's own part goes.
    if (w.part && (p.lastQuestAt ?? 0) > w.at + 1000) {
      if (w.skill && out.skills) { const back = undoSkill(w.before.skills?.[w.skill], p.skills?.[w.skill], w.minutes, w.day, w.session !== false); out.skills = { [w.skill]: back ? asReplace(p.skills?.[w.skill], back) : deleteField() }; }
      Object.assign(out, untrainMuscles(p, w.load, { day: w.day, full: w.full }) ?? {});
      ["actWeek", "actHist", "lastDoneByStat", "lastDoneBySkill", "playDays"].forEach((k) => { delete out[k]; });
      if (p.weekLog) out.weekLog = { min: Math.max(0, (p.weekLog.min ?? 0) - (w.minutes ?? 0)) };
    }
    if (w.part && w.stat) out.statXp = { [w.stat]: Math.max(0, (p.statXp?.[w.stat] ?? 0) - (w.statXp ?? 0)) };
    out.coins = (p.coins ?? 0) - (w.coins ?? 0);
    out.xp = Math.max(0, (p.xp ?? 0) - (w.xp ?? 0));
    out.level = levelFromXp(out.xp).level;
    tx.set(ref, out, { merge: true });
    return w;
  });
  if (u.logId) deleteDoc(doc(db, "players", uid, "log", u.logId)).catch(() => {});
  return { questId: u.questId, coins: u.coins, xp: u.xp, minutes: UNDO_MIN };
}
