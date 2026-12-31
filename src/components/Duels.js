// Competition mode (tug of war) on the Friends tab, plus a notice on the quest screen when it's your move.
// Rules: game/duel.js. Writes: lib/duel.js. The camera counts reps (RepCamera); lock-in duels lock the phone.
import { useEffect, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Circle, Line, Path, Rect } from "react-native-svg";
import NumberField from "./NumberField";
import RepCamera from "./RepCamera";
import SwipeBack from "./SwipeBack";
import { Frame, Glow, Label, SysButton } from "./sys";
import { acceptInvite, cancelDuel, claimDuel, createDuel, declineInvite, giveUpTurn, lockInTurn, repsTurn, saveCamMax, settleDuel, useDuels } from "../lib/duel";
import { cameraCounts } from "../lib/repCamera";
import { showSystem } from "../lib/popup";
import { doneFeel } from "../lib/haptics";
import { ANSWER_HOURS, ATTEMPT_MIN, CAP, DUEL_KINDS, PULLS, duelMax, fmtPct, needed, opponent, repsNeeded, ropeFor } from "../game/duel";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
// A challenge whose kind isn't picked yet shows as "Challenge" until the friend picks.
const kindOf = (d) => (d.kind === "lockin" ? "lockin" : d.kind ? d.ex : "pick");
const what = (d) => t.duel.kinds[kindOf(d)];

function hoursLeft(ms) {
  if (!ms) return "";
  const m = Math.max(0, Math.round((ms - Date.now()) / 60000));
  return m >= 120 ? fill(t.duel.hLeft, { n: Math.floor(m / 60) }) : fill(t.duel.mLeft, { n: m });
}

// What I need this turn, in plain words: "42 push-ups (105%)" or "35 min".
export function needText(d, me) {
  const { need, first } = needed(d);
  if (d.kind === "lockin") return first ? fill(t.duel.firstLock, { n: need }) : fill(t.duel.needMin, { n: need });
  if (first) return t.duel.firstReps;
  return fill(t.duel.needReps, { n: repsNeeded(need, d.max?.[me]), what: t.duel.words[d.ex], pct: fmtPct(need) });
}

// The rope: a knot that moves to whoever is pulling ahead. Ends = the pulls needed to win.
function Rope({ d, me }) {
  const { color, font } = useTheme();
  const pos = ropeFor(d, me); // + = towards me
  const W = 300;
  const x = W / 2 + (pos / d.pulls) * (W / 2 - 24);
  return (
    <View style={{ gap: 4 }}>
      <Svg width="100%" height={46} viewBox={`0 0 ${W} 46`}>
        <Rect x={0} y={8} width={6} height={30} fill={color.accent} />
        <Rect x={W - 6} y={8} width={6} height={30} fill={color.dangerSoft ?? "#F07070"} />
        <Line x1={10} y1={23} x2={W - 10} y2={23} stroke="#C9B48A" strokeWidth={3} strokeDasharray="6 3" />
        <Line x1={W / 2} y1={10} x2={W / 2} y2={36} stroke={color.muted} strokeWidth={1} />
        <Circle cx={x} cy={23} r={9} fill="#FFFFFF" />
        <Path d={`M${x - 4} 23h8`} stroke={color.bg} strokeWidth={2} />
      </Svg>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{fill(t.duel.youPulls, { n: d.rope?.[me] ?? 0 })}</Text>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.muted }}>{fill(t.duel.toWin, { n: d.pulls })}</Text>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.dangerSoft ?? "#F07070" }}>{fill(t.duel.themPulls, { name: d.names?.[opponent(d, me)] ?? "", n: d.rope?.[opponent(d, me)] ?? 0 })}</Text>
      </View>
    </View>
  );
}

