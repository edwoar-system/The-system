// A player's name in their name style (game/nameStyles.js). Friends see it too: Status, a friend's page, lists.
// v2 (Dec 25): no neon glow, no gradient sweep, no sparkles. Each style is one real thing, drawn with plain Text
// copies: a hard print shadow, crisp metal bands, a second riso ink out of register, a window the name types into,
// a black plate for the Shadow Monarch, a hanko seal. `live` (Status, a friend's page, the shop's big preview)
// turns on its one motion and the tap; lists stay still. Reduce motion = still. Text, View and react-native-svg
// on the native driver only, so it reaches every build over the air.
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { bandSlices, nameMoves, nameStyleOf, stopBands } from "../game/nameStyles";
import { doneFeel, tapFeel } from "../lib/haptics";
import { nativeDriver, useStill } from "./sys";
import { Lightning, MARK_OF, Mark } from "./shapes";
import { t } from "../i18n";

const D = nativeDriver;
const rnd = (k, j) => { const x = Math.sin(k * 127.1 + j * 311.7 + 7.3) * 43758.5453; return x - Math.floor(x); };
const hide = { "aria-hidden": true, accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" };
const T = (v, toValue, duration, easing = Easing.linear) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: D });
const pingPong = (v, dur) => Animated.loop(Animated.sequence([T(v, 1, dur / 2, Easing.inOut(Easing.sin)), T(v, 0, dur / 2, Easing.inOut(Easing.sin))]));
// Error: which slices slip and how far (× font size); one in the lower half of the letters turns red. (The top and
// bottom slices hold no ink: capitals sit between about 20 % and 80 % of the line.)
const SLIP = [0, 0.14, 0, -0.1, 0.2, 0, 0];
const SLIP_RED = 4;

