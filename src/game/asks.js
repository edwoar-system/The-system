// Ask your friends: limits and cleaning (see lib/asks.js).
export const ASK_MAX = 200; // characters
export const ASK_DAYS = 14; // shown for two weeks
export const ASK_OPEN_MAX = 3; // open asks at a time
export const cleanAsk = (text, max = ASK_MAX) => String(text ?? "").replace(/\s+/g, " ").trim().slice(0, max);
export const answeredBy = (ask, uid) => (ask?.answers ?? []).some((a) => a.uid === uid);
