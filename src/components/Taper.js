// "Slowly stop" (game/taper.js): a small card on the quest board (today's limit, one tap to log) and the page to
// start, follow and stop them (from Skills, or the card).
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import { Frame, Label, SysButton } from "./sys";
import { PRESETS, STEPS, TAPER_MAX, activeTapers, amountOn, limitAt, presetById, todayLimit } from "../game/taper";
import { todayKey } from "../game/quests";
import { logTaper, startTaper, stopTaper } from "../lib/taper";
import { openBlocking } from "../lib/blocking";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const unitOf = (tp) => t.taper.units[tp.unit] ?? tp.unit;

function Btn({ label, onPress, a11y, disabled }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} disabled={disabled} onPress={onPress}
      style={({ pressed }) => ({ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: pressed ? alpha(color.accent, 0.16) : "transparent", opacity: disabled ? 0.4 : 1 })}>
      <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.text }}>{label}</Text>
    </Pressable>
  );
}

// The steps as small bars: done, this week, still to come.
function Steps({ tp }) {
  const { color } = useTheme();
  return (
    <View style={{ flexDirection: "row", gap: 4 }}>
      {Array.from({ length: tp.steps }, (_, i) => (
        <View key={i} style={{ flex: 1, height: 5, backgroundColor: i + 1 < tp.step ? color.purple : i + 1 === tp.step ? color.accent : alpha(color.accent, 0.14) }} />
      ))}
    </View>
  );
}

export function TaperCard({ user, player, style }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const list = activeTapers(player);
  const today = todayKey();
  const news = player.taperNews?.date === today ? player.taperNews.changes : [];
  if (!list.length) return null;
  async function tap(tp, dir) {
    setBusy(true);
    tapFeel();
    try { await logTaper(user.uid, tp.id, dir); } catch { /* the count stays */ } finally { setBusy(false); }
  }
  return (
    <>
      <Frame kind="quiet" cut={10} style={style} contentStyle={{ paddingHorizontal: 14, paddingVertical: 10, gap: 8 }}>
        <View style={{ flexDirection: "row", alignItems: "center" }}>
          <Label tone={color.purple} style={{ flex: 1 }}>{t.taper.title}</Label>
          <Pressable accessibilityRole="button" onPress={() => setOpen(true)} hitSlop={8}><Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{t.taper.manage}</Text></Pressable>
        </View>
        {news.map((c) => {
          const tp = (player.tapers ?? []).find((x) => x.id === c.id);
          return tp ? <Text key={c.id} style={{ fontFamily: font.bodyMedium, fontSize: 13, lineHeight: 18, color: c.kind === "held" ? color.muted : color.gold }}>{fill(t.taper.news[c.kind], { name: tp.name, n: c.limit ?? todayLimit(tp), unit: unitOf(tp) })}</Text> : null;
        })}
        {list.map((tp) => {
          const used = amountOn(tp, player, today);
          const limit = todayLimit(tp);
          const over = used > limit;
          return (
            <View key={tp.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 44 }}>
              <View style={{ flex: 1, gap: 2 }}>
                <Text numberOfLines={1} style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{tp.name}</Text>
                <Text style={{ fontFamily: font.num, fontSize: 12, color: over ? "#F6B45A" : color.muted }}>{fill(t.taper.today, { used, limit, unit: unitOf(tp) })}</Text>
              </View>
              {tp.kind === "app" ? null : (
                <>
                  <Btn label="−" a11y={fill(t.taper.less, { name: tp.name })} disabled={busy || used <= 0} onPress={() => tap(tp, -1)} />
                  <Btn label="+" a11y={fill(t.taper.more, { name: tp.name })} disabled={busy} onPress={() => tap(tp, 1)} />
                </>
              )}
            </View>
          );
        })}
      </Frame>
      {open ? <TaperSheet user={user} player={player} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

// Skills: the way in when you have none yet.
export function TaperEntry({ user, player, style }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const n = activeTapers(player).length;
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(true); }} style={style}>
        <Frame kind="quiet" cut={12} contentStyle={{ padding: 14, gap: 4 }}>
          <Label tone={color.purple}>{t.taper.title}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{n ? fill(t.taper.entryOn, { n }) : t.taper.entry}</Text>
        </Frame>
      </Pressable>
      {open ? <TaperSheet user={user} player={player} onClose={() => setOpen(false)} /> : null}
    </>
  );
}