export default function NameText({ effect, style, box, live = false, children }) {
  const s = nameStyleOf(effect);
  const still = useStill();
  const moving = live && !still && nameMoves(effect);
  const text = typeof children === "string" ? children : String(children ?? "");
  const [size, setSize] = useState(null);
  const [burst, setBurst] = useState(0);
  const [typed, setTyped] = useState(text.length);
  const typeTimer = useRef(null);
  const v = useRef({
    drift: new Animated.Value(0), snap: new Animated.Value(1), slip: new Animated.Value(0), sweep: new Animated.Value(0),
    seal: new Animated.Value(1), rise: new Animated.Value(1), rules: new Animated.Value(1), open: new Animated.Value(1),
    sink: new Animated.Value(0), flash: new Animated.Value(0),
  }).current;

  // System: the name types itself into its window (on first sight and on a tap).
  const typeIn = () => {
    clearInterval(typeTimer.current);
    let n = 0;
    setTyped(0);
    typeTimer.current = setInterval(() => { n += 1; setTyped(n); if (n >= text.length) clearInterval(typeTimer.current); }, 60);
  };
  useEffect(() => {
    if (moving && s.typeIn) typeIn();
    else setTyped(text.length);
    return () => clearInterval(typeTimer.current);
  }, [moving, effect, text]); // eslint-disable-line react-hooks/exhaustive-deps

  // The one motion each style has (only while live).
  useEffect(() => {
    if (!moving) return undefined;
    const anims = [];
    if (s.misprint) anims.push(pingPong(v.drift, 3800));
    if (s.slip) anims.push(Animated.loop(Animated.sequence([Animated.delay(3200), T(v.slip, 1, 0), Animated.delay(90), T(v.slip, 0, 0), Animated.delay(130), T(v.slip, 1, 0), Animated.delay(55), T(v.slip, 0, 0), Animated.delay(800)])));
    if (s.sheen) anims.push(Animated.loop(Animated.sequence([T(v.sweep, 0, 0), T(v.sweep, 1, 1500, Easing.inOut(Easing.quad)), Animated.delay(s.sheen.every ?? 5000)])));
    // The Monarch: now and then the name sinks a little into the dark and comes back up.
    if (s.sink) anims.push(Animated.loop(Animated.sequence([Animated.delay(5200), T(v.sink, 1, 900, Easing.inOut(Easing.sin)), Animated.delay(250), T(v.sink, 0, 1300, Easing.out(Easing.cubic))])));
    if (s.crackle) anims.push(Animated.loop(Animated.sequence([Animated.delay(4600), T(v.flash, 1, 0), Animated.delay(55), T(v.flash, 0.15, 0), Animated.delay(80), T(v.flash, 0.8, 0), Animated.delay(45), T(v.flash, 0, 260), Animated.delay(1400)])));
    anims.forEach((a) => a.start());
    return () => { anims.forEach((a) => a.stop()); v.slip.setValue(0); v.sink.setValue(0); v.flash.setValue(0); };
  }, [moving, effect]); // eslint-disable-line react-hooks/exhaustive-deps

  const onTap = () => {
    const k = s.tap;
    if (k === "type") { tapFeel(); v.open.setValue(0); T(v.open, 1, 280, Easing.out(Easing.cubic)).start(); typeIn(); return; }
    if (k === "stamp") { tapFeel(); v.seal.setValue(0); T(v.seal, 0.45, 230, Easing.in(Easing.quad)).start(({ finished }) => { if (finished) { doneFeel(); T(v.seal, 1, 420, Easing.out(Easing.quad)).start(); } }); return; }
    if (k === "snap") { tapFeel(); Animated.sequence([T(v.snap, 0, 110, Easing.out(Easing.quad)), Animated.delay(300), T(v.snap, 1, 560, Easing.out(Easing.back(2.4)))]).start(); return; }
    if (k === "glitch") { tapFeel(); Animated.sequence([T(v.slip, 1, 0), Animated.delay(120), T(v.slip, 0, 0), Animated.delay(45), T(v.slip, 1, 0), Animated.delay(220), T(v.slip, 0, 0)]).start(); return; }
    if (k === "rise") { doneFeel(); v.rise.setValue(0); T(v.rise, 1, 820, Easing.out(Easing.cubic)).start(); setBurst((n) => n + 1); return; }
    if (k === "gild") { doneFeel(); v.rules.setValue(0); Animated.parallel([T(v.rules, 1, 650, Easing.out(Easing.cubic)), Animated.sequence([T(v.sweep, 0, 0), T(v.sweep, 1, 900, Easing.inOut(Easing.quad))])]).start(); return; }
    if (k === "bolt") doneFeel(); else tapFeel();
    setBurst((n) => n + 1);
  };

  // Plain: just the text, as it always was.
  const plain = !s.fill && !s.stops && !s.bands && !s.plate;
  if (plain) return <Text style={style}>{children}</Text>;

  const flat = StyleSheet.flatten(style) ?? {};
  const fs = flat.fontSize ?? 16;
  const W = size?.w ?? 0;
  const H = size?.h ?? 0;
  // The copies get a little extra width, so a rounding difference never wraps the last letter.
  const PAD = 8;
  const align = flat.textAlign ?? "left";
  const dx = align === "center" ? -PAD / 2 : align === "right" ? -PAD : 0;
  const abs = { position: "absolute", left: dx, top: 0, width: W + PAD };
  const copy = (key, extra) => <Text key={key} style={[style, abs, extra]}>{children}</Text>;
  const bands = s.stops ? stopBands(s.stops) : s.bands ? bandSlices(s.bands, live && fs >= 24 ? Math.max(12, Math.min(44, Math.round(fs * 1.25))) : 8).map((c, i, a) => ({ from: i / a.length, to: (i + 1) / a.length, color: c })) : null;
  const fillColor = s.fill ?? (bands ? bands[0].color : flat.color);
  const hiddenFill = !!bands || !!s.slip; // the slices draw the letters; the base keeps the space
  const canTap = moving && !!s.tap;
  const riseY = Animated.add(v.rise.interpolate({ inputRange: [0, 1], outputRange: [H * 0.75, 0] }), Animated.multiply(v.sink, H * 0.12));
  const riseO = Animated.multiply(v.rise.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.7, 1] }), v.sink.interpolate({ inputRange: [0, 1], outputRange: [1, 0.72] }));
  const shown = text.slice(0, typed);
  const rest = text.slice(typed);
  const typing = !!rest;

  const letters = (
    <View onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((o) => (o && o.w === width && o.h === height ? o : { w: width, h: height })); }}>
      {moving && s.particles?.kind === "smoke" && size ? <Particles kind="smoke" color={s.particles.color} n={s.particles.n} W={W} H={H} fs={fs} /> : null}
      <Animated.View style={s.tap === "rise" ? { opacity: riseO, transform: [{ translateY: riseY }] } : null}>
        {size && !typing ? (
          <View {...hide} pointerEvents="none" style={StyleSheet.absoluteFill}>
            {s.glow ? copy("g", { color: s.glow.color, textShadowColor: s.glow.color, textShadowRadius: Math.max(3, Math.round(fs * s.glow.r)), textShadowOffset: { width: 0, height: 0 }, opacity: 0.8 }) : null}
            {s.shadow ? copy("s", { color: s.shadow.color, left: dx + s.shadow.x * fs, top: s.shadow.y * fs }) : null}
            {/* Thunder: now and then the shadow lights up for a moment, as if lightning struck somewhere far off. */}
            {moving && s.crackle ? (
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.flash }]}>
                {copy("f", { color: "#C9DBFF", left: dx + s.shadow.x * fs, top: s.shadow.y * fs * 1.3 })}
              </Animated.View>
            ) : null}
            {/* Riso: the second ink under the first, a little out of register and drifting; a tap lines them up,
                then they spring apart again. */}
            {s.misprint ? (
              <Animated.View style={[StyleSheet.absoluteFill, { transform: [
                { translateX: Animated.multiply(Animated.multiply(v.drift.interpolate({ inputRange: [0, 1], outputRange: [0.8, 1.3] }), v.snap), s.misprint.x * fs) },
                { translateY: Animated.multiply(Animated.multiply(v.drift.interpolate({ inputRange: [0, 1], outputRange: [1.2, 0.85] }), v.snap), s.misprint.y * fs) }] }]}>
                {copy("m", { color: s.misprint.color })}
              </Animated.View>
            ) : null}
          </View>
        ) : null}
        {/* The letters in the flow (they size the name). */}
        <Text style={[style, { color: hiddenFill && !typing ? "transparent" : fillColor }]}>
          {shown}
          {rest ? <Text style={{ color: "transparent" }}>{rest}</Text> : null}
        </Text>
        {size && !typing ? (
          <View {...hide} pointerEvents="none" style={StyleSheet.absoluteFill}>
            {/* Crisp bands (metal, ice, a split), lower band first so the one above covers the seam. */}
            {bands ? bands.map((b, i) => {
              const top = Math.round(b.from * H);
              const bottom = Math.round(b.to * H);
              return (
                <View key={i} style={{ position: "absolute", left: dx, top, width: W + PAD, height: bottom - top + (i < bands.length - 1 ? 1 : 0), overflow: "hidden", zIndex: bands.length - i }}>
                  <Text style={[style, { position: "absolute", left: 0, top: -top, width: W + PAD, color: b.color }]}>{children}</Text>
                </View>
              );
            }) : null}
            {/* Error: the letters in slices that slip sideways now and then (one goes red). */}
            {s.slip ? SLIP.map((f, i) => {
              const top = Math.round((i * H) / SLIP.length);
              const bottom = Math.round(((i + 1) * H) / SLIP.length);
              // Still (lists, the shop chip): one line stays slipped and red, so you can still tell what it is.
              const move = moving ? (f ? { transform: [{ translateX: Animated.multiply(v.slip, f * fs) }] } : null) : i === SLIP_RED ? { transform: [{ translateX: 0.12 * fs }] } : null;
              return (
                <Animated.View key={i} style={[{ position: "absolute", left: dx, top, width: W + PAD, height: bottom - top + 1, overflow: "hidden" }, move]}>
                  <Text style={[style, { position: "absolute", left: 0, top: -top, width: W + PAD, color: fillColor }]}>{children}</Text>
                  {i === SLIP_RED ? (
                    <Animated.View style={[StyleSheet.absoluteFill, { opacity: moving ? v.slip : 1 }]}>
                      <Text style={[style, { position: "absolute", left: 0, top: -top, width: W + PAD, color: s.slip.color }]}>{children}</Text>
                    </Animated.View>
                  ) : null}
                </Animated.View>
              );
            }) : null}
            {moving && s.sheen ? <Sheen sweep={v.sweep} W={W} H={H} dx={dx} pad={PAD} style={style}>{children}</Sheen> : null}
          </View>
        ) : null}
      </Animated.View>
      {size && s.rules ? <Rules color={s.rules.color} W={W} H={H} fs={fs} draw={v.rules} /> : null}
      {moving && size && s.particles && s.particles.kind !== "smoke" ? <Particles kind={s.particles.kind} color={s.particles.color} n={s.particles.n} W={W} H={H} fs={fs} /> : null}
      {burst && size ? <Burst key={burst} kind={s.tap} s={s} W={W} H={H} fs={fs} dx={dx} pad={PAD} style={style}>{children}</Burst> : null}
    </View>
  );

  // The name with what it sits in: a window, a black plate, a strip of paper; a seal after it.
  const fit = s.plate ? <Plate p={s.plate} fs={fs} open={v.open}>{letters}</Plate> : letters;
  const body = s.seal ? (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      {fit}
      <Seal seal={s.seal} H={H || fs * 1.25} fs={fs} press={v.seal} />
    </View>
  ) : fit;
  // The root lines its content up like the text, so a plate hugs the name in a list row as well.
  const hug = { alignItems: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start" };
  if (!canTap) return <View style={[hug, box]}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} accessibilityHint={t.nameShop.tapHint} onPress={onTap} hitSlop={10} style={[hug, box]}>
      {body}
    </Pressable>
  );
}

