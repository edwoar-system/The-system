// KISS (Dec 25): one list on the quest board instead of four cards. TODAY = today's goals and your to-dos,
// THIS WEEK = plans this week, BIG GOALS = what matters most right now (and your long-term goals in Tune).
// Same data and rewards as before (day.goals, players.todos, players.week, players.priorities); one place to look.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Frame, Label } from "./sys";
import TodayGoals from "./TodayGoals";
import Todos from "./Todos";
import WeekCard from "./Week";
import { PrioSheet } from "./Priorities";
import { prioList } from "../game/priorities";
import { todosToday } from "../game/todos";
import { weekDone, weekItems } from "../game/week";
import { todayKey } from "../game/quests";
import { go } from "../lib/nav";
import { tapFeel } from "../lib/haptics";
import { useTheme } from "../theme";
import { t } from "../i18n";

export default function YourList({ user, player, day, sh, style }) {
  const { color, font } = useTheme();
  const prios = prioList(player);
  const parts = [
    sh("todos") || sh("goals") ? "today" : null,
    sh("week") ? "week" : null,
    prios.length || sh("goals") ? "big" : null,
  ].filter(Boolean);
  const [pick, setPick] = useState(null);
  const [prioOpen, setPrioOpen] = useState(false);
  if (!parts.length) return null;
  const part = parts.includes(pick) ? pick : parts[0];
  const today = todayKey();
  // How many open things each part has (shown on its tab).
  const goalsOn = sh("goals") && (day?.goals ?? []).length > 0;
  const open = {
    today: (sh("goals") ? (day?.goals ?? []).filter((g) => !g.done).length : 0) + (sh("todos") ? todosToday(player, today).filter((x) => !x.done).length : 0),
    week: weekItems(player).filter((x) => weekDone(player, x) < (x.times ?? 1)).length,
    big: prios.length,
  };
  return (
    <Frame kind="quiet" cut={12} style={style} contentStyle={{ paddingVertical: 4 }}>
      <View style={{ paddingHorizontal: 14, paddingTop: 10, paddingBottom: 6, gap: 8 }}>
        <Label tone={color.hi}>{t.list.title}</Label>
        {parts.length > 1 ? (
          <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6 }}>
            {parts.map((p) => {
              const on = p === part;
              return (
                <Pressable key={p} accessibilityRole="tab" accessibilityState={{ selected: on }} onPress={() => { tapFeel(); setPick(p); }}
                  style={{ flex: 1, minHeight: 36, alignItems: "center", justifyContent: "center", borderBottomWidth: 2, borderBottomColor: on ? color.accent : "transparent" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 12, letterSpacing: 0.5, color: on ? "#FFFFFF" : color.muted }}>
                    {open[p] ? `${t.list.parts[p]} · ${open[p]}` : t.list.parts[p]}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
      </View>
      {part === "today" ? (
        <>
          {goalsOn ? <TodayGoals user={user} day={day} bare /> : null}
          {sh("todos") ? <Todos user={user} player={player} bare /> : null}
          {!goalsOn && !sh("todos") ? <Text style={{ paddingHorizontal: 14, paddingVertical: 10, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.list.todayEmpty}</Text> : null}
        </>
      ) : part === "week" ? (
        <WeekCard user={user} player={player} bare />
      ) : (
        <View style={{ paddingHorizontal: 14, paddingVertical: 8, gap: 8 }}>
          {prios.length ? prios.map((p, i) => (
            <Pressable key={p.id} accessibilityRole="button" onPress={() => { tapFeel(); setPrioOpen(true); }} style={{ flexDirection: "row", alignItems: "baseline", gap: 10, minHeight: 32 }}>
              <Text style={{ width: 16, fontFamily: font.num, fontSize: 15, color: i ? color.muted : color.gold }}>{i + 1}</Text>
              <Text style={{ flex: 1, fontFamily: i ? font.bodyMedium : font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{p.text}</Text>
            </Pressable>
          )) : <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.list.bigEmpty}</Text>}
          <View style={{ flexDirection: "row", flexWrap: "wrap", columnGap: 18 }}>
            <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setPrioOpen(true); }} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{prios.length ? t.list.bigEdit : t.list.bigAdd}</Text>
            </Pressable>
            <Pressable accessibilityRole="button" onPress={() => go({ tab: "settings", settings: "s2" }, { tab: "quests" })} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.list.longTerm}</Text>
            </Pressable>
          </View>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.list.bigSub}</Text>
        </View>
      )}
      {prioOpen ? <PrioSheet user={user} player={player} onClose={() => setPrioOpen(false)} /> : null}
    </Frame>
  );
}
