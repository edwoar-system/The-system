// Eight quiet questions about the year that's ending (Jan 1, after a post Edward sent with questions for New Year; these
// are our own). All of them can be skipped, and none asks what went wrong. The answers are kept for a year: next
// December the last one comes back ("a year ago you hoped to say…"). Pure; lib/lookBack.js saves them in
// players/{uid}/years/look{YYYY}, components/LookBack.js shows them one at a time.
export const LOOK_QS = ["moment", "better", "people", "brave", "lighter", "yourself", "leave", "wish"];

// The year you can look back on now: from 20 December the one that ends, all of January the one before. null: not now,
// or you weren't here yet (first = your first lit day).
export function lookYear(today, first) {
  const y = Number(today.slice(0, 4));
  const md = today.slice(5);
  const year = md >= "12-20" ? y : md <= "01-31" ? y - 1 : null;
  return year && first && first <= `${year}-12-31` ? year : null;
}
export const answeredQs = (answers) => LOOK_QS.filter((id) => String(answers?.[id] ?? "").trim());