// A window (Solo Leveling's blue one), a black plate (the Shadow Monarch's: black with yellow) or a strip of paper.
function Plate({ p, fs, open, children }) {
  const pv = Math.round(fs * 0.26);
  const ph = Math.round(fs * 0.5);
  if (p.kind === "paper") {
    return (
      <View style={{ paddingVertical: Math.round(fs * 0.16), paddingHorizontal: Math.round(fs * 0.42), backgroundColor: p.color, borderBottomWidth: 2, borderBottomColor: p.edge, transform: [{ rotate: "-1.5deg" }] }}>
        {children}
      </View>
    );
  }
  const black = p.kind === "black";
  const edge = black ? p.color : "#9FCBFF";
  const tick = Math.max(5, Math.round(fs * 0.34));
  const corner = (key, pos) => (
    <View key={key} style={[{ position: "absolute", width: tick, height: tick, borderColor: black ? p.color : "#E4F0FF" }, pos]} />
  );
  return (
    <Animated.View style={{ transform: [{ scaleX: open.interpolate({ inputRange: [0, 1], outputRange: [0.06, 1] }) }], opacity: open.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.3, 1, 1] }) }}>
      <View style={{ paddingVertical: pv, paddingHorizontal: ph, overflow: "hidden", backgroundColor: black ? "#050505" : "rgba(34, 72, 128, 0.38)", borderWidth: 1, borderColor: black ? `${edge}AA` : "rgba(159,203,255,0.75)" }}>
        {children}
      </View>
      {corner("tl", { left: -2, top: -2, borderLeftWidth: 1.5, borderTopWidth: 1.5 })}
      {corner("tr", { right: -2, top: -2, borderRightWidth: 1.5, borderTopWidth: 1.5 })}
      {corner("bl", { left: -2, bottom: -2, borderLeftWidth: 1.5, borderBottomWidth: 1.5 })}
      {corner("br", { right: -2, bottom: -2, borderRightWidth: 1.5, borderBottomWidth: 1.5 })}
    </Animated.View>
  );
}

