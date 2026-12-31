// On the quest board: the commute tap and the come-back ask (game/nudges.js). Small, quiet cards.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { commuteToday, lapsedSkill } from "../game/nudges";
import { skillById } from "../game/guild";
import { boardKey } from "../game/penalty";
import { getQuest } from "../lib/day";
import { lifeDay } from "../game/away";
import { answerLapse, logCommute } from "../lib/nudges";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Frame } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Btn({ label, onPress, strong, disabled }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: strong ? color.frame : alpha(color.accent, 0.24), opacity: disabled ? 0.5 : pressed ? 0.8 : 1 })}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: strong ? "#FFFFFF" : color.muted }}>{label}</Text>
    </Pressable>
  );
}

export default function Nudges({ user, player, onToast }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  const [gone, setGone] = useState({});
  const date = boardKey(player ?? {});
  const c = lifeDay(player, date) ? null : commuteToday(player, date);
  const day = player?.day?.date === date ? player.day : null;
  const onBoard = new Set([...(day?.mains ?? []), ...(day?.guild ?? []), ...(day?.side ? [day.side] : [])].map((m) => getQuest(m.id, player)?.skill).filter(Boolean));
  // Away, travelling or recovering (game/away.js): no commute or come-back asks today.
  const off = lifeDay(player, date);
  const lapse = off ? null : lapsedSkill(player, date, onBoard);
  const run = async (key, fn, text) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); doneFeel(); setGone((g) => ({ ...g, [key]: true })); if (text) onToast?.({ text }); } catch { onToast?.({ error: true, text: t.nudge.failed }); } finally { setBusy(false); }
  };
  const cards = [];
  if (c && !gone.commute) {
    cards.push(
      <Frame key="commute" kind="quiet" contentStyle={{ padding: 12, gap: 8 }}>
        <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{fill(t.nudge.commute[c.how], { min: c.minutes })}</Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Btn strong label={t.nudge.commuteYes} disabled={busy} onPress={() => run("commute", () => logCommute(user.uid, c, t.nudge.commuteNote), t.nudge.commuteLogged)} />
          <Btn label={t.nudge.notToday} onPress={() => { tapFeel(); setGone((g) => ({ ...g, commute: true })); }} />
        </View>
      </Frame>,
    );
  }
  if (lapse && !gone.lapse) {
    const name = skillById[lapse.id]?.name ?? lapse.id;
    cards.push(
      <Frame key="lapse" kind="quiet" tone={color.gold} contentStyle={{ padding: 12, gap: 8 }}>
        <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{fill(t.nudge.lapse, { name, n: lapse.n, days: lapse.ago })}</Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Btn strong label={t.nudge.lapseYes} disabled={busy} onPress={() => run("lapse", () => answerLapse(user.uid, lapse.id, "yes"), fill(t.nudge.lapseAdded, { name }))} />
          <Btn label={t.nudge.lapseLater} disabled={busy} onPress={() => run("lapse", () => answerLapse(user.uid, lapse.id, "later"))} />
          <Btn label={t.nudge.lapseNo} disabled={busy} onPress={() => run("lapse", () => answerLapse(user.uid, lapse.id, "no"))} />
        </View>
      </Frame>,
    );
  }
  return cards.length ? <View style={{ gap: 8 }}>{cards}</View> : null;
}
