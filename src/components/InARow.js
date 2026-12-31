// Days in a row (game/inarow.js): the card on the quest board (always clear that you're trying it: the day you're on,
// the chain of days, done today or not) and the sheet to start one. Reminders come from game/notify.js.
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import KeyboardFit from "./KeyboardFit";
import { Frame, Label, SysButton } from "./sys";
import { MAX_ROWS, ROW_LENGTHS, ROW_MODES, TOGETHER_MAX, activeRows, rowLineKey, rowReward, rowState, rowWhat, sharedRow } from "../game/inarow";
import { claimRow, keepGoing, restartRowToday, startRow, stopRowNow, tickRowToday, untickRowToday } from "../lib/inarow";
import { declineTogether, joinTogether, leaveTogether, shareProgress, startTogether, useTogether, useTogetherInvites } from "../lib/together";
import { useFriends } from "../lib/social";
import { skillById } from "../game/guild";
import { todayKey } from "../game/quests";
import { doneFeel, tapFeel } from "../lib/haptics";
import { showSystem } from "../lib/popup";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const skillName = (s) => skillById[s]?.name ?? s;
// Habits people often try for days in a row, offered first when you start one.
const SUGGEST = ["coldshower", "reading", "meditation", "journal", "pushups", "japanese", "stretch", "walk", "nophone", "breath"];

// The chain: one small square per day. Done = filled, today = outlined (filled once done), bridged = half, broken = red.
function Chain({ chain, color, small = false }) {
  const size = (chain.length > 40 ? 9 : chain.length > 25 ? 11 : 13) - (small ? 3 : 0);
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 3 }} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {chain.map((c, i) => (
        <View key={i} style={{
          width: size, height: size, borderWidth: 1,
          borderColor: c.s === "missed" ? color.dangerSoft : c.s === "future" ? alpha(color.accent, 0.18) : color.purple,
          backgroundColor: c.s === "done" ? color.purple : c.s === "bridged" ? alpha(color.accent, 0.2) : c.s === "missed" ? "rgba(255,46,69,0.25)" : "transparent",
        }} />
      ))}
    </View>
  );
}

