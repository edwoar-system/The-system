// The gym (the big card in Skills, thesystem://do/gym): today's session, this week's challenge, your own
// workouts, your split, sports logged without details, your bests and the exercise bank. Rules in game/gym.js
// and game/gymPlus.js; sessions are logged in GymSession.js.
// Today's session on the board opens on the quest board (onGymQuest), so it counts like any quest there
// (clear window, proof, body report). Your own workouts and sports are "I did something" and log right here.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import SwipeBack, { HOME_W } from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import GymSession from "./GymSession";
import GymSetup, { ExercisePicker } from "./GymSetup";
import DidIt from "./DidIt";
import Routine from "./Routine";
import BodyMap from "./BodyMap";
import { Coins, Frame, Glow, Label, SysButton } from "./sys";
import { EXERCISES, TEMPLATES, dayMinutes, dayMuscles, exerciseById, nextFilledDay, weekdayOf } from "../game/gym";
import { EQUIP, MAX_WORKOUTS, SPORT_ACTS, WEEKLY_COINS, deloadDue, deloadNow, equipOf, lastWeeks, makeWorkout, mondayOf, regionOf, searchBank, weeklyChallenge } from "../game/gymPlus";
import { REGIONS, WEEK_TARGET, muscleById } from "../game/muscles";
import { activityById } from "../game/activities";
import { routineById, routineMinutes } from "../game/routines";
import { byName } from "../game/guild";
import { todayKey } from "../game/quests";
import { currentDay } from "../lib/day";
import { claimWeekly, saveWorkouts, startDeload } from "../lib/gym";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const mainNames = (e) => Object.entries(e?.muscles ?? {}).filter(([, k]) => k >= 0.9).map(([m]) => muscleById[m]?.name).filter(Boolean).join(", ");
const kg = (n) => Math.round(n ?? 0).toLocaleString("en-US");
const bestText = (b) => (b.w ? `${b.w} kg × ${b.r}` : `${b.r}`);
// Why a gym day isn't on today's board (the board's rules, game/boardRules.js).
const OFF = ["sick", "back", "challenge", "injury", "easy", "small"];
// Ready-made routines for home: stretching first (rest days), then bodyweight days.
const HOME_ROUTINES = ["stretchMorning", "stretchFull", "splits", "abs5", "homeFull", "pushHome", "pullBar", "legsHome"];
const offReason = (day) => OFF.find((id) => (day.rules ?? []).some((n) => n.id === id)) ?? "other";
// Body map colours: a muscle fully worked by the exercise or workout shows as a full week's load.
const asLoad = (muscles) => Object.fromEntries(Object.entries(muscles ?? {}).map(([m, k]) => [m, k * WEEK_TARGET]));

function Chip({ label, on, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ minHeight: 38, paddingHorizontal: 11, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
    </Pressable>
  );
}

