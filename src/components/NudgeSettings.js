// App blocking › WHEN YOU'RE DISTRACTED: the settings of the distraction nudges (game/nudge.js, lib/nudge.js).
// Off by default. Nothing gets blocked: after a while on the apps you pick, one notification with something
// better to do. You choose the apps, when, how often and what it may suggest; "Show me" opens what a nudge opens.
import { useState } from "react";
import { Platform, Pressable, Text, View } from "react-native";
import { Frame, Label } from "./sys";
import Instead from "./Instead";
import { PickerSheet, RNDA, authorize, authorized, listSel, pickSize, savePickCounts, screenTimeAvailable } from "../lib/blocking";
import { NUDGE_SEL, nudgeStatus, nudgeSyncNow, saveNudge, sendTestNudge } from "../lib/nudge";
import { askNotifyPermission } from "../lib/notify";
import { EVERYS, FIRSTS, KINDS, MAXES, kindsOf, nudgeEvents, nudgeSettings, nudgeWindow } from "../game/nudge";
import { selOf } from "../game/blocking";
import { dayTimes } from "../game/profile";
import { doneFeel, tapFeel } from "../lib/haptics";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const hhmm = (c) => `${String(c.hour).padStart(2, "0")}:${String(c.minute).padStart(2, "0")}`;
const safe = (f, d) => { try { return f(); } catch { return d; } };

