// Body pieces: the "Muscles, last 7 days" card, the full body screen and the report after a quest.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import { BodyStage, restColor, stepColor, useBodyTones } from "./BodyMap";
import { MUSCLES, REGIONS, bodyWeek, coverage, everTrained, fatigueNow, hoursToFresh, level, muscleById, questLoad, recoveryState } from "../game/muscles";
import { TEMPLATES } from "../game/gym";
import { searchBank } from "../game/gymPlus";
import { dayNum } from "../game/skills";
import { currentDay, getQuest } from "../lib/day";
import { tapFeel } from "../lib/haptics";
import ExerciseInfo from "./ExerciseInfo";
import { Frame, Glow, Label, SysButton } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import StatusEffects from "./StatusEffects";
import BodyIcons, { waterLevel } from "./BodyIcons";
import { HabitsScreen } from "./Habits";
import SwipeBack from "./SwipeBack";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

function Legend() {
  const { color, font } = useTheme();
  const tones = useBodyTones();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center" }}>
      <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{t.body.legendNone}</Text>
      {[0, 0.2, 0.5, 0.8, 1].map((v) => <View key={v} style={{ width: 18, height: 6, backgroundColor: stepColor(v, tones), transform: [{ skewX: "-30deg" }] }} />)}
      <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{t.body.legendFull}</Text>
    </View>
  );
}

function RestLegend() {
  const { color, font } = useTheme();
  const tones = useBodyTones();
  return (
    <View style={{ flexDirection: "row", alignItems: "center", gap: 14, justifyContent: "center" }}>
      {["fresh", "recovering", "tired"].map((k) => (
        <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <View style={{ width: 14, height: 6, backgroundColor: tones.rest[k], transform: [{ skewX: "-30deg" }] }} />
          <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{t.body.rest[k]}</Text>
        </View>
      ))}
    </View>
  );
}

function Percent({ value, size = 44 }) {
  const { color, font } = useTheme();
  return (
    <Text style={{ fontFamily: font.num, fontSize: size, lineHeight: size + 2, color: "#FFFFFF" }}>
      {value}<Text style={{ fontSize: size * 0.5, color: color.accent }}>%</Text>
    </Text>
  );
}

// The open quest on today's board that trains the most muscle: what it will light when the body is still dark.
function nextLight(player, uid) {
  const day = currentDay(player, uid);
  const open = [...(day.mains ?? []), ...(day.guild ?? []), ...(day.side ? [day.side] : [])].filter((x) => !x.done).map((x) => getQuest(x.id, player)).filter(Boolean)
    .map((q) => ({ title: q.title.split(":")[0].split(" (")[0], load: questLoad(q) })).filter((x) => x.load);
  return open.sort((a, b) => coverage(b.load) - coverage(a.load))[0] ?? null;
}

