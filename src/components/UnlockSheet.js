// The unlock screen: what seals your apps right now and every way to open them, in one place.
// Opened from the block screen's notification, App blocking, the shop and thesystem://do/unlock.
// Ways (game/allowance.js, game/blocking.js waysOf): a free open (the rule's free opens or "free every"), the
// quest gift (all main quests done), Earn it (push-ups), Read first (a short lesson, then free minutes) and Break
// the seal (coins). Each ends in the seal you hold (Unlock.js), so opening an app is always a moment to think.
import { LANGUAGE_SKILLS } from "../game/languages";
import { useEffect, useMemo, useRef, useState } from "react";
import { Image, Modal, Pressable, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import SwipeBack from "./SwipeBack";
import Unlock from "./Unlock";
import { FriendAskFlow } from "./FriendAsk";
import { pendingAskId } from "../game/friendAsk";
import RepCamera from "./RepCamera";
import { Coins, Frame, Glow, Label, SysButton } from "./sys";
import { cameraCounts } from "../lib/repCamera";
import { PickerSheet, bestOnly, catSel, catsReady, forgetPicks, openNow, pickSize, prepareBlock, prepareOnly, savePickCounts, screenTimeAvailable, spendPass, tappedApp, unlockCtx, unlockFor } from "../lib/blocking";
import { completeQuest } from "../lib/day";
import { trainEarned } from "../lib/train";
import { DEFAULT_LIMITS, ONLY_FACTOR, ONLY_SEL, TAPPED_SEL, UNLOCK_STEPS, blockedNow, howMax, makePlan, onlyQuotes, splitWays, unlockActive, unlockPrice, unlockQuote, waysOf } from "../game/blocking";
import { allowOf, earnChoices, earnTarget, ruleAllow, usageOf } from "../game/allowance";
import { injuryParts } from "../game/injury";
import { PASS_DAYS, PASS_MIN, passState, passesOf } from "../game/pass";
import { todayKey } from "../game/quests";
import { QUOTES } from "../game/quotes";
import { SCHOOLS } from "../game/philo";
import { doneFeel, tapFeel } from "../lib/haptics";
import UpdatePill from "./UpdatePill";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const hm = (ms) => { const d = new Date(ms); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
const mins = (m) => (Number.isInteger(m) ? String(m) : String(Math.round(m * 10) / 10));
const SHORT_QUOTES = QUOTES.filter((q) => q.text.length <= 90);
const LESSONS = SCHOOLS.flatMap((s) => s.lessons.map((l, idx) => ({ ...l, school: s.name, schoolId: s.id, idx })));
const SEAL = require("../../assets/seal-shield.png");

// A lesson for "Read first": one you haven't read yet if there is one, different from unlock to unlock.
function lessonFor(player, seed) {
  const read = player?.philoRead ?? {};
  const unread = LESSONS.filter((l) => !(read[l.schoolId] ?? []).includes(l.idx));
  const pool = unread.length ? unread : LESSONS;
  return pool[Math.abs(seed) % pool.length];
}

// Corner brackets around the ways card, like the System's windows.
function Brackets({ children, color }) {
  const c = { position: "absolute", width: 14, height: 14, borderColor: color };
  return (
    <View style={{ borderWidth: 1, borderColor: alpha(color.accent, 0.28), backgroundColor: alpha(color.panelBottom, 0.7) }}>
      <View style={[c, { top: -1, left: -1, borderTopWidth: 2, borderLeftWidth: 2 }]} />
      <View style={[c, { bottom: -1, right: -1, borderBottomWidth: 2, borderRightWidth: 2 }]} />
      {children}
    </View>
  );
}

export default function UnlockSheet({ user, player, initialPick = null, onClose, onOpenBlocking, onQuests }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);
  const [pick, setPick] = useState(initialPick);
  const [minutes, setMinutes] = useState(15);
  const [step, setStep] = useState(null); // null | "read" | "earn" | "friend"
  const [seal, setSeal] = useState(null); // { how, minutes, cost, proof }
  const [msg, setMsg] = useState(null);
  const [busy, setBusy] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  // What opens (Dec 29, Edward: "I open Insta for 15 minutes and all other blocked apps open too"): only the app you
  // tapped or picked, wherever the phone can do that (game/blocking.js ONLY_SEL). A whole block is a choice you make:
  // here, or by tapping Unlock on that block (initialPick).
  const [only, setOnly] = useState(!initialPick);
  const [picking, setPicking] = useState(null); // Apple's list: "only" (the apps to open) | "cats" (a block's categories, once)
  const [onlyInfo, setOnlyInfo] = useState(null); // null: nothing picked yet; { pick, n }: the block it's in, how many open; { n: 0 }: not sealed
  // Build 1.11.0: the app you tapped on the block screen (in the last 10 minutes) can be the only one that opens.
  const [tapped] = useState(() => tappedApp());
  const [src, setSrc] = useState(tapped ? "tapped" : "pick"); // what "only" opens: the tapped app or your own pick
  const srcSel = src === "tapped" ? TAPPED_SEL : ONLY_SEL;
  const granted = useRef(false);
  const [tickedFor, setTickedFor] = useState(null); // the block whose category you just ticked (to say so when it was the wrong one)

  const b = player?.blocking ?? {};
  const limits = { ...DEFAULT_LIMITS, ...b };
  const date = todayKey();
  const plan = makePlan(b, player?.profile, now);
  const blocked = blockedNow(plan, now);
  const ctx = unlockCtx(player, user.uid);
  // Only on the phone (Apple's picker): the options that can open single apps. The one your app is in is found for you.
  const quotes = blocked && screenTimeAvailable() ? onlyQuotes(plan, b, now, date, player?.profile, ctx, initialPick) : [];
  const onlyCan = quotes.length > 0;
  const onlyMode = only && onlyCan;
  const quote = blocked ? unlockQuote(plan, b, now, date, player?.profile, onlyMode ? onlyInfo?.pick ?? quotes[0].chosen : pick, ctx) : null;
  const ways = waysOf(quote);
  // The best ways first; the rest wait under "More ways" (KISS, Dec 25).
  const { top, more } = splitWays(ways);
  // Free opens, the quest gift, earn it and read first give their own length; paying takes the length you pick.
  const minsFor = (h) => (h === "pay" ? Math.min(minutes, howMax(quote, h)) : howMax(quote, h));
  // Paying is on screen (the chips and the coin notes only matter then).
  const payShown = top.includes("pay") || (more.includes("pay") && moreOpen);
  const coins = player?.coins ?? 0;
  const usage = usageOf(b, date);
  const seed = Math.floor(now / 60000);
  // The quote on the wait screen: your own and starred quotes first (2 in 3 times when you have them), else a short one.
  const ownPool = [...(player?.myQuotes ?? []), ...QUOTES.filter((q) => (player?.favQuotes ?? []).includes(q.id))];
  const words = { question: t.blocking.questions[seed % t.blocking.questions.length],
    quote: ownPool.length && seed % 3 !== 2 ? ownPool[(seed * 7) % ownPool.length] : SHORT_QUOTES[(seed * 7) % SHORT_QUOTES.length] };

  const ruleById = Object.fromEntries((b.rules ?? []).map((r) => [r.id, r]));
  const nameOf = (id) => { const r = ruleById[id]; return r ? r.name || t.blocking.kinds[r.kind] : ""; };
  const optName = (o) => (o.id === "all" ? t.blocking.optAll : o.id === "rest" ? t.blocking.optRest : nameOf(o.id));
  const openLine = (o) => (o ? fill(o.what === "app" ? t.gate.onlyOpen : o.what === "block" ? t.gate.blockOpen : t.gate.partOpen, { time: hm(o.until), name: o.rules.map((r) => nameOf(r.id)).join(", ") }) : "");
  const sealedNames = blocked ? [...blocked.rules.map(({ rule }) => rule.name || t.blocking.kinds[rule.kind]), ...(blocked.lock ? [t.blocking.lockName] : [])] : [];
  const chosenRules = (quote?.ruleIds ?? []).map((id) => ruleById[id]).filter(Boolean);
  const opens = chosenRules.reduce((n, r) => n + (usage.n[r.id] ?? 0) + (usage.free[r.id] ?? 0), 0);
  const capRule = chosenRules.find((r) => allowOf(r).cap);
  const remain = Math.max(0, ctx.mainsAll - ctx.mainsDone);
  const camera = cameraCounts();
  const injured = injuryParts(player);

  const onlyOn = onlyMode && (onlyInfo?.n ?? 0) > 0;
  const sealedPicks = (blocked?.rules ?? []).filter(({ rule }) => rule.apps !== "all").map(({ rule }) => rule.id);
  const workOut = (from) => (from === "tapped" ? bestOnly(quotes, TAPPED_SEL, sealedPicks) : bestOnly(quotes, ONLY_SEL));
  // Start with the app you tapped on its block screen. When iOS didn't say which (a whole category or all apps are
  // blocked), you pick it, always from an empty list: the apps of last time came along with the new one (Dec 29,
  // Edward: "when I open Brave, Instagram and TikTok also get unlocked").
  const started = useRef(false);
  useEffect(() => {
    if (!onlyCan || started.current) return;
    started.current = true;
    const mine = tapped ? workOut("tapped") : null;
    setSrc(mine ? "tapped" : "pick");
    setOnlyInfo(mine);
  }, [onlyCan]); // eslint-disable-line react-hooks/exhaustive-deps
  // What's sealed changed while this is open (a block started or ended): work it out again.
  const quotesKey = quotes.map((q) => `${q.chosen}:${(q.only.in ?? ["*"]).join(",")}:${q.only.out.join(",")}`).join("|");
  useEffect(() => { if (started.current && onlyMode && onlyInfo) setOnlyInfo(workOut(src) ?? { n: 0 }); }, [quotesKey]); // eslint-disable-line react-hooks/exhaustive-deps
  // A whole block with a category in it, under an all-apps block: its category has to be ticked once (lib catSel).
  const needCats = !onlyMode && quote?.needs === "cats" && !catsReady(quote.chosen);
  const wholeNote = !quote?.ok ? null : needCats ? fill(tickedFor === quote.chosen ? t.gate.catsNone : t.gate.catsFirst, { name: nameOf(quote.chosen) })
    : quote.chosen === "all" || quote.options.length === 1 && quote.chosen === "rest" ? t.gate.wholeAll
      : quote.chosen === "rest" ? t.gate.wholeRest : fill(t.gate.onlyThis, { name: nameOf(quote.chosen) });
  const afterPick = () => {
    if (picking === "cats") { setTickedFor(quote.chosen); setPicking(null); setMsg(null); return; }
    setPicking(null); setSrc("pick"); setOnlyInfo(workOut("pick") ?? (pickSize(ONLY_SEL) > 0 ? { n: 0 } : null)); setMsg(null);
  };
  // `way`: the way you tapped before an app was picked; it goes on with that by itself once there's one.
  const [way, setWay] = useState(null);
  const pickApp = (h = null) => { forgetPicks(ONLY_SEL); setSrc("pick"); setOnlyInfo(null); setWay(h); setPicking("only"); };
  const errText = (code) => t.gate.errors[code] ?? t.gate.errors.failed;
  async function usePass() {
    setBusy(true);
    try { await spendPass(user.uid); doneFeel(); setMsg(fill(t.pass.used, { min: PASS_MIN })); } catch (e) { setMsg(errText(e?.message)); } finally { setBusy(false); }
  }
  // The last step of every way: the seal you hold.
  const openSeal = (h, proof = {}) => { setMsg(null); const x = h === "friend" ? Math.min(minsFor(h), proof.minutes ?? 0) : minsFor(h); setSeal({ how: h, minutes: x, cost: unlockPrice(quote, x, h, onlyOn), proof: onlyOn ? { ...proof, only: true } : proof }); };
  const choose = (h) => {
    tapFeel();
    // "Only apps I pick" with nothing (usable) picked yet: pick first.
    if (onlyMode && !onlyOn) { pickApp(h); return; }
    if (needCats) { setWay(h); setPicking("cats"); return; }
    if (h === "read") setStep("read");
    else if (h === "earn") setStep("earn");
    else if (h === "friend") setStep("friend");
    else openSeal(h);
  };
  const ready = onlyMode ? onlyOn : !needCats;
  useEffect(() => {
    if (!way || picking) return;
    setWay(null);
    if (ready && ways.includes(way)) choose(way);
  }, [way, picking, ready]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- Rows ----
  const Row = ({ id, title, sub, right, rightTone }) => (
    <Pressable accessibilityRole="button" disabled={busy} onPress={() => choose(id)}
      style={({ pressed }) => ({ flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 14, paddingHorizontal: 14,
        borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.12), backgroundColor: pressed ? alpha(color.accent, 0.08) : "transparent" })}>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 16, color: "#FFFFFF" }}>{title}</Text>
        {sub ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{sub}</Text> : null}
      </View>
      {typeof right === "number" ? <Coins value={right} size={18} /> : <Text style={{ fontFamily: font.bold, fontSize: 15, letterSpacing: 1, color: rightTone ?? color.accent }}>{right}</Text>}
    </Pressable>
  );
  const freeSub = () => {
    const r = chosenRules.find((x) => x.strength === "coins");
    if (!r) return null;
    const a = ruleAllow(r, usage, now);
    return a.freeHow === "cycle" ? fill(t.gate.subFreeCycle, { every: a.cycle.every }) : a.free ? fill(t.gate.subFreeOpens, { left: a.freeLeft, n: a.free.n }) : null;
  };
  const rowOf = (h) => {
    const x = minsFor(h);
    if (h === "free") return <Row key={h} id={h} title={`${t.gate.ways.free} · ${mins(x)} min`} sub={freeSub()} right={t.gate.free} />;
    if (h === "quests") return <Row key={h} id={h} title={`${t.gate.ways.quests} · ${mins(x)} min`} sub={fill(t.gate.subQuests, { m: quote.deal.free })} right={t.gate.free} />;
    if (h === "earn") {
      const ch = earnChoices(quote.earn, injured);
      if (!ch.length) return null; // an injury with no sport for now: nothing to earn it with
      const one = ch.length === 1 ? ch[0] : null;
      const what = one ? fill(t.gate.earnEx[one.id], { n: earnTarget(quote.earn, one.id) }) : t.gate.earnAny;
      return <Row key={h} id={h} title={`${t.gate.ways.earn} · ${what}`} sub={fill(one?.cam && camera ? t.gate.subEarnCam : one ? t.gate.subEarn : t.gate.subEarnAny, { left: quote.earn.left })} right={fill(t.gate.freeMin, { m: mins(x) })} />;
    }
    if (h === "read") return <Row key={h} id={h} title={`${t.gate.ways.read} · ${fill(t.gate.readMins, { m: quote.read.min })}`} sub={fill(t.gate.subRead, { m: quote.read.min, left: quote.read.left })} right={fill(t.gate.freeMin, { m: mins(x) })} />;
    if (h === "friend") return <Row key={h} id={h} title={`${t.gate.ways.friend} · ${fill(t.gate.upTo, { m: mins(x) })}`} sub={pendingAskId(player, now) ? t.gate.subFriendWaiting : fill(t.gate.subFriend, { left: quote.friend.left })} right={t.gate.free} />;
    const price = quote.coins ? unlockPrice(quote, x, "pay", onlyOn) : 0;
    return <Row key={h} id={h} title={`${t.gate.ways.pay} · ${mins(x)} min`} sub={quote.coins ? fill(t.gate.subPay, { n: Math.max(0, coins - price) }) : t.gate.subPayFree} right={quote.coins ? price : t.gate.free} />;
  };
  // How long, for paying: right above the pay row, wherever it is (first = nothing above it in the card).
  const howLong = (first) => (
    <View key="howLong" style={[{ paddingHorizontal: 14, paddingTop: first ? 0 : 12, paddingBottom: 12, gap: 8 },
      first ? null : { borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.12) }]}>
      <Label tone={color.hi}>{t.gate.howLong}</Label>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
        {[...new Set([5, ...UNLOCK_STEPS])].filter((x) => x <= quote.max).map((x) => {
          const on = Math.min(minutes, quote.max) === x;
          return (
            <Pressable key={x} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setMinutes(x)}
              style={{ minHeight: 40, minWidth: 56, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{`${x} min`}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
  const rowsOf = (list, firstInCard) => list.flatMap((h, i) => (h === "pay" ? [howLong(firstInCard && i === 0), rowOf(h)] : [rowOf(h)]));
  const rows = quote?.ok ? rowsOf(top, true) : null;

  // ---- Read first: one lesson, a few minutes ----
  if (step === "read" && quote?.ok) {
    return (
      <ReadFirst player={player} minutes={quote.read.min} free={howMax(quote, "read")} seed={opens + Math.floor(now / 86400000)}
        onSkip={() => setStep(null)} onClose={onClose}
        onDone={(readMs, task) => {
          setStep(null);
          // Meditating, a language or stretching also counts as a session of that skill (stats and quests).
          if (task?.skill) completeQuest(user.uid, `did:${task.skill}:train:${quote.read.min}`, "did").catch(() => {});
          openSeal("read", { readMs });
        }} />
    );
  }

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView contentContainerStyle={{ paddingTop: insets.top + 6, paddingBottom: insets.bottom + 30, paddingHorizontal: 16, maxWidth: 520, width: "100%", alignSelf: "center", gap: 14 }}>
            <Glow height={460} at={0.24} />
            <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
              <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.gate.back}`}</Text>
              </Pressable>
              <Coins value={coins} size={20} />
            </View>
            <UpdatePill />

            {/* NOTICE */}
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10, marginTop: 4 }}>
              <View style={{ flex: 1, height: 1, backgroundColor: color.frame, opacity: 0.6 }} />
              <View style={{ borderWidth: 1, borderColor: color.frame, paddingHorizontal: 18, paddingVertical: 6 }}>
                <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 15, letterSpacing: 6, color: "#FFFFFF" }}>{t.gate.notice}</Text>
              </View>
              <View style={{ flex: 1, height: 1, backgroundColor: color.frame, opacity: 0.6 }} />
            </View>

            <View style={{ alignItems: "center", gap: 8 }}>
              <Image source={SEAL} accessibilityIgnoresInvertColors style={{ width: 132, height: 132 }} />
              <Text style={{ textAlign: "center", fontFamily: font.bold, fontSize: 22, color: "#FFFFFF" }}>
                {blocked ? fill(sealedNames.length > 1 ? t.gate.sealedMany : t.gate.sealedOne, { name: sealedNames[0], names: sealedNames.join(", ") })
                  : unlockActive(plan, now) ? fill(t.gate.open, { time: hm(b.unlock.until) }) : t.gate.nothing}
              </Text>
              {blocked ? (
                <Text style={{ textAlign: "center", fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>
                  {[fill(t.gate.until, { time: hm(blocked.until) }), opens ? fill(t.gate.opened, { n: opens }) : null,
                    capRule ? fill(t.gate.capUse, { used: Math.round(usage.min[capRule.id] ?? 0), after: allowOf(capRule).cap.after, cool: allowOf(capRule).cap.cool }) : null].filter(Boolean).join(" · ")}
                </Text>
              ) : <Text style={{ textAlign: "center", fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{t.gate.nothingSub}</Text>}
              {blocked && unlockActive(plan, now) ? (
                <Text style={{ textAlign: "center", fontFamily: font.bodyBold, fontSize: 13, lineHeight: 19, color: color.gold }}>{openLine(openNow(player, now))}</Text>
              ) : null}
            </View>

            {msg ? <Text accessibilityLiveRegion="polite" style={{ textAlign: "center", fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{msg}</Text> : null}

            {blocked && quote && !quote.ok ? (
              <Frame cut={12} contentStyle={{ padding: 16, gap: 6 }}>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>
                  {quote.reason === "cooling" ? fill(t.gate.cooling, { time: hm(quote.until) }) : quote.reason === "limit" ? t.gate.limit : quote.reason === "work" ? t.gate.work : quote.reason === "lock" ? fill(t.gate.lock, { time: hm(quote.until) })
                    : (blocked.rules ?? []).some(({ rule }) => rule.auto === "ap") ? fill(t.gate.apNone, { time: hm(blocked.until) }) : fill(t.gate.none, { time: hm(blocked.until) })}
                </Text>
              </Frame>
            ) : null}

            {quote?.ok ? (
              <Brackets color={color.frame}>
                {onlyCan ? (
                  <View style={{ paddingHorizontal: 14, paddingTop: 14, paddingBottom: 12, gap: 8 }}>
                    <Label tone={color.hi}>{t.gate.whatOpens}</Label>
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {[...(tapped ? ["tapped"] : []), "pick", "whole"].map((v) => {
                        const on = v === "whole" ? !only : only && src === v;
                        const label = v === "whole" ? (quote.options.length > 1 ? t.gate.openWhole : quote.options[0].id === "rest" ? t.gate.openAllApps : fill(t.gate.openAll, { name: optName(quote.options[0]) })) : v === "pick" ? t.gate.openPick : tapped?.name ? fill(t.gate.openTapped, { name: tapped.name }) : t.gate.openTappedNone;
                        return (
                          <Pressable key={v} accessibilityRole="radio" accessibilityState={{ selected: on }}
                            onPress={() => {
                              tapFeel(); setMsg(null);
                              if (v === "whole") { setOnly(false); return; }
                              setOnly(true);
                              if (v === "tapped") { setSrc(v); setOnlyInfo(workOut(v) ?? { n: 0 }); } else pickApp();
                            }}
                            style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
                            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
                          </Pressable>
                        );
                      })}
                    </View>
                    {only ? <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 12, lineHeight: 17, color: onlyOn && onlyInfo.n === 1 ? color.text : color.gold }}>
                        {onlyOn ? fill(src === "tapped" ? t.gate.onlyTapped : onlyInfo.n === 1 ? t.gate.onlyOne : t.gate.onlyMany, { n: onlyInfo.n, pct: Math.round((1 - ONLY_FACTOR) * 100) })
                            : src === "tapped" ? t.gate.tappedNone : onlyInfo?.cats ? t.gate.onlyCats : onlyInfo ? t.gate.onlyNone : t.gate.onlyFirst}
                      </Text>
                      {src === "pick" ? (
                        <Pressable accessibilityRole="button" onPress={() => { tapFeel(); pickApp(); }} style={{ minHeight: 40, justifyContent: "center" }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{onlyInfo ? t.gate.onlyChange : t.gate.onlyPickNow}</Text>
                        </Pressable>
                      ) : null}
                    </View> : null}
                  </View>
                ) : null}
                {!onlyMode ? (
                  <View style={{ paddingHorizontal: 14, paddingTop: onlyCan ? 0 : 14, paddingBottom: 14, gap: 8 }}>
                    {quote.options.length > 1 ? <Label tone={color.hi}>{t.gate.which}</Label> : null}
                    {quote.options.length > 1 ? <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
                      {quote.options.map((o) => {
                        const on = quote.chosen === o.id;
                        return (
                          <Pressable key={o.id} accessibilityRole="button" accessibilityState={{ selected: on, disabled: !!o.cool }} disabled={!!o.cool} onPress={() => setPick(o.id)}
                            style={{ minHeight: 40, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.14) : "transparent", opacity: o.cool ? 0.4 : 1 }}>
                            <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.muted }}>
                              {o.cool ? fill(t.gate.optCool, { name: optName(o), time: hm(o.cool) }) : o.free ? fill(t.gate.optFree, { name: optName(o) }) : fill(t.gate.optPrice, { name: optName(o), n: o.per15 })}
                            </Text>
                          </Pressable>
                        );
                      })}
                    </View> : null}
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
                      <Text style={{ flex: 1, fontFamily: font.body, fontSize: 12, lineHeight: 17, color: needCats || quote.chosen === "all" ? color.gold : color.text }}>{wholeNote}</Text>
                      {quote.needs === "cats" ? (
                        <Pressable accessibilityRole="button" onPress={() => { tapFeel(); setPicking("cats"); }} style={{ minHeight: 40, justifyContent: "center" }}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{needCats ? t.gate.catsPick : t.gate.catsAgain}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  </View>
                ) : null}
                {rows}
                {more.length ? (
                  <Pressable accessibilityRole="button" accessibilityState={{ expanded: moreOpen }} onPress={() => { tapFeel(); setMoreOpen((v) => !v); }}
                    style={{ minHeight: 48, paddingHorizontal: 14, justifyContent: "center", borderTopWidth: 1, borderTopColor: alpha(color.accent, 0.12) }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{moreOpen ? t.gate.fewerWays : fill(t.gate.moreWays, { n: more.length })}</Text>
                  </Pressable>
                ) : null}
                {more.length && moreOpen ? rowsOf(more, false) : null}
              </Brackets>
            ) : null}

            {quote?.ok ? (
              <View style={{ gap: 4 }}>
                {payShown && quote.deal && quote.deal.all > 0 ? (
                  <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: quote.deal.pct ? color.gold : color.muted }}>
                    {quote.deal.pct ? fill(t.gate.deal, { done: quote.deal.done, all: quote.deal.all, pct: quote.deal.pct }) : fill(t.gate.dealNone, { pct: (b.deal?.pct ?? 10), max: (b.deal?.max ?? 50) })}
                  </Text>
                ) : null}
                {payShown && quote.coins && quote.parts?.length ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.gold }}>{quote.parts.map((x) => fill(t.blocking.surcharge[x.kind], { pct: x.pct, used: x.used })).join(" · ")}</Text> : null}
                {payShown && quote.coins && !quote.free && Number.isFinite(quote.nextFree) && quote.nextFree > now ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.gate.nextFree, { time: hm(quote.nextFree) })}</Text> : null}
                {payShown && quote.left != null && quote.coins ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{fill(t.blocking.unlocksLeft, { n: quote.left })}</Text> : null}
                {quote.chosen === "all" && !onlyMode && quote.stillBlocked ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.gate.stillBlocked}</Text> : null}
              </View>
            ) : null}

            {/* Emergency pass: opens everything for 30 minutes, once a week. */}
            {blocked && passesOf(player) > 0 ? (() => {
              const ps = passState(player);
              return (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10, padding: 12, borderWidth: 1, borderColor: "rgba(246,180,90,0.45)" }}>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.gold }}>{fill(t.pass.have, { n: passesOf(player) })}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{ps.ok ? fill(t.pass.sub, { min: PASS_MIN }) : fill(t.gate.passWait, { days: PASS_DAYS })}</Text>
                  </View>
                  <SysButton label={t.pass.use} disabled={!ps.ok || busy} onPress={usePass} style={{ minHeight: 44, minWidth: 90 }} />
                </View>
              );
            })() : null}

            <Text style={{ textAlign: "center", fontFamily: font.body, fontSize: 13, color: color.text, marginTop: 6 }}>
              {ctx.mainsAll ? (remain === 0 ? t.gate.allDone : remain === 1 ? t.gate.remainOne : fill(t.gate.remain, { n: remain })) : ""}
            </Text>
            {onQuests ? <SysButton label={t.gate.toQuests} onPress={() => { onClose(); onQuests(); }} /> : null}
            {onOpenBlocking ? (
              <Pressable accessibilityRole="button" onPress={() => { onClose(); onOpenBlocking(); }} style={{ minHeight: 44, alignItems: "center", justifyContent: "center" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{t.gate.settings}</Text>
              </Pressable>
            ) : null}
          </ScrollView>
        </View>
      </SwipeBack>

      {step === "friend" && quote?.ok ? (
        <FriendAskFlow user={user} player={player} max={howMax(quote, "friend")}
          apps={chosenRules.map((r) => r.name || t.blocking.kinds[r.kind]).join(", ") || sealedNames.join(", ")}
          onBack={() => setStep(null)} onYes={(m, askId) => { setStep(null); openSeal("friend", { askId, minutes: m }); }} />
      ) : null}
      {step === "earn" && quote?.ok ? (
        <EarnIt earn={quote.earn} choices={earnChoices(quote.earn, injured)} minutes={howMax(quote, "earn")} camera={camera}
          onBack={() => setStep(null)} onDone={(reps, ex) => { setStep(null); openSeal("earn", { reps, ex }); }} />
      ) : null}
      {picking ? (
        <PickerSheet familyActivitySelectionId={picking === "cats" ? catSel(quote.chosen) : ONLY_SEL} includeEntireCategory={picking === "cats"}
          onSelectionChange={(e) => savePickCounts(picking === "cats" ? catSel(quote.chosen) : ONLY_SEL, e.nativeEvent)}
          onDismissRequest={afterPick} />
      ) : null}
      {seal ? (
        <Unlock look={player?.sealLook} kind={seal.proof?.only ? fill(onlyInfo?.n === 1 ? t.gate.onlyKindOne : t.gate.onlyKind, { n: onlyInfo?.n ?? 0 }) : chosenRules.map((r) => r.name || t.blocking.kinds[r.kind]).join(", ") || sealedNames.join(", ")} minutes={mins(seal.minutes)} cost={seal.cost}
          question={words.question} quote={words.quote} errorText={errText}
          /* The wait is for coins and free opens. Push-ups, reading or something useful already took time: no wait. */
          pause={seal.how === "earn" || seal.how === "read" || seal.how === "friend" ? 0 : limits.pause ?? 5}
          note={[seal.how === "pay" ? null : t.gate.ways[seal.how], !seal.proof?.only && quote?.chosen === "all" ? null : t.gate.restShut, t.unlock.note].filter(Boolean).join(" ")}
          onConfirm={async () => {
            // Worked out again right before opening, in case a rule started meanwhile.
            if (seal.proof?.only && !((prepareOnly(quote, srcSel)?.n ?? 0) > 0)) throw new Error("only");
            if (!seal.proof?.only && quote?.needs === "cats" && !((prepareBlock(quote)?.n ?? 0) > 0)) throw new Error("cats");
            await unlockFor(user.uid, seal.minutes, quote?.chosen ?? null, seal.how, seal.proof); granted.current = true;
            if (seal.how === "earn") trainEarned(user.uid, seal.proof?.ex ?? "pushup", seal.proof?.reps).catch(() => {});
          }}
          onClose={() => { setSeal(null); if (granted.current) onClose(); }} />
      ) : null}
    </Modal>
  );
}

// Something useful first, for a few minutes (the button opens when the time is up). Then `free` minutes open for
// free. Read one lesson (default), meditate, practise your language or stretch; the last three are logged as a
// session of that skill.
const LANGS = LANGUAGE_SKILLS.filter((x) => x !== "latin");
function usefulTasks(player) {
  const picked = player?.profile?.picked ?? [];
  const lang = LANGS.find((s) => picked.includes(s)) ?? LANGS.find((s) => player?.skills?.[s]);
  return [
    { id: "read" },
    { id: "meditate", skill: "meditation" },
    ...(lang ? [{ id: "lang", skill: lang }] : []),
    { id: "stretch", skill: "stretch" },
  ];
}
function ReadFirst({ player, minutes, free, seed, onSkip, onDone, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const lesson = useMemo(() => lessonFor(player, seed), [player, seed]);
  const tasks = useMemo(() => usefulTasks(player), [player]);
  const [task, setTask] = useState(tasks[0]);
  const reading = task.id === "read";
  const start = useRef(Date.now());
  const [left, setLeft] = useState(minutes * 60);
  useEffect(() => {
    const id = setInterval(() => setLeft(Math.max(0, Math.ceil((start.current + minutes * 60000 - Date.now()) / 1000))), 500);
    return () => clearInterval(id);
  }, [minutes]);
  const mmss = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`;
  return (
    <Modal animationType="fade" visible onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 10, paddingBottom: insets.bottom + 30, paddingHorizontal: 18, maxWidth: 560, width: "100%", alignSelf: "center", gap: 14 }}>
          <Glow height={360} at={0.2} />
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
            <Pressable accessibilityRole="button" onPress={onSkip} style={{ minHeight: 44, justifyContent: "center" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.gate.skip}`}</Text>
            </Pressable>
            <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.num, fontSize: 18, color: left ? "#FFFFFF" : color.accent }}>{left ? fill(t.gate.readLeft, { t: mmss }) : "0:00"}</Text>
          </View>
          <Label tone={color.hi}>{t.gate.readTitle}</Label>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.muted }}>{fill(t.gate.readSub, { m: minutes, f: free })}</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {tasks.map((x) => {
              const on = x.id === task.id;
              return (
                <Pressable key={x.id} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => setTask(x)}
                  style={{ minHeight: 38, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: on ? "#FFFFFF" : color.text }}>{x.id === "lang" ? fill(t.gate.useful.lang, { name: x.skill.charAt(0).toUpperCase() + x.skill.slice(1) }) : t.gate.useful[x.id]}</Text>
                </Pressable>
              );
            })}
          </View>
          {!reading ? (
            <Frame cut={10} contentStyle={{ padding: 14, gap: 8 }}>
              <Label tone={color.gold}>{task.id === "lang" ? fill(t.gate.useful.lang, { name: task.skill.charAt(0).toUpperCase() + task.skill.slice(1) }) : t.gate.useful[task.id]}</Label>
              <Text style={{ fontFamily: font.body, fontSize: 16, lineHeight: 25, color: color.text }}>{fill(t.gate.usefulHow[task.id], { m: minutes })}</Text>
              <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.gate.usefulCounts}</Text>
            </Frame>
          ) : null}
          {reading ? <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: "#FFFFFF" }}>{lesson.title}</Text> : null}
          {reading ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{`${lesson.school} · ${lesson.source}`}</Text> : null}
          {!reading ? null : lesson.summary ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 25, color: color.text }}>{lesson.summary}</Text> : null}
          {(reading ? lesson.text ?? [] : []).map((p, i) => <Text key={i} style={{ fontFamily: font.body, fontSize: 16, lineHeight: 26, color: color.hi }}>{p}</Text>)}
          {reading && lesson.practice ? (
            <Frame cut={10} contentStyle={{ padding: 14, gap: 6 }}>
              <Label tone={color.gold}>{t.gate.useIt}</Label>
              <Text style={{ fontFamily: font.body, fontSize: 15, lineHeight: 22, color: color.text }}>{Array.isArray(lesson.practice) ? lesson.practice.join(" ") : lesson.practice}</Text>
            </Frame>
          ) : null}
          <SysButton label={left ? (reading ? t.gate.readWait : t.gate.keepGoing) : reading ? t.gate.readDone : t.gate.usefulDone} disabled={left > 0} onPress={() => onDone(Date.now() - start.current, task)} />
        </ScrollView>
      </View>
    </Modal>
  );
}

// Earn it: push-ups (or the exercise you set, or any you pick), counted by the camera where the build has it, or
// tapped one by one (at least a second each). Holds (plank, wall sit) are a timer you keep going.
function EarnIt({ earn, choices, minutes, camera, onBack, onDone }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [exId, setExId] = useState(choices[0]?.id ?? "pushup");
  const ex = choices.find((e) => e.id === exId) ?? choices[0] ?? { id: "pushup", per: 1, cam: "pushup" };
  const reps = earnTarget(earn, ex.id);
  const hold = ex.unit === "s";
  const [cam, setCam] = useState(false);
  const [n, setN] = useState(0);
  const [msg, setMsg] = useState(null);
  const first = useRef(0);
  const [, tick] = useState(0);
  const tap = () => { tapFeel(); if (!first.current) first.current = Date.now(); setN((x) => x + 1); };
  const [holdAt, setHoldAt] = useState(0);
  const pickEx = (id) => { tapFeel(); setExId(id); setN(0); first.current = 0; setHoldAt(0); setMsg(null); };
  // A hold: press start, the seconds count while the screen is open.
  useEffect(() => {
    if (!hold || !holdAt) return undefined;
    const id = setInterval(() => setN(Math.floor((Date.now() - holdAt) / 1000)), 250);
    return () => clearInterval(id);
  }, [hold, holdAt]);
  // Tapped them all very fast: the button opens once at least a second per rep has gone by.
  useEffect(() => {
    if (hold || n < reps) return undefined;
    const id = setInterval(() => tick((x) => x + 1), 500);
    return () => clearInterval(id);
  }, [n, reps, hold]);
  const longEnough = first.current && Date.now() - first.current >= (reps - 1) * 1000;
  const ready = n >= reps && (hold || longEnough);
  const exName = (e) => t.gate.earnExName[e.id];
  return (
    <Modal animationType="fade" visible onRequestClose={onBack}>
      <View style={{ flex: 1, backgroundColor: color.bg, paddingTop: insets.top + 10, paddingBottom: insets.bottom + 20, paddingHorizontal: 18, gap: 14 }}>
        <Glow height={360} at={0.2} />
        <Pressable accessibilityRole="button" onPress={onBack} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.gate.back}`}</Text>
        </Pressable>
        <Label tone={color.hi}>{t.gate.earnTitle}</Label>
        {choices.length > 1 ? (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {choices.map((e) => {
              const on = e.id === ex.id;
              return (
                <Pressable key={e.id} accessibilityRole="radio" accessibilityState={{ checked: on }} onPress={() => pickEx(e.id)}
                  style={{ minHeight: 38, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : color.line, backgroundColor: on ? alpha(color.accent, 0.14) : "transparent" }}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: on ? "#FFFFFF" : color.text }}>{exName(e)}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}
        <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{fill(t.gate.earnSubEx, { what: fill(t.gate.earnEx[ex.id], { n: reps }), m: minutes })}</Text>
        {msg ? <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.gold }}>{msg}</Text> : null}
        {camera && ex.cam ? <SysButton label={t.gate.earnCam} onPress={() => setCam(true)} /> : null}
        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{hold ? t.gate.earnHold : fill(t.gate.earnTapEx, { name: t.gate.earnExOne[ex.id] ?? exName(ex).toLowerCase() })}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={hold ? (holdAt ? fill(t.gate.earnHoldCount, { n, reps }) : t.gate.earnHoldStart) : fill(t.gate.earnCount, { n, reps })}
          onPress={hold ? () => { if (!holdAt) { tapFeel(); setN(0); setHoldAt(Date.now()); } } : tap}
          style={({ pressed }) => ({ flex: 1, minHeight: 200, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? alpha(color.accent, 0.14) : alpha(color.accent, 0.04) })}>
          <Text style={{ fontFamily: font.num, fontSize: hold && !holdAt ? 28 : 64, color: n >= reps ? color.accent : "#FFFFFF" }}>
            {hold ? (holdAt ? fill(t.gate.earnHoldCount, { n: Math.min(n, reps), reps }) : t.gate.earnHoldStart) : fill(t.gate.earnCount, { n, reps })}
          </Text>
        </Pressable>
        <SysButton label={fill(t.gate.earnDone, { m: minutes })} disabled={!ready} onPress={() => { doneFeel(); onDone(Math.max(n, reps), ex.id); }} />
      </View>
      {cam ? (
        <RepCamera ex={ex.cam ?? "pushup"} mode="attempt" limitSec={600} target={reps} fixable title={fill(t.gate.earnSubEx, { what: fill(t.gate.earnEx[ex.id], { n: reps }), m: minutes })} onClose={() => setCam(false)}
          onDone={(r) => {
            setCam(false);
            const got = r.reps ?? 0;
            if (got >= reps) { doneFeel(); onDone(got, ex.id); return; }
            // Short: what the camera saw carries over to the tap box, so you only tap the ones it missed.
            if (got > 0) { setN((x) => Math.max(x, got)); if (!first.current) first.current = Date.now() - (r.seconds ?? 0) * 1000; }
            setMsg(fill(t.gate.earnShort, { n: got, reps, left: Math.max(0, reps - Math.max(n, got)) }));
          }} />
      ) : null}
    </Modal>
  );
}
