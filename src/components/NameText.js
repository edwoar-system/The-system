// A player's name in their name style (game/nameStyles.js). Friends see it too: Status, a friend's page, lists.
// Back to front: smoke behind, the aura (a wide glow that breathes or flickers), the tight glow, glitch copies,
// the letters (one colour, or a gradient drawn as thin slices), the shimmer sweep, particles, the tap burst.
// `live` turns the moving parts on (one name per screen: Status, a friend's page, the shop's preview); lists stay
// still and light. A tap on a live name plays its burst. Reduce motion = everything still. Only Text, View and
// react-native-svg: no new native code, so it reaches every build over the air.
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { bandSlices, nameMoves, nameStyleOf } from "../game/nameStyles";
import { doneFeel, tapFeel } from "../lib/haptics";
import { nativeDriver, useStill } from "./sys";
import { MARK_OF, Mark } from "./shapes";
import { t } from "../i18n";

const D = nativeDriver;
const rnd = (k, j) => { const x = Math.sin(k * 127.1 + j * 311.7 + 7.3) * 43758.5453; return x - Math.floor(x); };
const hide = { "aria-hidden": true, accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" };

export default function NameText({ effect, style, box, live = false, children }) {
  const s = nameStyleOf(effect);
  const still = useStill();
  const moving = live && !still && nameMoves(effect);
  const [size, setSize] = useState(null);
  const [burst, setBurst] = useState(0);
  const aura = useRef(new Animated.Value(0.9)).current;
  const sweep = useRef(new Animated.Value(0)).current;
  const jitter = useRef(new Animated.Value(0)).current;
  const glitchOn = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (!moving) { aura.setValue(0.9); glitchOn.setValue(0); jitter.setValue(0); return undefined; }
    const t = (v, toValue, duration, easing = Easing.linear) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: D });
    const anims = [];
    if (s.pulse) {
      anims.push(Animated.loop(Animated.sequence([t(aura, 1, 1100, Easing.inOut(Easing.sin)), t(aura, 0.3, 1300, Easing.inOut(Easing.sin))])));
    } else if (s.flicker === "storm") {
      // Calm, then a sudden double flash, like lightning behind the letters.
      anims.push(Animated.loop(Animated.sequence([t(aura, 0.45, 500), Animated.delay(2300),
        t(aura, 1, 40), t(aura, 0.25, 60), t(aura, 1, 50), t(aura, 0.5, 90), t(aura, 0.9, 70), t(aura, 0.45, 600), Animated.delay(1500)])));
    } else if (s.flicker) {
      anims.push(Animated.loop(Animated.sequence([0.95, 0.68, 1, 0.58, 0.9, 0.74, 1, 0.62, 0.86].map((v, i) => t(aura, v, 70 + ((i * 37) % 90))))));
    }
    if (s.shimmer) {
      anims.push(Animated.loop(Animated.sequence([t(sweep, 0, 0), t(sweep, 1, 950, Easing.inOut(Easing.quad)), Animated.delay(s.shimmer.every ?? 3000)])));
    }
    if (s.glitch) {
      const hit = (a, b, c) => [t(glitchOn, 1, 0), t(jitter, a, 0), Animated.delay(70), t(jitter, b, 0), Animated.delay(55), t(jitter, c, 0), Animated.delay(45), t(jitter, 0, 0), t(glitchOn, 0, 0)];
      anims.push(Animated.loop(Animated.sequence([Animated.delay(2500), ...hit(3, -2, 4), Animated.delay(240), ...hit(-3, 2, 0), Animated.delay(1900)])));
    }
    anims.forEach((a) => a.start());
    return () => anims.forEach((a) => a.stop());
  }, [moving, effect]); // eslint-disable-line react-hooks/exhaustive-deps

  // Plain: just the text, as it always was.
  if (!s.fill && !s.bands && !s.glow) return <Text style={style}>{children}</Text>;

  const flat = StyleSheet.flatten(style) ?? {};
  const fs = flat.fontSize ?? 16;
  // The gradient in slices: one per pixel row for a big live name (smooth), one per ~2.5 px in lists and chips.
  const sliceN = live && fs >= 24 ? Math.max(12, Math.min(44, Math.round(fs * 1.25))) : Math.max(4, Math.min(10, Math.round((fs * 1.25) / 2.5)));
  const slices = s.bands ? bandSlices(s.bands, sliceN) : null;
  const fillColor = slices ? slices[Math.floor(slices.length / 2)] : s.fill ?? flat.color;
  const W = size?.w ?? 0;
  const H = size?.h ?? 0;
  // The copies get a little extra width, so a rounding difference never wraps the last letter onto a new line.
  const PAD = 8;
  const align = flat.textAlign ?? "left";
  const dx = align === "center" ? -PAD / 2 : align === "right" ? -PAD : 0;
  const abs = { position: "absolute", left: dx, top: 0, width: W + PAD };
  const copy = (key, extra) => <Text key={key} style={[style, abs, extra]}>{children}</Text>;
  const auraR = Math.min(24, Math.round(fs * 0.75));
  const glowR = Math.max(3, Math.round(fs * 0.24));
  const strong = s.tier !== "common";
  const canTap = moving && !!s.burst;

  const body = (
    <View onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((o) => (o && o.w === width && o.h === height ? o : { w: width, h: height })); }} style={canTap ? null : box}>
      {size ? (
        <View {...hide} pointerEvents="none" style={StyleSheet.absoluteFill}>
          {moving && s.particles?.kind === "smoke" ? <Particles kind="smoke" color={s.particles.color} W={W} H={H} fs={fs} /> : null}
          {/* The aura: a wide glow (twice for the moving ones, so it really glows). */}
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: aura }]}>
            {copy("a1", { color: s.aura, textShadowColor: s.aura, textShadowRadius: auraR, textShadowOffset: { width: 0, height: 0 } })}
            {strong ? copy("a2", { color: s.aura, textShadowColor: s.glow, textShadowRadius: Math.round(auraR * 0.6), textShadowOffset: { width: 0, height: 0 }, opacity: 0.8 }) : null}
          </Animated.View>
          {copy("g", { color: s.glow, textShadowColor: s.glow, textShadowRadius: glowR, textShadowOffset: { width: 0, height: 0 } })}
          {s.glitch && moving ? (
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: glitchOn }]}>
              <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: jitter }] }]}>{copy("r", { color: "#FF3B5C", opacity: 0.85 })}</Animated.View>
              <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: Animated.multiply(jitter, -1) }] }]}>{copy("c", { color: "#3BE7FF", opacity: 0.85 })}</Animated.View>
            </Animated.View>
          ) : null}
        </View>
      ) : null}
      {/* The letters themselves, in the flow (they size the name). */}
      <Animated.Text style={[style, { color: fillColor }, s.glitch && moving ? { transform: [{ translateX: Animated.multiply(jitter, 0.35) }] } : null]}>{children}</Animated.Text>
      {size ? (
        <View {...hide} pointerEvents="none" style={StyleSheet.absoluteFill}>
          {slices ? (
            <Animated.View style={[StyleSheet.absoluteFill, s.glitch && moving ? { transform: [{ translateX: Animated.multiply(jitter, 0.35) }] } : null]}>
              {/* Drawn bottom slice first, so each lighter slice above covers the seam (no thin lines between them). */}
              {slices.map((c, i) => {
                const top = Math.round((i * H) / slices.length);
                const bottom = Math.round(((i + 1) * H) / slices.length);
                return (
                  <View key={i} style={{ position: "absolute", left: dx, top, width: W + PAD, height: bottom - top + (i < slices.length - 1 ? 1 : 0), overflow: "hidden", zIndex: slices.length - i }}>
                    <Text style={[style, { position: "absolute", left: 0, top: -top, width: W + PAD, color: c }]}>{children}</Text>
                  </View>
                );
              })}
            </Animated.View>
          ) : null}
          {moving && s.shimmer ? <Shimmer sweep={sweep} W={W} H={H} dx={dx} pad={PAD} style={style}>{children}</Shimmer> : null}
          {moving && s.particles && s.particles.kind !== "smoke" ? <Particles kind={s.particles.kind} color={s.particles.color} W={W} H={H} fs={fs} /> : null}
          {burst ? <Burst key={burst} b={s.burst} W={W} H={H} fs={fs} dx={dx} pad={PAD} style={style}>{children}</Burst> : null}
        </View>
      ) : null}
    </View>
  );
  if (!canTap) return body;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={typeof children === "string" ? children : undefined} accessibilityHint={t.nameShop.tapHint}
      onPress={() => { if (s.burst?.big) doneFeel(); else tapFeel(); setBurst((n) => n + 1); }} hitSlop={10} style={box}>
      {body}
    </Pressable>
  );
}