export function TaperSheet({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [preset, setPreset] = useState(null);
  const [form, setForm] = useState({});
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(null); // the first tap on "Stop this" asks again
  const list = activeTapers(player);
  const done = (player.tapers ?? []).filter((x) => x.done);
  const rules = (player.blocking?.rules ?? []).filter((r) => r.strength !== "none");
  const p = preset ? presetById[preset] : null;
  function pick(id) {
    const pr = presetById[id];
    tapFeel();
    setPreset(id);
    setError(null);
    setForm({ name: id === "own" ? "" : t.taper.presets[id], start: pr.start, goal: pr.goal, steps: pr.steps, unit: pr.unit, ruleId: pr.kind === "app" ? rules[0]?.id ?? null : null });
  }
  const step = (k, d) => setForm((f) => {
    const st = p.kind === "count" ? 1 : 5;
    const v = Math.max(k === "goal" ? 0 : st, (f[k] ?? 0) + d * st);
    return k === "goal" ? { ...f, goal: Math.min(v, (f.start ?? 0) - st) } : { ...f, start: v, goal: Math.min(f.goal ?? 0, v - st) };
  });
  async function start() {
    setBusy(true);
    setError(null);
    try { await startTaper(user.uid, preset, form); doneFeel(); setPreset(null); }
    catch (e) { setError(t.taper.errors[e.message] ?? t.taper.errors.failed); }
    finally { setBusy(false); }
  }
  const preview = p ? { ...p, ...form, step: 0 } : null;
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <KeyboardFit>
          <View style={{ flex: 1, backgroundColor: color.bg }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 36, paddingHorizontal: 16, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.taper.back}`}</Text>
              </Pressable>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: "#FFFFFF" }}>{t.taper.sheetTitle}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.taper.sheetSub}</Text>

              {list.map((tp) => (
                <Frame key={tp.id} cut={10} contentStyle={{ padding: 14, gap: 8 }}>
                  <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{tp.name}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 13, color: color.text }}>{fill(t.taper.weekLine, { k: tp.step, n: tp.steps, limit: todayLimit(tp), unit: unitOf(tp), goal: tp.goal })}</Text>
                  <Steps tp={tp} />
                  {tp.kind === "app" ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{fill(t.taper.appLine, { rule: (player.blocking?.rules ?? []).find((r) => r.id === tp.ruleId)?.name || t.taper.aRule })}</Text> : null}
                  <Pressable accessibilityRole="button" onPress={() => { if (stopping === tp.id) { setStopping(null); stopTaper(user.uid, tp.id).catch(() => {}); } else setStopping(tp.id); }} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: stopping === tp.id ? "#F6B45A" : color.muted }}>{stopping === tp.id ? t.taper.stopSure : tp.kind === "app" ? t.taper.stopApp : t.taper.stop}</Text>
                  </Pressable>
                </Frame>
              ))}
              {done.length ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.gold }}>{fill(t.taper.doneLine, { names: done.map((x) => x.name).join(", ") })}</Text> : null}

              {list.length < TAPER_MAX ? (
                <>
                  <Label tone={color.hi} style={{ marginTop: 6 }}>{t.taper.startTitle}</Label>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {PRESETS.map((pr) => (
                      <Pressable key={pr.id} accessibilityRole="button" accessibilityState={{ selected: preset === pr.id }} onPress={() => pick(pr.id)}
                        style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: preset === pr.id ? color.frame : alpha(color.accent, 0.24), backgroundColor: preset === pr.id ? alpha(color.accent, 0.14) : "transparent" }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: preset === pr.id ? "#FFFFFF" : color.text }}>{t.taper.presets[pr.id]}</Text>
                      </Pressable>
                    ))}
                  </View>
                </>
              ) : <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.taper.full, { n: TAPER_MAX })}</Text>}

              {p ? (
                <Frame cut={10} contentStyle={{ padding: 14, gap: 10 }}>
                  <TextInput value={form.name} onChangeText={(v) => setForm((f) => ({ ...f, name: v.slice(0, 40) }))} placeholder={t.taper.namePh} placeholderTextColor={alpha(color.muted, 0.75)} accessibilityLabel={t.taper.name}
                    style={{ minHeight: 48, paddingHorizontal: 12, fontFamily: font.bodyBold, fontSize: 16, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
                  {p.kind === "app" ? (
                    rules.length ? (
                      <View style={{ gap: 6 }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.taper.whichRule}</Text>
                        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                          {rules.map((r) => (
                            <Pressable key={r.id} accessibilityRole="button" accessibilityState={{ selected: form.ruleId === r.id }} onPress={() => setForm((f) => ({ ...f, ruleId: r.id }))}
                              style={{ minHeight: 38, paddingHorizontal: 11, justifyContent: "center", borderWidth: 1, borderColor: form.ruleId === r.id ? color.frame : alpha(color.accent, 0.24), backgroundColor: form.ruleId === r.id ? alpha(color.accent, 0.14) : "transparent" }}>
                              <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: form.ruleId === r.id ? "#FFFFFF" : color.text }}>{r.name || t.taper.aRule}</Text>
                            </Pressable>
                          ))}
                        </View>
                      </View>
                    ) : (
                      <View style={{ gap: 6 }}>
                        <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.taper.noRule}</Text>
                        <SysButton label={t.taper.openBlocking} tone={color.line} onPress={() => { onClose(); setTimeout(() => openBlocking(), 450); }} />
                      </View>
                    )
                  ) : null}
                  {[["start", t.taper.now], ["goal", t.taper.goal]].map(([k, label]) => (
                    <View key={k} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, color: color.text }}>{label}</Text>
                      <Btn label="−" a11y={`${label} −`} onPress={() => step(k, -1)} />
                      <Text style={{ minWidth: 76, textAlign: "center", fontFamily: font.num, fontSize: 16, color: "#FFFFFF" }}>{`${form[k]} ${t.taper.units[form.unit] ?? form.unit}`}</Text>
                      <Btn label="+" a11y={`${label} +`} onPress={() => step(k, 1)} />
                    </View>
                  ))}
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.taper.over}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {STEPS.map((n) => (
                      <Pressable key={n} accessibilityRole="button" accessibilityState={{ selected: form.steps === n }} onPress={() => setForm((f) => ({ ...f, steps: n }))}
                        style={{ minHeight: 38, paddingHorizontal: 11, justifyContent: "center", borderWidth: 1, borderColor: form.steps === n ? color.frame : alpha(color.accent, 0.24), backgroundColor: form.steps === n ? alpha(color.accent, 0.14) : "transparent" }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: form.steps === n ? "#FFFFFF" : color.text }}>{fill(t.taper.weeks, { n })}</Text>
                      </Pressable>
                    ))}
                  </View>
                  {preview ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{fill(t.taper.plan, { list: Array.from({ length: preview.steps }, (_, i) => limitAt(preview, i + 1)).join(" → "), unit: t.taper.units[form.unit] ?? form.unit })}</Text> : null}
                  {error ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{error}</Text> : null}
                  <SysButton label={t.taper.startButton} disabled={busy || !String(form.name ?? "").trim() || (p.kind === "app" && !form.ruleId)} onPress={start} />
                </Frame>
              ) : null}
              <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 18, color: color.muted }}>{t.taper.how}</Text>
            </ScrollView>
          </View>
        </KeyboardFit>
      </SwipeBack>
    </Modal>
  );
}
