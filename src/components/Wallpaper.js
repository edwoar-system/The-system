// The Lock Screen wallpaper maker (Settings › Your iPhone, idea 5): your goal (the middle of your 9×9 goal chart),
// a line from The System, or your name, drawn in your skin at the size of your screen. The top stays calm: the
// Lock Screen clock goes there. Works without a new build: react-native-svg draws it and turns it into a PNG
// (toDataURL); the iPhone shares it (Save Image), the website downloads it.
import { useEffect, useRef, useState } from "react";
import { Dimensions, Modal, Platform, Pressable, ScrollView, Share, Text, TextInput, View } from "react-native";
import Svg, { Defs, G, Line, LinearGradient, Path, RadialGradient, Rect, Stop, Text as SvgText } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { Backdrop, SysButton, alpha } from "./sys";
import KeyboardFit from "./KeyboardFit";
import { AROUND } from "../game/tools";
import { WALL_LAYOUTS, nameLight, wallGoal, wrapText } from "../game/phone";
import { shownTitle } from "../game/titles";
import { levelFromXp } from "../game/economy";
import { currentStreak } from "../lib/day";

const fill = (s, v) => Object.entries(v).reduce((a, [k, x]) => a.split(`{${k}}`).join(String(x)), String(s));
// A frame with cut corners, like the System's windows.
const cut = (x, y, w, h, c) => `M${x + c} ${y} H${x + w - c} L${x + w} ${y + c} V${y + h - c} L${x + w - c} ${y + h} H${x + c} L${x} ${y + h - c} V${y + c} Z`;

// Text with light around it, in layers like the name styles (wide bloom, halo, tight glow, the letters).
function GlowText({ x, y, size, text, fillColor, glow, aura, family, spacing = 0, anchor = "middle" }) {
  const common = { x, y, fontSize: size, fontFamily: family, textAnchor: anchor, letterSpacing: spacing };
  return (
    <G>
      <SvgText {...common} fill="none" stroke={aura} strokeWidth={size * 0.55} strokeOpacity={0.12} strokeLinejoin="round">{text}</SvgText>
      <SvgText {...common} fill="none" stroke={glow} strokeWidth={size * 0.26} strokeOpacity={0.22} strokeLinejoin="round">{text}</SvgText>
      <SvgText {...common} fill="none" stroke={glow} strokeWidth={size * 0.08} strokeOpacity={0.55} strokeLinejoin="round">{text}</SvgText>
      <SvgText {...common} fill={fillColor}>{text}</SvgText>
    </G>
  );
}

// Lines of text, centred around (x, cy).
function Lines({ x, cy, lines, size, lead = 1.25, family, color, anchor = "middle", opacity = 1 }) {
  const top = cy - ((lines.length - 1) * size * lead) / 2 + size * 0.35;
  return (
    <G>
      {lines.map((ln, i) => <SvgText key={i} x={x} y={top + i * size * lead} fontSize={size} fontFamily={family} fill={color} fillOpacity={opacity} textAnchor={anchor}>{ln}</SvgText>)}
    </G>
  );
}