function statusLine(d, me) {
  const them = d.names?.[opponent(d, me)] ?? "";
  if (d.status === "invited" && !d.kind) return d.b === me ? fill(t.duel.invitedPick, { name: them }) : fill(t.duel.waitingPick, { name: them });
  if (d.status === "invited") return d.b === me ? fill(t.duel.invitedYou, { name: them }) : fill(t.duel.waitingAccept, { name: them });
  if (d.status === "declined") return fill(t.duel.declined, { name: them });
  if (d.status === "done") return d.winner === me ? t.duel.youWon : d.winner ? fill(t.duel.theyWon, { name: them }) : t.duel.draw;
  return d.turn === me ? fill(t.duel.yourTurn, { need: needText(d, me), left: hoursLeft(d.dueMs) }) : fill(t.duel.theirTurn, { name: them, left: hoursLeft(d.dueMs) });
}

// Max test with the camera: the first set is your max (only ever goes up).
function useMaxTest(user, player) {
  const [ex, setEx] = useState(null);
  const node = ex ? (
    <RepCamera ex={ex} mode="max" title={fill(t.duel.maxTitle, { what: t.duel.kinds[ex] })} onClose={() => setEx(null)}
      onDone={async (r) => {
        const better = await saveCamMax(user.uid, player, ex, r.reps).catch(() => false);
        showSystem({ title: t.duel.maxSaved, lines: [fill(t.duel.maxLine, { n: r.reps, what: t.duel.words[ex] }), ...(better ? [] : [fill(t.duel.maxKept, { n: duelMax(player, ex) ?? 0 })])], tone: "buff" });
        setEx(null);
      }} />
  ) : null;
  return [setEx, node];
}

