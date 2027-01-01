// In the gym: today's split day, or one of your own workouts (`workout`). Weight and reps are filled in from last
// time, so most sets are one tap. Log every set, or one line per exercise (Gym split settings). Closing keeps
// your sets until you finish. A rest timer starts after every set; each exercise says what to aim for today
// (game/gymPlus.js suggestNext: more weight, keep going, or a swap when it's stuck); deload weeks go lighter.
import { useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Svg, { Path, Polygon } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { exerciseById } from "../game/gym";
import { DELOAD_LOAD, DELOAD_SETS, FIRST_SETS, deloadDue, deloadNow, firstWeeks, searchBank, startWeight, suggestNext } from "../game/gymPlus";
import { todayKey } from "../game/quests";
import { fatigueNow, muscleById, recoveryState } from "../game/muscles";
import { getQuest } from "../lib/day";
import { finishGym, setRest, startDeload } from "../lib/gym";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Frame, Glow, Label, SysButton, hexPoints } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import SwipeBack from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import ExerciseInfo from "./ExerciseInfo";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const AMBER = "#F6B45A";
const num = (v) => { const n = Number(String(v ?? "").replace(",", ".")); return Number.isFinite(n) ? n : 0; };
const mmss = (ms) => { const s = Math.max(0, Math.floor(ms / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };

// Sessions in progress, kept while the app is open (per quest id).
const drafts = {};

const roundW = (w) => Math.round(w / 2.5) * 2.5;
function exDraft(x, player, light, first = false) {
  const last = player.gymLast?.[x.id] ?? [];
  const sets = light ? Math.min(DELOAD_SETS, x.sets) : first ? Math.min(FIRST_SETS, x.sets) : x.sets;
  // A set ticked without a weight was saved as 0 kg: that says nothing about last time (bodyweight: it does).
  const w = (i) => { const v = last[i]?.w ?? last[last.length - 1]?.w; return v == null || v === "" || (!v && !exerciseById[x.id]?.bw) ? "" : light ? roundW(v * DELOAD_LOAD) : v; };
  // One row per planned set: pre-filled from last time (or the plan), done when ticked.
  return { id: x.id, target: { sets: x.sets, reps: x.reps }, rows: Array.from({ length: sets }, (_, i) => ({ w: w(i), r: last[i]?.r ?? x.reps, done: false })) };
}
function newDraft(day, player) {
  const light = deloadNow(player, todayKey());
  const first = !light && firstWeeks(player, todayKey()) && day.ex.some((x) => x.sets > FIRST_SETS);
  return { started: Date.now(), light, first, exercises: day.ex.map((x) => exDraft(x, player, light, first)) };
}

function Check({ done, onPress, label }) {
  const { color } = useTheme();
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: done }} accessibilityLabel={label} hitSlop={6} onPress={onPress}
      style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
      <Svg width={32} height={35}>
        <Polygon points={hexPoints(32, 35, 1)} fill={done ? color.purple : alpha(color.accent, 0.06)} stroke={done ? color.purple : alpha(color.accent, 0.45)} strokeWidth={1.4} />
        {done ? <Path d="M10 18l4.5 4.5 8-9" stroke="#FFFFFF" strokeWidth={2.2} fill="none" strokeLinecap="round" strokeLinejoin="round" /> : null}
      </Svg>
    </Pressable>
  );
}

function Field({ value, onChange, label, width = 64, placeholder }) {
  const { color, font } = useTheme();
  return (
    <TextInput value={String(value ?? "")} onChangeText={onChange} keyboardType="decimal-pad" accessibilityLabel={label} placeholder={placeholder} placeholderTextColor={alpha(color.muted, 0.75)} selectTextOnFocus
      style={{ width, minHeight: 44, textAlign: "center", fontFamily: font.num, fontSize: 18, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.28), backgroundColor: alpha(color.panelBottom, 0.7) }} />
  );
}

