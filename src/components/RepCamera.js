// The camera counts your reps (build 1.9.0). mode "max": one set, ends after a 10-second pause (that set is your max).
// mode "attempt": as many sets as you like until the time is up or you tap Done; reps add up.
// `fixable` (your own logging, Earn it): a "+1, it missed one" button for reps the camera didn't see. Those count in
// `reps` and `fixed`, never in `best` (the camera's own best set, which becomes your max for competitions).
// Nothing is recorded: the phone only looks for your joints, frame by frame.
import { useEffect, useRef, useState } from "react";
import { Modal, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { SysButton } from "./sys";
import { RepCounterNative } from "../lib/repCamera";
import { tapFeel, doneFeel } from "../lib/haptics";
import { DUEL_EXERCISES, SET_GAP, splitSets } from "../game/duel";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const COUNTDOWN = 5;
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.max(0, s) % 60).padStart(2, "0")}`;

const LOST = new Set(["nobody", "partial"]);
const TIP_AFTER = 4000; // ms without seeing you before the tip on where to put the phone

export default function RepCamera({ ex = "pushup", mode = "attempt", limitSec = 600, target = null, title, fixable = false, onDone, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const Native = RepCounterNative();
  const [stage, setStage] = useState("setup"); // setup | count | go | done
  const [left, setLeft] = useState(COUNTDOWN);
  const [front, setFront] = useState(true);
  const [resetKey, setResetKey] = useState(0);
  const [times, setTimes] = useState([]);
  const [fixes, setFixes] = useState([]); // the times of reps you added yourself (+1)
  const [status, setStatus] = useState("nobody");
  const [depth, setDepth] = useState(0);
  const [startedAt, setStartedAt] = useState(null);
  const [now, setNow] = useState(Date.now());
  const finished = useRef(false);
  const lostSince = useRef(null);
  const lostNow = useRef(true);
  useEffect(() => { lostNow.current = LOST.has(status); lostSince.current = lostNow.current ? lostSince.current ?? Date.now() : null; }, [status]);
  const showTip = stage === "go" && lostSince.current != null && now - lostSince.current >= TIP_AFTER;

  const sets = splitSets(times);
  const total = times.length;
  const elapsed = startedAt ? Math.floor((now - startedAt) / 1000) : 0;
  const lastRep = times[times.length - 1] ?? startedAt;
  const resting = stage === "go" && total > 0 && now - lastRep >= SET_GAP;

  // Countdown, then counting starts from zero.
  useEffect(() => {
    if (stage !== "count") return undefined;
    if (left <= 0) { setResetKey((k) => k + 1); setTimes([]); setFixes([]); lostSince.current = lostNow.current ? Date.now() : null; setStartedAt(Date.now()); setStage("go"); tapFeel(); return undefined; }
    const id = setTimeout(() => setLeft(left - 1), 1000);
    return () => clearTimeout(id);
  }, [stage, left]);

  useEffect(() => {
    if (stage !== "go") return undefined;
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [stage]);

  function finish() {
    if (finished.current) return;
    finished.current = true;
    setStage("done");
    doneFeel();
    const s = splitSets(times);
    const fixSet = new Set(fixes);
    const seen = splitSets(times.filter((x) => !fixSet.has(x)));
    onDone?.({ reps: mode === "max" ? (s[0] ?? 0) : times.length, sets: s, best: Math.max(0, ...seen), fixed: fixes.length, seconds: elapsed });
  }

  // Time up (attempt) or the first set is over (max).
  useEffect(() => {
    if (stage !== "go") return;
    if (mode === "attempt" && elapsed >= limitSec) finish();
    if (mode === "max" && resting) finish();
  });

  const word = DUEL_EXERCISES[ex]?.word ?? ex;
  const big = { fontFamily: font.num, color: "#FFFFFF", textShadowColor: "rgba(0,0,0,0.7)", textShadowRadius: 8 };
  const shade = { backgroundColor: "rgba(3,6,14,0.72)", padding: 12, gap: 6 };

  return (
    <Modal animationType="slide" visible onRequestClose={onClose} supportedOrientations={["portrait"]}>
      <View style={{ flex: 1, backgroundColor: "#000" }}>
        {Native ? (
          <Native style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }} exercise={ex} front={front}
            active={stage !== "done"} resetKey={resetKey}
            onRep={() => { if (stage === "go") { setTimes((x) => [...x, Date.now()]); tapFeel(); } }}
            onStatus={(e) => setStatus(e.nativeEvent.status)}
            onDepth={(e) => setDepth(e.nativeEvent.depth)} />
        ) : null}
        <View style={{ flex: 1, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 14, paddingHorizontal: 14, justifyContent: "space-between" }}>
          <View style={shade}>
            <Text style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>{title ?? fill(t.repCam.title, { what: word })}</Text>
            {!Native ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.gold }}>{t.repCam.needBuild}</Text>
              : stage === "setup" ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.repCam.setup[ex] ?? t.repCam.setup.pushup}</Text>
              : <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: status === "ready" ? color.accent : color.gold }}>{t.repCam.status[status] ?? ""}</Text>}
            {showTip ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.repCam.tip[ex] ?? t.repCam.tip.pushup}</Text> : null}
            {target ? <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: total >= target ? color.accent : "#FFFFFF" }}>{fill(t.repCam.target, { n: target })}</Text> : null}
          </View>

          <View style={{ alignItems: "center", gap: 6 }}>
            {stage === "count" ? <Text style={{ ...big, fontSize: 120 }}>{left}</Text> : null}
            {stage === "go" || stage === "done" ? (
              <>
                <Text accessibilityLiveRegion="polite" style={{ ...big, fontSize: 130 }}>{mode === "max" ? (sets[0] ?? 0) : total}</Text>
                {sets.length > 1 || resting ? <Text style={{ ...big, fontSize: 15, fontFamily: font.bodyBold }}>{sets.map((n, i) => fill(t.repCam.set, { i: i + 1, n })).join("   ")}{resting && mode === "attempt" ? `   ${t.repCam.resting}` : ""}</Text> : null}
                <View style={{ width: 180, height: 6, backgroundColor: "rgba(255,255,255,0.2)" }}>
                  <View style={{ width: `${Math.round(depth * 100)}%`, height: 6, backgroundColor: depth >= 1 ? color.accent : "#FFFFFF" }} />
                </View>
              </>
            ) : null}
          </View>

          <View style={{ ...shade, gap: 10 }}>
            {stage === "go" && mode === "attempt" ? <Text style={{ fontFamily: font.num, fontSize: 16, color: "#FFFFFF", textAlign: "center" }}>{fill(t.repCam.timeLeft, { t: clock(limitSec - elapsed) })}</Text> : null}
            {stage === "setup" ? (
              <View style={{ flexDirection: "row", gap: 10 }}>
                <SysButton label={t.repCam.start} disabled={!Native} onPress={() => { setLeft(COUNTDOWN); setStage("count"); }} style={{ flex: 1 }} />
                <SysButton label={front ? t.repCam.useBack : t.repCam.useFront} tone={color.line} onPress={() => setFront(!front)} style={{ flex: 1 }} />
              </View>
            ) : stage === "go" ? (
              <View style={{ flexDirection: "row", gap: 10 }}>
                {fixable ? (
                  <SysButton label={t.repCam.missed} tone={color.line} style={{ flex: 1 }}
                    onPress={() => { const at = Date.now(); setTimes((x) => [...x, at]); setFixes((x) => [...x, at]); tapFeel(); }} />
                ) : null}
                <SysButton label={t.repCam.done} onPress={finish} style={{ flex: 1 }} />
              </View>
            ) : null}
            {fixes.length ? <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted, textAlign: "center" }}>{fill(t.repCam.fixedLine, { n: fixes.length })}</Text> : null}
            {stage !== "go" ? (
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 40, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{stage === "done" ? t.repCam.close : t.repCam.cancel}</Text>
              </Pressable>
            ) : null}
            <Text style={{ fontFamily: font.body, fontSize: 11, lineHeight: 15, color: color.muted, textAlign: "center" }}>{t.repCam.privacy}</Text>
          </View>
        </View>
      </View>
    </Modal>
  );
}
