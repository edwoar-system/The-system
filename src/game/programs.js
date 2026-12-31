// Programs: structured quests that build week by week. Each session is one of your main quests on the days
// it's due. A missed session waits: the program only moves on when you do it.
// You can follow up to MAX_PROGRAMS at once, and make your own from a simple formula.

export const MAX_PROGRAMS = 2;
export const PROGRAM_DONE_BONUS = 25; // coins when you finish a whole program

// A session: { title, detail, minutes, skill } (skill = the skill it trains, for ranks and muscles).
const strengthSessions = () => {
  const weeks = [
    { push: "Push-ups 4×10", pull: "Australian rows 4×10", legs: "Squats 4×15", core: "Hollow hold 3×20 s", skill: "Planche lean 4×10 s, tuck front lever 4×5 s" },
    { push: "Push-ups 4×12", pull: "Negative pull-ups 4×4 (5 s down)", legs: "Split squats 3×10 each", core: "Hanging knee raises 3×10", skill: "Planche lean 4×15 s, tuck front lever 4×7 s" },
    { push: "Diamond push-ups 4×8", pull: "Pull-ups 4×5", legs: "Bulgarian split squats 3×8 each", core: "L-sit tuck 4×10 s", skill: "Pseudo planche push-ups 3×6, tuck front lever 4×10 s" },
    { push: "Diamond push-ups 4×10", pull: "Pull-ups 4×6", legs: "Assisted pistol squats 3×5 each", core: "Hanging leg raises 3×8", skill: "Tuck planche 5×5 s, tuck front lever 5×10 s" },
    { push: "Pseudo planche push-ups 4×8", pull: "Pull-ups 5×6", legs: "Pistol squat negatives 3×5 each", core: "L-sit 4×10 s", skill: "Tuck planche 5×8 s, advanced tuck front lever 4×5 s" },
    { push: "Archer push-ups 4×5 each", pull: "Archer pull-up negatives 4×3 each", legs: "Pistol squats 3×3 each", core: "Dragon flag negatives 3×4", skill: "Tuck planche 5×10 s, advanced tuck front lever 5×6 s" },
  ];
  const out = [];
  weeks.forEach((w, i) => {
    out.push({ title: `Push and core (week ${i + 1})`, detail: `${w.push}, then ${w.core}. 90 s rest between sets.`, minutes: 25, skill: "pushups", why: "Chest, shoulders and triceps grow when the push gets a little harder each week; a strong core links them, so every other move gets easier." });
    out.push({ title: `Pull and legs (week ${i + 1})`, detail: `${w.pull}, then ${w.legs}. 90 s rest between sets.`, minutes: 30, skill: "pullups", why: "Pulling balances all the pushing (healthier shoulders, better posture), and legs hold half your muscle: skipping them caps your strength." });
    out.push({ title: `Skills (week ${i + 1})`, detail: `${w.skill}. Rest 2 min between holds; stop before your form breaks.`, minutes: 25, skill: "handstand", why: "Planche and front lever are mostly about tendons and body tension. Short, perfect holds train them; tired, sloppy ones don't." });
  });
  return out;
};

const meditationSessions = () => {
  const weeks = [
    { min: 5, how: "Breath: count each out-breath from 1 to 10, then start again. Lost count? Back to 1, no judging." },
    { min: 10, how: "Body scan: move your attention slowly from your toes to your head. Notice, don't change." },
    { min: 15, how: "Noting: when something pulls you away, label it softly (\"thinking\", \"hearing\", \"itching\") and come back to the breath." },
    { min: 20, how: "Open awareness: don't focus on anything. Let sounds, thoughts and feelings come and go." },
  ];
  return weeks.flatMap((w, i) => Array.from({ length: 7 }, (_, d) => ({
    title: `Meditate ${w.min} min (week ${i + 1}, day ${d + 1})`, detail: w.how, minutes: w.min, skill: "meditation",
    why: "Every time you notice you drifted and come back, that's one rep for your attention. The drifting isn't failing; it's the exercise.",
  })));
};

const stretchSessions = () => {
  const focus = [
    ["Hips", "Pigeon pose, frog stretch, deep squat hold"],
    ["Hamstrings", "Standing forward fold, seated pike, single-leg stretch"],
    ["Shoulders", "Doorway chest stretch, thread the needle, wall slides"],
    ["Splits", "Low lunge, half splits, side lunge holds"],
    ["Full body", "Cat-cow, world's greatest stretch, child's pose"],
  ];
  return Array.from({ length: 30 }, (_, i) => {
    const [area, moves] = focus[i % focus.length];
    const min = 10 + Math.floor(i / 10) * 5;
    const hold = 30 + Math.floor(i / 10) * 15;
    return { title: `Stretch: ${area.toLowerCase()} (day ${i + 1})`, detail: `${moves}. Hold each ${hold} s, both sides, breathe out into it. Never stretch into pain.`, minutes: min, skill: "stretch",
      why: "Flexibility comes from your nervous system learning a position is safe. Daily, calm holds teach it faster than one long painful session." };
  });
};