function RowCard({ user, player, row }) {
  const { color, font } = useTheme();
  const [busy, setBusy] = useState(false);
  const today = todayKey();
  const st = rowState(row, today, player);
  const key = rowLineKey(st);
  const what = rowWhat(row, skillName);
  const auto = !!row.what?.skill && st.todayDone && !(row.done ?? []).includes(today);
  const act = async (fn) => { setBusy(true); try { await fn(); } catch { /* stays */ } finally { setBusy(false); } };
  const dayOn = st.todayDone ? st.n : st.n + 1;
  const tick = () => act(async () => {
    await tickRowToday(user.uid, row.id);
    doneFeel();
    const n = st.n + 1;
    if (n >= st.days) return;
    if ([3, 7, 14, 30, 50, 66].includes(n)) showSystem({ title: fill(t.rows.mileTitle, { n }), tone: "buff", lines: [t.rows.mile[n] ?? fill(t.rows.mileAny, { n, what })] });
  });
  return (
    <Frame kind="hero" contentStyle={{ padding: 14, gap: 10 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
        <Label tone={color.gold} style={{ letterSpacing: 2.5 }}>{st.broken ? t.rows.brokenTitle : st.won ? fill(t.rows.wonTitle, { n: st.days }) : fill(t.rows.dayOf, { n: Math.min(dayOn, st.days), of: st.days })}</Label>
        <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{t.rows.modes[row.mode ?? "strict"]}</Text>
      </View>
      <Text style={{ fontFamily: font.bold, fontSize: 20, lineHeight: 26, color: "#FFFFFF" }}>{what}</Text>
      <Chain chain={st.chain} color={color} />
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>
        {fill(t.rows.lines[key], { n: st.brokeAfter || st.n, best: Math.max(row.best ?? 0, st.brokeAfter), left: st.left, what, days: st.days })}
      </Text>
      {row.together ? <Together user={user} player={player} row={row} st={st} /> : null}
      {st.won ? (
        <>
          <SysButton label={fill(t.rows.claim, rowReward(st.days))} disabled={busy} onPress={() => act(async () => { await claimRow(user.uid, row.id); doneFeel(); showSystem({ title: fill(t.rows.wonTitle, { n: st.days }), tone: "buff", lines: [fill(t.rows.wonLine, { what, n: st.days }), t.rows.wonNext] }); })} />
          {ROW_LENGTHS.find((x) => x > st.days) ? (
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => act(async () => { await claimRow(user.uid, row.id); await keepGoing(user.uid, row.id); doneFeel(); })} style={{ minHeight: 44, justifyContent: "center", alignSelf: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{fill(t.rows.keepGoing, { n: ROW_LENGTHS.find((x) => x > st.days) })}</Text>
            </Pressable>
          ) : null}
        </>
      ) : st.broken ? (
        <View style={{ flexDirection: "row", gap: 8 }}>
          <SysButton label={t.rows.again} disabled={busy} onPress={() => act(() => restartRowToday(user.uid, row.id))} style={{ flex: 1 }} />
          <Pressable accessibilityRole="button" disabled={busy} onPress={() => act(() => stopRowNow(user.uid, row.id))} style={{ minHeight: 48, paddingHorizontal: 14, justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.rows.stop}</Text>
          </Pressable>
        </View>
      ) : st.todayDone ? (
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: color.purple }}>{auto ? fill(t.rows.autoDone, { what }) : t.rows.doneMark}</Text>
          {!auto ? (
            <Pressable accessibilityRole="button" disabled={busy} onPress={() => act(() => untickRowToday(user.uid, row.id))} hitSlop={8} style={{ minHeight: 40, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{t.rows.undo}</Text>
            </Pressable>
          ) : null}
        </View>
      ) : (
        <SysButton label={t.rows.didIt} disabled={busy} onPress={tick} />
      )}
    </Frame>
  );
}

// A row you do together: your friends' chains under yours, and yours sent to them when it changes.
function Together({ user, player, row, st }) {
  const { color, font } = useTheme();
  const d = useTogether(row.together);
  useEffect(() => { if (d) shareProgress(user.uid, row.together, row, player, d)?.catch(() => {}); }, [d, row, player, user.uid]);
  if (!d) return null;
  const today = todayKey();
  const others = (d.members ?? []).filter((u) => u !== user.uid).map((u) => {
    const p = d.p?.[u];
    return { u, name: d.names?.[u] ?? "Player", p, st: p?.start ? rowState(sharedRow(p), today, null) : null };
  });
  const waiting = (d.invited ?? []).filter((u) => u !== user.uid);
  if (!others.length && !waiting.length) return null;
  const line = (x) => {
    if (!x.st) return t.rows.together.noNews;
    if (x.p.won || x.st.won) return fill(t.rows.together.won, { n: x.st.days });
    if (x.st.broken) return t.rows.together.broke;
    return fill(x.st.todayDone ? t.rows.together.dayToday : t.rows.together.dayNot, { n: Math.min(x.st.todayDone ? x.st.n : x.st.n + 1, x.st.days) });
  };
  const allDone = others.length > 0 && st.todayDone && others.every((x) => x.st?.todayDone);
  return (
    <View style={{ gap: 8, paddingTop: 10, borderTopWidth: 1, borderTopColor: color.line }}>
      <Label tone={color.hi}>{t.rows.together.with}</Label>
      {others.map((x) => (
        <View key={x.u} accessible accessibilityLabel={`${x.name}: ${line(x)}`} style={{ gap: 5 }}>
          <View style={{ flexDirection: "row", alignItems: "baseline", justifyContent: "space-between", gap: 8 }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{x.name}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, color: x.st?.todayDone ? color.purple : color.muted }}>{line(x)}</Text>
          </View>
          {x.st && !x.st.broken ? <Chain chain={x.st.chain} color={color} small /> : null}
        </View>
      ))}
      {waiting.map((u) => <Text key={u} style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.rows.together.waiting, { name: d.names?.[u] ?? "Player" })}</Text>)}
      {allDone ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.purple }}>{others.length === 1 ? t.rows.together.both : t.rows.together.all}</Text> : null}
    </View>
  );
}