export function DuelPage({ user, player, duel: d, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const me = user.uid;
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [cam, setCam] = useState(false);
  const [result, setResult] = useState(null); // camera result waiting for "submit"
  const [lockMin, setLockMin] = useState(null);
  const [choice, setChoice] = useState(null); // what the invited friend picks (a challenge still to be picked)
  const [testMax, maxNode] = useMaxTest(user, player);
  const mine = d.turn === me && d.status === "active";
  const { need } = needed(d);
  const errors = { "no-max": t.duel.noMax, pick: t.duel.pick, "no-blocking": t.duel.noBlocking, "not-your-turn": t.duel.notYourTurn, "too-late": t.duel.tooLate, full: t.blocking.full };

  useEffect(() => { settleDuel(d.id).catch(() => {}); }, [d.id]);
  const claimedMe = !!d.claimed?.[me];
  useEffect(() => {
    if (d.status === "done" && !claimedMe) {
      claimDuel(me, d.id).then((r) => { if (r) { doneFeel(); showSystem({ title: r.won ? t.duel.wonTitle : t.duel.overTitle, lines: [fill(t.duel.reward, { c: r.coins, x: r.xp })], tone: r.won ? "buff" : undefined }); } }).catch(() => {});
    }
  }, [d.status, claimedMe, d.id, me]);

  async function run(fn) {
    setBusy(true); setMsg(null);
    try { await fn(); doneFeel(); } catch (e) { setMsg(errors[e?.message] ?? t.duel.failed); } finally { setBusy(false); }
  }

  const myMax = d.kind === "reps" ? duelMax(player, d.ex) : null;
  // The challenger of a picked duel has no max in it yet: their own counts until their first turn locks it in.
  const max = d.kind === "reps" ? d.max?.[me] ?? myMax : null;
  const choiceMax = choice && choice !== "lockin" ? duelMax(player, choice) : null;
  const Chip = ({ on, label, onPress }) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
    </Pressable>
  );
  const text = { fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text };
  const muted = { fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted };

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <Glow height={300} at={0.2} />
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{`‹ ${t.windDown.back}`}</Text>
            </Pressable>
            <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: "#FFFFFF" }}>{fill(t.duel.vs, { what: what(d), name: d.names?.[opponent(d, me)] ?? "" })}</Text>
            {d.status !== "invited" && d.status !== "declined" ? <Rope d={d} me={me} /> : null}
            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 15, lineHeight: 21, color: mine ? "#FFFFFF" : color.text }}>{statusLine(d, me)}</Text>
              {d.kind === "reps" && max ? <Text style={muted}>{fill(t.duel.maxes, { me: max, them: d.max?.[opponent(d, me)] ?? "?", what: t.duel.words[d.ex] })}</Text> : null}
              {d.status === "active" && d.bar != null ? <Text style={muted}>{fill(t.duel.bar, { v: d.kind === "lockin" ? `${d.bar} min` : fmtPct(d.bar), cap: d.kind === "lockin" ? `${CAP.lockin} min` : `${CAP.reps}%` })}</Text> : null}

              {d.status === "invited" && d.b === me && !d.kind ? (
                <>
                  <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.muted }}>{t.duel.youPick}</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {DUEL_KINDS.map((k) => <Chip key={k} on={choice === k} label={t.duel.kinds[k]} onPress={() => setChoice(k)} />)}
                  </View>
                  {choice === "lockin" ? <Text style={muted}>{t.duel.lockinAbout}</Text> : null}
                  {choice && choice !== "lockin" ? (
                    choiceMax ? <Text style={muted}>{fill(t.duel.yourMax, { n: choiceMax, what: t.duel.words[choice] })}</Text> : (
                      <>
                        <Text style={{ ...text, color: color.gold }}>{fill(t.duel.needMaxFirst, { what: t.duel.words[choice] })}</Text>
                        <SysButton label={t.duel.testMax} disabled={!cameraCounts()} onPress={() => testMax(choice)} />
                      </>
                    )
                  ) : null}
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <SysButton label={choice ? t.duel.accept : t.duel.pickFirst} disabled={busy || !choice || (choice !== "lockin" && !choiceMax)}
                      onPress={() => run(() => acceptInvite(me, d.id, player, choice))} style={{ flex: 1 }} />
                    <SysButton label={t.duel.decline} tone={color.line} disabled={busy} onPress={() => run(() => declineInvite(me, d.id))} style={{ flex: 1 }} />
                  </View>
                </>
              ) : null}
              {d.status === "invited" && d.b === me && d.kind ? (
                myMax || d.kind === "lockin" ? (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <SysButton label={t.duel.accept} disabled={busy} onPress={() => run(() => acceptInvite(me, d.id, player))} style={{ flex: 1 }} />
                    <SysButton label={t.duel.decline} tone={color.line} disabled={busy} onPress={() => run(() => declineInvite(me, d.id))} style={{ flex: 1 }} />
                  </View>
                ) : (
                  <>
                    <Text style={text}>{fill(t.duel.needMaxFirst, { what: t.duel.words[d.ex] })}</Text>
                    <SysButton label={t.duel.testMax} onPress={() => testMax(d.ex)} />
                    <SysButton label={t.duel.decline} tone={color.line} disabled={busy} onPress={() => run(() => declineInvite(me, d.id))} />
                  </>
                )
              ) : null}
              {(d.status === "invited" && d.a === me) || d.status === "declined" ? <SysButton label={t.duel.cancel} tone={color.line} onPress={() => cancelDuel(d.id).then(onClose).catch(() => {})} /> : null}

              {mine && d.kind === "reps" && !max ? (
                <>
                  <Text style={{ ...text, color: color.gold }}>{fill(t.duel.needMaxFirst, { what: t.duel.words[d.ex] })}</Text>
                  <SysButton label={t.duel.testMax} disabled={!cameraCounts()} onPress={() => testMax(d.ex)} />
                </>
              ) : null}
              {mine && d.kind === "reps" && max ? (
                result ? (
                  <>
                    <Text style={text}>{fill(t.duel.submitQ, { n: result.reps, what: t.duel.words[d.ex], pct: fmtPct((result.reps / max) * 100), sets: result.sets.join(" + ") })}</Text>
                    <View style={{ flexDirection: "row", gap: 10 }}>
                      <SysButton label={t.duel.submit} disabled={busy} onPress={() => run(async () => { await repsTurn(me, d.id, result.reps, result.sets, player); await saveCamMax(me, player, d.ex, result.best); setResult(null); })} style={{ flex: 1 }} />
                      <SysButton label={t.duel.retry} tone={color.line} onPress={() => { setResult(null); setCam(true); }} style={{ flex: 1 }} />
                    </View>
                  </>
                ) : (
                  <>
                    <Text style={muted}>{fill(t.duel.attemptRules, { n: ATTEMPT_MIN })}</Text>
                    <SysButton label={cameraCounts() ? t.duel.goCamera : t.duel.needPhone} disabled={!cameraCounts()} onPress={() => setCam(true)} />
                  </>
                )
              ) : null}
              {mine && d.kind === "lockin" ? (
                <>
                  <NumberField label={t.duel.lockFor} value={lockMin ?? need} unit="min" min={need} max={CAP.lockin} onCommit={setLockMin} />
                  <Text style={muted}>{t.duel.lockRules}</Text>
                  <SysButton label={fill(t.duel.lockGo, { n: lockMin ?? need })} disabled={busy} onPress={() => run(() => lockInTurn(me, player, d.id, lockMin ?? need))} />
                </>
              ) : null}
              {mine && d.bar != null ? (
                <Pressable accessibilityRole="button" onPress={() => run(() => giveUpTurn(me, d.id))} style={{ minHeight: 40, justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyMedium, fontSize: 12, color: color.muted }}>{t.duel.giveUp}</Text>
                </Pressable>
              ) : null}
              {msg ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{msg}</Text> : null}
            </Frame>

            {(d.turns ?? []).length ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 6 }}>
                <Label tone={color.hi}>{t.duel.history}</Label>
                {[...d.turns].reverse().map((x, i) => (
                  <Text key={i} style={{ ...text, color: x.by === me ? color.text : color.muted }}>
                    {fill(t.duel.turnLine, {
                      r: x.round, name: x.by === me ? t.duel.you : d.names?.[x.by] ?? "",
                      v: x.result === "timeout" ? t.duel.timedOut : x.result === "gaveup" ? t.duel.gaveUp : d.kind === "lockin" ? `${x.value} min` : `${x.value} (${fmtPct(x.pct)})`,
                      res: t.duel.results[x.result] ?? "",
                    })}
                  </Text>
                ))}
              </Frame>
            ) : null}
            <Text style={muted}>{t.duel.howItWorks}</Text>
          </ScrollView>
        </View>
      </SwipeBack>
      {cam ? (
        <RepCamera ex={d.ex} mode="attempt" limitSec={ATTEMPT_MIN * 60} target={needed(d).first ? null : repsNeeded(need, max)}
          title={fill(t.duel.camTitle, { name: d.names?.[opponent(d, me)] ?? "" })} onClose={() => setCam(false)}
          onDone={(r) => { setCam(false); if (r.reps > 0) setResult(r); }} />
      ) : null}
      {maxNode}
    </Modal>
  );
}