// A hanko after the name: a red square with one character. A tap presses it down like a stamp.
function Seal({ seal, H, fs, press }) {
  const size = Math.round(H * 0.84);
  // 0 → 0.45: lifted high and coming down; 0.45: it lands (a little squash); then it settles and the ink spreads.
  const scale = press.interpolate({ inputRange: [0, 0.45, 0.55, 0.7, 1], outputRange: [2.3, 1, 0.9, 1.03, 1] });
  return (
    <View style={{ marginLeft: Math.round(fs * 0.38), width: size, height: size }}>
      {/* The ink spreading as it lands. */}
      <Animated.View style={{ position: "absolute", left: 0, top: 0, width: size, height: size, borderWidth: 2, borderColor: seal.bg,
        opacity: press.interpolate({ inputRange: [0, 0.44, 0.46, 1], outputRange: [0, 0, 0.8, 0] }), transform: [{ rotate: "-6deg" }, { scale: press.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 1, 1.7] }) }] }} />
      <Animated.View style={{ width: size, height: size, alignItems: "center", justifyContent: "center", backgroundColor: seal.bg, borderRadius: 2,
        opacity: press.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }),
        transform: [{ rotate: press.interpolate({ inputRange: [0, 0.45, 1], outputRange: ["-22deg", "-6deg", "-6deg"] }) }, { scale }] }}>
        <Text style={{ fontSize: Math.round(size * 0.62), lineHeight: Math.round(size * 0.8), fontWeight: "700", color: seal.color }}>{seal.char}</Text>
      </Animated.View>
    </View>
  );
}

