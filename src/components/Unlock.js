// Opening an app: hold the seal until it breaks, then the System grants access.
// The purchase only happens when the seal breaks; letting go early cancels (the cracks close again).
// While you hold: the ring fills, the rune ring wakes and turns, cracks run out from the centre one after another,
// the seal tightens and trembles, and the buzzes come faster. At full charge it shatters: a flash, a shock ring,
// twelve shards and sparks flying out, the lock springing open, then the System window glitches in.
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Modal, Pressable, Text, View } from "react-native";
import Svg, { Circle, Line, Path, Polygon } from "react-native-svg";
import { doneFeel, lockFeel, tapFeel } from "../lib/haptics";
import { Frame, Label, SysButton, nativeDriver } from "./sys";
import { useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const HOLD_MS = 1500;
const S = 200; // seal size
const C = 100; // centre
const R = 92; // charge ring radius
const CIRC = 2 * Math.PI * R;
const ACircle = Animated.createAnimatedComponent(Circle);
const APath = Animated.createAnimatedComponent(Path);
// Buzzes while charging: further apart at first, then faster and faster.
const TICKS = [250, 500, 700, 880, 1030, 1160, 1270, 1360, 1430];

// The seal: a hexagon around the centre (pointy top).
const HEX = [[100, 33], [159, 66.5], [159, 133.5], [100, 167], [41, 133.5], [41, 66.5]];
const HEX_PTS = HEX.map((p) => p.join(",")).join(" ");
// Cracks run out from the centre, each starting at its own point of the charge.
const CRACKS = [
  { pts: [[100, 100], [86, 80], [78, 58], [64, 44]], at: 0.18 },
  { pts: [[100, 100], [118, 86], [140, 78], [158, 62]], at: 0.32 },
  { pts: [[100, 100], [112, 122], [128, 140], [136, 162]], at: 0.45 },
  { pts: [[100, 100], [82, 116], [62, 128], [44, 136]], at: 0.58 },
  { pts: [[100, 100], [102, 76], [98, 54], [102, 34]], at: 0.7 },
  { pts: [[100, 100], [124, 104], [146, 112], [160, 104]], at: 0.8 },
  { pts: [[100, 100], [94, 126], [100, 148], [96, 166]], at: 0.88 },
];
const lenOf = (pts) => pts.slice(1).reduce((a, p, i) => a + Math.hypot(p[0] - pts[i][0], p[1] - pts[i][1]), 0);
const pathOf = (pts) => `M${pts.map((p) => p.join(" ")).join(" L")}`;
// Twelve shards: each sixth of the hexagon split at its edge's (slightly off) middle.
const SHARDS = HEX.flatMap((v, i) => {
  const w = HEX[(i + 1) % 6];
  const k = i % 2 ? 0.42 : 0.58;
  const m = [v[0] + (w[0] - v[0]) * k, v[1] + (w[1] - v[1]) * k];
  const c = [C + (i % 3) - 1, C + ((i + 1) % 3) - 1];
  return [[c, v, m], [c, m, w]];
}).map((tri, j) => {
  const cx = (tri[0][0] + tri[1][0] + tri[2][0]) / 3;
  const cy = (tri[0][1] + tri[1][1] + tri[2][1]) / 3;
  const a = Math.atan2(cy - C, cx - C);
  const d = 80 + ((j * 37) % 70); // how far it flies
  return { pts: tri.map((p) => p.join(",")).join(" "), dx: Math.cos(a) * d, dy: Math.sin(a) * d + 18, rot: ((j % 2 ? 1 : -1) * (40 + ((j * 53) % 120))) };
});
// Sparks: small bright squares bursting out between the shards.
const SPARKS = Array.from({ length: 16 }, (_, j) => {
  const a = (j / 16) * Math.PI * 2 + (j % 3) * 0.2;
  const d = 110 + ((j * 29) % 60);
  return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: 3 + (j % 3) };
});

