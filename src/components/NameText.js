// A player's name in their name style (game/nameStyles.js). Friends see it too: Status, a friend's page, lists.
// v3: light in layers, like a neon tube or a magic light: a wide bloom, a halo, a tight glow, then the letters
// (one colour, smooth bands or crisp metal bands), and a white-hot core while you charge it. Reactive:
//   - press and hold → it charges (brighter, wider); let go after the charge → a flare and, on Status or a
//     friend's page, a System readout of the aura; a quick tap → the style's own moment.
//   - `power` (auraPower): brighter with today's main quests, wider with the streak; with every main quest done
//     it blazes (an extra bloom and sparks of its colour).
// `live` = Status, a friend's page and the shop's big preview: the only places it moves or reacts. Lists stay still
// and light. Reduce motion = still. Text, View and react-native-svg on the native driver only (OTA-safe).
import { useEffect, useRef, useState } from "react";
import { Animated, Easing, Pressable, StyleSheet, Text, View } from "react-native";
import { PREVIEW_POWER, bandSlices, nameGlows, nameMoves, stopBands, styleFor } from "../game/nameStyles";
import { doneFeel, tapFeel } from "../lib/haptics";
import { showSystem } from "../lib/popup";
import { nativeDriver, useStill } from "./sys";
import { Lightning, MARK_OF, Mark } from "./shapes";
import { t } from "../i18n";

const D = nativeDriver;
const rnd = (k, j) => { const x = Math.sin(k * 127.1 + j * 311.7 + 7.3) * 43758.5453; return x - Math.floor(x); };
const hide = { "aria-hidden": true, accessibilityElementsHidden: true, importantForAccessibility: "no-hide-descendants" };
const T = (v, toValue, duration, easing = Easing.linear) => Animated.timing(v, { toValue, duration, easing, useNativeDriver: D });
const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const ZERO = { width: 0, height: 0 };

