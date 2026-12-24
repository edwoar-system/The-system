// Ask a friend: one more way to open sealed apps (game/blocking.js, the "friend" way). You write why (a photo
// too if you like) and how long, and send it to your friends in the app and/or anyone by a link (WhatsApp,
// iMessage: they don't need the app). Someone says yes (for at most the minutes you asked) or no, with a reason.
// Nothing opens until someone says yes. Off by default (App blocking → Open for less).
//
// unlockAsks/{id} (rules: firestore.rules `unlockAsks`):
//   { uid, name, apps, reason, minutes, photo?, to: [friend uids], link: true, status: open | yes | no | cancelled,
//     answer?: { by: uid | "link", name, text, minutes, atMs }, used?: true, atMs, expiresMs }
// players.blocking.asking = { id, atMs }: the request you're waiting on, so the unlock screen finds it again.

export const DEFAULT_FRIEND = { on: false, max: 15, perDay: 3 };
export const FRIEND_MAX = [5, 10, 15, 30];
export const ASK_MINUTES = [5, 10, 15, 30];
export const ASK_TTL_MIN = 30; // an unanswered request expires after this
export const REASON_MAX = 200;
export const NAME_MAX = 40;

export const friendOf = (limits) => ({ ...DEFAULT_FRIEND, ...(limits?.friend ?? {}) });
// Ask a friend now: { on, max, perDay, left, ok } (bonus = blocking.bonus for today: friend = times used).
export function friendNow(limits, bonus) {
  const f = friendOf(limits);
  const left = f.on ? Math.max(0, f.perDay - (bonus?.friend ?? 0)) : 0;
  return { ...f, left, ok: left > 0 };
}

export const cleanReason = (s, max = REASON_MAX) => String(s ?? "").replace(/\s+/g, " ").trim().slice(0, max);

// Where a request stands: open | yes | used | no | cancelled | expired | gone.
export function askState(ask, now = Date.now()) {
  if (!ask) return "gone";
  if (ask.status === "yes") return ask.used ? "used" : "yes";
  if (ask.status === "no" || ask.status === "cancelled") return ask.status;
  return now >= (ask.expiresMs ?? 0) ? "expired" : "open";
}

// The minutes a friend can give: at most what you asked (0 for a no).
export const givenMinutes = (asked, given) => Math.max(0, Math.min(Number(asked) || 0, Math.round(Number(given) || 0)));

// The request you're still waiting on (or that got a yes you haven't used), from players.blocking.asking.
export const pendingAskId = (player, now = Date.now()) => {
  const a = player?.blocking?.asking;
  return a?.id && now - (a.atMs ?? 0) < (ASK_TTL_MIN + 60) * 60000 ? a.id : null;
};
