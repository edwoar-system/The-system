// Emergency pass: when everything is blocked (no-way-out rules, Hard mode, a lock, even the Penalty Zone's seal)
// and you really need your phone, one pass opens everything for 30 minutes. You hold at most 2; you get one per
// level up or buy one in the shop; you can use one once every 7 days. It changes no settings.
export const PASS_PRICE = 150;
export const MAX_PASSES = 2;
export const PASS_MIN = 30;
export const PASS_DAYS = 7;
// Everyone starts with one: a new player could add a "no way out" block on day one and had no pass until level 2.
export const START_PASSES = 1;
export const passesOf = (player) => player?.passes ?? START_PASSES;

export function passState(player, now = Date.now()) {
  const n = passesOf(player);
  const nextAt = (player?.passUsedAt ?? 0) + PASS_DAYS * 86400000;
  if (n <= 0) return { ok: false, reason: "none", n };
  if (nextAt > now) return { ok: false, reason: "week", n, nextAt };
  return { ok: true, n };
}