export default function NameText({ effect, tint, power, whose = "mine", readout = true, onReadout, style, box, live = false, children }) {
  const s = styleFor(effect, tint);
  const still = useStill();
  const moving = live && !still && nameMoves(effect, tint);
  const reactive = live && !still && nameGlows(effect);
  const pw = power ?? PREVIEW_POWER;
  const text = typeof children === "string" ? children : String(children ?? "");
  const [size, setSize] = useState(null);
  const [burst, setBurst] = useState(null);
  const [typed, setTyped] = useState(text.length);
  const typeTimer = useRef(null);
  const v = useRef({
    aura: new Animated.Value(0.9), neon: new Animated.Value(1), sweep: new Animated.Value(0), jitter: new Animated.Value(0), glitchOn: new Animated.Value(0),
    charge: new Animated.Value(0), flare: new Animated.Value(0), rise: new Animated.Value(1), rules: new Animated.Value(1), open: new Animated.Value(1), seal: new Animated.Value(1),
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

  // What each style does by itself (rare and legendary, only while live).
  useEffect(() => {
    if (!moving) { v.aura.setValue(0.9); v.neon.setValue(1); v.glitchOn.setValue(0); v.jitter.setValue(0); return undefined; }
    const anims = [];
    if (s.pulse) {
      anims.push(Animated.loop(Animated.sequence([T(v.aura, 1, 1100, Easing.inOut(Easing.sin)), T(v.aura, 0.5, 1300, Easing.inOut(Easing.sin))])));
    } else if (s.flicker === "storm") {
      // Calm, then a sudden double flash, like lightning behind the letters.
      anims.push(Animated.loop(Animated.sequence([T(v.aura, 0.5, 500), Animated.delay(2300),
        T(v.aura, 1, 40), T(v.aura, 0.3, 60), T(v.aura, 1, 50), T(v.aura, 0.55, 90), T(v.aura, 0.95, 70), T(v.aura, 0.5, 600), Animated.delay(1500)])));
    } else if (s.flicker === "flame") {
      anims.push(Animated.loop(Animated.sequence([0.95, 0.7, 1, 0.6, 0.9, 0.76, 1, 0.64, 0.88].map((x, i) => T(v.aura, x, 70 + ((i * 37) % 90))))));
    }
    if (s.flicker === "neon") {
      // A neon tube: it lights up flickering, then hums along with a short buzz now and then.
      v.neon.setValue(0);
      anims.push(Animated.sequence([Animated.delay(200), ...[1, 0.1, 0.85, 0, 1, 0.35, 1].map((x, i) => T(v.neon, x, [40, 60, 50, 110, 40, 70, 60][i])),
        Animated.loop(Animated.sequence([Animated.delay(5600), T(v.neon, 0.3, 30), T(v.neon, 1, 50), Animated.delay(90), T(v.neon, 0.55, 30), T(v.neon, 1, 40)]))]));
    }
    if (s.shimmer) anims.push(Animated.loop(Animated.sequence([T(v.sweep, 0, 0), T(v.sweep, 1, 950, Easing.inOut(Easing.quad)), Animated.delay(s.shimmer.every ?? 3000)])));
    if (s.glitch) {
      const hit = (a, b, c) => [T(v.glitchOn, 1, 0), T(v.jitter, a, 0), Animated.delay(70), T(v.jitter, b, 0), Animated.delay(55), T(v.jitter, c, 0), Animated.delay(45), T(v.jitter, 0, 0), T(v.glitchOn, 0, 0)];
      anims.push(Animated.loop(Animated.sequence([Animated.delay(2500), ...hit(3, -2, 4), Animated.delay(240), ...hit(-3, 2, 0), Animated.delay(1900)])));
    }
    anims.forEach((a) => a.start());
    return () => { anims.forEach((a) => a.stop()); v.neon.setValue(1); };
  }, [moving, effect]); // eslint-disable-line react-hooks/exhaustive-deps

  // A flare: the light jumps up and settles.
  const flareUp = (big) => { v.flare.setValue(0); Animated.sequence([T(v.flare, 1, 90, Easing.out(Easing.quad)), T(v.flare, 0, big ? 1000 : 650, Easing.out(Easing.cubic))]).start(); };
  const pop = (kind) => setBurst((b) => ({ n: (b?.n ?? 0) + 1, kind }));
  const onTap = () => {
    const k = s.tap;
    if (k === "type") { tapFeel(); flareUp(); v.open.setValue(0); T(v.open, 1, 280, Easing.out(Easing.cubic)).start(); typeIn(); return; }
    if (k === "neon") { tapFeel(); Animated.sequence([T(v.neon, 0.05, 30), Animated.delay(140), T(v.neon, 0.9, 40), T(v.neon, 0.15, 60), T(v.neon, 1, 50)]).start(() => flareUp()); return; }
    if (k === "glitch") {
      tapFeel(); flareUp();
      Animated.sequence([T(v.glitchOn, 1, 0), ...[7, -6, 9, -4, 5, 0].flatMap((x, i) => [T(v.jitter, x, 0), Animated.delay(45 + ((i * 23) % 40))]), T(v.glitchOn, 0, 0)]).start();
      return;
    }
    if (k === "stamp") { tapFeel(); v.seal.setValue(0); T(v.seal, 0.45, 230, Easing.in(Easing.quad)).start(({ finished }) => { if (finished) { doneFeel(); flareUp(); T(v.seal, 1, 420, Easing.out(Easing.quad)).start(); } }); return; }
    if (k === "rise") { doneFeel(); v.rise.setValue(0); T(v.rise, 1, 900, Easing.out(Easing.cubic)).start(); flareUp(true); pop("tap"); return; }
    if (k === "gild") { doneFeel(); v.rules.setValue(0); T(v.rules, 1, 650, Easing.out(Easing.cubic)).start(); Animated.sequence([T(v.sweep, 0, 0), T(v.sweep, 1, 900, Easing.inOut(Easing.quad))]).start(); flareUp(); pop("tap"); return; }
    if (k === "bolt") { doneFeel(); flareUp(true); pop("bolt"); return; }
    if (k === "burst") { tapFeel(); flareUp(); pop("tap"); return; }
    tapFeel();
    flareUp();
  };
  // Hold: it charges; held long enough, letting go is a flare (and the System reads out the aura).
  const onIn = () => T(v.charge, 1, 900, Easing.out(Easing.quad)).start();
  const onOut = () => T(v.charge, 0, 420, Easing.out(Easing.quad)).start();
  const onLong = () => {
    doneFeel();
    flareUp(true);
    pop("charge");
    if (!readout || !power) return;
    const a = t.nameShop.aura;
    const mine = whose !== "theirs";
    const today = !pw.of ? a[mine ? "noQuestsMine" : "noQuestsTheirs"] : pw.cleared ? a[mine ? "clearedMine" : "clearedTheirs"] : fill(a[mine ? "todayMine" : "todayTheirs"], { done: pw.done, of: pw.of });
    const streak = pw.nextStreak ? fill(a[mine ? "streakMine" : "streakTheirs"], { n: pw.streak ?? 0, next: pw.nextStreak }) : fill(a[mine ? "maxMine" : "maxTheirs"], { n: pw.streak ?? 0 });
    const msg = { title: fill(a.title, { lv: pw.level }), lines: [today, streak], tone: "buff" };
    // Inside a full-screen page (a friend's) the System message would sit under it: that page shows it itself.
    if (onReadout) onReadout(msg); else showSystem(msg);
  };

  // Plain: just the text, as it always was.
  const plain = !s.fill && !s.stops && !s.bands;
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
  // Smooth bands: one slice per pixel row for a big live name, one per ~2.5 px in lists and chips.
  const sliceN = live && fs >= 24 ? Math.max(12, Math.min(44, Math.round(fs * 1.25))) : Math.max(4, Math.min(10, Math.round((fs * 1.25) / 2.5)));
  const bands = s.stops ? stopBands(s.stops) : s.bands ? bandSlices(s.bands, sliceN).map((c, i, a) => ({ from: i / a.length, to: (i + 1) / a.length, color: c })) : null;
  const fillColor = s.fill ?? (bands ? bands[Math.floor(bands.length / 2)].color : flat.color);
  // The light: wider with the streak (power.size), brighter with today's quests (power.glow).
  const bloomR = Math.min(live ? 42 : 20, Math.round(fs * (live ? 0.85 : 0.62) * pw.size));
  const haloR = Math.max(4, Math.round(fs * 0.4 * pw.size));
  const tightR = Math.max(2, Math.round(fs * (live ? 0.16 : 0.2)));
  const strong = live && (s.tier !== "common" || moving || pw.cleared || pw.tier >= 2);
  const blaze = live && !still && pw.cleared;
  const bloomO = Animated.multiply(v.neon, Animated.add(Animated.multiply(v.aura, pw.glow), Animated.add(Animated.multiply(v.charge, 0.45), Animated.multiply(v.flare, 0.6))));
  const bloomS = Animated.add(1, Animated.add(Animated.multiply(v.charge, 0.1), Animated.multiply(v.flare, 0.07)));
  const coreO = Animated.add(Animated.multiply(v.charge, 0.5), Animated.multiply(v.flare, 0.6));
  const lettersO = s.flicker === "neon" ? v.neon.interpolate({ inputRange: [0, 1], outputRange: [0.3, 1] }) : 1;
  const jitterT = s.glitch && moving ? { transform: [{ translateX: Animated.multiply(v.jitter, 0.35) }] } : null;
  const shown = text.slice(0, typed);
  const rest = text.slice(typed);
  const typing = !!rest;
  const hiddenFill = !!bands && !typing; // the slices draw the letters; the base keeps the space
  const riseStyle = s.tap === "rise" ? { opacity: v.rise.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 0.7, 1] }), transform: [{ translateY: v.rise.interpolate({ inputRange: [0, 1], outputRange: [H * 0.8, 0] }) }] } : null;
  const parts = s.particles ? { ...s.particles, color: s.particles.color ?? s.glow } : blaze ? { kind: "motes", color: s.glow } : null;

  const letters = (
    <View onLayout={(e) => { const { width, height } = e.nativeEvent.layout; setSize((o) => (o && o.w === width && o.h === height ? o : { w: width, h: height })); }}>
      {moving && size && parts?.kind === "smoke" ? <Particles kind="smoke" color={parts.color} n={blaze ? 7 : 5} W={W} H={H} fs={fs} /> : null}
      <Animated.View style={riseStyle}>
        {size && !typing ? (
          <View {...hide} pointerEvents="none" style={StyleSheet.absoluteFill}>
            {/* The bloom (and a halo for the moving ones, a third layer once today's quests are done). */}
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: bloomO, transform: [{ scale: bloomS }] }]}>
              {copy("a1", { color: s.aura, textShadowColor: s.aura, textShadowRadius: bloomR, textShadowOffset: ZERO })}
              {strong ? copy("a2", { color: s.aura, textShadowColor: s.glow, textShadowRadius: haloR, textShadowOffset: ZERO, opacity: 0.85 }) : null}
              {live && pw.cleared ? copy("a3", { color: s.aura, textShadowColor: s.aura, textShadowRadius: Math.min(50, Math.round(bloomR * 1.5)), textShadowOffset: ZERO, opacity: 0.8 }) : null}
            </Animated.View>
            <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.neon }]}>
              {copy("g", { color: s.glow, textShadowColor: s.glow, textShadowRadius: tightR, textShadowOffset: ZERO })}
            </Animated.View>
            {s.glitch ? (
              moving ? (
                <Animated.View style={[StyleSheet.absoluteFill, { opacity: v.glitchOn }]}>
                  <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: v.jitter }] }]}>{copy("r", { color: "#FF3B5C", opacity: 0.85 })}</Animated.View>
                  <Animated.View style={[StyleSheet.absoluteFill, { transform: [{ translateX: Animated.multiply(v.jitter, -1) }] }]}>{copy("c", { color: "#3BE7FF", opacity: 0.85 })}</Animated.View>
                </Animated.View>
              ) : (
                // Still (lists, the shop chip): a hint of the red/cyan split, so you can tell what it is.
                <>
                  {copy("rs", { color: "#FF3B5C", opacity: 0.7, left: dx - Math.max(1, fs * 0.06) })}
                  {copy("cs", { color: "#3BE7FF", opacity: 0.7, left: dx + Math.max(1, fs * 0.06) })}
                </>
              )
            ) : null}
          </View>
        ) : null}
        {/* The letters in the flow (they size the name). */}
        <Animated.Text style={[style, { color: hiddenFill ? "transparent" : fillColor, opacity: lettersO }, jitterT]}>
          {shown}
          {rest ? <Text style={{ color: "transparent" }}>{rest}</Text> : null}
        </Animated.Text>
        {size && !typing ? (
          <View {...hide} pointerEvents="none" style={StyleSheet.absoluteFill}>
            {bands ? (
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: lettersO }, jitterT]}>
                {/* Lower band first, so the one above covers the seam (no thin lines between them). */}
                {bands.map((b, i) => {
                  const top = Math.round(b.from * H);
                  const bottom = Math.round(b.to * H);
                  return (
                    <View key={i} style={{ position: "absolute", left: dx, top, width: W + PAD, height: bottom - top + (i < bands.length - 1 ? 1 : 0), overflow: "hidden", zIndex: bands.length - i }}>
                      <Text style={[style, { position: "absolute", left: 0, top: -top, width: W + PAD, color: b.color }]}>{children}</Text>
                    </View>
                  );
                })}
              </Animated.View>
            ) : null}
            {/* The white-hot core while it charges or flares. */}
            {reactive ? (
              <Animated.View style={[StyleSheet.absoluteFill, { opacity: coreO }]}>
                {copy("hot", { color: "#FFFFFF", textShadowColor: s.glow, textShadowRadius: tightR * 2, textShadowOffset: ZERO })}
              </Animated.View>
            ) : null}
            {moving && s.shimmer ? <Shimmer sweep={v.sweep} W={W} H={H} dx={dx} pad={PAD} style={style} glow={s.glow}>{children}</Shimmer> : null}
          </View>
        ) : null}
      </Animated.View>
      {size && s.rules ? <Rules color={s.rules.color} W={W} H={H} fs={fs} draw={v.rules} /> : null}
      {(moving || blaze) && size && parts && parts.kind !== "smoke" ? <Particles kind={parts.kind} color={parts.color} n={(COUNT[parts.kind] ?? 6) + (blaze ? 4 : 0)} W={W} H={H} fs={fs} /> : null}
      {burst && size ? <Burst key={burst.n} b={s.burst ?? { kind: "motes", color: s.fill ?? s.glow, ring: s.glow }} strike={burst.kind === "bolt"} big={burst.kind !== "tap" || s.tier === "legendary"} flash={!(burst.kind === "tap" && s.tap === "rise")}
        W={W} H={H} fs={fs} dx={dx} pad={PAD} style={style}>{children}</Burst> : null}
    </View>
  );

  // The name with what it sits in: a System window; a seal after it.
  // Sovereign's lines sit above and below the letters: room for them, so they never cross a label next to the name.
  const fit = s.plate === "window" ? <Window fs={fs} open={v.open} glow={s.glow} live={live}>{letters}</Window>
    : s.rules ? <View style={{ paddingVertical: Math.round(fs * 0.2) + 6 }}>{letters}</View> : letters;
  const body = s.seal ? (
    <View style={{ flexDirection: "row", alignItems: "center" }}>
      {fit}
      <Seal seal={s.seal} H={H || fs * 1.25} fs={fs} press={v.seal} />
    </View>
  ) : fit;
  // The root lines its content up like the text, so a window hugs the name in a list row as well.
  const hug = { alignItems: align === "center" ? "center" : align === "right" ? "flex-end" : "flex-start" };
  if (!reactive) return <View style={[hug, box]}>{body}</View>;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={text} accessibilityHint={t.nameShop.tapHint}
      onPress={onTap} onPressIn={onIn} onPressOut={onOut} onLongPress={onLong} delayLongPress={700} hitSlop={10} style={[hug, box]}>
      {body}
    </Pressable>
  );
}

