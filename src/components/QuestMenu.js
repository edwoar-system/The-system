// The + QUEST menu (rebuilt Dec 29: it was seven see-through bars over the page, the last one half under the tab bar).
// One solid sheet in the order you need it: log what you did, get a quest, plan ahead.
import { useEffect, useRef } from "react";
import { Animated, Easing, Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Path, Polygon, Rect } from "react-native-svg";
import { Label, nativeDriver } from "./sys";
import { apDayN, apOn, apRun } from "../game/autopilot";
import { tapFeel } from "../lib/haptics";
import { t } from "../i18n";
import { alpha, useTheme } from "../theme";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// Drawn for this menu, one per line: what it does, not a decoration.
function Mark({ id, tone, size = 26 }) {
  const line = { fill: "none", stroke: tone, strokeWidth: 1.5 };
  const parts = {
    did: <><Polygon points="7,2 24,2 24,19 19,24 2,24 2,7" {...line} /><Path d="M8 13l4 4 7-8" {...line} strokeWidth={2} /></>,
    guild: <><Path d="M6 3h14v20l-7-5-7 5z" {...line} /><Path d="M13 7.5v7M9.5 11h7" {...line} /></>,
    urgent: <><Circle cx={13} cy={13} r={10.5} {...line} /><Path d="M13 7v7.5" {...line} strokeWidth={2.4} /><Rect x={11.8} y={17} width={2.4} height={2.4} fill={tone} /></>,
    autopilot: <><Circle cx={13} cy={13} r={10.5} {...line} /><Path d="M17.5 8.5l-3 6-6 3 3-6z" {...line} /></>,
    spread: <><Path d="M2 20h22" {...line} /><Rect x={3} y={12} width={4} height={8} fill={tone} fillOpacity={0.85} /><Rect x={11} y={8} width={4} height={12} fill={tone} fillOpacity={0.55} /><Rect x={19} y={14} width={4} height={6} fill={tone} fillOpacity={0.3} /></>,
    row: <>{[2, 10.5, 19].map((x, i) => <Rect key={x} x={x} y={10} width={6} height={6} fill={i < 2 ? tone : "none"} stroke={tone} strokeWidth={1.3} />)}<Path d="M8 13h2.5M16.5 13H19" {...line} /></>,
  };
  return <Svg width={size} height={size} viewBox="0 0 26 26">{parts[id]}</Svg>;
}

export default function QuestMenu({ player, date, busy, urgent, spread, urgentOpen, onPick, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const w = t.questMenu;
  const run = apRun(player);
  const go = (id) => { tapFeel(); onPick(id); };
  const gold = "#F6B45A";
  const up = useRef(new Animated.Value(90)).current;
  useEffect(() => { Animated.timing(up, { toValue: 0, duration: 240, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }).start(); }, [up]);

  const Tile = ({ id, title, sub, tone, disabled }) => (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled: !!disabled }} disabled={disabled} onPress={() => go(id)}
      style={({ pressed }) => ({ flex: 1, minHeight: 116, padding: 14, gap: 10, justifyContent: "space-between", borderWidth: 1, borderColor: tone, opacity: disabled ? 0.45 : 1,
        backgroundColor: pressed ? alpha(color.accent, 0.14) : alpha(color.accent, 0.04) })}>
      <Mark id={id} tone={tone} />
      <View style={{ gap: 2 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: tone === gold ? gold : "#FFFFFF" }}>{title}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.muted }}>{sub}</Text>
      </View>
    </Pressable>
  );
  const Row = ({ id, title, sub, tone, last }) => (
    <Pressable accessibilityRole="button" onPress={() => go(id)}
      style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 14, paddingVertical: 8, borderBottomWidth: last ? 0 : 1, borderBottomColor: alpha(color.accent, 0.13), backgroundColor: pressed ? alpha(color.accent, 0.08) : "transparent" })}>
      <Mark id={id} tone={tone} size={24} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{title}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.muted }}>{sub}</Text>
      </View>
      <Svg width={13} height={13} viewBox="0 0 24 24"><Path d="M9 5l7 7-7 7" fill="none" stroke={color.muted} strokeWidth={2} /></Svg>
    </Pressable>
  );

  return (
    // Fade, not slide: what you pick opens its own screen right away, and iOS drops that one while a slow close runs.
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={{ flex: 1, justifyContent: "flex-end" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.board.fabClose} onPress={onClose} style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: alpha(color.bg, 0.55) }} />
        <Animated.View style={{ transform: [{ translateY: up }], width: "100%", maxWidth: 560, alignSelf: "center", backgroundColor: color.btnBottom, borderTopWidth: 1, borderTopColor: color.frame, paddingHorizontal: 16, paddingTop: 16, paddingBottom: Math.max(insets.bottom, 12) + 6, gap: 14 }}>
          {/* What you did on your own: playing around, a real session, or pushing to your limit. */}
          <Pressable accessibilityRole="button" onPress={() => go("did")}
            style={({ pressed }) => ({ minHeight: 68, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 14, backgroundColor: pressed ? alpha(color.accent, 0.32) : alpha(color.accent, 0.18), borderLeftWidth: 3, borderLeftColor: color.accent })}>
            <Mark id="did" tone={color.accent} />
            <View style={{ flex: 1, gap: 1 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{t.did.button}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 17, color: color.text }}>{w.did}</Text>
            </View>
          </Pressable>

          <View style={{ gap: 8 }}>
            <Label tone={color.hi}>{w.get}</Label>
            <View style={{ flexDirection: "row", gap: 10 }}>
              <Tile id="guild" title={w.guild} sub={w.guildSub} tone={color.accent} />
              {urgent ? <Tile id="urgent" title={w.urgent} sub={urgentOpen ? w.urgentOpen : w.urgentSub} tone={gold} disabled={busy || urgentOpen} /> : null}
            </View>
          </View>

          <View>
            <Label tone={color.hi}>{w.plan}</Label>
            <Row id="autopilot" tone={color.purple} title={t.autopilot.button} sub={run && apOn(player, date) ? fill(w.apOn, { n: apDayN(run, date), of: run.days }) : run ? t.autopilot.buttonOnSub : w.ap} />
            {spread ? <Row id="spread" tone={color.hi} title={t.spread.button} sub={w.spread} /> : null}
            <Row id="row" tone={color.gold} title={t.rows.button} sub={w.row} last />
          </View>
        </Animated.View>
      </View>
    </Modal>
  );
}
