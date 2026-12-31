// The next rank on a skill's page: what it takes, in things you can go and do, and how far you are with each
// (game/trials.js has the words). There's no start and no clock: tap a part when you're ready for it, and what
// you've done stays done. Putting it on the quest board is a choice, not a step.
import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import Svg, { Path, Polygon } from "react-native-svg";
import { RANKS } from "../game/ladders";
import { isHabit, keptParts, trialAllowed, trialQuestId, trialState } from "../game/skills";
import { bestFor, forYou, rankLine, showResult, testHow } from "../game/trials";
import { startTrial, stopTrial } from "../lib/skills";
import { tapFeel } from "../lib/haptics";
import { Frame, Label, SysButton, hexPoints } from "./sys";
import { HelpDot } from "./Explain";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const AMBER = "#F6B45A";
const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Part({ text, sub, subTone, done, ratio = null, onPress }) {
  const { color, font } = useTheme();
  const w = 26, h = 29;
  return (
    <Pressable accessibilityRole={onPress ? "button" : "text"} accessibilityState={{ checked: !!done, disabled: !onPress }} accessibilityLabel={sub ? `${text}. ${sub}` : text} onPress={onPress} disabled={!onPress}
      style={({ pressed }) => ({ flexDirection: "row", gap: 12, paddingVertical: 11, borderTopWidth: 1, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
      <Svg width={w} height={h}>
        <Polygon points={hexPoints(w, h, 1)} fill={done ? color.frame : alpha(color.accent, 0.08)} stroke={color.frame} strokeOpacity={done ? 1 : 0.6} strokeWidth={1.3} />
        {done ? <Path d={`M${w * 0.3} ${h * 0.52} L${w * 0.45} ${h * 0.65} L${w * 0.71} ${h * 0.38}`} fill="none" stroke={color.panelBottom} strokeWidth={2.2} /> : null}
      </Svg>
      <View style={{ flex: 1, gap: 4, justifyContent: "center" }}>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: done ? color.muted : "#FFFFFF" }}>{text}</Text>
        {sub ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: subTone ?? color.muted }}>{sub}</Text> : null}
        {ratio != null ? <View style={{ height: 3, marginTop: 2, backgroundColor: alpha(color.accent, 0.16) }}><View style={{ height: 3, width: `${Math.round(ratio * 100)}%`, backgroundColor: color.frame }} /></View> : null}
      </View>
      {onPress ? <Text style={{ alignSelf: "center", fontFamily: font.bold, fontSize: 18, color: color.muted }}>›</Text> : null}
    </Pressable>
  );
}

// onOpen(questId): the part's own window, where you log it. The rank you aim for: the one you picked, a trial that's
// running, your own again when it's rusty, or the next.
export const trialTarget = (v, running, placement) => placement ?? (running && trialAllowed(v, running.rank) ? running.rank : v.rusty ? v.earned : v.rank + 1);