// Solo Leveling's System window: blue glass, a thin glowing edge and corner marks. It opens sideways on a tap.
function Window({ fs, open, glow, live, children }) {
  const tick = Math.max(5, Math.round(fs * 0.34));
  const corner = (key, pos) => <View key={key} style={[{ position: "absolute", width: tick, height: tick, borderColor: "#E4F0FF" }, pos]} />;
  return (
    <Animated.View style={{ transform: [{ scaleX: open.interpolate({ inputRange: [0, 1], outputRange: [0.06, 1] }) }], opacity: open.interpolate({ inputRange: [0, 0.4, 1], outputRange: [0.3, 1, 1] }) }}>
      <View style={{ paddingVertical: Math.round(fs * 0.26), paddingHorizontal: Math.round(fs * 0.5), backgroundColor: "rgba(28, 70, 140, 0.42)", borderWidth: 1, borderColor: "rgba(159,210,255,0.85)",
        shadowColor: glow, shadowOpacity: live ? 0.75 : 0.5, shadowRadius: live ? 10 : 6, shadowOffset: ZERO }}>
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
      <Animated.View style={{ position: "absolute", left: 0, top: 0, width: size, height: size, borderWidth: 2, borderColor: seal.bg,
        opacity: press.interpolate({ inputRange: [0, 0.44, 0.46, 1], outputRange: [0, 0, 0.8, 0] }), transform: [{ rotate: "-6deg" }, { scale: press.interpolate({ inputRange: [0, 0.45, 1], outputRange: [1, 1, 1.7] }) }] }} />
      <Animated.View style={{ width: size, height: size, alignItems: "center", justifyContent: "center", backgroundColor: seal.bg, borderRadius: 2,
        shadowColor: seal.bg, shadowOpacity: 0.6, shadowRadius: 6, shadowOffset: ZERO,
        opacity: press.interpolate({ inputRange: [0, 0.15, 1], outputRange: [0, 1, 1] }),
        transform: [{ rotate: press.interpolate({ inputRange: [0, 0.45, 1], outputRange: ["-22deg", "-6deg", "-6deg"] }) }, { scale }] }}>
        <Text style={{ fontSize: Math.round(size * 0.62), lineHeight: Math.round(size * 0.8), fontWeight: "700", color: seal.color }}>{seal.char}</Text>
      </Animated.View>
    </View>
  );
}

