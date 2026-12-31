// The toolbox (game/tools.js): thinking tools tucked away in Learn › Toolbox, for whoever wants them. The 9×9 goal
// chart (Harada / mandala chart), WOOP, the wheel of life, the 5 whys and ikigai. Anything you work out can go
// straight to your list, or become a days-in-a-row.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View, useWindowDimensions } from "react-native";
import Svg, { Line, Polygon, Text as SvgText } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import { Frame, Label, SysButton } from "./sys";
import { AROUND, IKIGAI, PILLAR_IDEAS, TOOLS, WHEEL, chartCount, chartGrid, cleanChart, wheelRead } from "../game/tools";
import { clearChart, removeWhys, removeWoop, saveChart, saveIkigai, saveWheel, saveWhys, saveWoop } from "../lib/tools";
import { addTodo } from "../lib/todos";
import { startRow } from "../lib/inarow";
import { doneFeel, tapFeel } from "../lib/haptics";
import { useAutosave, useDraft } from "../lib/drafts";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// The font size that lets the longest word of a box fit its width (about 0.72 of the size per letter, wide letters
// included), 5 at least.
function fitSize(text, width, base) {
  const longest = String(text ?? "").split(/\s+/).reduce((m, w) => Math.max(m, w.length), 0);
  return longest ? Math.max(5, Math.min(base, width / (longest * 0.72))) : base;
}

function Field({ value, onChange, placeholder, multiline = false, max = 120, label }) {
  const { color, font } = useTheme();
  return (
    <TextInput value={value} onChangeText={(v) => onChange(v.slice(0, max))} placeholder={placeholder} placeholderTextColor={color.muted} accessibilityLabel={label ?? placeholder} multiline={multiline}
      style={{ minHeight: multiline ? 72 : 44, paddingHorizontal: 10, paddingVertical: multiline ? 8 : 0, borderWidth: 1, borderColor: color.line, color: "#FFFFFF", fontFamily: font.body, fontSize: 14, lineHeight: 20, textAlignVertical: multiline ? "top" : "center", backgroundColor: alpha(color.panelBottom, 0.6) }} />
  );
}
function Small({ children, tone }) {
  const { color, font } = useTheme();
  return <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: tone ?? color.muted }}>{children}</Text>;
}
function LinkBtn({ label, onPress, tone }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={{ minHeight: 36, justifyContent: "center" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: tone ?? color.accent }}>{label}</Text>
    </Pressable>
  );
}
// "To my list" / "Every day": what you worked out becomes something you do.
function DoIt({ user, text, onDone }) {
  const [done, setDone] = useState(null);
  if (!String(text ?? "").trim()) return null;
  if (done) return <Small>{done}</Small>;
  return (
    <View style={{ flexDirection: "row", gap: 16 }}>
      <LinkBtn label={t.tools.toList} onPress={() => { addTodo(user.uid, String(text).trim().slice(0, 80)).then(() => { doneFeel(); setDone(t.tools.addedList); onDone?.(); }).catch(() => {}); }} />
      <LinkBtn label={t.tools.everyDay} onPress={() => { startRow(user.uid, { text: String(text).trim().slice(0, 60), days: 21, mode: "strict", remind: "19:00" }).then(() => { doneFeel(); setDone(t.tools.addedRow); onDone?.(); }).catch(() => {}); }} />
    </View>
  );
}