export default function GymSession({ user, player, questId, slot, workout = null, onClose, onResult }) {
  // Close first: the clear window opens once this screen is gone (an iPhone sheet would cover it).
  const leave = (r) => { onClose(); setTimeout(() => onResult?.(r), Platform.OS === "web" ? 0 : 380); };
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const q = workout ? { id: null, muscles: {} } : getQuest(questId, player);
  const day = workout ?? (q ? player.gym?.days?.[q.gymDay] : null);
  const key = questId ?? `w:${workout?.id ?? workout?.name}`;
  const [draft, setDraft] = useState(() => drafts[key] ?? (day ? newDraft(day, player) : null));
  const rest = player.gym?.rest ?? 90;
  const [restUntil, setRestUntil] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [busy, setBusy] = useState(false);
  const [adding, setAdding] = useState(false); // "+ Add exercise" open
  const [addQ, setAddQ] = useState("");
  const [error, setError] = useState(null);
  const [prs, setPrs] = useState(null);
  const [how, setHow] = useState(null); // an exercise you want to see how to do
  const mode = player.gym?.log ?? "sets";

  useEffect(() => { drafts[key] = draft; }, [key, draft]);
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(id); }, []);
  // The rest timer ends with a buzz.
  useEffect(() => { if (restUntil && now >= restUntil) { doneFeel(); setRestUntil(0); } }, [now, restUntil]);

  if (!q || !day || !draft) return null;
  const board = player.day?.gym;
  const fat = fatigueNow(player.fatigue);
  const tiredHere = Object.entries(q.muscles ?? {}).filter(([m, k]) => k >= 0.7 && recoveryState(fat[m] ?? 0) === "tired").map(([m]) => muscleById[m]?.name);
  const doneSets = draft.exercises.reduce((n, e) => n + e.rows.filter((r) => r.done).length, 0);
  const totalSets = draft.exercises.reduce((n, e) => n + e.rows.length, 0);

  const setRow = (ei, ri, patch) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i !== ei ? e : { ...e, rows: e.rows.map((r, j) => (j === ri ? { ...r, ...patch } : r)) })) }));
  const setAll = (ei, patch) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i !== ei ? e : { ...e, rows: e.rows.map((r) => ({ ...r, ...patch })) })) }));
  const setCount = (ei, n) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => {
    if (i !== ei) return e;
    const rows = Array.from({ length: Math.max(1, Math.min(10, n)) }, (_, j) => e.rows[j] ?? { ...e.rows[e.rows.length - 1], done: false });
    return { ...e, rows };
  }) }));
  const addEx = (x) => { setDraft((d) => ({ ...d, exercises: [...d.exercises, exDraft({ id: x.id, sets: 3, reps: x.reps ?? 10 }, player, d.light)] })); setAddQ(""); setAdding(false); };
  const swapEx = (ei, id) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i !== ei ? e : exDraft({ id, sets: e.target.sets, reps: e.target.reps }, player, d.light))) }));
  // Ticked with the weight still empty: the grey first weight that stood there is what you did (the empty bar).
  const tick = (ei, ri, wasDone) => {
    if (!wasDone) { tapFeel(); setRestUntil(Date.now() + rest * 1000); }
    const e = draft.exercises[ei];
    const bar = startWeight(e.id);
    setRow(ei, ri, { done: !wasDone, ...(!wasDone && bar && e.rows[ri].w === "" ? { w: bar } : {}) });
  };
  // Nothing here has a "last time" yet: how heavy do you start?
  const unsure = draft.exercises.some((e) => !exerciseById[e.id]?.bw && !player.gymLast?.[e.id]?.some((x) => x.w > 0)) && Object.values(player.gymLast ?? {}).filter((l) => l?.some?.((x) => x.w > 0)).length < 4;
  const addSet = (ei) => setDraft((d) => ({ ...d, exercises: d.exercises.map((e, i) => (i !== ei ? e : { ...e, rows: [...e.rows, { ...e.rows[e.rows.length - 1], done: false }] })) }));

  async function finish() {
    setBusy(true);
    setError(null);
    try {
      const session = { questId: questId ?? null, slot, splitDay: workout?.splitDay ?? null, exercises: draft.exercises.map((e) => ({ id: e.id, sets: e.rows.filter((r) => r.done).map((r) => ({ w: num(r.w), r: Math.max(0, Math.round(num(r.r))) })) })) };
      const r = await finishGym(user.uid, player, session);
      delete drafts[key];
      doneFeel();
      if (r.prs?.length) setPrs({ list: r.prs, result: r });
      else leave(r);
    } catch (e) {
      setError(e.message === "already-done" ? t.gym.alreadyDone : t.gym.failed);
    } finally {
      setBusy(false);
    }
  }

  if (prs) {
    return (
      <Modal transparent animationType="fade" visible onRequestClose={() => leave(prs.result)}><KeyboardFit>
        <View style={{ flex: 1, backgroundColor: alpha(color.bg, 0.95), justifyContent: "center", padding: 20 }}>
          <Frame kind="premium" cut={16} style={{ width: "100%", maxWidth: 420, alignSelf: "center" }} contentStyle={{ padding: 18, gap: 12 }}>
            <Label tone={color.hi}>{t.gym.prTitle}</Label>
            {prs.list.map((p) => (
              <View key={p.id} style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{p.name}</Text>
                <Text style={{ fontFamily: font.num, fontSize: 18, color: color.hi }}>{p.w ? `${p.w} kg × ${p.r}` : `${p.r} ${t.gym.reps.toLowerCase()}`}</Text>
              </View>
            ))}
            <SysButton label={t.gym.continue} onPress={() => leave(prs.result)} />
          </Frame>
        </View>
      </KeyboardFit></Modal>
    );
  }

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 110, paddingHorizontal: 14, maxWidth: 520, width: "100%", alignSelf: "center", gap: 12 }}>
          <Glow height={360} at={0.18} />
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.gym.backKeep}`}</Text>
            </Pressable>
            <Text accessibilityLabel={fill(t.gym.timeLabel, { t: mmss(now - draft.started) })} style={{ fontFamily: font.num, fontSize: 18, color: color.muted }}>{mmss(now - draft.started)}</Text>
          </View>
          <View style={{ gap: 4 }}>
            <Label tone={color.hi}>{t.gym.session}</Label>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 28, color: "#FFFFFF" }}>{workout ? day.name : fill(t.gym.dayTitle, { name: day.name })}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.gym.progress, { a: doneSets, b: totalSets })}</Text>
          </View>
          {draft.light ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.purple }}>{t.gymPlus.deloadOn}</Text>
            : deloadDue(player, todayKey()) ? (
              <View style={{ gap: 6, padding: 12, borderWidth: 1, borderColor: alpha(color.purple, 0.4) }}>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 19, color: color.text }}>{t.gymPlus.deloadDue}</Text>
                <Pressable accessibilityRole="button" onPress={() => { startDeload(user.uid).catch(() => {}); setDraft({ started: draft.started, light: true, exercises: day.ex.map((x) => exDraft(x, player, true)) }); }}
                  style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.gymPlus.deloadStart}</Text>
                </Pressable>
              </View>
            ) : null}
          {draft.first ? (
            <View style={{ gap: 2 }}>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.gymPlus.firstWeeks}</Text>
              <Pressable accessibilityRole="button" onPress={() => setDraft((d) => ({ ...d, first: false, exercises: d.exercises.map((e) => (e.rows.some((r) => r.done) ? e : exDraft({ id: e.id, sets: e.target.sets, reps: e.target.reps }, player, false))) }))}
                style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.gymPlus.firstWeeksAll}</Text>
              </Pressable>
            </View>
          ) : null}
          {unsure ? (
            <Frame cut={12} contentStyle={{ padding: 14, gap: 6 }}>
              <Label tone={color.hi}>{t.gymPlus.howHeavy}</Label>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.gymPlus.howHeavySub}</Text>
            </Frame>
          ) : null}
          {board?.swapped && !workout ? (
            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: AMBER }}>{fill(t.gym.swapped, { planned: player.gym.days[board.planned]?.name ?? "", today: day.name })}</Text>
          ) : null}
          {!workout && (board?.allTired || tiredHere.length) ? (
            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: AMBER }}>{fill(t.gym.tired, { list: tiredHere.join(", ") || t.gym.mostMuscles })}</Text>
          ) : null}

          {draft.exercises.map((e, ei) => {
            const ex = exerciseById[e.id];
            const allDone = e.rows.every((r) => r.done);
            const best = player.gymBest?.[e.id];
            return (
              <Frame key={`${e.id}-${ei}`} cut={12} contentStyle={{ padding: 14, gap: 8 }}>
                <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
                  <Text style={{ flexShrink: 1, fontFamily: font.bold, fontSize: 17, color: allDone ? color.muted : "#FFFFFF" }}>{ex?.name ?? e.id}</Text>
                  {ex?.how ? (
                    <Pressable accessibilityRole="button" accessibilityLabel={`${t.gymPlus.how} ${ex.name}`} hitSlop={{ top: 12, bottom: 12, left: 8, right: 14 }} onPress={() => { tapFeel(); setHow(e.id); }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.gymPlus.how}</Text>
                    </Pressable>
                  ) : null}
                  <View style={{ flex: 1 }} />
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.gym.target, { s: Math.min(e.target.sets, draft.light ? DELOAD_SETS : draft.first ? FIRST_SETS : e.target.sets), r: e.target.reps })}</Text>
                </View>
                {best ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.gym.best, { b: best.w ? `${best.w} kg × ${best.r}` : `${best.r}` })}</Text> : null}
                {(() => {
                  const tip = draft.light ? null : suggestNext(e.id, player.gymHist?.[e.id], e.target);
                  if (!tip || tip.kind === "same") return null;
                  if (tip.kind === "add") return <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, lineHeight: 17, color: color.accent }}>{tip.w != null ? fill(t.gymPlus.addW, { w: tip.w }) : fill(t.gymPlus.addR, { r: tip.reps })}</Text>;
                  const alt = tip.alt ? exerciseById[tip.alt] : null;
                  return (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 12, lineHeight: 17, color: AMBER }}>{alt ? fill(t.gymPlus.stuck, { name: alt.name }) : t.gymPlus.stuckNone}</Text>
                      {alt ? (
                        <Pressable accessibilityRole="button" onPress={() => swapEx(ei, alt.id)} style={{ minHeight: 34, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: "rgba(246,180,90,0.5)" }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: AMBER }}>{t.gymPlus.swap}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  );
                })()}
                {mode === "sets" ? (
                  <>
                    <View style={{ flexDirection: "row", gap: 8, paddingLeft: 30 }}>
                      <Text style={{ width: 64, textAlign: "center", fontFamily: font.body, fontSize: 11, color: color.muted }}>{ex?.bw ? t.gym.extraKg : t.gym.kg}</Text>
                      <Text style={{ width: 56, textAlign: "center", fontFamily: font.body, fontSize: 11, color: color.muted }}>{t.gym.reps}</Text>
                    </View>
                    {e.rows.map((r, ri) => (
                      <View key={ri} style={{ flexDirection: "row", alignItems: "center", gap: 8, opacity: r.done ? 0.65 : 1 }}>
                        <Text style={{ width: 22, fontFamily: font.num, fontSize: 15, color: color.muted }}>{ri + 1}</Text>
                        <Field value={r.w} onChange={(v) => setRow(ei, ri, { w: v })} label={fill(t.gym.kgOf, { n: ri + 1 })} placeholder={ex?.bw ? "0" : startWeight(e.id) ? String(startWeight(e.id)) : "–"} />
                        <Field value={r.r} onChange={(v) => setRow(ei, ri, { r: v })} label={fill(t.gym.repsOf, { n: ri + 1 })} width={56} />
                        <View style={{ flex: 1 }} />
                        <Check done={r.done} label={fill(t.gym.setDone, { n: ri + 1 })} onPress={() => tick(ei, ri, r.done)} />
                      </View>
                    ))}
                    <Pressable accessibilityRole="button" onPress={() => addSet(ei)} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.gym.addSet}</Text>
                    </Pressable>
                  </>
                ) : (
                  <>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <Text style={{ width: 48, textAlign: "center", fontFamily: font.body, fontSize: 11, color: color.muted }}>{t.gym.sets}</Text>
                    <Text style={{ width: 10 }} />
                    <Text style={{ width: 52, textAlign: "center", fontFamily: font.body, fontSize: 11, color: color.muted }}>{t.gym.reps}</Text>
                    <Text style={{ width: 10 }} />
                    <Text style={{ width: 64, textAlign: "center", fontFamily: font.body, fontSize: 11, color: color.muted }}>{ex?.bw ? t.gym.extraKg : t.gym.kg}</Text>
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 6, opacity: allDone ? 0.65 : 1 }}>
                    <Field value={e.rows.length} onChange={(v) => setCount(ei, Math.round(num(v)) || 1)} label={t.gym.sets} width={48} />
                    <Text style={{ fontFamily: font.body, fontSize: 14, color: color.muted }}>×</Text>
                    <Field value={e.rows[0].r} onChange={(v) => setAll(ei, { r: v })} label={t.gym.reps} width={52} />
                    <Text style={{ fontFamily: font.body, fontSize: 14, color: color.muted }}>×</Text>
                    <Field value={e.rows[0].w} onChange={(v) => setAll(ei, { w: v })} label={t.gym.kg} placeholder={ex?.bw ? "0" : startWeight(e.id) ? String(startWeight(e.id)) : "kg"} />
                    <View style={{ flex: 1 }} />
                    <Check done={allDone} label={fill(t.gym.exDone, { name: ex?.name ?? "" })} onPress={() => { if (!allDone) tapFeel(); setAll(ei, { done: !allDone, ...(!allDone && startWeight(e.id) && e.rows[0].w === "" ? { w: startWeight(e.id) } : {}) }); }} />
                  </View>
                  </>
                )}
              </Frame>
            );
          })}
          {/* Add an exercise on the spot: search the bank, tap to add (pre-filled from last time). */}
          {adding ? (
            <Frame kind="plain" cut={12} contentStyle={{ padding: 14, gap: 8 }}>
              <TextInput value={addQ} onChangeText={setAddQ} autoFocus placeholder={t.gymPlus.addPh} placeholderTextColor={color.muted} accessibilityLabel={t.gymPlus.addPh}
                style={{ minHeight: 44, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
              {searchBank({ q: addQ }).filter((x) => !draft.exercises.some((e) => e.id === x.id)).slice(0, addQ.trim() ? 8 : 0).map((x) => (
                <Pressable key={x.id} accessibilityRole="button" onPress={() => { tapFeel(); addEx(x); }} style={{ minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderTopColor: color.line }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{x.name}</Text>
                </Pressable>
              ))}
              <Pressable accessibilityRole="button" onPress={() => { setAdding(false); setAddQ(""); }} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.gymPlus.addClose}</Text>
              </Pressable>
            </Frame>
          ) : (
            <Pressable accessibilityRole="button" onPress={() => setAdding(true)} style={{ minHeight: 48, justifyContent: "center", alignItems: "center", borderWidth: 1, borderStyle: "dashed", borderColor: alpha(color.accent, 0.35) }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{t.gymPlus.addEx}</Text>
            </Pressable>
          )}
        </ScrollView>
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 14, paddingTop: 10, paddingBottom: Math.max(insets.bottom, 12), backgroundColor: "rgba(3,6,13,0.96)", borderTopWidth: 1, borderTopColor: color.line }}>
          <View style={{ maxWidth: 520, width: "100%", alignSelf: "center", gap: 6 }}>
            {error ? <Text style={{ fontFamily: font.body, fontSize: 13, color: AMBER }}>{error}</Text> : null}
            {restUntil > now ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text accessibilityLiveRegion="polite" style={{ flex: 1, fontFamily: font.num, fontSize: 20, color: color.purple }}>{fill(t.gymPlus.rest, { t: mmss(restUntil - now) })}</Text>
                <Pressable accessibilityRole="button" onPress={() => setRestUntil(restUntil + 30000)} style={{ minHeight: 40, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: color.line }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>+30 s</Text>
                </Pressable>
                <Pressable accessibilityRole="button" onPress={() => setRestUntil(0)} style={{ minHeight: 40, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: color.line }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>{t.gymPlus.skipRest}</Text>
                </Pressable>
              </View>
            ) : (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.gymPlus.restLabel}</Text>
                {[60, 90, 120, 180].map((x) => (
                  <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: rest === x }} onPress={() => setRest(user.uid, x).catch(() => {})}
                    style={{ minHeight: 32, paddingHorizontal: 8, justifyContent: "center", borderWidth: 1, borderColor: rest === x ? color.frame : color.line }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 11, color: rest === x ? "#FFFFFF" : color.muted }}>{x < 120 ? `${x} s` : `${x / 60} min`}</Text>
                  </Pressable>
                ))}
              </View>
            )}
            <SysButton label={doneSets === 1 ? t.gym.finishOne : fill(t.gym.finish, { n: doneSets })} disabled={busy || doneSets === 0} onPress={finish} />
          </View>
        </View>
      </View>
          </SwipeBack>
      {how ? <ExerciseInfo id={how} player={player} onClose={() => setHow(null)} /> : null}
    </Modal>
  );
}
