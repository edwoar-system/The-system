// Spread it out (game/spread.js): SpreadSheet sets the plan up (until when, totals, study blocks), SpreadCard
// shows it on the quest board (what this round asks, the next block, progress) and finishes rounds and blocks.
import { useMemo, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { BLOCKS, QUICK_EX, blockItem, currentRound, exItem, makeSpread, roundAmounts, roundMinutes, spreadOn, timeline } from "../game/spread";
import { EXERCISES, exerciseById } from "../game/gym";
import { interestSkills } from "../game/profile";
import { boardKey } from "../game/penalty";
import { doBlock, doRound, saveSpread, stopSpread } from "../lib/spread";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Frame, Label, SysButton } from "./sys";
import KeyboardFit from "./KeyboardFit";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const hhmm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const blockName = (id) => t.spread.blocks[id] ?? id;
// "7 fingertip push-ups, 7 pull-ups, 15 s dead hang"
function roundLine(s, amounts) {
  return (s.items ?? []).filter((x) => x.kind === "ex" && amounts[x.id]).map((x) => (x.unit === "secs" ? fill(t.spread.secsOf, { n: amounts[x.id], what: x.name.toLowerCase() }) : `${amounts[x.id]} ${x.name.toLowerCase()}`)).join(", ");
}

function Chip({ label, on, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on }} onPress={onPress}
      style={{ minHeight: 42, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.24), backgroundColor: on ? alpha(color.accent, 0.16) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
    </Pressable>
  );
}

const HOURS = [2, 4, 6, 8];
const DEFAULT_TOTAL = (e) => (e?.unit === "secs" ? 120 : 50);

export function SpreadSheet({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [hours, setHours] = useState(6);
  const [rows, setRows] = useState([]); // [{ kind: "ex", id, total } | { kind: "block", id, total, name }]
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const liked = [...(interestSkills(player?.profile ?? {}) ?? [])];
  const has = (kind, id) => rows.some((r) => r.kind === kind && r.id === id);
  const addEx = (id) => { tapFeel(); setRows((r) => (has("ex", id) ? r : [...r, { kind: "ex", id, total: String(DEFAULT_TOTAL(exerciseById[id])) }])); setQ(""); };
  const addBlock = (id) => { tapFeel(); setRows((r) => (has("block", id) ? r : [...r, { kind: "block", id, total: "60", name: "" }])); };
  const setRow = (i, patch) => setRows((r) => r.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  const found = q.trim().length >= 2 ? EXERCISES.filter((e) => e.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 6) : [];

  // The plan as it would be, live.
  const plan = useMemo(() => {
    const start = Date.now();
    const items = rows.map((r) => (r.kind === "ex" ? exItem(r.id, Number(r.total), liked) : blockItem(r.id, Number(r.total), r.name.trim() || blockName(r.id)))).filter(Boolean);
    return items.length ? makeSpread({ start, until: start + hours * 3600000, items, date: boardKey(player ?? {}) }) : null;
  }, [rows, hours, liked.join(","), player?.day?.date]); // eslint-disable-line react-hooks/exhaustive-deps

  async function start() {
    if (!plan || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await saveSpread(user.uid, plan);
      doneFeel();
      onClose();
    } catch {
      setErr(t.spread.failed);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal transparent animationType="slide" visible onRequestClose={onClose}><KeyboardFit>
      <Pressable accessibilityLabel={t.spread.close} onPress={onClose} style={{ flex: 1, backgroundColor: alpha(color.bg, 0.6) }} />
      <View style={{ maxHeight: "90%", backgroundColor: color.bg, borderTopWidth: 1, borderColor: color.frame }}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 20, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
          <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 18, color: "#FFFFFF", textAlign: "center" }}>{t.spread.title}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted, textAlign: "center" }}>{t.spread.sub}</Text>

          <Label tone={color.hi}>{t.spread.forHow}</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {HOURS.map((h) => <Chip key={h} label={fill(t.spread.hours, { n: h })} on={hours === h} onPress={() => setHours(h)} />)}
          </View>

          <Label tone={color.hi}>{t.spread.exercises}</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {QUICK_EX.filter((id) => exerciseById[id]).map((id) => <Chip key={id} label={exerciseById[id].name} on={has("ex", id)} onPress={() => addEx(id)} />)}
          </View>
          <TextInput value={q} onChangeText={setQ} placeholder={t.spread.search} placeholderTextColor={color.muted} accessibilityLabel={t.spread.search} autoCorrect={false}
            style={{ minHeight: 44, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
          {found.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {found.map((e) => <Chip key={e.id} label={e.name} onPress={() => addEx(e.id)} />)}
            </View>
          ) : null}

          <Label tone={color.hi}>{t.spread.time}</Label>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {BLOCKS.map((b) => <Chip key={b.id} label={blockName(b.id)} on={has("block", b.id)} onPress={() => addBlock(b.id)} />)}
          </View>

          {rows.length ? (
            <View style={{ gap: 2 }}>
              {rows.map((r, i) => {
                const e = r.kind === "ex" ? exerciseById[r.id] : null;
                return (
                  <View key={`${r.kind}:${r.id}`} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingVertical: 6, borderTopWidth: 1, borderTopColor: color.line }}>
                    {r.kind === "block" ? (
                      <TextInput value={r.name} onChangeText={(x) => setRow(i, { name: x.slice(0, 30) })} placeholder={blockName(r.id)} placeholderTextColor={color.text}
                        accessibilityLabel={t.spread.blockName} style={{ flex: 1, minHeight: 40, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }} />
                    ) : (
                      <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{e?.name ?? r.id}</Text>
                    )}
                    <TextInput value={r.total} onChangeText={(x) => setRow(i, { total: x.replace(/[^0-9]/g, "").slice(0, 4) })} keyboardType="number-pad" selectTextOnFocus
                      accessibilityLabel={fill(t.spread.totalOf, { what: e?.name ?? blockName(r.id) })}
                      style={{ width: 64, minHeight: 40, textAlign: "center", fontFamily: font.num, fontSize: 16, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
                    <Text style={{ width: 44, fontFamily: font.body, fontSize: 12, color: color.muted }}>{r.kind === "block" ? t.spread.min : e?.unit === "secs" ? t.spread.secs : t.spread.reps}</Text>
                    <Pressable accessibilityRole="button" accessibilityLabel={t.spread.remove} hitSlop={8} onPress={() => setRows((x) => x.filter((_, k) => k !== i))}
                      style={{ width: 32, height: 40, alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.muted }}>×</Text>
                    </Pressable>
                  </View>
                );
              })}
            </View>
          ) : null}

          {plan ? (
            <View style={{ gap: 6 }}>
              <Label tone={color.hi}>{t.spread.preview}</Label>
              {timeline(plan).map((x) => (
                <Text key={`${x.kind}${x.i}`} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>
                  <Text style={{ fontFamily: font.num, color: color.hi }}>{hhmm(x.at)}  </Text>
                  {x.kind === "round" ? roundLine(plan, roundAmounts(plan, x.i)) : fill(t.spread.blockLine, { what: plan.items.find((y) => y.id === x.item)?.name ?? "", min: x.minutes })}
                </Text>
              ))}
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.spread.rest}</Text>
            </View>
          ) : null}
          {err ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.danger }}>{err}</Text> : null}
          <SysButton label={t.spread.start} onPress={start} disabled={!plan || busy} />
        </ScrollView>
      </View>
    </KeyboardFit></Modal>
  );
}

