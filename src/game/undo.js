// Undo a misclicked quest: completeQuest keeps a snapshot (players.undo) of every field it changed.
// Only the last one, within UNDO_MIN minutes, and not when its coins are already spent.
export const UNDO_MIN = 10;
// Fields that aren't snapshotted: coins and EXP go back by what was added (other coins may have come in since).
export const UNDO_SKIP = ["coins", "xp", "level", "updatedAt", "lastQuestAt"];

export function undoState(player, questId = null, now = Date.now()) {
  const u = player?.undo;
  if (!u?.at) return { ok: false, reason: "none" };
  if (questId && u.questId !== questId) return { ok: false, reason: "none" };
  if (now - u.at > UNDO_MIN * 60000) return { ok: false, reason: "too-late" };
  if ((player.coins ?? 0) < (u.coins ?? 0)) return { ok: false, reason: "spent" };
  // The day was reviewed after this quest: the grade counted it, so it stays.
  if (player.day?.review?.at > u.at) return { ok: false, reason: "closed" };
  return { ok: true, left: u.at + UNDO_MIN * 60000 - now };
}

// The day goes back to how it was before the quest, but what was claimed or added on it since stays: the journal,
// the review, sleep and step pay, today's goals, the morning check-in and plans (so nothing can be paid twice).
export const UNDO_KEEP_DAY = ["journal", "review", "sleepPaid", "steps", "goals", "checkin", "planned"];
export function undoDay(before, current) {
  const out = { ...before };
  for (const k of UNDO_KEEP_DAY) if (current?.[k] !== undefined) out[k] = current[k];
  return out;
}
