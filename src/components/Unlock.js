// Opening an app: hold the seal until it breaks, then the System grants access.
// The purchase only happens when the seal breaks; letting go early cancels (the cracks close again).
// While you hold: the ring fills, the rune ring wakes and turns, cracks run out from the centre one after another,
// the seal tightens and trembles, the words around it fade, and the buzzes come faster. At full charge the whole
// screen breaks like a hit phone screen (GlassShatter.js): cracks race out from the seal, then the pieces (the
// seal's own among them) let go one by one and fall, tumbling; then the System window glitches in. With
// "Reduce motion" on: a flash, the seal's own small break and the lock springing open.
import { useEffect, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Modal, Pressable, Text, View, useWindowDimensions } from "react-native";
import Svg, { Circle, Line, Path, Polygon } from "react-native-svg";
import GlassShatter from "./GlassShatter";
import { sealLookOf } from "../game/breakStyles";
import { C, CIRC, CRACKS, HEX_PTS, INNER_PTS, R, S, lenOf, pathOf } from "./sealArt";
import { doneFeel, lockFeel, tapFeel } from "../lib/haptics";
import { Frame, Label, SysButton, nativeDriver } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const HOLD_MS = 1500;
const SHATTER_MS = 2000; // the glass cracking and falling
const WINDOW_AT = 1350; // the System window comes in while the last pieces fall
const ACircle = Animated.createAnimatedComponent(Circle);
const APath = Animated.createAnimatedComponent(Path);
// Buzzes while charging: further apart at first, then faster and faster. After the break: glass landing.
const TICKS = [250, 500, 700, 880, 1030, 1160, 1270, 1360, 1430];
const DEBRIS = [240, 420, 520, 700, 860, 1050];
// Sparks: small bright squares bursting out between the shards.
const SPARKS = Array.from({ length: 16 }, (_, j) => {
  const a = (j / 16) * Math.PI * 2 + (j % 3) * 0.2;
  const d = 110 + ((j * 29) % 60);
  return { dx: Math.cos(a) * d, dy: Math.sin(a) * d, s: 3 + (j % 3) };
});

