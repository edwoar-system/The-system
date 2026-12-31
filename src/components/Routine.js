// Doing a routine (game/routines.js): one exercise at a time with how-to, reps or a countdown for holds,
// rests between rounds. At the end it logs what you did as a session of the routine's skill (and ticks that
// skill's open quest if there is one). Stopping early still lets you log the part you did.
import { useEffect, useMemo, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { exerciseById } from "../game/gym";
import { routineMinutes, routineSets, routineSteps, setsMuscles } from "../game/routines";
import { didId, openQuestFor } from "../game/didit";
import { completeQuest, currentDay, getQuest } from "../lib/day";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Coins, Frame, Label, SysButton } from "./sys";
import SwipeBack from "./SwipeBack";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// A countdown that starts when you tap it (holds and rests). Calls onEnd once at zero.
function Countdown({ seconds, autoStart, onEnd }) {
  const { color, font } = useTheme();
  const [left, setLeft] = useState(seconds);
  const [running, setRunning] = useState(!!autoStart);
  const ended = useRef(false);
  useEffect(() => {
    if (!running) return undefined;
    const id = setInterval(() => setLeft((s) => Math.max(0, s - 1)), 1000);
    return () => clearInterval(id);
  }, [running]);
  useEffect(() => {
    if (left === 0 && !ended.current) { ended.current = true; doneFeel(); onEnd?.(); }
  }, [left, onEnd]);
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={running ? t.routine.pause : t.routine.startTimer} onPress={() => { tapFeel(); setRunning((r) => !r); }}
      style={{ alignItems: "center", paddingVertical: 10 }}>
      <Text style={{ fontFamily: font.num, fontSize: 64, color: left === 0 ? color.purple : "#FFFFFF" }}>{left}</Text>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{left === 0 ? t.routine.timeUp : running ? t.routine.pause : t.routine.startTimer}</Text>
    </Pressable>
  );
}

