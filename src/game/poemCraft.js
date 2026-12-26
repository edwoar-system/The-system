// How to write a poem (Dec 26, Edward: "not necessarily to give an example, but help how to write a poem"): the
// coach in the poem writer (components/PoemWriter.js). Our own words, drawn from common craft advice (concrete
// images over abstract words, show don't name the feeling, cut filler, line breaks as pauses, a turn, end on an
// image). Pure data.

// The toolbox: one idea per card, each with something to try right now.
export const CRAFT = [
  { id: "moment", t: "Start from one real moment", x: "Not a big theme like love or time. One moment you were there for: a bus stop at 8:05, your hands on a cold railing.", try: "Write down where you were, at one exact moment, in one line." },
  { id: "senses", t: "Things you can see, hear, touch", x: "'Sad' tells the reader what to feel. 'The tea went cold in her hands' lets them feel it themselves.", try: "Swap one feeling word in your poem for something you could photograph." },
  { id: "small", t: "Zoom in on one small detail", x: "The detail nobody else would notice is what makes it yours: the crack in the phone case, the one light still on in the building.", try: "Add one detail that only you would know." },
  { id: "cut", t: "Cut what doesn't pull its weight", x: "Very, really, just, so, suddenly, I think: most poems get better when they get shorter.", try: "Cross out three words. Read it again. Better?" },
  { id: "breaks", t: "Break the line where you want a pause", x: "A line break is a tiny silence. Put it where you want the reader to wait, or before a word that should land.", try: "Move one line break so the last word of the line surprises a little." },
  { id: "sound", t: "Read it out loud", x: "Rhyme is optional; rhythm isn't. Your ear finds the clumsy bits your eyes skip.", try: "Read it out loud, quietly. Fix the line where you stumble." },
  { id: "turn", t: "Let it turn", x: "Good poems change direction somewhere: a 'but', a 'then', a memory, a question. The turn is where it comes alive.", try: "Find the place where your poem could turn, and write one line there." },
  { id: "ending", t: "End on an image, not an explanation", x: "Don't tell the reader what it all meant. Leave them with a picture and let them work it out.", try: "If your last line explains, cut it. Is the line before a better ending?" },
];

// When you're stuck: small ways to get words moving.
export const STUCK = [
  "Write the first line badly on purpose. Then fix it.",
  "Describe it to someone who has never seen it.",
  "Start with 'I remember…' and keep going for three lines.",
  "Write what you'd never say out loud. Then cut half of it.",
  "Name three things you can see right now. Use one of them.",
  "Write it as a text message to one person. Then take their name out.",
];

// Questions that help you find words, per step of the guided ways (by the step's `ask`), and for any step.
export const THINK = {
  "The picture": ["Where exactly are you?", "What's the light like?", "What's within arm's reach?"],
  "Zoom in": ["What would a camera see up close?", "What's worn, broken or out of place?"],
  "A sound or a smell": ["What's the quietest sound there?", "What does the air smell like?"],
  "Underneath": ["What are you not saying out loud?", "What do someone's hands do?"],
  "The last line": ["What picture could stay in the reader's head?", "Can it turn the poem a little?"],
};
export const THINK_ANY = ["What did you see first?", "What did your body feel?", "What would you leave out if you only had 5 lines?"];
export const thinkFor = (ask) => THINK[ask] ?? THINK_ANY;

// Before you save: a short check, the same for every poem.
export const POLISH = [
  "Read it out loud once.",
  "Cut 'very', 'really', 'just' and 'so'.",
  "One feeling word swapped for something you can see?",
  "Does the last line leave a picture?",
];

// Minutes a writing session counts as: from your first keystroke to saving, at least 5, at most 90.
export const writeMinutes = (startedAt, now = Date.now()) => Math.max(5, Math.min(90, Math.round(((now - (startedAt ?? now)) / 60000))));
// Words and lines, for the footer.
export function countPoem(text) {
  const s = String(text ?? "");
  return { words: (s.match(/\S+/g) ?? []).length, lines: s.split("\n").filter((l) => l.trim()).length };
}
