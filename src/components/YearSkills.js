// Where your hours went (Jan 1, from Edward's reels): one strip of light per skill, all on the same year, with the hours
// next to it. Most hours first; a habit counts days. Tap one for its own page.
import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { addDays, dayIndex } from "../game/pixels";
import { lightOf, minutesIn, usualOf } from "../game/skillYear";
import { ladderById } from "../game/ladders";
import { isHabit } from "../game/skills";
import { skillById } from "../game/guild";
import { todayKey } from "../game/quests";
import { useSkillYears } from "../lib/skillYear";
import { go } from "../lib/nav";
import { tapFeel } from "../lib/haptics";
import { Hours, LightStrip, useRunUp } from "./Lights";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const FIRST = 7; // how many before "show all"

export default function YearSkills({ user, player, year, onClose }) {
  const { color, font } = useTheme();
  const today = todayKey();
  const now = Number(today.slice(0, 4));
  const data = useSkillYears(user.uid, player, year < now ? [year, year + 1] : [year]);
  const k = useRunUp(1300);
  const [width, setWidth] = useState(0);
  const [all, setAll] = useState(false);
  const w = t.lights;
  const rows = useMemo(() => {
    if (!data?.[year]) return null;
    return Object.entries(data[year].skills).filter(([id]) => skillById[id]).map(([id, s]) => {
      const first = [...s].findIndex((c) => c !== "0");
      const usual = usualOf([s]);
      return {
        id, name: skillById[id].name, habit: isHabit(ladderById[id]), n: [...s].filter((c) => c !== "0").length,
        min: minutesIn(id, player.skills, data[year].doc, data[year + 1]?.doc),
        start: data[year].doc?.start?.[id] ? `${year}-01-01` : addDays(`${year}-01-01`, first),
        light: (key) => lightOf(s[dayIndex(key)], usual),
      };
    }).sort((a, b) => b.min - a.min || b.n - a.n);
  }, [data, year, player.skills]);

  if (!rows) return <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.pixels.loading}</Text>;
  if (!rows.length) return <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.muted }}>{fill(w.noSkills, { year })}</Text>;
  const shown = all ? rows : rows.slice(0, FIRST);
  const total = rows.reduce((n, r) => n + r.min, 0);
  return (
    <View style={{ gap: 18 }}>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 10 }}>
        <Hours minutes={total * k} size={46} />
        <Text style={{ flex: 1, paddingBottom: 7, fontFamily: font.body, fontSize: 14, color: color.muted }}>{fill(rows.length === 1 ? w.inSkill : w.inSkills, { n: rows.length })}</Text>
      </View>
      <View onLayout={(e) => setWidth(Math.floor(e.nativeEvent.layout.width))} style={{ gap: 15 }}>
        {width ? shown.map((r, i) => (
          <Pressable key={r.id} accessibilityRole="button" accessibilityLabel={fill(w.rowLabel, { skill: r.name, h: Math.round(r.min / 60), n: r.n })} onPress={() => { tapFeel(); onClose?.(); go({ tab: "skills", skillFocus: r.id }, { tab: "status" }); }}
            style={({ pressed }) => ({ gap: 4, opacity: pressed ? 0.7 : 1 })}>
            <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 10 }}>
              <Text numberOfLines={1} style={{ flexShrink: 1, paddingBottom: 2, fontFamily: font.bodyMedium, fontSize: 15, color: color.text }}>{r.name}</Text>
              {r.habit
                ? <Text style={{ fontFamily: font.num, fontSize: 26, lineHeight: 28, color: "#FFFFFF" }}>{Math.round(r.n * k)}<Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{` ${r.n === 1 ? w.dayUnit : w.daysUnit}`}</Text></Text>
                : <Hours minutes={r.min * k} size={26} />}
            </View>
            <LightStrip from={`${year}-01-01`} to={`${year}-12-31`} today={today} start={r.start} light={r.light} width={width} months={i === shown.length - 1} />
          </Pressable>
        )) : null}
      </View>
      {!all && rows.length > FIRST ? (
        <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setAll(true); }} style={{ minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderTopColor: color.line }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{fill(w.allSkills, { n: rows.length })}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