// Sovereign: a thin rule above and below with a small diamond in the middle, like a title page.
function Rules({ color, W, H, fs, draw }) {
  const gap = Math.round(fs * 0.2);
  const line = (key, top) => (
    <Animated.View key={key} style={{ position: "absolute", left: W * 0.06, top, width: W * 0.88, height: 7, alignItems: "center", justifyContent: "center", transform: [{ scaleX: draw }] }}>
      <View style={{ position: "absolute", left: 0, right: 0, top: 3, height: 1, backgroundColor: color, opacity: 0.8 }} />
      <View style={{ width: 5, height: 5, backgroundColor: color, transform: [{ rotate: "45deg" }] }} />
    </Animated.View>
  );
  return <>{line("a", -gap - 4)}{line("b", H + gap - 3)}</>;
}

// Light passing over metal: two soft windows slide across a warm-white copy of the name (the copy slides back the
// same amount, so the letters stay put).
function Sheen({ sweep, W, H, dx, pad, style, children }) {
  const x = sweep.interpolate({ inputRange: [0, 1], outputRange: [-0.3 * W, 1.25 * W] });
  return [[0.2, 0.16], [0.07, 0.42]].map(([f, o]) => {
    const ww = Math.max(5, W * f);
    const left = Animated.add(x, -ww / 2);
    return (
      <Animated.View key={f} style={{ position: "absolute", left: 0, top: 0, width: ww, height: H, overflow: "hidden", opacity: o, transform: [{ translateX: left }] }}>
        <Animated.View style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: [{ translateX: Animated.multiply(left, -1) }] }}>
          <Text style={[style, { position: "absolute", left: dx, top: 0, width: W + pad, color: "#FFF8E6" }]}>{children}</Text>
        </Animated.View>
      </Animated.View>
    );
  });
}

