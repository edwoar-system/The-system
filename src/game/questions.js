// Question of the day (Dec 26–27, Edward: "daily questions to think about and write about… like the bad faith of
// that existentialist, and the two buckets of what you can and can't control"). Two kinds, taking turns:
//   - exercises: a tool from philosophy you run on your own day, in a few short steps;
//   - open questions: one question you think about and write a few honest lines on.
// Our own wording; the thinker is named for where the idea comes from (Sartre and Camus: ideas only, no quotes).
// Answers live in players/{uid}/thoughts/{date} (lib/thoughts.js), "Your thoughts" reads them back.

export const EXERCISES = [
  {
    id: "buckets", name: "Two buckets", who: "Epictetus", school: "stoicism",
    idea: "Some things are up to you, most aren't. Worry usually comes from mixing them up.",
    steps: [
      { id: "what", q: "What's on your mind right now?" },
      { id: "mine", label: "Up to me", q: "What in this can you choose, say or do?", bucket: 1 },
      { id: "not", label: "Not up to me", q: "What isn't yours to control? Let it go.", bucket: 2 },
      { id: "do", q: "One thing from the first bucket you'll do today:" },
    ],
  },
  {
    id: "badfaith", name: "Bad faith check", who: "Sartre", school: "absurdism",
    idea: "Bad faith is lying to yourself that you have no choice. You almost always have one, even when every option is hard.",
    steps: [
      { id: "where", q: "Where did you tell yourself \"I had no choice\" or \"that's just how I am\" lately?" },
      { id: "choice", q: "What choice did you actually have there?" },
      { id: "now", q: "What do you choose now, knowing it's your choice?" },
    ],
  },
  {
    id: "again", name: "Live it again", who: "Nietzsche", school: "absurdism",
    idea: "Imagine you had to live this day again, exactly the same, over and over. Would you be glad or would you dread it?",
    steps: [
      { id: "glad", q: "What part of today would you be glad to live again?" },
      { id: "change", q: "What would you change so you could say yes to all of it?" },
    ],
  },
  {
    id: "above", name: "The view from above", who: "Marcus Aurelius", school: "stoicism",
    idea: "Zoom out: your room, your street, the city, the country, the planet. Problems change size when you see them from far away.",
    steps: [
      { id: "what", q: "What's bothering you today?" },
      { id: "far", q: "See it from very high up. How big is it from there?" },
      { id: "left", q: "What still matters after that?" },
    ],
  },
  {
    id: "worst", name: "The worst case, ahead of time", who: "Seneca", school: "stoicism",
    idea: "Picture what could go wrong before it does. It takes away some of the fear, and you get to plan.",
    steps: [
      { id: "wrong", q: "What could go wrong tomorrow or this week?" },
      { id: "meet", q: "If it happens, how would the best version of you handle it?" },
      { id: "now", q: "What can you do now so it's less likely?" },
    ],
  },
  {
    id: "boulder", name: "Your boulder", who: "Camus", school: "absurdism",
    idea: "Sisyphus pushes the same rock up the same hill forever. Could he still be happy? Maybe the meaning is in the pushing, not the top.",
    steps: [
      { id: "same", q: "What do you do again and again, every day?" },
      { id: "good", q: "What could be good in doing it, not only in finishing it?" },
    ],
  },
  {
    id: "short", name: "Time is short", who: "Seneca", school: "stoicism",
    idea: "Life is long enough if you use it well, he wrote; most of it slips away on things we don't even care about.",
    steps: [
      { id: "stop", q: "What do you spend time on that you don't really want to?" },
      { id: "more", q: "What would you do more of if you took your time seriously?" },
    ],
  },
  {
    id: "know", name: "How do I know?", who: "Socrates", school: "socrates",
    idea: "He asked people what they were sure of, then how they knew. Most of what we believe has never been checked.",
    steps: [
      { id: "sure", q: "Write one thing you're sure about." },
      { id: "how", q: "How do you know? Where does it come from?" },
      { id: "change", q: "What would change your mind?" },
    ],
  },
  {
    id: "obstacle", name: "The obstacle is the way", who: "Marcus Aurelius", school: "stoicism",
    idea: "What stands in the way can become the way: the thing that blocks you can be the thing that trains you.",
    steps: [
      { id: "block", q: "What's in your way right now?" },
      { id: "train", q: "What could it train in you, if you let it?" },
    ],
  },
  {
    id: "wuwei", name: "Stop forcing it", who: "Laozi", school: "taoism",
    idea: "Water doesn't fight the rock, it goes around it, and in the end it shapes the rock.",
    steps: [
      { id: "push", q: "Where are you pushing too hard lately?" },
      { id: "less", q: "What would happen if you did less there, on purpose?" },
    ],
  },
  {
    id: "whose", name: "Whose life is it?", who: "Kierkegaard", school: "absurdism",
    idea: "It's easy to live the life others expect and never choose your own. He called that a quiet kind of despair.",
    steps: [
      { id: "others", q: "What do you do mostly because others expect it?" },
      { id: "own", q: "What would you do if nobody was watching or judging?" },
    ],
  },
  {
    id: "enough", name: "What is enough?", who: "Epicurus", school: "epicurus",
    idea: "Happiness needs less than we think: friends, freedom, time to think, simple food.",
    steps: [
      { id: "want", q: "What do you want right now that you think will make you happy?" },
      { id: "have", q: "What do you already have that you'd miss if it were gone?" },
    ],
  },
];

