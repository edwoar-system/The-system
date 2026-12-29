// App blocking (build 1.8.0): what's blocked now (unlock), Lock in now, your rules, always-allowed apps and
// unlock limits. Rules are stored in the database; which apps you picked stays on the phone.
import SealLook from "./SealLook";
import { useEffect, useRef, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Svg, { Path } from "react-native-svg";
import SwipeBack from "./SwipeBack";
import TimeInput, { fmtTime } from "./TimeInput";
import NumberField from "./NumberField";
import UnlockSheet from "./UnlockSheet";
import NudgeSettings from "./NudgeSettings";
import Fold, { FoldList } from "./Fold";
import StartOver from "./StartOver";
import { Frame, Glow, Label, SysButton } from "./sys";
import { ALLOWED_SEL, PickerSheet, addListTo, authorize, authorized, cancelPending, cancelSel, commitPick, commitSave, endLock, endLockPrice, listSel, lockNow, openNow, pendingSels, pickSize, queueSel, resetBlocking, restoreSel, saveBlocking, savePickCounts, screenTimeAvailable, selLooser, selToken, syncPhone, unlockCtx } from "../lib/blocking";
import { FRIEND_MAX, friendOf } from "../game/friendAsk";
import { CAP_AFTER, CAP_COOL, CYCLE_EVERY, CYCLE_MIN, EARN_EXERCISES, EARN_MIN, EARN_REPS, FREE_MIN, FREE_N, READ_FREE, READ_MIN, allowLine, allowOf, dealOf, earnOf, earnTarget, readOf } from "../game/allowance";
import { COMMIT_CHOICES, COMMIT_KEY, COMMIT_MODES, EDIT_OPEN_MIN, commitGate, commitOf, commitLooser, committed, loosens } from "../game/commit";
import { ALL_DAYS, DEFAULT_LIMITS, LOCK_SEL, RECOMMENDED_PRICING, RULE_SLOTS, STRENGTHS, WEEKDAYS, blockedNow, limitsLooser, changeBlocked, lockActive, offBlocked, duplicateRules, rulePrice, ruleKey, MAX_SITES, parseSites, makePlan, makeRule, monitorCount, preset, resolveRule, selOf, unlockActive, unlockQuote, waysOf, windowAt } from "../game/blocking";
import { dayTimes } from "../game/profile";
import { isHard } from "../game/hard";
import { todayKey } from "../game/quests";
import { nudgeSettings } from "../game/nudge";
import { activeTapers } from "../game/taper";
import { breakStyleById } from "../game/breakStyles";
import { resetBlocked } from "../game/blockReset";
import { useTheme } from "../theme";
import { t } from "../i18n";
import KeyboardFit from "./KeyboardFit";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const clock = (ms) => {
  const d = new Date(ms);
  const hm = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
  return d.toDateString() === new Date().toDateString() ? hm : fill(t.blocking.tomorrowAt, { time: hm });
};
const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const SHOW_DAYS = [2, 3, 4, 5, 6, 7, 1];
const ALL_DAY = { from: 0, to: 23 + 59 / 60 }; // what a new rule starts with: it works right away, narrow it if you want
const LOCK_CHIPS = [30, 60, 120, 180]; // minutes; anything else you type

function daysText(days) {
  const d = [...(days ?? [])].sort();
  if (d.length === 7) return t.blocking.everyDay;
  if (d.join() === [...WEEKDAYS].sort().join()) return t.blocking.weekdays;
  if (d.join() === "1,7") return t.blocking.weekend;
  return SHOW_DAYS.filter((x) => d.includes(x)).map((x) => DAY_NAMES[x - 1]).join(" ");
}

export function ruleLine(rule, profile) {
  const r = resolveRule(rule, profile);
  const days = daysText(rule.days);
  if (rule.kind === "bedtime") return fill(t.blocking.bedtimeLine, { days, n: rule.before ?? 60, from: fmtTime(r.from), to: fmtTime(r.to) });
  if (rule.kind === "morning") return fill(t.blocking.morningLine, { days, to: fmtTime(r.to) });
  if (r.from === 0 && r.to >= 23.9) return fill(t.blocking.windowAll, { days });
  return fill(t.blocking.window, { days, from: fmtTime(r.from), to: fmtTime(r.to) });
}

// Timer mode: a countdown you have to sit through (screen open) before the change is allowed.
function WaitTimer({ seconds, onYes }) {
  const { color, font } = useTheme();
  const [left, setLeft] = useState(seconds);
  useEffect(() => {
    const end = Date.now() + seconds * 1000;
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((end - Date.now()) / 1000))), 250);
    return () => clearInterval(id);
  }, [seconds]);
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <View style={{ alignItems: "center", gap: 8 }}>
      <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.num, fontSize: 40, color: left ? "#FFFFFF" : color.accent }}>{mm}</Text>
      <Pressable accessibilityRole="button" disabled={left > 0} onPress={onYes}
        style={{ minHeight: 44, alignSelf: "stretch", alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: left ? color.line : color.frame, opacity: left ? 0.4 : 1 }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{left ? t.pledge.timerWait : t.pledge.yes.timer}</Text>
      </Pressable>
    </View>
  );
}