// A few slow particles around the letters (petals, embers, snow, smoke, small bolts), each on the native driver.
const SPEED = { embers: [1800, 1200], snow: [3000, 1400], smoke: [3200, 1400], petals: [4200, 1800], bolts: [2600, 1600] };
function Particles({ kind, color, n = 5, W, H, fs }) {
  const vals = useRef(Array.from({ length: n }, () => new Animated.Value(0))).current;
  useEffect(() => {
    const loops = vals.map((val, k) => {
      const [base, spread] = SPEED[kind] ?? [2400, 1200];
      const dur = base + rnd(k, 1) * spread;
      return Animated.loop(Animated.sequence([Animated.delay(Math.round(rnd(k, 2) * dur)), T(val, 1, dur), T(val, 0, 0)]));
    });
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [kind]); // eslint-disable-line react-hooks/exhaustive-deps
  return vals.map((val, k) => <Particle key={k} v={val} k={k} kind={kind} color={color} W={W} H={H} fs={fs} />);
}

function Particle({ v, k, kind, color, W, H, fs }) {
  const r = (j) => rnd(k, j);
  const io = (a, b) => v.interpolate({ inputRange: a, outputRange: b });
  let size;
  let tf;
  let op;
  if (kind === "petals") {
    size = fs * (0.34 + r(4) * 0.16);
    const x0 = -size + r(3) * W * 0.4;
    const y0 = -H * 0.45 + r(5) * H * 0.35;
    tf = [{ translateX: io([0, 1], [x0, x0 + W * (0.5 + r(6) * 0.45)]) }, { translateY: io([0, 1], [y0, H * 1.05]) },
      { rotate: io([0, 1], ["0deg", `${r(7) > 0.5 ? 260 : -260}deg`]) }, { scaleX: io([0, 0.25, 0.5, 0.75, 1], [1, 0.4, 1, 0.4, 1]) }];
    op = io([0, 0.12, 0.8, 1], [0, 0.9, 0.9, 0]);
  } else if (kind === "bolts") {
    size = fs * (0.42 + r(4) * 0.25);
    const x0 = r(3) * W - size / 2;
    const y0 = r(5) > 0.5 ? -size * 0.7 : H - size * 0.3;
    tf = [{ translateX: x0 }, { translateY: y0 }, { rotate: `${Math.round((r(6) - 0.5) * 50)}deg` }];
    op = io([0, 0.03, 0.07, 0.11, 0.18, 1], [0, 0.9, 0.1, 0.8, 0, 0]);
  } else if (kind === "smoke") {
    size = H * (0.4 + r(4) * 0.35);
    const x0 = r(3) * W - size / 2;
    tf = [{ translateX: io([0, 1], [x0, x0 + (r(6) - 0.5) * W * 0.12]) }, { translateY: io([0, 1], [H * 0.8 - size / 2, -H * 0.3 - size / 2]) }, { scaleX: io([0, 1], [0.5, 1.4]) }, { scaleY: io([0, 1], [0.6, 2]) }];
    op = io([0, 0.25, 0.7, 1], [0, 0.32, 0.16, 0]);
  } else {
    size = kind === "snow" ? 1.8 + r(4) * 2.2 : 1.8 + r(4) * 1.6;
    const x0 = r(3) * W;
    const sw = 5 * (0.5 + r(5));
    const [ya, yb] = kind === "snow" ? [-H * 0.3, H * 1.1] : [H * 0.85, -H * 0.6];
    tf = [{ translateX: io([0, 0.33, 0.66, 1], [x0, x0 + sw, x0 - sw * 0.6, x0 + sw * 0.3]) }, { translateY: io([0, 1], [ya, yb]) }];
    op = io([0, 0.15, 0.7, 1], [0, 0.85, 0.6, 0]);
  }
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: op, transform: tf }}>
      <Mark kind={MARK_OF[kind] ?? "dot"} size={size} color={color} />
    </Animated.View>
  );
}