// Sovereign: a thin glowing rule above and below with a small diamond in the middle, like a title page.
function Rules({ color, W, H, fs, draw }) {
  const gap = Math.round(fs * 0.2);
  const line = (key, top) => (
    <Animated.View key={key} style={{ position: "absolute", left: W * 0.06, top, width: W * 0.88, height: 7, alignItems: "center", justifyContent: "center", transform: [{ scaleX: draw }],
      shadowColor: color, shadowOpacity: 0.9, shadowRadius: 4, shadowOffset: ZERO }}>
      <View style={{ position: "absolute", left: 0, right: 0, top: 3, height: 1, backgroundColor: color, opacity: 0.85 }} />
      <View style={{ width: 5, height: 5, backgroundColor: color, transform: [{ rotate: "45deg" }] }} />
    </Animated.View>
  );
  return <>{line("a", -gap - 4)}{line("b", H + gap - 3)}</>;
}

// A light that sweeps over the letters: three windows (wide and soft → narrow and bright) slide across, each
// showing a white copy of the name. The copy slides back the same amount, so the letters stay put.
function Shimmer({ sweep, W, H, dx, pad, style, glow, children }) {
  const x = sweep.interpolate({ inputRange: [0, 1], outputRange: [-0.35 * W, 1.25 * W] });
  return [[0.3, 0.2], [0.14, 0.4], [0.05, 0.8]].map(([f, o]) => {
    const ww = Math.max(6, W * f);
    const left = Animated.add(x, -ww / 2);
    return (
      <Animated.View key={f} style={{ position: "absolute", left: 0, top: 0, width: ww, height: H, overflow: "hidden", opacity: o, transform: [{ translateX: left }] }}>
        <Animated.View style={{ position: "absolute", left: 0, top: 0, width: W, height: H, transform: [{ translateX: Animated.multiply(left, -1) }] }}>
          <Text style={[style, { position: "absolute", left: dx, top: 0, width: W + pad, color: "#FFFFFF", textShadowColor: glow ?? "#FFFFFF", textShadowRadius: 6, textShadowOffset: ZERO }]}>{children}</Text>
        </Animated.View>
      </Animated.View>
    );
  });
}