export default function Routine({ user, player, routine, onClose, onDone }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const steps = useMemo(() => routineSteps(routine), [routine]);
  const total = routineMinutes(routine);
  const [i, setI] = useState(-1); // -1 = overview
  const [done, setDone] = useState([]);
  const [result, setResult] = useState(null); // null | "saving" | "error" | { coins, xp }
  const startedAt = useRef(null);
  const finished = i >= steps.length;
  const step = steps[i];
  const e = step?.kind === "ex" ? exerciseById[step.id] : null;
  const exCount = steps.filter((s) => s.kind === "ex").length;
  const exDone = done.filter((s) => s.kind === "ex").length;

  const next = (didIt) => {
    if (didIt && step) setDone((d) => [...d, step]);
    setI((n) => n + 1);
  };
  async function log() {
    setResult("saving");
    const sets = routineSets(routine, done);
    const minutes = Math.max(5, Math.min(total, Math.round((Date.now() - (startedAt.current ?? Date.now())) / 60000) || total));
    const day = currentDay(player, user.uid);
    const open = openQuestFor(day, routine.skill, (id) => getQuest(id, player));
    const gym = { muscles: setsMuscles(sets), minutes };
    try {
      const r = open
        ? await completeQuest(user.uid, open.id, open.slot, null, { gym })
        : await completeQuest(user.uid, didId(routine.skill, "train", minutes), "did", null, { gym, ex: sets, routine: routine.id });
      doneFeel();
      setResult({ coins: r.coins, xp: r.xp });
      onDone?.(r);
    } catch {
      setResult("error");
    }
  }

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, maxWidth: 560, width: "100%", alignSelf: "center", gap: 14 }}>
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{i >= 0 && !finished ? t.routine.stop : t.routine.close}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{routine.name}</Text>

            {i === -1 ? (
              <>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.accent }}>{fill(routine.rounds > 1 ? t.routine.metaRounds : t.routine.meta, { level: routine.level, min: total, rounds: routine.rounds })}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{routine.why}</Text>
                <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
                  {routine.items.map(([id, amount], k) => {
                    const x = exerciseById[id];
                    return (
                      <View key={`${id}${k}`} style={{ gap: 2 }}>
                        <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{`${x?.name ?? id}  ${x?.unit === "secs" ? `${amount} s` : `×${amount}`}${x?.side ? ` ${t.routine.eachSide}` : ""}`}</Text>
                        {x?.how ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{x.how}</Text> : null}
                      </View>
                    );
                  })}
                </Frame>
                {routine.rounds > 1 ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.routine.roundsNote, { n: routine.rounds, rest: routine.rest })}</Text> : null}
                <SysButton label={t.routine.start} onPress={() => { startedAt.current = Date.now(); setI(0); }} />
              </>
            ) : null}

            {!finished && step ? (
              <>
                <View style={{ height: 4, backgroundColor: alpha(color.accent, 0.14) }}>
                  <View style={{ width: `${Math.round((i / steps.length) * 100)}%`, height: 4, backgroundColor: color.purple }} />
                </View>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.muted }}>{fill(t.routine.progress, { round: step.round, rounds: routine.rounds, n: Math.min(exDone + 1, exCount), of: exCount })}</Text>
                {step.kind === "rest" ? (
                  <Frame cut={14} contentStyle={{ padding: 18, gap: 8, alignItems: "center" }}>
                    <Label tone={color.hi}>{t.routine.rest}</Label>
                    <Countdown key={`rest${i}`} seconds={step.amount} autoStart onEnd={() => {}} />
                    <SysButton label={t.routine.skipRest} onPress={() => next(false)} />
                  </Frame>
                ) : (
                  <Frame cut={14} contentStyle={{ padding: 18, gap: 10 }}>
                    <Text style={{ fontFamily: font.bold, fontSize: 22, color: "#FFFFFF" }}>{`${e?.name ?? step.id}${step.side ? ` (${t.routine.sides[step.side]})` : ""}`}</Text>
                    {e?.how ? <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{e.how}</Text> : null}
                    {step.unit === "secs" ? (
                      <Countdown key={`hold${i}`} seconds={step.amount} onEnd={() => {}} />
                    ) : (
                      <Text style={{ fontFamily: font.num, fontSize: 56, color: "#FFFFFF", textAlign: "center", paddingVertical: 8 }}>{`×${step.amount}`}</Text>
                    )}
                    <SysButton label={t.routine.done} onPress={() => { tapFeel(); next(true); }} />
                    <Pressable accessibilityRole="button" onPress={() => next(false)} style={{ minHeight: 44, justifyContent: "center", alignItems: "center" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.routine.skip}</Text>
                    </Pressable>
                  </Frame>
                )}
              </>
            ) : null}

            {finished ? (
              <Frame cut={14} contentStyle={{ padding: 18, gap: 10, alignItems: "center" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 20, color: color.purple }}>{t.routine.cleared}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 14, color: color.text }}>{fill(t.routine.summary, { n: exDone, of: exCount })}</Text>
                {result && typeof result === "object" ? (
                  <View style={{ flexDirection: "row", gap: 12, alignItems: "center" }}>
                    <Coins value={result.coins} sign="+" size={16} />
                    <Text style={{ fontFamily: font.num, fontSize: 15, color: color.accent }}>{`+${result.xp} EXP`}</Text>
                  </View>
                ) : (
                  <SysButton label={result === "saving" ? t.routine.saving : t.routine.log} onPress={log} disabled={result === "saving" || exDone === 0} />
                )}
                {result === "error" ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.routine.failed}</Text> : null}
                {result && typeof result === "object" ? <SysButton label={t.routine.close} onPress={onClose} /> : null}
              </Frame>
            ) : null}
            {i >= 0 && !finished && exDone > 0 ? (
              <Pressable accessibilityRole="button" onPress={() => setI(steps.length)} style={{ minHeight: 44, justifyContent: "center", alignItems: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.routine.finishEarly}</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
