// Links from outside the app (the iPhone Shortcuts app, a home-screen bookmark): thesystem://do/<action>.
//   water            one glass of water
//   todo?text=...    a to-do for today (&when=tomorrow for tomorrow)
//   quests | skills | learn | friends | status   open that tab
//   gym              the gym (Skills tab)
//   quest?id=...     that quest's window on the board (widgets: tap a quest)
//   lock             App blocking, where Lock in now is (the Lock in control)
//   injury | sick    Sick or injured (injury: straight to Injuries, for a broken bone or a sprain)
// The route (app/do/[action].js) only queues the action; Shell runs it once you're logged in.
import { useEffect, useState } from "react";
import { quickLog } from "./quick";
import { addTodo } from "./todos";
import { showSystem } from "./popup";
import { todayKey } from "../game/quests";
import { t } from "../i18n";

const TABS = ["quests", "skills", "learn", "friends", "status"];
let queue = [];
const listeners = new Set();
export function queueLink(action, params = {}) {
  queue.push({ action: String(action ?? "").toLowerCase(), params });
  listeners.forEach((fn) => fn(queue.length));
}

async function run(uid, { action, params }, goTo) {
  if (action === "water") {
    await quickLog(uid, "water");
    showSystem({ title: t.links.water, tone: "buff" });
  } else if (action === "todo" && params.text) {
    const tomorrow = String(params.when ?? "").toLowerCase() === "tomorrow";
    await addTodo(uid, String(params.text), tomorrow ? todayKey(new Date(Date.now() + 86400000)) : todayKey());
    showSystem({ title: t.links.todo, lines: [String(params.text)], tone: "buff" });
    goTo({ tab: "quests" });
  } else if (action === "unlock") {
    require("./blocking").openGate();
  } else if (action === "blocking") {
    require("./blocking").openBlocking();
  } else if (action === "quest") {
    const id = String(params.id ?? "");
    goTo(id ? { tab: "quests", focus: { id, slot: String(params.slot ?? "main") } } : { tab: "quests" });
  } else if (action === "lock") {
    require("./blocking").openBlocking("lock");
  } else if (action === "gym") {
    goTo({ tab: "skills", gym: true });
  } else if (action === "autopilot") {
    goTo({ tab: "quests" });
    setTimeout(() => require("./autopilot").openAutopilot(), 300);
  } else if (action === "injury" || action === "sick") {
    goTo({ tab: "quests" });
    setTimeout(() => require("./injury").openHurt(action), 300);
  } else if (TABS.includes(action)) {
    goTo({ tab: action });
  }
}

// In Shell: runs queued link actions for the logged-in player.
export function useLinkActions(uid, goToRef) {
  const [n, setN] = useState(queue.length);
  useEffect(() => {
    listeners.add(setN);
    return () => listeners.delete(setN);
  }, []);
  useEffect(() => {
    if (!uid || !queue.length) return;
    const jobs = queue;
    queue = [];
    (async () => { for (const j of jobs) await run(uid, j, (p) => goToRef.current?.(p)).catch(() => {}); })();
  }, [uid, n, goToRef]);
}
