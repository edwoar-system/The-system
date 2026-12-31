// Challenges (game/challenges.js): pick one (or make your own), and the card on the quest board with the day,
// "Too easy" / "Too hard" and stop. BoardWhy says why today's board looks the way it does (game/boardRules.js).
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import { Frame, Label, SysButton } from "./sys";
import { CHALLENGES, UNITS, activeChallenge, amountOf, challengeDay, challengeOver, daysDone } from "../game/challenges";
import { beginChallenge, stopChallenge, tuneChallenge } from "../lib/challenge";
import { todayKey } from "../game/quests";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import { dayOff } from "../game/holidays";
import { dayOffName } from "./DaysOff";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const itemLine = (it, level = 1) => fill(t.challenge.units[it.unit], { n: amountOf(it, level).toLocaleString("en-US"), name: it.name ?? t.challenge.items[it.id] ?? it.id });

export function ChallengeSheet({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const today = todayKey();
  const running = activeChallenge(player, today);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [own, setOwn] = useState({ name: "", days: 14, items: [{ name: "", amount: "", unit: "reps" }] });
  async function go(fn) { setBusy(true); setMsg(null); try { await fn(); doneFeel(); onClose(); } catch { setMsg(t.gate.errors.failed); } finally { setBusy(false); } }
  const text = { fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text };
  const ownItems = own.items.filter((x) => x.name.trim() && Number(x.amount) > 0);
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <KeyboardFit>
          <View style={{ flex: 1, backgroundColor: color.bg }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 12, maxWidth: 520, width: "100%", alignSelf: "center" }}>
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{`‹ ${t.windDown.back}`}</Text>
              </Pressable>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.challenge.title}</Text>
              <Text style={{ ...text, color: color.muted }}>{t.challenge.sub}</Text>
              {running ? <Text style={{ ...text, color: color.gold }}>{t.challenge.one}</Text> : null}
              {msg ? <Text style={{ ...text, color: color.gold }}>{msg}</Text> : null}
              {CHALLENGES.map((c) => (
                <Frame key={c.id} cut={12} contentStyle={{ padding: 14, gap: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "baseline", gap: 8 }}>
                    <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{t.challenge.names[c.id]}</Text>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.hi }}>{fill(t.challenge.days, { n: c.days })}</Text>
                  </View>
                  <Text style={{ ...text, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.challenge.blurbs[c.id]}</Text>
                  {running?.id === c.id ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{t.challenge.running}</Text>
                    : <SysButton label={t.challenge.start} disabled={busy || !!running} onPress={() => go(() => beginChallenge(user.uid, c))} />}
                </Frame>
              ))}
              <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
                <Label tone={color.hi}>{t.challenge.own}</Label>
                <TextInput value={own.name} onChangeText={(name) => setOwn({ ...own, name: name.slice(0, 40) })} placeholder={t.challenge.ownName} placeholderTextColor={color.muted} accessibilityLabel={t.challenge.ownName}
                  style={{ minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
                {own.items.map((it, i) => (
                  <View key={i} style={{ gap: 6 }}>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      <TextInput value={it.name} onChangeText={(v) => setOwn({ ...own, items: own.items.map((x, k) => (k === i ? { ...x, name: v.slice(0, 30) } : x)) })} placeholder={t.challenge.ownItem} placeholderTextColor={color.muted} accessibilityLabel={t.challenge.ownItem}
                        style={{ flex: 2, minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
                      <TextInput value={String(it.amount)} onChangeText={(v) => setOwn({ ...own, items: own.items.map((x, k) => (k === i ? { ...x, amount: v.replace(/[^0-9.]/g, "").slice(0, 6) } : x)) })} keyboardType="numeric" placeholder={t.challenge.ownAmount} placeholderTextColor={color.muted} accessibilityLabel={t.challenge.ownAmount}
                        style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
                    </View>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {UNITS.map((u) => (
                        <Pressable key={u} accessibilityRole="button" accessibilityState={{ selected: it.unit === u }} onPress={() => setOwn({ ...own, items: own.items.map((x, k) => (k === i ? { ...x, unit: u } : x)) })}
                          style={{ minHeight: 34, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: it.unit === u ? color.frame : color.line, backgroundColor: it.unit === u ? alpha(color.accent, 0.14) : "transparent" }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: it.unit === u ? "#FFFFFF" : color.muted }}>{t.challenge.unitNames[u]}</Text>
                        </Pressable>
                      ))}
                    </View>
                  </View>
                ))}
                {own.items.length < 5 ? (
                  <Pressable accessibilityRole="button" onPress={() => setOwn({ ...own, items: [...own.items, { name: "", amount: "", unit: "reps" }] })} style={{ minHeight: 40, justifyContent: "center", alignSelf: "flex-start" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.challenge.ownAdd}</Text>
                  </Pressable>
                ) : null}
                <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.challenge.ownDays}</Text>
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {[7, 14, 21, 30].map((d) => (
                    <Pressable key={d} accessibilityRole="button" accessibilityState={{ selected: own.days === d }} onPress={() => setOwn({ ...own, days: d })}
                      style={{ minHeight: 36, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: own.days === d ? color.frame : color.line, backgroundColor: own.days === d ? alpha(color.accent, 0.14) : "transparent" }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: own.days === d ? "#FFFFFF" : color.muted }}>{fill(t.challenge.days, { n: d })}</Text>
                    </Pressable>
                  ))}
                </View>
                <SysButton label={t.challenge.startOwn} disabled={busy || !!running || !own.name.trim() || !ownItems.length}
                  onPress={() => go(() => beginChallenge(user.uid, { id: "own", name: own.name.trim(), days: own.days, support: ["stretch"], items: ownItems.map((x, i) => ({ id: `o${i}`, name: x.name.trim(), amount: Number(x.amount), unit: x.unit })) }))} />
              </Frame>
            </ScrollView>
          </View>
        </KeyboardFit>
      </SwipeBack>
    </Modal>
  );
}

