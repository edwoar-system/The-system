// One sentence about today on Status (Jan 1, from a reel in which every page opens with its conclusion): the bright
// part says how it stands, the lighter part what is left or what it makes. It stands where "Streak 12 days · Main
// quests 1/3" was. Pure: gives the ids of two texts in t.today with their numbers; the next quest's name comes in.
export function todayLine({ of, done, streak = 0, next = "", sick = false }) {
  const left = Math.max(0, of - done);
  const s = Math.max(0, streak);
  if (sick) return { lead: ["sick", {}], rest: s > 1 ? ["sickKept", { s }] : ["sickRest", {}] };
  if (!of) return { lead: ["free", {}], rest: s > 1 ? ["inRow", { s }] : null };
  if (!left) return { lead: [of === 1 ? "allOne" : "all", { of }], rest: s > 1 ? ["thatMakes", { s }] : ["firstDay", {}] };
  const to = s + 1; // clearing today makes this many
  if (done) {
    return { lead: ["some", { done, of }], rest: left === 1 ? (s ? ["oneMakes", { next, to }] : ["oneLeft", { next }]) : s ? ["moreMake", { left, to }] : ["moreLeft", { left, next }] };
  }
  if (s > 1) return { lead: ["inRowLead", { s }], rest: of === 1 ? ["oneMakesIt", { next, to }] : ["questsMake", { of, to }] };
  return { lead: [of === 1 ? "todayOne" : "today", { of }], rest: ["startWith", { next }] };
}
