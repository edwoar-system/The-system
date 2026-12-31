// What a rank trial asks, in plain words, and what the app already knows about it (Dec 31, Edward: "the rank trial
// part is also being weird… some things need more information, and it's updated information"). Pure.
// Before: the test read "Max strict push-ups (men, 17–29): 40–56", everything had to be done within 7 days or it
// started over, and "24 logged sessions" was a box to tick by hand. Now:
//   - the test is a sentence you can go and do, for every skill with a real test (TESTS); other skills use their
//     rank's own words, one part per thing ("45 s hollow hold", "10 hanging knee raises");
//   - no clock: what you've done stays done, on any day (lib/day.js completeQuest starts the trial by itself);
//   - what the app can count, it counts (sessions, hours), and your best result is shown next to what it takes.
// Parts: { key: "main" | "main.0" | "D.1", text, main?, need?, auto?, have? }.
//   need = { kind: "min" | "max", value, unit } (game/assess.js: the same numbers as "What can you do right now?").
import { ASSESS } from "./assess";

// {n} in the words = this rank's number. {+x} = x times your weight added, {=x} = x times your weight: in kg when we
// know your weight ("Squat 1.5× your weight (105 kg)").
const list = (words, ns) => ns.map((n) => (typeof n === "number" ? words.replace("{n}", n.toLocaleString("en")) : n));
export const TESTS = {
  pushups: { ranks: ["1 strict push-up", ...list("{n} strict push-ups in one go", [10, 25, 40, 57, 80, 110, 150])], how: "Chest down to fist height, no rest at the top. Film it from the side if you can." },
  pullups: { ranks: ["Lower yourself from the bar in 5 slow seconds, or hang from it for 30", "1 strict pull-up", ...list("{n} strict pull-ups in one go", [7, 13, 21, 32]), "41 strict pull-ups in one go, or 1 with half your weight added{+0.5}", "One-arm pull-ups, a few in a row"], how: "From a dead hang, chin over the bar, no kicking." },
  dips: { ranks: ["Hold yourself up on the bars for 30 seconds, or lower slowly 3 times", "1 strict dip", ...list("{n} strict dips in one go", [8, 20, 34, 49]), "70 strict dips in one go, or 1 with 80% of your weight added{+0.8}", "Record level"], how: "Shoulders down to elbow height, arms straight at the top." },
  gym: {
    ranks: ["4 sessions with good form on the bench press, squat and deadlift",
      ...[[0.75, 1, 1.25], [1, 1.25, 1.5], [1.25, 1.5, 2], [1.5, 2, 2.5], [2, 2.5, 3]].map(([b, s, d]) => [`Bench press ${b}× your weight{=${b}}`, `Squat ${s}× your weight{=${s}}`, `Deadlift ${d}× your weight{=${d}}`]),
      "Bench press 2.25×, squat 2.75× and deadlift 3.25× your weight, or the podium at a national powerlifting meet", "World-record or world-championship level"],
    how: "One good rep each, full depth, on any day. Someone next to you for the bench press and the squat.",
  },
  fingers: { ranks: ["Hang 10 seconds from a big edge (30 mm or more)", "Hang 10 seconds from a 20 mm edge", ...[10, 25, 45, 65, 85].map((p) => `Hang 10 seconds from a 20 mm edge with ${p}% of your weight added{+${p / 100}}`), "Hang 10 seconds from a 20 mm edge with your own weight added, or on one arm"], how: "Warm up well first: fingers need 10 to 15 minutes of easy hangs before a max." },
  toes: { ranks: ["10 towel curls with each foot", ...list("{n} calf raises on one leg, each side", [15, 25, 35, 50]), "50 calf raises on one leg with 20% of your weight added{+0.2}, each side", "50 calf raises on one leg off a step with 40% of your weight added{+0.4}, each side", "World-class foot strength (elite jumpers, principal dancers)"], how: "A steady pace, about one every 2 seconds, all the way up." },
  pistol: { ranks: ["3 pistol squats down to a box, holding on, each leg", "3 pistol squats down to a low box without hands, each leg", "1 full pistol squat on each leg", ...list("{n} full pistol squats on each leg", [5, 10]), "20 full pistol squats on each leg, or 5 with 20 kg", "30 full pistol squats on each leg, or 3 with 40 kg", "A pistol squat with half your weight added{+0.5}"], how: "The free leg stays off the floor, all the way down and up." },
  iso: {
    ranks: [...[["30 seconds", "30 seconds", "20 seconds"], ["1 minute", "1 minute", "30 seconds"], ["2 minutes", "1:30", "1 minute"], ["4 minutes", "2:30", "1:30"], ["6 minutes", "4 minutes", "2 minutes"], ["10 minutes", "6 minutes", "3 minutes"], ["15 minutes", "10 minutes", "4 minutes"]]
      .map(([p, w, h]) => [`Plank for ${p}`, `Sit against a wall for ${w}`, `Hang from a bar for ${h}`]), "Record level"],
    how: "Three separate holds, on any day, with a timer running.",
  },
  grip: { ranks: ["Squeeze a grip meter, or hang from a bar for 30 seconds", "35 kg on a grip meter, or hang from a bar for 1 minute", "43 kg on a grip meter, or hang from a bar for 1:30", "51 kg on a grip meter, or hang from a bar for 2 minutes", "58 kg on a grip meter, or hang from a bar for 2:30", "67 kg on a grip meter, or hang from a bar for 3 minutes and on one arm for 30 seconds", "80 kg on a grip meter, and close a Captains of Crush No. 3", "Close a Captains of Crush No. 3.5 or No. 4"], how: "Your best hand counts. Many gyms and physios have a grip meter." },
  handstand: { ranks: ["Hold a handstand with your chest to the wall for 30 seconds", ["Hold a handstand with your chest to the wall for 60 seconds", "Kick up and stand free for 5 seconds"], "Hold a free handstand for 10 seconds", "Hold a free handstand for 30 seconds", ["Hold a free handstand for 60 seconds", "1 press up into a handstand"], ["Hold a free handstand for 2 minutes", "3 presses up into a handstand"], "Hold a one-arm handstand for 10 seconds", "Hold a one-arm handstand for 60 seconds"], how: "Count from the moment your feet are still. Practise falling out sideways first." },
  planche: { ranks: ["Hold a planche lean for 10 seconds", ["Hold a planche lean for 30 seconds", "Hold a frog stand for 10 seconds"], "Hold a tuck planche for 10 seconds", "Hold an advanced tuck planche (flat back) for 10 seconds", "Hold a straddle planche for 5 seconds", ["Hold a straddle planche for 15 seconds", "Hold a full planche for 3 seconds"], "Hold a full planche for 10 seconds", "5 full planche push-ups"], how: "Arms locked straight, film it from the side with a timer." },
  frontlever: { ranks: [["Hang from the bar with your shoulders pulled down for 30 seconds", "Hold a tuck front lever for 5 seconds"], "Hold a tuck front lever for 15 seconds", "Hold an advanced tuck front lever (flat back) for 10 seconds", "Hold a one-leg front lever for 10 seconds", "Hold a straddle front lever for 5 seconds", "Hold a full front lever for 10 seconds", "5 front lever pull-ups", "Hold a full front lever for 30 seconds"], how: "Arms straight, body level with the bar, film it from the side." },
  kettlebell: { ranks: [["100 two-hand swings with 16 kg", "1 get-up on each side with 16 kg"], "The whole session with 16 kg, without a clock", "The whole session with 24 kg, on time", "The whole session with 32 kg, on time (called Simple)", "The whole session with 40 kg, on time", "The whole session with 48 kg, on time (called Sinister)", "A pistol squat, a pull-up and a press with 48 kg (Beast Tamer)", "Kettlebell sport at world level"], how: "The session is Simple & Sinister: 100 one-arm swings in 5 minutes, one minute of rest, then 10 get-ups in 10 minutes." },
  golf: { ranks: [["Finish 9 holes", "Get 10 balls in a row into the air"], ...list("A handicap of {n} or lower", [54, 35, 14, 7, 2]), "A plus handicap, or a tour professional", "World top 100"], how: "Your handicap index from your club or the golf app." },
  rope: { ranks: ["50 single jumps without a miss", ["100 single jumps without a miss", "1 double-under"], ...list("{n} double-unders in a row", [10, 50, 100]), "200 double-unders in a row, or 1 triple-under", ["10 triple-unders", "A freestyle routine"], "Speed or freestyle at a world championship"], how: "A double-under: the rope passes twice under one jump." },
  balance: { ranks: ["Stand on one leg for 30 seconds, each side", "Stand on one leg for 45 seconds, each side", "Stand on one leg with your eyes closed for 15 seconds, each side", "Stand on one leg with your eyes closed for 30 seconds, each side", ["Stand on one leg with your eyes closed for 60 seconds, each side", "Stand on a balance board for 30 seconds"], ["Stand on one leg with your eyes closed for 2 minutes, each side", "Walk 10 m on a slackline"], ["Tricks on a slackline", "Stand on one leg on a balance board for 60 seconds"], "Highline or circus at world level"], how: "Barefoot, hands on your hips. It ends when your foot moves or your eyes open." },
  sprints: { ranks: ["Run 100 m all-out with a timer", ...[15, 13.5, 12.5, 11.5, 11, 10.5, 10].map((n) => `Run 100 m in under ${n} seconds`)], how: "On a track, or a stretch you measured. Warm up for 15 minutes first." },
  rowing: { ranks: ["Row 2,000 m without stopping", ...["10:00", "9:00", "8:15", "7:45", "7:15", "6:45", "6:10"].map((n) => `Row 2,000 m in under ${n}`)], how: "The time on the rowing machine's screen." },
  swim: { ranks: ["Swim 25 m without stopping", "Swim 100 m without stopping", ...["2:00", "1:30", "1:15", "1:00", "0:52", "0:48"].map((n) => `Swim 100 m freestyle in under ${n}`)], how: "In a pool, with a watch or a friend with a stopwatch." },
  cycle: { ranks: ["Ride 10 km", "Ride 40 km in one go, or hold 2.0 watts per kilo", "Ride 100 km in one go, or hold 2.5 watts per kilo", "Ride 100 km at 28 km/h, or hold 3.2 watts per kilo", ...["3.9", "4.5", "5.0", "6.0"].map((n) => `Hold ${n} watts per kilo`)], how: "Watts per kilo: your average power over 20 minutes all-out, times 0.95, divided by your weight." },
  footwork: { ranks: ["Learn 5 ladder drills", ...[19.3, 18.1, 16.1, 15.2, 14.5, 14, 13.5].map((n) => `Run the Illinois agility course in under ${n} seconds`)], how: "The course is 10 × 5 m with 4 cones in the middle: sprint, turn, weave, sprint. A friend times you." },
  zone2: { ranks: ["One 30-minute session in zone 2", "90 minutes a week in zone 2, for 2 weeks", "150 minutes a week in zone 2, for 4 weeks", "180 minutes a week in zone 2, for 12 weeks", "240 minutes a week in zone 2, for 6 months", "300 minutes a week in zone 2, for a year", "6 hours a week in zone 2, for 2 years", "15 hours a week, like a professional"], how: "Zone 2 is easy enough to talk in whole sentences. Your watch or Apple Health adds up the minutes." },
  memory: { ranks: ["Remember 7 digits in order", "Remember 10 digits in order, with a method", ["Remember 20 digits in order after 2 minutes", "Remember 20 things with a memory palace"], "Remember 50 digits in order", "Remember a whole deck of cards in under 10 minutes", ["Remember 100 digits in 5 minutes", "Remember a deck of cards in under 2 minutes"], "Remember a deck of cards in under 1 minute, at a memory championship", "World-record level"], how: "Someone reads them out, one digit a second, or you look at them for the time given. Then write them down." },
  morse: { ranks: ["Learn 10 letters", "Learn the whole alphabet and the numbers", ...list("Copy {n} words a minute", [5, 10]), "Copy 20 words a minute in your head", ...list("Copy {n} words a minute", [30, 40, 50])], how: "Copy means: listen and write down what you hear, 9 out of 10 right." },
  music: { ranks: ["Play a simple piece or a scale", "Play a piece of grade 1 or 2", "Play a piece of grade 3 to 5", "Play a piece of grade 6 or 7", "Play a piece of grade 8", "Play a programme at ARSM level", "Play a programme at LRSM level, or play for a living", "FRSM level, or a soloist the world knows"], how: "Grades are the ABRSM ones or something like it. Record yourself: that's your proof and you hear what's still off." },
  breath: { ranks: ["10 minutes of box breathing", ...list("A BOLT score of {n} seconds", [15, 20, 25, 30, 40]), ["A BOLT score of 40 seconds or more, for 6 months", "Teach breathwork"], "A breathwork teacher the world knows"], how: "BOLT: breathe out normally, hold your nose, and count until you first feel you want to breathe. Measure it in the morning, sitting." },
  cold: { ranks: ["1 minute in water of 15 °C or colder", "2 minutes in water of 15 °C or colder", "11 minutes a week in cold water, for 4 weeks", "3 minutes in water of 10 °C or colder", ["5 minutes in water of 5 °C or colder", "A winter dip in the sea"], "10 minutes in water of 3 °C", "An ice mile: 1.6 km in water of 5 °C or less", "Ice-swimming world records"], how: "Never alone and never on alcohol. Get in slowly, get out before you shiver hard, and warm up with dry clothes and a warm drink." },
  running: { ranks: ["Finish 5 km, walking is fine", "Run 5 km in under 34:00, without walking", ...["28:00", "24:00", "20:30", "17:00", "15:00", "13:30"].map((n) => `Run 5 km in under ${n}`)], how: "A race, a parkrun or a run your watch timed." },
  boulder: { ranks: ["Climb a V0 to the top", ...[1, 3, 5, 7, 9, 12, 15].map((n) => `Climb V${n} regularly`)], how: "Regularly means a few different ones, on different days, not one lucky send. V3 is about 6A in Font grades, V5 about 6C, V7 about 7A+." },
  chess: { ranks: ["Know the rules and finish whole games", ...list("A rating of {n}", [800, 1200, 1500, 1800, 2100, 2400, 2650])], how: "Rapid on chess.com, or your FIDE rating." },
  stretch: { ranks: ["Reach your shins with straight legs", "Touch your toes with straight legs", "Reach 6 cm past your toes", ["Reach 17 cm past your toes", "Put your palms flat on the floor, standing"], ["Reach 27 cm past your toes", "A front split within 10 cm of the floor"], "A full front split on both sides", "Full front and middle splits, and past flat", "Contortion or elite gymnastics level"], how: "Warm. Sit with straight legs against a step and measure with a ruler, or take a photo of the split." },
  tennis: { ranks: ["Rally 10 balls in a row in the small court", "NTRP 2.0: slow rallies and a serve that goes in", "NTRP 3.0: steady rallies at medium pace", "NTRP 3.5: you choose direction and depth, and your second serve is safe", "NTRP 4.0: power and spin, and you play club matches", "NTRP 5.0: strong tournament or college level", "NTRP 6.0: a national ranking", "NTRP 7.0: a world-class professional"], how: "NTRP is a tennis level from 1 to 7. A club, a coach or a league can tell you yours." },
  juggling: { ranks: ["Swap 2 balls 10 times", "3 balls, 10 catches in a row", "3 balls, 100 catches in a row", ["3 balls, the reverse cascade", "3 balls, Mills' mess"], "4 balls, 20 catches in a row", "5 balls, 25 catches in a row", "7 balls, each caught once, or 5 clubs", "World-record level"], how: "Count catches, not throws." },
  typing: { ranks: ["Type the middle row without looking", ...list("Type {n} words a minute", [30, 40, 55, 70, 90, 120, 150])], how: "A one-minute test, like on monkeytype.com, with at least 95% right." },
  cube: { ranks: ["Solve one side", "Solve the whole cube", ...["2 minutes", "60 seconds", "30 seconds", "20 seconds", "12 seconds", "8 seconds"].map((n) => `Average under ${n}`)], how: "Average of 5: solve it five times, leave out the best and the worst, and take the average of the other three." },
};