function NewDuel({ user, player, friends, initial = null, onClose }) {
  const { color, font } = useTheme();
  const [friend, setFriend] = useState(initial);
  const [answerH, setAnswerH] = useState(24);
  const [pulls, setPulls] = useState(3);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const Chip = ({ on, label, onPress }) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ minHeight: 38, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{label}</Text>
    </Pressable>
  );
  async function send() {
    setBusy(true); setMsg(null);
    try {
      await createDuel(user.uid, player.name, { uid: friend.uid, name: friend.card?.name ?? friend.name }, { answerH, pulls });
      doneFeel(); onClose();
    } catch { setMsg(t.duel.failed); } finally { setBusy(false); }
  }
  return (
    <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
      <Label tone={color.hi}>{t.duel.newTitle}</Label>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.muted }}>{t.duel.pickFriend}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {friends.length ? friends.map((f) => <Chip key={f.uid} on={friend?.uid === f.uid} label={f.card?.name ?? f.name ?? "?"} onPress={() => setFriend(f)} />)
          : <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{t.duel.noFriends}</Text>}
      </View>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.duel.theyPick}</Text>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.muted }}>{t.duel.answerIn}</Text>
      <View style={{ flexDirection: "row", gap: 6 }}>{ANSWER_HOURS.map((h) => <Chip key={h} on={answerH === h} label={t.duel.hours[h]} onPress={() => setAnswerH(h)} />)}</View>
      <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.muted }}>{t.duel.firstTo}</Text>
      <View style={{ flexDirection: "row", gap: 6 }}>{PULLS.map((n) => <Chip key={n} on={pulls === n} label={String(n)} onPress={() => setPulls(n)} />)}</View>
      <View style={{ flexDirection: "row", gap: 10 }}>
        <SysButton label={t.duel.send} disabled={busy || !friend} onPress={send} style={{ flex: 1 }} />
        <SysButton label={t.duel.cancel} tone={color.line} onPress={onClose} style={{ flex: 1 }} />
      </View>
      {msg ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{msg}</Text> : null}
    </Frame>
  );
}

