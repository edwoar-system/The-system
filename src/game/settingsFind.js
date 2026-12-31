// Search in Settings: type "time limit", "penalty", "alarm"… and jump to the right place.
// Each entry: id (its label is t.settings.find.items[id]), words to match, and where it goes:
// a Settings section or part id (see PART_OF), or "blocking" | "health" | "check" | "links" | "injury" | "sick" (pages
// opened from Settings).
export const FIND = [
  { id: "penalty", go: "s5", words: ["penalty", "zone", "punishment", "punish", "severity", "harsh", "light", "pressure", "off"] },
  { id: "deadline", go: "s5", words: ["deadline", "midnight", "due", "time", "late", "end of day", "penalty"] },
  { id: "ways", go: "s5", words: ["redemption", "ways out", "escape", "penalty task"] },
  { id: "difficulty", go: "s5q", words: ["difficulty", "hard", "easy", "harder", "easier", "level"] },
  { id: "pace", go: "s5q", words: ["how much", "pace", "chill", "steady", "driven", "quests a day", "number of quests", "fewer", "more"] },
  { id: "reading", go: "s5q", words: ["reading", "books", "read"] },
  { id: "small", go: "s5q", words: ["small quests", "tiny", "2 minute", "two minute", "bad day"] },
  { id: "injury", go: "injury", words: ["injury", "injured", "broken", "broken bone", "bone", "fracture", "broke", "sprain", "sprained", "hurt", "pain", "cast", "sling", "operation", "surgery", "concussion", "physio", "collarbone", "knee", "ankle", "wrist"] },
  { id: "sick", go: "sick", words: ["sick", "ill", "cold", "fever", "flu", "stomach", "headache", "sick mode", "unwell"] },
  { id: "battery", go: "s5q", words: ["low battery", "battery", "tired", "exhausted", "low energy", "energy", "recovery", "can't do much", "less"] },
  { id: "simple", go: "s5v", words: ["simple mode", "simple", "less", "clutter"] },
  { id: "progress", go: "prog", words: ["progress", "past you", "ghost", "then and now", "growth", "collection", "shadow army", "army", "shadows", "stars", "sky", "constellation", "trophy", "trophies", "effects", "screen effect", "corny", "year", "pixels", "squares", "heatmap"] },
  { id: "reveal", go: "s5v", words: ["what it shows", "show", "hidden", "hide", "features", "grow", "everything", "overwhelm", "too much", "new"] },
  { id: "urgent", go: "s5q", words: ["urgent quests", "urgent", "sub-scenario", "sub scenario", "pop up", "popup"] },
  { id: "blocking", go: "blocking", words: ["app blocking", "block", "blocking", "screen time", "apps", "instagram", "tiktok", "youtube", "social", "phone", "seal"] },
  { id: "limits", go: "blocking", words: ["time limit", "limit", "limits", "daily limit", "minutes a day", "how long", "max", "cap", "cooldown"] },
  { id: "unlock", go: "blocking", words: ["unlock", "open apps", "price", "coins", "earn it", "push-ups", "pushups", "ask a friend", "friend", "read first"] },
  { id: "websites", go: "blocking", words: ["website", "websites", "sites", "safari", "adult", "browser"] },
  { id: "commit", go: "blocking", words: ["commitment", "commit", "wait to edit", "lock settings", "lock"] },
  { id: "nudge", go: "blocking", words: ["distracted", "distraction", "scrolling", "scroll", "nudge", "nudges", "doomscrolling", "too much phone", "instead"] },
  { id: "hard", go: "s4", words: ["hard mode", "no way out", "strict", "lock in"] },
  { id: "autopilot", go: "s5q", words: ["autopilot", "auto pilot", "automate", "automatic", "run my day", "control my day", "force me", "forced", "strict", "lock in", "productive", "discipline", "work first"] },
  { id: "notify", go: "s12", words: ["notifications", "notification", "nudges", "how often", "quiet", "messages", "voice", "lines"] },
  { id: "reminders", go: "s10", words: ["reminders", "reminder", "remind"] },
  { id: "sleep", go: "health", words: ["sleep", "bedtime", "bed", "wake", "wake up", "alarm", "alarms", "night"] },
  { id: "health", go: "health", words: ["health", "steps", "step goal", "apple health", "watch"] },
  { id: "morning", go: "morning", words: ["morning", "check-in", "check in", "routine", "journal"] },
  { id: "tune", go: "s2", words: ["tune", "goals", "skills", "interests", "focus", "activity", "what drives"] },
  { id: "gym", go: "s7", words: ["gym", "split", "workout", "rest timer", "weights"] },
  { id: "schedule", go: "s6", words: ["schedule", "busy", "school", "work", "commute", "timetable", "week"] },
  { id: "holidays", go: "hol", words: ["holiday", "holidays", "vacation", "vakantie", "school holiday", "day off", "days off", "christmas", "summer", "public holiday", "feestdag"] },
  { id: "agenda", go: "agenda", words: ["calendar", "agenda", "events"] },
  { id: "places", go: "s3", words: ["places", "home", "location", "where", "weather"] },
  { id: "proof", go: "s8", words: ["proof", "photo", "camera", "honesty"] },
  { id: "phone", go: "phone", words: ["iphone", "lock screen", "widget", "widgets", "live activity", "dynamic island", "app icon", "icon", "badge", "red number", "wallpaper", "background", "control center", "action button", "standby"] },
  { id: "feel", go: "s11", words: ["sound", "sounds", "haptics", "vibration", "feel", "animation", "motion"] },
  { id: "seal", go: "s11", words: ["seal", "seal break", "break", "glass", "shatter", "unlock animation", "heat", "ice", "pixels", "honeycomb"] },
  { id: "privacy", go: "s9", words: ["privacy", "friends see", "public", "card", "private", "share"] },
  { id: "learn", go: "learn", words: ["help the system learn", "learn", "anonymous", "statistics", "stats", "counts", "data"] },
  { id: "tour", go: "s14", words: ["tour", "how it works", "help", "explain", "glossary", "words"] },
  { id: "history", go: "s15", words: ["quest log", "history", "log", "past"] },
  { id: "feedback", go: "s13", words: ["feedback", "idea", "ideas", "bug", "problem", "tip", "help"] },
  { id: "claude", go: "claude", words: ["claude", "ai", "export", "summary", "copy", "share my data", "my data", "chat"] },
  { id: "account", go: "s16", words: ["account", "password", "email", "log out", "logout", "sign out", "delete", "google", "apple", "login"] },
  { id: "name", go: "profile", words: ["name", "profile", "nickname"] },
  { id: "links", go: "links", words: ["connected apps", "chess.com", "github", "strava", "spotify", "connect"] },
  { id: "reset", go: "reset", words: ["reset", "start over", "default", "defaults", "clear", "undo", "back to normal", "start again", "remove rules", "delete rules"] },
  { id: "check", go: "check", words: ["system check", "not working", "debug", "broken", "report"] },
];

