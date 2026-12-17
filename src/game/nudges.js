// Small things the System notices (pure):
//  - Your commute counts: biking or walking to school/work is exercise. profile.commute = { how: "bike" | "walk",
//    min (one way) }. On a day with school or work in your schedule, the board offers one tap: "Biked there and
//    back" = did:cycle|walk:train:<2 × min> (day.commute = true).
//  - Come back to it: a skill you did 3+ times in the last 60 days and then left for 10+ days gets a friendly ask
//    on the board ("Meditation: 4 times, then it stopped. Once more today?"). Yes = today's side quest, Later =
//    asked again in a week, Not anymore = left alone for 2 months (players.lapse[skill] = day number until).
import { busyBlocks } from "./schedule";
import { dayNum } from "./skills";
import { skillById } from "./guild";

const GOES = /school|work|werk|class|college|uni|stage|job|les/i;
export function commuteToday(player, date) {
  const c = player?.profile?.commute;
  if (!c?.how || !(c.min > 0) || player?.day?.commute) return null;
  if (!busyBlocks(player, date).some((b) => !b.calendar && GOES.test(b.label ?? ""))) return null;
  return { skill: c.how === "bike" ? "cycle" : "walk", minutes: Math.min(180, c.min * 2), how: c.how };
}

export const LAPSE_AFTER = 10; // days without it
export const LAPSE_SEEN = 3; // sessions in the last 60 days
// onBoard: skills already on today's board (no point asking "do it once more today?" for those).
export function lapsedSkill(player, date, onBoard = new Set()) {
  const today = dayNum(date);
  const skip = new Set(["water", "sleep", "walk", "winddown", ...onBoard]);
  const out = Object.entries(player?.skills ?? {})
    .filter(([id]) => skillById[id] && !skip.has(id) && !((player?.lapse?.[id] ?? 0) > today))
    .map(([id, e]) => {
      const days = (e?.days ?? []).filter((d) => d > today - 60 && d <= today);
      const last = days.length ? Math.max(...days) : null;
      return { id, n: days.length, ago: last == null ? null : today - last };
    })
    .filter((x) => x.n >= LAPSE_SEEN && x.ago >= LAPSE_AFTER)
    .sort((a, b) => b.n - a.n);
  return out[0] ?? null;
}