// ---- The 9×9 chart ----
function ChartTool({ user, player }) {
  const { color, font } = useTheme();
  const { width } = useWindowDimensions();
  const [chart, setChart] = useState(() => cleanChart(player?.tools?.chart));
  const [block, setBlock] = useState(null); // "mid" | 0..7
  const [sure, setSure] = useState(false);
  const grid = chartGrid(chart);
  const n = chartCount(chart);
  const W = Math.min(width - 28, 520);
  const cell = Math.floor((W - 8) / 9);
  const save = (c) => { setChart(c); saveChart(user.uid, c).catch(() => {}); };
  // Kept as you go (lib/drafts.js): leaving halfway loses nothing.
  const touch = useAutosave(chart, (c) => saveChart(user.uid, c).catch(() => {}));
  const setPillar = (k, v) => { const c = cleanChart(chart); c.pillars[k] = v; touch(); setChart(c); };
  const setAction = (k, j, v) => { const c = cleanChart(chart); c.actions[k][j] = v; touch(); setChart(c); };
  const tint = (x) => (x?.kind === "goal" ? "rgba(255,206,102,0.22)" : x?.kind === "pillar" || x?.kind === "copy" ? alpha(color.accent, 0.16) : alpha(color.panelBottom, 0.7));
  if (block != null) {
    const mid = block === "mid";
    return (
      <View style={{ gap: 10 }}>
        <LinkBtn label={`‹ ${t.tools.chart.back}`} onPress={() => { save(chart); setBlock(null); }} />
        {mid ? (
          <>
            <Label tone={color.gold}>{t.tools.chart.goal}</Label>
            <Field value={chart.goal} onChange={(v) => { touch(); setChart({ ...chart, goal: v }); }} placeholder={t.tools.chart.goalPh} max={60} />
            <Label tone={color.hi}>{t.tools.chart.pillars}</Label>
            <Small>{t.tools.chart.pillarsSub}</Small>
            {chart.pillars.map((p, k) => <Field key={k} value={p} onChange={(v) => setPillar(k, v)} placeholder={fill(t.tools.chart.pillarPh, { n: k + 1, idea: PILLAR_IDEAS[k] })} max={40} />)}
          </>
        ) : (
          <>
            <Label tone={color.gold}>{chart.pillars[block] || fill(t.tools.chart.pillarN, { n: block + 1 })}</Label>
            <Small>{fill(t.tools.chart.actionsSub, { goal: chart.goal || t.tools.chart.yourGoal })}</Small>
            {chart.actions[block].map((a, j) => (
              <View key={j} style={{ gap: 2 }}>
                <Field value={a} onChange={(v) => setAction(block, j, v)} placeholder={fill(t.tools.chart.actionPh, { n: j + 1 })} max={50} />
                <DoIt user={user} text={a} />
              </View>
            ))}
          </>
        )}
        <SysButton label={t.tools.save} onPress={() => { save(chart); doneFeel(); setBlock(null); }} />
      </View>
    );
  }
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.tools.chart.how}</Text>
      <Small>{fill(t.tools.chart.count, { p: n.pillars, a: n.actions })}</Small>
      {/* The sheet: 9 blocks of 3×3. Tap a block to fill it; the middle one first. */}
      <View style={{ width: cell * 9 + 8, alignSelf: "center", flexDirection: "row", flexWrap: "wrap", gap: 4 }}>
        {[0, 1, 2].flatMap((br) => [0, 1, 2].map((bc) => {
          const k = AROUND.findIndex(([r, c]) => r === br && c === bc);
          const id = br === 1 && bc === 1 ? "mid" : k;
          return (
            <Pressable key={`${br}${bc}`} accessibilityRole="button" accessibilityLabel={id === "mid" ? t.tools.chart.goal : chart.pillars[k] || fill(t.tools.chart.pillarN, { n: k + 1 })}
              onPress={() => { tapFeel(); setBlock(id); }}
              style={({ pressed }) => ({ width: cell * 3 - 2, flexDirection: "row", flexWrap: "wrap", borderWidth: 1, borderColor: id === "mid" ? color.gold : color.line, opacity: pressed ? 0.7 : 1 })}>
              {[0, 1, 2].flatMap((r) => [0, 1, 2].map((c) => {
                const x = grid[br * 3 + r][bc * 3 + c];
                // Small enough that the longest word fits on a line (no "Homewo-rk" in a tiny box).
                const size = fitSize(x?.text, (cell * 3 - 4) / 3 - 4, cell > 44 ? 9 : 7.5);
                return (
                  <View key={`${r}${c}`} style={{ width: (cell * 3 - 4) / 3, height: cell, padding: 2, backgroundColor: tint(x), borderWidth: 0.5, borderColor: alpha(color.accent, 0.12), justifyContent: "center" }}>
                    <Text numberOfLines={3} style={{ fontFamily: x?.kind === "action" ? font.body : font.bodyBold, fontSize: size, lineHeight: Math.round(size * 1.22), color: x?.kind === "goal" ? color.gold : "#FFFFFF", textAlign: "center" }}>{x?.text ?? ""}</Text>
                  </View>
                );
              }))}
            </Pressable>
          );
        }))}
      </View>
      <SysButton label={chart.goal ? t.tools.chart.editMid : t.tools.chart.startMid} onPress={() => setBlock("mid")} />
      <Small>{t.tools.chart.ohtani}</Small>
      {n.goal || n.pillars || n.actions ? (
        <LinkBtn tone={sure ? color.gold : color.muted} label={sure ? t.tools.chart.clearSure : t.tools.chart.clear} onPress={() => { if (!sure) { setSure(true); return; } clearChart(user.uid).catch(() => {}); setChart(cleanChart(null)); setSure(false); }} />
      ) : null}
    </View>
  );
}

