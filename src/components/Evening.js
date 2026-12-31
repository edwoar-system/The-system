// The evening journal on the quest screen: today's log is already filled in, you add three short lines. Once it's
// written, one card shows this month in squares and opens the day again (components/YearPixels.js, DaySheet.js):
// before Dec 31 the journal was saved and then nowhere to be found.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { JOURNAL_COINS } from "../game/journal";
import { saveJournal } from "../lib/journal";
import { tapFeel } from "../lib/haptics";
import JournalForm from "./JournalForm";
import { Coins, Frame, Label } from "./sys";
import { MonthStrip, YearPage } from "./YearPixels";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { todayKey } from "../game/quests";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// "Your year ›": the whole year with every evening in it.
function YearLink({ user, player, at = null, label }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(true); }} hitSlop={10} style={{ minHeight: 32, justifyContent: "center" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{label}</Text>
      </Pressable>
      {open ? <YearPage user={user} player={player} at={at} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export default function Evening({ user, player, done, style }) {
  const { color, font } = useTheme();
  return (
    <Frame cut={14} style={style} contentStyle={{ padding: 16, gap: 12 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Label tone={color.hi}>{t.evening.title}</Label>
          <Coins value={JOURNAL_COINS} sign="+" size={13} />
        </View>
        <YearLink user={user} player={player} label={t.evening.year} />
      </View>
      <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{t.evening.lead}</Text>
      <View style={{ gap: 4 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.purple }}>{fill(t.evening.today, { n: done.length })}</Text>
        {done.length ? (
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{done.join(", ")}</Text>
        ) : <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.evening.nothing}</Text>}
      </View>
      <JournalForm date={todayKey()} label={t.evening.save} onSave={(lines) => saveJournal(user.uid, { ...lines, done })} />
    </Frame>
  );
}

// Tonight's journal is written: this month in squares, today's lit, and the way back to what you wrote.
export function DayClosed({ user, player, done, style }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const today = todayKey();
  const next = player?.journalLast?.date === today ? player.journalLast.tomorrow : "";
  return (
    <>
      <Pressable accessibilityRole="button" accessibilityLabel={`${t.evening.closed}. ${t.evening.readBack}`} onPress={() => { tapFeel(); setOpen(true); }} style={({ pressed }) => [{ opacity: pressed ? 0.8 : 1 }, style]}>
        <Frame kind="quiet" contentStyle={{ paddingVertical: 14, paddingHorizontal: 14, gap: 10 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", gap: 10 }}>
            <Label tone={color.hi}>{t.evening.closed}</Label>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.evening.readBack}</Text>
          </View>
          {player?.pixels?.days ? <MonthStrip pixels={player.pixels} today={today} doneToday={done.length} /> : null}
          {next ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}><Text style={{ fontFamily: font.bodyBold, color: "#FFFFFF" }}>{`${t.evening.tomorrowShort} `}</Text>{next}</Text> : null}
        </Frame>
      </Pressable>
      {open ? <YearPage user={user} player={player} at={today} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
