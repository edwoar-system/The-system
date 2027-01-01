// One exercise on a page of its own: what it works (with the body map), how to do it, your best and your last sessions.
// From the exercise bank (GymHub.js), a muscle you tap on your body (Body.js) and an exercise in your workout
// (GymSession.js). GymPage and Back are the gym's page frame.
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import BodyMap from "./BodyMap";
import { Frame, Label } from "./sys";
import { exerciseById } from "../game/gym";
import { equipOf, regionOf } from "../game/gymPlus";
import { WEEK_TARGET, muscleById } from "../game/muscles";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
export const bestText = (b) => (b.w ? `${b.w} kg × ${b.r}` : `${b.r}`);
// Body map colours: a muscle fully worked by the exercise or workout shows as a full week's load.
export const asLoad = (muscles) => Object.fromEntries(Object.entries(muscles ?? {}).map(([m, k]) => [m, k * WEEK_TARGET]));

export function Back({ onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.gym.back}`}</Text>
    </Pressable>
  );
}

// A full-screen page of the gym (bank, an exercise, the workout editor).
export function GymPage({ onClose, children, keyboard = false }) {
  const { color } = useTheme();
  const insets = useSafeAreaInsets();
  const body = (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 36, paddingHorizontal: 14, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
        <Back onPress={onClose} />
        {children}
      </ScrollView>
    </View>
  );
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>{keyboard ? <KeyboardFit>{body}</KeyboardFit> : body}</SwipeBack>
    </Modal>
  );
}

export default function ExerciseInfo({ id, player, onClose }) {
  const { color, font } = useTheme();
  const e = exerciseById[id];
  if (!e) return null;
  const best = player.gymBest?.[id];
  const hist = (player.gymHist?.[id] ?? []).slice().reverse();
  return (
    <GymPage onClose={onClose}>
      <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{e.name}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{`${t.body.regions[regionOf(e)]} · ${t.gymPlus.equip[equipOf(e)]} · ${fill(t.gymPlus.setsReps, { s: e.sets ?? 3, r: e.reps ?? 10 })}`}</Text>
      <View style={{ alignItems: "center" }}><BodyMap load={asLoad(e.muscles)} width={280} /></View>
      {e.how ? <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 23, color: color.text }}>{e.how}</Text> : null}
      <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
        <Label tone={color.hi}>{t.gymPlus.works}</Label>
        {Object.entries(e.muscles ?? {}).sort((a, b) => b[1] - a[1]).map(([m, k]) => (
          <View key={m} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <Text style={{ width: 150, fontFamily: font.body, fontSize: 13, color: color.text }}>{muscleById[m]?.name ?? m}</Text>
            <View style={{ flex: 1, height: 6, backgroundColor: alpha(color.accent, 0.12) }}>
              <View style={{ width: `${Math.round(Math.min(1, k) * 100)}%`, height: "100%", backgroundColor: k >= 0.9 ? color.accent : alpha(color.accent, 0.5) }} />
            </View>
          </View>
        ))}
      </Frame>
      {best ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.gold }}>{fill(t.gym.best, { b: bestText(best) })}</Text> : null}
      {hist.length ? (
        <Frame cut={10} contentStyle={{ padding: 14, gap: 6 }}>
          <Label tone={color.hi}>{t.gymPlus.history}</Label>
          {hist.map((h, i) => (
            <View key={i} style={{ flexDirection: "row", gap: 12 }}>
              <Text style={{ width: 92, fontFamily: font.num, fontSize: 13, color: color.muted }}>{h.d}</Text>
              <Text style={{ flex: 1, fontFamily: font.num, fontSize: 13, color: color.text }}>{h.s.map((x) => (x.w ? `${x.w}×${x.r}` : `${x.r}`)).join("   ")}</Text>
            </View>
          ))}
        </Frame>
      ) : null}
    </GymPage>
  );
}