// Friends tab: your duels and "New challenge".
export default function DuelsSection({ user, player, friends, preset = null, onPreset }) {
  const { color, font } = useTheme();
  const { duels, error } = useDuels(user.uid);
  const [open, setOpen] = useState(null);
  const [adding, setAdding] = useState(false); // false | true | a friend to challenge
  useEffect(() => { if (preset) { setAdding(preset); onPreset?.(); } }, [preset, onPreset]);
  const list = (duels ?? []).filter((d) => d.status !== "declined" || d.a === user.uid);
  const current = open ? (duels ?? []).find((d) => d.id === open) : null;
  return (
    <View style={{ gap: 10, paddingHorizontal: 14, marginTop: 14 }}>
      <Label tone={color.hi}>{t.duel.section}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.duel.sectionSub}</Text>
      {error ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.gold }}>{t.duel.rulesMissing}</Text> : null}
      {list.slice(0, 8).map((d) => {
        const mine = (d.status === "active" && d.turn === user.uid) || (d.status === "invited" && d.b === user.uid);
        return (
          <Pressable key={d.id} accessibilityRole="button" onPress={() => setOpen(d.id)}>
            <Frame cut={10} tone={mine ? color.frame : undefined} contentStyle={{ padding: 12, gap: 4 }}>
              <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{fill(t.duel.vs, { what: what(d), name: d.names?.[opponent(d, user.uid)] ?? "" })}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: mine ? color.accent : color.muted }}>{statusLine(d, user.uid)}</Text>
            </Frame>
          </Pressable>
        );
      })}
      {adding ? <NewDuel key={adding?.uid ?? "new"} user={user} player={player} friends={friends} initial={adding?.uid ? adding : null} onClose={() => setAdding(false)} /> : <SysButton label={t.duel.new} onPress={() => setAdding(true)} />}
      {current ? <DuelPage user={user} player={player} duel={current} onClose={() => setOpen(null)} /> : null}
    </View>
  );
}

// Quest screen: one line when a friend is waiting on you.
export function DuelNotice({ user, player }) {
  const { color, font } = useTheme();
  const { duels } = useDuels(user?.uid);
  const [open, setOpen] = useState(null);
  const mine = (duels ?? []).filter((d) => (d.status === "active" && d.turn === user.uid) || (d.status === "invited" && d.b === user.uid));
  const current = open ? (duels ?? []).find((d) => d.id === open) : null;
  if (!mine.length && !current) return null;
  return (
    <>
      {mine.slice(0, 2).map((d) => (
        <Pressable key={d.id} accessibilityRole="button" onPress={() => setOpen(d.id)}>
          <Frame cut={10} tone={color.frame} contentStyle={{ padding: 12, gap: 2 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 2, color: color.hi }}>{t.duel.notice}</Text>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, lineHeight: 20, color: "#FFFFFF" }}>{statusLine(d, user.uid)}</Text>
          </Frame>
        </Pressable>
      ))}
      {current ? <DuelPage user={user} player={player} duel={current} onClose={() => setOpen(null)} /> : null}
    </>
  );
}