// Particles around the letters (each a View on the native driver, looping with its own delay).
const COUNT = { embers: 9, motes: 7, snow: 8, smoke: 5, petals: 5 };
const SPEED = { embers: [1500, 1100], motes: [3000, 1600], snow: [2700, 1300], smoke: [2600, 1200], petals: [3800, 1600] };
function Particles({ kind, color, n, W, H, fs }) {
  const vals = useRef(Array.from({ length: 14 }, () => new Animated.Value(0))).current;
  const count = Math.min(vals.length, n ?? COUNT[kind] ?? 6);
  useEffect(() => {
    const loops = vals.slice(0, count).map((val, k) => {
      const [base, spread] = SPEED[kind] ?? [2000, 1000];
      const dur = base + rnd(k, 1) * spread;
      return Animated.loop(Animated.sequence([Animated.delay(Math.round(rnd(k, 2) * dur)), T(val, 1, dur), T(val, 0, 0)]));
    });
    loops.forEach((l) => l.start());
    return () => loops.forEach((l) => l.stop());
  }, [kind, count]); // eslint-disable-line react-hooks/exhaustive-deps
  return vals.slice(0, count).map((val, k) => <Particle key={k} v={val} k={k} kind={kind} color={color} W={W} H={H} fs={fs} />);
}