// ---- WOOP ----
function WoopTool({ user, player }) {
  const { color, font } = useTheme();
  const [w, setW, clearW] = useDraft("woop", { wish: "", outcome: "", obstacle: "", plan: "" });
  const [step, setStep] = useState(0);
  const keys = ["wish", "outcome", "obstacle", "plan"];
  const k = keys[step];
  const saved = player?.tools?.woop ?? [];
  const next = () => {
    if (step === 2 && !w.plan) setW({ ...w, plan: fill(t.tools.woop.planStart, { obstacle: w.obstacle.trim().replace(/\.$/, "") }) });
    setStep(step + 1);
  };
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.tools.woop.how}</Text>
      <Label tone={color.gold}>{`${step + 1} / 4 · ${t.tools.woop.steps[k].t}`}</Label>
      <Small tone={color.text}>{t.tools.woop.steps[k].x}</Small>
      <Field value={w[k]} onChange={(v) => setW({ ...w, [k]: v })} placeholder={t.tools.woop.steps[k].ph} multiline max={200} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        {step > 0 ? <SysButton label={t.tools.back} onPress={() => setStep(step - 1)} style={{ flex: 1 }} /> : null}
        {step < 3 ? <SysButton label={t.tools.next} disabled={!w[k].trim()} onPress={next} style={{ flex: 1 }} />
          : <SysButton label={t.tools.save} disabled={!w.plan.trim()} onPress={() => { saveWoop(user.uid, w).then(() => { doneFeel(); clearW(); setStep(0); }).catch(() => {}); }} style={{ flex: 1 }} />}
      </View>
      {saved.map((x) => (
        <Frame key={x.id} kind="quiet" contentStyle={{ padding: 12, gap: 4 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{x.wish}</Text>
          <Small tone={color.text}>{`${t.tools.woop.steps.outcome.t}: ${x.outcome}`}</Small>
          <Small tone={color.text}>{`${t.tools.woop.steps.obstacle.t}: ${x.obstacle}`}</Small>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.gold }}>{x.plan}</Text>
          <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
            <DoIt user={user} text={x.plan} />
            <LinkBtn tone={color.muted} label={t.tools.remove} onPress={() => removeWoop(user.uid, x.id).catch(() => {})} />
          </View>
        </Frame>
      ))}
    </View>
  );
}