export default function Blocking({ user, player, openAt = null, onClose, onQuests }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const b = player?.blocking ?? {};
  const limits = { ...DEFAULT_LIMITS, ...b };
  const now = Date.now();
  const plan = makePlan(b, player?.profile, now);
  const hard = isHard(player);
  const lockWhile = !!player.blocking?.lockWhile; // settings locked while something blocks (game/blocking.js changeBlocked)
  const native = screenTimeAvailable();
  const [allowedOk, setAllowedOk] = useState(() => native && authorized());
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [edit, setEdit] = useState(null); // a rule being edited (copy) + { isNew }
  const [picker, setPicker] = useState(null); // selection id being picked
  const [, bump] = useState(0);
  const [lockMin, setLockMin] = useState(60);
  const [lockApps, setLockApps] = useState("all");
  const [lockStrength, setLockStrength] = useState("coins");
  const [gate, setGate] = useState(null); // the unlock screen: { pick } while open
  const [ask, setAsk] = useState(null); // commitment question: { text, yes, onYes, onNo, timer }
  const [editOpen, setEditOpen] = useState(0); // timer mode: loosening allowed until this time (after waiting)
  const [draft, setDraft] = useState(null); // the commitment you're choosing, saved only on "Save"
  const [pickBefore, setPickBefore] = useState(null); // the apps before the picker opened (committed rules)
  const [listName, setListName] = useState("");
  const [siteText, setSiteText] = useState("");
  const [examples, setExamples] = useState(false); // the example rules, once you have your own
  const [lockMore, setLockMore] = useState(false);
  const [openPreset, setOpenPreset] = useState(null);
  const [editPart, setEditPart] = useState(null); // the open line of the rule you're changing: apps | when | open | free | early
  const [openPart, setOpenPart] = useState(openAt); // one foldable part open at a time
  const scroller = useRef(null);
  const listY = useRef(0);
  const partY = useRef({});
  // Opening a part brings it to the top (under the QUESTS button), so what's in it isn't below the screen.
  const showPart = (id, wait = 120) => setTimeout(() => scroller.current?.scrollTo({ y: Math.max(0, listY.current + (partY.current[id] ?? 0) - insets.top - 58), animated: true }), wait);
  useEffect(() => {
    if (!openAt) return undefined;
    const id = showPart(openAt, 450);
    return () => clearTimeout(id);
  }, [openAt]); // eslint-disable-line react-hooks/exhaustive-deps
  const lists = b.lists ?? [];
  const pledge = commitOf(b);

  const blocked = blockedNow(plan, now);
  const quote = blocked ? unlockQuote(plan, b, now, todayKey(), player?.profile, null, unlockCtx(player, user.uid)) : null;
  const unlockedUntil = unlockActive(plan, now) ? b.unlock.until : null;
  const nowOpen = openNow(player, now);
  const lockOn = lockActive(plan, now);
  const endQ = lockOn ? endLockPrice(player, now) : null;
  const usedSlots = monitorCount(plan, now);

  // Messages show next to what you touched: "now" (unlock/lock), "rules" or "edit".
  const [where, setWhere] = useState("now");
  const say = (text, w) => { setMsg(text); setWhere(w); };
  async function run(fn, w = "now") {
    setBusy(true); setMsg(null); setWhere(w);
    try { await fn(); } catch (e) { setMsg(errText(e?.message)); } finally { setBusy(false); }
  }
  // Limits are saved as you type; Hard mode refuses anything looser.
  function saveLimits(patch) {
    if (hard && limitsLooser(b, { ...b, ...patch })) { say(t.blocking.errHard, "limits"); return; }
    if (lockWhile && blockedNow(plan, Date.now()) && !unlockActive(plan, Date.now()) && limitsLooser(b, { ...b, ...patch })) { say(t.blocking.errLockWhile, "limits"); return; }
    guard(patch, "limits");
  }
  // A rule that can't change now: say until when (its own window end).
  const ruleEnd = (rule) => { const w = rule ? windowAt(resolveRule(rule, player.profile), Date.now()) : null; return w ? clock(w[1]) : ""; };
  const errText = (code, rule) => ({
    lockedNow: t.blocking.errLocked.replace("{time}", rule ? ruleEnd(rule) : blocked ? clock(blocked.until) : ""),
    hard: t.blocking.errHard, coins: t.blocking.unlockNoCoins, full: t.blocking.full, none: fill(t.blocking.noWayOut, { time: blocked ? clock(blocked.until) : "" }),
    limit: fill(t.blocking.unlockLimit, { n: limits.maxUnlocks }), off: t.blocking.errOff, autopilot: t.blocking.errAutopilot,
  }[code] ?? t.blocking.errSave);

  // Commitment: a loosening change asks first (wait / coins / once); tightening saves straight away.
  const dateText = (ms) => new Date(ms).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const when = (ms) => { const d = new Date(ms); return `${dateText(ms)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const secText = (n) => (n < 60 ? fill(t.pledge.secs, { n }) : fill(t.pledge.mins, { n: Math.round(n / 60) }));
  const gateWords = (g) => ({ text: fill(t.pledge.ask[g.mode], { n: g.mode === "wait" ? g.hours : g.mode === "coins" ? g.coins : g.days, time: g.at ? when(g.at) : "" }), yes: fill(t.pledge.yes[g.mode], { n: g.coins }) });
  function guard(patch, w, after) {
    const save = () => run(async () => {
      const r = await commitSave(user.uid, patch);
      after?.();
      if (r.queued) say(fill(t.pledge.queued, { time: when(r.at) }), w);
      else if (r.paid) say(fill(t.pledge.paid, { n: r.paid }), w);
    }, w);
    if (!committed(b) || !loosens(b, patch).length) return save();
    const g = commitGate(b);
    if (g.mode === "timer") {
      if (Date.now() < editOpen) return save();
      setAsk({ timer: g.seconds, text: fill(t.pledge.ask.timer, { n: secText(g.seconds) }), yes: t.pledge.yes.timer, onYes: () => { setEditOpen(Date.now() + EDIT_OPEN_MIN * 60000); save(); } });
      return null;
    }
    if (!g.ok) { say(fill(t.pledge.onceUsed, { date: dateText(g.nextAt) }), w); return null; }
    setAsk({ ...gateWords(g), onYes: save });
    return null;
  }
  // Picked apps of a committed rule (or the always-allowed list): fewer blocked / more allowed asks too.
  const committedSel = (sel) => committed(b) && (sel === ALLOWED_SEL || (b.rules ?? []).some((r) => r.on && selOf(r.id) === sel));
  function openPicker(sel) {
    if (!native) return;
    if (committedSel(sel) && commitOf(b).mode === "timer" && Date.now() >= editOpen) {
      const sec = commitOf(b).seconds;
      setAsk({ timer: sec, text: fill(t.pledge.ask.timer, { n: secText(sec) }), yes: t.pledge.yes.timer, onYes: () => { setEditOpen(Date.now() + EDIT_OPEN_MIN * 60000); setPickBefore(null); setPicker(sel); } });
      return;
    }
    setPickBefore(committedSel(sel) ? { sel, token: selToken(sel) } : null);
    setPicker(sel);
  }
  function pickerClosed(sel) {
    if (edit && sel === selOf(edit.id)) setMsg(null); // "pick the apps first" is done
    if (commitOf(b).mode === "timer") { setPickBefore(null); syncPhone(makePlan(player?.blocking, player?.profile)); return; }
    const before = pickBefore?.sel === sel ? pickBefore.token : null;
    setPickBefore(null);
    if (!before || !selLooser(sel, before)) { syncPhone(makePlan(player?.blocking, player?.profile)); return; }
    const g = commitGate(b);
    const name = sel === ALLOWED_SEL ? t.blocking.allowed : ((b.rules ?? []).find((r) => selOf(r.id) === sel)?.name || t.blocking.rules);
    if (!g.ok) { restoreSel(sel, before); bump((n) => n + 1); say(`${fill(t.pledge.onceUsed, { date: dateText(g.nextAt) })} ${t.pledge.appsBack}`, "rules"); return; }
    if (g.mode === "wait") {
      queueSel(sel, selToken(sel), g.at);
      restoreSel(sel, before);
      bump((n) => n + 1);
      say(fill(t.pledge.queued, { time: when(g.at) }), "rules");
      return;
    }
    setAsk({ ...gateWords(g), sub: name, onYes: () => run(async () => { await commitPick(user.uid); syncPhone(makePlan(player?.blocking, player?.profile)); }, "rules"),
      onNo: () => { restoreSel(sel, before); bump((n) => n + 1); } });
  }
  const pendingLabel = (p) => {
    if (p.kind === "rule") { const r = (b.rules ?? []).find((x) => x.id === p.ruleId); const name = r?.name || t.blocking.kinds[r?.kind] || ""; return fill(p.rule && p.rule.on ? t.pledge.pending.rule : t.pledge.pending.ruleOff, { name }); }
    if ("on" in (p.patch ?? {})) return t.pledge.pending.off;
    if ("commit" in (p.patch ?? {})) return t.pledge.pending.commit;
    if ("lockWhile" in (p.patch ?? {})) return t.pledge.pending.lockWhile;
    return t.pledge.pending.limits;
  };
  const localPending = native ? Object.entries(pendingSels()) : [];
  const ListChips = ({ sel }) => (lists.length ? (
    <View style={{ gap: 6 }}>
      <Small>{t.appLists.addFrom}</Small>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {lists.map((l) => <Chip key={l.id} label={`+ ${l.name}`} onPress={() => { const ok = native && addListTo(sel, l.id); bump((n) => n + 1); say(fill(ok ? t.appLists.added : t.appLists.addFailed, { name: l.name }), edit ? "edit" : "now"); }} />)}
      </View>
    </View>
  ) : null);

  const Chip = ({ on, label, onPress, disabled }) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on, disabled: !!disabled }} onPress={onPress} disabled={disabled}
      style={{ minHeight: 36, paddingHorizontal: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? "rgba(159,203,255,0.14)" : "transparent", opacity: disabled ? 0.45 : 1 }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : on === undefined ? color.text : color.muted }}>{label}</Text>
    </Pressable>
  );
  const Small = ({ children, tone }) => <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: tone ?? color.muted }}>{children}</Text>;
  const Link = ({ label, onPress }) => (
    <Pressable accessibilityRole="button" onPress={onPress} hitSlop={6} style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}>
      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{label}</Text>
    </Pressable>
  );
  const pickLabel = (sel) => {
    if (!native) return t.blocking.pickOnPhone;
    const n = pickSize(sel);
    return n ? `${fill(t.blocking.picked, { n })} · ${t.blocking.pick}` : t.blocking.pick;
  };

  // ---------- rules ----------
  async function saveEdit() {
    const { isNew, ...rule } = edit;
    const old = (b.rules ?? []).find((r) => r.id === rule.id);
    const why = old ? changeBlocked(plan, resolveRule(old, player.profile), resolveRule(rule, player.profile), { hard, lockWhile }) : null;
    if (why) { say(errText(why, old), "edit"); return; }
    if (!resolveRule(rule, player.profile).valid) { say(t.blocking.invalid, "edit"); setEditPart("when"); return; }
    // A new rule with no apps and no websites would block nothing.
    if (isNew && native && rule.apps !== "all" && !pickSize(selOf(rule.id)) && !(rule.sites ?? []).length) { say(t.blocking.pickFirst, "edit"); setEditPart("apps"); return; }
    const rules = isNew ? [...(b.rules ?? []), rule] : (b.rules ?? []).map((r) => (r.id === rule.id ? rule : r));
    if (monitorCount(makePlan({ ...b, rules }, player.profile), now) > RULE_SLOTS) { say(t.blocking.tooMany, "edit"); return; }
    // Your first rule turns blocking on (it used to stay off until you found the switch at the top).
    const first = isNew && !b.on && !(b.rules ?? []).some((r) => r.on);
    guard({ rules, ...(first ? { on: true } : {}) }, "edit", () => setEdit(null));
  }
  const editRule = (r) => { if (r.auto) { say(t.blocking.errAutopilot, "rules"); return; } setMsg(null); setEditPart(null); setEdit({ ...r }); };
  async function removeRule() {
    const old = (b.rules ?? []).find((r) => r.id === edit.id);
    const why = old ? changeBlocked(plan, resolveRule(old, player.profile), null, { hard, lockWhile }) : null;
    if (why) { say(errText(why, old), "edit"); return; }
    guard({ rules: (b.rules ?? []).filter((r) => r.id !== edit.id) }, "edit", () => setEdit(null));
  }
  async function toggleRule(rule) {
    const next = { ...rule, on: !rule.on };
    const why = changeBlocked(plan, resolveRule(rule, player.profile), resolveRule(next, player.profile), { hard, lockWhile });
    if (why) { say(errText(why, rule), "rules"); return; }
    guard({ rules: (b.rules ?? []).map((r) => (r.id === rule.id ? next : r)) }, "rules");
  }
  // The editor's lines: what each choice is set to.
  const appsValue = (r) => [r.apps === "all" ? t.blocking.appsAll : !native ? t.blocking.appsPick : pickSize(selOf(r.id)) ? fill(t.blocking.picked, { n: pickSize(selOf(r.id)) }) : t.blocking.notPickedYet,
    (r.sites ?? []).length ? fill(t.blocking.sitesLine, { n: r.sites.length }) : null].filter(Boolean).join(" ");
  const openValue = (r) => (r.strength !== "coins" ? t.blocking.strengths[r.strength] : [fill(t.blocking.priceLine, { n: r.price ?? limits.price }), r.rise ? fill(t.blocking.riseLine, { n: r.rise }) : null].filter(Boolean).join(" · "));
  const editLine = (id, value, children) => (
    <Fold title={t.blocking.editParts[id]} value={value} open={editPart === id} onToggle={() => setEditPart(editPart === id ? null : id)}>{children}</Fold>
  );
  const hasApps = (r) => native && pickSize(selOf(r.id)) > 0;
  const presetRules = (name) => preset(name, { social: t.blocking.tierSocial, fun: t.blocking.tierFun, rest: t.blocking.tierRest, morning: t.blocking.presetMorning, socialFree: t.blocking.presetNames.socialFree.name, breaks: t.blocking.presetNames.breaks.name }, player?.profile).map((r) => ({ ...r, preset: name }));
  // A preset counts as added when its rules are there (marked, or the same settings from before the mark).
  const presetAdded = (name) => (b.rules ?? []).some((r) => r.preset === name)
    || presetRules(name).every((p) => (b.rules ?? []).some((r) => ruleKey({ ...r, name: "" }) === ruleKey({ ...p, name: "" })));
  async function addPreset(name) {
    if (presetAdded(name)) { say(t.blocking.presetAdded, "rules"); return; }
    const rules = [...(b.rules ?? []), ...presetRules(name)];
    if (monitorCount(makePlan({ ...b, rules }, player.profile), now) > RULE_SLOTS) { say(t.blocking.tooMany, "rules"); return; }
    // The priced preset has no daily unlock limit: the price is the limit.
    guard({ rules, on: true, ...(name === "tiers" ? { maxUnlocks: 0 } : {}) }, "rules");
  }
  const dupes = duplicateRules(b.rules, hasApps);
  async function removeDupes() {
    const n = dupes.length;
    // Taking out an exact copy loosens nothing, so it saves straight away.
    await run(async () => { await saveBlocking(user.uid, { rules: (b.rules ?? []).filter((r) => !dupes.includes(r.id)) }); say(fill(t.blocking.dupesDone, { n }), "rules"); }, "rules");
  }
  // Reset app blocking (game/blockReset.js), through your commitment. Resolves true when it happened, false when you
  // stepped back at the question.
  const startOver = () => new Promise((resolve, reject) => {
    const go = () => resetBlocking(user.uid).then(() => { setEdit(null); setDraft(null); setExamples(false); bump((n) => n + 1); resolve(true); }, reject);
    if (!committed(b)) { go(); return; }
    const g = commitGate(b);
    if (g.mode === "timer") {
      if (Date.now() < editOpen) { go(); return; }
      setAsk({ timer: g.seconds, text: fill(t.pledge.ask.timer, { n: secText(g.seconds) }), yes: t.pledge.yes.timer, onYes: go, onNo: () => resolve(false) });
      return;
    }
    if (!g.ok) { say(fill(t.pledge.onceUsed, { date: dateText(g.nextAt) }), "reset"); resolve(false); return; }
    setAsk({ ...gateWords(g), onYes: go, onNo: () => resolve(false) });
  });

  const wake = dayTimes(player?.profile).wake;
  const lockUntilWake = (() => { const d = new Date(); d.setHours(Math.floor(wake), Math.round((wake % 1) * 60), 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); return d.getTime(); })();

  // One foldable line; a message about it shows inside it.
  const part = (id, title, value, children) => (
    <Fold title={title} value={value} open={openPart === id} onLayout={(e) => { partY.current[id] = e.nativeEvent.layout.y; }}
      onToggle={() => { const opening = openPart !== id; setMsg(null); setOpenPart(opening ? id : null); if (opening) showPart(id); }}>
      {children}
      {msg && !["now", "rules", "edit"].includes(where) ? <Small tone={color.gold}>{msg}</Small> : null}
    </Fold>
  );
  const bonusOn = [dealOf(b).on && t.blocking.bonus.deal, earnOf(b).on && t.blocking.bonus.earn, readOf(b).on && t.blocking.bonus.read, friendOf(b).on && t.blocking.bonus.friend].filter(Boolean);
  const resetStop = resetBlocked(b, player?.profile, { hard, now });
  // Cheaper or free for doing things: the quest deal, earn it (push-ups), something useful first, a friend.
  const bonusPart = () => {
              const deal = dealOf(b);
              const earn = earnOf(b);
              const read = readOf(b);
              const friend = friendOf(b);
              const toggle = (label, on, flip) => (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                  <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{label}</Text>
                  <Chip on={on} label={on ? t.blocking.on : t.blocking.off} onPress={flip} />
                </View>
              );
              const chips = (list, cur, label, onPick) => (
                <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                  {list.map((n) => <Chip key={n} on={cur === n} label={fill(label, { n })} onPress={() => onPick(n)} />)}
                </View>
              );
              return (
                <>
                  <Small>{t.blocking.bonus.sub}</Small>
                  {toggle(t.blocking.bonus.deal, deal.on, () => saveLimits({ deal: { ...deal, on: !deal.on } }))}
                  {deal.on ? (
                    <>
                      <Small>{fill(t.blocking.bonus.dealSub, { pct: deal.pct, max: deal.max, free: deal.free })}</Small>
                      {chips([5, 10, 15], deal.pct, t.blocking.bonus.pctEach, (n) => saveLimits({ deal: { ...deal, pct: n } }))}
                      {chips([0, 10, 15, 30], deal.free, t.blocking.bonus.giftMin, (n) => saveLimits({ deal: { ...deal, free: n } }))}
                    </>
                  ) : null}
                  {toggle(t.blocking.bonus.earn, earn.on, () => saveLimits({ earn: { ...earn, on: !earn.on } }))}
                  {earn.on ? (
                    <>
                      <Small>{fill(t.blocking.bonus.earnSubEx, { what: earn.ex === "any" ? fill(t.blocking.bonus.earnAnyWhat, { n: earn.reps }) : fill(t.gate.earnEx[earn.ex] ?? t.gate.earnEx.pushup, { n: earnTarget(earn, earn.ex) }), min: earn.min, n: earn.perDay })}</Small>
                      <Small>{t.blocking.bonus.earnWith}</Small>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {[{ id: "any" }, ...EARN_EXERCISES].map((e) => <Chip key={e.id} on={(earn.ex ?? "pushup") === e.id} label={e.id === "any" ? t.blocking.bonus.earnAny : t.gate.earnExName[e.id]} onPress={() => saveLimits({ earn: { ...earn, ex: e.id } })} />)}
                      </View>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {EARN_REPS.map((n) => {
                          const ex = earn.ex && earn.ex !== "any" ? earn.ex : "pushup";
                          return <Chip key={n} on={earn.reps === n} label={fill(t.gate.earnEx[ex], { n: earnTarget({ reps: n }, ex) }).replace(/^a /, "")} onPress={() => saveLimits({ earn: { ...earn, reps: n } })} />;
                        })}
                      </View>
                      {chips(EARN_MIN, earn.min, t.blocking.bonus.minFree, (n) => saveLimits({ earn: { ...earn, min: n } }))}
                      {chips([1, 2, 3, 5], earn.perDay, t.blocking.bonus.perDay, (n) => saveLimits({ earn: { ...earn, perDay: n } }))}
                    </>
                  ) : null}
                  {toggle(t.blocking.bonus.read, read.on, () => saveLimits({ read: { ...read, on: !read.on } }))}
                  {read.on ? (
                    <>
                      <Small>{fill(t.blocking.bonus.readSub, { min: read.min, free: read.free, n: read.perDay })}</Small>
                      {chips(READ_MIN, read.min, t.blocking.bonus.readMin, (n) => saveLimits({ read: { ...read, min: n } }))}
                      {chips(READ_FREE, read.free, t.blocking.bonus.minFree, (n) => saveLimits({ read: { ...read, free: n } }))}
                      {chips([1, 2, 3, 5], read.perDay, t.blocking.bonus.perDay, (n) => saveLimits({ read: { ...read, perDay: n } }))}
                    </>
                  ) : null}
                  {toggle(t.blocking.bonus.friend, friend.on, () => saveLimits({ friend: { ...friend, on: !friend.on } }))}
                  {friend.on ? (
                    <>
                      <Small>{fill(t.blocking.bonus.friendSub, { max: friend.max, n: friend.perDay })}</Small>
                      {chips(FRIEND_MAX, friend.max, t.blocking.bonus.upTo, (n) => saveLimits({ friend: { ...friend, max: n } }))}
                      {chips([1, 2, 3, 5], friend.perDay, t.blocking.bonus.perDay, (n) => saveLimits({ friend: { ...friend, perDay: n } }))}
                    </>
                  ) : <Small>{t.blocking.bonus.friendOff}</Small>}
                </>
              );
  };

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView ref={scroller} keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, gap: 14, maxWidth: 560, width: "100%", alignSelf: "center" }}>
            <Glow height={360} at={0.2} />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M15 5l-7 7 7 7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{t.blocking.back}</Text>
              </Pressable>
            </View>
            <View style={{ gap: 6 }}>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 26, color: "#FFFFFF" }}>{t.blocking.title}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{t.blocking.lead}</Text>
              {!native ? <Small tone={color.gold}>{t.blocking.needBuild}</Small> : null}
            </View>

            {native && !allowedOk ? (
              <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
                <Small tone={color.text}>{t.blocking.needAuth}</Small>
                <SysButton label={t.blocking.allow} disabled={busy} onPress={() => run(async () => { const ok = await authorize(); setAllowedOk(ok); if (ok) syncPhone(plan); else setMsg(t.blocking.authFailed); })} />
              </Frame>
            ) : null}

            {/* Now: blocked? unlock */}
            <Frame cut={12} contentStyle={{ padding: 16, gap: 10 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ flex: 1, fontFamily: font.bold, fontSize: 18, color: "#FFFFFF" }}>
                  {blocked ? fill(t.blocking.nowBlocked, { time: clock(blocked.until) }) : unlockedUntil ? fill(t.blocking.nowUnlocked, { time: clock(unlockedUntil) }) : t.blocking.nowFree}
                </Text>
                <Chip on={b.on} label={b.on ? t.blocking.on : t.blocking.off} onPress={() => { const why = b.on ? offBlocked(plan, { hard, lockWhile }) : null; return b.on ? (why ? say(errText(why === "autopilot" ? "autopilot" : "off"), "now") : guard({ on: false }, "now")) : run(() => saveBlocking(user.uid, { on: true })); }} />
              </View>
              {blocked && unlockedUntil ? <Small>{nowOpen?.what === "app" ? fill(t.blocking.nowOnly, { time: clock(unlockedUntil) }) : nowOpen?.what === "block" ? fill(t.blocking.nowBlock, { time: clock(unlockedUntil), name: nowOpen.rules.map((r) => r.name || t.blocking.kinds[r.kind]).join(", ") }) : `${fill(t.blocking.nowUnlocked, { time: clock(unlockedUntil) })} · ${t.blocking.stillBlocked}`}</Small> : null}
              {blocked ? <Small>{fill(t.blocking.nowBlockedBy, { names: [...blocked.rules.map(({ rule }) => rule.name || t.blocking.kinds[rule.kind]), ...(blocked.lock ? [t.blocking.lockName] : [])].join(", ") })}</Small> : null}
              {/* Opening something: one screen with every way (free opens, the quest gift, earn it, read first, coins). */}
              {blocked ? (
                <View style={{ gap: 8 }}>
                  {quote?.ok ? (
                    <Small tone={color.text}>{waysOf(quote).map((h) => t.gate.ways[h]).join(" · ")}</Small>
                  ) : quote?.reason === "cooling" ? <Small tone={color.gold}>{fill(t.gate.cooling, { time: clock(quote.until) })}</Small>
                    : quote?.reason === "limit" ? <Small tone={color.gold}>{fill(t.blocking.unlockLimit, { n: limits.maxUnlocks })}</Small>
                    : <Small tone={color.gold}>{fill(t.blocking.noWayOut, { time: clock(blocked.until) })}</Small>}
                  <SysButton label={t.blocking.openGate} onPress={() => { setMsg(null); setGate({ pick: null }); }} />
                </View>
              ) : null}
              {msg && where === "now" ? <Small tone={color.gold}>{msg}</Small> : null}
            </Frame>

            {/* Rules */}
            <View style={{ gap: 10 }}>
              <Label tone={color.hi}>{t.blocking.rules}</Label>
              {!(b.rules ?? []).length && !edit ? <Small>{t.blocking.noRules}</Small> : null}
              {!b.on && (b.rules ?? []).some((r) => r.on) ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
                  <View style={{ flex: 1 }}><Small tone={color.gold}>{t.blocking.offHint}</Small></View>
                  <Chip label={t.blocking.turnOn} disabled={busy} onPress={() => run(() => saveBlocking(user.uid, { on: true }), "rules")} />
                </View>
              ) : null}
              {dupes.length ? <Link label={fill(t.blocking.dupes, { n: dupes.length })} onPress={removeDupes} /> : null}
              {(b.rules ?? []).map((r) => (edit?.id === r.id ? null : (
                <Frame key={r.id} cut={12} contentStyle={{ padding: 14, gap: 6 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Pressable accessibilityRole="button" accessibilityLabel={`${t.blocking.edit} ${r.name || t.blocking.kinds[r.kind]}`} onPress={() => editRule(r)} style={{ flex: 1, gap: 3 }}>
                      <Text style={{ fontFamily: font.bold, fontSize: 16, color: r.on ? "#FFFFFF" : color.muted }}>{r.name || t.blocking.kinds[r.kind]}</Text>
                      <Small tone={color.text}>{ruleLine(r, player?.profile)}</Small>
                      <Small>{r.apps === "all" ? t.blocking.appsAll : native ? (pickSize(selOf(r.id)) ? fill(t.blocking.picked, { n: pickSize(selOf(r.id)) }) : t.blocking.notPicked) : t.blocking.appsPick} · {t.blocking.strengths[r.strength]}</Small>
                      {r.until ? <Small>{fill(t.blocking.untilLine, { what: r.until === "morning" ? t.blocking.untilMorning : t.blocking.untilQuests })}</Small> : null}
                      {(r.sites ?? []).length ? <Small>{fill(t.blocking.sitesLine, { n: r.sites.length })}</Small> : null}
                      {allowLine(r, t.blocking.allowance, fill) ? <Small tone={color.text}>{allowLine(r, t.blocking.allowance, fill)}</Small> : null}
                      {r.strength === "coins" ? <Small tone={color.gold}>{[fill(t.blocking.priceLine, { n: r.price ?? limits.price }), r.rise ? fill(t.blocking.riseLine, { n: r.rise }) : null, rulePrice(r, b, todayKey()) !== (r.price ?? limits.price) ? fill(t.blocking.nowPrice, { n: rulePrice(r, b, todayKey()) }) : null].filter(Boolean).join(" · ")}</Small> : null}
                    </Pressable>
                    <View style={{ alignItems: "flex-end", gap: 6 }}>
                      <Chip on={r.on} label={r.on ? t.blocking.ruleOn : t.blocking.ruleOff} onPress={() => toggleRule(r)} />
                      {blocked?.rules.some(({ rule }) => rule.id === r.id) && r.strength !== "none" ? (
                        <Chip label={t.blocking.allowance.unlock} onPress={() => { setMsg(null); setGate({ pick: r.apps === "all" ? null : r.id }); }} />
                      ) : null}
                      {r.auto ? <Small tone={color.purple}>{t.blocking.autoRule}</Small> : (
                        <Pressable accessible={false} onPress={() => editRule(r)} hitSlop={8} style={{ minHeight: 32, justifyContent: "center" }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.blocking.edit}</Text>
                        </Pressable>
                      )}
                    </View>
                  </View>
                </Frame>
              )))}

              {edit ? (
                <Frame cut={12} contentStyle={{ padding: 14, gap: 12 }}>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Label tone={color.hi} style={{ flex: 1 }}>{edit.isNew ? t.blocking.newRule : t.blocking.editRule}</Label>
                    <Pressable accessibilityRole="button" onPress={() => { setEdit(null); setMsg(null); }} hitSlop={8} style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 6 }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{t.blocking.cancel}</Text>
                    </Pressable>
                    <Pressable accessibilityRole="button" disabled={busy || !edit.days.length} onPress={saveEdit} hitSlop={8} style={{ minHeight: 36, justifyContent: "center", paddingHorizontal: 12, borderWidth: 1, borderColor: color.frame }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{t.blocking.save}</Text>
                    </Pressable>
                  </View>
                  {msg && where === "edit" ? <Small tone={color.gold}>{msg}</Small> : null}
                  <TextInput value={edit.name} onChangeText={(name) => setEdit({ ...edit, name })} placeholder={t.blocking.namePh} placeholderTextColor={color.muted} accessibilityLabel={t.blocking.name}
                    style={{ minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
                  {/* One line per choice with what it's set to; it was a wall of buttons (Dec 29). */}
                  <FoldList>
                    {editLine("apps", appsValue(edit), (
                      <>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    <Chip on={edit.apps === "pick"} label={t.blocking.appsPick} onPress={() => setEdit({ ...edit, apps: "pick" })} />
                    <Chip on={edit.apps === "all"} label={t.blocking.appsAll} onPress={() => setEdit({ ...edit, apps: "all" })} />
                  </View>
                  {edit.apps !== "pick" ? <Small>{t.blocking.appsAllSub}</Small>
                    : native && !pickSize(selOf(edit.id)) ? <SysButton label={t.blocking.pickBtn} onPress={() => openPicker(selOf(edit.id))} />
                      : <Link label={pickLabel(selOf(edit.id))} onPress={() => openPicker(selOf(edit.id))} />}
                  {edit.apps === "pick" ? <ListChips sel={selOf(edit.id)} /> : null}
                  {/* Websites typed by address (Apple's web filter): blocked in Safari and other browsers while this rule blocks. */}
                  <Small>{fill(t.blocking.sitesTitle, { n: (edit.sites ?? []).length, max: MAX_SITES })}</Small>
                  {(edit.sites ?? []).length ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {(edit.sites ?? []).map((d) => <Chip key={d} label={`${d}  ×`} onPress={() => setEdit({ ...edit, sites: (edit.sites ?? []).filter((x) => x !== d) })} />)}
                    </View>
                  ) : null}
                  <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                    <TextInput value={siteText} onChangeText={setSiteText} placeholder={t.blocking.sitesPh} placeholderTextColor={color.muted} autoCapitalize="none" autoCorrect={false} keyboardType="url" accessibilityLabel={t.blocking.sitesPh}
                      onSubmitEditing={() => { setEdit({ ...edit, sites: [...new Set([...(edit.sites ?? []), ...parseSites(siteText)])].slice(0, MAX_SITES) }); setSiteText(""); }}
                      style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
                    <Chip label={t.blocking.sitesAdd} disabled={!parseSites(siteText).length} onPress={() => { setEdit({ ...edit, sites: [...new Set([...(edit.sites ?? []), ...parseSites(siteText)])].slice(0, MAX_SITES) }); setSiteText(""); }} />
                  </View>
                  <Small>{t.blocking.sitesSub}</Small>
                      </>
                    ))}
                    {editLine("when", ruleLine(edit, player?.profile), (
                      <>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {["window", "bedtime", "morning"].map((k) => <Chip key={k} on={edit.kind === k} label={t.blocking.kinds[k]} onPress={() => setEdit({ ...edit, kind: k, until: k === "morning" ? "morning" : edit.kind === "morning" ? null : edit.until, to: k === "morning" ? 10 : edit.to })} />)}
                  </View>
                  {edit.kind === "window" ? (
                    <View style={{ gap: 8 }}>
                      <View style={{ flexDirection: "row" }}><Chip on={edit.from === 0 && edit.to >= 23.9} label={t.blocking.allDay} onPress={() => setEdit({ ...edit, ...ALL_DAY })} /></View>
                      <TimeInput label={t.blocking.from} value={edit.from} onChange={(from) => setEdit({ ...edit, from })} min={0} max={24} />
                      <TimeInput label={t.blocking.to} value={edit.to} onChange={(to) => setEdit({ ...edit, to })} min={0} max={24} />
                    </View>
                  ) : edit.kind === "bedtime" ? (
                    <View style={{ gap: 6 }}>
                      <Small>{t.blocking.before}</Small>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {[0, 30, 60, 90, 120].map((n) => <Chip key={n} on={(edit.before ?? 60) === n} label={fill(t.blocking.beforeMin, { n })} onPress={() => setEdit({ ...edit, before: n })} />)}
                      </View>
                      <NumberField label={t.blocking.orType} value={edit.before ?? 60} unit="min" min={0} max={600} onCommit={(n) => setEdit({ ...edit, before: n })} />
                    </View>
                  ) : (
                    <TimeInput label={t.blocking.morningTo} value={edit.to ?? 10} onChange={(to) => setEdit({ ...edit, to })} min={4} max={14} />
                  )}
                  <Small>{t.blocking.days}</Small>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {SHOW_DAYS.map((d) => <Chip key={d} on={edit.days.includes(d)} label={DAY_NAMES[d - 1]} onPress={() => setEdit({ ...edit, days: edit.days.includes(d) ? edit.days.filter((x) => x !== d) : [...edit.days, d] })} />)}
                  </View>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    <Chip on={edit.days.length === 7} label={t.blocking.everyDay} onPress={() => setEdit({ ...edit, days: [...ALL_DAYS] })} />
                    <Chip on={edit.days.length === 5 && WEEKDAYS.every((d) => edit.days.includes(d))} label={t.blocking.weekdays} onPress={() => setEdit({ ...edit, days: [...WEEKDAYS] })} />
                  </View>
                      </>
                    ))}
                    {editLine("open", openValue(edit), (
                      <>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {STRENGTHS.map((s) => <Chip key={s} on={edit.strength === s} label={t.blocking.strengths[s]} onPress={() => setEdit({ ...edit, strength: s })} />)}
                  </View>
                  <Small>{t.blocking.strengthSubs[edit.strength]}</Small>
                  {edit.strength === "coins" ? (
                    <View style={{ gap: 6 }}>
                      <Small>{t.blocking.rulePrice}</Small>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {[null, 2, 5, 10, 20, 40].map((n) => <Chip key={String(n)} on={(edit.price ?? null) === n} label={n == null ? fill(t.blocking.rulePriceDefault, { n: limits.price }) : `${n} C`} onPress={() => setEdit({ ...edit, price: n })} />)}
                      </View>
                      <Small>{t.blocking.ruleRise}</Small>
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {[0, 25, 50, 100].map((n) => <Chip key={n} on={(edit.rise ?? 0) === n} label={n ? fill(t.blocking.ruleRiseN, { n }) : t.blocking.ruleRiseNone} onPress={() => setEdit({ ...edit, rise: n })} />)}
                      </View>
                    </View>
                  ) : null}
                      </>
                    ))}
                    {/* Free opens and limits (game/allowance.js): free opens a day, free every N minutes, sealed after N minutes. */}
                    {edit.strength !== "none" ? editLine("free", allowLine(edit, t.blocking.allowance, fill) || t.blocking.none0, (() => {
                    const a = allowOf(edit);
                    const row = (list, cur, label, onPick, offLabel) => (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {offLabel ? <Chip on={!cur} label={offLabel} onPress={() => onPick(null)} /> : null}
                        {list.map((n) => <Chip key={n} on={cur === n} label={fill(label, { n })} onPress={() => onPick(n)} />)}
                      </View>
                    );
                    return (
                      <View style={{ gap: 8 }}>
                        <Small>{t.blocking.allowance.sub}</Small>
                        {edit.strength === "coins" ? (
                          <>
                            <Small tone={color.text}>{t.blocking.allowance.freeTitle}</Small>
                            {row(FREE_N, a.free?.n ?? null, t.blocking.allowance.times, (n) => setEdit({ ...edit, free: n ? { n, min: a.free?.min ?? 5 } : null }), t.blocking.allowance.off)}
                            {a.free ? row(FREE_MIN, a.free.min, t.blocking.allowance.minEach, (n) => setEdit({ ...edit, free: { n: a.free.n, min: n } })) : null}
                            <Small tone={color.text}>{t.blocking.allowance.cycleTitle}</Small>
                            {row(CYCLE_EVERY, a.cycle?.every ?? null, t.blocking.allowance.every, (n) => setEdit({ ...edit, cycle: n ? { every: n, min: Math.min(a.cycle?.min ?? 5, n) } : null }), t.blocking.allowance.off)}
                            {a.cycle ? row(CYCLE_MIN.filter((x) => x <= a.cycle.every), a.cycle.min, t.blocking.allowance.minFor, (n) => setEdit({ ...edit, cycle: { every: a.cycle.every, min: n } })) : null}
                          </>
                        ) : null}
                        <Small tone={color.text}>{t.blocking.allowance.capTitle}</Small>
                        {row(CAP_AFTER, a.cap?.after ?? null, t.blocking.allowance.after, (n) => setEdit({ ...edit, cap: n ? { after: n, cool: a.cap?.cool ?? 120 } : null }), t.blocking.allowance.off)}
                        {a.cap ? row(CAP_COOL, a.cap.cool, t.blocking.allowance.coolFor, (n) => setEdit({ ...edit, cap: { after: a.cap.after, cool: n } })) : null}
                      </View>
                    );
                  })()) : null}
                    {edit.kind === "window" ? editLine("early", edit.until === "morning" ? t.blocking.untilMorning : edit.until === "quests" ? t.blocking.untilQuests : t.blocking.untilNone, (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {[null, "morning", "quests"].map((u) => <Chip key={String(u)} on={(edit.until ?? null) === u} label={u === "morning" ? t.blocking.untilMorning : u === "quests" ? t.blocking.untilQuests : t.blocking.untilNone} onPress={() => setEdit({ ...edit, until: u })} />)}
                      </View>
                    )) : null}
                  </FoldList>
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <SysButton label={t.blocking.save} onPress={saveEdit} disabled={busy || !edit.days.length} style={{ flex: 1 }} />
                    <SysButton label={t.blocking.cancel} tone={color.line} onPress={() => { setEdit(null); setMsg(null); }} style={{ flex: 1 }} />
                  </View>
                  {!edit.isNew ? <Link label={t.blocking.remove} onPress={removeRule} /> : null}
                </Frame>
              ) : (
                <>
                  <SysButton label={t.blocking.add} onPress={() => { setMsg(null); setEditPart("apps"); setEdit({ ...makeRule({ name: "", ...ALL_DAY }), isNew: true }); }} />
                  {(b.rules ?? []).length ? <Link label={examples ? t.blocking.presetsLess : t.blocking.presetsMore} onPress={() => setExamples(!examples)} /> : null}
                  {!examples && (b.rules ?? []).length ? null : (
                    <FoldList>
                      {["recommended", "socialFree", "breaks", "morningFocus", "tiers", "strict"].map((p) => {
                        const words = t.blocking.presetNames[p];
                        const added = presetAdded(p);
                        return (
                          <Fold key={p} title={words.name} value={added ? t.blocking.presetAddedShort : words.line} open={openPreset === p} onToggle={() => setOpenPreset(openPreset === p ? null : p)}>
                            <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{words.sub}</Text>
                            {added ? <Small>{t.blocking.presetAdded}</Small> : <SysButton label={t.blocking.presetAdd} disabled={busy} onPress={() => { setOpenPreset(null); addPreset(p); }} />}
                          </Fold>
                        );
                      })}
                    </FoldList>
                  )}
                </>
              )}
              {msg && where === "rules" ? <Small tone={color.gold}>{msg}</Small> : null}
              {usedSlots >= RULE_SLOTS - 4 ? <Small>{fill(t.blocking.slots, { n: usedSlots, max: RULE_SLOTS })}</Small> : null}
            </View>

            {/* Lock in now */}
            <Frame cut={12} contentStyle={{ padding: 16, gap: 10 }}>
              <Label tone={color.hi}>{t.blocking.lockTitle}</Label>
              {lockOn ? (
                <>
                  <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{fill(t.blocking.locked, { time: clock(b.lockNow.until) })}</Text>
                  {endQ?.ok ? <SysButton disabled={busy} label={endQ.price ? fill(t.blocking.endLockCoins, { c: endQ.price }) : t.blocking.endLock} onPress={() => run(() => endLock(user.uid))} />
                    : <Small tone={color.gold}>{fill(t.blocking.endLockNone, { time: clock(b.lockNow.until) })}</Small>}
                </>
              ) : (
                <>
                  <Small>{t.blocking.lockSub}</Small>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {LOCK_CHIPS.map((m) => <Chip key={m} on={lockMin === m} label={m < 60 ? `${m} min` : `${m / 60} h`} onPress={() => setLockMin(m)} />)}
                    <Chip on={lockMin === "wake"} label={fill(t.blocking.lockUntil, { time: fmtTime(wake) })} onPress={() => setLockMin("wake")} />
                  </View>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Text style={{ flex: 1, fontFamily: font.body, fontSize: 13, color: color.text }}>{`${lockMin === "wake" || LOCK_CHIPS.includes(lockMin) ? "" : `${lockMin} min · `}${lockApps === "all" ? t.blocking.appsAll : t.blocking.appsPick} · ${t.blocking.strengths[lockStrength]}`}</Text>
                    <Link label={lockMore ? t.blocking.lockLess : t.blocking.lockMore} onPress={() => setLockMore(!lockMore)} />
                  </View>
                  {lockMore ? (
                    <View style={{ gap: 10 }}>
                  <NumberField label={t.blocking.orType} value={lockMin === "wake" ? null : lockMin} unit="min" min={1} max={1440} decimals={1} onCommit={setLockMin} />
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    <Chip on={lockApps === "all"} label={t.blocking.appsAll} onPress={() => setLockApps("all")} />
                    <Chip on={lockApps === "pick"} label={t.blocking.appsPick} onPress={() => setLockApps("pick")} />
                  </View>
                  {lockApps === "pick" ? <Link label={pickLabel(LOCK_SEL)} onPress={() => openPicker(LOCK_SEL)} /> : null}
                  {lockApps === "pick" ? <ListChips sel={LOCK_SEL} /> : null}
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                    {STRENGTHS.map((s) => <Chip key={s} on={lockStrength === s} label={t.blocking.strengths[s]} onPress={() => setLockStrength(s)} />)}
                  </View>
                  <Small>{t.blocking.strengthSubs[lockStrength]}</Small>
                    </View>
                  ) : null}
                  <SysButton disabled={busy} label={t.blocking.lockBtn} onPress={() => run(() => lockNow(user.uid, player, { until: lockMin === "wake" ? lockUntilWake : Date.now() + lockMin * 60000, apps: lockApps, strength: lockStrength }))} />
                </>
              )}
            </Frame>

            {/* The rest folds: one line each with what it's set to (components/Fold.js). It was five screens long. */}
            <Label tone={color.hi} style={{ marginTop: 6 }}>{t.blocking.moreTitle}</Label>
            <FoldList onLayout={(e) => { listY.current = e.nativeEvent.layout.y; }}>
              {part("allowed", t.blocking.allowed, native ? (pickSize(ALLOWED_SEL) ? fill(t.blocking.picked, { n: pickSize(ALLOWED_SEL) }) : t.blocking.notPicked) : t.blocking.allowedSub, (
                <>
              <Small>{t.blocking.allowedSub}</Small>
              <Link label={pickLabel(ALLOWED_SEL)} onPress={() => openPicker(ALLOWED_SEL)} />
                </>
              ))}
              {part("lists", t.appLists.name, lists.length ? lists.map((l) => l.name).join(", ") : t.blocking.none, (
                <>
              <Small>{t.appLists.sub}</Small>
              {lists.map((l) => (
                <View key={l.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40, borderBottomWidth: 1, borderBottomColor: color.line }}>
                  <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{l.name}</Text>
                  <Link label={native ? (pickSize(listSel(l.id)) ? fill(t.blocking.picked, { n: pickSize(listSel(l.id)) }) : t.appLists.apps) : t.appLists.empty} onPress={() => openPicker(listSel(l.id))} />
                  <Link label={t.appLists.remove} onPress={() => run(() => saveBlocking(user.uid, { lists: lists.filter((x) => x.id !== l.id) }), "now")} />
                </View>
              ))}
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                <TextInput value={listName} onChangeText={setListName} placeholder={t.appLists.namePh} placeholderTextColor={color.muted} accessibilityLabel={t.appLists.namePh} maxLength={24}
                  style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
                <Chip label={t.appLists.add} disabled={!listName.trim() || busy} onPress={() => { const id = Date.now().toString(36); run(async () => { await saveBlocking(user.uid, { lists: [...lists, { id, name: listName.trim() }] }); setListName(""); openPicker(listSel(id)); }, "now"); }} />
              </View>
              <View style={{ marginTop: 4, padding: 10, borderWidth: 1, borderColor: color.line, gap: 4 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{t.appLists.tipTitle}</Text>
                <Small>{t.appLists.tip}</Small>
              </View>
                </>
              ))}
              {part("prices", t.blocking.pricesTitle, fill(limits.maxUnlocks > 0 ? t.blocking.pricesLine : t.blocking.pricesLineFree, { c: limits.price, n: limits.maxUnlocks }), (
                <>
              <NumberField label={t.blocking.price} value={limits.price} unit="C" min={0} max={999} onCommit={(n) => saveLimits({ price: n })} />
              <NumberField label={t.blocking.maxUnlocks} value={limits.maxUnlocks} min={0} max={99} onCommit={(n) => saveLimits({ maxUnlocks: n })} />
              <Small>{t.blocking.maxUnlocksSub}</Small>
              <NumberField label={t.blocking.unlockMax} value={limits.unlockMax} unit="min" min={1} max={240} decimals={1} onCommit={(n) => saveLimits({ unlockMax: n })} />
              <NumberField label={t.blocking.pause} value={limits.pause ?? 5} unit="s" min={0} max={120} onCommit={(n) => saveLimits({ pause: n })} />
              <Small>{t.blocking.pauseSub}</Small>
                  <Text style={{ marginTop: 8, fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{t.blocking.dearerName}</Text>
              <Small>{t.blocking.dearerSub}</Small>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{t.blocking.surgeTitle}</Text>
                <Chip on={!!limits.surge?.on} label={limits.surge?.on ? t.blocking.on : t.blocking.off} onPress={() => saveLimits({ surge: { ...RECOMMENDED_PRICING.surge, ...(limits.surge ?? {}), on: !limits.surge?.on } })} />
              </View>
              {limits.surge?.on ? (
                <>
                  <NumberField label={t.blocking.surgeEvery} value={limits.surge.afterMin ?? 60} unit="min" min={5} max={600} onCommit={(n) => saveLimits({ surge: { ...limits.surge, afterMin: n } })} />
                  <NumberField label={t.blocking.surgePct} value={limits.surge.pct ?? 50} unit="%" min={0} max={1000} onCommit={(n) => saveLimits({ surge: { ...limits.surge, pct: n } })} />
                </>
              ) : null}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{t.blocking.peakTitle}</Text>
                <Chip on={!!limits.peak?.on} label={limits.peak?.on ? t.blocking.on : t.blocking.off} onPress={() => saveLimits({ peak: { ...RECOMMENDED_PRICING.peak, ...(limits.peak ?? {}), on: !limits.peak?.on } })} />
              </View>
              {limits.peak?.on ? (
                <>
                  <NumberField label={t.blocking.morningHours} value={limits.peak.morningH ?? 2} unit="h" min={0} max={12} decimals={1} onCommit={(n) => saveLimits({ peak: { ...limits.peak, morningH: n } })} />
                  <NumberField label={t.blocking.morningPct} value={limits.peak.morningPct ?? 50} unit="%" min={0} max={1000} onCommit={(n) => saveLimits({ peak: { ...limits.peak, morningPct: n } })} />
                  <NumberField label={t.blocking.eveningHours} value={limits.peak.eveningH ?? 2} unit="h" min={0} max={12} decimals={1} onCommit={(n) => saveLimits({ peak: { ...limits.peak, eveningH: n } })} />
                  <NumberField label={t.blocking.eveningPct} value={limits.peak.eveningPct ?? 50} unit="%" min={0} max={1000} onCommit={(n) => saveLimits({ peak: { ...limits.peak, eveningPct: n } })} />
                </>
              ) : null}
              <Link label={t.blocking.useRecommended} onPress={() => saveLimits({ surge: RECOMMENDED_PRICING.surge, peak: RECOMMENDED_PRICING.peak })} />
              <Small>{t.blocking.recommendedSub}</Small>
                </>
              ))}
              {part("bonus", t.blocking.bonus.name, bonusOn.join(" · ") || t.blocking.off, bonusPart())}
              {part("pledge", t.pledge.name, `${t.pledge.modes[pledge.mode]}${lockWhile ? ` · ${t.blocking.lockWhileShort}` : ""}`, (
                <>
              <Small>{t.pledge.sub}</Small>
              {/* Locked while blocking: no loosening a rule (or turning blocking off) while it blocks. Turning this
                  off is a loosening too, so it waits until nothing blocks. */}
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
                <View style={{ flex: 1, gap: 2 }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{t.blocking.lockWhile}</Text>
                  <Small>{t.blocking.lockWhileSub}</Small>
                </View>
                <Chip on={lockWhile} label={lockWhile ? t.blocking.on : t.blocking.off} onPress={() => {
                  if (lockWhile && blockedNow(plan, Date.now()) && !unlockActive(plan, Date.now())) { say(t.blocking.errLockWhile, "pledge"); return; }
                  if (lockWhile) guard({ lockWhile: false }, "pledge"); else run(() => saveBlocking(user.uid, { lockWhile: true }), "pledge");
                }} />
              </View>
              {(() => {
                // Nothing is saved until you tap Save, so a stray tap can't commit you.
                const d = draft ?? pledge;
                const key = COMMIT_KEY[d.mode];
                const changed = !!draft && JSON.stringify({ ...draft, at: 0 }) !== JSON.stringify({ ...pledge, at: 0 });
                const weaker = changed && commitLooser(b.commit, draft);
                return (
                  <View style={{ gap: 10 }}>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {COMMIT_MODES.map((m) => <Chip key={m} on={d.mode === m} label={t.pledge.modes[m]} onPress={() => setDraft({ ...d, mode: m })} />)}
                    </View>
                    {key ? (
                      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                        {COMMIT_CHOICES[key].map((n) => <Chip key={n} on={d[key] === n} label={key === "seconds" ? secText(n) : fill(t.pledge[key], { n })} onPress={() => setDraft({ ...d, [key]: n })} />)}
                      </View>
                    ) : null}
                    <Small tone={color.text}>{fill(t.pledge.modeSubs[d.mode], { n: key === "seconds" ? secText(d.seconds) : d[key] })}</Small>
                    {changed ? (
                      <View style={{ gap: 6 }}>
                        <Small tone={color.gold}>{weaker ? t.pledge.saveWeaker : d.mode === "off" ? t.pledge.saveOff : t.pledge.saveWarn}</Small>
                        <View style={{ flexDirection: "row", gap: 8 }}>
                          <Chip label={t.pledge.discard} onPress={() => setDraft(null)} />
                          <Chip on label={t.pledge.save} disabled={busy} onPress={() => { guard({ commit: { ...draft, at: Date.now() } }, "pledge", () => setDraft(null)); }} />
                        </View>
                      </View>
                    ) : null}
                    {committed(b) && b.commit?.at && Date.now() - b.commit.at < 10 * 60000 ? <Small>{t.pledge.grace}</Small> : null}
                  </View>
                );
              })()}
              {(b.pending ?? []).length || localPending.length ? (
                <View style={{ gap: 6, marginTop: 4 }}>
                  <Label tone={color.hi}>{t.pledge.pendingTitle}</Label>
                  {(b.pending ?? []).map((x) => (
                    <View key={x.id} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Small tone={color.text}>{`${pendingLabel(x)} · ${fill(t.pledge.pendingAt, { time: when(x.at) })}`}</Small>
                      <Link label={t.pledge.cancel} onPress={() => run(() => cancelPending(user.uid, player, x.id), "pledge")} />
                    </View>
                  ))}
                  {localPending.map(([sel, x]) => (
                    <View key={sel} style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Small tone={color.text}>{`${fill(t.pledge.pending.apps, { name: sel === ALLOWED_SEL ? t.blocking.allowed : ((b.rules ?? []).find((r) => selOf(r.id) === sel)?.name || t.blocking.rules) })} · ${fill(t.pledge.pendingAt, { time: when(x.at) })}`}</Small>
                      <Link label={t.pledge.cancel} onPress={() => { cancelSel(sel); bump((n) => n + 1); }} />
                    </View>
                  ))}
                </View>
              ) : null}
                </>
              ))}
              {part("nudge", t.instead.name, nudgeSettings(b).on ? t.blocking.on : t.blocking.off, <NudgeSettings user={user} player={player} bare />)}
              {part("adult", t.blocking.adult.name, b.adult ? t.blocking.on : t.blocking.off, (
                <>
                  <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                    <Small tone={color.text}>{t.blocking.adult.short}</Small>
                    <View style={{ flex: 1 }} />
                <Chip on={!!b.adult} label={b.adult ? t.blocking.on : t.blocking.off} onPress={() => (b.adult ? saveLimits({ adult: false }) : run(() => saveBlocking(user.uid, { adult: true, on: true }), "limits"))} />
              </View>
              <Small>{t.blocking.adult.sub}</Small>
              {b.adult && !b.on ? <Small tone={color.gold}>{t.blocking.adult.needOn}</Small> : null}
                </>
              ))}
              {part("look", t.blocking.look.name, `${t.blocking.look[b.shieldColor === "blue" ? "blue" : "red"]} · ${t.sealLook.styles[breakStyleById[player?.sealLook?.style] ? player.sealLook.style : "glass"].name}`, (
                <>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {["red", "blue"].map((k) => {
                  const on = (b.shieldColor === "blue" ? "blue" : "red") === k;
                  return <Chip key={k} on={on} label={t.blocking.look[k]} onPress={() => (on ? null : run(() => saveBlocking(user.uid, { shieldColor: k }), "look"))} />;
                })}
              </View>
              <View style={{ alignItems: "center", gap: 4, paddingVertical: 12, backgroundColor: "#151618" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15, letterSpacing: 1, color: b.shieldColor === "blue" ? "#E6F0FF" : "#FF4848" }}>{t.blocking.shieldTitle}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12, color: b.shieldColor === "blue" ? "#9FCBFF" : "#FFAAAA" }}>{t.blocking.look.sample}</Text>
              </View>
              <Small>{t.blocking.look.sub}</Small>
                  <SealLook user={user} player={player} style={{ marginTop: 8 }} />
                </>
              ))}
              {part("reset", t.blocking.reset.title, t.blocking.reset.line, (
                <StartOver goes={activeTapers(player).some((x) => x.kind === "app") ? `${t.blocking.reset.goes} ${t.blocking.reset.goesTaper}` : t.blocking.reset.goes} stays={t.blocking.reset.stays} button={t.blocking.reset.button} done={t.blocking.reset.done}
                  stop={resetStop ? fill(t.blocking.reset.stop[resetStop.why], { time: resetStop.until ? clock(resetStop.until) : "", n: resetStop.hours ?? "" }) : null}
                  onReset={startOver} errText={(e) => (String(e?.message).startsWith("reset:") ? t.blocking.reset.changed : errText(e?.message))} />
              ))}
            </FoldList>
          </ScrollView>
        </KeyboardAvoidingView>
      </SwipeBack>
      {ask ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => { ask.onNo?.(); setAsk(null); }}><KeyboardFit>
          <View style={{ flex: 1, backgroundColor: "rgba(1,4,10,0.7)", justifyContent: "center", padding: 20 }}>
            <Frame cut={12} contentStyle={{ padding: 18, gap: 12 }}>
              <Label tone={color.gold}>{t.pledge.askTitle}</Label>
              {ask.sub ? <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{ask.sub}</Text> : null}
              <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{ask.text}</Text>
              {ask.timer ? <WaitTimer seconds={ask.timer} onYes={() => { const a = ask; setAsk(null); a.onYes(); }} /> : null}
              <SysButton label={t.pledge.no} onPress={() => { ask.onNo?.(); setAsk(null); }} />
              {ask.timer ? null : (
                <Pressable accessibilityRole="button" onPress={() => { const a = ask; setAsk(null); a.onYes(); }} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.muted }}>{ask.yes}</Text>
                </Pressable>
              )}
            </Frame>
          </View>
        </KeyboardFit></Modal>
      ) : null}
      {gate ? <UnlockSheet user={user} player={player} initialPick={gate.pick} onClose={() => setGate(null)} onQuests={onQuests} /> : null}
      {picker ? (
        <PickerSheet familyActivitySelectionId={picker} includeEntireCategory={picker === ALLOWED_SEL}
          onSelectionChange={(e) => { savePickCounts(picker, e.nativeEvent); bump((n) => n + 1); }}
          onDismissRequest={() => { const sel = picker; setPicker(null); pickerClosed(sel); }} />
      ) : null}
    </Modal>
  );
}