// A friend asks you to do a row together (on the quest board until you answer).
export function TogetherInvites({ user, player, style }) {
  const { color, font } = useTheme();
  const list = useTogetherInvites(user.uid);
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  if (!list.length) return null;
  async function join(d) {
    setBusy(d.id); setErr(null);
    try {
      await joinTogether(user.uid, player?.name ?? "Player", d.id);
      doneFeel();
      showSystem({ title: t.rows.together.joinedTitle, tone: "buff", lines: [fill(t.rows.together.joined, { days: d.days, what: rowWhat(d, skillName) })] });
    } catch (e) { setErr({ id: d.id, msg: e?.message === "rows-full" ? t.rows.together.rowsFull : t.rows.together.failed }); } finally { setBusy(null); }
  }
  return (
    <View style={[{ gap: 10 }, style]}>
      {list.map((d) => {
        const inNow = (d.members ?? []).map((u) => d.names?.[u] ?? "Player");
        return (
          <Frame key={d.id} kind="plain" contentStyle={{ padding: 14, gap: 8 }}>
            <Label tone={color.gold} style={{ letterSpacing: 2.5 }}>{t.rows.together.inviteTitle}</Label>
            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{fill(t.rows.together.invite, { name: d.names?.[d.owner] ?? "Player", days: d.days })}</Text>
            <Text style={{ fontFamily: font.bold, fontSize: 19, lineHeight: 25, color: "#FFFFFF" }}>{rowWhat(d, skillName)}</Text>
            <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>
              {[t.rows.modes[d.mode ?? "strict"], inNow.length ? fill(t.rows.together.alsoIn, { names: inNow.join(", ") }) : null].filter(Boolean).join(" · ")}
            </Text>
            {err?.id === d.id ? <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.gold }}>{err.msg}</Text> : null}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <SysButton label={t.rows.together.join} disabled={!!busy} onPress={() => join(d)} style={{ flex: 1 }} />
              <Pressable accessibilityRole="button" disabled={!!busy} onPress={() => { setBusy(d.id); declineTogether(user.uid, d.id).catch(() => {}).finally(() => setBusy(null)); }}
                style={{ minHeight: 48, paddingHorizontal: 14, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.rows.together.noThanks}</Text>
              </Pressable>
            </View>
          </Frame>
        );
      })}
    </View>
  );
}

// On the quest board: every row you're trying, won ones until they're claimed.
export function RowCards({ user, player }) {
  const today = todayKey();
  const list = (player?.rows ?? []).filter((r) => r.status === "on" || (r.status === "won" && !r.claimed));
  if (!list.length) return null;
  return (
    <View style={{ gap: 10 }}>
      {list.filter((r) => r.status === "on" && r.start <= today).map((r) => <RowCard key={r.id} user={user} player={player} row={r} />)}
    </View>
  );
}

function Chip({ on, label, sub, onPress, role = "radio" }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole={role} accessibilityState={role === "checkbox" ? { checked: on } : { selected: on }} onPress={onPress}
      style={{ minHeight: 44, paddingHorizontal: 12, paddingVertical: 8, justifyContent: "center", gap: 2, borderWidth: 1, borderColor: on ? color.accent : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.12) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
      {sub ? <Text style={{ fontFamily: font.body, fontSize: 11, lineHeight: 15, color: color.muted }}>{sub}</Text> : null}
    </Pressable>
  );
}