// The picture itself, in screen points (W × H). The iPhone saves a hidden copy drawn at exactly W × H points:
// react-native-svg's toDataURL draws with the view's own size (iOS `drawRect` uses `self.bounds`), so drawing the
// small preview into a screen-sized picture left it in the top-left corner and the rest blank (Dec 28, Edward: "a
// big part is white, only top left is the image"). Its renderer uses the screen's scale: 402 × 874 points → a
// 1206 × 2622 PNG, the phone's own size.
function Picture({ W, H, layout, goal, pillars, line, player, ids }) {
  const { color, font, backdrop = "glow", glowOff } = useTheme();
  const n = nameLight(player, color);
  const name = String(player?.name || t.home.defaultName).toUpperCase();
  const title = shownTitle(player)?.name ?? "";
  const lv = levelFromXp(player?.xp ?? 0);
  const streak = currentStreak(player) ?? 0;
  const pad = W * 0.08;
  const tone = color.spark ?? color.frame;
  const glowAt = layout === "name" ? 0.6 : 0.62;

  // Your name, small, under the goal or the window.
  const nameLine = (y) => (
    <G>
      <GlowText x={W / 2} y={y} size={17} text={name} fillColor={n.fill} glow={n.glow} aura={n.aura} family={font.displayHeavy} spacing={3} />
      {title ? <SvgText x={W / 2} y={y + 22} fontSize={11} fontFamily={font.bold} fill={color.gold} textAnchor="middle" letterSpacing={2}>{`「${title.toUpperCase()}」`}</SvgText> : null}
    </G>
  );

  let body = null;
  if (layout === "goal") {
    const G3 = W - pad * 2;
    const gap = 6;
    const c = (G3 - gap * 2) / 3;
    const y0 = H * 0.43;
    const cell = (r, k) => ({ x: pad + k * (c + gap), y: y0 + r * (c + gap) });
    const any = pillars.some(Boolean);
    body = (
      <G>
        <SvgText x={W / 2} y={y0 - 16} fontSize={11} fontFamily={font.bold} fill={color.accent} textAnchor="middle" letterSpacing={4}>{t.phone.wall.goalLabel}</SvgText>
        {AROUND.map(([r, k], i) => {
          const p = cell(r, k);
          const text = pillars[i];
          return (
            <G key={i}>
              <Path d={cut(p.x, p.y, c, c, 8)} fill={color.panelBottom ?? color.bg} fillOpacity={0.72} stroke={color.accent} strokeOpacity={text ? 0.42 : 0.16} strokeWidth={1} />
              {text ? <Lines x={p.x + c / 2} cy={p.y + c / 2} lines={wrapText(text, Math.max(6, Math.floor((c - 14) / 6.6)), 4)} size={11.5} family={font.bodyBold} color={color.text} /> : null}
            </G>
          );
        })}
        {(() => {
          const p = cell(1, 1);
          return (
            <G>
              <Path d={cut(p.x - 3, p.y - 3, c + 6, c + 6, 10)} fill="none" stroke={n.glow} strokeOpacity={0.35} strokeWidth={6} />
              <Path d={cut(p.x, p.y, c, c, 8)} fill={color.panelTop ?? color.surface} stroke={color.frame} strokeWidth={1.5} />
              <Lines x={p.x + c / 2} cy={p.y + c / 2} lines={wrapText(goal || "…", Math.max(6, Math.floor((c - 12) / 8.4)), 4)} size={14.5} family={font.displayHeavy} color={color.hi} />
            </G>
          );
        })()}
        {!any ? null : <Line x1={W / 2} y1={y0 + G3 + 10} x2={W / 2} y2={y0 + G3 + 18} stroke={color.accent} strokeOpacity={0.35} />}
        {nameLine(y0 + G3 + 44)}
      </G>
    );
  } else if (layout === "window") {
    const lines = wrapText(line || "…", 26, 5);
    const bw = W - pad * 2;
    const lead = 27;
    const bh = 62 + lines.length * lead + 26;
    const bx = pad;
    const by = H * 0.6 - bh / 2;
    body = (
      <G>
        <Path d={cut(bx - 4, by - 4, bw + 8, bh + 8, 16)} fill="none" stroke={color.accent} strokeOpacity={0.18} strokeWidth={8} />
        <Path d={cut(bx, by, bw, bh, 14)} fill={color.panelBottom ?? color.bg} fillOpacity={0.92} stroke={color.frame} strokeWidth={1.5} />
        <Path d={cut(bx + 6, by + 6, bw - 12, bh - 12, 10)} fill="none" stroke={color.accent} strokeOpacity={0.22} strokeWidth={1} />
        <SvgText x={W / 2} y={by + 36} fontSize={13} fontFamily={font.bold} fill={color.accent} textAnchor="middle" letterSpacing={4}>{t.phone.wall.windowTitle}</SvgText>
        <Line x1={bx + 28} y1={by + 50} x2={bx + bw - 28} y2={by + 50} stroke={color.accent} strokeOpacity={0.25} />
        {lines.map((ln, i) => (
          <SvgText key={i} x={W / 2} y={by + 84 + i * lead} fontSize={19} fontFamily={font.bodyBold} fill={color.hi} textAnchor="middle">
            {`${i === 0 ? "[" : ""}${ln}${i === lines.length - 1 ? "]" : ""}`}
          </SvgText>
        ))}
        {nameLine(by + bh + 48)}
      </G>
    );
  } else {
    const size = Math.max(26, Math.min(52, (W - pad * 2) / Math.max(4, name.length * 0.74)));
    const y = H * 0.6;
    const barW = W * 0.5;
    const pct = Math.max(0, Math.min(1, lv.xpIntoLevel / Math.max(1, lv.xpForLevel)));
    body = (
      <G>
        {title ? <SvgText x={W / 2} y={y - size - 14} fontSize={13} fontFamily={font.bold} fill={color.gold} textAnchor="middle" letterSpacing={3}>{`「${title.toUpperCase()}」`}</SvgText> : null}
        <GlowText x={W / 2} y={y} size={size} text={name} fillColor={n.fill} glow={n.glow} aura={n.aura} family={font.displayHeavy} spacing={size * 0.06} />
        <SvgText x={W / 2} y={y + 40} fontSize={14} fontFamily={font.num} fill={color.text} textAnchor="middle" letterSpacing={3}>
          {fill(t.phone.wall.level, { n: lv.level })}{streak > 0 ? `   ·   ${fill(t.phone.wall.streak, { n: streak })}` : ""}
        </SvgText>
        <Rect x={(W - barW) / 2} y={y + 54} width={barW} height={3} fill={alpha(color.purple, 0.2)} />
        <Rect x={(W - barW) / 2} y={y + 54} width={barW * pct} height={3} fill={color.purple} />
      </G>
    );
  }

  return (
    <G>
      <Defs>
        <RadialGradient id={ids.glow} cx="50%" cy={`${glowAt * 100}%`} rx="75%" ry="32%">
          <Stop offset="0" stopColor={color.glow} stopOpacity="0.95" />
          <Stop offset="1" stopColor={color.glow} stopOpacity="0" />
        </RadialGradient>
        <LinearGradient id={ids.fade} x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color.bg} stopOpacity="0" />
          <Stop offset="1" stopColor={color.bg} stopOpacity="0.9" />
        </LinearGradient>
      </Defs>
      <Rect x={0} y={0} width={W} height={H} fill={color.bg} />
      {glowOff ? null : <Rect x={0} y={0} width={W} height={H} fill={`url(#${ids.glow})`} />}
      {/* The skin's backdrop, still: under the clock, except Monarch's shadow, which rises from the bottom. */}
      {backdrop === "shadows"
        ? <Backdrop kind={backdrop} w={W} h={H} tone={tone} moving />
        : <Backdrop kind={backdrop} w={W} h={H * 0.62} tone={tone} moving={false} />}
      <Rect x={0} y={H * 0.82} width={W} height={H * 0.18} fill={`url(#${ids.fade})`} />
      {body}
    </G>
  );
}

