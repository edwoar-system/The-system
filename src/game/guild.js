import { SCHOOLS, philoSchoolsOf } from "./philo";
import { GYM_TIER_BANDS, TIERS } from "./tiers";

// The guild: extra quests you request yourself. Stat -> skill -> quest.
// Content follows "The System — Quest catalog v0.1" (tier I, ranks F–D). Harder tiers live in tiers.js.

// [id, name, quest, what counts, minutes, difficulty, type]
const RAW = {
  STR: [
    ["gym", "Gym", "Pick a session and how long", "", 60, "hard", "gym", "gym"],
    ["pushups", "Push-ups", "3 sets of 50% of your max", "Full range, chest to a fist from the floor. 90 s rest between sets.", 20, "hard", "workout"],
    ["pullups", "Pull-ups", "3 sets, band-assisted or negatives", "Chin over the bar, arms straight at the bottom.", 20, "hard", "workout"],
    ["boulder", "Bouldering", "Climbing session, about 2 hours", "Warm up 15 min on easy problems first. Rest 3 min between hard tries. Fall feet first and roll back onto the mat. Stop the moment a finger or shoulder hurts.", 120, "hard", "climb"],
    ["fingers", "Finger strength", "6 hangs of 10 s on a big edge", "Straight arms, no jumping on. 2 min rest.", 15, "hard", "climb"],
    ["toes", "Toe and foot strength", "10 min towel curls and toe raises", "Barefoot, slow and controlled.", 10, "easy", "mobility"],
    ["pistol", "Pistol squats", "3 sets of assisted pistols per leg", "Hold a door frame or sit down to a box.", 15, "hard", "workout"],
    ["iso", "Isometrics", "Wall sit, plank, dead hang: 3 rounds", "30–60 s per hold, no shaking out early.", 15, "normal", "workout"],
    ["core", "Core and abs", "15 min hollow hold, leg raises, side plank", "Slow reps, lower back on the floor.", 15, "normal", "workout"],
    ["grip", "Grip", "5 farmer carries or dead hangs", "Hold until your grip fails.", 10, "normal", "workout"],
    ["dips", "Dips", "3 sets of 50% of your max", "Shoulders below elbows at the bottom.", 15, "hard", "workout"],
    ["handstand", "Handstand", "10 min wall practice, 5 holds", "Stomach to the wall, body in a straight line.", 10, "normal", "skill"],
    ["planche", "Planche", "leans and tuck holds, 6 short holds", "Straight arms, shoulders past your hands, back rounded. Warm up your wrists first; stop before your form breaks.", 12, "hard", "skill"],
    ["frontlever", "Front lever", "tuck holds, 6 short holds", "Hang from a bar, arms straight, pull your body flat with knees tucked. Squeeze the bar down to your hips.", 12, "hard", "skill"],
    ["kettlebell", "Kettlebell", "15 min swings and goblet squats", "The hips drive the swing, not the arms. No kettlebell? A backpack filled with books works for both.", 15, "normal", "workout"],
  ],
  AGI: [
    ["running", "Running", "20–30 min easy, or 6 × 1 min fast", "Easy means you could still talk; fast means all-out. A tracking app is your proof.", 30, "normal", "cardio"],
    ["stretch", "Stretching", "15 min full-body routine", "Hold each stretch 30 s, both sides.", 15, "easy", "mobility"],
    ["skate", "Skateboarding", "30 min: practise one basic", "On the board, one basic at a time.", 30, "normal", "sport"],
    ["golf", "Golf", "Range session or 9 holes, at least an hour", "Travel time included. At the range: one club, one target, every shot on purpose.", 90, "normal", "sport"],
    ["martial", "Martial arts", "A class or 30 min of drills", "Judo, BJJ, karate, kickboxing, taekwondo: any style. Technique before power.", 60, "hard", "sport"],
    ["volleyball", "Volleyball", "An hour of practice or a game", "Beach or indoor. Passing, setting, serving.", 60, "normal", "sport"],
    ["tabletennis", "Table tennis", "30 min: drills or games", "Pick one stroke to improve each session.", 30, "easy", "sport"],
    ["othersport", "Other sports", "An hour of training or a match", "Rugby, handball, gymnastics, riding, any sport that isn't on the list. Log it by its name.", 60, "normal", "sport"],
    ["parkour", "Parkour", "30 min: vaults, landings and precision jumps", "Low and safe first. Land softly, roll if needed.", 30, "hard", "sport"],
    ["rowing", "Rowing", "20 min on a rowing machine or on water", "Legs, then back, then arms. Smooth, not jerky.", 20, "normal", "cardio"],
    ["rope", "Jump rope", "10 rounds of 1 min on, 30 s off", "Count rounds, not trips.", 15, "normal", "cardio"],
    ["balance", "Balance", "10 min single-leg and eyes-closed", "Both legs, equal time.", 10, "easy", "mobility"],
    ["sprints", "Sprints and jumps", "6 × 60 m sprints, full rest", "All-out effort, walk back.", 20, "hard", "cardio"],
    ["swim", "Swimming", "20 min or 500 m", "Actual laps, not floating around.", 20, "normal", "cardio"],
    ["cycle", "Cycling", "45 min ride", "Steady pace, no long stops. A tracking app is your proof.", 45, "normal", "cardio"],
    ["footwork", "Footwork", "10 min ladder or shadow footwork", "Light on your toes the whole time.", 10, "normal", "sport"],
    ["boxing", "Boxing", "3 rounds of 3 min shadowboxing", "Hands up, move between combos.", 15, "hard", "sport"],
    ["windsurf", "Windsurfing", "30 min on the water, or 30 min dryland", "Dryland (out of season): balance board, core and grip.", 30, "normal", "sport"],
    ["breakdance", "Breakdance", "20 min toprock and one footwork move", "To music, keep moving.", 20, "normal", "sport"],
    ["snowboard", "Snowboarding", "One session on the slope, or 30 min dryland", "Dryland (no snow): squats, balance board, ollie practice on carpet.", 30, "normal", "sport"],
    ["ski", "Skiing", "One session on the slope, or 30 min dryland", "Dryland (no snow): wall sits, lateral jumps, single-leg balance.", 30, "normal", "sport"],
    ["surf", "Surfing", "A surf session, or 20 min pop-up and paddle drills", "Dry pop-ups count: 30 clean ones, chest to feet in one move.", 30, "normal", "sport"],
    ["tennis", "Tennis", "45 min hitting, or 20 min wall practice", "Rallies with a plan: one stroke at a time.", 45, "normal", "sport"],
    ["football", "Football", "30 min ball work, or a match", "Touches, passing against a wall, keepy-ups.", 30, "normal", "sport"],
    ["hockey", "Hockey", "30 min stick work, or a training or match", "Field or ice. Dribbling, pushes and receiving, both sides of the stick.", 30, "normal", "sport"],
    ["basketball", "Basketball", "30 min shooting and handles", "Count your makes; both hands for the handles.", 30, "normal", "sport"],
    ["yoga", "Yoga", "20 min flow", "Follow the breath; hold each pose 5 breaths.", 20, "easy", "mobility"],
    ["dance", "Dancing", "20 min dancing to music", "Any style. Keep moving for the whole song, then the next one.", 20, "normal", "sport"],
    ["hike", "Hiking", "A hike of 2 hours or more", "Trails, hills or a long route on foot. Bring water.", 120, "normal", "cardio"],
    ["juggling", "Juggling", "15 min with 3 balls", "Count catches in a row; drops start a new count.", 15, "easy", "skill"],
  ],
  VIT: [
    ["tidy", "Tidy your room", "15 minutes", "Everything off the floor and the desk clear.", 15, "easy", "chores"],
    ["sleep", "Sleep", "In bed, phone away by your bedtime", "Phone out of reach by the time you set.", 10, "normal", "sleep"],
    ["water", "Water and food", "2.5 L water, vegetables with two meals", "Keep count as you go.", 5, "easy", "health"],
    ["walk", "Walk", "30 min outside", "Outside, at a normal pace.", 30, "easy", "walk"],
    ["cook", "Cook a meal", "One real meal from scratch", "You cook it yourself.", 30, "normal", "health"],
    ["light", "Morning light", "10 min outside after waking", "Within an hour of waking up.", 10, "easy", "health"],
    ["coldshower", "Cold shower", "Finish with 30–60 s cold", "Fully cold, calm breathing.", 5, "normal", "cold"],
    ["zone2", "Zone 2 cardio", "30 min at talking pace", "You can still hold a conversation.", 30, "normal", "cardio"],
    ["posture", "Posture break", "5 min mobility, 3 times today", "Every two hours of sitting.", 15, "easy", "mobility"],
    ["chores", "Chores", "20 min of housework", "Dishes, laundry, vacuuming, the bathroom: whatever the home needs.", 20, "easy", "chores"],
    ["outside", "Time outside", "30 min outside, phone away", "Sitting, reading or just being outdoors counts. Not on your phone.", 30, "easy", "health"],
    ["garden", "Plants and garden", "20 min with your plants or garden", "Watering, repotting, weeding or planting.", 20, "easy", "chores"],
    ["winddown", "Wind-down", "Screens off 30 min before bed", "Read or stretch instead.", 30, "normal", "sleep"],
  ],
  INT: [
    ["study", "Studying", "45 min block (or 18 questions)", "Phone sealed for the whole block.", 45, "normal", "study"],
    ["reading", "Reading", "20 min", "A book, not a screen feed.", 20, "normal", "reading"],
    ["chess", "Chess", "15 puzzles", "Solve, then check why the answer works.", 20, "normal", "chess"],
    ["japanese", "Japanese", "Learn the next 10 kana (Learn tab, Japanese)", "Read them, write them, then pass the quick test.", 15, "easy", "language"],
    ["latin", "Latin", "20 min: one passage or 15 words", "Translate it yourself first.", 20, "normal", "language"],
    ["russian", "Russian", "Learn the next set (Learn tab, Russian)", "The alphabet first, then words, phrases and grammar. Say each one out loud.", 15, "easy", "language"],
    ["spanish", "Spanish", "Learn the next set of words (Learn tab, Spanish)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["french", "French", "Learn the next set of words (Learn tab, French)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["german", "German", "Learn the next set of words (Learn tab, German)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["italian", "Italian", "Learn the next set of words (Learn tab, Italian)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["portuguese", "Portuguese", "Learn the next set of words (Learn tab, Portuguese)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["swedish", "Swedish", "Learn the next set of words (Learn tab, Swedish)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["norwegian", "Norwegian", "Learn the next set of words (Learn tab, Norwegian)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["danish", "Danish", "Learn the next set of words (Learn tab, Danish)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["dutch", "Dutch", "Learn the next set of words (Learn tab, Dutch)", "Learn them, write them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["polish", "Polish", "Learn the next set of words (Learn tab, Polish)", "Learn them, then pass the quick test. Say each one out loud; Polish is spelled the way it sounds.", 15, "easy", "language"],
    ["turkish", "Turkish", "Learn the next set of words (Learn tab, Turkish)", "Learn them, then pass the quick test. Say each one out loud.", 15, "easy", "language"],
    ["greek", "Greek", "Learn the next set (Learn tab, Greek)", "The alphabet first, then words. Read every word in Greek letters, out loud.", 15, "easy", "language"],
    ["arabic", "Arabic", "Learn the next set (Learn tab, Arabic)", "The alphabet first (right to left), then words. Say each one out loud.", 15, "easy", "language"],
    ["korean", "Korean", "Learn the next set (Learn tab, Korean)", "Hangul first, then words. Write it in Hangul, not in letters.", 15, "easy", "language"],
    ["mandarin", "Mandarin Chinese", "Learn the next set of words (Learn tab, Mandarin)", "Say every word with its tone, out loud.", 15, "easy", "language"],
    ["typing", "Typing", "10 min touch-typing practice", "Eyes on the screen, not the keys.", 10, "easy", "study"],
    ["cube", "Rubik's cube", "15 min: solves or one new algorithm", "Time your solves; drill one algorithm.", 15, "easy", "study"],
    ["maths", "Maths practice", "10 problems at your level", "Check every answer.", 20, "normal", "study"],
    ["coding", "Coding", "30 min building something", "Your own project, not a tutorial video.", 30, "normal", "create"],
    ["writing", "Writing", "300 words", "An essay idea, a story or a letter.", 20, "normal", "create"],
    ["poetry", "Poems & quotes", "one short poem, or 3 quotes of your own", "Start from one thing you saw or felt today. No rhyme needed: cut every word that isn't pulling its weight. A quote is one true sentence you'd put on a wall.", 15, "normal", "create"],
    ["memory", "Memory", "10 min: the next set of Memory techniques, or learn a list by heart", "Use the memory palace; say it back without looking.", 15, "normal", "study"],
    ["newwords", "New words", "Learn today's word and use it once", "Read the word and how it's used, write two sentences of your own, then use it today: in a conversation, a message or your journal.", 10, "easy", "study"],
    ["morse", "Morse code", "10 min: the next set of Morse code", "Say the letters out loud as dit and dah. Decode a word at the end.", 10, "easy", "language"],
    ["music", "Music", "20 min instrument or theory", "Practise, don't just play what you know.", 20, "normal", "create"],
    ["sheetmusic", "Reading music", "10 min: the next set of Reading music", "Notes on the staff, rhythm, keys. Or read along with a simple score.", 10, "normal", "create"],
    ["crafts", "Crafts and drawing", "30 min making something", "With your hands, start to finish.", 30, "easy", "create"],
    ["photo", "Photography", "20 min: 10 photos with one idea", "Pick one idea (light, lines, people) and keep your best 3.", 20, "easy", "create"],
    ["firstaid", "First aid", "15 min: the next set of First aid, or practise one skill", "CPR, the recovery position, bleeding, burns. A real course counts too.", 15, "normal", "study"],
    ["medicine", "Medicine", "15 min: the next set of Medicine basics", "Word parts, the body, how it works. One set in the course, or a chapter of an anatomy or physiology book.", 15, "normal", "study"],
    ["docu", "Documentary or lecture", "One episode + 3 lines of notes", "Write down what you learned.", 30, "easy", "reading"],
  ],
  WIL: [
    ["meditation", "Meditation", "10 min, breath focus", "Sitting still with a timer.", 10, "hard", "mind"],
    ["philosophy", "Philosophy", "Read the next page of a path (Learn tab) or a school", "Then answer its question in one honest line.", 20, "normal", "philosophy", "philo"],
    ["deepwork", "Deep work", "50 min on one hard task, nothing else", "Phone away (or a lock-in), one tab, one task. Then a 10-min break.", 50, "hard", "study"],
    ["nophone", "No-phone hour", "First hour after waking", "The phone stays away until the hour is over.", 15, "hard", "mind"],
    ["journal", "Journal", "3 lines about today", "Honest, not pretty.", 10, "easy", "journal"],
    ["breath", "Breathwork", "10 min box breathing", "4 in, 4 hold, 4 out, 4 hold.", 10, "normal", "mind"],
    ["hardfirst", "Hardest task first", "Do the task you avoid, first", "Before anything else today.", 20, "hard", "mind"],
    ["silent", "Silent hour", "One hour without music or talking", "No podcasts either.", 15, "normal", "mind"],
    ["cold", "Cold exposure", "2 min cold water, calm breathing", "Slow breaths the whole time.", 5, "hard", "cold"],
    ["craving", "Delay a craving", "Wait 30 min before giving in", "Start the timer when the craving starts.", 10, "normal", "mind"],
    ["money", "Money admin", "15 min: check your spending or plan a budget", "Look at what went out this week and write down one change.", 15, "normal", "chores"],
    ["gratitude", "Gratitude", "Write down 3 specific things", "Specific, not just \"my family\".", 5, "easy", "journal"],
  ],
  CHA: [
    ["reachout", "Reach out", "Call or meet someone, 20 min+", "A real conversation, not texting.", 20, "normal", "social"],
    ["kindness", "Kindness", "Something kind, unasked, or 3 real compliments", "For someone else, without being asked. Compliments: specific and said out loud.", 10, "normal", "social"],
    ["conversation", "Conversation", "Start a conversation with someone new", "At least a few minutes, face to face.", 10, "hard", "social"],
    ["compliment", "Compliment", "One honest, specific compliment", "Something real, said out loud.", 5, "easy", "social"],
    ["helphome", "Help at home", "A chore nobody asked for", "Done before anyone asks.", 15, "easy", "chores"],
    ["thanks", "Thank-you message", "A real thank-you to someone", "At least three sentences.", 10, "easy", "social"],
    ["debate", "Debating", "Prepare or practise one argument and its rebuttal", "Argue a side for 2 minutes, then answer the best counter-argument.", 20, "hard", "social"],
    ["speaking", "Public speaking", "Practise a 2-min talk out loud", "Out loud or recorded.", 15, "hard", "social"],
    ["plan", "Plan something", "Organise an activity with friends", "A date, a place and people invited.", 15, "normal", "social"],
    ["volunteer", "Volunteering", "An hour helping out", "Unpaid, for a cause or someone who needs it.", 60, "normal", "social"],
    ["listen", "Listen", "A conversation where you mostly listen", "Ask, don't steer.", 15, "normal", "social"],
  ],
};

// Skills you have to go somewhere for (or need gear for): never handed out on their own as a daily quest.
// You request them, or plan them on fixed days (weekly plan).
export const OUTING = new Set(["gym", "boulder", "golf", "swim", "ski", "snowboard", "surf", "windsurf", "tennis", "kettlebell", "hike", "volunteer", "martial", "volleyball", "hockey"]);

// Every list a player browses is A to Z, so a skill is easy to find.
export const byName = (a, b) => String(a?.name ?? "").localeCompare(String(b?.name ?? ""), "en", { sensitivity: "base" });
export const GUILD = Object.fromEntries(
  Object.entries(RAW).map(([stat, list]) => [
    stat,
    list.map(([id, name, quest, counts, minutes, difficulty, type, kind]) => ({ id, stat, name, quest, counts, minutes, difficulty, type, kind: kind ?? "simple" })).sort(byName),
  ])
);
export const skillById = Object.fromEntries(Object.values(GUILD).flat().map((s) => [s.id, s]));

export const GYM_SESSIONS = [
  { name: "Push day", plan: "Chest, shoulders, triceps: bench press or dips first." },
  { name: "Pull day", plan: "Back and biceps: rows or pull-ups first." },
  { name: "Leg day", plan: "Squats or deadlifts first, then lunges and calves." },
  { name: "Full body", plan: "One squat, one push, one pull, one hinge, then core." },
  { name: "Upper / lower", plan: "Alternate: today the next one in line." },
];
export const GYM_LENGTHS = [45, 60, 90];
export const GYM_BAND = "4 exercises × 3 sets.";
export const GYM_COUNTS = "Training time including warm-up, at least 4 exercises, no long phone breaks.";

// Philosophy reading paths: [title, source, intro, question], built from the full lessons in game/philo.
export const PHILOSOPHY = SCHOOLS.map((sc) => ({ id: sc.id, name: sc.name, who: sc.who, readings: sc.lessons.map((l) => [l.title, l.source, l.intro, l.question]) }));
const schoolById = Object.fromEntries(PHILOSOPHY.map((p) => [p.id, p]));

// Quest ids: "g:<skill>[:<tier>]", "g:gym:<session>:<minutes>[:<tier>]", "g:philo:<school>:<reading index>". Tier 0–2.
export function guildQuest(id) {
  const parts = id.split(":");
  if (parts[0] !== "g") return null;
  if (parts[1] === "gym") {
    const s = GYM_SESSIONS[Number(parts[2])];
    const minutes = Number(parts[3]);
    const tier = Number(parts[4] ?? 0);
    if (!s || !minutes || !GYM_TIER_BANDS[tier]) return null;
    return { id, skill: "gym", session: Number(parts[2]), stat: "STR", type: "gym", difficulty: "hard", minutes, tier, title: `Gym: ${s.name}, ${minutes} min`, counts: `${GYM_TIER_BANDS[tier]} ${s.plan} ${GYM_COUNTS}` };
  }
  if (parts[1] === "philo") {
    const p = schoolById[parts[2]];
    const n = Number(parts[3]);
    const r = p?.readings[n];
    if (!r) return null;
    return { id, skill: "philosophy", school: p.id, reading: n, stat: "WIL", type: "philosophy", difficulty: "normal", minutes: 20, title: `${p.name}: ${r[0]}`, counts: r[1] };
  }
  const s = skillById[parts[1]];
  if (!s || s.kind !== "simple") return null;
  const tier = Number(parts[2] ?? 0);
  if (tier === 0) return { id, skill: s.id, stat: s.stat, type: s.type, difficulty: s.difficulty, minutes: s.minutes, tier, title: `${s.name}: ${s.quest}`, counts: s.counts };
  const tq = TIERS[s.id]?.[tier - 1];
  if (!tq) return null;
  return { id, skill: s.id, stat: s.stat, type: s.type, difficulty: tq[2], minutes: tq[1], tier, title: `${s.name}: ${tq[0]}`, counts: s.counts };
}

// The next philosophy lesson you haven't read, for the board: from the schools you picked (else any), another school
// each day. null = you've read them all. (Ticking Philosophy used to lead to no quest at all.)
export function nextPhilo(player, day = 0) {
  const mine = philoSchoolsOf(player?.profile?.schools ?? []);
  const unread = (list) => list.map((p) => ({ id: p.id, n: p.readings.findIndex((_, i) => i >= (player?.philosophy?.[p.id] ?? 0) && !(player?.philoRead?.[p.id] ?? []).includes(i)) })).filter((x) => x.n >= 0);
  const own = unread(PHILOSOPHY.filter((p) => mine.includes(p.id)));
  const pool = own.length ? own : unread(PHILOSOPHY);
  const x = pool.length ? pool[day % pool.length] : null;
  return x ? guildQuest(`g:philo:${x.id}:${x.n}`) : null;
}

// Something you go out for (bouldering, swimming, the gym) isn't a daily quest, but ticking it has to lead somewhere. Not
// planned on a weekday, and not done for a week: the one you haven't done for longest is there as one extra quest.
export const OUTING_AGAIN = 7;
export function outingDue(player, liked, day) {
  const last = (s) => { const d = player?.skills?.[s]?.days; return d?.length ? d[d.length - 1] : -Infinity; };
  const open = [...liked].filter((s) => OUTING.has(s) && !player?.weekPlan?.[s]?.days?.length && !(s === "gym" && player?.gym?.days?.length) && day - last(s) >= OUTING_AGAIN);
  // Done one of them this week already: no second one on top.
  if (!open.length || [...liked].some((s) => OUTING.has(s) && day - last(s) < OUTING_AGAIN)) return null;
  const s = open.sort((x, y) => last(x) - last(y))[0];
  return s === "gym" ? "g:gym:3:45" : `g:${s}`;
}

// Your own way for a skill (profile.skillPrefs[skill], set on its skill page): what exactly you want to learn,
// your limits (an injury, little time), a maximum length, and for distance skills a distance range.
export const DISTANCE = { running: { pace: 6, verb: "Run" }, walk: { pace: 12, verb: "Walk" }, cycle: { pace: 3, verb: "Cycle" } };
export function withPrefs(q, profile) {
  const pr = q?.skill ? profile?.skillPrefs?.[q.skill] : null;
  if (!pr) return q;
  const out = { ...q, focus: pr.focus || null, limit: pr.limit || null, method: pr.method || null, ownMethod: pr.ownMethod || null };
  const dist = DISTANCE[q.skill];
  if (dist && pr.km?.length === 2) {
    const [lo, hi] = pr.km;
    out.title = `${skillById[q.skill]?.name ?? q.skill}: ${dist.verb.toLowerCase()} ${lo}–${hi} km at an easy pace`;
    out.minutes = Math.round(hi * dist.pace);
  }
  if (pr.maxMin && out.minutes > pr.maxMin) out.minutes = pr.maxMin;
  return out;
}

// Three suggestions: skills you haven't trained for the longest first, shuffled by the reroll seed.
// liked: skills from your interests come first.
// tiredSkill(id): true when the skill's main muscles are still tired; those go last.
export function suggestSkills(stat, lastDoneBySkill = {}, seed = 0, liked = null, tiredSkill = null) {
  let t = (seed + 1) * 2654435761 + stat.charCodeAt(0);
  const r = () => { t = (t + 0x6d2b79f5) | 0; let x = Math.imul(t ^ (t >>> 15), 1 | t); x ^= x + Math.imul(x ^ (x >>> 7), 61 | x); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
  return GUILD[stat]
    .map((s) => ({ s, k: (tiredSkill?.(s.id) ? "1" : "0") + (liked?.has(s.id) ? "0" : "1") + (lastDoneBySkill[s.id] ?? "") + String(r()).slice(1, 6) }))
    .sort((a, b) => (a.k < b.k ? -1 : 1))
    .slice(0, 3)
    .map((x) => x.s);
}
