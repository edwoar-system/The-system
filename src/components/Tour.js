// "How The System works": a tour of the real app. Each step switches to the tab it explains (you see the real
// screen, dimmed, behind the card) and points at that tab in the tab bar. Shown once on a new player's first
// open (`players.tour = "new"` from createPlayer → "seen"), and any time from Settings → How The System works.
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, Text, View, useWindowDimensions } from "react-native";
import { Frame, Label, SysButton, nativeDriver } from "./sys";
import { useTheme } from "../theme";
import { t } from "../i18n";

const TABS = ["status", "quests", "skills", "learn", "friends", "settings"];
// Each step: which tab shows behind it and is pointed at (null = no pointer), and its text in t.tour.steps.
export const TOUR = [
  { id: "hello", tab: "quests", point: null },
  { id: "quests", tab: "quests", point: "quests" },
  { id: "log", tab: "quests", point: null, corner: "plus" },
  { id: "status", tab: "status", point: "status" },
  { id: "skills", tab: "skills", point: "skills" },
  { id: "learn", tab: "learn", point: "learn" },
  { id: "friends", tab: "friends", point: "friends" },
  { id: "settings", tab: "settings", point: "settings" },
  { id: "coins", tab: "quests", point: null, corner: "coins" },
  { id: "go", tab: "quests", point: null },
];

// barH = the tab bar's height (the tour leaves it visible and points at it). onTab(id) switches the real tab.
export default function Tour({ barH = 64, onTab, onClose }) {
  const { color, font } = useTheme();
  const { width } = useWindowDimensions();
  const [i, setI] = useState(0);
  const step = TOUR[i];
  const text = t.tour.steps[step.id];
  const fade = useRef(new Animated.Value(0)).current;
  const bob = useRef(new Animated.Value(0)).current;

  useEffect(() => { onTab?.(step.tab); }, [step.tab]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    fade.setValue(0);
    Animated.timing(fade, { toValue: 1, duration: 260, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }).start();
  }, [i, fade]);
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(bob, { toValue: 1, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }),
      Animated.timing(bob, { toValue: 0, duration: 520, easing: Easing.inOut(Easing.quad), useNativeDriver: nativeDriver }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [bob]);

  const last = i === TOUR.length - 1;
  const slot = width / TABS.length;
  const pointX = step.point ? TABS.indexOf(step.point) * slot + slot / 2 : null;
  const arrowY = bob.interpolate({ inputRange: [0, 1], outputRange: [0, 6] });

  return (
    <View accessibilityViewIsModal style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0 }} pointerEvents="box-none">
      {/* The app behind, dimmed (the tab bar stays clear so you can see what's pointed at). */}
      <View style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: barH, backgroundColor: "rgba(1,4,10,0.8)" }} />
      {/* Where the + button and the coins are, for the steps about them. */}
      {step.corner === "coins" ? (
        <Animated.Text style={{ position: "absolute", right: 30, top: 70, fontSize: 26, color: color.gold, transform: [{ translateY: arrowY }, { rotate: "180deg" }] }}>▼</Animated.Text>
      ) : null}
      {step.corner === "plus" ? (
        <Animated.Text style={{ position: "absolute", right: 34, bottom: barH + 86, fontSize: 26, color: color.accent, transform: [{ translateY: arrowY }] }}>▼</Animated.Text>
      ) : null}
      <View style={{ position: "absolute", left: 0, right: 0, bottom: barH + (step.point ? 34 : 16), paddingHorizontal: 14, alignItems: "center" }}>
        <Animated.View style={{ width: "100%", maxWidth: 520, opacity: fade, transform: [{ translateY: fade.interpolate({ inputRange: [0, 1], outputRange: [12, 0] }) }] }}>
          <Frame cut={14} kind="glow" contentStyle={{ padding: 18, gap: 10 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Label tone={color.hi}>{text.kicker}</Label>
              <Text style={{ fontFamily: font.num, fontSize: 12, color: color.muted }}>{`${i + 1}/${TOUR.length}`}</Text>
            </View>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 21, lineHeight: 27, color: "#FFFFFF" }}>{text.title}</Text>
            {text.lines.map((l) => (
              <View key={l} style={{ flexDirection: "row", gap: 8 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 14, color: color.accent }}>›</Text>
                <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{l}</Text>
              </View>
            ))}
            {text.why ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, fontStyle: "italic" }}>{text.why}</Text> : null}
            <View style={{ flexDirection: "row", gap: 10, alignItems: "center", marginTop: 4 }}>
              {i > 0 ? (
                <Pressable accessibilityRole="button" onPress={() => setI(i - 1)} style={{ minHeight: 44, minWidth: 60, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.tour.back}</Text>
                </Pressable>
              ) : (
                <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, minWidth: 60, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.tour.skip}</Text>
                </Pressable>
              )}
              <SysButton label={last ? t.tour.done : t.tour.next} onPress={() => (last ? onClose() : setI(i + 1))} style={{ flex: 1 }} />
            </View>
          </Frame>
        </Animated.View>
      </View>
      {pointX != null ? (
        <Animated.Text pointerEvents="none" style={{ position: "absolute", bottom: barH + 4, left: pointX - 10, width: 20, textAlign: "center", fontSize: 22, color: color.accent, transform: [{ translateY: arrowY }] }}>▼</Animated.Text>
      ) : null}
    </View>
  );
}