function Particle({ v, k, kind, color, W, H, fs }) {
  const r = (j) => rnd(k, j);
  const io = (a, b) => v.interpolate({ inputRange: a, outputRange: b });
  let size;
  let tf;
  let op;
  if (kind === "petals") {
    size = fs * (0.38 + r(4) * 0.2);
    const x0 = -size + r(3) * W * 0.4;
    const y0 = -H * 0.5 + r(5) * H * 0.4;
    tf = [{ translateX: io([0, 1], [x0, x0 + W * (0.55 + r(6) * 0.5)]) }, { translateY: io([0, 1], [y0, H * 1.05]) },
      { rotate: io([0, 1], ["0deg", `${r(7) > 0.5 ? 320 : -320}deg`]) }, { scaleX: io([0, 0.25, 0.5, 0.75, 1], [1, 0.35, 1, 0.35, 1]) }];
    op = io([0, 0.1, 0.8, 1], [0, 1, 1, 0]);
  } else if (kind === "smoke") {
    size = H * (0.55 + r(4) * 0.45);
    const x0 = r(3) * W - size / 2;
    tf = [{ translateX: io([0, 1], [x0, x0 + (r(6) - 0.5) * W * 0.25]) }, { translateY: io([0, 1], [H * 0.45 - size / 2, -H * 0.8 - size / 2]) }, { scale: io([0, 1], [0.55, 1.6]) }];
    op = io([0, 0.25, 0.65, 1], [0, 0.55, 0.3, 0]);
  } else {
    // Dots: embers and motes rise, snow falls. A soft halo behind a bright core.
    size = kind === "snow" ? 2 + r(4) * 2.5 : kind === "motes" ? 1.8 + r(4) * 1.8 : 2 + r(4) * 2;
    const x0 = r(3) * W;
    const sw = (kind === "snow" ? 7 : 5) * (0.5 + r(5));
    const [ya, yb] = kind === "snow" ? [-H * 0.35, H * 1.1] : kind === "motes" ? [H * 0.95, -H * 0.6] : [H * 0.8, -H * 0.75];
    tf = [{ translateX: io([0, 0.33, 0.66, 1], [x0, x0 + sw, x0 - sw * 0.6, x0 + sw * 0.3]) }, { translateY: io([0, 1], [ya, yb]) }];
    op = io([0, 0.15, 0.7, 1], [0, 1, kind === "snow" ? 0.9 : 0.75, 0]);
  }
  const mark = MARK_OF[kind] ?? "dot";
  return (
    <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, top: 0, opacity: op, transform: tf }}>
      {mark === "dot" ? (
        <View style={{ width: size, height: size, alignItems: "center", justifyContent: "center" }}>
          <View style={{ position: "absolute", width: size * 3, height: size * 3, borderRadius: size * 1.5, backgroundColor: color, opacity: 0.22 }} />
          <Mark kind="dot" size={size} color={color} />
        </View>
      ) : <Mark kind={mark} size={size} color={color} opacity={kind === "smoke" ? 0.9 : 1} />}
    </Animated.View>
  );
}

