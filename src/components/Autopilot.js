// Autopilot (game/autopilot.js, lib/autopilot.js): the interview that sets it up (one question a screen, starting from
// what the System knows), the contract you hold to sign, and while it runs the page with today's plan, your apps, the
// record and the way out your level allows. Also the line in the MAIN QUESTS card and the Settings row.
import { useMemo, useRef, useState } from "react";
import { Animated, Easing, Modal, Platform, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import { Frame, Label, SysButton, alpha } from "./sys";
import { askStop, startAutopilot, stopAutopilot } from "../lib/autopilot";
import { ALLOWED_SEL, PickerSheet, authorize, authorized, pickSize, savePickCounts, screenTimeAvailable } from "../lib/blocking";
import { getQuest } from "../lib/day";
import { showSystem } from "../lib/popup";
import { doneFeel, lockFeel, tapFeel } from "../lib/haptics";
import {
  AFTER, AP_DAYS, BAD, BEFORE, EVENING, FREE_STARTS, LEVELS, LOCKED_MAX_DAYS, MAX_WORK, SCHOOL_STARTS, STRICT, STRICT_RULES, TRAIN, WAYS, WEEKEND, WHY,
  apDayN, apExitPrice, apOn, apRecord, apRun, apSettings, apStop, apTimes, apWorkDay, canStartToday, cleanPlan, defaultAnswers, gateEnd, isAp,
  stepMin, stepOk, stepsFor, suggestWork, trainingSkills, withStrict, workChoices, workName, workTotal,
} from "../game/autopilot";
import { newRuleId, selOf } from "../game/blocking";
import { committed } from "../game/commit";
import { partProgress } from "../game/dayCheck";
import { skillById } from "../game/guild";
import { isHard } from "../game/hard";
import { boardKey } from "../game/penalty";
import { dayTimes } from "../game/profile";
import { todayKey } from "../game/quests";
import { hhmm } from "../game/schedule";
import { addDays } from "../game/streak";
import { useTheme } from "../theme";
import { t } from "../i18n";

const W = () => t.autopilot;
const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
export const dur = (min) => {
  const m = Math.round(min);
  if (m < 60) return fill(W().mins, { m });
  return m % 60 ? fill(W().hoursMins, { h: Math.floor(m / 60), m: m % 60 }) : fill(W().hours, { h: m / 60 });
};
const dateText = (key) => new Date(`${key}T12:00:00`).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
const listText = (items) => (items.length < 2 ? items.join("") : `${items.slice(0, -1).join(", ")} ${t.config?.and?.trim?.() ?? "and"} ${items[items.length - 1]}`);
const native = () => Platform.OS === "ios" && screenTimeAvailable();

// ---------- Small pieces ----------

function Option({ title, sub, on, onPress, multi, disabled }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole={multi ? "checkbox" : "radio"} accessibilityState={{ checked: !!on, disabled: !!disabled }} disabled={disabled}
      onPress={() => { tapFeel(); onPress(); }}
      style={({ pressed }) => ({ minHeight: 56, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderWidth: 1,
        borderColor: on ? color.frame : "rgba(159,203,255,0.22)", backgroundColor: on ? "rgba(70,140,255,0.16)" : pressed ? "rgba(159,203,255,0.08)" : "transparent", opacity: disabled ? 0.45 : 1 })}>
      <View style={{ width: 18, height: 18, borderWidth: 1.5, borderColor: on ? color.frame : color.muted, borderRadius: multi ? 2 : 9, alignItems: "center", justifyContent: "center" }}>
        {on ? <View style={{ width: 8, height: 8, backgroundColor: "#FFFFFF", borderRadius: multi ? 1 : 4 }} /> : null}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 15, lineHeight: 20, color: "#FFFFFF" }}>{title}</Text>
        {sub ? <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{sub}</Text> : null}
      </View>
    </Pressable>
  );
}

