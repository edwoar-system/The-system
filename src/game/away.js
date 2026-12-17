// Away (pure): when life changes the day. Set from the + QUEST menu ("Something's different").
//  - Travel day (car, train, plane): the board becomes travel quests: a quick bodyweight round before you leave,
//    something to learn on the way (your language, reading…), and a walk-and-stretch at a stop.
//  - Holiday: a lighter board of things you can do anywhere (no gym or gear), plus getting outside.
//  - Night out: the morning after is a recovery day: water, a walk outside and one easy quest.
// On these days there's no Penalty Zone and the streak holds (like sick days); no side quest or programs.
// players.away = { from, to, kind: "travel" | "holiday" } (dates "YYYY-MM-DD"), players.nightOut = { date }.
import { addDays } from "./streak";
import { skillById } from "./guild";

export const AWAY_KINDS = ["travel", "holiday"];
export const HOLIDAY_MAX_DAYS = 30;

export const awayOn = (player, dateKey) => {
  const a = player?.away;
  return !!a?.from && a.from <= dateKey && dateKey <= (a.to ?? a.from);
};
export const awayKind = (player, dateKey) => (awayOn(player, dateKey) ? player.away.kind : null);
// The morning after a night out.
export const recoveryOn = (player, dateKey) => !!player?.nightOut?.date && addDays(player.nightOut.date, 1) === dateKey;
// A day that changes the board, holds the streak and turns the Penalty Zone off.
export const lifeDay = (player, dateKey) => awayOn(player, dateKey) || recoveryOn(player, dateKey);

// Something to learn on the way: your first language, else reading or philosophy.
const ON_THE_WAY = ["japanese", "spanish", "french", "german", "italian", "chinese", "korean", "russian", "latin", "swedish", "dutch", "morse", "newwords", "reading", "philosophy", "medicine"];
export function onTheWaySkill(player) {
  const picked = player?.profile?.picked ?? [];
  return ON_THE_WAY.find((k) => picked.includes(k) && skillById[k]) ?? "reading";
}

// Skills you can do anywhere (a holiday board keeps only these).
const ANYWHERE = new Set(["pushups", "core", "stretch", "mobility", "splits", "walk", "running", "outside", "hike", "swim", "reading", "meditation", "breath", "journal", "gratitude", "newwords", "philosophy", "writing", "poetry", "morse", "memory", "chess", "handstand", "balance", "photo", "japanese", "spanish", "french", "german", "italian", "chinese", "korean", "russian", "latin", "swedish", "dutch", "medicine", "sheetmusic", "water", "sleep"]);
export const anywhere = (q) => !!q && ANYWHERE.has(q.skill) && q.where !== "gym" && q.type !== "gym";

// The quests of these days: "aw:before", "aw:onway:<skill>", "aw:stop", "aw:outside", "aw:water", "aw:walk".
export function awayQuest(id, words = {}) {
  const [, key, skill] = String(id).split(":");
  const w = words[key] ?? {};
  const base = { id, title: w.title ?? key, how: w.how ?? "", why: w.why ?? "", difficulty: "easy", away: true };
  switch (key) {
    case "before": return { ...base, stat: "STR", type: "workout", minutes: 10, skill: "pushups", tiny: w.tiny };
    case "onway": {
      const name = skillById[skill]?.name ?? skill;
      return { ...base, stat: "INT", type: "study", minutes: 20, skill: skillById[skill] ? skill : "reading", title: (w.title ?? "On the way: 20 minutes of {name}").replace("{name}", name) };
    }
    case "stop": return { ...base, stat: "VIT", type: "mobility", minutes: 5, skill: "stretch" };
    case "outside": return { ...base, stat: "VIT", type: "outdoor", minutes: 30, skill: "outside" };
    case "water": return { ...base, stat: "VIT", type: "habit", minutes: 2, skill: "water" };
    case "walk": return { ...base, stat: "VIT", type: "outdoor", minutes: 20, skill: "walk" };
    default: return null;
  }
}

// The board for a life day (null = not one). board = { mains, side, guild, programs } as ids.
export function awayBoard(board, { player, date, getQuest }) {
  const q = (id) => getQuest(id, player);
  if (recoveryOn(player, date) && !awayOn(player, date)) {
    const easy = board.mains.filter((id) => q(id)?.difficulty !== "hard" && !["STR", "AGI"].includes(q(id)?.stat)).slice(0, 1);
    return { mains: ["aw:water", "aw:walk", ...easy], side: null, guild: [], programs: [], note: { id: "nightOut" } };
  }
  const kind = awayKind(player, date);
  if (kind === "travel") {
    return { mains: ["aw:before", `aw:onway:${onTheWaySkill(player)}`, "aw:stop"], side: null, guild: [], programs: [], note: { id: "travel" } };
  }
  if (kind === "holiday") {
    const kept = board.mains.filter((id) => anywhere(q(id))).slice(0, 2);
    return { mains: [...kept, "aw:outside"], side: null, guild: board.guild.filter((id) => anywhere(q(id))).slice(0, 2), programs: [], note: { id: "holiday" } };
  }
  return null;
}

// Setting it (pure: what to write). when: "today" | "tomorrow"; days: how long a holiday lasts.
export function startAway(kind, when, days, today) {
  const from = when === "tomorrow" ? addDays(today, 1) : today;
  const n = kind === "holiday" ? Math.max(1, Math.min(HOLIDAY_MAX_DAYS, Math.round(Number(days) || 1))) : 1;
  return { away: { kind, from, to: addDays(from, n - 1) } };
}
// A night out: tonight (the morning after is tomorrow) or last night (today is the recovery day).
export function startNightOut(when, today) {
  return { nightOut: { date: when === "last" ? addDays(today, -1) : today } };
}