export const OPEN = [
  "What would you do differently if nobody would ever find out?",
  "Who are you on a day you achieve nothing?",
  "What are you avoiding right now, and why?",
  "What do you believe that you've never actually checked?",
  "What would you regret never trying?",
  "When did you last lose track of time? What were you doing?",
  "What do you want to be true about you in five years?",
  "Which opinion of yours would you defend even if everyone disagreed?",
  "What did you change your mind about this year?",
  "What does a good day look like for you, really?",
  "Who do you admire, and what exactly is it about them?",
  "What do you pretend not to care about?",
  "What would you do with a free week and no phone?",
  "What's the difference between what you want and what you think you should want?",
  "What are you grateful for that you never say out loud?",
  "What scares you that you'd still like to do?",
  "Who would you be without your phone?",
  "What do you keep doing even though you know it doesn't help?",
  "When are you most yourself?",
  "What would you tell yourself one year ago?",
  "What does \"enough\" mean to you?",
  "What do you want people to say about you when you're not in the room?",
  "What did something that went wrong teach you?",
  "Which habit would change your life most if you kept it for a year?",
  "What makes something meaningful for you?",
  "Where do you feel most at home?",
  "What's one thing you'd like to understand better about yourself?",
  "Who do you owe a message, a thank-you or a sorry?",
  "What is freedom for you: no rules, or your own rules?",
  "What are you chasing, and what will it give you when you get it?",
  "If you could keep only one part of your day, which would it be?",
  "What would you work on if nobody could ever see the result?",
  "What do you find beautiful that others walk past?",
  "What's the kindest thing you could do for yourself this week?",
  "If your life were a book, what would this chapter be called?",
  "What do you want to remember about this year?",
  "What would you do if you weren't afraid of looking stupid?",
  "What did you do today that the best version of you would also have done?",
];

export const openById = (id) => {
  const m = String(id ?? "").match(/^o(\d+)$/);
  return m && OPEN[Number(m[1])] ? { id, kind: "open", q: OPEN[Number(m[1])] } : null;
};
export const exerciseById = Object.fromEntries(EXERCISES.map((e) => [e.id, { ...e, kind: "exercise" }]));
export const questionById = (id) => exerciseById[id] ?? openById(id);
export const ALL_IDS = [...EXERCISES.map((e) => e.id), ...OPEN.map((_, i) => `o${i}`)];

const hash = (s) => { let h = 2166136261; for (const c of String(s)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const dayNo = (date) => Math.round(Date.parse(`${date}T12:00:00Z`) / 86400000) || 0;

// Today's question for this player: exercises and open questions take turns by day, the same all day, never one
// answered in the last 60 days while others are left. done = { id: "2026-12-27" } (thoughtsDone on the player).
export function questionOfDay(uid, date, done = {}) {
  const exercise = dayNo(date) % 2 === 0;
  const pool = exercise ? EXERCISES.map((e) => e.id) : OPEN.map((_, i) => `o${i}`);
  // Answered today doesn't count as recent: today's question stays today's question after you answer it.
  const recent = (id) => done?.[id] && done[id] !== date && dayNo(date) - dayNo(done[id]) < 60;
  const fresh = pool.filter((id) => !recent(id));
  const list = fresh.length ? fresh : pool;
  return questionById(list[hash(`${uid}:${date}`) % list.length]);
}

// The text fields of a question: steps for an exercise, one box for an open question.
export const stepsOf = (q) => (q?.kind === "exercise" ? q.steps : [{ id: "a", q: q?.q ?? "" }]);

// How long it took, roughly, from what was written: 5 to 20 minutes.
export function thinkMinutes(answers) {
  const chars = Object.values(answers ?? {}).join(" ").trim().length;
  return Math.max(5, Math.min(20, 5 + Math.round(chars / 120)));
}

// Written enough to count: something in every box, 40+ characters in all.
export function answered(q, answers) {
  const steps = stepsOf(q);
  const filled = steps.filter((s) => String(answers?.[s.id] ?? "").trim().length > 0).length;
  const chars = Object.values(answers ?? {}).join("").trim().length;
  return filled === steps.length && chars >= 40;
}

// thoughtsDone after answering: the newest 80 ids.
export function doneWith(done, id, date) {
  const next = { ...(done ?? {}), [id]: date };
  const keep = Object.entries(next).sort(([, a], [, b]) => (a < b ? 1 : -1)).slice(0, 80);
  return Object.fromEntries(keep);
}

// Learn search finds the page with these too.
export const THOUGHT_WORDS = ["question", "thought", "bucket", "control", "bad faith", "sartre", "epictetus", "reflect", "think about", "deep question", "daily question", "write about"];