const kilos = (x, kg) => (kg > 0 ? ` (${Math.round(x * kg * 2) / 2} kg)` : "");
// The words for you: with your weight filled in.
export const forYou = (text, kg = 0) => String(text ?? "").replace(/\{[+=]([\d.]+)\}/g, (_, x) => kilos(Number(x), Number(kg) || 0));
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const tidy = (s) => cap(String(s ?? "").replace(/\.?\s*Unlocks [^.]+\.?$/, "").replace(/\.$/, "").trim())
  .replace(/^About (?=\d)/, "Know about ").replace(/^(\d+) logged sessions$/, "$1 sessions, logged here");

// The test for rank r as separate things to do.
export function testWords(ladder, r) {
  const own = TESTS[ladder?.id]?.ranks?.[r];
  if (own) return [].concat(own);
  return String(ladder?.ranks?.[r] ?? "").split(/;\s*/).map(tidy).filter(Boolean);
}
export const testHow = (ladder) => TESTS[ladder?.id]?.how ?? null;
// One line for a rank: the ladder on the skill's page.
export const rankLine = (ladder, r, kg = 0) => testWords(ladder, r).map((x) => forYou(x, kg)).join("; ");

// The number a test takes, for skills with one (game/assess.js).
// alt: there's another way to pass ("…, or 1 with half your weight added"), so a lower number doesn't stop you.
export function needOf(id, r) {
  const a = ASSESS[id];
  if (!a || a.at[r] == null) return null;
  const words = [].concat(TESTS[id]?.ranks?.[r] ?? "")[0];
  return { kind: a.lower ? "max" : "min", value: a.at[r], unit: a.unit, ...(/, or /.test(words) ? { alt: true } : {}) };
}
export const meetsNeed = (need, v) => (need.kind === "max" ? v <= need.value : v >= need.value);
// Your best so far: what you typed in, or what the camera counted. { value, ok } or null.
const CAM = { pushups: "pushup", pullups: "pullup", dips: "dips" };
export function bestFor(id, need, player) {
  if (!need) return null;
  const said = Number(player?.maxes?.[id]) || 0;
  const seen = need.unit === "reps" ? Number(player?.camMax?.[CAM[id]]?.n) || 0 : 0;
  const value = need.kind === "max" ? said : Math.max(said, seen);
  return value > 0 ? { value, ok: meetsNeed(need, value) } : null;
}

