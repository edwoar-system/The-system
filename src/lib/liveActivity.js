// The Live Activity (next build): one System window on the Lock Screen and in the Dynamic Island for what's running
// now: a quest timer, a lock-in, apps you opened for a while, the next round of Spread it out, and (if you switch them
// on) the Penalty Zone and the last hours before your main quests are due. What shows is decided in game/phone.js
// (`liveWanted`); this keeps the phone in step. Builds without it, and the website, do nothing.
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { liveAvailable, liveEnd, liveList, liveStart, liveUpdate } from "./systemNative";
import { currentDay } from "./day";
import { LIVE_KINDS, liveKey, liveWanted, phoneTheme } from "../game/phone";
import { deadlineOf, penaltyOn, redemptionById, redemptionTitle, waySize } from "../game/penalty";
import { roundAmounts } from "../game/spread";
import { skillById } from "../game/guild";
import { todayKey } from "../game/quests";
import { t } from "../i18n";

// The quest window's timer (QuestSheet): { title, line, start, end, paused }. Only one quest window is open at a time.
let timer = null;
const subs = new Set();
export function setLiveTimer(next) { timer = next; subs.forEach((fn) => fn()); }
export const clearLiveTimer = () => setLiveTimer(null);

const skillName = (s) => skillById[s]?.name ?? s;
function spreadLine(s, round) {
  const amounts = roundAmounts(s, round.i);
  return (s.items ?? []).filter((x) => x.kind === "ex" && amounts[x.id])
    .map((x) => (x.unit === "secs" ? `${amounts[x.id]} s ${x.name.toLowerCase()}` : `${amounts[x.id]} ${x.name.toLowerCase()}`)).join(", ");
}

// Everything liveWanted needs besides the player.
export function liveContext(player, uid, now = Date.now()) {
  const day = currentDay(player, uid);
  const pen = player?.penalty;
  const r = pen?.redemption ? redemptionById[pen.redemption] : null;
  return {
    today: todayKey(new Date(now)),
    day,
    deadline: day?.date && penaltyOn(player, day.date) ? deadlineOf(day.date, player?.profile, day.extraMin ?? 0) : 0,
    words: t.phone.live,
    theme: phoneTheme(player),
    timer,
    zoneWay: r ? redemptionTitle(r, waySize(player, pen), t.penalty, pen, skillName) : "",
    spreadLine: (round) => spreadLine(player.spread, round),
  };
}

// In Shell (as <LiveActivityDriver>, so its checks don't redraw the whole app): starts, updates and ends the Live
// Activity as things change (checked again every 30 s and on opening). Nothing runs where it isn't available.
export function LiveActivityDriver({ uid, player }) {
  useLiveActivity(uid, player);
  return null;
}
export function useLiveActivity(uid, player) {
  const [tick, setTick] = useState(0);
  const can = liveAvailable();
  useEffect(() => {
    if (!can) return undefined;
    const bump = () => setTick((n) => n + 1);
    subs.add(bump);
    const id = setInterval(bump, 30000);
    const sub = AppState.addEventListener("change", (st) => { if (st === "active") bump(); });
    return () => { subs.delete(bump); clearInterval(id); sub.remove(); };
  }, [can]);
  const on = !!player && can;
  const want = on ? liveWanted(player, Date.now(), liveContext(player, uid)) : null;
  const key = liveKey(want);
  const th = on ? phoneTheme(player) : null;
  const attrs = th ? { name: String(player?.name ?? "").slice(0, 24), bg: th.bg, accent: th.accent, text: th.text, muted: th.muted } : null;
  const cur = useRef(null); // { id, kind, key }
  const chain = useRef(Promise.resolve());
  const adopted = useRef(false);
  useEffect(() => {
    if (!on) return;
    const job = async () => {
      // After a restart: pick up the activity that's still running, end any extra ones.
      if (!adopted.current) {
        adopted.current = true;
        const running = liveList().filter((a) => a?.id);
        if (running.length) {
          cur.current = { id: running[0].id, kind: LIVE_KINDS.includes(running[0].kind) ? running[0].kind : null, key: "" };
          for (const a of running.slice(1)) await liveEnd(a.id);
        }
      }
      const c = cur.current;
      // Live Activities switched off for The System (iPhone Settings): don't keep asking for the same thing.
      if (c && !c.id && c.key === key) return;
      if (!want) {
        if (c?.id) await liveEnd(c.id);
        cur.current = null;
        return;
      }
      if (c?.id && c.kind === want.kind) {
        if (c.key === key) return;
        if (await liveUpdate(c.id, want)) { cur.current = { ...c, key }; return; }
      } else if (c?.id) {
        await liveEnd(c.id);
      }
      const id = await liveStart(attrs, want);
      cur.current = { id: id ?? null, kind: want.kind, key };
    };
    chain.current = chain.current.then(job).catch(() => {});
    // `want`/`attrs` follow `key` and the skin; tick re-checks the time-based ones.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [on, key, th?.skin, tick]);
}
