// A skill's last twelve months as light, right under its name (Jan 1; it replaces the three tiles and "Last 14 days"):
// the hours you put in, and every day you did. Slide over the squares to read a day.
import { useMemo, useState } from "react";
import { Text, View } from "react-native";
import { addDays, dayIndex } from "../game/pixels";
import { lightOf, minutesOf, storyOf, usualOf } from "../game/skillYear";
import { useSkillYears } from "../lib/skillYear";
import { dayNum } from "../game/skills";
import { todayKey } from "../game/quests";
import { Hours, LightStrip, mondayOf, useRunUp } from "./Lights";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const dayText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "long" });
const sinceText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString("en-GB", { day: "numeric", month: "long" });

// habit: a habit skill counts days, not hours. foot: what stands under the strip (streak, rust).
export default function SkillLight({ user, player, id, name, minutes, habit, foot, style }) {
  const { color, font } = useTheme();
  const today = todayKey();
  const year = Number(today.slice(0, 4));
  const years = useSkillYears(user.uid, player, [year - 1, year]);
  const k = useRunUp();
  const [width, setWidth] = useState(0);
  const [held, setHeld] = useState(null); // the day under your finger
  // A year at most; a skill you began lately gets bigger squares instead of a long dark stretch before it.
  const began = (player?.skills?.[id]?.days ?? [])[0];
  const weeks = Math.max(26, Math.min(53, began == null ? 0 : Math.ceil((dayNum(today) - began) / 7) + 3));
  const from = addDays(mondayOf(today), -7 * (weeks - 1));
  const { char, usual, story } = useMemo(() => {
    const at = (key) => years?.[key.slice(0, 4)]?.skills?.[id]?.[dayIndex(key)] ?? "0";
    const lit = [];
    for (let key = from; key <= today; key = addDays(key, 1)) if (at(key) !== "0") lit.push(key);
    return { char: at, usual: usualOf([years?.[year - 1]?.skills?.[id], years?.[year]?.skills?.[id]]), story: storyOf(lit) };
  }, [years, id, from, today, year]);
  // Stays the same between two frames of the numbers running up, so the strip isn't drawn again for each of them.
  const light = useMemo(() => (key) => lightOf(char(key), usual), [char, usual]);
  const w = t.lights;

  // On the right: the day under your finger, or since when and your best run.
  let lines = [];
  if (held) {
    const m = minutesOf(char(held));
    lines = [dayText(held), story && held < story.first ? null : m === 0 ? w.heldNone : m == null ? w.heldDone : fill(w.held, { n: m })];
  } else if (story) {
    lines = [fill(habit ? w.sinceShort : story.n === 1 ? w.sinceOne : w.since, { n: story.n, date: sinceText(story.first) }), story.run.n > 2 ? fill(w.run, { n: story.run.n }) : null];
  }
  const big = habit
    ? <Text style={{ fontFamily: font.num, fontSize: 34, lineHeight: 37, color: "#FFFFFF" }}>{Math.round((story?.n ?? 0) * k)}<Text style={{ fontFamily: font.bodyBold, fontSize: 16, color: color.accent }}>{` ${story?.n === 1 ? w.dayUnit : w.daysUnit}`}</Text></Text>
    : <Hours minutes={minutes * k} size={34} />;

  return (
    <View style={style}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 14, minHeight: 40, marginBottom: 9 }}>
        {big}
        <View accessibilityLiveRegion="polite" style={{ flex: 1, alignItems: "flex-end", paddingBottom: 2 }}>
          {lines.filter(Boolean).map((x, i) => <Text key={i} numberOfLines={1} style={{ fontFamily: held ? font.bodyBold : font.body, fontSize: 12, lineHeight: 17, color: held ? color.text : color.muted }}>{x}</Text>)}
        </View>
      </View>
      <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ minHeight: Math.round((width / weeks) * 7) + 20 }}>
        {width && years ? (
          <LightStrip from={from} to={today} today={today} start={story?.first ?? null} light={light} width={width} onDay={setHeld}
            label={fill(w.stripLabel, { skill: name, n: story?.n ?? 0, run: story?.run.n ?? 0 })} />
        ) : null}
      </View>
      {foot ? <Text style={{ marginTop: 6, fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{foot}</Text> : null}
    </View>
  );
}
