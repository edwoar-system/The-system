// The toolbox (game/tools.js) in Firestore: players.tools.
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { addEntry, addWheel, cleanChart, cleanIkigai, cleanWhys, cleanWoop, emptyChart, removeEntry, setChartBox } from "../game/tools";
import { todayKey } from "../game/quests";

const ref = (uid) => doc(db, "players", uid);
function tools(uid, fn) {
  return runTransaction(db, async (tx) => {
    const p = (await tx.get(ref(uid))).data() ?? {};
    const out = fn(p.tools ?? {});
    if (out) tx.set(ref(uid), { tools: { ...(p.tools ?? {}), ...out }, updatedAt: serverTimestamp() }, { merge: true });
  });
}
export const saveChartBox = (uid, where, text) => tools(uid, (x) => ({ chart: setChartBox(x.chart, where, text) }));
export const saveChart = (uid, chart) => tools(uid, () => ({ chart: cleanChart(chart) }));
export const clearChart = (uid) => tools(uid, () => ({ chart: emptyChart() }));
export const saveWoop = (uid, w) => tools(uid, (x) => ({ woop: addEntry(x.woop, cleanWoop(w)) }));
export const removeWoop = (uid, id) => tools(uid, (x) => ({ woop: removeEntry(x.woop, id) }));
export const saveWhys = (uid, w) => tools(uid, (x) => ({ whys: addEntry(x.whys, cleanWhys(w)) }));
export const removeWhys = (uid, id) => tools(uid, (x) => ({ whys: removeEntry(x.whys, id) }));
export const saveWheel = (uid, scores) => tools(uid, (x) => ({ wheel: addWheel(x.wheel, scores, todayKey()) }));
export const saveIkigai = (uid, v) => tools(uid, () => ({ ikigai: cleanIkigai(v) }));