// Parts the app counts by itself: "24 logged sessions", "Trained 8 times", "10 hours practised".
export function autoPart(text, entry) {
  const s = text.match(/^(\d+) sessions, logged here$/i) ?? text.match(/^Trained (\d+) times$/i);
  if (s) return { unit: "sessions", need: Number(s[1]), have: Math.max(0, Number(entry?.sessions) || 0) };
  const h = text.match(/^(\d+) hours(?: practised)?$/i);
  if (h) return { unit: "hours", need: Number(h[1]), have: Math.floor((Number(entry?.minutes) || 0) / 60) };
  return null;
}

// The main test for rank r: one part ("main"), or several ("main.0", "main.1", …).
export function mainParts(ladder, r, entry = null) {
  const words = testWords(ladder, r);
  return words.map((text, k) => {
    const auto = autoPart(text, entry);
    const need = k === 0 ? needOf(ladder.id, r) : null; // the number belongs to the first ("60 seconds free")
    return { key: words.length > 1 ? `main.${k}` : "main", text, main: true, ...(need ? { need } : {}), ...(auto ? { auto, done: auto.have >= auto.need } : {}) };
  });
}
export const cleanItem = tidy;

// ---- results ----
const MINUTES = new Set(["min5k", "plankMin"]);
// What you type → a number in the test's own unit: "27:30" → 27.5 minutes, "1:25" → 85 seconds, "12,4" → 12.4.
export function readResult(text, unit) {
  const s = String(text ?? "").trim().replace(",", ".");
  const m = s.match(/^(\d{1,3}):(\d{1,2})$/);
  if (m) return MINUTES.has(unit) ? Math.round((Number(m[1]) + Number(m[2]) / 60) * 1000) / 1000 : Number(m[1]) * 60 + Number(m[2]);
  const n = Number(s);
  return s && Number.isFinite(n) && n >= 0 ? n : null;
}
const clock = (sec) => `${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, "0")}`;
const trim = (n) => String(Math.round(n * 10) / 10);
// The other way round: 27.5 → "27:30", 85 → "1:25", 41 → "41".
export function showResult(v, unit) {
  const n = Number(v);
  if (!Number.isFinite(n)) return "";
  if (MINUTES.has(unit)) return clock(Math.round(n * 60));
  if (unit === "sec100swim" || unit === "secCube" || ((unit === "sec" || unit === "secClosed") && n >= 60)) return n >= 60 ? clock(n) : `${trim(n)} s`;
  if (["sec", "secClosed", "sec100", "bolt"].includes(unit)) return `${trim(n)} s`;
  if (unit === "kg") return `${trim(n)} kg`;
  if (unit === "wpm") return `${trim(n)} wpm`;
  if (unit === "vgrade") return `V${trim(n)}`;
  if (unit === "rating") return Math.round(n).toLocaleString("en");
  return trim(n);
}
// The better of two results.
export const betterResult = (need, a, b) => (a == null || !(a > 0) ? b : need.kind === "max" ? Math.min(a, b) : Math.max(a, b));
