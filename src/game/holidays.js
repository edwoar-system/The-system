// Days off school (Dec 26, Edward: "think about things like vacation… so then school doesn't come").
// On a school holiday the School blocks of your week drop out; on a public holiday or one of your own days off the
// School and Work blocks do. Everything that reads busyBlocks (quest times, urgent quests, notifications, the
// commute tap) follows. The board says why.
//
// profile.holidays = { region: "noord" | "midden" | "zuid" | null, publicDays: bool, own: [{ id, from, to, label }] }
// Pure. Dutch school holidays are the official dates from rijksoverheid.nl (schools may move a few days: add your
// own days off for that).

// Official school holidays per region (rijksoverheid.nl, schooljaar 2026–2027; 2027–2028 autumn and Christmas).
export const NL_SCHOOL = [
  { id: "herfst26", name: "herfst", noord: ["2026-10-10", "2026-10-18"], midden: ["2026-10-17", "2026-10-25"], zuid: ["2026-10-17", "2026-10-25"] },
  { id: "kerst26", name: "kerst", noord: ["2026-12-19", "2027-01-03"], midden: ["2026-12-19", "2027-01-03"], zuid: ["2026-12-19", "2027-01-03"] },
  { id: "voorjaar27", name: "voorjaar", noord: ["2027-02-20", "2027-02-28"], midden: ["2027-02-20", "2027-02-28"], zuid: ["2027-02-13", "2027-02-21"] },
  { id: "mei27", name: "mei", noord: ["2027-04-24", "2027-05-02"], midden: ["2027-04-24", "2027-05-02"], zuid: ["2027-04-24", "2027-05-02"] },
  { id: "zomer27", name: "zomer", noord: ["2027-07-10", "2027-08-22"], midden: ["2027-07-17", "2027-08-29"], zuid: ["2027-07-24", "2027-09-05"] },
  { id: "herfst27", name: "herfst", noord: ["2027-10-16", "2027-10-24"], midden: ["2027-10-16", "2027-10-24"], zuid: ["2027-10-23", "2027-10-31"] },
  { id: "kerst27", name: "kerst", noord: ["2027-12-25", "2028-01-09"], midden: ["2027-12-25", "2028-01-09"], zuid: ["2027-12-25", "2028-01-09"] },
];
export const REGIONS = ["noord", "midden", "zuid"];
export const MAX_OWN = 20;

const pad = (n) => String(n).padStart(2, "0");
const keyOf = (y, m, d) => { const x = new Date(y, m - 1, d, 12); return `${x.getFullYear()}-${pad(x.getMonth() + 1)}-${pad(x.getDate())}`; };
const addDays = (key, n) => { const [y, m, d] = key.split("-").map(Number); return keyOf(y, m, d + n); };

// Easter Sunday (Gregorian, anonymous algorithm), so the holidays that move with it work for any year.
export function easter(y) {
  const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4;
  const f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31), day = ((h + l - 7 * m + 114) % 31) + 1;
  return keyOf(y, month, day);
}
// Dutch public holidays (school and most work off): New Year, Easter Monday, King's Day (the 26th when the 27th is a
// Sunday), Liberation Day in lustrum years, Ascension Day, Whit Monday, Christmas.
export function publicHolidays(y) {
  const e = easter(y);
  const king = new Date(y, 3, 27, 12).getDay() === 0 ? keyOf(y, 4, 26) : keyOf(y, 4, 27);
  return [
    { date: keyOf(y, 1, 1), name: "newyear" },
    { date: addDays(e, 1), name: "easter" },
    { date: king, name: "king" },
    ...(y % 5 === 0 ? [{ date: keyOf(y, 5, 5), name: "liberation" }] : []),
    { date: addDays(e, 39), name: "ascension" },
    { date: addDays(e, 50), name: "whit" },
    { date: keyOf(y, 12, 25), name: "christmas" },
    { date: keyOf(y, 12, 26), name: "christmas2" },
  ];
}

export const holidaysOf = (player) => player?.profile?.holidays ?? {};
// What kind of day off this is, if any: { kind: "school" | "public" | "own", name, from?, to? } (own wins, then public).
export function dayOff(player, dateKey) {
  if (!dateKey) return null;
  const h = holidaysOf(player);
  const own = (h.own ?? []).find((x) => x?.from && x.from <= dateKey && dateKey <= (x.to ?? x.from));
  if (own) return { kind: "own", name: own.label ?? "", from: own.from, to: own.to ?? own.from };
  if (h.publicDays) {
    const p = publicHolidays(Number(dateKey.slice(0, 4))).find((x) => x.date === dateKey);
    if (p) return { kind: "public", name: p.name };
  }
  if (REGIONS.includes(h.region)) {
    const s = NL_SCHOOL.find((x) => x[h.region][0] <= dateKey && dateKey <= x[h.region][1]);
    if (s) return { kind: "school", name: s.name, from: s[h.region][0], to: s[h.region][1] };
  }
  return null;
}
// Which blocks of your week drop out: on a school holiday only school, on a public holiday or your own day off
// school and work (by the block's name, the same way the commute tap finds them).
export const SCHOOL_BLOCK = /school|class|college|uni\b|les\b|lessen|klas|lecture|college/i;
export const GOES_BLOCK = /school|work|werk|class|college|uni\b|stage|job|les\b|lessen|klas|lecture|shift|dienst/i;
export function blockOff(block, off) {
  if (!off || block?.calendar) return false;
  const label = block?.label ?? "";
  return off.kind === "school" ? SCHOOL_BLOCK.test(label) : GOES_BLOCK.test(label);
}
// The next holiday coming up within `days` days (for Settings: "Next: Spring holiday, 20–28 Feb").
export function nextSchoolHoliday(player, dateKey) {
  const r = holidaysOf(player).region;
  if (!REGIONS.includes(r)) return null;
  const s = NL_SCHOOL.find((x) => x[r][1] >= dateKey);
  return s ? { name: s.name, from: s[r][0], to: s[r][1], now: s[r][0] <= dateKey } : null;
}

// Your own days off: add (a single day or a range), remove. Newest kept, past ones dropped after a week.
export function addOwnDays(list, { from, to, label = "" }, today, id = `o${Date.now().toString(36)}`) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(from ?? "")) return list ?? [];
  const end = /^\d{4}-\d{2}-\d{2}$/.test(to ?? "") && to >= from ? to : from;
  const keep = (list ?? []).filter((x) => (x.to ?? x.from) >= addDays(today, -7));
  return [...keep, { id, from, to: end, label: String(label).slice(0, 40) }].sort((a, b) => (a.from < b.from ? -1 : 1)).slice(-MAX_OWN);
}
export const removeOwnDays = (list, id) => (list ?? []).filter((x) => x.id !== id);
export { addDays as shiftDay };
