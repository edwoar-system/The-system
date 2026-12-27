// Every language skill in one list, for everything that treats languages alike: Low battery, urgent quests,
// "do something useful first" on the unlock screen, the distraction nudges, the Learn shelves, travel days.
export const LANGUAGE_SKILLS = [
  "japanese", "korean", "mandarin", "russian", "spanish", "french", "german", "italian", "portuguese", "latin",
  "swedish", "norwegian", "danish", "dutch", "polish", "turkish", "greek", "arabic",
];
export const isLanguage = (id) => LANGUAGE_SKILLS.includes(id);