// A light that sweeps over the letters: three windows (wide and soft → narrow and bright) slide across, each
// showing a white copy of the name. The copy slides back the same amount, so the letters stay put.
function Shimmer({ sweep, W, H, dx, pad, style, children }) {
  const x = sweep.interpolate({ inputRange: [0, 1], outputRange: [-0.35 * W, 1.25 * W] });
  return [[0.3, 0.22], [0.14, 0.42], [0.05, 0.85]].map(([f, o]) => {
    const ww = Math.max(6, W * f);
    const left = Animated.add(x, -ww / 2);
    return (
      <Animated.View key={f} style={{ position: "absolute", left: 0, top: 0, width: ww, height: H, overflow: "hidden", opacity: o, transform: [{ translateX: left }] }}>
        <Animated.View style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: [{ translateX: Animated.multiply(left, -1) }] }}>
          <Text style={[style, { position: "absolute", left: dx, top: 0, width: W + pad, color: "#FFFFFF", textShadowColor: "#FFFFFF", textShadowRadius: 6, textShadowOffset: { width: 0, height: 0 } }]}>{children}</Text>
        </Animated.View>
      </Animated.View>
    );
  });
}

// Particles around the letters (each a View on the native driver, looping with its own delay).
const COUNT = { embers: 9, motes: 8, snow: 8, smoke: 5, sparkles: 6, petals: 5, bolts: 3 };
const SPEED = { embers: [1500, 1100], motes: [3200, 1600], snow: [2700, 1300], smoke: [2600, 1200], sparkles: [1500, 900], petals: [3800, 1600], bolts: [2200, 1400] };
function Particles({ kind, color, W, H, fs }) {
  const n = COUNT[kind] ?? 6;
  const vals = useRef(Array.from({ length: n }, () => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((v, k) => {
      const [base, spread] = SPEED[kind] ?? [2000, 1000];
      const dur = base + rnd(k, 1) * spread;
      return Animated.loop(Animated.sequence([
        Animated.delay(Math.round(rnd(k, 2) * dur)),
        Animated.timing(v, { toValue: 1, duration: dur, easing: Easing.linear, useNativeDriver: D }),
        Animated.timing(v, { toValue: 0, duration: 0, useNativeDriver: D }),
      ]));
    });
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  return vals.map((v, k) => <Particle key={k} v={v} k={k} kind={kind} color={color} W={W} H={H} fs={fs} />);
}

function Particle({ v, k, kind, color, W, H, fs }) {
  const r = (j) => rnd(k, j);
  const io = (a, b) => v.interpolate({ inputRange: a, outputRange: b });
  let size;
  let tf;
  let op;
  if (kind === "sparkles") {
    size = fs * (0.32 + r(4) * 0.3);
    const x0 = r(3) * W - size / 2;
    const y0 = (r(5) * 1.1 - 0.1) * H - size / 2;
    tf = [{ translateX: x0 }, { translateY: y0 }, { scale: io([0, 0.5, 1], [0.1, 1, 0.1]) }, { rotate: io([0, 1], ["0deg", "90deg"]) }];
    op = io([0, 0.5, 1], [0, 1, 0]);
  } else if (kind === "petals") {
    size = fs * (0.38 + r(4) * 0.2);
    const x0 = -size + r(3) * W * 0.4;
    const y0 = -H * 0.5 + r(5) * H * 0.4;
    tf = [{ translateX: io([0, 1], [x0, x0 + W * (0.55 + r(6) * 0.5)]) }, { translateY: io([0, 1], [y0, H * 1.05]) },
      { rotate: io([0, 1], ["0deg", `${r(7) > 0.5 ? 320 : -320}deg`]) }, { scaleX: io([0, 0.25, 0.5, 0.75, 1], [1, 0.35, 1, 0.35, 1]) }];
    op = io([0, 0.1, 0.8, 1], [0, 1, 1, 0]);
  } else if (kind === "bolts") {
    size = fs * (0.5 + r(4) * 0.35);
    const x0 = r(3) * W - size / 2;
    const y0 = r(5) > 0.5 ? -size * 0.75 : H - size * 0.25;
    tf = [{ translateX: x0 }, { translateY: y0 }, { rotate: `${Math.round((r(6) - 0.5) * 50)}deg` }];
    op = io([0, 0.04, 0.08, 0.12, 0.2, 1], [0, 1, 0.15, 0.95, 0, 0]);
  } else if (kind === "smoke") {
    size = H * (0.55 + r(4) * 0.45);
    const x0 = r(3) * W - size / 2;
    tf = [{ translateX: io([0, 1], [x0, x0 + (r(6) - 0.5) * W * 0.25]) }, { translateY: io([0, 1], [H * 0.45 - size / 2, -H * 0.8 - size / 2]) }, { scale: io([0, 1], [0.55, 1.6]) }];
    op = io([0, 0.25, 0.65, 1], [0, 0.55, 0.3, 0]);
  } else {
    // Dots: embers and motes rise, snow falls. A soft halo behind a bright core.
    size = kind === "snow" ? 2 + r(4) * 2.5 : kind === "motes" ? 1.6 + r(4) * 1.6 : 2 + r(4) * 2;
    const x0 = r(3) * W;
    const sw = (kind === "snow" ? 7 : 5) * (0.5 + r(5));
    const [ya, yb] = kind === "snow" ? [-H * 0.35, H * 1.1] : kind === "motes" ? [H * 0.95, -H * 0.55] : [H * 0.8, -H * 0.75];
    tf = [{ translateX: io([0, 0.33, 0.66, 1], [x0, x0 + sw, x0 - sw * 0.6, x0 + sw * 0.3]) }, { translateY: io([0, 1], [ya, yb]) }];
    op = io([0, 0.15, 0.7, 1], [0, 1, kind === "snow" ? 0.9 : 0.75, 0]);
  }
  const mark = MARK_OF[kind] ?? "dot";
  const halo = mark === "dot";
  return (
    <Animated.View style={{ position: "absolute", left: 0, top: 0, opacity: op, transform: tf }}>
      {halo ? (
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
          <View style={{ position: "absolute", width: size * 3, height: size * 3, borderRadius: size * 1.5, backgroundColor: color, opacity: 0.22 }} />
          <Mark kind="dot" size={size} color={color} />
        </View>
      ) : <Mark kind={mark} size={size} color={color} opacity={kind === "smoke" ? 0.9 : 1} />}
    </Animated.View>
  );
}

// The tap: a ring (two for the legendary ones), a flash of the glow, and marks flying out. Plays once.
function Burst({ b, W, H, fs, dx, pad, style, children }) {
  const v = useRef(new Animated.Value(0)).current;
  const big = !!b?.big;
  useEffect(() => {
    const a = Animated.timing(v, { toValue: 1, duration: big ? 1300 : 950, easing: Easing.out(Easing.cubic), useNativeDriver: D });
    a.start();
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  if (!b) return null;
  const io = (a, o) => v.interpolate({ inputRange: a, outputRange: o });
  const cx = W / 2;
  const cy = H / 2;
  const ringD = Math.max(W, H) * (big ? 0.85 : 0.7);
  const ring = (key, delay, to) => (
    <Animated.View key={key} style={{ position: "absolute", left: cx - ringD / 2, top: cy - ringD / 2, width: ringD, height: ringD, borderRadius: ringD / 2,
      borderWidth: big ? 3 : 2, borderColor: b.ring ?? b.color,
      opacity: io([0, delay + 0.02, Math.min(1, delay + 0.7), 1], [0, 1, 0, 0]), transform: [{ scale: io([0, delay, 1], [0.15, 0.15, to]) }] }} />
  );
  const kind = b.kind === "glitch" ? "sparkles" : b.kind;
  const mark = MARK_OF[kind] ?? "dot";
  const n = mark === "soft" ? 12 : big ? 16 : 10;
  const reach = Math.max(W * 0.55, 46) * (big ? 1.3 : 1);
  return (
    <>
      {/* The glow flares up. */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: io([0, 0.12, 1], [0, 1, 0]) }]}>
        <Text style={[style, { position: "absolute", left: dx, top: 0, width: W + pad, color: b.ring ?? b.color, textShadowColor: b.ring ?? b.color, textShadowRadius: Math.min(30, fs), textShadowOffset: { width: 0, height: 0 } }]}>{children}</Text>
      </Animated.View>
      {b.kind === "glitch" ? (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: io([0, 0.05, 0.5, 0.6], [0, 0.9, 0.9, 0]), transform: [{ translateX: io([0, 0.1, 0.2, 0.3, 0.4, 0.5, 1], [0, -9, 7, -5, 10, 0, 0]) }] }]}>
            <Text style={[style, { position: "absolute", left: dx, top: 0, width: W + pad, color: "#FF3B5C" }]}>{children}</Text>
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: io([0, 0.05, 0.5, 0.6], [0, 0.9, 0.9, 0]), transform: [{ translateX: io([0, 0.1, 0.2, 0.3, 0.4, 0.5, 1], [0, 8, -6, 6, -9, 0, 0]) }] }]}>
            <Text style={[style, { position: "absolute", left: dx, top: 0, width: W + pad, color: "#3BE7FF" }]}>{children}</Text>
          </Animated.View>
        </>
      ) : null}
      {b.kind === "bolts" ? (
        // Thunder: a bolt strikes the name from above.
        <Animated.View style={{ position: "absolute", left: cx - H * 0.9, top: -H * 2.1, opacity: io([0, 0.03, 0.08, 0.13, 0.3, 1], [0, 1, 0.25, 1, 0, 0]) }}>
          <Mark kind="bolt" size={H * 1.8} color="#FFFFFF" />
        </Animated.View>
      ) : null}
      {ring("r1", 0, big ? 2.2 : 1.6)}
      {big ? ring("r2", 0.18, 2.8) : null}
      {Array.from({ length: n }, (_, k) => {
        const ang = (k / n) * Math.PI * 2 + rnd(k, 9) * 0.35;
        const dist = reach * (0.65 + rnd(k, 8) * 0.55);
        const size = mark === "dot" ? 2.5 + rnd(k, 4) * 2.5 : mark === "soft" ? H * (0.35 + rnd(k, 4) * 0.3) : fs * (0.32 + rnd(k, 4) * 0.28);
        const lift = kind === "smoke" || kind === "embers" || kind === "motes" ? -H * 0.5 : 0;
        return (
          <Animated.View key={k} style={{ position: "absolute", left: cx - size / 2, top: cy - size / 2,
            opacity: mark === "soft" ? io([0, 0.1, 0.6, 1], [0, 0.55, 0.3, 0]) : io([0, 0.08, 0.7, 1], [0, 1, 0.85, 0]),
            transform: [{ translateX: io([0, 1], [0, Math.cos(ang) * dist]) }, { translateY: io([0, 1], [0, Math.sin(ang) * dist * 0.7 + lift]) },
              { rotate: io([0, 1], ["0deg", `${Math.round((rnd(k, 7) - 0.5) * 540)}deg`]) }, { scale: io([0, 1], [0.6, mark === "soft" ? 1.8 : 1]) }] }}>
            <Mark kind={mark} size={size} color={b.color} />
          </Animated.View>
        );
      })}
    </>
  );
}
