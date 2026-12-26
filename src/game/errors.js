// What an error report holds (lib/errors.js sends it): short, no personal data, and nothing for errors that only
// mean "no internet right now" (those fix themselves and would drown the real ones).
export const ERR_MSG = 300;
export const ERR_STACK = 1200;
export const ERR_EXTRA = 500;
const NOISE = [/offline/i, /network request failed/i, /failed to fetch/i, /unavailable/i, /deadline-exceeded/i, /load failed/i, /aborted/i, /timeout/i, /quota/i];

export function errorReport(err, where = "app", extra = null) {
  const raw = err?.message ?? (typeof err === "string" ? err : err == null ? "" : String(err));
  const msg = String(raw).replace(/\s+/g, " ").trim().slice(0, ERR_MSG);
  if (!msg || NOISE.some((re) => re.test(msg))) return null;
  const stack = String(err?.stack ?? "").split("\n").map((l) => l.trim()).filter(Boolean).slice(0, 8).join("\n").slice(0, ERR_STACK);
  return {
    msg,
    where: String(where ?? "app").slice(0, 80),
    stack,
    extra: extra == null ? null : String(extra).slice(0, ERR_EXTRA),
  };
}