// A tap or a full charge: a ring (two for the big ones), the glow flaring up and its marks flying out.
// Thunder: a real bolt strikes the name from above and the letters flash white.
function Burst({ b, strike, big, flash = true, W, H, fs, dx, pad, style, children }) {
  const v = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const a = T(v, 1, big ? 1300 : 950, Easing.out(Easing.cubic));
    a.start();
    return () => a.stop();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const io = (a, o) => v.interpolate({ inputRange: a, outputRange: o });
  const cx = W / 2;
  const cy = H / 2;
  const ringD = Math.max(W, H) * (big ? 0.85 : 0.7);
  const ringColor = b.ring ?? b.color;
  const ring = (key, delay, to) => (
    <Animated.View key={key} style={{ position: "absolute", left: cx - ringD / 2, top: cy - ringD / 2, width: ringD, height: ringD, borderRadius: ringD / 2,
      borderWidth: big ? 2.5 : 2, borderColor: ringColor, shadowColor: ringColor, shadowOpacity: 0.9, shadowRadius: 6, shadowOffset: ZERO,
      opacity: io([0, delay + 0.02, Math.min(1, delay + 0.7), 1], [0, 1, 0, 0]), transform: [{ scaleY: 0.55 }, { scale: io([0, delay, 1], [0.15, 0.15, to]) }] }} />
  );
  const mark = MARK_OF[b.kind] ?? "dot";
  const n = mark === "soft" ? 10 : big ? 14 : 10;
  const reach = Math.max(W * 0.55, 46) * (big ? 1.25 : 1);
  return (
    <>
      {flash ? (
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: strike ? io([0, 0.04, 0.12, 0.2, 0.45], [0, 1, 0.3, 1, 0]) : io([0, 0.12, 1], [0, 0.9, 0]) }]}>
          <Text style={[style, { position: "absolute", left: dx, top: 0, width: W + pad, color: strike ? "#FFFFFF" : ringColor, textShadowColor: ringColor, textShadowRadius: Math.min(30, fs), textShadowOffset: ZERO }]}>{children}</Text>
        </Animated.View>
      ) : null}
      {strike ? (
        <Animated.View style={{ position: "absolute", left: cx - W * 0.22, top: -H * 2.4, opacity: io([0, 0.03, 0.08, 0.13, 0.3, 1], [0, 1, 0.2, 1, 0, 0]) }}>
          <Lightning w={W * 0.44} h={H * 2.5} seed={3} branches={2} width={2} edge={ringColor} fade={false} />
        </Animated.View>
      ) : null}
      {ring("r1", 0, big ? 2.1 : 1.6)}
      {big ? ring("r2", 0.18, 2.7) : null}
      {strike ? null : Array.from({ length: n }, (_, k) => {
        const ang = (k / n) * Math.PI * 2 + rnd(k, 9) * 0.35;
        const dist = reach * (0.65 + rnd(k, 8) * 0.55);
        const size = mark === "dot" ? 2.5 + rnd(k, 4) * 2.5 : mark === "soft" ? H * (0.35 + rnd(k, 4) * 0.3) : fs * (0.32 + rnd(k, 4) * 0.28);
        const lift = b.kind === "smoke" || b.kind === "embers" || b.kind === "motes" ? -H * 0.5 : 0;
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