const snowboardSessions = () => {
  const weeks = [
    { legs: "Squats 3×15, wall sit 3×45 s", balance: "Single-leg stand 3×45 s each, eyes closed for the last 10 s", jump: "Squat jumps 3×8, soft landings" },
    { legs: "Jump squats 3×10, lateral lunges 3×10 each", balance: "Balance board or a pillow: 4×45 s in snowboard stance", jump: "180° jumps 3×6 each way, land in stance" },
    { legs: "Bulgarian split squats 3×10 each, wall sit 3×60 s", balance: "Single-leg squats on a pillow 3×8 each", jump: "Box or stair jumps 4×6, ollie pops on the spot 3×10" },
    { legs: "Skater jumps 4×12, squat holds 3×60 s", balance: "Balance board with knee bends 4×60 s", jump: "360° jump attempts 3×4 each way, tuck jumps 3×8" },
    { legs: "Pistol squat practice 3×5 each, jump squats 4×10", balance: "Board stance on the balance board, rotate upper body 4×60 s", jump: "Ollie to 180 3×6, butter balance (nose and tail) 3×30 s" },
  ];
  const out = [];
  weeks.forEach((w, i) => {
    out.push({ title: `Snowboard legs (week ${i + 1})`, detail: `${w.legs}. Then core: Russian twists 3×20, side plank 3×30 s each.`, minutes: 25, skill: "pistol",
      why: "Riding is one long half-squat. Strong quads and glutes keep your stance low and stop the burn after three runs; the core turns the board from your hips." });
    out.push({ title: `Snowboard balance (week ${i + 1})`, detail: w.balance, minutes: 15, skill: "balance",
      why: "Edge control is lots of tiny corrections in your ankles, knees and hips. Training on something wobbly teaches them before you're on snow." });
    out.push({ title: `Snowboard jumps and tricks (week ${i + 1})`, detail: `${w.jump}. Warm up first; land soft, knees over toes.`, minutes: 20, skill: "balance",
      why: "Soft landings protect your knees, pops are the start of every ollie, and spinning on land teaches you where you are in the air." });
  });
  return out;
};

// Four things a phone takes over (Dec 31, from a reel Edward saved): staying on one task, finding your way,
// being bored and putting ideas in your own words. One of each a week, a bit longer as the weeks go.
const attentionSessions = () => {
  const weeks = [{ focus: 25, walk: 20, idle: 10, write: 20 }, { focus: 35, walk: 25, idle: 10, write: 25 }, { focus: 45, walk: 30, idle: 15, write: 30 }, { focus: 50, walk: 40, idle: 15, write: 30 }];
  return weeks.flatMap((w) => [
    { title: `Focus block: ${w.focus} min, one task`, detail: "Phone in another room. If something else pops into your head, write it on paper and carry on.", minutes: w.focus, skill: "deepwork",
      why: "After you switch tasks, part of your attention stays on the last thing. A block with no switching lets all of it land on one job." },
    { title: `Walk ${w.walk} min without maps`, detail: "No map or navigation: pick a place you half know and find the way yourself. The phone stays in your pocket in case you really get lost.", minutes: w.walk, skill: "walk",
      why: "Following turn-by-turn directions, you can arrive without ever picturing the way. Choosing it yourself makes you notice streets and landmarks." },
    { title: `Do nothing for ${w.idle} min`, detail: "Sit somewhere with no phone, music or book and let your mind go where it likes. Set a timer and put it out of reach.", minutes: w.idle, skill: "silent",
      why: "With nothing coming in, your mind wanders. That is often when a problem sorts itself out or an idea turns up." },
    { title: "Sum up a chapter by hand", detail: "Read it, close the book, write the main points on paper from memory. Then open it and mark what you missed.", minutes: w.write, skill: "study",
      why: "Pulling ideas out of your own head is one of the best ways to keep them, and the gaps show you what to read again." },
  ]);
};

