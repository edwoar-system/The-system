// The evening journal on the quest screen: today's log is already filled in, you add three short lines. Did you write
// down who you want to become (profile.bestSelf)? Then it stands above that log, which is the proof of it: each thing
// you did lights up, one by one (Jan 1, from a reel about "evidence" for who you're becoming). Once it's written, one card shows this month in squares and opens the day again (components/YearPixels.js, DaySheet.js):
// before Dec 31 the journal was saved and then nowhere to be found.
import { useEffect, useState } from "react";
import { Animated, Easing, Pressable, Text, View } from "react-native";
import { JOURNAL_COINS } from "../game/journal";
import { saveJournal } from "../lib/journal";
import { showClear } from "../lib/popup";
import { tapFeel } from "../lib/haptics";
import JournalForm from "./JournalForm";
import { LitArt } from "./Lights";
import { Coins, Frame, Label, nativeDriver, useStill } from "./sys";
import { MonthStrip, YearPage } from "./YearPixels";
import { alpha, useTheme } from "../theme";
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

// One thing you did: a lit square that switches on after the one before it.
function Proof({ text, at }) {
  const { color, font } = useTheme();
  const still = useStill();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) { v.setValue(1); return undefined; }
    const a = Animated.timing(v, { toValue: 1, duration: 380, delay: 250 + Math.min(at, 12) * 110, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver });
    a.start();
    return () => a.stop();
  }, [v, at, still]);
  return (
    <View style={{ flexDirection: "row", gap: 11 }}>
      <View style={{ width: 10, height: 10, marginTop: 5, backgroundColor: alpha(color.accent, 0.13) }}>
        <Animated.View style={{ position: "absolute", left: -9, top: -9, opacity: v, transform: [{ scale: v.interpolate({ inputRange: [0, 0.6, 1], outputRange: [0.4, 1.25, 1] }) }] }}><LitArt parts={{ 3: "M0 0h7l3 3v7h-10z" }} w={10} h={10} pad={9} bloom={0.7} /></Animated.View>
      </View>
      <Text style={{ flex: 1, fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{text}</Text>
    </View>
  );
}

export default function Evening({ user, player, done, style }) {
  const { color, font } = useTheme();
  const who = String(player?.profile?.bestSelf ?? "").trim();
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
      {who ? (
        <View style={{ gap: 5 }}>
          <Label tone={color.muted} style={{ fontSize: 11 }}>{t.evening.who}</Label>
          <Text numberOfLines={4} style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: "#FFFFFF" }}>{who}</Text>
        </View>
      ) : null}
      <View style={{ gap: 7 }}>
        <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 10 }}>
          <Label tone={who ? color.muted : color.purple} style={{ fontSize: 11 }}>{who ? t.evening.evidence : fill(t.evening.today, { n: done.length })}</Label>
          {who && done.length ? <Text style={{ fontFamily: font.num, fontSize: 15, color: color.purple }}>{done.length}</Text> : null}
        </View>
        {done.length ? done.map((x, i) => <Proof key={`${i}${x}`} text={x} at={i} />)
          : <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.evening.nothing}</Text>}
      </View>
      <JournalForm date={todayKey()} label={t.evening.save} onSave={async (lines) => {
        // It did the journal quest on your board: that one's moment (and the big one when it was the last).
        const { r } = await saveJournal(user.uid, { ...lines, done });
        if (r) showClear({ title: r.title, coins: (r.coins ?? 0) + (r.bonus ?? 0), bonus: r.bonus, xp: r.xp, streak: r.streak, allClear: r.allClear, loot: r.loot ?? null, skills: ["journal"] });
      }} />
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
