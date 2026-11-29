// How skills connect: what each one builds on. "Helps with" is the same list read backwards. Shown on the
// skill page and in guides, so you see that a handstand makes a 2000 easier, or pull-ups lead to front lever.
import { skillById } from "./guild";

const BUILDS_ON = {
  planche: ["handstand", "pushups", "dips", "core"],
  frontlever: ["pullups", "core", "grip"],
  handstand: ["pushups", "core"],
  breakdance: ["handstand", "core", "stretch", "footwork"],
  boulder: ["fingers", "pullups", "grip", "core", "stretch"],
  fingers: ["grip"],
  pistol: ["balance", "stretch"],
  dips: ["pushups"],
  running: ["zone2"],
  sprints: ["running"],
  swim: ["zone2", "breath"],
  cycle: ["zone2"],
  skate: ["balance"],
  snowboard: ["balance", "pistol"],
  ski: ["balance", "pistol"],
  surf: ["swim", "balance"],
  windsurf: ["swim", "balance", "grip"],
  boxing: ["footwork", "rope", "core"],
  juggling: ["balance"],
  meditation: ["breath"],
  philosophy: ["reading", "journal"],
  speaking: ["conversation"],
  poetry: ["reading", "writing"],
  japanese: ["memory"],
  chess: ["memory"],
};

const known = (id) => !!skillById[id];
export const buildsOn = (skill) => (BUILDS_ON[skill] ?? []).filter(known);
export const helpsWith = (skill) => Object.keys(BUILDS_ON).filter((k) => known(k) && BUILDS_ON[k].includes(skill));