function Chips({ list, on, pick, label }) {
  const { color, font } = useTheme();
  return (
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
      {list.map((k) => {
        const sel = on === k;
        return (
          <Pressable key={String(k)} accessibilityRole="radio" accessibilityState={{ selected: sel }} onPress={() => { tapFeel(); pick(k); }}
            style={{ minHeight: 44, minWidth: 56, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: sel ? color.frame : "rgba(159,203,255,0.25)", backgroundColor: sel ? "rgba(70,140,255,0.2)" : "transparent" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: sel ? "#FFFFFF" : color.text }}>{label(k)}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

function Small({ children, tone }) {
  const { color, font } = useTheme();
  return <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: tone ?? color.muted }}>{children}</Text>;
}

// Hold to sign: fills over 1.2 seconds, a heavy tap when it locks.
function Hold({ label, onDone, disabled }) {
  const { color, font } = useTheme();
  const p = useRef(new Animated.Value(0)).current;
  const anim = useRef(null);
  const start = () => {
    if (disabled) return;
    tapFeel();
    anim.current = Animated.timing(p, { toValue: 1, duration: 1200, easing: Easing.linear, useNativeDriver: false });
    anim.current.start(({ finished }) => { if (finished) { lockFeel(); onDone(); } p.setValue(0); });
  };
  const stop = () => { anim.current?.stop(); Animated.timing(p, { toValue: 0, duration: 150, useNativeDriver: false }).start(); };
  return (
    <Pressable accessibilityRole="button" accessibilityHint={W().holdHint} accessibilityState={{ disabled: !!disabled }} onPressIn={start} onPressOut={stop}
      style={{ minHeight: 58, justifyContent: "center", alignItems: "center", borderWidth: 1.5, borderColor: color.frame, overflow: "hidden", opacity: disabled ? 0.5 : 1, backgroundColor: "rgba(16,30,60,0.9)" }}>
      <Animated.View style={{ position: "absolute", left: 0, top: 0, bottom: 0, backgroundColor: alpha(color.purple, 0.45), width: p.interpolate({ inputRange: [0, 1], outputRange: ["0%", "100%"] }) }} />
      <Text style={{ fontFamily: font.bold, fontSize: 14, letterSpacing: 3, color: "#FFFFFF" }}>{label}</Text>
    </Pressable>
  );
}

// The page frame both views share.
function Page({ onClose, children, right }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 40, paddingHorizontal: 16, gap: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", paddingRight: 12 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${W().back}`}</Text>
              </Pressable>
              {right ?? null}
            </View>
            {children}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}

// What you agree to, line by line (the sign step and the running page show the same).
export function contractLines(plan, player, start, end) {
  const w = W();
  const S = STRICT_RULES[plan.strict] ?? STRICT_RULES.firm;
  const { bed } = dayTimes(player?.profile);
  const out = [];
  out.push(fill(w.c.days, { n: plan.days, from: dateText(start), to: dateText(end) }));
  out.push(fill(w.c.work, { list: listText(plan.work.map((x) => `${workName(x.id, w)} ${dur(x.min)}`)), t: dur(workTotal(plan.work)) }));
  out.push(`${w.c.weekend[plan.weekend]} ${fill(w.c.times, { school: hhmm(plan.startSchool), free: hhmm(plan.startFree) })}`);
  out.push(w.c.sealed[plan.apps]);
  if (plan.strict !== "locked") {
    out.push(w.c.before[plan.before]);
    const ways = plan.ways.map((k) => w.c.wayNames[k]);
    out.push(ways.length ? fill(w.c.ways, { list: listText(ways) }) : w.c.waysNone);
  } else out.push(w.c.waysNone);
  const end2 = gateEnd(plan, player?.profile);
  out.push(plan.after === "evening" ? fill(w.c.after.evening, { time: hhmm(plan.evening ? end2 : (bed < 6 ? 24 : bed)) }) : fill(w.c.after.amount, { n: plan.after }));
  if (plan.evening) out.push(fill(w.c.evening, { time: hhmm(end2) }));
  out.push(fill(w.c.stop[S.stop], { n: apExitPrice({ start, end, days: plan.days }, todayKey()) }));
  if (w.c.loosen[plan.strict]) out.push(w.c.loosen[plan.strict]);
  out.push(fill(w.c.bad, { what: w.bad[plan.bad].toLowerCase() }));
  return out;
}

// ---------- The interview ----------

export function AutopilotSetup({ user, player, onClose }) {
  const { color, font } = useTheme();
  const w = W();
  const [a, setA] = useState(() => defaultAnswers(player));
  const [touched, setTouched] = useState(false); // work changed by hand: level and reasons stop re-suggesting it
  const [i, setI] = useState(0);
  const [when, setWhen] = useState("tomorrow");
  const [ids] = useState(() => ({ gate: newRuleId(), night: newRuleId() }));
  const [picker, setPicker] = useState(null);
  const [, bump] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState(null);
  const steps = stepsFor(a);
  const step = steps[Math.min(i, steps.length - 1)];
  const at = steps.indexOf(step);
  const plan = cleanPlan(a, player);
  const phone = native();
  const allowedOk = phone && authorized();
  const gateSel = selOf(ids.gate);
  const picked = phone ? pickSize(gateSel) : 0;
  const okToday = canStartToday(plan, player.profile);
  const set = (patch) => setA((x) => {
    const n = { ...x, ...patch };
    if (!touched && ("level" in patch || "why" in patch)) n.work = suggestWork(n.why, n.level, player);
    return n;
  });
  const okStep = stepOk(step, a) && !(step === "apps" && a.apps === "pick" && phone && !picked);
  const next = () => { tapFeel(); setErr(null); setI(Math.min(steps.length - 1, at + 1)); };
  const back = () => { if (at <= 0) onClose(); else { setErr(null); setI(at - 1); } };

  async function sign() {
    if (busy) return;
    setBusy(true); setErr(null);
    try {
      const r = await startAutopilot(user.uid, a, when === "today" && okToday ? "today" : "tomorrow", ids);
      doneFeel();
      showSystem({ title: w.title, lines: [fill(w.started, { when: r.today ? w.startedToday : w.startedTomorrow })], tone: "buff" });
      onClose();
    } catch (e) {
      setErr(e?.message === "slots" ? fill(w.errors.slots, { n: e.n ?? "" }) : e?.message === "running" ? w.errors.running : w.errors.failed);
      setBusy(false);
    }
  }

  const q = w.q[step];
  const work = a.work ?? [];
  const choices = workChoices(player).filter((id) => !work.some((x) => x.id === id));
  const kept = step === "sign" ? apSettings(player.blocking, plan, { hard: isHard(player) }).kept : [];
  const start = when === "today" && okToday ? todayKey() : addDays(todayKey(), 1);

  return (
    <Page onClose={back} right={(
      <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
        <Text style={{ fontFamily: font.num, fontSize: 15, color: color.muted }}>{fill(w.stepOf, { n: at + 1, of: steps.length })}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={w.close} onPress={onClose} style={{ width: 44, height: 44, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 18, color: color.muted }}>✕</Text>
        </Pressable>
      </View>
    )}>
      <View style={{ height: 3, backgroundColor: "rgba(159,203,255,0.15)" }}>
        <View style={{ height: 3, width: `${Math.round(((at + 1) / steps.length) * 100)}%`, backgroundColor: color.purple }} />
      </View>
      <Label tone={color.hi}>{w.title}</Label>
      <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, lineHeight: 30, color: "#FFFFFF" }}>{q.title}</Text>
      {q.sub ? <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{q.sub}</Text> : null}

      {step === "why" ? (
        <View style={{ gap: 8 }}>
          {WHY.map((k) => <Option key={k} multi title={w.why[k]} on={a.why.includes(k)} onPress={() => set({ why: a.why.includes(k) ? a.why.filter((x) => x !== k) : [...a.why, k] })} />)}
        </View>
      ) : null}

      {step === "level" ? (
        <View style={{ gap: 8 }}>
          {LEVELS.map((k) => <Option key={k} title={w.levels[k]} sub={w.levelSub[k]} on={a.level === k} onPress={() => set({ level: k })} />)}
        </View>
      ) : null}

      {step === "work" ? (
        <View style={{ gap: 10 }}>
          <Frame cut={12} contentStyle={{ paddingVertical: 4 }}>
            {work.map((x, k) => {
              const name = workName(x.id, w);
              return (
                <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 8, paddingHorizontal: 12, paddingVertical: 8, borderBottomWidth: k === work.length - 1 ? 0 : 1, borderBottomColor: color.line }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{name}</Text>
                    {x.id === TRAIN ? <Small>{fill(w.trainSub, { list: trainingSkills(player).map((s) => skillById[s]?.name ?? s).join(", ") })}</Small> : null}
                  </View>
                  {[["−", -1, w.less], ["+", 1, w.more]].map(([sym, dir, lbl]) => (
                    <Pressable key={sym} accessibilityRole="button" accessibilityLabel={fill(lbl, { name })} onPress={() => { tapFeel(); setTouched(true); setA((y) => ({ ...y, work: y.work.map((z) => (z.id === x.id ? { ...z, min: stepMin(z.min, dir) } : z)) })); }}
                      style={{ width: 40, height: 40, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: "rgba(159,203,255,0.3)" }}>
                      <Text style={{ fontFamily: font.num, fontSize: 18, color: color.hi }}>{sym}</Text>
                    </Pressable>
                  ))}
                  <Text style={{ width: 72, textAlign: "center", fontFamily: font.num, fontSize: 15, color: "#FFFFFF" }}>{dur(x.min)}</Text>
                  <Pressable accessibilityRole="button" accessibilityLabel={fill(w.remove, { name })} onPress={() => { tapFeel(); setTouched(true); setA((y) => ({ ...y, work: y.work.filter((z) => z.id !== x.id) })); }}
                    style={{ width: 36, height: 40, alignItems: "center", justifyContent: "center" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 16, color: color.muted }}>✕</Text>
                  </Pressable>
                </View>
              );
            })}
          </Frame>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: color.gold }}>{fill(w.total, { t: dur(workTotal(work)) })}</Text>
          {work.length < MAX_WORK ? (
            <View style={{ gap: 6 }}>
              <Label>{w.add}</Label>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                {choices.map((id) => (
                  <Pressable key={id} accessibilityRole="button" onPress={() => { tapFeel(); setTouched(true); setA((y) => ({ ...y, work: [...y.work, { id, min: id === "meditation" ? 10 : 30 }] })); }}
                    style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: "rgba(159,203,255,0.25)" }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{`+ ${workName(id, w)}`}</Text>
                  </Pressable>
                ))}
              </View>
            </View>
          ) : <Small>{w.maxWork}</Small>}
        </View>
      ) : null}

      {step === "times" ? (
        <View style={{ gap: 12 }}>
          <Label tone={color.hi}>{w.schoolDays}</Label>
          <Chips list={SCHOOL_STARTS} on={a.startSchool} pick={(h) => set({ startSchool: h })} label={hhmm} />
          <Label tone={color.hi}>{w.freeDays}</Label>
          <Chips list={FREE_STARTS} on={a.startFree} pick={(h) => set({ startFree: h })} label={hhmm} />
          {!(player.schedule ?? []).length ? <Small>{w.schoolNone}</Small> : null}
        </View>
      ) : null}

      {step === "weekend" ? (
        <View style={{ gap: 8 }}>{WEEKEND.map((k) => <Option key={k} title={w.weekend[k]} on={a.weekend === k} onPress={() => set({ weekend: k })} />)}</View>
      ) : null}

      {step === "strict" ? (
        <View style={{ gap: 8 }}>
          {STRICT.map((k) => <Option key={k} title={w.strict[k]} sub={w.strictSub[k]} on={a.strict === k} onPress={() => setA((x) => withStrict(x, k))} />)}
          <Small tone={color.text}>{w.always}</Small>
        </View>
      ) : null}

      {step === "days" ? (
        <View style={{ gap: 12 }}>
          <Chips list={AP_DAYS.filter((n) => a.strict !== "locked" || n <= LOCKED_MAX_DAYS)} on={a.days} pick={(n) => set({ days: n })} label={(n) => fill(w.days, { n })} />
          {a.strict === "locked" ? <Small>{w.lockedMax}</Small> : null}
          <Label tone={color.hi}>{w.startTitle}</Label>
          <View style={{ gap: 8 }}>
            {["tomorrow", "today"].map((k) => <Option key={k} title={w.start[k]} sub={k === "today" && !okToday ? w.todayLate : w.startSub[k]} on={when === k} disabled={k === "today" && !okToday} onPress={() => setWhen(k)} />)}
          </View>
        </View>
      ) : null}

      {step === "apps" ? (
        <View style={{ gap: 8 }}>
          <Option title={w.apps.all} on={a.apps === "all"} onPress={() => set({ apps: "all" })} />
          <Option title={w.apps.pick} sub={!phone ? w.webPick : null} on={a.apps === "pick"} disabled={!phone} onPress={() => set({ apps: "pick" })} />
          {phone && !allowedOk ? <SysButton label={t.blocking.allow} onPress={async () => { await authorize(); bump((n) => n + 1); }} /> : null}
          {phone && allowedOk && a.apps === "pick" ? (
            <Pressable accessibilityRole="button" onPress={() => setPicker(gateSel)} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{picked ? fill(w.picked, { n: picked }) : w.pickApps}</Text>
            </Pressable>
          ) : null}
          {phone && allowedOk ? (
            committed(player.blocking) ? <Small>{`${pickSize(ALLOWED_SEL) ? fill(w.allowed, { n: pickSize(ALLOWED_SEL) }) : w.allowedNone}. ${w.allowedLocked}`}</Small> : (
              <Pressable accessibilityRole="button" onPress={() => setPicker(ALLOWED_SEL)} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 8 }}>
                <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, color: color.text }}>{pickSize(ALLOWED_SEL) ? fill(w.allowed, { n: pickSize(ALLOWED_SEL) }) : w.allowedNone}</Text>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{w.allowedChange}</Text>
              </Pressable>
            )
          ) : null}
          {!phone ? <Small>{w.webApps}</Small> : null}
        </View>
      ) : null}

      {step === "before" ? (
        <View style={{ gap: 8 }}>{BEFORE.map((k) => <Option key={k} title={w.before[k]} on={a.before === k} onPress={() => set({ before: k })} />)}</View>
      ) : null}

      {step === "after" ? (
        <View style={{ gap: 8 }}>
          {AFTER.map((k) => <Option key={String(k)} title={k === "evening" ? w.after.evening : fill(w.after.amount, { n: k })} sub={k === "evening" ? w.afterSub.evening : k === 30 ? w.afterSub.amount : null} on={a.after === k} onPress={() => set({ after: k })} />)}
        </View>
      ) : null}

      {step === "evening" ? (
        <View style={{ gap: 10 }}>
          <Chips list={EVENING} on={a.evening} pick={(n) => set({ evening: n })} label={(n) => (n ? fill(w.evening.on, { n }) : w.evening.off)} />
          <Small>{a.evening ? fill(w.eveningSub, { bed: hhmm(dayTimes(player.profile).bed), lock: hhmm(gateEnd(plan, player.profile)) }) : w.eveningNone}</Small>
        </View>
      ) : null}

      {step === "ways" ? (
        <View style={{ gap: 8 }}>
          {WAYS.map((k) => (
            <Option key={k} multi title={w.ways[k]} sub={fill(w.waysSub[k], { n: STRICT_RULES[a.strict]?.price ?? 15 })} on={a.ways.includes(k)}
              onPress={() => set({ ways: a.ways.includes(k) ? a.ways.filter((x) => x !== k) : [...a.ways, k] })} />
          ))}
          {!a.ways.length ? <Small>{w.waysNone}</Small> : null}
        </View>
      ) : null}

      {step === "bad" ? (
        <View style={{ gap: 8 }}>{BAD.map((k) => <Option key={k} title={w.bad[k]} on={a.bad === k} onPress={() => set({ bad: k })} />)}</View>
      ) : null}

      {step === "sign" ? (
        <View style={{ gap: 12 }}>
          <Frame kind="hero" cut={14} contentStyle={{ padding: 16, gap: 8 }}>
            {contractLines(plan, player, start, addDays(start, plan.days - 1)).map((l, k) => (
              <View key={k} style={{ flexDirection: "row", gap: 8 }}>
                <Text style={{ fontFamily: font.bold, fontSize: 13, color: color.purple }}>·</Text>
                <Text style={{ flex: 1, fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{l}</Text>
              </View>
            ))}
          </Frame>
          {kept.length ? <Small tone={color.gold}>{fill(w.kept, { list: kept.map((k) => w.keptNames[k] ?? k).join(", ") })}</Small> : null}
          <Small>{phone ? w.c.honest : w.c.web}</Small>
          {err ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.gold }}>{err}</Text> : null}
          <Hold label={busy ? w.starting : w.hold} disabled={busy} onDone={sign} />
        </View>
      ) : (
        <SysButton label={w.next} disabled={!okStep} onPress={next} />
      )}
      {picker ? (
        <PickerSheet familyActivitySelectionId={picker} includeEntireCategory={picker === ALLOWED_SEL}
          onSelectionChange={(e) => { savePickCounts(picker, e.nativeEvent); bump((n) => n + 1); }}
          onDismissRequest={() => { setPicker(null); bump((n) => n + 1); }} />
      ) : null}
    </Page>
  );
}