// kind: label of what opens (e.g. "Social media"), minutes, cost. onConfirm: does the purchase, returns a promise.
// App blocking adds a moment to think: `question` ("Do you really need this now?"), a `quote`, and `pause`
// seconds before the seal can be held at all. `errorText(code)` turns a failed purchase into words.
export default function Unlock({ kind, minutes, cost, onConfirm, onClose, question, quote, pause = 0, errorText, note, look = null }) {
  const { color, font } = useTheme();
  const charge = useRef(new Animated.Value(0)).current; // 0 → 1 while you hold (JS driven: it moves SVG strokes)
  const burst = useRef(new Animated.Value(0)).current; // 0 → 1 when it shatters
  const flash = useRef(new Animated.Value(0)).current;
  const win = useRef(new Animated.Value(0)).current;
  const fall = useRef(new Animated.Value(0)).current; // 0 → 1 while the glass breaks and falls
  const anim = useRef(null);
  const ticks = useRef([]);
  const sealBox = useRef(null);
  const { width: sw, height: sh } = useWindowDimensions();
  const [phase, setPhase] = useState("hold"); // hold | breaking | granted | error
  const [error, setError] = useState(null);
  const [wait, setWait] = useState(Math.max(0, Math.ceil(pause)));
  // The breaking glass is laid out (hidden) as soon as the seal's place is known, so nothing has to be built at the
  // moment it breaks. { cx, cy, seal: { x, y } }; shown while it falls, then gone.
  const [glass, setGlass] = useState(null);
  const [glassOn, setGlassOn] = useState(false);
  const [glassDone, setGlassDone] = useState(false);
  const [still, setStill] = useState(false); // Reduce motion
  const [seed] = useState(() => 1 + Math.floor(Math.random() * 9999));

  useEffect(() => () => { anim.current?.stop(); ticks.current.forEach(clearTimeout); }, []);
  useEffect(() => {
    let live = true;
    AccessibilityInfo.isReduceMotionEnabled?.().then((on) => { if (live) setStill(!!on); }).catch(() => {});
    return () => { live = false; };
  }, []);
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
  // Where the seal is on the screen, so the glass breaks right there (and its pieces carry the seal).
  function measureSeal() {
    return new Promise((resolve) => {
      const node = sealBox.current;
      if (!node?.measureInWindow) { resolve(null); return; }
      const done = setTimeout(() => resolve(null), 120);
      node.measureInWindow((x, y, w, h) => { clearTimeout(done); resolve(Number.isFinite(x) && w > 0 ? { x, y, w, h } : null); });
    });
  }
  const glassAt = (box) => ({ cx: box ? box.x + box.w / 2 : sw / 2, cy: box ? box.y + box.h / 2 : sh / 2, seal: box ? { x: box.x, y: box.y } : null });
  function placeGlass() {
    if (still || phase !== "hold") return;
    // A moment after the screen has faded in, so building it doesn't stutter the fade.
    setTimeout(() => measureSeal().then((box) => { if (box) setGlass((g) => g ?? glassAt(box)); }), 400);
  }
  async function breakSeal() {
    if (!still && !glass) setGlass(glassAt(await measureSeal()));
    setPhase("breaking");
    lockFeel();
    setTimeout(doneFeel, 260);
    burst.setValue(0);
    flash.setValue(0);
    if (!still) {
      fall.setValue(0);
      setGlassOn(true);
      ticks.current = DEBRIS.map((ms) => setTimeout(tapFeel, ms));
      Animated.timing(fall, { toValue: 1, duration: SHATTER_MS, easing: Easing.linear, useNativeDriver: nativeDriver }).start(() => setGlassDone(true));
    }
    Animated.parallel([
      Animated.timing(burst, { toValue: 1, duration: 900, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver }),
      Animated.sequence([
        Animated.timing(flash, { toValue: still ? 1 : 0.3, duration: 50, useNativeDriver: nativeDriver }),
        Animated.timing(flash, { toValue: 0, duration: still ? 380 : 200, easing: Easing.out(Easing.quad), useNativeDriver: nativeDriver }),
      ]),
    ]).start();
    try {
      const started = Date.now();
      await onConfirm();
      // Let the glass break before the window comes in.
      setTimeout(() => {
        setPhase("granted");
        win.setValue(0);
        Animated.timing(win, { toValue: 1, duration: 380, easing: Easing.out(Easing.back(1.6)), useNativeDriver: nativeDriver }).start();
      }, Math.max(0, (still ? 600 : WINDOW_AT) - (Date.now() - started)));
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
  // The words around the seal fade as it's about to go (and come back if you let go).
  const words = charge.interpolate({ inputRange: [0, 0.7, 1], outputRange: [1, 1, 0.2] });
  const wordsStyle = { opacity: broken ? 0 : words, alignItems: "center", gap: 18 };

  return (
    <Modal transparent animationType="fade" visible onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: alpha(color.bg, 0.97), alignItems: "center", justifyContent: "center", padding: 22 }}>
        {glass && !glassDone ? (
          <View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, width: sw, height: sh, opacity: glassOn ? 1 : 0 }}>
            <GlassShatter w={sw} h={sh} cx={glass.cx} cy={glass.cy} seal={glass.seal} progress={fall} run={glassOn} ms={SHATTER_MS} frame={color.frame} purple={color.purple} seed={seed} look={look} />
          </View>
        ) : null}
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
            <Animated.View style={wordsStyle}>
              <Label tone={color.hi} style={{ letterSpacing: 4 }}>{t.unlock.sealKicker}</Label>
              <Text style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF", textAlign: "center" }}>{fill(t.unlock.title, { kind, min: minutes })}</Text>
              {question ? <Text style={{ fontFamily: font.bodyBold, fontSize: 16, lineHeight: 22, color: color.text, textAlign: "center", maxWidth: 320 }}>{question}</Text> : null}
              {quote ? (
                <View style={{ maxWidth: 320, gap: 4 }}>
                  <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.muted, textAlign: "center", fontStyle: "italic" }}>{`“${quote.text}”`}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted, textAlign: "center" }}>{quote.who}</Text>
                </View>
              ) : null}
            </Animated.View>
            <Pressable accessibilityRole="button" accessibilityLabel={fill(t.unlock.holdLabel, { kind, min: minutes, n: cost })} accessibilityHint={t.unlock.holdHint}
              onPressIn={start} onPressOut={stop} disabled={phase !== "hold" || wait > 0}>
              <View ref={sealBox} collapsable={false} onLayout={placeGlass} style={{ width: S, height: S, opacity: wait > 0 ? 0.35 : 1 }}>
                {/* The glow behind the seal grows as you hold. */}
                <Animated.View pointerEvents="none" style={{ position: "absolute", left: 30, top: 30, width: 140, height: 140, borderRadius: 70, backgroundColor: alpha(color.blue, 0.22),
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
                    <Circle cx={C} cy={C} r={R} stroke={alpha(color.accent, 0.12)} strokeWidth={4} fill="none" />
                    <ACircle cx={C} cy={C} r={R} stroke={color.purple} strokeWidth={4} fill="none" strokeDasharray={`${CIRC} ${CIRC}`} strokeDashoffset={dash}
                      strokeLinecap="round" transform={`rotate(-90 ${C} ${C})`} />
                    <Polygon points={HEX_PTS} fill={alpha(color.glow, 0.55)} stroke={color.frame} strokeWidth={1.6} />
                  </Svg>
                  {/* Its inside lights up with the charge. */}
                  <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: hexLit }}>
                    <Svg width={S} height={S}><Polygon points={HEX_PTS} fill={alpha(color.blue, 0.45)} /></Svg>
                  </Animated.View>
                  <Svg width={S} height={S} style={{ position: "absolute", left: 0, top: 0 }}>
                    <Polygon points={INNER_PTS} fill="none" stroke={alpha(color.frame, 0.35)} strokeWidth={1} strokeDasharray="3 4" />
                    {/* lock */}
                    <Path d="M88 98 v-8 a12 12 0 0 1 24 0 v8" stroke={color.frame} strokeWidth={2.4} fill="none" />
                    <Polygon points="84,98 116,98 116,120 84,120" fill={color.frame} />
                    <Line x1={100} y1={106} x2={100} y2={113} stroke={color.bg} strokeWidth={2.4} strokeLinecap="round" />
                    {/* cracks, each running out from the centre as the charge passes its point */}
                    {CRACKS.map((k) => {
                      const L = lenOf(k.pts);
                      const off = charge.interpolate({ inputRange: [0, k.at, Math.min(1, k.at + 0.22), 1], outputRange: [L, L, 0, 0] });
                      return <APath key={k.at} d={pathOf(k.pts)} stroke="#FFFFFF" strokeWidth={1.8} fill="none" strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${L} ${L}`} strokeDashoffset={off} />;
                    })}
                  </Svg>
                </Animated.View>
                {broken && still ? (
                  <>
                    {/* Reduce motion: the seal's own small break instead of the whole screen. The shock ring. */}
                    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 40, top: 40, width: 120, height: 120, borderRadius: 60, borderWidth: 3, borderColor: color.frame,
                      opacity: burst.interpolate({ inputRange: [0, 0.1, 0.7], outputRange: [0, 0.9, 0], extrapolate: "clamp" }),
                      transform: [{ scale: burst.interpolate({ inputRange: [0, 0.7], outputRange: [0.5, 2.6], extrapolate: "clamp" }) }] }} />
                    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: burst.interpolate({ inputRange: [0, 0.6], outputRange: [1, 0], extrapolate: "clamp" }) }}>
                      <Svg width={S} height={S}><Polygon points={HEX_PTS} fill={alpha(color.blue, 0.35)} stroke={color.frame} strokeWidth={1.2} /></Svg>
                    </Animated.View>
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
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.muted, opacity: phase === "breaking" ? 0 : 1 }}>{phase === "breaking" ? t.unlock.breaking : wait > 0 ? fill(t.unlock.think, { n: wait }) : cost ? fill(t.unlock.hold, { n: cost }) : t.unlock.holdFree}</Text>
            {phase === "error" ? (
              <>
                <Text style={{ fontFamily: font.body, fontSize: 13, color: "#F6B45A", textAlign: "center" }}>{errorText ? errorText(error) : error === "no-coins" ? t.shop.noCoins : error === "other-kind" ? t.shop.otherKind : t.shop.failed}</Text>
                <SysButton label={t.unlock.close} onPress={onClose} />
              </>
            ) : (
              <Pressable accessibilityRole="button" onPress={onClose} disabled={phase !== "hold"} style={{ minHeight: 44, justifyContent: "center", opacity: phase === "hold" ? 1 : 0 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.unlock.cancel}</Text>
              </Pressable>
            )}
          </View>
        )}
        {/* The flash on impact, over everything. */}
        <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: look ? sealLookOf(look).color : "#DDE9FF", opacity: flash.interpolate({ inputRange: [0, 1], outputRange: [0, 0.6] }) }} />
      </View>
    </Modal>
  );
}