// What a tap sets off: petals, embers or snow scatter once; Thunder: a bolt strikes from above and the letters flash
// white; the Shadow Monarch: shadow rises from the bottom of the window and a
// yellow ring spreads on the floor.
function Burst({ kind, s, W, H, fs, dx, pad, style, children }) {
  const v = useRef(new Animated.Value(0)).current;
  const big = kind === "bolt" || kind === "rise";
  useEffect(() => {
    const a = T(v, 1, big ? 1200 : 1000, Easing.out(Easing.cubic));
    a.start();
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const io = (a, o) => v.interpolate({ inputRange: a, outputRange: o });
  const cx = W / 2;
  const cy = H / 2;
  const what = kind === "bolt" ? "bolts" : kind === "rise" ? "smoke" : kind === "snow" ? "snow" : kind === "embers" ? "embers" : "petals";
  const color = kind === "bolt" ? "#FFFFFF" : kind === "rise" ? s.particles?.color ?? "#6A6873" : s.particles?.color ?? "#FFFFFF";
  const mark = MARK_OF[what] ?? "dot";
  const n = mark === "soft" ? 9 : big ? 12 : 10;
  const reach = Math.max(W * 0.5, 44);
  return (
    <>
      {kind === "bolt" ? (
        <>
          <Animated.View style={[StyleSheet.absoluteFill, { opacity: io([0, 0.04, 0.12, 0.2, 0.45], [0, 1, 0.3, 1, 0]) }]}>
            <Text style={[style, { position: "absolute", left: dx, top: 0, width: W + pad, color: "#FFFFFF" }]}>{children}</Text>
          </Animated.View>
          {/* The strike: from above the name down onto it, two flashes. */}
          <Animated.View style={{ position: "absolute", left: cx - W * 0.22, top: -H * 2.4, opacity: io([0, 0.03, 0.08, 0.13, 0.3, 1], [0, 1, 0.2, 1, 0, 0]) }}>
            <Lightning w={W * 0.44} h={H * 2.5} seed={3} branches={2} width={2} />
          </Animated.View>
        </>
      ) : null}
      {kind === "rise" ? (
        <Animated.View style={{ position: "absolute", left: cx - W * 0.45, top: H * 0.92 - W * 0.45, width: W * 0.9, height: W * 0.9, borderRadius: W, borderWidth: 1.5, borderColor: s.plate?.color ?? "#EDC152",
          opacity: io([0, 0.08, 0.6, 1], [0, 0.85, 0, 0]), transform: [{ scaleY: 0.18 }, { scale: io([0, 1], [0.2, 1.3]) }] }} />
      ) : null}
      {kind === "rise" ? Array.from({ length: 7 }, (_, k) => {
        const size = H * (0.5 + rnd(k, 4) * 0.4);
        const x0 = ((k + 0.5) / 7) * W + (rnd(k, 3) - 0.5) * W * 0.08 - size / 2;
        return (
          <Animated.View key={`r${k}`} style={{ position: "absolute", left: x0, top: H - size * 0.3,
            opacity: io([0, 0.15, 0.6, 1], [0, 0.45, 0.2, 0]),
            transform: [{ translateY: io([0, 1], [0, -H * (0.9 + rnd(k, 5) * 0.5)]) }, { scaleX: io([0, 1], [0.6, 1.3]) }, { scaleY: io([0, 1], [0.6, 2.2]) }] }}>
            <Mark kind="soft" size={size} color={color} />
          </Animated.View>
        );
      }) : null}
      {kind === "bolt" || kind === "rise" ? null : Array.from({ length: n }, (_, k) => {
        const ang = (k / n) * Math.PI * 2 + rnd(k, 9) * 0.35;
        const dist = reach * (0.6 + rnd(k, 8) * 0.5);
        const size = mark === "dot" ? 2.5 + rnd(k, 4) * 2 : mark === "soft" ? H * (0.5 + rnd(k, 4) * 0.4) : fs * (0.3 + rnd(k, 4) * 0.22);
        const lift = what === "smoke" || what === "embers" ? -H * 0.5 : 0;
        return (
          <Animated.View key={k} style={{ position: "absolute", left: cx - size / 2, top: cy - size / 2,
            opacity: mark === "soft" ? io([0, 0.12, 0.6, 1], [0, 0.7, 0.4, 0]) : io([0, 0.08, 0.7, 1], [0, 1, 0.8, 0]),
            transform: [{ translateX: io([0, 1], [0, Math.cos(ang) * dist]) }, { translateY: io([0, 1], [0, Math.sin(ang) * dist * 0.7 + lift]) },
              { rotate: io([0, 1], ["0deg", `${Math.round((rnd(k, 7) - 0.5) * 400)}deg`]) }, { scale: io([0, 1], [0.6, mark === "soft" ? 1.7 : 1]) }] }}>
            <Mark kind={mark} size={size} color={color} />
          </Animated.View>
        );
      })}
    </>
  );
}