// On the quest board while a challenge runs (or just ended).
export function ChallengeCard({ user, player }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  const [ask, setAsk] = useState(false);
  const today = todayKey();
  const ch = activeChallenge(player, today);
  const over = !ch && challengeOver(player, today) ? player.challenge : null;
  if (!ch && !over) return null;
  const c = ch ?? over;
  async function go(fn) { setBusy(true); try { await fn(); tapFeel(); } finally { setBusy(false); } }
  if (over) {
    return (
      <Frame cut={10} contentStyle={{ padding: 12, gap: 8 }}>
        <Label tone={color.gold}>{t.challenge.cardTitle}</Label>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{fill(t.challenge.over, { name: c.name, done: daysDone(c), days: c.days })}</Text>
        <SysButton label={t.challenge.overOk} disabled={busy} onPress={() => go(() => stopChallenge(user.uid))} />
      </Frame>
    );
  }
  const pct = Math.round((c.level ?? 1) * 100);
  const chip = (label, onPress) => (
    <Pressable accessibilityRole="button" disabled={busy} onPress={onPress} style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3) }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>{label}</Text>
    </Pressable>
  );
  return (
    <Frame cut={10} contentStyle={{ padding: 12, gap: 8 }}>
      <Label tone={color.gold}>{t.challenge.cardTitle}</Label>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{fill(t.challenge.cardLine, { name: c.name, day: challengeDay(c, today), of: c.days, done: daysDone(c) })}</Text>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{c.items.map((it) => itemLine(it, c.level ?? 1)).join(" · ")}</Text>
      <View style={{ height: 4, backgroundColor: alpha(color.purple, 0.14) }}>
        <View style={{ width: `${Math.min(100, (daysDone(c) / c.days) * 100)}%`, height: "100%", backgroundColor: color.purple }} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap", alignItems: "center", gap: 6 }}>
        {chip(t.challenge.easier, () => go(() => tuneChallenge(user.uid, false)))}
        {chip(t.challenge.harder, () => go(() => tuneChallenge(user.uid, true)))}
        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.challenge.level, { pct })}</Text>
      </View>
      {ask ? (
        <View style={{ gap: 6 }}>
          <Text style={{ fontFamily: font.body, fontSize: 13, color: color.text }}>{fill(t.challenge.stopAsk, { name: c.name })}</Text>
          <View style={{ flexDirection: "row", gap: 6 }}>
            {chip(t.challenge.stopYes, () => go(() => stopChallenge(user.uid)))}
            {chip(t.unlock.cancel, () => setAsk(false))}
          </View>
        </View>
      ) : (
        <Pressable accessibilityRole="button" onPress={() => setAsk(true)} style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.challenge.stop}</Text>
        </Pressable>
      )}
    </Frame>
  );
}

// Why today's board looks the way it does: one line per rule that changed it (day.rules).
export function BoardWhy({ day, player }) {
  const { color, font } = useTheme();
  // A day off (game/holidays.js) is read live, so setting it in Settings shows here right away.
  const off = player ? dayOff(player, day?.date) : null;
  const notes = [...(off ? [{ id: off.kind === "school" ? "dayoff" : "dayoffAll", name: dayOffName(off) }] : []), ...(day?.rules ?? [])];
  if (!notes.length) return null;
  const line = (n) => {
    if (n.id === "injury") {
      const parts = (n.parts ?? []).map((p) => t.injury.parts[p]).join(", ");
      if (n.easy) return fill(t.boardWhy.injuryEasy, { parts });
      if (n.rest) return fill(t.boardWhy.injuryRest, { parts });
      if (n.noRehab) return fill(t.boardWhy.injuryNoRehab, { parts, n: n.removed ?? 0 });
      return n.removed ? fill(t.boardWhy.injury, { parts, n: n.removed }) : fill(t.boardWhy.injuryNone, { parts });
    }
    if (n.id === "challenge") return fill(t.boardWhy.challenge, { name: n.name, day: n.day, of: n.of });
    // Autopilot has its own line in the card; the note only says when an injury took work off.
    if (n.id === "autopilot") return [n.off ? fill(t.boardWhy.autopilotOff, { day: n.day, of: n.of, n: n.off }) : null, n.comeback ? t.boardWhy.autopilotComeback : null].filter(Boolean).join(" ") || null;
    if (n.id === "easy") return fill(t.boardWhy.easy, { left: n.left });
    if (n.id === "dayoff" || n.id === "dayoffAll") return fill(t.boardWhy[n.id], { name: n.name });
    return t.boardWhy[n.id] ?? null;
  };
  return (
    <View style={{ gap: 2 }}>
      {notes.map((n, i) => { const l = line(n); return l ? <Text key={i} style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{l}</Text> : null; })}
    </View>
  );
}