// Card on the Status screen.
export function BodyCard({ user, player }) {
  const { color, font } = useTheme();
  const tones = useBodyTones();
  const [open, setOpen] = useState(false);
  const [sleepOpen, setSleepOpen] = useState(false);
  const { load, before } = bodyWeek(player, dayNum());
  const pct = coverage(load);
  const was = coverage(before);
  // Nothing lit: the muscles of today's next workout pulse, so you see what it would do.
  const next = pct ? null : nextLight(player, user.uid);
  // What got the most, the four on top.
  const top = Object.entries(load).filter(([m]) => muscleById[m]).map(([m, n]) => [m, level(n)]).filter(([, v]) => v >= 0.1).sort((a, b) => b[1] - a[1]).slice(0, 4);
  const tired = Object.entries(fatigueNow(player.fatigue)).filter(([, v]) => recoveryState(v) === "tired").map(([m]) => muscleById[m]?.name).filter(Boolean);
  return (
    <>
      <Frame cut={16} style={{ marginTop: 12, marginHorizontal: 14 }} contentStyle={{ padding: 16, gap: 10 }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t.body.title} ${pct}%. ${t.body.open}`} onPress={() => setOpen(true)}
          style={({ pressed }) => ({ gap: 10, opacity: pressed ? 0.85 : 1 })}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" }}>
            <Label tone={color.hi}>{t.body.title}</Label>
            <View style={{ width: 36, height: 36, marginTop: -6, marginRight: -4, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3) }}>
              <Svg width={16} height={16} viewBox="0 0 24 24"><Path d="M14 4h6v6M10 20H4v-6M20 4l-7 7M4 20l7-7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
            </View>
          </View>
          {/* The numbers on the left, you on the right, in the light of what you trained. */}
          <View style={{ flexDirection: "row", marginTop: -14 }}>
            <View style={{ flex: 1, paddingTop: 10, gap: 4 }}>
              <Percent value={pct} size={50} />
              {was ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.body.vsLast, { n: was })}</Text> : null}
              <View style={{ marginTop: was ? 18 : 10, gap: 12 }}>
                {top.length ? <Label tone={color.muted} style={{ fontSize: 10, letterSpacing: 2 }}>{t.body.most}</Label> : (
                  <>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{next ? fill(t.body.nextLights, { quest: next.title }) : everTrained(player) ? t.body.nextNone : t.body.nextNew}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{t.body.sub}</Text>
                  </>
                )}
                {top.map(([m, v]) => (
                  <View key={m} style={{ gap: 5 }}>
                    <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 6 }}>
                      <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: font.bodyMedium, fontSize: 13, color: color.text }}>{muscleById[m].name}</Text>
                      <Text style={{ fontFamily: font.num, fontSize: 14, color: v >= 1 ? "#FFFFFF" : color.muted }}>{Math.round(v * 100)}%</Text>
                    </View>
                    <View style={{ height: 3, backgroundColor: alpha(color.accent, 0.13) }}><View style={{ width: `${v * 100}%`, height: 3, backgroundColor: stepColor(v, tones) }} /></View>
                  </View>
                ))}
              </View>
            </View>
            <BodyStage size={290} load={load} hit={next?.load ?? null} water={waterLevel(player)} label={fill(t.body.stageLabel, { pct })} onPress={() => setOpen(true)} />
          </View>
          <Legend />
          {tired.length ? (
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: tones.rest.tired }}>{fill(t.body.tiredLine, { list: tired.slice(0, 4).join(", ") })}</Text>
          ) : null}
        </Pressable>
        {/* Water and sleep as two small icons; the water you log fills the body above. */}
        <BodyIcons user={user} player={player} onSleep={() => setSleepOpen(true)} onMore={() => setOpen(true)} />
      </Frame>
      {open ? <BodyScreen user={user} player={player} onClose={() => setOpen(false)} /> : null}
      {sleepOpen ? <HabitsScreen user={user} player={player} start="sleep" onClose={() => setSleepOpen(false)} /> : null}
    </>
  );
}

// The exercises that work a muscle: the ones already in your own plan first, then the ones the app's plans use, and at home
// the easier ones first (archer and clap push-ups were the first two a beginner got for the chest).
const IN_PLANS = {};
for (const tpl of Object.values(TEMPLATES)) for (const d of tpl.days) for (const id of d.ex) IN_PLANS[id] = (IN_PLANS[id] ?? 0) + 1;
const ease = (e) => (e.unit === "secs" ? e.reps / 3 : e.reps) - (e.cat === "skill" ? 50 : 0);
function trainersOf(m, player) {
  const own = new Set((player.gym?.days ?? []).flatMap((d) => (d.ex ?? []).map((e) => e.id)));
  const mine = (e) => (own.has(e.id) ? 1 : 0);
  const list = searchBank({ muscle: m }).filter((e) => e.cat !== "stretch" && e.muscles[m] >= 0.7);
  const home = list.filter((e) => e.place === "home").sort((a, b) => mine(b) - mine(a) || ease(b) - ease(a)).slice(0, 3);
  const gym = list.filter((e) => e.place !== "home").sort((a, b) => mine(b) - mine(a) || (IN_PLANS[b.id] ?? 0) - (IN_PLANS[a.id] ?? 0) || b.muscles[m] - a.muscles[m]).slice(0, 3);
  return own.size ? [...gym, ...home] : [...home, ...gym];
}

// "TRAINS IT": tap one to see how it's done.
function Trains({ m, player, onOpen }) {
  const { color, font } = useTheme();
  return (
    <>
      <Label tone={color.hi} style={{ marginTop: 10 }}>{t.body.trains}</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 6 }}>
        {trainersOf(m, player).map((e) => (
          <Pressable key={e.id} accessibilityRole="button" onPress={() => { tapFeel(); onOpen(e.id); }}
            style={({ pressed }) => ({ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: pressed ? alpha(color.accent, 0.14) : "transparent" })}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{e.name}</Text>
          </Pressable>
        ))}
      </View>
    </>
  );
}

// Full screen: the map (the last 7 days, or recovery), tap a muscle for its details, and every muscle by region.
export function BodyScreen({ user, player, onClose }) {
  const { color, font } = useTheme();
  const tones = useBodyTones();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState("week"); // "week" | "rest"
  const [sleepOpen, setSleepOpen] = useState(false);
  const [sel, setSel] = useState(null);
  const [ex, setEx] = useState(null); // an exercise you tapped
  const { load, before } = bodyWeek(player, dayNum());
  const fat = fatigueNow(player.fatigue);
  const [inList, setInList] = useState(false); // tapped in the list below: it opens there, not up at the body
  const pick = (m, list = false) => { setSel(sel === m && inList === list ? null : m); setInList(list); };
  const detail = (m) => {
    const v = level(load[m]);
    const f = fat[m] ?? 0;
    const st = recoveryState(f);
    const h = hoursToFresh(m, f);
    return fill(t.body.detail, { pct: Math.round(v * 100), state: t.body.rest[st] }) + (h ? ` ${fill(t.body.freshIn, { h })}` : "");
  };
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
          <Glow height={420} at={0.2} />
          <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
            <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M15 5l-7 7 7 7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.body.back}</Text>
          </Pressable>
          <View style={{ alignItems: "center", gap: 6, marginTop: 6 }}>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.body.screenTitle}</Text>
            {mode === "week" ? (
              <>
                <Percent value={coverage(load)} size={56} />
                {coverage(before) ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.body.vsLast, { n: coverage(before) })}</Text> : null}
              </>
            ) : <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, textAlign: "center", color: color.muted }}>{t.body.restSub}</Text>}
          </View>
          <View accessibilityRole="tablist" style={{ flexDirection: "row", gap: 6, marginTop: 14 }}>
            {["week", "rest"].map((k) => (
              <Pressable key={k} accessibilityRole="tab" accessibilityState={{ selected: mode === k }} onPress={() => setMode(k)}
                style={{ flex: 1, minHeight: 44, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: mode === k ? color.frame : alpha(color.accent, 0.22), backgroundColor: mode === k ? alpha(color.accent, 0.16) : "transparent" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 13, color: mode === k ? "#FFFFFF" : color.muted }}>{t.body.modes[k]}</Text>
              </Pressable>
            ))}
          </View>
          <View style={{ alignItems: "center", marginTop: 12 }}>
              <BodyStage size={390} load={load} mode={mode} fatigue={fat} onMuscle={(m) => pick(m)} selected={sel} auto={false} />
            </View>
            <View style={{ marginTop: 10 }}>{mode === "week" ? <Legend /> : <RestLegend />}</View>
            {sel ? (
              <Frame cut={12} style={{ marginTop: 12 }} contentStyle={{ padding: 14, gap: 4 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{muscleById[sel].name}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{detail(sel)}</Text>
                {inList ? null : <Trains m={sel} player={player} onOpen={setEx} />}
              </Frame>
            ) : <Text style={{ marginTop: 12, fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted, textAlign: "center" }}>{t.body.tapHint}</Text>}
          {/* Your status today, with your body: water, sleep and the buffs and debuffs they give. */}
          <View style={{ marginTop: 12 }}>
            <StatusEffects user={user} player={player} onOpenHabits={() => setSleepOpen(true)} />
          </View>
          {sleepOpen ? <HabitsScreen user={user} player={player} start="sleep" onClose={() => setSleepOpen(false)} /> : null}
          {ex ? <ExerciseInfo id={ex} player={player} onClose={() => setEx(null)} /> : null}
          {REGIONS.map((r) => (
            <Frame key={r} cut={12} style={{ marginTop: 12 }} contentStyle={{ padding: 16 }}>
              <Label tone={color.hi}>{t.body.regions[r]}</Label>
              {MUSCLES.filter((m) => m.region === r).map((m) => {
                const v = level(load[m.id]);
                const f = fat[m.id] ?? 0;
                const here = sel === m.id && inList;
                return (
                  <View key={m.id} style={{ borderTopWidth: 1, borderTopColor: color.line, marginTop: 6, paddingBottom: here ? 12 : 0 }}>
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: here }} onPress={() => pick(m.id, true)} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 9 }}>
                    <View style={{ width: 8, height: 8, transform: [{ rotate: "45deg" }], backgroundColor: restColor(f, tones) }} />
                    <Text style={{ width: 150, fontFamily: sel === m.id ? font.bodyBold : font.bodyMedium, fontSize: 14, color: v || sel === m.id ? color.text : color.muted }}>{m.name}</Text>
                    <View style={{ flex: 1, height: 6, backgroundColor: alpha(color.blue, 0.14), transform: [{ skewX: "-30deg" }], overflow: "hidden" }}>
                      <View style={{ width: `${v * 100}%`, height: 6, backgroundColor: stepColor(v, tones) }} />
                    </View>
                    <Text style={{ width: 40, textAlign: "right", fontFamily: font.num, fontSize: 15, color: v >= 1 ? "#FFFFFF" : color.muted }}>{Math.round(v * 100)}%</Text>
                  </Pressable>
                  {here ? (
                    <>
                      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{detail(m.id)}</Text>
                      <Trains m={m.id} player={player} onOpen={setEx} />
                    </>
                  ) : null}
                  </View>
                );
              })}
            </Frame>
          ))}
        </ScrollView>
      </View>
          </SwipeBack>
    </Modal>
  );
}

// After a quest that trained muscles: the trained groups pulse, then continue or jump to the skill.
// data: { hit, load, before, after, skillName, skillId }
export function BodyReport({ data, onClose, onOpenSkill }) {
  const { color, font } = useTheme();
  if (!data) return null;
  const names = Object.keys(data.hit).sort((a, b) => data.hit[b] - data.hit[a]).map((m) => muscleById[m]?.name).filter(Boolean);
  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: alpha(color.bg, 0.96), alignItems: "center", justifyContent: "center", padding: 20 }}>
        <View style={{ width: "100%", maxWidth: 420, alignItems: "center", gap: 10 }}>
          <Label tone={color.hi}>{t.body.updated}</Label>
          <BodyStage size={330} load={data.load} hit={data.hit} />
          <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.body.trained}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
            {names.map((n) => (
              <View key={n} style={{ paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: alpha(color.frame, 0.5), backgroundColor: alpha(color.accent, 0.1) }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{n}</Text>
              </View>
            ))}
          </View>
          <Text style={{ marginTop: 6, fontFamily: font.bodyBold, fontSize: 15, color: color.text }}>{fill(t.body.weekLine, { a: data.before, b: data.after })}</Text>
          <SysButton label={t.body.continue} onPress={onClose} style={{ alignSelf: "stretch", marginTop: 10 }} />
          {onOpenSkill && data.skillId ? (
            <Pressable accessibilityRole="button" onPress={() => { onClose(); onOpenSkill(data.skillId); }} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{fill(t.body.openSkill, { skill: data.skillName })}</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
