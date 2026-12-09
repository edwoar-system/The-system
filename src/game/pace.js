// How much you want from the System, and how you feel about reading. Some people want a full board, some just one
// thing a day; some don't want to read at all, some only short things. Settings → Your quests.
//   pace: chill = 1 main quest and no side quest, steady = 3 (the usual), driven = 4.
//   read: none = reading quests stay off your board, small = they become 10 minutes of something short, books = as is.
export const PACES = ["chill", "steady", "driven"];
export const PACE_SLOTS = { chill: 1, steady: 3, driven: 4 };
export const paceOf = (player) => (PACES.includes(player?.profile?.pace) ? player.profile.pace : "steady");
export const slotsFor = (player) => player?.mainSlots ?? PACE_SLOTS[paceOf(player)];

export const READS = ["none", "small", "books"];
export const readOf = (player) => (READS.includes(player?.profile?.read) ? player.profile.read : "books");
export const isReading = (q) => q?.skill === "reading"; // not documentaries or philosophy (their own skills)
export const SMALL_READ_MIN = 10;
// A reading quest in its short form (not for sessions you logged yourself, plans, trials or challenges).
export function smallRead(q) {
  if (!isReading(q) || q.did || q.planned || q.trial || q.challenge || !q.minutes || q.minutes <= SMALL_READ_MIN) return q;
  return { ...q, minutes: SMALL_READ_MIN, title: "Read something short (10 min)", counts: "A few pages, an article, a short story or a poem, on paper or an e-reader.", baseMinutes: q.minutes };
}