function Back({ onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.gym.back}`}</Text>
    </Pressable>
  );
}

// A full-screen page of the gym (bank, an exercise, the workout editor).
function Page({ onClose, children, keyboard = false }) {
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

// One exercise: what it works (with the body map), how to do it, your best and your last sessions.
function ExerciseInfo({ id, player, onClose }) {
  const { color, font } = useTheme();
  const e = exerciseById[id];
  if (!e) return null;
  const best = player.gymBest?.[id];
  const hist = (player.gymHist?.[id] ?? []).slice().reverse();
  return (
    <Page onClose={onClose}>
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
    </Page>
  );
}

// The exercise bank: search, body region and equipment, A to Z. Tap one for its page.
function Bank({ player, onClose }) {
  const { color, font } = useTheme();
  const [q, setQ] = useState("");
  const [region, setRegion] = useState(null);
  const [equip, setEquip] = useState(null);
  const [info, setInfo] = useState(null);
  const list = searchBank({ q, region, equip });
  const SHOW = 100;
  return (
    <Page onClose={onClose}>
      <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.gymPlus.bankTitle}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.gymPlus.bankSub, { n: EXERCISES.length })}</Text>
      <TextInput value={q} onChangeText={setQ} placeholder={t.gym.search} placeholderTextColor={alpha(color.muted, 0.75)} accessibilityLabel={t.gym.search} autoCorrect={false} clearButtonMode="while-editing" returnKeyType="search"
        style={{ minHeight: 46, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Chip label={t.gymPlus.all} on={!region} onPress={() => setRegion(null)} />
        {REGIONS.map((r) => <Chip key={r} label={t.body.regions[r]} on={region === r} onPress={() => { tapFeel(); setRegion(region === r ? null : r); }} />)}
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        <Chip label={t.gymPlus.all} on={!equip} onPress={() => setEquip(null)} />
        {EQUIP.map((k) => <Chip key={k} label={t.gymPlus.equip[k]} on={equip === k} onPress={() => { tapFeel(); setEquip(equip === k ? null : k); }} />)}
      </View>
      <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
        {list.length ? list.slice(0, SHOW).map((e, i) => (
          <Pressable key={e.id} accessibilityRole="button" onPress={() => setInfo(e.id)}
            style={({ pressed }) => ({ minHeight: 54, paddingVertical: 8, borderTopWidth: i ? 1 : 0, borderTopColor: color.line, opacity: pressed ? 0.7 : 1, flexDirection: "row", alignItems: "center", gap: 10 })}>
            <View style={{ flex: 1, gap: 2 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{e.name}</Text>
              <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{[mainNames(e), t.gymPlus.equip[equipOf(e)]].filter(Boolean).join(" · ")}</Text>
            </View>
            {player.gymBest?.[e.id] ? <Text style={{ fontFamily: font.num, fontSize: 13, color: color.gold }}>{bestText(player.gymBest[e.id])}</Text> : null}
          </Pressable>
        )) : <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted, paddingVertical: 12 }}>{t.gymPlus.noMatch}</Text>}
        {list.length > SHOW ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted, paddingVertical: 10 }}>{fill(t.gymPlus.more, { n: list.length - SHOW })}</Text> : null}
      </Frame>
      {info ? <ExerciseInfo id={info} player={player} onClose={() => setInfo(null)} /> : null}
    </Page>
  );
}

// Your own workout: a name and exercises (sets × reps) from the bank, with the body map of what it trains.
function WorkoutEditor({ user, player, workout, onClose }) {
  const { color, font } = useTheme();
  const [w, setW] = useState(() => workout ?? { ...makeWorkout(""), name: "" });
  const [adding, setAdding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const list = player.workouts ?? [];
  async function write(next) {
    setBusy(true);
    setError(false);
    try { await saveWorkouts(user.uid, next); doneFeel(); onClose(); } catch { setError(true); setBusy(false); }
  }
  const save = () => write(workout ? list.map((x) => (x.id === w.id ? { ...w, name: w.name.trim() } : x)) : [...list, { ...w, name: w.name.trim() }]);
  const remove = () => write(list.filter((x) => x.id !== w.id));
  const step = (k, field, d) => setW((cur) => ({ ...cur, ex: cur.ex.map((x, i) => (i === k ? { ...x, [field]: Math.max(1, Math.min(field === "sets" ? 10 : 50, (x[field] ?? 1) + d)) } : x)) }));
  const up = (k) => setW((cur) => { const ex = [...cur.ex]; [ex[k - 1], ex[k]] = [ex[k], ex[k - 1]]; return { ...cur, ex }; });
  return (
    <Page onClose={onClose} keyboard>
      <TextInput value={w.name} onChangeText={(name) => setW((cur) => ({ ...cur, name: name.slice(0, 40) }))} placeholder={t.gymPlus.workoutName} placeholderTextColor={alpha(color.muted, 0.75)} accessibilityLabel={t.gymPlus.workoutName}
        style={{ minHeight: 52, paddingHorizontal: 12, fontFamily: font.bold, fontSize: 20, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
      {w.ex.length ? (
        <View style={{ alignItems: "center" }}><BodyMap load={asLoad(dayMuscles(w.ex))} width={240} /></View>
      ) : <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.gymPlus.emptyWorkout}</Text>}
      {w.ex.map((x, k) => {
        const e = exerciseById[x.id];
        return (
          <Frame key={`${x.id}-${k}`} cut={10} contentStyle={{ padding: 12, gap: 8 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{e?.name ?? x.id}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{mainNames(e)}</Text>
              </View>
              {k ? <Pressable accessibilityRole="button" accessibilityLabel={`${e?.name ?? ""} ↑`} onPress={() => up(k)} hitSlop={8} style={{ minWidth: 32, minHeight: 36, alignItems: "center", justifyContent: "center" }}><Text style={{ fontFamily: font.bold, fontSize: 16, color: color.muted }}>↑</Text></Pressable> : null}
              <Pressable accessibilityRole="button" onPress={() => setW((cur) => ({ ...cur, ex: cur.ex.filter((_, i) => i !== k) }))} hitSlop={8} style={{ minHeight: 36, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.gym.remove}</Text>
              </Pressable>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 14, flexWrap: "wrap" }}>
              {["sets", "reps"].map((f) => (
                <View key={f} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.gym[f]}</Text>
                  <Chip label="−" onPress={() => step(k, f, -1)} />
                  <Text style={{ minWidth: 26, textAlign: "center", fontFamily: font.num, fontSize: 16, color: "#FFFFFF" }}>{x[f]}</Text>
                  <Chip label="+" onPress={() => step(k, f, 1)} />
                </View>
              ))}
            </View>
          </Frame>
        );
      })}
      <SysButton label={t.gym.addExercise} tone={color.line} onPress={() => setAdding(true)} />
      {error ? <Text style={{ fontFamily: font.body, fontSize: 13, color: "#F6B45A" }}>{t.gymPlus.failed}</Text> : null}
      <SysButton label={t.gymPlus.saveWorkout} disabled={busy || !w.name.trim() || !w.ex.length} onPress={save} />
      {workout ? (
        <Pressable accessibilityRole="button" onPress={remove} disabled={busy} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.gymPlus.deleteWorkout}</Text>
        </Pressable>
      ) : null}
      {adding ? (
        <ExercisePicker have={w.ex.map((x) => x.id)} onClose={() => setAdding(false)}
          onPick={(id) => { setW((cur) => ({ ...cur, ex: [...cur.ex, { id, sets: exerciseById[id].sets ?? 3, reps: exerciseById[id].reps ?? 10 }] })); setAdding(false); }} />
      ) : null}
    </Page>
  );
}

// The big card at the top of Skills: what's on in the gym today, and this week.
export function GymCard({ user, player, onPress }) {
  const { color, font } = useTheme();
  const today = todayKey();
  const day = currentDay(player, user.uid);
  const days = player.gym?.days?.length ? player.gym.days : null;
  const onBoard = [...(day.mains ?? []), ...(day.guild ?? [])].find((x) => x.id.startsWith("gs:"));
  const boardDay = onBoard && days ? days[Number(onBoard.id.split(":")[1])] ?? null : null;
  const week = player.gymWeek?.key === mondayOf(today) ? player.gymWeek : { n: 0 };
  const goal = player.gym?.mode === "free" ? player.gym.perWeek ?? 3 : player.gym?.weekdays?.length || 0;
  const line = boardDay ? (onBoard.done ? t.gymPlus.cardDone : fill(t.gymPlus.cardToday, { name: boardDay.name })) : null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={[t.gymPlus.card, line].filter(Boolean).join(". ")} onPress={onPress} style={({ pressed }) => ({ opacity: pressed ? 0.85 : 1 })}>
      <Frame kind="premium" cut={16} contentStyle={{ padding: 16, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Svg width={34} height={34} viewBox="0 0 24 24">
            <Path d="M2.5 9.5v5M5 7.5v9M19 7.5v9M21.5 9.5v5M5 12h14" fill="none" stroke={color.accent} strokeWidth={1.8} strokeLinecap="round" />
          </Svg>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: font.bold, fontSize: 20, letterSpacing: 3, color: "#FFFFFF" }}>{t.gymPlus.card}</Text>
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: line ? color.accent : color.muted }}>{line ?? fill(t.gymPlus.cardSub, { n: EXERCISES.length })}</Text>
          </View>
          <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M9 5l7 7-7 7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
          {lastWeeks(player, today).map((w) => (
            <View key={w.key} style={{ flex: 1, height: 6, backgroundColor: w.trained ? color.purple : alpha(color.accent, 0.14) }} />
          ))}
          {goal ? <Text style={{ marginLeft: 6, fontFamily: font.num, fontSize: 12, color: (week.n ?? 0) >= goal ? color.gold : color.muted }}>{fill((week.n ?? 0) >= goal ? t.gymPlus.cardWeekDone : t.gymPlus.cardWeek, { n: week.n ?? 0, of: goal })}</Text> : null}
        </View>
      </Frame>
    </Pressable>
  );
}

export default function GymHub({ user, player, onClose, onGymQuest }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [session, setSession] = useState(null); // { questId, slot } | { workout }
  const [setup, setSetup] = useState(false);
  const [edit, setEdit] = useState(null); // a workout to edit ({} = a new one)
  const [bank, setBank] = useState(false);
  const [info, setInfo] = useState(null);
  const [did, setDid] = useState(null); // { act } | {}: "I did something", maybe on a sport
  const [routine, setRoutine] = useState(null); // a ready-made home or stretching routine
  const [msg, setMsg] = useState(null);
  const today = todayKey();
  const gym = player.gym;
  const days = gym?.days?.length ? gym.days : null;
  const day = currentDay(player, user.uid);
  // Today's gym quest on the board: a main quest on a fixed gym day, a planned extra in "times a week".
  const onBoard = [...(day.mains ?? []).map((m) => ({ ...m, slot: "main" })), ...(day.guild ?? []).map((g) => ({ ...g, slot: "guild" }))].find((x) => x.id.startsWith("gs:"));
  const boardDay = onBoard && days ? days[Number(onBoard.id.split(":")[1])] ?? null : null;
  const nextIndex = days ? nextFilledDay(gym) : null;
  const nextDay = nextIndex != null ? days[nextIndex] : null;
  const week = player.gymWeek?.key === mondayOf(today) ? player.gymWeek : { n: 0, sets: 0, vol: 0 };
  const ch = weeklyChallenge(player, today);
  const workouts = player.workouts ?? [];
  const bests = Object.entries(player.gymBest ?? {}).filter(([id]) => exerciseById[id]).sort((a, b) => (b[1].w ?? 0) - (a[1].w ?? 0) || (b[1].r ?? 0) - (a[1].r ?? 0)).slice(0, 8);
  const sports = SPORT_ACTS.map((id) => activityById[id]).filter(Boolean).sort(byName);

  // A session or a sport logged here: what it earned, right where you are.
  function logged(r) {
    if (!r) return;
    const lines = [fill(t.gymPlus.logged, { c: (r.coins ?? 0) + (r.bonus ?? 0), x: r.xp ?? 0 })];
    if (r.levelUp) lines.push(fill(t.gymPlus.levelUp, { n: r.levelUp }));
    setMsg(lines.join(" "));
  }
  function startToday() {
    tapFeel();
    if (onGymQuest) onGymQuest({ id: onBoard.id, slot: onBoard.slot });
    else setSession({ questId: onBoard.id, slot: onBoard.slot });
  }
  async function claim() {
    try { const r = await claimWeekly(user.uid); doneFeel(); setMsg(fill(t.gymPlus.claimed, { c: r.coins, x: r.xp })); } catch { setMsg(t.gymPlus.failed); }
  }

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 14, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Glow height={420} at={0.18} />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Back onPress={onClose} />
              <View style={{ marginRight: HOME_W }}><Coins value={player.coins ?? 0} size={18} /></View>
            </View>
            <Text accessibilityRole="header" style={{ textAlign: "center", fontFamily: font.bold, fontSize: 28, letterSpacing: 1, color: "#FFFFFF" }}>{t.gymPlus.title}</Text>
            {msg ? <Text accessibilityLiveRegion="polite" style={{ textAlign: "center", fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.gold }}>{msg}</Text> : null}

            {/* Today */}
            <Frame kind="premium" cut={14} contentStyle={{ padding: 16, gap: 8 }}>
              <Label tone={color.hi}>{t.gymPlus.today}</Label>
              {boardDay && !onBoard.done ? (
                <>
                  <Text style={{ fontFamily: font.bold, fontSize: 22, color: "#FFFFFF" }}>{fill(t.gym.dayTitle, { name: boardDay.name })}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(boardDay.ex.length === 1 ? t.gym.dayLineOne : t.gymPlus.todayLine, { n: boardDay.ex.length, min: dayMinutes(boardDay) })}</Text>
                  <SysButton label={t.gymPlus.start} onPress={startToday} />
                  {onGymQuest ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.gymPlus.startHint}</Text> : null}
                </>
              ) : boardDay ? (
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: color.accent }}>{t.gymPlus.doneToday}</Text>
              ) : nextDay ? (
                <>
                  <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 21, color: color.text }}>
                    {gym.mode === "free" ? fill(t.gymPlus.freeDone, { n: week.n ?? 0, of: gym.perWeek ?? 3 })
                      : gym.weekdays?.includes(weekdayOf(today)) ? fill(t.gymPlus.offBoard, { why: t.gymPlus.offWhy[offReason(day)] })
                      : fill(t.gymPlus.restDay, { name: nextDay.name })}
                  </Text>
                  <Pressable accessibilityRole="button" onPress={() => setSession({ workout: { ...nextDay, id: `split${nextIndex}`, splitDay: nextIndex } })} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{fill(t.gymPlus.anyway, { name: nextDay.name })}</Text>
                  </Pressable>
                </>
              ) : days ? (
                <>
                  <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 21, color: color.text }}>{t.gymPlus.splitEmpty}</Text>
                  <SysButton label={t.gym.edit} onPress={() => setSetup(true)} />
                </>
              ) : (
                <>
                  <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 21, color: color.text }}>{t.gymPlus.noSplit}</Text>
                  <SysButton label={t.gymPlus.setUp} onPress={() => setSetup(true)} />
                </>
              )}
              {/* Just train: an empty session, exercises added as you go (GymSession "+ Add exercise"). */}
              <Pressable accessibilityRole="button" onPress={() => setSession({ workout: { id: "free", name: t.gymPlus.freeName, ex: [] } })} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.gymPlus.freeStart}</Text>
              </Pressable>
              <Text style={{ marginTop: 4, fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.gymPlus.weekLine, { sessions: week.n === 1 ? t.gymPlus.sessionsOne : fill(t.gymPlus.sessionsN, { n: week.n ?? 0 }), sets: week.sets === 1 ? t.gymPlus.setsOne : fill(t.gymPlus.setsN, { n: week.sets ?? 0 }), kg: kg(week.vol) })}</Text>
              {/* The last 8 weeks: a square per week you trained. */}
              <View accessibilityLabel={`${t.gymPlus.weeks}: ${lastWeeks(player, today).filter((w) => w.trained).length} / 8`} style={{ flexDirection: "row", alignItems: "center", gap: 5 }}>
                <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted, marginRight: 4 }}>{t.gymPlus.weeks}</Text>
                {lastWeeks(player, today).map((w) => (
                  <View key={w.key} style={{ width: 14, height: 14, borderWidth: 1, borderColor: w.now ? color.frame : alpha(color.accent, 0.25), backgroundColor: w.trained ? color.purple : "transparent" }} />
                ))}
              </View>
              {deloadNow(player, today) ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.purple }}>{t.gymPlus.deloadOn}</Text>
                : deloadDue(player, today) ? (
                  <View style={{ gap: 4, marginTop: 4, padding: 10, borderWidth: 1, borderColor: alpha(color.purple, 0.4) }}>
                    <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{t.gymPlus.deloadDue}</Text>
                    <Pressable accessibilityRole="button" onPress={() => startDeload(user.uid).catch(() => setMsg(t.gymPlus.failed))} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.gymPlus.deloadStart}</Text>
                    </Pressable>
                  </View>
                ) : null}
            </Frame>

            {/* This week's challenge (the same for everyone that week). */}
            <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.gold}>{t.gymPlus.weeklyTitle}</Label>
              <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{fill(t.gymPlus.weekly[ch.id], { n: kg(ch.goal) })}</Text>
              <View style={{ height: 6, backgroundColor: alpha(color.gold, 0.14) }}>
                <View style={{ width: `${Math.round((ch.value / ch.goal) * 100)}%`, height: "100%", backgroundColor: color.gold }} />
              </View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40 }}>
                <Text style={{ flex: 1, fontFamily: font.num, fontSize: 14, color: color.text }}>{`${kg(ch.value)} / ${kg(ch.goal)}`}</Text>
                {ch.claimed ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{t.gymPlus.claimedShort}</Text>
                  : ch.done ? <SysButton label={fill(t.gymPlus.claim, { c: WEEKLY_COINS })} onPress={claim} style={{ minWidth: 130 }} />
                  : <Coins value={WEEKLY_COINS} sign="+" size={14} />}
              </View>
            </Frame>

            {/* Your own workouts */}
            <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.hi}>{t.gymPlus.myWorkouts}</Label>
              {!workouts.length ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.gymPlus.noWorkouts}</Text> : null}
              {workouts.map((w) => (
                <View key={w.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: color.line }}>
                  <Pressable accessibilityRole="button" accessibilityHint={t.gymPlus.editWorkout} onPress={() => setEdit(w)} style={{ flex: 1, gap: 2, minHeight: 44, justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{w.name}</Text>
                    <Text numberOfLines={1} style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{w.ex.map((x) => exerciseById[x.id]?.name).filter(Boolean).join(", ")}</Text>
                  </Pressable>
                  <SysButton label={t.gymPlus.go} onPress={() => setSession({ workout: w })} style={{ minWidth: 76 }} />
                </View>
              ))}
              {workouts.length < MAX_WORKOUTS ? <SysButton label={t.gymPlus.newWorkout} tone={color.line} onPress={() => setEdit({})} /> : null}
            </Frame>

            {/* Your split */}
            <Pressable accessibilityRole="button" onPress={() => setSetup(true)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
              <Frame cut={12} contentStyle={{ padding: 14, gap: 4 }}>
                <Label tone={color.hi}>{t.gymPlus.split}</Label>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{days ? `${TEMPLATES[gym.template]?.name ?? t.gymPlus.ownSplit}: ${days.map((d) => d.name).join(" · ")}` : t.gymPlus.noSplit}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{days ? (gym.mode === "free" ? fill(t.gymPlus.perWeekLine, { n: gym.perWeek ?? 3 }) : t.gymPlus.fixedLine) : t.gymPlus.splitSub}</Text>
              </Frame>
            </Pressable>

            {/* Sports and matches, logged without details */}
            <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.hi}>{t.gymPlus.activities}</Label>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.gymPlus.activitiesSub}</Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {sports.map((a) => <Chip key={a.id} label={a.name} onPress={() => { tapFeel(); setDid({ act: a.id }); }} />)}
                <Chip label={t.gymPlus.other} onPress={() => setDid({})} />
              </View>
            </Frame>

            {/* At home: stretching, mobility and bodyweight days (game/routines.js), with a timer. */}
            <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.hi}>{t.gymPlus.home}</Label>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.gymPlus.homeSub}</Text>
              {HOME_ROUTINES.map((id) => routineById[id]).filter(Boolean).map((r, i) => (
                <Pressable key={r.id} accessibilityRole="button" onPress={() => { tapFeel(); setRoutine(r); }}
                  style={({ pressed }) => ({ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: color.line, opacity: pressed ? 0.7 : 1 })}>
                  <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{r.name}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.gymPlus.routineLine, { min: routineMinutes(r) })}</Text>
                </Pressable>
              ))}
            </Frame>

            {/* Your bests */}
            {bests.length ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 4 }}>
                <Label tone={color.gold}>{t.gymPlus.bests}</Label>
                {bests.map(([id, b]) => (
                  <Pressable key={id} accessibilityRole="button" onPress={() => setInfo(id)} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", minHeight: 36 }}>
                    <Text style={{ fontFamily: font.body, fontSize: 14, color: color.text }}>{exerciseById[id].name}</Text>
                    <Text style={{ fontFamily: font.num, fontSize: 15, color: color.gold }}>{bestText(b)}</Text>
                  </Pressable>
                ))}
              </Frame>
            ) : null}

            {/* The exercise bank */}
            <Pressable accessibilityRole="button" onPress={() => setBank(true)} style={({ pressed }) => ({ opacity: pressed ? 0.8 : 1 })}>
              <Frame cut={12} contentStyle={{ padding: 14, gap: 4 }}>
                <Label tone={color.hi}>{t.gymPlus.bank}</Label>
                <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{fill(t.gymPlus.bankSub, { n: EXERCISES.length })}</Text>
              </Frame>
            </Pressable>
          </ScrollView>
        </View>
      </SwipeBack>
      {session ? (
        <GymSession user={user} player={player} questId={session.questId ?? null} slot={session.slot ?? "did"} workout={session.workout ?? null}
          onClose={() => setSession(null)} onResult={logged} />
      ) : null}
      {setup ? <GymSetup user={user} player={player} onClose={() => setSetup(false)} /> : null}
      {edit ? <WorkoutEditor user={user} player={player} workout={edit.id ? edit : null} onClose={() => setEdit(null)} /> : null}
      {bank ? <Bank player={player} onClose={() => setBank(false)} /> : null}
      {info ? <ExerciseInfo id={info} player={player} onClose={() => setInfo(null)} /> : null}
      {routine ? <Routine user={user} player={player} routine={routine} onClose={() => setRoutine(null)} onDone={logged} /> : null}
      {did ? <DidIt user={user} player={player} initialAct={did.act ?? null} onClose={() => setDid(null)} onDone={(r) => { setDid(null); logged(r); }} /> : null}
    </Modal>
  );
}