export const PROGRAMS = {
  strength: { name: "Calisthenics strength", stat: "STR", perWeek: 3, weeks: 6, sub: "Push, pull, legs, core and planche and front lever basics. Harder every week.", sessions: strengthSessions(),
    why: "Muscles grow when the work gets a little harder over time (progressive overload). Three full-body sessions a week, each a step up from the last, is the simplest way to get there with no gym. Six weeks is long enough to see it in the mirror and in your numbers.",
    tips: ["Leave 1–2 reps in the tank on most sets; only the last set goes close to failure.", "Sleep and protein do half the work: aim for 8 hours and some protein at every meal.", "Can't do a step yet? Do the previous week's version; the program waits."] },
  meditation: { name: "Meditation, 5 to 20 minutes", stat: "WIL", perWeek: 7, weeks: 4, sub: "A new technique every week: breath, body scan, noting, open awareness.", sessions: meditationSessions(),
    why: "Meditation trains attention: noticing where your mind went and bringing it back. That is the same skill you use to stay on a task, to calm down before a test, or to catch an impulse before you act on it. Starting at 5 minutes and adding a little each week makes it a habit before it feels like work.",
    tips: ["Same time and place every day, for example right after brushing your teeth.", "Sit up, eyes closed or soft on the floor. A timer, no music.", "A busy mind is not a bad session. Coming back is the whole point."] },
  stretch: { name: "30 days of mobility", stat: "AGI", perWeek: 7, weeks: 5, sub: "Hips, hamstrings, shoulders, splits. Longer holds every 10 days.", sessions: stretchSessions(),
    why: "Sitting all day tightens hips and hamstrings and rounds the shoulders. A short session every day works better than a long one once a week, because flexibility is your nervous system getting used to a position. After 30 days most people move noticeably freer and get fewer aches in training.",
    tips: ["Warm up first: 2 minutes of walking or jumping jacks.", "Breathe out slowly as you go deeper; never bounce.", "Mild stretch feeling: good. Sharp or joint pain: stop."] },
  snowboard: { name: "Snowboard prep", stat: "AGI", perWeek: 3, weeks: 5, sub: "Legs, balance, jumps and trick drills on land, before the season.", sessions: snowboardSessions(),
    why: "The first days on the board are hard on unprepared legs: burning quads, wobbly edges and sore knees from bad landings. Five weeks of legs, balance and jump work before you go means more runs per day, more control on your edges and fewer injuries, so you spend the trip learning instead of recovering.",
    tips: ["Do the sessions in your snowboard stance (regular or goofy) where you can.", "Land every jump soft and quiet, knees over your toes.", "Finish the program in the week before you leave, not on the trip."] },
  attention: { name: "Get your attention back", stat: "WIL", perWeek: 4, weeks: 4, sub: "A focus block, a walk without maps, doing nothing and a chapter by hand: one of each a week.", sessions: attentionSessions(),
    why: "A phone can fill every gap, pick your route and hold your notes, so those muscles get little work. These four give them something to do. Each one is small, and most get a bit longer as the four weeks go.",
    tips: ["Use a chapter you have to read for school anyway.", "Walk somewhere you feel safe, in daylight when you can.", "Feeling restless while doing nothing is normal. Stay until the timer goes."] },
};
export const PROGRAM_IDS = Object.keys(PROGRAMS);

// ---- Your own program: the formula ----
// From a start to a goal in a number of weeks, a few times a week. Each session is a bit more than the last
// (the steps are even, rounded to something sensible), so the last session is your goal.
export const UNITS = { min: { step: 1, perMin: 1 }, reps: { step: 1, perMin: 5 }, km: { step: 0.5, perMin: 1 / 6 }, pages: { step: 1, perMin: 1 } };
export function customSessions(c) {
  const total = Math.max(2, Math.min(84, (c.perWeek ?? 3) * (c.weeks ?? 4)));
  const u = UNITS[c.unit] ?? UNITS.min;
  return Array.from({ length: total }, (_, i) => {
    const raw = c.start + ((c.goal - c.start) * i) / (total - 1);
    const amount = Math.max(u.step, Math.round(raw / u.step) * u.step);
    const minutes = Math.max(5, Math.min(180, Math.round(amount / u.perMin)));
    return { title: `${c.name}: ${amount} ${c.unitLabel ?? c.unit}`, detail: c.how || null, minutes, skill: c.skill ?? null, amount };
  });
}

// Program by id: built in ones, or yours ("my...").
export function programById(id, player) {
  if (PROGRAMS[id]) return PROGRAMS[id];
  const c = (player?.customPrograms ?? []).find((x) => x.id === id);
  return c ? { name: c.name, stat: c.stat, perWeek: c.perWeek, weeks: c.weeks, sub: null, sessions: customSessions(c), custom: true } : null;
}

// programs on the player: { [id]: { started, done, lastDone, week: { n, count } } } (done = sessions finished).
const weekKey = (dateKey) => { const d = new Date(`${dateKey}T12:00:00`); const mon = new Date(d); mon.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return mon.toISOString().slice(0, 10); };

// Sessions due today: one per active program, unless done today, finished, or this week's sessions are done.
export function dueSessions(player, dateKey) {
  return Object.entries(player?.programs ?? {}).map(([id, st]) => {
    const p = programById(id, player);
    if (!p || st.paused) return null;
    if (st.done >= p.sessions.length) return null;
    if (st.lastDone === dateKey) return null;
    const thisWeek = st.week?.key === weekKey(dateKey) ? st.week.count : 0;
    if (thisWeek >= p.perWeek) return null;
    return `p:${id}:${st.done}`;
  }).filter(Boolean);
}
export { weekKey };

// A program session as a quest: "p:<program>:<session index>".
export function programQuest(id, player) {
  const [, pid, n] = id.split(":");
  const p = programById(pid, player);
  const s = p?.sessions?.[Number(n)];
  if (!s) return null;
  return {
    id, skill: s.skill, stat: p.stat, type: "program", difficulty: "normal", minutes: s.minutes,
    title: s.title, counts: s.detail, program: pid, session: Number(n), of: p.sessions.length,
  };
}