// Start one: what, how long, what a missed day does, when to remind you.
export function RowSheet({ user, player, onClose, initialSkill = null }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const picked = player?.profile?.picked ?? [];
  const skills = [...new Set([...(initialSkill ? [initialSkill] : []), ...SUGGEST, ...picked])].filter((s) => skillById[s]).slice(0, 14);
  const [skill, setSkill] = useState(initialSkill);
  const [text, setText] = useState("");
  const [days, setDays] = useState(21);
  const [mode, setMode] = useState("strict");
  const [remind, setRemind] = useState("19:00");
  const [busy, setBusy] = useState(false);
  const [mates, setMates] = useState([]); // friends to do it with (uids)
  const { friends } = useFriends(user.uid);
  const friendList = (friends ?? []).map((f) => ({ uid: f.uid, name: f.card?.name ?? f.name ?? "Player" }));
  const full = activeRows(player).length >= MAX_ROWS;
  const ok = !full && (skill || text.trim().length >= 2);
  const small = { fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted };
  async function start() {
    if (!ok || busy) return;
    setBusy(true);
    const item = { skill, text: skill ? "" : text, days, mode, remind };
    let together = null;
    try {
      const picked = friendList.filter((f) => mates.includes(f.uid));
      if (picked.length) together = await startTogether(user.uid, player?.name ?? "Player", item, picked);
      await startRow(user.uid, { ...item, together });
      doneFeel();
      onClose();
    } catch {
      if (together) leaveTogether(user.uid, together).catch(() => {});
      setBusy(false);
    }
  }
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <KeyboardFit>
          <View style={{ flex: 1, backgroundColor: color.bg }}>
            <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 12, maxWidth: 560, width: "100%", alignSelf: "center" }}>
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.rows.back}`}</Text>
              </Pressable>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.rows.title}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 21, color: color.text }}>{t.rows.intro}</Text>
              {full ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{fill(t.rows.full, { n: MAX_ROWS })}</Text> : null}
              <Label tone={color.hi}>{t.rows.what}</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {skills.map((s) => <Chip key={s} on={skill === s} label={skillName(s)} onPress={() => { tapFeel(); setSkill(skill === s ? null : s); }} />)}
              </View>
              <TextInput value={text} onChangeText={(v) => { setText(v.slice(0, 60)); if (v) setSkill(null); }} placeholder={t.rows.ownPh} placeholderTextColor={color.muted} accessibilityLabel={t.rows.ownPh}
                style={{ minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
              <Text style={small}>{skill ? t.rows.skillAuto : t.rows.ownTick}</Text>
              <Label tone={color.hi}>{t.rows.howLong}</Label>
              <View style={{ gap: 6 }}>
                {ROW_LENGTHS.map((n) => <Chip key={n} on={days === n} label={fill(t.rows.days, { n })} sub={t.rows.lengths[n]} onPress={() => setDays(n)} />)}
              </View>
              <Label tone={color.hi}>{t.rows.missTitle}</Label>
              <View style={{ gap: 6 }}>
                {ROW_MODES.map((m) => <Chip key={m} on={mode === m} label={t.rows.modes[m]} sub={t.rows.modeSubs[m]} onPress={() => setMode(m)} />)}
              </View>
              <Label tone={color.hi}>{t.rows.together.title}</Label>
              {friendList.length ? (
                <>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {friendList.map((f) => {
                      const on = mates.includes(f.uid);
                      return <Chip key={f.uid} role="checkbox" on={on} label={f.name} onPress={() => { tapFeel(); setMates(on ? mates.filter((x) => x !== f.uid) : mates.length < TOGETHER_MAX - 1 ? [...mates, f.uid] : mates); }} />;
                    })}
                  </View>
                  <Text style={small}>{t.rows.together.sub}</Text>
                </>
              ) : <Text style={small}>{t.rows.together.noFriends}</Text>}
              <Label tone={color.hi}>{t.rows.remindTitle}</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {["07:30", "12:30", "17:00", "19:00", "21:00", null].map((h) => <Chip key={h ?? "off"} on={remind === h} label={h ?? t.rows.noRemind} onPress={() => setRemind(h)} />)}
              </View>
              <Text style={small}>{t.rows.remindSub}</Text>
              <SysButton label={fill(mates.length ? t.rows.together.start : t.rows.start, { n: days })} disabled={!ok || busy} onPress={start} />
              <Text style={small}>{t.rows.science}</Text>
            </ScrollView>
          </View>
        </KeyboardFit>
      </SwipeBack>
    </Modal>
  );
}