// ---------- While it runs ----------

function Squares({ rec }) {
  const { color, font } = useTheme();
  const w = W();
  return (
    <View style={{ gap: 8 }}>
      <View accessible accessibilityLabel={rec.map((r) => `${dateText(r.date)}: ${r.mark ? w.marks[r.mark] : !r.work ? w.marks.free : r.today ? w.marks.today : w.marks.later}`).join(", ")}
        style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {rec.map((r) => {
          const kept = r.mark === "kept";
          const missed = r.mark === "missed";
          const soft = r.mark === "sick" || r.mark === "away";
          return (
            <View key={r.date} style={{ width: 26, height: 26, alignItems: "center", justifyContent: "center", borderWidth: r.today ? 2 : 1,
              borderColor: kept ? color.purple : missed ? "rgba(255,90,107,0.7)" : r.today ? "#FFFFFF" : !r.work ? "rgba(159,203,255,0.12)" : "rgba(159,203,255,0.3)",
              backgroundColor: kept ? color.purple : missed ? "rgba(255,46,69,0.18)" : "transparent", opacity: r.future && !r.today ? 0.6 : 1 }}>
              <Text style={{ fontFamily: font.num, fontSize: 11, color: kept ? "#FFFFFF" : soft ? color.gold : color.muted }}>{soft ? "·" : missed ? "✕" : r.n}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

export function AutopilotPage({ user, player, onClose, onOpenQuest }) {
  const { color, font } = useTheme();
  const w = W();
  const run = apRun(player);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState(null);
  const [sure, setSure] = useState(null);
  const [, bump] = useState(0);
  const today = todayKey();
  const day = player.day?.date === boardKey(player) ? player.day : null;
  const gq = (id) => getQuest(id, player);
  const progress = useMemo(() => (day ? partProgress(day, player, gq) : {}), [day, player]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!run) return null;
  const waiting = today < run.start;
  const workDay = apWorkDay(run, today);
  const active = apOn(player, today) && workDay;
  const mains = (day?.mains ?? []).filter((m) => isAp(m.id));
  const times = apTimes(run, player, today);
  const left = mains.filter((m) => !m.done).reduce((s, m) => s + Math.max(0, (gq(m.id)?.minutes ?? 0) - (progress[m.id] ?? 0)), 0);
  const allDone = !!day?.mains?.length && day.mains.every((m) => m.done);
  const rec = apRecord(run, today, day);
  const kept = rec.filter((r) => r.mark === "kept").length;
  // Days that count so far: the past work days, and today once it's kept.
  const sofar = rec.filter((r) => r.work && !r.future && r.mark !== "sick" && r.mark !== "away" && (!r.today || r.mark === "kept")).length;
  const kind = apStop(run);
  const price = apExitPrice(run, today);
  const plan = run.plan;
  const phone = native();
  const end = gateEnd(plan, player.profile);

  async function go(fn, done) {
    if (busy) return;
    setBusy(true); setMsg(null);
    try { await fn(); doneFeel(); setSure(null); if (done) { showSystem({ title: w.title, lines: [done], tone: "info" }); onClose(); } }
    catch (e) { setMsg(e?.message === "no-coins" ? fill(w.noCoins, { n: price }) : e?.message === "no-shield" ? w.noShield : w.errors.failed); }
    finally { setBusy(false); }
  }

  const apps = !phone ? w.appsWeb : waiting ? w.appsWaiting : !active ? w.freeDay : allDone ? (plan.after === "evening" ? fill(w.appsFree, { time: hhmm(end) }) : fill(w.appsAmount, { n: plan.after })) : w.appsSealed;

  return (
    <Page onClose={onClose}>
      <Label tone={color.hi}>{w.title}</Label>
      <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{waiting ? w.waiting : fill(w.dayOf, { n: apDayN(run, today), of: run.days })}</Text>
      <Small>{`${w.strict[plan.strict]} · ${w.levels[plan.level]} · ${fill(w.ends, { date: dateText(run.end) })}`}</Small>

      {phone && !authorized() ? (
        <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
          <Small tone={color.gold}>{w.noAccess}</Small>
          <SysButton label={w.allowAgain} onPress={async () => { await authorize(); bump((n) => n + 1); }} />
        </Frame>
      ) : null}

      {active && !waiting ? (
        <Frame kind="hero" cut={14} contentStyle={{ paddingVertical: 6 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", paddingHorizontal: 14, paddingTop: 8, paddingBottom: 6 }}>
            <Label tone={color.hi}>{w.todayTitle}</Label>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: allDone ? color.purple : color.gold }}>{allDone ? w.todayDone : fill(w.left, { t: dur(left) })}</Text>
          </View>
          {mains.map((m, k) => {
            const q = gq(m.id);
            if (!q) return null;
            const did = Math.min(q.minutes, progress[m.id] ?? 0);
            const row = (
              <View style={{ flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: color.line, opacity: m.done ? 0.6 : 1 }}>
                <Text style={{ width: 48, fontFamily: font.num, fontSize: 14, color: color.muted }}>{times[m.id] != null ? hhmm(times[m.id]) : ""}</Text>
                <View style={{ flex: 1, gap: 4 }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{q.title}</Text>
                  {!m.done && did > 0 ? (
                    <View style={{ height: 3, backgroundColor: "rgba(159,203,255,0.15)" }}><View style={{ height: 3, width: `${Math.round((did / q.minutes) * 100)}%`, backgroundColor: color.purple }} /></View>
                  ) : null}
                </View>
                <Text style={{ fontFamily: font.num, fontSize: 13, color: m.done ? color.purple : color.muted }}>{m.done ? "✓" : fill(w.minDone, { n: Math.round(did), of: q.minutes })}</Text>
              </View>
            );
            return onOpenQuest && !m.done ? <Pressable key={m.id} accessibilityRole="button" onPress={() => onOpenQuest(m.id)}>{row}</Pressable> : <View key={m.id}>{row}</View>;
          })}
        </Frame>
      ) : !waiting ? <Small>{w.freeDay}</Small> : null}

      <Frame cut={12} contentStyle={{ padding: 14, gap: 6 }}>
        <Label tone={color.hi}>{w.appsTitle}</Label>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 15, lineHeight: 21, color: "#FFFFFF" }}>{apps}</Text>
      </Frame>

      <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" }}>
          <Label tone={color.hi}>{w.recordTitle}</Label>
          {sofar ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.purple }}>{fill(w.recordLine, { kept, n: sofar })}</Text> : null}
        </View>
        <Squares rec={rec} />
      </Frame>

      <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
        <Label tone={color.hi}>{w.rulesTitle}</Label>
        {contractLines(plan, player, run.start, run.end).map((l, k) => <Small key={k} tone={color.text}>{`· ${l}`}</Small>)}
      </Frame>

      <View style={{ gap: 8 }}>
        <Label>{w.stopTitle}</Label>
        {kind === "none" ? <Small>{fill(w.stopNone, { date: dateText(run.end) })}</Small> : null}
        {kind === "wait" ? (
          run.stopAt ? (
            <>
              <Small tone={color.gold}>{fill(w.stopWaiting, { time: new Date(run.stopAt).toLocaleString(undefined, { weekday: "short", hour: "2-digit", minute: "2-digit" }) })}</Small>
              <SysButton label={w.stopCancel} disabled={busy} onPress={() => go(() => askStop(user.uid, true))} />
            </>
          ) : <SysButton label={w.stopWait} disabled={busy} onPress={() => go(() => askStop(user.uid))} />
        ) : null}
        {kind === "free" || kind === "coins" ? (
          sure ? (
            <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
              <Small tone={color.text}>{w.stopSure}</Small>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <SysButton label={w.stopNo} style={{ flex: 1 }} onPress={() => setSure(null)} />
                <SysButton label={w.stopYes} style={{ flex: 1 }} disabled={busy} onPress={() => go(() => stopAutopilot(user.uid, sure), w.stopped)} />
              </View>
            </Frame>
          ) : (
            <>
              <SysButton label={kind === "free" ? w.stopFree : fill(w.stopCoins, { n: price })} disabled={busy} onPress={() => setSure(kind === "free" ? "free" : "coins")} />
              {kind === "coins" && (player.streakShields ?? 0) > 0 ? (
                <Pressable accessibilityRole="button" onPress={() => setSure("shield")} style={{ minHeight: 44, justifyContent: "center", alignSelf: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{w.stopShield}</Text>
                </Pressable>
              ) : null}
            </>
          )
        ) : null}
        {msg ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{msg}</Text> : null}
      </View>
    </Page>
  );
}

// Opens the right one: the interview, or the page of the run.
export function AutopilotSheet({ user, player, onClose, onOpenQuest }) {
  return apRun(player) ? <AutopilotPage user={user} player={player} onClose={onClose} onOpenQuest={onOpenQuest} /> : <AutopilotSetup user={user} player={player} onClose={onClose} />;
}

// ---------- On the board, in Settings ----------

// In the MAIN QUESTS card while a run is on: the day, whether the apps are sealed, and the plan.
export function AutopilotLine({ player, date, onOpen }) {
  const { color, font } = useTheme();
  const w = W();
  const run = apRun(player);
  if (!run) return null;
  const waiting = date < run.start;
  if (!waiting && !apOn(player, date)) return null;
  const day = player.day?.date === date ? player.day : null;
  const workDay = apWorkDay(run, date);
  const allDone = !!day?.mains?.length && day.mains.every((m) => m.done);
  const sub = waiting ? w.startSub.tomorrow : !workDay ? w.lineFreeDay : allDone
    ? (run.plan.after === "evening" ? fill(w.lineFree, { time: hhmm(gateEnd(run.plan, player.profile)) }) : fill(w.lineAmount, { n: run.plan.after })) : w.lineSealed;
  return (
    <Pressable accessibilityRole="button" onPress={() => { tapFeel(); onOpen(); }}
      style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingHorizontal: 16, paddingVertical: 9, borderBottomWidth: 1, borderBottomColor: color.line, backgroundColor: alpha(color.purple, 0.08) }}>
      <View style={{ width: 8, height: 8, backgroundColor: allDone ? color.purple : "#FFFFFF", transform: [{ rotate: "45deg" }] }} />
      <View style={{ flex: 1, gap: 1 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 11, letterSpacing: 2, color: color.purple }}>{waiting ? w.lineWaiting : fill(w.line, { n: apDayN(run, date), of: run.days })}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.text }}>{sub}</Text>
      </View>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.accent }}>{`${w.plan} ›`}</Text>
    </Pressable>
  );
}

// Settings › Penalty Zone and difficulty: on or off at a glance, and the sheet.
export function AutopilotSetting({ user, player }) {
  const { color, font } = useTheme();
  const w = W();
  const [open, setOpen] = useState(false);
  const run = apRun(player);
  const today = todayKey();
  return (
    <>
      <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setOpen(true); }} style={{ flexDirection: "row", alignItems: "center", gap: 12, minHeight: 56 }}>
        <View style={{ width: 10, height: 10, backgroundColor: run ? color.purple : color.muted, transform: [{ rotate: "45deg" }] }} />
        <View style={{ flex: 1, gap: 2 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{w.setting}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>
            {run ? (today < run.start ? `${w.waiting} · ${w.levels[run.plan.level]} · ${w.strict[run.plan.strict]}`
              : fill(w.settingOn, { n: apDayN(run, today), of: run.days, level: w.levels[run.plan.level], strict: w.strict[run.plan.strict] })) : w.settingOff}
          </Text>
        </View>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: run ? color.purple : color.accent }}>{run ? w.isOn : `${w.set} ›`}</Text>
      </Pressable>
      {open ? <AutopilotSheet user={user} player={player} onClose={() => setOpen(false)} /> : null}
    </>
  );
}