// The website: an SVG drawn as a picture can't reach the page's fonts, so the fonts it uses go inside it first.
async function webPng(node, width, height) {
  const clone = node.cloneNode(true);
  clone.setAttribute("width", String(width));
  clone.setAttribute("height", String(height));
  const famOf = (el) => String(el.style?.fontFamily || el.getAttribute("font-family") || "").split(",")[0].replace(/['"]/g, "").trim();
  const families = new Set([...clone.querySelectorAll("text")].map(famOf).filter(Boolean));
  const rules = [];
  for (const sheet of [...document.styleSheets]) {
    let list = [];
    try { list = [...sheet.cssRules]; } catch { continue; }
    for (const r of list) {
      if (!(r instanceof CSSFontFaceRule)) continue;
      const fam = r.style.getPropertyValue("font-family").replace(/['"]/g, "").trim();
      const m = /url\(["']?([^"')]+)["']?\)/.exec(r.style.getPropertyValue("src"));
      if (!families.has(fam) || !m) continue;
      try {
        const bytes = new Uint8Array(await (await fetch(m[1])).arrayBuffer());
        let bin = "";
        for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
        rules.push(`@font-face{font-family:"${fam}";src:url(data:font/ttf;base64,${btoa(bin)})}`);
        families.delete(fam);
      } catch { /* that font falls back */ }
    }
  }
  if (rules.length) {
    const style = document.createElementNS("http://www.w3.org/2000/svg", "style");
    style.textContent = rules.join("");
    clone.insertBefore(style, clone.firstChild);
  }
  const xml = new XMLSerializer().serializeToString(clone);
  const img = new window.Image();
  await new Promise((done, fail) => { img.onload = done; img.onerror = fail; img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`; });
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  canvas.getContext("2d").drawImage(img, 0, 0, width, height);
  return canvas.toDataURL("image/png");
}

export default function Wallpaper({ player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const screen = Dimensions.get("screen");
  const W = Math.round(screen.width) || 402;
  const H = Math.round(screen.height) || 874;
  const ratio = 3; // the website's PNG: 3 pixels a point, like the iPhone's own picture
  const start = wallGoal(player);
  const [layout, setLayout] = useState(start.goal ? "goal" : "window");
  const [goal, setGoal] = useState(start.goal);
  const [lineIdx, setLineIdx] = useState(0);
  const [own, setOwn] = useState("");
  const [state, setState] = useState(null); // null | "busy" | "saved" | "failed"
  const [exporting, setExporting] = useState(false); // the full-size copy is there to be saved (iPhone)
  const svg = useRef(null);
  const full = useRef(null);
  const ids = useRef({ glow: `wg${Math.random().toString(36).slice(2, 8)}`, fade: `wf${Math.random().toString(36).slice(2, 8)}` }).current;
  const fullIds = useRef({ glow: `xg${Math.random().toString(36).slice(2, 8)}`, fade: `xf${Math.random().toString(36).slice(2, 8)}` }).current;
  const line = own.trim() || t.phone.wall.lines[lineIdx] || "";
  // The preview: the whole screen, scaled to fit beside the controls.
  const pw = Math.min(250, Math.round(W * 0.6));
  const ph = Math.round((pw * H) / W);

  async function save() {
    if (Platform.OS === "web") {
      setState("busy");
      try {
        const node = svg.current?.elementRef?.current ?? document.querySelector(`svg[viewBox="0 0 ${W} ${H}"]`);
        const uri = await webPng(node, Math.round(W * ratio), Math.round(H * ratio));
        const a = document.createElement("a");
        a.href = uri;
        a.download = "the-system-wallpaper.png";
        document.body.appendChild(a);
        a.click();
        a.remove();
        setState("saved");
      } catch {
        setState("failed");
      }
      return;
    }
    // The iPhone: the full-size copy mounts, then the effect below turns it into a PNG.
    setState("busy");
    setExporting(true);
  }
  useEffect(() => {
    if (!exporting) return undefined;
    const id = setTimeout(() => {
      const s = full.current;
      if (!s?.toDataURL) { setState("failed"); setExporting(false); return; }
      s.toDataURL(async (base64) => {
        try {
          if (!base64) throw new Error("empty");
          const uri = `data:image/png;base64,${base64}`;
          // A real PNG file shares best (Save Image); the picture as data is the fallback.
          let url = uri;
          try {
            const { ImageManipulator, SaveFormat } = require("expo-image-manipulator");
            const img = await ImageManipulator.manipulate(uri).renderAsync();
            const out = await img.saveAsync({ format: SaveFormat.PNG });
            if (out?.uri) url = out.uri;
          } catch { /* keep the data */ }
          await Share.share({ url });
          setState("saved");
        } catch {
          setState("failed");
        } finally {
          setExporting(false);
        }
      }, { width: W, height: H });
    }, 150);
    return () => clearTimeout(id);
  }, [exporting]); // eslint-disable-line react-hooks/exhaustive-deps

  const chip = (on, label, onPress, key) => (
    <Pressable key={key} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={onPress}
      style={{ minHeight: 42, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.24), backgroundColor: on ? alpha(color.accent, 0.16) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
    </Pressable>
  );
  const input = { minHeight: 46, borderWidth: 1, borderColor: alpha(color.accent, 0.3), color: "#FFFFFF", paddingHorizontal: 12, fontFamily: font.body, fontSize: 15 };

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <KeyboardFit>
        <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top + 4, maxWidth: 640, width: "100%", alignSelf: "center" }}>
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14, minHeight: 48 }}>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={10} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: color.accent }}>‹ {t.phone.wall.back}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 3, color: color.hi }}>{t.phone.wall.header}</Text>
            <View style={{ width: 60 }} />
          </View>
          <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 24, gap: 14 }} keyboardShouldPersistTaps="handled">
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {WALL_LAYOUTS.map((id) => chip(layout === id, t.phone.wall.layouts[id], () => setLayout(id), id))}
            </View>
            <View accessible accessibilityLabel={t.phone.wall.title} style={{ alignItems: "center" }}>
              <View style={{ borderWidth: 1, borderColor: alpha(color.frame, 0.4), borderRadius: 18, overflow: "hidden" }}>
                <Svg ref={svg} width={pw} height={ph} viewBox={`0 0 ${W} ${H}`}>
                  <Picture W={W} H={H} layout={layout} goal={goal} pillars={start.pillars} line={line} player={player} ids={ids} />
                </Svg>
              </View>
            </View>
            {layout === "goal" ? (
              <View style={{ gap: 6 }}>
                <TextInput value={goal} onChangeText={(v) => setGoal(v.slice(0, 60))} placeholder={t.phone.wall.goalPh} placeholderTextColor={color.muted} style={input} />
                <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{start.fromChart ? t.phone.wall.goalFrom : t.phone.wall.goalEmpty}</Text>
              </View>
            ) : null}
            {layout === "window" ? (
              <View style={{ gap: 6 }}>
                {t.phone.wall.lines.map((ln, i) => (
                  <Pressable key={i} accessibilityRole="radio" accessibilityState={{ checked: !own.trim() && lineIdx === i }} onPress={() => { setOwn(""); setLineIdx(i); }}
                    style={{ minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: "center", borderWidth: 1, borderColor: !own.trim() && lineIdx === i ? color.frame : alpha(color.accent, 0.2), backgroundColor: !own.trim() && lineIdx === i ? "rgba(159,203,255,0.12)" : "transparent" }}>
                    <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, color: color.text }}>{ln}</Text>
                  </Pressable>
                ))}
                <TextInput value={own} onChangeText={(v) => setOwn(v.slice(0, 90))} placeholder={t.phone.wall.linePh} placeholderTextColor={color.muted} style={input} />
              </View>
            ) : null}
            <SysButton label={state === "busy" ? t.phone.wall.saving : t.phone.wall.save} onPress={save} disabled={state === "busy"} />
            {Platform.OS !== "web" ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.phone.wall.saved}</Text> : null}
            {Platform.OS === "web" && state === "saved" ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.accent }}>{t.phone.wall.savedWeb}</Text> : null}
            {state === "failed" ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.phone.wall.failed}</Text> : null}
          </ScrollView>
          {/* The full-size copy for saving (iPhone only, only while saving): laid out at W × H, never seen. */}
          {exporting ? (
            <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ position: "absolute", left: 0, top: 0, width: W, height: H, opacity: 0 }}>
              <Svg ref={full} width={W} height={H} viewBox={`0 0 ${W} ${H}`}>
                <Picture W={W} H={H} layout={layout} goal={goal} pillars={start.pillars} line={line} player={player} ids={fullIds} />
              </Svg>
            </View>
          ) : null}
        </View>
      </KeyboardFit>
    </Modal>
  );
}