const FrameBox = ({ children }) => <Frame cut={12} contentStyle={{ padding: 16, gap: 8 }}>{children}</Frame>;
const BareBox = ({ children }) => <View style={{ gap: 8 }}>{children}</View>;
// bare: inside a foldable part (App blocking), so no frame and no title of its own.
export default function NudgeSettings({ user, player, bare = false }) {
  const { color, font } = useTheme();
  const W = t.instead;
  const s = nudgeSettings(player?.blocking);
  const native = Platform.OS === "ios" && screenTimeAvailable();
  const [picker, setPicker] = useState(false);
  const [, bump] = useState(0);
  const [msg, setMsg] = useState(null);
  const [tryIt, setTryIt] = useState(false);
  const [busy, setBusy] = useState(false);
  const kinds = kindsOf(player, s);
  const apps = native ? pickSize(NUDGE_SEL) : 0;
  const win = nudgeWindow(dayTimes(player?.profile));
  const marks = nudgeEvents(s);
  const st = native ? nudgeStatus() : { ready: false };
  const save = (patch) => saveNudge(user.uid, player, patch).catch(() => setMsg(W.failed));

  const Chip = ({ on, label, onPress, disabled }) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on, disabled: !!disabled }} onPress={() => { tapFeel(); onPress(); }} disabled={disabled}
      style={{ minHeight: 36, paddingHorizontal: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent", opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
    </Pressable>
  );
  const Small = ({ children, tone }) => <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: tone ?? color.muted }}>{children}</Text>;
  const Head = ({ children }) => <Text style={{ fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 1.5, color: color.muted, marginTop: 4 }}>{children}</Text>;
  const Link = ({ label, onPress }) => (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{label}</Text>
    </Pressable>
  );

  async function turn(on) {
    if (busy) return;
    setBusy(true);
    setMsg(null);
    try {
      if (on && native && !authorized()) await authorize();
      if (on) await askNotifyPermission().catch(() => {});
      await saveNudge(user.uid, player, { on, ...(on ? { at: Date.now() } : {}) });
      doneFeel();
      if (on && native && !pickSize(NUDGE_SEL)) setPicker(true);
    } catch { setMsg(W.failed); } finally { setBusy(false); }
  }
  const toggleKind = (k) => {
    const next = kinds.includes(k) ? kinds.filter((x) => x !== k) : [...kinds, k];
    if (!next.length) { setMsg(W.keepOne); return; }
    setMsg(null);
    save({ kinds: KINDS.filter((x) => next.includes(x)) });
  };
  // The same apps as a blocking rule or a saved list: copied on the phone (Screen Time's own set maths).
  const copyFrom = (sel, name) => {
    const m = RNDA();
    const meta = m ? safe(() => m.union({ activitySelectionId: sel }, { activitySelectionId: sel }, { persistAsActivitySelectionId: NUDGE_SEL }), null) : null;
    if (meta) { savePickCounts(NUDGE_SEL, meta); bump((x) => x + 1); setMsg(fill(W.copied, { name })); nudgeSyncNow(user.uid, player)?.catch?.(() => {}); }
    else setMsg(W.copyFailed);
  };
  const sources = native ? [
    ...(player?.blocking?.rules ?? []).filter((r) => r.apps === "pick" && pickSize(selOf(r.id)) > 0).map((r) => ({ sel: selOf(r.id), name: r.name || t.blocking.kinds[r.kind] })),
    ...(player?.blocking?.lists ?? []).filter((l) => pickSize(listSel(l.id)) > 0).map((l) => ({ sel: listSel(l.id), name: l.name })),
  ].slice(0, 6) : [];

  const Box = bare ? BareBox : FrameBox;
  const status = !native ? W.status.web
    : !st.authorized ? W.status.allow
    : !s.on ? W.status.off
    : !apps ? W.status.noApps
    : st.error ? fill(W.status.error, { e: st.error })
    : st.running ? fill(W.status.on, { from: hhmm(win.start), to: hhmm(win.end), marks: marks.map((m) => `${m}`).join(", ") })
    : W.status.starting;

  return (
    <Box>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        {bare ? <View style={{ flex: 1 }}><Small>{W.sub}</Small></View> : <Label tone={color.hi} style={{ flex: 1 }}>{W.title}</Label>}
        <Chip on={s.on} label={s.on ? W.on : W.off} disabled={busy} onPress={() => turn(!s.on)} />
      </View>
      {bare ? null : <Small>{W.sub}</Small>}
      {s.on ? (
        <>
          <Head>{W.appsHead}</Head>
          {native ? <Link label={apps ? `${fill(t.blocking.picked, { n: apps })} · ${t.blocking.pick}` : W.pickApps} onPress={() => setPicker(true)} /> : <Small>{t.blocking.pickOnPhone}</Small>}
          {sources.length ? (
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {sources.map((x) => <Chip key={x.sel} label={fill(W.sameAs, { name: x.name })} onPress={() => copyFrom(x.sel, x.name)} />)}
            </View>
          ) : null}
          <Head>{W.firstHead}</Head>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {FIRSTS.map((m) => <Chip key={m} on={s.first === m} label={`${m} min`} onPress={() => save({ first: m })} />)}
          </View>
          <Head>{W.everyHead}</Head>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {EVERYS.map((m) => <Chip key={m} on={s.every === m} label={`${m} min`} onPress={() => save({ every: m })} />)}
          </View>
          <Head>{W.maxHead}</Head>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {MAXES.map((n) => <Chip key={n} on={s.max === n} label={String(n)} onPress={() => save({ max: n })} />)}
          </View>
          <Small>{fill(W.marksLine, { marks: marks.join(", "), from: hhmm(win.start), to: hhmm(win.end) })}</Small>
          <Head>{W.kindsHead}</Head>
          <Small>{s.kinds ? W.kindsOwn : W.kindsAuto}</Small>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {KINDS.map((k) => <Chip key={k} on={kinds.includes(k)} label={`${kinds.includes(k) ? "✓ " : ""}${W.kinds[k]}`} onPress={() => toggleKind(k)} />)}
          </View>
          <Head>{W.soundHead}</Head>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            <Chip on={!s.sound} label={W.soundOff} onPress={() => save({ sound: false })} />
            <Chip on={s.sound} label={W.soundOn} onPress={() => save({ sound: true })} />
          </View>
        </>
      ) : null}
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16, marginTop: 4 }}>
        <Link label={W.showMe} onPress={() => setTryIt(true)} />
        {Platform.OS !== "web" ? <Link label={W.testNote} onPress={() => sendTestNudge(user.uid, player).then((ok) => setMsg(ok ? W.testSent : W.failed)).catch(() => setMsg(W.failed))} /> : null}
      </View>
      <Small tone={st.error ? color.gold : undefined}>{status}</Small>
      {s.on ? <Small>{W.honest}</Small> : null}
      {msg ? <Small tone={color.gold}>{msg}</Small> : null}
      {picker ? (
        <PickerSheet familyActivitySelectionId={NUDGE_SEL} includeEntireCategory
          onSelectionChange={(e) => { savePickCounts(NUDGE_SEL, e.nativeEvent); bump((x) => x + 1); }}
          onDismissRequest={() => { setPicker(false); bump((x) => x + 1); nudgeSyncNow(user.uid, player)?.catch?.(() => {}); }} />
      ) : null}
      {tryIt ? <Instead user={user} player={player} data={null} onClose={() => setTryIt(false)} /> : null}
    </Box>
  );
}