// kind: label of what opens (e.g. "Social media"), minutes, cost. onConfirm: does the purchase, returns a promise.
// App blocking adds a moment to think: `question` ("Do you really need this now?"), a `quote`, and `pause`
// seconds before the seal can be held at all. `errorText(code)` turns a failed purchase into words.
export default function Unlock({ kind, minutes, cost, onConfirm, onClose, question, quote, pause = 0, errorText, note }) {
  const { color, font } = useTheme();
  const charge = useRef(new Animated.Value(0)).current; // 0 → 1 while you hold (JS driven: it moves SVG strokes)
  const burst = useRef(new Animated.Value(0)).current; // 0 → 1 when it shatters
  const flash = useRef(new Animated.Value(0)).current;
  const win = useRef(new Animated.Value(0)).current;
  const anim = useRef(null);
  const ticks = useRef([]);
  const [phase, setPhase] = useState("hold"); // hold | breaking | granted | error
  const [error, setError] = useState(null);
  const [wait, setWait] = useState(Math.max(0, Math.ceil(pause)));

  useEffect(() => () => { anim.current?.stop(); ticks.current.forEach(clearTimeout); }, []);
  useEffect(() => {
    if (wait <= 0) return undefined;
    const id = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(id);
  }, [wait]);

  function start() {
    if (phase !== "hold" || wait > 0) return;
    tapFeel();
    ticks.current = TICKS.map((ms) => setTimeout(tapFeel, ms));
    anim.current = Animated.timing(charge, { toValue: 1, duration: HOLD_MS, easing: Easing.in(Easing.quad), useNativeDriver: false });
    anim.current.start(({ finished }) => { if (finished) breakSeal(); });
  }
  function stop() {
    if (phase !== "hold") return;
    ticks.current.forEach(clearTimeout);
    anim.current?.stop();
    // Let go: the cracks close again.
    Animated.timing(charge, { toValue: 0, duration: 320, easing: Easing.out(Easing.cubic), useNativeDriver: false }).start();
  }
  async function breakSeal() {
    setPhase("breaking");
    lockFeel();
    setTimeout(doneFeel, 260);
    burst.setValue(0);
    flash.setValue(0);
    Animated.parallel([
      Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }),
      Animated.sequence([
        Animated.timing(flash, { toValue: 1, duration: 70, useNativeDriver: nativeDriver }),
        Animated.timing(flash, { toValue: 0, duration: 380, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }),
      ]),
    ]).start();
    try {
      const started = Date.now();
      await onConfirm();
      // Let the shards fly before the window comes in.
      setTimeout(() => {
        setPhase("granted");
        win.setValue(0);
        Animated.timing(win, { toValue: 1, duration: 380, easing: Easing.out(Easing.back(1.6)), useNativeDriver: nativeDriver }).start();
      }, Math.max(0, 820 - (Date.now() - started)));
    } catch (e) {
      setError(e?.message);
      setPhase("error");
    }
  }

  const broken = phase !== "hold";
  const dash = charge.interpolate({ inputRange: [0, 1], outputRange: [CIRC, 0] });
  const shake = charge.interpolate({ inputRange: [0, 0.5, 0.6, 0.7, 0.8, 0.88, 0.94, 1], outputRange: [0, 0, 0.8, -1, 1.6, -2.2, 2.8, -3] });
  const squeeze = charge.interpolate({ inputRange: [0, 1], outputRange: [1, 0.95] });
  const glow = charge.interpolate({ inputRange: [0, 1], outputRange: [0, 0.9] });
  const runes = charge.interpolate({ inputRange: [0, 1], outputRange: ["0deg", "75deg"] });
  const runeOn = charge.interpolate({ inputRange: [0, 1], outputRange: [0.18, 1] });
  const hexLit = charge.interpolate({ inputRange: [0, 1], outputRange: [0, 1] });

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: "rgba(1,4,10,0.97)", alignItems: "center", justifyContent: "center", padding: 22 }}>
        <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: "#DDE9FF", opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }) }} />
        {phase === "granted" ? (
          // The System window: glitches in, then shows what's unlocked.
          <Animated.View style={{ width: "100%", maxWidth: 380,
            opacity: win.interpolate({ inputRange: [0, 0.3, 0.45, 0.6, 1], outputRange: [0, 1, 0.3, 1, 1] }),
            transform: [{ scaleY: win.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }, { translateX: win.interpolate({ inputRange: [0, 0.4, 0.5, 1], outputRange: [0, 6, -4, 0] }) }] }}>
            <Frame kind="premium" cut={16} contentStyle={{ padding: 20, gap: 12, alignItems: "center" }}>
              <Label tone={color.hi} style={{ letterSpacing: 4 }}>{t.unlock.kicker}</Label>
              <Text style={{ fontFamily: font.displayHeavy, fontSize: 26, letterSpacing: 2, color: "#FFFFFF", textAlign: "center" }}>{t.unlock.granted}</Text>
              <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 22, color: color.text, textAlign: "center" }}>{fill(t.unlock.line, { kind, min: minutes })}</Text>
              {cost ? <Text style={{ fontFamily: font.num, fontSize: 18, color: color.reward }}>{fill(t.unlock.cost, { n: cost })}</Text> : null}
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted, textAlign: "center" }}>{note ?? t.unlock.note}</Text>
              <SysButton label={t.unlock.ok} onPress={onClose} style={{ alignSelf: "stretch" }} />
            </Frame>
          </Animated.View>
        ) : (
          <View style={{ alignItems: "center", gap: 18 }}>
            <Label tone={color.hi} style={{ letterSpacing: 4 }}>{t.unlock.sealKicker}</Label>
            <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF", textAlign: "center" }}>{fill(t.unlock.title, { kind, min: minutes })}</Text>
            {question ? <Text style={{ fontFamily: font.bodyBold, fontSize: 16, lineHeight: 22, color: color.text, textAlign: "center", maxWidth: 320 }}>{question}</Text> : null}
            {quote ? (
              <View style={{ maxWidth: 320, gap: 4 }}>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted, textAlign: "center", fontStyle: "italic" }}>{`“${quote.text}”`}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted, textAlign: "center" }}>{quote.who}</Text>
              </View>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={fill(t.unlock.holdLabel, { kind, min: minutes, n: cost })} accessibilityHint={t.unlock.holdHint}
              onPressIn={start} onPressOut={stop} disabled={phase !== "hold" || wait > 0}>
              <View style={{ width: S, height: S, opacity: wait > 0 ? 0.35 : 1 }}>
                {/* The glow behind the seal grows as you hold. */}
                <Animated.View pointerEvents="none" style={{ position: "absolute", left: 30, top: 30, width: 140, height: 140, borderRadius: 70, backgroundColor: "rgba(120,160,255,0.22)",
                  shadowColor: "#8FB4FF", shadowOpacity: 1, shadowRadius: 30, opacity: broken ? 0 : glow }} />
                {/* The rune ring: wakes up and turns. */}
                <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: broken ? 0 : runeOn, transform: [{ rotate: runes }] }}>
                  <Svg width={S} height={S}>
                    {Array.from({ length: 24 }, (_, i) => {
                      const a = (i / 24) * Math.PI * 2;
                      const r1 = 82;
                      const r2 = i % 3 ? 86 : 89;
                      return <Line key={i} x1={C + Math.cos(a) * r1} y1={C + Math.sin(a) * r1} x2={C + Math.cos(a) * r2} y2={C + Math.sin(a) * r2} stroke={color.frame} strokeWidth={i % 3 ? 1 : 2} />;
                    })}
                  </Svg>
                </Animated.View>
                {/* The seal itself (gone once it shatters: the shards take over). */}
                <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: broken ? 0 : 1, transform: [{ translateX: shake }, { scale: squeeze }] }}>
                  <Svg width={S} height={S}>
                    <Circle cx={C} cy={C} r={R} stroke="rgba(159,203,255,0.12)" strokeWidth={4} fill="none" />
                    <ACircle cx={C} cy={C} r={R} stroke={color.purple} strokeWidth={4} fill="none" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={dash}
                      strokeLinecap="round" transform={`rotate(-90 ${C} ${C})`} />
                    <Polygon points={HEX_PTS} fill="rgba(15,45,102,0.55)" stroke={color.frame} strokeWidth={1.6} />
                  </Svg>
                  {/* Its inside lights up with the charge. */}
                  <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: hexLit }}>
                    <Svg width={S} height={S}><Polygon points={HEX_PTS} fill="rgba(120,160,255,0.45)" /></Svg>
                  </Animated.View>
                  <Svg width={S} height={S} style={{ position: "absolute", left: 0, top: 0 }}>
                    <Polygon points="100,62 128,78 128,122 100,138 72,122 72,78" fill="none" stroke="rgba(207,228,255,0.35)" strokeWidth={1} strokeDasharray="3 4" />
                    {/* lock */}
                    <Path d="M88 98 v-8 a12 12 0 0 1 24 0 v8" stroke={color.frame} strokeWidth={2.4} fill="none" />
                    <Polygon points="84,98 116,98 116,120 84,120" fill={color.frame} />
                    <Line x1={100} y1={106} x2={100} y2={113} stroke="#01040A" strokeWidth={2.4} strokeLinecap="round" />
                    {/* cracks, each running out from the centre as the charge passes its point */}
                    {CRACKS.map((k) => {
                      const L = lenOf(k.pts);
                      const off = charge.interpolate({ inputRange: [0, k.at, Math.min(1, k.at + 0.22), 1], outputRange: [L, L, 0, 0] });
                      return <APath key={k.at} d={pathOf(k.pts)} stroke="#FFFFFF" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${L} ${L}`} strokeDashoffset={off} />;
                    })}
                  </Svg>
                </Animated.View>
                {broken ? (
                  <>
                    {/* The shock ring. */}
                    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 40, top: 40, width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: "#CFE0FF",
                      opacity: burst.interpolate({ inputRange: [0, 0.1, 0.7], outputRange: [0, 0.9, 0], extrapolate: "clamp" }),
                      transform: [{ scale: burst.interpolate({ inputRange: [0, 0.7], outputRange: [0.5, 2.6], extrapolate: "clamp" }) }] }} />
                    {/* The shards. */}
                    {SHARDS.map((sh, j) => (
                      <Animated.View key={j} pointerEvents="none" style={{ position: "absolute", left: 0, top: 0,
                        opacity: burst.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 0.9, 0] }),
                        transform: [
                          { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, sh.dx] }) },
                          { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, sh.dy] }) },
                          { rotate: burst.interpolate({ inputRange: [0, 1], outputRange: ["0deg", `${sh.rot}deg`] }) },
                        ] }}>
                        <Svg width={S} height={S}>
                          <Polygon points={sh.pts} fill="rgba(70,110,210,0.75)" stroke="#CFE0FF" strokeWidth={1.2} strokeLinejoin="round" />
                        </Svg>
                      </Animated.View>
                    ))}
                    {/* Sparks. */}
                    {SPARKS.map((sp, j) => (
                      <Animated.View key={`s${j}`} pointerEvents="none" style={{ position: "absolute", left: C - sp.s / 2, top: C - sp.s / 2, width: sp.s, height: sp.s, backgroundColor: j % 4 ? "#FFFFFF" : color.purple,
                        opacity: burst.interpolate({ inputRange: [0, 0.15, 0.8], outputRange: [0, 1, 0], extrapolate: "clamp" }),
                        transform: [
                          { translateX: burst.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dx] }) },
                          { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, sp.dy] }) },
                        ] }} />
                    ))}
                    {/* The lock springs open in the middle. */}
                    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0,
                      opacity: burst.interpolate({ inputRange: [0, 0.15, 0.75, 1], outputRange: [0, 1, 1, 0] }),
                      transform: [{ scale: burst.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0.8, 1.25, 1.1] }) }, { translateY: burst.interpolate({ inputRange: [0, 1], outputRange: [0, -10] }) }] }}>
                      <Svg width={S} height={S}>
                        <Path d="M88 98 v-8 a12 12 0 0 1 24 0 v-6" stroke="#FFFFFF" strokeWidth={2.6} fill="none" strokeLinecap="round" transform="rotate(-24 88 98)" />
                        <Polygon points="84,98 116,98 116,120 84,120" fill="#FFFFFF" />
                      </Svg>
                    </Animated.View>
                  </>
                ) : null}
              </View>
            </Pressable>
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.muted }}>{phase === "breaking" ? t.unlock.breaking : wait > 0 ? fill(t.unlock.think, { n: wait }) : cost ? fill(t.unlock.hold, { n: cost }) : t.unlock.holdFree}</Text>
            {phase === "error" ? (
              <>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: "#F6B45A", textAlign: "center" }}>{errorText ? errorText(error) : error === "no-coins" ? t.shop.noCoins : error === "other-kind" ? t.shop.otherKind : t.shop.failed}</Text>
                <SysButton label={t.unlock.close} onPress={onClose} />
              </>
            ) : (
              <Pressable accessibilityRole="button" onPress={onClose} disabled={phase !== "hold"} style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.unlock.cancel}</Text>
              </Pressable>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

