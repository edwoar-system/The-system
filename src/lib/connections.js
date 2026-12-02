// Connected apps that work with just a public username (no login, no keys): chess.com and GitHub.
// players.links = { chess, github } (usernames). Nothing is stored from them except what you log yourself.
import { doc, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "./firebase";

const clean = (u) => String(u ?? "").trim().replace(/^@/, "").slice(0, 40);
export const saveLink = (uid, key, name) => setDoc(doc(db, "players", uid), { links: { [key]: clean(name) || null }, updatedAt: serverTimestamp() }, { merge: true });

async function getJson(url) {
  const r = await fetch(url, { headers: { Accept: "application/json" } });
  if (r.status === 404) throw new Error("not-found");
  if (!r.ok) throw new Error(`http-${r.status}`);
  return r.json();
}

const localDay = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; };

// chess.com public API: ratings, and how many games you finished today.
export async function chessStats(user) {
  const u = clean(user).toLowerCase();
  const stats = await getJson(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/stats`);
  const r = (k) => stats?.[k]?.last?.rating ?? null;
  const now = new Date();
  const month = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, "0")}`;
  let today = 0;
  try {
    const g = await getJson(`https://api.chess.com/pub/player/${encodeURIComponent(u)}/games/${month}`);
    const key = localDay(Date.now());
    today = (g.games ?? []).filter((x) => x.end_time && localDay(x.end_time * 1000) === key).length;
  } catch { /* no games this month */ }
  return { rapid: r("chess_rapid"), blitz: r("chess_blitz"), bullet: r("chess_bullet"), daily: r("chess_daily"), puzzles: stats?.tactics?.highest?.rating ?? null, today };
}

// GitHub public events (last 90 days): days you pushed code, and whether you pushed today.
export async function githubStats(user) {
  const u = clean(user);
  const events = await getJson(`https://api.github.com/users/${encodeURIComponent(u)}/events/public?per_page=100`);
  const pushes = (events ?? []).filter((e) => e.type === "PushEvent");
  const days = [...new Set(pushes.map((e) => localDay(Date.parse(e.created_at))))];
  const since = Date.now() - 30 * 86400e3;
  const commits = pushes.filter((e) => Date.parse(e.created_at) >= since).reduce((n, e) => n + (e.payload?.size ?? 1), 0);
  return { today: days.includes(localDay(Date.now())), days30: days.filter((d) => Date.parse(`${d}T12:00:00`) >= since).length, commits30: commits };
}
