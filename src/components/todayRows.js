// What you cleared today, shared by the quest board (DONE TODAY), the evening journal and Wind down.
import { getQuest } from "../lib/day";
import { exerciseById } from "../game/gym";
import { routineById } from "../game/routines";
import { skillById } from "../game/guild";
import { activityById } from "../game/activities";
import { t } from "../i18n";

// One logged exercise: "Push-ups 3×10", "Plank 2×45 s", or "Crunches ×3" (sets only).
export function exLine(id, n) {
  const e = exerciseById[id];
  const name = e?.name ?? id;
  if (typeof n === "number") return `${name} ×${n}`;
  if (Array.isArray(n?.rs)) return `${name} ${n.rs.join(", ")}${e?.unit === "secs" ? " s" : ""}`;
  return n?.r ? `${name} ${n.s}×${n.r}${e?.unit === "secs" ? " s" : ""}` : `${name} ×${n?.s ?? 1}`;
}

// What you cleared today, as rows (DONE TODAY and the evening journal): quests, things you did, to-dos.
export function todayRows(player, day) {
  const today = day.date;
  const titleOf = (id) => getQuest(id, player)?.title ?? null;
  const skillOf = (id) => getQuest(id, player)?.skill ?? null;
  return [
    ...(day.start?.done ? [{ key: "start", title: t.log.morning }] : []),
    ...(day.challengeDone ? [{ key: "challenge", title: t.log.challenge }] : []),
    ...day.mains.filter((m) => m.done).map((m) => ({ key: m.id, title: titleOf(m.id), skill: skillOf(m.id) })),
    ...(day.side?.done ? [{ key: "side", title: titleOf(day.side.id), tag: t.log.side, skill: skillOf(day.side.id) }] : []),
    ...(day.guild ?? []).filter((g) => g.done).map((g) => ({ key: g.id, title: titleOf(g.id), skill: skillOf(g.id) })),
    ...(day.programs ?? []).filter((g) => g.done).map((g) => ({ key: g.id, title: titleOf(g.id), skill: skillOf(g.id) })),
    ...(day.lessons ?? []).map((id) => ({ key: `ls${id}`, title: titleOf(id) })),
    ...(day.did ?? []).map((x, i) => ({ key: `did${i}`, skill: x.skill, title: x.own ? [x.own, x.note].filter(Boolean).join(": ") : x.act && activityById[x.act] ? [activityById[x.act].name, x.note].filter(Boolean).join(": ") : `${skillById[x.skill]?.name ?? x.skill}${x.routine ? ` (${routineById[x.routine]?.name ?? ""})` : ""}: ${[x.note, Object.entries(x.ex ?? {}).map(([id, n]) => exLine(id, n)).join(", ")].filter(Boolean).join("; ") || `${x.minutes} min`}`, tag: x.penalty ? t.penalty.tag : x.own || (x.act && activityById[x.act]) ? skillById[x.skill]?.name ?? t.did.levels[x.level] : t.did.levels[x.level] })),
    ...(day.goals ?? []).filter((g) => g.done).map((g) => ({ key: `g${g.id}`, title: g.text, tag: t.log.goal })),
    ...(day.steps?.goal ? [{ key: "steps", title: `${day.steps.n.toLocaleString("en-US")} ${t.health.stepsWord}`, tag: t.health.goalTag }] : []),
    ...(day.end?.done ? [{ key: "end", title: t.log.evening }] : []),
    ...(player.todos ?? []).filter((x) => x.done && x.doneOn === today && !(day.side?.id === `todo:${x.id}`)).map((x) => ({ key: `t${x.id}`, title: x.title, tag: t.log.todo })),
    ...(day.journal ? [{ key: "journal", title: t.evening.logged }] : []),
  ].filter((r) => r.title);
}

// The list the evening journal starts from: everything but the journal itself.
export const eveningDone = (player, day) => todayRows(player, day).filter((r) => r.key !== "journal").map((r) => (r.tag ? `${r.title} (${r.tag.toLowerCase()})` : r.title));
