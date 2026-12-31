// "Something's different" (+ QUEST menu): a travel day, a holiday or a night out (game/away.js). AwaySheet sets
// it; AwayCard on Quests shows what's on (or coming tomorrow) and ends it.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton } from "./sys";
import { endAway, endNightOut, setAway, setNightOut } from "../lib/away";
import { doneFeel, tapFeel } from "../lib/haptics";
import { awayOn, recoveryOn } from "../game/away";
import { addDays } from "../game/streak";
import { todayKey } from "../game/quests";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const short = (d) => `${d.slice(8, 10)}-${d.slice(5, 7)}`;

function Chips({ list, on, pick, label }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {list.map((k) => {
        const sel = on === k;
        return (
          <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: sel }} onPress={() => { tapFeel(); pick(k); }}
            style={{ minHeight: 44, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: sel ? color.frame : alpha(color.accent, 0.25), backgroundColor: sel ? alpha(color.accent, 0.16) : "transparent" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: sel ? "#FFFFFF" : color.text }}>{label(k)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function AwaySheet({ user, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState(null); // travel | holiday | night
  const [when, setWhen] = useState("tomorrow");
  const [days, setDays] = useState(7);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const save = async () => {
    if (!kind || busy) return;
    setBusy(true); setErr(null);
    try {
      if (kind === "night") await setNightOut(user.uid, when === "last" ? "last" : "tonight");
      else await setAway(user.uid, kind, when === "today" ? "today" : "tomorrow", days);
      doneFeel(); onClose();
    } catch { setErr(t.away.failed); } finally { setBusy(false); }
  };
  const whens = kind === "night" ? ["tonight", "last"] : ["today", "tomorrow"];
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.away.back}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: "#FFFFFF" }}>{t.away.title}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted }}>{t.away.sub}</Text>
            {["travel", "holiday", "night"].map((k) => {
              const sel = kind === k;
              return (
                <Pressable key={k} accessibilityRole="radio" accessibilityState={{ selected: sel }}
                  onPress={() => { tapFeel(); setKind(k); setWhen(k === "night" ? "tonight" : "tomorrow"); }}
                  style={{ padding: 14, gap: 4, borderWidth: 1, borderColor: sel ? color.frame : alpha(color.accent, 0.22), backgroundColor: sel ? alpha(color.accent, 0.12) : "transparent" }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{t.away.kinds[k]}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.away.kindSub[k]}</Text>
                </Pressable>
              );
            })}
            {kind ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
                <Label tone={color.hi}>{t.away.when}</Label>
                <Chips list={whens} on={when} pick={setWhen} label={(k) => t.away.whens[k]} />
                {kind === "holiday" ? (
                  <>
                    <Label tone={color.hi}>{t.away.howLong}</Label>
                    <Chips list={[3, 5, 7, 10, 14, 21]} on={days} pick={setDays} label={(n) => fill(t.away.days, { n })} />
                  </>
                ) : null}
                <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.away.what[kind]}</Text>
                {err ? <Text style={{ fontFamily: font.body, fontSize: 13, color: "#F6B45A" }}>{err}</Text> : null}
                <SysButton label={t.away.save} onPress={save} disabled={busy} />
              </Frame>
            ) : null}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}

// On Quests: what's on today, or coming tomorrow, with a way to end or cancel it.
export function AwayCard({ user, player }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  const today = todayKey();
  const tomorrow = addDays(today, 1);
  const a = player?.away;
  let line = null;
  let end = null;
  if (awayOn(player, today)) {
    line = a.kind === "travel" ? t.away.cardTravel : fill(t.away.cardHoliday, { to: short(a.to) });
    end = () => endAway(user.uid);
  } else if (a?.from === tomorrow) {
    line = fill(t.away.cardSoon, { what: t.away.kinds[a.kind] });
    end = () => endAway(user.uid);
  } else if (recoveryOn(player, today)) {
    line = t.away.cardRecovery;
    end = () => endNightOut(user.uid);
  } else if (player?.nightOut?.date === today) {
    line = t.away.cardTonight;
    end = () => endNightOut(user.uid);
  }
  if (!line) return null;
  return (
    <Frame kind="quiet" contentStyle={{ padding: 14, gap: 6 }}>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{line}</Text>
      <Pressable accessibilityRole="button" disabled={busy} onPress={async () => { setBusy(true); try { await end(); } catch { /* banner */ } finally { setBusy(false); } }}
        style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.away.end}</Text>
      </Pressable>
    </Frame>
  );
}
