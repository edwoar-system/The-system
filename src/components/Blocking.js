// App blocking (build 1.8.0). Rules are stored in the database; which apps you picked stays on the phone.
// The front page is short on purpose (Dec 31, Edward: "I can't really see where to change what. It's gotten way too
// big"): what's blocked now, your rules as one line each with a switch, and five lines for the rest. Every line opens
// a page of its own, and its name says what you can change there. `page`: null (front) | "rule" (while `edit` is set)
// | "new" | "lock" | "prices" | "bonus" | "allowed" | "pledge" | "more".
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
import { Frame, Glow, Label, Switch, SysButton } from "./sys";
import { ALLOWED_SEL, PickerSheet, addListTo, authorize, authorized, cancelPending, cancelSel, commitPick, commitSave, endLock, endLockPrice, listSel, lockNow, openNow, pendingSels, pickSize, queueSel, resetBlocking, restoreSel, saveBlocking, savePickCounts, screenTimeAvailable, selLooser, selToken, syncPhone, unlockCtx } from "../lib/blocking";
import { FRIEND_MAX, friendOf } from "../game/friendAsk";
import { CAP_AFTER, CAP_COOL, CYCLE_EVERY, CYCLE_MIN, EARN_EXERCISES, EARN_MIN, EARN_REPS, earnStart, FREE_MIN, FREE_N, READ_FREE, READ_MIN, allowLine, allowOf, dealOf, earnOf, earnTarget, readOf } from "../game/allowance";
import { COMMIT_CHOICES, COMMIT_KEY, COMMIT_MODES, EDIT_OPEN_MIN, commitGate, commitOf, commitLooser, committed, loosens } from "../game/commit";
import { passesOf } from "../game/pass";
import { firstStart, shutsAll, ALL_DAYS, DEFAULT_LIMITS, LOCK_SEL, RECOMMENDED_PRICING, RULE_SLOTS, STRENGTHS, WEEKDAYS, blockedNow, limitsLooser, changeBlocked, lockActive, offBlocked, duplicateRules, ruleKey, rulePrice, MAX_SITES, parseSites, makePlan, makeRule, monitorCount, preset, resolveRule, selOf, unlockActive, unlockQuote, windowAt } from "../game/blocking";
import { dayTimes } from "../game/profile";
import { isHard } from "../game/hard";
import { todayKey } from "../game/quests";
import { nudgeSettings } from "../game/nudge";
import { activeTapers } from "../game/taper";
import { breakStyleById } from "../game/breakStyles";
import { resetBlocked } from "../game/blockReset";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";
import KeyboardFit from "./KeyboardFit";
import { tapFeel } from "../lib/haptics";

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
const PAGES = ["lock", "prices", "bonus", "allowed", "pledge", "more", "new"];
const MORE = ["lists", "nudge", "adult", "look", "reset"]; // the lines of the "more" page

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
  const [openPreset, setOpenPreset] = useState(null);
  const [editPart, setEditPart] = useState(null); // the open line of the rule you're changing: apps | when | open | free | early
  const [page, setPage] = useState(openAt ? (MORE.includes(openAt) ? "more" : PAGES.includes(openAt) ? openAt : null) : null);
  const [openPart, setOpenPart] = useState(MORE.includes(openAt) ? openAt : null); // the open line on the "more" page
  const [leaving, setLeaving] = useState(false); // going back from a rule with changes: save them?
  const scroller = useRef(null);
  const frontY = useRef(0); // back on the front page you're where you were
  const lists = b.lists ?? [];
  const pledge = commitOf(b);

  const blocked = blockedNow(plan, now);
  const quote = blocked ? unlockQuote(plan, b, now, todayKey(), player?.profile, null, unlockCtx(player, user.uid)) : null;
  const unlockedUntil = unlockActive(plan, now) ? b.unlock.until : null;
  const nowOpen = openNow(player, now);
  const lockOn = lockActive(plan, now);
  const endQ = lockOn ? endLockPrice(player, now) : null;
  const usedSlots = monitorCount(plan, now);

  // One message at a time, in a bar at the bottom: in sight wherever you are on the page.
  const say = (text) => setMsg(text);
  async function run(fn) {
    setBusy(true); setMsg(null);
    try { await fn(); } catch (e) { setMsg(errText(e?.message)); } finally { setBusy(false); }
  }
  // Limits are saved as you type; Hard mode refuses anything looser.
  function saveLimits(patch) {
    if (hard && limitsLooser(b, { ...b, ...patch })) { say(t.blocking.errHard); return; }
    if (lockWhile && blockedNow(plan, Date.now()) && !unlockActive(plan, Date.now()) && limitsLooser(b, { ...b, ...patch })) { say(t.blocking.errLockWhile); return; }
    guard(patch);
  }
  // A rule that can't change now: say until when (its own window end).
  const ruleEnd = (rule) => { const w = rule ? windowAt(resolveRule(rule, player.profile), Date.now()) : null; return w ? clock(w[1]) : ""; };
  const errText = (code, rule) => ({
    lockedNow: t.blocking.errLocked.replace("{time}", rule ? ruleEnd(rule) : blocked ? clock(blocked.until) : ""),
    hard: t.blocking.errHard, coins: t.blocking.unlockNoCoins, full: t.blocking.full, none: fill(t.blocking.noWayOut, { time: blocked ? clock(blocked.until) : "" }),
    limit: fill(t.blocking.unlockLimit, { n: limits.maxUnlocks }), off: t.blocking.errOff, autopilot: t.blocking.errAutopilot, lockWhile: t.blocking.errLockWhile,
  }[code] ?? t.blocking.errSave);

  // Commitment: a loosening change asks first (wait / coins / once); tightening saves straight away.
  const dateText = (ms) => new Date(ms).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" });
  const when = (ms) => { const d = new Date(ms); return `${dateText(ms)} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  const secText = (n) => (n < 60 ? fill(t.pledge.secs, { n }) : fill(t.pledge.mins, { n: Math.round(n / 60) }));
  const gateWords = (g) => ({ text: fill(t.pledge.ask[g.mode], { n: g.mode === "wait" ? g.hours : g.mode === "coins" ? g.coins : g.days, time: g.at ? when(g.at) : "" }), yes: fill(t.pledge.yes[g.mode], { n: g.coins }) });
  function guard(patch, after) {
    const save = () => run(async () => {
      const r = await commitSave(user.uid, patch);
      after?.();
      if (r.queued) say(fill(t.pledge.queued, { time: when(r.at) }));
      else if (r.paid) say(fill(t.pledge.paid, { n: r.paid }));
    });
    if (!committed(b) || !loosens(b, patch).length) return save();
    const g = commitGate(b);
    if (g.mode === "timer") {
      if (Date.now() < editOpen) return save();
      setAsk({ timer: g.seconds, text: fill(t.pledge.ask.timer, { n: secText(g.seconds) }), yes: t.pledge.yes.timer, onYes: () => { setEditOpen(Date.now() + EDIT_OPEN_MIN * 60000); save(); } });
      return null;
    }
    if (!g.ok) { say(fill(t.pledge.onceUsed, { date: dateText(g.nextAt) })); return null; }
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
    if (!g.ok) { restoreSel(sel, before); bump((n) => n + 1); say(`${fill(t.pledge.onceUsed, { date: dateText(g.nextAt) })} ${t.pledge.appsBack}`); return; }
    if (g.mode === "wait") {
      queueSel(sel, selToken(sel), g.at);
      restoreSel(sel, before);
      bump((n) => n + 1);
      say(fill(t.pledge.queued, { time: when(g.at) }));
      return;
    }
    setAsk({ ...gateWords(g), sub: name, onYes: () => run(async () => { await commitPick(user.uid); syncPhone(makePlan(player?.blocking, player?.profile)); }),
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
        {lists.map((l) => <Chip key={l.id} label={`+ ${l.name}`} onPress={() => { const ok = native && addListTo(sel, l.id); bump((n) => n + 1); say(fill(ok ? t.appLists.added : t.appLists.addFailed, { name: l.name })); }} />)}
      </View>
    </View>
  ) : null);

  const Chip = ({ on, label, onPress, disabled }) => (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: !!on, disabled: !!disabled }} onPress={onPress} disabled={disabled}
      style={{ minHeight: 42, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent", opacity: disabled ? 0.45 : 1 }}>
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
  // Your first rule with no way out, or one before you picked the apps that always work: it begins at its next start, not
  // halfway through tonight (game/blocking.js firstStart).
  const careful = (added) => (pickSize(ALLOWED_SEL) && (b.rules ?? []).some((r) => r.strength === "none") ? {} : firstStart(added, player?.profile, Date.now()));
  async function saveEdit() {
    const { isNew, ...rule } = edit;
    const old = (b.rules ?? []).find((r) => r.id === rule.id);
    const why = old ? changeBlocked(plan, resolveRule(old, player.profile), resolveRule(rule, player.profile), { hard, lockWhile }) : null;
    if (why) { say(errText(why, old)); return; }
    if (!resolveRule(rule, player.profile).valid) { say(t.blocking.invalid); setEditPart("when"); return; }
    // A new rule with no apps and no websites would block nothing.
    if (isNew && native && rule.apps !== "all" && !pickSize(selOf(rule.id)) && !(rule.sites ?? []).length) { say(t.blocking.pickFirst); setEditPart("apps"); return; }
    const rules = isNew ? [...(b.rules ?? []), rule] : (b.rules ?? []).map((r) => (r.id === rule.id ? rule : r));
    const later = isNew ? careful([rule]) : {};
    if (monitorCount(makePlan({ ...b, rules }, player.profile), now) > RULE_SLOTS) { say(t.blocking.tooMany); return; }
    // Your first rule turns blocking on (it used to stay off until you found the switch at the top).
    const first = isNew && !b.on && !(b.rules ?? []).some((r) => r.on);
    guard({ rules, ...(first ? { on: true } : {}), ...(Object.keys(later).length ? { exempt: { ...(b.exempt ?? {}), ...later } } : {}) }, () => { closeRule(); if (Object.keys(later).length) say(t.blocking.fromNext); });
  }
  const editRule = (r) => { if (r.auto) { say(t.blocking.errAutopilot); return; } setMsg(null); setLeaving(false); setEditPart(null); setEdit({ ...r }); };
  const newRule = () => { setMsg(null); setLeaving(false); setEditPart("apps"); setEdit({ ...makeRule({ name: "", ...ALL_DAY }), isNew: true }); };
  // Is the rule on screen different from the saved one?
  const savedRule = edit && !edit.isNew ? (b.rules ?? []).find((r) => r.id === edit.id) : null;
  const changed = !!edit && (edit.isNew || JSON.stringify(edit) !== JSON.stringify(savedRule));
  async function removeRule() {
    const old = (b.rules ?? []).find((r) => r.id === edit.id);
    const why = old ? changeBlocked(plan, resolveRule(old, player.profile), null, { hard, lockWhile }) : null;
    if (why) { say(errText(why, old)); return; }
    guard({ rules: (b.rules ?? []).filter((r) => r.id !== edit.id) }, closeRule);
  }
  async function toggleRule(rule) {
    const next = { ...rule, on: !rule.on };
    const why = changeBlocked(plan, resolveRule(rule, player.profile), resolveRule(next, player.profile), { hard, lockWhile });
    if (why) { say(errText(why, rule)); return; }
    guard({ rules: (b.rules ?? []).map((r) => (r.id === rule.id ? next : r)) });
  }
  // The editor's lines: what each choice is set to.
  const openValue = (r) => (r.strength !== "coins" ? t.blocking.strengths[r.strength] : [fill(t.blocking.priceLine, { n: r.price ?? limits.price }), r.rise ? fill(t.blocking.riseLine, { n: r.rise }) : null, !r.isNew && rulePrice(r, b, todayKey()) !== (r.price ?? limits.price) ? fill(t.blocking.nowPrice, { n: rulePrice(r, b, todayKey()) }) : null].filter(Boolean).join(", "));
  const editLine = (id, value, children) => (
    <Fold title={t.blocking.editParts[id]} value={value} open={editPart === id} onToggle={() => setEditPart(editPart === id ? null : id)}>{children}</Fold>
  );
  const hasApps = (r) => native && pickSize(selOf(r.id)) > 0;
  const presetRules = (name) => preset(name, { social: t.blocking.tierSocial, fun: t.blocking.tierFun, rest: t.blocking.tierRest, morning: t.blocking.presetMorning, socialFree: t.blocking.presetNames.socialFree.name, breaks: t.blocking.presetNames.breaks.name }, player?.profile).map((r) => ({ ...r, preset: name }));
  // A preset counts as added when its rules are there (marked, or the same settings from before the mark).
  const presetAdded = (name) => (b.rules ?? []).some((r) => r.preset === name)
    || presetRules(name).every((p) => (b.rules ?? []).some((r) => ruleKey({ ...r, name: "" }) === ruleKey({ ...p, name: "" })));
  async function addPreset(name) {
    if (presetAdded(name)) { say(t.blocking.presetAdded); return; }
    const added = presetRules(name);
    const rules = [...(b.rules ?? []), ...added];
    if (monitorCount(makePlan({ ...b, rules }, player.profile), now) > RULE_SLOTS) { say(t.blocking.tooMany); return; }
    // The priced preset has no daily unlock limit: the price is the limit.
    // Then straight to picking its apps, when it needs one kind of apps; else back to your rules.
    const picks = added.filter((r) => r.apps !== "all");
    const later = careful(added);
    guard({ rules, on: true, ...(name === "tiers" ? { maxUnlocks: 0 } : {}), ...(Object.keys(later).length ? { exempt: { ...(b.exempt ?? {}), ...later } } : {}) }, () => {
      setPage(null);
      if (native && picks.length === 1) { setEditPart("apps"); setEdit({ ...picks[0] }); }
      say(`${fill(t.blocking.presetDone, { name: t.blocking.presetNames[name].name })}${Object.keys(later).length ? ` ${t.blocking.fromNext}` : ""}`);
    });
  }
  const dupes = duplicateRules(b.rules, hasApps);
  async function removeDupes() {
    const n = dupes.length;
    // Taking out an exact copy loosens nothing, so it saves straight away.
    await run(async () => { await saveBlocking(user.uid, { rules: (b.rules ?? []).filter((r) => !dupes.includes(r.id)) }); say(fill(t.blocking.dupesDone, { n })); });
  }
  // Reset app blocking (game/blockReset.js), through your commitment. Resolves true when it happened, false when you
  // stepped back at the question.
  const startOver = () => new Promise((resolve, reject) => {
    const go = () => resetBlocking(user.uid).then(() => { setEdit(null); setDraft(null); bump((n) => n + 1); resolve(true); }, reject);
    if (!committed(b)) { go(); return; }
    const g = commitGate(b);
    if (g.mode === "timer") {
      if (Date.now() < editOpen) { go(); return; }
      setAsk({ timer: g.seconds, text: fill(t.pledge.ask.timer, { n: secText(g.seconds) }), yes: t.pledge.yes.timer, onYes: go, onNo: () => resolve(false) });
      return;
    }
    if (!g.ok) { say(fill(t.pledge.onceUsed, { date: dateText(g.nextAt) })); resolve(false); return; }
    setAsk({ ...gateWords(g), onYes: go, onNo: () => resolve(false) });
  });

  const wake = dayTimes(player?.profile).wake;
  const lockUntilWake = (() => { const d = new Date(); d.setHours(Math.floor(wake), Math.round((wake % 1) * 60), 0, 0); if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1); return d.getTime(); })();

  const bonusOn = [dealOf(b).on && t.blocking.bonus.deal, earnOf(b).on && t.blocking.bonus.earn, readOf(b).on && t.blocking.bonus.read, friendOf(b).on && t.blocking.bonus.friend].filter(Boolean);
  const resetStop = resetBlocked(b, player?.profile, { hard, now });
  const bonusPart = () => {
    const deal = dealOf(b);
    const earn = earnOf(b, earnStart(player));
    const read = readOf(b);
    const friend = friendOf(b);
    const toggle = (label, on, flip) => (
      <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
        <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{label}</Text>
        <Switch value={on} accessibilityLabel={label} onValueChange={flip} />
      </View>
    );
    const chips = (list, cur, label, onPick) => (
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {list.map((n) => <Chip key={n} on={cur === n} label={fill(label, { n })} onPress={() => onPick(n)} />)}
      </View>
    );
    return (
      <>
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

  // ---------- pages ----------
  const go = (p) => { tapFeel(); setMsg(null); setPage(p); };
  function closeRule() { setEdit(null); setLeaving(false); setPage(null); }
  // Back: from a rule with changes it asks first, from a page to the front page, from there out.
  const back = () => {
    if (edit) {
      if (changed && !leaving && !(edit.isNew && !pickedSomething(edit) && !edit.name)) { setLeaving(true); return; }
      setMsg(null);
      setEdit(null);
      setLeaving(false);
      return;
    }
    if (page) { setMsg(null); setDraft(null); setPage(null); return; }
    onClose();
  };
  const pickedSomething = (r) => r.apps === "all" || (r.sites ?? []).length > 0 || (native && pickSize(selOf(r.id)) > 0);
  // What a rule blocks, in a few words: "12 apps, 2 websites".
  const whatLine = (r) => {
    const n = native ? pickSize(selOf(r.id)) : 0;
    const sites = (r.sites ?? []).length;
    const apps = r.apps === "all" ? t.blocking.appsAll : !native ? t.blocking.appsPick : n ? fill(n === 1 ? t.blocking.appOne : t.blocking.appMany, { n }) : sites ? null : t.blocking.notPickedYet;
    return [apps, sites ? fill(sites === 1 ? t.blocking.siteOne : t.blocking.siteMany, { n: sites }) : null].filter(Boolean).join(", ");
  };
  const nameOf = (r) => r.name || t.blocking.kinds[r.kind];
  const isBlocking = (r) => !!blocked?.rules.some(({ rule }) => rule.id === r.id);
  // The next rule to start, today or tomorrow, for "nothing is blocked right now".
  const nextUp = !blocked && b.on ? (b.rules ?? []).filter((r) => r.on).map((r) => {
    const x = resolveRule(r, player?.profile);
    for (let h = 1; h <= 48; h++) { const w = windowAt(x, now + h * 1800000); if (w && w[0] > now) return { r, at: w[0] }; }
    return null;
  }).filter(Boolean).sort((x, y) => x.at - y.at)[0] ?? null : null;
  const turn = () => {
    const why = b.on ? offBlocked(plan, { hard, lockWhile }) : null;
    if (!b.on) return run(() => saveBlocking(user.uid, { on: true }));
    return why ? say(errText(["autopilot", "lockWhile"].includes(why) ? why : "off")) : guard({ on: false });
  };
  // A line of the front page: what it is, what it's set to; it opens its own page.
  const row = (id, title, value, onPress = () => go(id)) => (
    <Pressable key={id} accessibilityRole="button" onPress={onPress}
      style={({ pressed }) => ({ minHeight: 62, flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 14, paddingVertical: 10, borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.14), backgroundColor: pressed ? alpha(color.accent, 0.08) : "transparent" })}>
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 15, color: "#FFFFFF" }}>{title}</Text>
        {value ? <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{value}</Text> : null}
      </View>
      <Svg width={14} height={14} viewBox="0 0 24 24"><Path d="M9 5l7 7-7 7" fill="none" stroke={color.muted} strokeWidth={2} /></Svg>
    </Pressable>
  );
  const ruleRow = (r) => {
    const empty = native && !pickedSomething(r);
    return (
      <View key={r.id} style={{ flexDirection: "row", alignItems: "center", borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.14) }}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${t.blocking.edit} ${nameOf(r)}`} onPress={() => editRule(r)}
          style={({ pressed }) => ({ flex: 1, minHeight: 66, justifyContent: "center", gap: 2, paddingLeft: 14, paddingVertical: 10, opacity: pressed ? 0.7 : 1 })}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
            <Text numberOfLines={1} style={{ flexShrink: 1, fontFamily: font.bold, fontSize: 15, color: r.on ? "#FFFFFF" : color.muted }}>{nameOf(r)}</Text>
            {isBlocking(r) && !empty ? <Text style={{ flexShrink: 0, fontFamily: font.bodyBold, fontSize: 12, color: color.gold }}>{t.blocking.blocksNow}</Text> : null}
          </View>
          <Text numberOfLines={2} style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: empty ? color.gold : color.muted }}>{empty ? t.blocking.pickLine : `${r.auto ? `${t.blocking.autoRule}: ` : ""}${ruleLine(r, player?.profile)}. ${whatLine(r)}`}</Text>
        </Pressable>
        <View style={{ paddingHorizontal: 14 }}><Switch value={r.on} accessibilityLabel={nameOf(r)} onValueChange={() => toggleRule(r)} /></View>
      </View>
    );
  };
  const Head = ({ title, sub, right = null }) => (
    <View style={{ gap: 6 }}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
        <Text accessibilityRole="header" style={{ flex: 1, fontFamily: font.bold, fontSize: 26, lineHeight: 32, color: "#FFFFFF" }}>{title}</Text>
        {right}
      </View>
      {sub ? <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{sub}</Text> : null}
    </View>
  );
  const moreLine = (id, title, value, children) => (
    <Fold key={id} title={title} value={value} open={openPart === id} onToggle={() => { setMsg(null); setOpenPart(openPart === id ? null : id); }}>{children}</Fold>
  );

  const front = () => (
    <>
      <Head title={t.blocking.title} right={<Switch value={b.on} accessibilityLabel={t.blocking.title} disabled={busy} onValueChange={turn} />} />
      {!native ? <Small tone={color.gold}>{t.blocking.needBuild}</Small> : null}
      {native && !allowedOk ? (
        <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
          <Small tone={color.text}>{t.blocking.needAuth}</Small>
          <SysButton label={t.blocking.allow} disabled={busy} onPress={() => run(async () => { const ok = await authorize(); setAllowedOk(ok); if (ok) syncPhone(plan); else setMsg(t.blocking.authFailed); })} />
        </Frame>
      ) : null}

      {/* Now: what's blocked and until when, and the two things you can do about it. */}
      <Frame cut={12} contentStyle={{ padding: 16, gap: 8 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 19, lineHeight: 25, color: "#FFFFFF" }}>
          {!b.on ? t.blocking.isOff : blocked ? fill(t.blocking.nowBlocked, { time: clock(blocked.until) }) : unlockedUntil ? fill(t.blocking.nowUnlocked, { time: clock(unlockedUntil) }) : t.blocking.nowFree}
        </Text>
        {!b.on ? <Small tone={color.text}>{(b.rules ?? []).some((r) => r.on) ? t.blocking.offHint : t.blocking.noRules}</Small> : null}
        {blocked ? <Small tone={color.text}>{[...blocked.rules.map(({ rule }) => nameOf(rule)), ...(blocked.lock ? [t.blocking.lockName] : [])].join(", ")}</Small> : null}
        {blocked && unlockedUntil ? <Small>{nowOpen?.what === "app" ? fill(t.blocking.nowOnly, { time: clock(unlockedUntil) }) : nowOpen?.what === "block" ? fill(t.blocking.nowBlock, { time: clock(unlockedUntil), name: nowOpen.rules.map((r) => nameOf(r)).join(", ") }) : `${fill(t.blocking.nowUnlocked, { time: clock(unlockedUntil) })}. ${t.blocking.stillBlocked}`}</Small> : null}
        {nextUp ? <Small tone={color.text}>{fill(t.blocking.nextUp, { name: nameOf(nextUp.r), time: clock(nextUp.at) })}</Small> : null}
        {/* Opening something: one screen with every way (free opens, the quest gift, earn it, read first, coins, an
            emergency pass). While you're locked in only the pass still works there. */}
        {blocked ? (
          <>
            {quote?.ok ? null : quote?.reason === "cooling" ? <Small tone={color.gold}>{fill(t.gate.cooling, { time: clock(quote.until) })}</Small>
            : quote?.reason === "limit" ? <Small tone={color.gold}>{fill(t.blocking.unlockLimit, { n: limits.maxUnlocks })}</Small>
            : quote?.reason === "lock" ? <Small tone={color.gold}>{t.blocking.lockFirst}</Small>
            : <Small tone={color.gold}>{fill(t.blocking.noWayOut, { time: clock(blocked.until) })}</Small>}
            {quote?.reason === "lock" && !passesOf(player) ? null : <SysButton label={t.blocking.openGate} onPress={() => { setMsg(null); setGate({ pick: null }); }} style={{ marginTop: 4 }} />}
          </>
        ) : null}
        <Pressable accessibilityRole="button" onPress={() => go("lock")} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: -8 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{lockOn ? fill(t.blocking.locked, { time: clock(b.lockNow.until) }) : t.blocking.lockRow}</Text>
          <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.muted }}>›</Text>
        </Pressable>
      </Frame>

      {/* Something shuts every app and nothing is always allowed yet: that first. */}
      {native && allowedOk && !pickSize(ALLOWED_SEL) && shutsAll(b).length ? (
        <Frame cut={12} contentStyle={{ padding: 14, gap: 10 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 16, lineHeight: 21, color: color.gold }}>{t.blocking.allowFirst}</Text>
          <Small tone={color.text}>{fill(t.blocking.allowFirstSub, { name: shutsAll(b).map(nameOf).join(", ") })}</Small>
          <SysButton label={t.blocking.allowFirstGo} onPress={() => openPicker(ALLOWED_SEL)} />
        </Frame>
      ) : null}

      <View style={{ gap: 8 }}>
        <Label tone={color.hi}>{t.blocking.rules}</Label>
        <FoldList>
          {(b.rules ?? []).map(ruleRow)}
          <Pressable accessibilityRole="button" onPress={() => go("new")} style={({ pressed }) => ({ minHeight: 54, justifyContent: "center", paddingHorizontal: 14, borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.14), backgroundColor: pressed ? alpha(color.accent, 0.08) : "transparent" })}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: color.accent }}>{t.blocking.add}</Text>
          </Pressable>
        </FoldList>
        {dupes.length ? <Link label={fill(t.blocking.dupes, { n: dupes.length })} onPress={removeDupes} /> : null}
        {usedSlots >= RULE_SLOTS - 4 ? <Small>{fill(t.blocking.slots, { n: usedSlots, max: RULE_SLOTS })}</Small> : null}
      </View>

      <View style={{ gap: 8 }}>
        <Label tone={color.hi}>{t.blocking.moreTitle}</Label>
        <FoldList>
          {row("prices", t.blocking.pages.prices.name, fill(limits.maxUnlocks > 0 ? t.blocking.pricesLine : t.blocking.pricesLineFree, { c: limits.price, n: limits.maxUnlocks }))}
          {row("bonus", t.blocking.pages.bonus.name, bonusOn.join(", ") || t.blocking.off)}
          {row("allowed", t.blocking.pages.allowed.name, native ? (pickSize(ALLOWED_SEL) ? fill(pickSize(ALLOWED_SEL) === 1 ? t.blocking.appOne : t.blocking.appMany, { n: pickSize(ALLOWED_SEL) }) : t.blocking.notPicked) : t.blocking.pickOnPhone)}
          {row("pledge", t.blocking.pages.pledge.name, `${pledge.mode === "off" ? t.blocking.pages.pledge.off : t.pledge.modes[pledge.mode]}${lockWhile ? `, ${t.blocking.lockWhileShort}` : ""}`)}
          {row("more", t.blocking.pages.more.name, t.blocking.pages.more.line)}
        </FoldList>
      </View>
    </>
  );

  // One rule: five lines with what they're set to, each opens in place. Nothing changes until you save.
  const rulePage = () => (
    <>
      <Head title={edit.isNew ? edit.name || t.blocking.newRule : nameOf(edit)} right={edit.isNew ? null : <Switch value={edit.on} accessibilityLabel={nameOf(edit)} onValueChange={() => setEdit({ ...edit, on: !edit.on })} />} />
      {!edit.isNew && savedRule && isBlocking(savedRule) && (!native || pickedSomething(savedRule)) ? (
        <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.gold }}>{fill(t.blocking.nowBlocked, { time: ruleEnd(savedRule) })}</Text>
          {savedRule.strength !== "none" ? <SysButton label={t.blocking.openGate} onPress={() => { setMsg(null); setGate({ pick: savedRule.apps === "all" ? null : savedRule.id }); }} />
          : <Small>{fill(t.blocking.noWayOut, { time: ruleEnd(savedRule) })}</Small>}
        </Frame>
      ) : null}
      <View style={{ gap: 6 }}>
        <Small>{t.blocking.name}</Small>
        <TextInput value={edit.name} onChangeText={(name) => setEdit({ ...edit, name })} placeholder={t.blocking.namePh} placeholderTextColor={color.muted} accessibilityLabel={t.blocking.name}
          style={{ minHeight: 46, borderWidth: 1, borderColor: color.line, paddingHorizontal: 12, color: "#FFFFFF", fontFamily: font.body, fontSize: 15 }} />
      </View>
      <FoldList>
        {editLine("apps", whatLine(edit), (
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
      {!edit.isNew ? (
        <Pressable accessibilityRole="button" onPress={removeRule} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.dangerSoft }}>{t.blocking.remove}</Text>
        </Pressable>
      ) : null}
    </>
  );

  const newPage = () => (
    <>
      <Head title={t.blocking.pages.new.name} sub={t.blocking.pages.new.sub} />
      <SysButton label={t.blocking.makeOwn} onPress={newRule} />
      <Label tone={color.hi} style={{ marginTop: 6 }}>{t.blocking.presetsMore}</Label>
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
    </>
  );

  const lockPage = () => (
    <>
      <Head title={t.blocking.pages.lock.name} sub={t.blocking.pages.lock.sub} />
      {lockOn ? (
        <Frame cut={12} contentStyle={{ padding: 16, gap: 10 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{fill(t.blocking.locked, { time: clock(b.lockNow.until) })}</Text>
          {endQ?.ok ? <SysButton disabled={busy} label={endQ.price ? fill(t.blocking.endLockCoins, { c: endQ.price }) : t.blocking.endLock} onPress={() => run(() => endLock(user.uid))} />
          : <Small tone={color.gold}>{fill(t.blocking.endLockNone, { time: clock(b.lockNow.until) })}</Small>}
        </Frame>
      ) : (
        <>
          <View style={{ gap: 8 }}>
            <Label tone={color.hi}>{t.blocking.lockFor}</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {LOCK_CHIPS.map((m) => <Chip key={m} on={lockMin === m} label={m < 60 ? `${m} min` : `${m / 60} h`} onPress={() => setLockMin(m)} />)}
              <Chip on={lockMin === "wake"} label={fill(t.blocking.lockUntil, { time: fmtTime(wake) })} onPress={() => setLockMin("wake")} />
            </View>
            <NumberField label={t.blocking.orType} value={lockMin === "wake" ? null : lockMin} unit="min" min={1} max={1440} decimals={1} onCommit={setLockMin} />
          </View>
          <View style={{ gap: 8 }}>
            <Label tone={color.hi}>{t.blocking.lockWhat}</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              <Chip on={lockApps === "all"} label={t.blocking.appsAll} onPress={() => setLockApps("all")} />
              <Chip on={lockApps === "pick"} label={t.blocking.appsPick} onPress={() => setLockApps("pick")} />
            </View>
            {lockApps === "all" ? <Small>{t.blocking.appsAllSub}</Small> : <Link label={pickLabel(LOCK_SEL)} onPress={() => openPicker(LOCK_SEL)} />}
            {lockApps === "pick" ? <ListChips sel={LOCK_SEL} /> : null}
          </View>
          <View style={{ gap: 8 }}>
            <Label tone={color.hi}>{t.blocking.lockOut}</Label>
            <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
              {STRENGTHS.map((s) => <Chip key={s} on={lockStrength === s} label={t.blocking.strengths[s]} onPress={() => setLockStrength(s)} />)}
            </View>
            <Small>{t.blocking.strengthSubs[lockStrength]}</Small>
          </View>
          <SysButton disabled={busy} label={t.blocking.lockBtn} onPress={() => run(() => lockNow(user.uid, player, { until: lockMin === "wake" ? lockUntilWake : Date.now() + lockMin * 60000, apps: lockApps, strength: lockStrength }))} />
        </>
      )}
    </>
  );

  const pages = {
    lock: lockPage,
    new: newPage,
    prices: () => (
      <>
        <Head title={t.blocking.pages.prices.name} sub={t.blocking.pages.prices.sub} />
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
          <Switch value={!!limits.surge?.on} accessibilityLabel={t.blocking.surgeTitle} onValueChange={() => saveLimits({ surge: { ...RECOMMENDED_PRICING.surge, ...(limits.surge ?? {}), on: !limits.surge?.on } })} />
        </View>
        {limits.surge?.on ? (
          <>
            <NumberField label={t.blocking.surgeEvery} value={limits.surge.afterMin ?? 60} unit="min" min={5} max={600} onCommit={(n) => saveLimits({ surge: { ...limits.surge, afterMin: n } })} />
            <NumberField label={t.blocking.surgePct} value={limits.surge.pct ?? 50} unit="%" min={0} max={1000} onCommit={(n) => saveLimits({ surge: { ...limits.surge, pct: n } })} />
          </>
        ) : null}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{t.blocking.peakTitle}</Text>
          <Switch value={!!limits.peak?.on} accessibilityLabel={t.blocking.peakTitle} onValueChange={() => saveLimits({ peak: { ...RECOMMENDED_PRICING.peak, ...(limits.peak ?? {}), on: !limits.peak?.on } })} />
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
    ),
    bonus: () => (
      <>
        <Head title={t.blocking.pages.bonus.name} sub={t.blocking.bonus.sub} />
        {bonusPart()}
      </>
    ),
    allowed: () => (
      <>
        <Head title={t.blocking.pages.allowed.name} sub={t.blocking.pages.allowed.sub} />
        <SysButton label={native && pickSize(ALLOWED_SEL) ? fill(t.blocking.changePicked, { n: pickSize(ALLOWED_SEL) }) : native ? t.blocking.pickBtn : t.blocking.pickOnPhone} disabled={!native} onPress={() => openPicker(ALLOWED_SEL)} />
        {lists.length ? <ListChips sel={ALLOWED_SEL} /> : null}
      </>
    ),
    pledge: () => (
      <>
        <Head title={t.blocking.pages.pledge.name} sub={t.pledge.sub} />
        {/* Locked while blocking: no loosening a rule (or turning blocking off) while it blocks. Turning this
            off is a loosening too, so it waits until nothing blocks. */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 4 }}>
          <View style={{ flex: 1, gap: 2 }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{t.blocking.lockWhile}</Text>
            <Small>{t.blocking.lockWhileSub}</Small>
          </View>
          <Switch value={lockWhile} accessibilityLabel={t.blocking.lockWhile} onValueChange={() => {
            if (lockWhile && blockedNow(plan, Date.now()) && !unlockActive(plan, Date.now())) { say(t.blocking.errLockWhile); return; }
            if (lockWhile) guard({ lockWhile: false }); else run(() => saveBlocking(user.uid, { lockWhile: true }));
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
                    <Chip on label={t.pledge.save} disabled={busy} onPress={() => { guard({ commit: { ...draft, at: Date.now() } }, () => setDraft(null)); }} />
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
                <Link label={t.pledge.cancel} onPress={() => run(() => cancelPending(user.uid, player, x.id))} />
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
    ),
    more: () => (
      <>
        <Head title={t.blocking.pages.more.name} />
        <FoldList>
          {moreLine("lists", t.appLists.name, lists.length ? lists.map((l) => l.name).join(", ") : t.blocking.none, (
            <>
              <Small>{t.appLists.sub}</Small>
              {lists.map((l) => (
                <View key={l.id} style={{ flexDirection: "row", alignItems: "center", gap: 10, minHeight: 40, borderBottomWidth: 1, borderBottomColor: color.line }}>
                  <Text style={{ flex: 1, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{l.name}</Text>
                  <Link label={native ? (pickSize(listSel(l.id)) ? fill(t.blocking.picked, { n: pickSize(listSel(l.id)) }) : t.appLists.apps) : t.appLists.empty} onPress={() => openPicker(listSel(l.id))} />
                  <Link label={t.appLists.remove} onPress={() => run(() => saveBlocking(user.uid, { lists: lists.filter((x) => x.id !== l.id) }))} />
                </View>
              ))}
              <View style={{ flexDirection: "row", gap: 8, alignItems: "center" }}>
                <TextInput value={listName} onChangeText={setListName} placeholder={t.appLists.namePh} placeholderTextColor={color.muted} accessibilityLabel={t.appLists.namePh} maxLength={24}
                  style={{ flex: 1, minHeight: 44, borderWidth: 1, borderColor: color.line, paddingHorizontal: 10, color: "#FFFFFF", fontFamily: font.body, fontSize: 14 }} />
                <Chip label={t.appLists.add} disabled={!listName.trim() || busy} onPress={() => { const id = Date.now().toString(36); run(async () => { await saveBlocking(user.uid, { lists: [...lists, { id, name: listName.trim() }] }); setListName(""); openPicker(listSel(id)); }); }} />
              </View>
              <View style={{ marginTop: 4, padding: 10, borderWidth: 1, borderColor: color.line, gap: 4 }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: "#FFFFFF" }}>{t.appLists.tipTitle}</Text>
                <Small>{t.appLists.tip}</Small>
              </View>
            </>
          ))}
          {moreLine("nudge", t.instead.name, nudgeSettings(b).on ? t.blocking.on : t.blocking.off, <NudgeSettings user={user} player={player} bare />)}
          {moreLine("adult", t.blocking.adult.name, b.adult ? t.blocking.on : t.blocking.off, (
            <>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                <Small tone={color.text}>{t.blocking.adult.short}</Small>
                <View style={{ flex: 1 }} />
                <Switch value={!!b.adult} accessibilityLabel={t.blocking.adult.name} onValueChange={() => (b.adult ? saveLimits({ adult: false }) : run(() => saveBlocking(user.uid, { adult: true, on: true })))} />
              </View>
              <Small>{t.blocking.adult.sub}</Small>
              {b.adult && !b.on ? <Small tone={color.gold}>{t.blocking.adult.needOn}</Small> : null}
            </>
          ))}
          {moreLine("look", t.blocking.look.name, `${t.blocking.look[b.shieldColor === "blue" ? "blue" : "red"]}, ${t.sealLook.styles[breakStyleById[player?.sealLook?.style] ? player.sealLook.style : "glass"].name}`, (
            <>
              <View style={{ flexDirection: "row", gap: 6 }}>
                {["red", "blue"].map((k) => {
                  const on = (b.shieldColor === "blue" ? "blue" : "red") === k;
                  return <Chip key={k} on={on} label={t.blocking.look[k]} onPress={() => (on ? null : run(() => saveBlocking(user.uid, { shieldColor: k })))} />;
                })}
              </View>
              <View style={{ alignItems: "center", gap: 4, paddingVertical: 12, backgroundColor: "#151618" }}>
                <Text style={{ fontFamily: font.bold, fontSize: 15, letterSpacing: 1, color: b.shieldColor === "blue" ? color.hi : "#FF4848" }}>{t.blocking.shieldTitle}</Text>
                <Text style={{ fontFamily: font.body, fontSize: 12, color: b.shieldColor === "blue" ? color.accent : "#FFAAAA" }}>{t.blocking.look.sample}</Text>
              </View>
              <Small>{t.blocking.look.sub}</Small>
              <SealLook user={user} player={player} style={{ marginTop: 8 }} />
            </>
          ))}
          {moreLine("reset", t.blocking.reset.title, t.blocking.reset.line, (
            <StartOver goes={activeTapers(player).some((x) => x.kind === "app") ? `${t.blocking.reset.goes} ${t.blocking.reset.goesTaper}` : t.blocking.reset.goes} stays={t.blocking.reset.stays} button={t.blocking.reset.button} done={t.blocking.reset.done}
              stop={resetStop ? fill(t.blocking.reset.stop[resetStop.why], { time: resetStop.until ? clock(resetStop.until) : "", n: resetStop.hours ?? "" }) : null}
              onReset={startOver} errText={(e) => (String(e?.message).startsWith("reset:") ? t.blocking.reset.changed : errText(e?.message))} />
          ))}
        </FoldList>
      </>
    ),
  };
  const where = edit ? "rule" : page;
  // Coming back to the front page: where you were, not at the top.
  useEffect(() => {
    if (where || !frontY.current) return undefined;
    const id = setTimeout(() => scroller.current?.scrollTo({ y: frontY.current, animated: false }), 30);
    return () => clearTimeout(id);
  }, [where]);

  return (
    <Modal animationType="slide" visible onRequestClose={back}>
      <SwipeBack home onBack={back}>
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView key={where ?? "front"} ref={scroller} keyboardShouldPersistTaps="handled" scrollEventThrottle={100} onScroll={where ? undefined : (e) => { frontY.current = e.nativeEvent.contentOffset.y; }}
            contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + (edit || msg ? 130 : 30), paddingHorizontal: 14, gap: 16, maxWidth: 560, width: "100%", alignSelf: "center" }}>
            <Glow height={360} at={0.2} />
            <Pressable accessibilityRole="button" onPress={back} hitSlop={8} style={{ minHeight: 44, flexDirection: "row", alignItems: "center", gap: 6, alignSelf: "flex-start" }}>
              <Svg width={18} height={18} viewBox="0 0 24 24"><Path d="M15 5l-7 7 7 7" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{edit && page === "new" ? t.blocking.pages.new.name : where ? t.blocking.title : t.blocking.back}</Text>
            </Pressable>
            {edit ? rulePage() : page ? pages[page]() : front()}
          </ScrollView>
          {/* At the bottom, always in sight: what just happened, and for a rule its save button. */}
          {msg || (edit && (changed || leaving)) ? (
            <View style={{ borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.35), backgroundColor: color.panelBottom, paddingHorizontal: 14, paddingTop: 12, paddingBottom: insets.bottom + 12, gap: 10 }}>
              <View style={{ width: "100%", maxWidth: 532, alignSelf: "center", gap: 10 }}>
                {msg ? <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.gold }}>{msg}</Text> : null}
                {edit && leaving ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{t.blocking.leaveAsk}</Text> : null}
                {edit && (changed || leaving) ? (
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <SysButton label={t.blocking.save} onPress={saveEdit} disabled={busy || !edit.days.length} style={{ flex: 1 }} />
                    {leaving ? <SysButton label={t.blocking.dontSave} tone={color.line} onPress={() => { setMsg(null); setEdit(null); setLeaving(false); }} style={{ flex: 1 }} /> : null}
                  </View>
                ) : null}
              </View>
            </View>
          ) : null}
        </KeyboardAvoidingView>
      </SwipeBack>
      {ask ? (
        <Modal transparent animationType="fade" visible onRequestClose={() => { ask.onNo?.(); setAsk(null); }}><KeyboardFit>
          <View style={{ flex: 1, backgroundColor: alpha(color.bg, 0.7), justifyContent: "center", padding: 20 }}>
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