// On the quest board while a plan runs today.
export function SpreadCard({ user, player, onToast }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  const [all, setAll] = useState(false);
  const [sure, setSure] = useState(false); // stopping takes a second tap
  const s = player?.spread;
  const now = Date.now();
  if (!spreadOn(s, boardKey(player ?? {}), now)) return null;
  const round = currentRound(s, now);
  const amounts = round ? roundAmounts(s, round.i) : {};
  const blockI = (s.blocks ?? []).findIndex((b) => !b.done && b.at < now + 30 * 60000);
  const block = blockI >= 0 ? s.blocks[blockI] : null;
  const run = async (fn, text) => {
    if (busy) return;
    setBusy(true);
    try { await fn(); doneFeel(); onToast?.({ text }); } catch { onToast?.({ error: true, text: t.spread.failed }); } finally { setBusy(false); }
  };
  return (
    <Frame contentStyle={{ padding: 14, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
        <Label tone={color.hi}>{fill(t.spread.cardTitle, { time: hhmm(s.until) })}</Label>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => (sure ? run(() => stopSpread(user.uid), t.spread.stopped) : setSure(true))}>
          <Text style={{ fontFamily: font.body, fontSize: 12, color: sure ? color.danger : color.muted }}>{sure ? t.spread.stopSure : t.spread.stop}</Text>
        </Pressable>
      </View>
      {/* Progress per item: 14 / 50 */}
      <View style={{ gap: 4 }}>
        {s.items.map((x) => (
          <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text numberOfLines={1} style={{ flex: 1, fontFamily: font.body, fontSize: 13, color: color.text }}>{x.name}</Text>
            <Text style={{ fontFamily: font.num, fontSize: 13, color: x.done >= x.total ? color.accent : "#FFFFFF" }}>{x.done} / {x.total}{x.unit === "secs" ? " s" : x.unit === "min" ? " min" : ""}</Text>
          </View>
        ))}
      </View>
      {round && Object.values(amounts).some(Boolean) ? (
        <View style={{ gap: 8, paddingTop: 8, borderTopWidth: 1, borderTopColor: color.line }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>
            {fill(round.at > now ? t.spread.nextRound : t.spread.nowRound, { time: hhmm(round.at), min: roundMinutes(s, amounts) })}
          </Text>
          <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{roundLine(s, amounts)}</Text>
          <SysButton label={t.spread.roundDone} disabled={busy} onPress={() => run(() => doRound(user.uid, s, round.i, amounts), t.spread.roundLogged)} />
        </View>
      ) : null}
      {block ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingTop: 8, borderTopWidth: 1, borderTopColor: color.line }}>
          <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>
            {fill(t.spread.blockAt, { time: hhmm(block.at), what: s.items.find((y) => y.id === block.item)?.name ?? "", min: block.minutes })}
          </Text>
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => run(() => doBlock(user.uid, s, blockI), t.spread.blockLogged)}
            style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: color.frame }}>
            <Text style={{ fontFamily: font.bold, fontSize: 12, letterSpacing: 1, color: "#FFFFFF" }}>{t.spread.done}</Text>
          </Pressable>
        </View>
      ) : null}
      <Pressable accessibilityRole="button" onPress={() => setAll((a) => !a)} style={{ minHeight: 32, justifyContent: "center" }}>
        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.hi }}>{all ? t.spread.hidePlan : t.spread.showPlan}</Text>
      </Pressable>
      {all ? timeline(s).map((x) => (
        <Text key={`${x.kind}${x.i}`} style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: x.done ? color.muted : color.text, textDecorationLine: x.done ? "line-through" : "none" }}>
          <Text style={{ fontFamily: font.num }}>{hhmm(x.at)}  </Text>
          {x.kind === "round" ? fill(t.spread.roundN, { n: x.i + 1 }) : fill(t.spread.blockLine, { what: s.items.find((y) => y.id === x.item)?.name ?? "", min: x.minutes })}
        </Text>
      )) : null}
    </Frame>
  );
}