// KISS (Dec 25): Settings went from 23 sections to 12. The old ones live on as parts of a bigger section
// (Your day, Penalty Zone and difficulty, Health and connected apps, Help); this says which section holds a part.
export const PART_OF = {
  s4: "s5", s8: "s5", s5q: "s5",
  // KISS, Dec 26: what you see and progress effects moved to Look and feel; the anonymous counts to What you share.
  s5v: "s11", prog: "s11", s11feel: "s11", learn: "s9",
  s6: "day", hol: "day", morning: "day", s10: "day", agenda: "day", s3: "day",
  links: "health", hurt: "health",
  check: "help", claude: "help", s13: "help", s14: "help", s15: "help",
};
export const sectionOf = (id) => PART_OF[id] ?? id;

const norm = (s) => String(s ?? "").toLowerCase().replace(/[^a-z0-9.\- ]+/g, " ").replace(/\s+/g, " ").trim();

// The best matches for a query: every word of it must start a word in the entry (or its label).
export function findSettings(q, labels = {}, max = 6) {
  const words = norm(q).split(" ").filter((w) => w.length >= 2);
  if (!words.length) return [];
  const scored = FIND.map((e) => {
    const hay = [...e.words, labels[e.id] ?? ""].map(norm);
    const tokens = hay.flatMap((h) => h.split(" "));
    let score = 0;
    for (const w of words) {
      if (hay.some((h) => h === w || h === norm(q))) score += 3;
      else if (tokens.some((tk) => tk.startsWith(w))) score += 1;
      else return null;
    }
    return { ...e, score };
  }).filter(Boolean);
  return scored.sort((a, b) => b.score - a.score).slice(0, max);
}