// ---- The wheel of life ----
function Radar({ now, before, size, color }) {
  const c = size / 2;
  const R = c - 26;
  const pt = (k, v) => { const a = -Math.PI / 2 + (k * 2 * Math.PI) / WHEEL.length; return [c + Math.cos(a) * R * (v / 10), c + Math.sin(a) * R * (v / 10)]; };
  const poly = (s) => WHEEL.map((k, i) => pt(i, s[k]).join(",")).join(" ");
  return (
    <Svg width={size} height={size}>
      {[2.5, 5, 7.5, 10].map((v) => <Polygon key={v} points={WHEEL.map((_, i) => pt(i, v).join(",")).join(" ")} fill="none" stroke={color.line} strokeWidth={1} />)}
      {WHEEL.map((k, i) => { const [x, y] = pt(i, 10); return <Line key={k} x1={c} y1={c} x2={x} y2={y} stroke={color.line} strokeWidth={1} />; })}
      {before ? <Polygon points={poly(before)} fill="none" stroke={color.hi} strokeOpacity={0.55} strokeWidth={1.4} strokeDasharray="4 4" /> : null}
      <Polygon points={poly(now)} fill={color.purple} fillOpacity={0.25} stroke={color.purple} strokeWidth={2} />
      {WHEEL.map((k, i) => { const [x, y] = pt(i, 12.2); return <SvgText key={k} x={x} y={y + 4} fontSize={10} fill={color.muted} textAnchor="middle">{t.tools.wheel.parts[k]}</SvgText>; })}
    </Svg>
  );
}
function WheelTool({ user, player }) {
  const { color, font } = useTheme();
  const list = player?.tools?.wheel ?? [];
  const read = wheelRead(list);
  const [s, setS] = useState(() => ({ ...Object.fromEntries(WHEEL.map((k) => [k, 5])), ...(read?.last.s ?? {}) }));
  const [small, setSmall] = useState("");
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.tools.wheel.how}</Text>
      <View style={{ alignItems: "center" }}><Radar now={s} before={read?.prev?.s ?? (read ? read.last.s : null)} size={260} color={color} /></View>
      {WHEEL.map((k) => (
        <View key={k} style={{ gap: 4 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{`${t.tools.wheel.parts[k]} · ${s[k]}`}</Text>
          <View style={{ flexDirection: "row", gap: 3 }}>
            {Array.from({ length: 10 }, (_, i) => i + 1).map((v) => (
              <Pressable key={v} accessibilityRole="radio" accessibilityState={{ selected: s[k] === v }} accessibilityLabel={`${t.tools.wheel.parts[k]} ${v}`} onPress={() => setS({ ...s, [k]: v })}
                style={{ flex: 1, height: 30, borderWidth: 1, borderColor: v <= s[k] ? color.purple : color.line, backgroundColor: v <= s[k] ? alpha(color.accent, 0.18) : "transparent" }} />
            ))}
          </View>
        </View>
      ))}
      <SysButton label={t.tools.save} onPress={() => saveWheel(user.uid, s).then(() => doneFeel()).catch(() => {})} />
      {read ? (
        <Frame kind="quiet" contentStyle={{ padding: 12, gap: 6 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{fill(t.tools.wheel.low, { part: t.tools.wheel.parts[read.low] })}</Text>
          <Field value={small} onChange={setSmall} placeholder={t.tools.wheel.smallPh} max={80} />
          <DoIt user={user} text={small} onDone={() => setSmall("")} />
          <Small>{read.prev ? t.tools.wheel.dashed : t.tools.wheel.again}</Small>
        </Frame>
      ) : null}
    </View>
  );
}

// ---- The 5 whys ----
function WhysTool({ user, player }) {
  const { color, font } = useTheme();
  const [w, setW, clearW] = useDraft("whys", { problem: "", whys: [""], fix: "" });
  const saved = player?.tools?.whys ?? [];
  const setWhy = (i, v) => { const whys = [...w.whys]; whys[i] = v; if (i === whys.length - 1 && v.trim() && whys.length < 5) whys.push(""); setW({ ...w, whys }); };
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.tools.whys.how}</Text>
      <Label tone={color.gold}>{t.tools.whys.problem}</Label>
      <Field value={w.problem} onChange={(v) => setW({ ...w, problem: v })} placeholder={t.tools.whys.problemPh} max={120} />
      {w.problem.trim() ? w.whys.map((y, i) => (
        <View key={i} style={{ gap: 4 }}>
          <Label tone={color.hi}>{fill(t.tools.whys.whyN, { n: i + 1 })}</Label>
          <Field value={y} onChange={(v) => setWhy(i, v)} placeholder={i === 0 ? fill(t.tools.whys.firstPh, { problem: w.problem.trim() }) : t.tools.whys.morePh} max={160} />
        </View>
      )) : null}
      {w.whys.filter((x) => x.trim()).length >= 3 ? (
        <>
          <Label tone={color.gold}>{t.tools.whys.fix}</Label>
          <Field value={w.fix} onChange={(v) => setW({ ...w, fix: v })} placeholder={t.tools.whys.fixPh} multiline max={200} />
          <SysButton label={t.tools.save} disabled={!w.fix.trim()} onPress={() => saveWhys(user.uid, { ...w, whys: w.whys.filter((x) => x.trim()) }).then(() => { doneFeel(); clearW(); }).catch(() => {})} />
        </>
      ) : <Small>{t.tools.whys.keepGoing}</Small>}
      {saved.map((x) => (
        <Frame key={x.id} kind="quiet" contentStyle={{ padding: 12, gap: 4 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{x.problem}</Text>
          {x.whys.map((y, i) => <Small key={i} tone={color.text}>{`→ ${y}`}</Small>)}
          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.gold }}>{x.fix}</Text>
          <View style={{ flexDirection: "row", gap: 16, alignItems: "center" }}>
            <DoIt user={user} text={x.fix} />
            <LinkBtn tone={color.muted} label={t.tools.remove} onPress={() => removeWhys(user.uid, x.id).catch(() => {})} />
          </View>
        </Frame>
      ))}
    </View>
  );
}