export default function RankTrial({ user, player, id, v, placement, setPlacement, onOpen }) {
  const { color, font } = useTheme();
  const w = t.trial;
  const L = v.ladder;
  const habit = isHabit(L);
  const entry = player.skills?.[id] ?? {};
  const running = player.trials?.[id];
  const kg = Number(player.profile?.weight) || 0;
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [further, setFurther] = useState(false);
  const target = trialTarget(v, running, placement);
  const retest = v.rusty && target === v.earned;
  if (!retest && v.rank >= v.max) return null;
  const here = running?.rank === target ? running : { rank: target, done: keptParts(running, target), board: false };
  const st = trialState(here, L, entry);
  const days = habit ? { have: v.next.count, need: v.next.need, done: v.next.count >= v.next.need } : null;
  const all = st.parts.length + (days ? 1 : 0);
  const met = st.parts.filter((p) => p.done).length + (days?.done ? 1 : 0);
  const how = habit ? null : testHow(L) ?? L.test;
  const board = st.board && running?.rank === target;
  const run = async (fn) => {
    if (busy) return;
    setBusy(true); setError(null); tapFeel();
    try { await fn(); } catch { setError(t.skills.failed); } finally { setBusy(false); }
  };
  const small = { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted };
  const subOf = (p) => {
    if (p.auto) return { sub: p.done ? fill(w.counted, { n: p.auto.have, unit: w.units[p.auto.unit] }) : fill(w.counting, { have: p.auto.have, need: p.auto.need, unit: w.units[p.auto.unit] }), ratio: p.done ? null : Math.min(1, p.auto.have / p.auto.need) };
    if (p.done) return { sub: p.value != null ? fill(w.did, { x: p.need ? showResult(p.value, p.need.unit) : p.value }) : null };
    const best = bestFor(id, p.need, player);
    if (best?.ok) return { sub: fill(w.enough, { x: showResult(best.value, p.need.unit) }), subTone: color.gold };
    if (best) return { sub: fill(w.best, { x: showResult(best.value, p.need.unit) }) };
    return {};
  };
  return (
    <Frame kind="premium" cut={16} style={{ marginTop: 22 }} contentStyle={{ padding: 16, gap: 6 }}>
      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Label tone={retest ? AMBER : color.hi}>{fill(retest ? w.retest : w.title, { rank: RANKS[target] })}</Label>
          <HelpDot term={retest ? "rust" : "trials"} size={18} />
        </View>
        {all > 1 ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{fill(w.met, { a: met, b: all })}</Text> : null}
      </View>
      <Text style={small}>{retest ? w.retestIntro : habit ? (st.parts.length ? w.habitBoth : w.habitDays) : fill(w.intro, { rank: RANKS[target] })}</Text>
      <View style={{ marginTop: 4 }}>
        {days ? <Part text={fill(L.freq === "weekly" ? w.onWeeks : w.onDays, { need: v.next.need, window: v.next.window })} done={days.done} sub={days.done ? null : fill(L.freq === "weekly" ? w.weeksSoFar : w.daysSoFar, { have: days.have, need: days.need })} ratio={days.done ? null : days.have / days.need} /> : null}
        {st.parts.map((p) => (
          <Part key={p.key} text={forYou(p.text, kg)} done={p.done} {...subOf(p)} onPress={p.done || p.auto ? null : () => onOpen(trialQuestId(id, target, p.key))} />
        ))}
      </View>
      {st.complete && !habit ? <Text style={{ ...small, color: color.gold }}>{w.ready}</Text> : null}
      {how && !st.parts.filter((p) => p.main).every((p) => p.done) ? <Text style={small}><Text style={{ fontFamily: font.bodyBold, color: color.text }}>{`${w.how} `}</Text>{how}</Text> : null}
      {error ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.dangerSoft }}>{error}</Text> : null}
      {st.parts.some((p) => !p.done && !p.auto) ? (board ? (
        <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(() => stopTrial(user.uid, id))} style={{ minHeight: 44, justifyContent: "center" }}>
          <Text style={{ ...small }}>{w.onBoard} <Text style={{ fontFamily: font.bodyBold, color: color.accent }}>{w.offBoard}</Text></Text>
        </Pressable>
      ) : <SysButton label={w.toBoard} onPress={() => run(() => startTrial(user.uid, id, target))} disabled={busy} style={{ marginTop: 8 }} />) : null}
      {!retest && !habit && v.rank + 2 <= v.max ? (
        <View style={{ marginTop: 6, borderTopWidth: 1, borderTopColor: color.line }}>
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: further }} onPress={() => { tapFeel(); setFurther((x) => !x); }} style={{ minHeight: 46, justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`${w.further} ${further ? "▴" : "▾"}`}</Text>
          </Pressable>
          {further ? (
            <View style={{ gap: 6 }}>
              <Text style={small}>{w.furtherSub}</Text>
              {RANKS.map((r, i) => (i > v.rank && i <= v.max ? (
                <Pressable key={r} accessibilityRole="radio" accessibilityState={{ selected: target === i }} onPress={() => { tapFeel(); setPlacement(i); }}
                  style={{ minHeight: 46, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 12, paddingVertical: 8, borderWidth: 1, borderColor: target === i ? color.purple : alpha(color.accent, 0.2), backgroundColor: target === i ? alpha(color.purple, 0.14) : "transparent" }}>
                  <Text style={{ width: 26, fontFamily: font.num, fontSize: 17, color: target === i ? "#FFFFFF" : color.text }}>{r}</Text>
                  <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: target === i ? "#FFFFFF" : color.muted }}>{rankLine(L, i, kg)}</Text>
                </Pressable>
              ) : null))}
            </View>
          ) : null}
        </View>
      ) : null}
    </Frame>
  );
}