// ---- Ikigai ----
function IkigaiTool({ user, player }) {
  const { color, font } = useTheme();
  const [v, setV] = useState(() => ({ love: "", good: "", need: "", paid: "", note: "", ...(player?.tools?.ikigai ?? {}) }));
  const [ok, setOk] = useState(false);
  const touch = useAutosave(v, (x) => saveIkigai(user.uid, x).catch(() => {}));
  return (
    <View style={{ gap: 10 }}>
      <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.tools.ikigai.how}</Text>
      {IKIGAI.map((k) => (
        <View key={k} style={{ gap: 4 }}>
          <Label tone={color.hi}>{t.tools.ikigai.parts[k]}</Label>
          <Field value={v[k]} onChange={(x) => { setOk(false); touch(); setV({ ...v, [k]: x }); }} placeholder={t.tools.ikigai.ph[k]} multiline max={300} />
        </View>
      ))}
      <Label tone={color.gold}>{t.tools.ikigai.meet}</Label>
      <Field value={v.note} onChange={(x) => { setOk(false); touch(); setV({ ...v, note: x }); }} placeholder={t.tools.ikigai.meetPh} multiline max={300} />
      <SysButton label={ok ? t.tools.saved : t.tools.save} onPress={() => saveIkigai(user.uid, v).then(() => { doneFeel(); setOk(true); }).catch(() => {})} />
      <Small>{t.tools.ikigai.honest}</Small>
    </View>
  );
}

const SCREENS = { chart: ChartTool, woop: WoopTool, wheel: WheelTool, whys: WhysTool, ikigai: IkigaiTool };

export default function Toolbox({ user, player, onClose, start = null }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [tool, setTool] = useState(start);
  const Screen = tool ? SCREENS[tool] : null;
  const back = () => (tool && !start ? setTool(null) : onClose());
  return (
    <Modal animationType="slide" visible onRequestClose={back}>
      <SwipeBack home onBack={back}>
        <KeyboardFit>
          <View style={{ flex: 1, backgroundColor: color.bg }}>
            <ScrollView keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 14, gap: 12, maxWidth: 560, width: "100%", alignSelf: "center" }}>
              <LinkBtn label={`‹ ${tool && !start ? t.tools.title : t.tools.back}`} onPress={back} />
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{tool ? t.tools[tool].title : t.tools.title}</Text>
              {Screen ? <Screen user={user} player={player} /> : (
                <>
                  <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.muted }}>{t.tools.sub}</Text>
                  {TOOLS.map((id) => (
                    <Pressable key={id} accessibilityRole="button" onPress={() => { tapFeel(); setTool(id); }} style={{ paddingVertical: 12, borderTopWidth: 1, borderTopColor: color.line, gap: 4 }}>
                      <Text style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{`${t.tools[id].title} ›`}</Text>
                      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.tools[id].line}</Text>
                      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.tools[id].why}</Text>
                    </Pressable>
                  ))}
                </>
              )}
            </ScrollView>
          </View>
        </KeyboardFit>
      </SwipeBack>
    </Modal>
  );
}
