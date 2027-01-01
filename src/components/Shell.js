import { memo, useEffect, useRef, useState } from "react";
import { Pressable, Text, View, Platform } from "react-native";
import Svg, { Circle, Path, Polygon } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { usePlayer } from "../lib/player";
import Status from "./Status";
import Quests from "./Quests";
import Skills from "./Skills";
import Settings from "./Settings";
import Tour from "./Tour";
import { setNavHandler } from "../lib/nav";
import { doc, updateDoc } from "firebase/firestore";
import { db } from "../lib/firebase";
import Friends from "./Friends";
import Learn from "./Learn";
import Urgent from "./Urgent";
import PenaltyZone, { PenaltyBar, ShieldNotice } from "./PenaltyZone";
import { checkPenalty, dismissNotice } from "../lib/penalty";
import { onNotificationTap, setupNotifications, syncNotifications } from "../lib/notify";
import { offerNotifiedUrgent } from "../lib/urgent";
import { settleTrolls, syncPublic } from "../lib/social";
import { SKINS, activeAppTime } from "../game/shop";
import Shop, { leftText } from "./Shop";
import { coverMains, ensureDay, getQuest, setQuestCache } from "../lib/day";
import { dayCheck } from "../game/dayCheck";
import { needsFirst } from "../game/firstQuests";
import { setFeel, tapFeel } from "../lib/haptics";
import { skillById } from "../game/guild";

import { isInPenalty, boardKey } from "../game/penalty";
import { SkinProvider, alpha, useTheme } from "../theme";
import { t } from "../i18n";
import { useSituation } from "../lib/location";
import { useWeather } from "../lib/weather";
import { useAgendaSync } from "../lib/calendar";
import SystemPopup from "./SystemPopup";
import ScreenFx from "./ScreenFx";
import { useProgressSnap } from "../lib/progress";
import QuestClear from "./QuestClear";
import Welcome, { needsWelcome } from "./Welcome";
import Rescue from "./Rescue";
import ErrorCatcher from "./ErrorCatcher";
import { useReminderAlerts } from "../lib/reminders";
import { useLevelRewards } from "../lib/level";
import { useTitleAlerts } from "../lib/titles";
import { useObserverEvents } from "../lib/observers";
import { useLinkActions } from "../lib/links";
import { useWidgetSync } from "../lib/widget";
import { LiveActivityDriver } from "../lib/liveActivity";
import SystemNotice from "./SystemNotice";
import { useAppIcon, useBadge } from "../lib/phone";
import { useNightSync } from "../lib/alarms";
import { onOpenBlocking, onOpenGate, payLock, useBlockingSync } from "../lib/blocking";
import { useAutopilotEnd } from "../lib/autopilot";
import { lockReward } from "../game/bonusPay";
import { mondayOf } from "../game/gymPlus";
import { todayKey } from "../game/quests";
import { sendWeek } from "../lib/stats";
import { showClear, showSystem } from "../lib/popup";
import UnlockSheet from "./UnlockSheet";
import Instead from "./Instead";
import { useNudgeSync } from "../lib/nudge";
import CoinPill from "./CoinPill";
import TryPill from "./TryPill";
import { useSkinTry } from "../lib/skinTry";
import { onOpenShop } from "../lib/shop";
import Blocking from "./Blocking";
import SwipeBack from "./SwipeBack";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));

// The shop will open from your coins (it comes with app blocking), so friends take its place in the bar.
const TABS = ["status", "quests", "skills", "learn", "friends", "settings"];

const TabIcon = memo(function TabIcon({ id, active, c }) {
  const { color } = useTheme();
  const p = { fill: active ? alpha(color.accent, 0.25) : "none", stroke: c, strokeWidth: 1.6 };
  return (
    <Svg width={24} height={24} viewBox="0 0 24 24">
      {id === "status" ? <Polygon points="12,2.5 20.5,7.3 20.5,16.7 12,21.5 3.5,16.7 3.5,7.3" {...p} /> : null}
      {id === "quests" ? <Path d="M6 3h12v18l-6-4-6 4z" {...p} /> : null}
      {id === "skills" ? <Path d="M4 20V10M10 20V4M16 20v-7M22 20H2" {...p} fill="none" /> : null}
      {id === "learn" ? (
        <>
          <Path d="M12 6.5C9.5 4.8 6.5 4.3 3.5 4.8v13.5c3-.5 6 0 8.5 1.7 2.5-1.7 5.5-2.2 8.5-1.7V4.8c-3-.5-6 0-8.5 1.7z" {...p} />
          <Path d="M12 6.5V20" stroke={c} strokeWidth={1.6} />
        </>
      ) : null}
      {id === "friends" ? (
        <>
          <Polygon points="9,3.5 14,6.4 14,12.1 9,15 4,12.1 4,6.4" {...p} />
          <Path d="M16 7.5l4.5 2.6v5.8L15.5 18.8 11 16.2" fill="none" stroke={c} strokeWidth={1.6} />
          <Path d="M5 21h14" stroke={c} strokeWidth={1.6} />
        </>
      ) : null}
      {id === "settings" ? (
        <>
          <Path d="M12 2.5v3M12 18.5v3M3.8 7.3l2.6 1.5M17.6 15.2l2.6 1.5M3.8 16.7l2.6-1.5M17.6 8.8l2.6-1.5" stroke={c} strokeWidth={1.6} />
          <Polygon points="12,6 17.2,9 17.2,15 12,18 6.8,15 6.8,9" {...p} />
          <Circle cx={12} cy={12} r={2.2} fill="none" stroke={c} strokeWidth={1.6} />
        </>
      ) : null}
    </Svg>
  );
});

// App time from the shop: how much is left, on every tab.
function AppTimeBanner({ appTime }) {
  const { color, font } = useTheme();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 15000); return () => clearInterval(id); }, []);
  if (appTime.end <= now) return null;
  const kind = appTime.kind === "mixed" ? t.shop.mixed : t.shop.kinds[appTime.kind];
  return (
    <View pointerEvents="none" style={{ position: "absolute", right: 12, bottom: 10 }}>
      <View style={{ paddingHorizontal: 10, paddingVertical: 5, borderWidth: 1, borderColor: color.frame, backgroundColor: alpha(color.panelBottom, 0.95) }}>
        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: "#FFFFFF" }}>{fill(t.shop.banner, { kind, left: leftText(appTime.end - now) })}</Text>
      </View>
    </View>
  );
}

// Back to where you were. Sits above the tab bar until you use it or pick a tab yourself.
function BackPill({ place, onPress }) {
  const { color, font } = useTheme();
  const label = place.focus ? t.back.quest
    : place.gym ? fill(t.back.to, { place: t.gymPlus.title })
    : place.skillFocus ? fill(t.back.to, { place: skillById[place.skillFocus]?.name ?? t.tabs.skills })
    : fill(t.back.to, { place: t.tabs[place.tab] });
  return (
    <View pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: 0, alignItems: "flex-start" }}>
      <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={() => { tapFeel(); onPress(); }}
        style={({ pressed }) => ({ marginLeft: 12, marginBottom: 10, minHeight: 44, paddingHorizontal: 16, flexDirection: "row", alignItems: "center", gap: 8,
          borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? alpha(color.btnTop, 0.98) : alpha(color.surface, 0.96) })}>
        <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.accent, marginTop: -2 }}>‹</Text>
        <Text numberOfLines={1} style={{ maxWidth: 240, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{label}</Text>
      </Pressable>
    </View>
  );
}

// Logged-in app: one live player document shared by all tabs, with the System tab bar.
// Your skin from the shop colours the whole app (frames, buttons, glow, the tab bar).
// A hidden tab skips the redraws its parent asks for (saves, timers): it catches up the moment you open it again, and
// only if something it shows changed (deps: the player and the focus values). The same element back = no redraw.
const Frozen = memo(function Frozen({ deps, children }) {
  const last = useRef(null);
  const same = last.current && last.current.deps.length === deps.length && last.current.deps.every((d, i) => d === deps[i]);
  if (!same) last.current = { deps, el: children };
  return last.current.el;
}, (prev, next) => !next.active);

export default function Shell({ user }) {
  const state = usePlayer(user.uid);
  // A skin being tried on in the shop (lib/skinTry.js) wins for its 30 seconds.
  const tryOn = useSkinTry();
  const skin = tryOn?.id ?? state.player?.skin;
  return (
    <SkinProvider id={skin} skin={skin && skin !== "system" ? SKINS[skin] : null}>
      <ShellBody user={user} state={state} tryOn={tryOn} />
    </SkinProvider>
  );
}

function ShellBody({ user, state, tryOn }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  // KISS (Dec 25): the app opens on what to do now, the quest board (Status is one tap away).
  const [tab, setTab] = useState("quests");
  const [penaltyView, setPenaltyView] = useState(null); // null | "intro" | "manual"
  const [focus, setFocus] = useState(null); // a quest to open on the board: { id, slot }
  const [skillFocus, setSkillFocus] = useState(null); // a skill page to open in the Skills tab
  const [courseFocus, setCourseFocus] = useState(null); // a course to open in the Learn tab
  const [assessFocus, setAssessFocus] = useState(false); // open the rank assessment in the Skills tab
  const [gymFocus, setGymFocus] = useState(false); // open the gym in the Skills tab
  // Where Back returns to after you got sent somewhere (a quest's skill page, a guild quest on the board...).
  const [trail, setTrail] = useState([]); // [{ tab, focus?, skillFocus? }]
  // Tabs you've opened stay alive (hidden, frozen) so switching back is instant and keeps your scroll. alive = { tab: key }:
  // a move from a link or the back pill (open) starts the tab you land on fresh and drops the others (no stale sheets);
  // tapping the tab you're on starts only that one fresh. Friends isn't kept (its live listeners stop when you leave).
  const navSeq = useRef(0);
  const [alive, setAlive] = useState({ quests: 0 });
  const fresh = (id, only) => {
    navSeq.current += 1;
    const k = navSeq.current;
    setAlive((a) => (only ? { [id]: k } : { ...a, [id]: k }));
  };
  const [settingsFocus, setSettingsFocus] = useState(null); // a Settings section to open
  const checking = useRef(false);
  const player = state.player;
  // Where you are and the weather, kept fresh app-wide (urgent quests and the board use them).
  useSituation(player);
  useWeather(player);
  useAgendaSync(user.uid, player);
  useReminderAlerts(player);
  useLevelRewards(user.uid, player);
  useTitleAlerts(user.uid, player);
  useObserverEvents(user.uid);
  // The home-screen widget (iPhone builds from 1.6.0), and from the next build the Live Activity on the Lock Screen
  // and in the Dynamic Island and the app icon in your skin; the red number on the icon works now (opt-in).
  useWidgetSync(user.uid, player);
  useAppIcon(player);
  useBadge(user.uid, player);
  useNightSync(user.uid, player);
  useBlockingSync(user.uid, player);
  // Autopilot (lib/autopilot.js): a run that's over (or whose Strict wait is up) ends on open and says how it went.
  useAutopilotEnd(user.uid, player);
  // Instead of scrolling: the distraction nudges' Screen Time monitor and their words (lib/nudge.js).
  useNudgeSync(user.uid, player);
  // A weekly snapshot of your numbers, for Past you and Then and now (game/progress.js).
  useProgressSnap(user.uid, player);
  const [blockingOpen, setBlockingOpen] = useState(false);
  useEffect(() => onOpenBlocking((part) => setBlockingOpen(part ?? true)), []); // part: that part open
  const [gateOpen, setGateOpen] = useState(null); // the unlock screen: { pick }
  const [instead, setInstead] = useState(null); // a distraction nudge was tapped: its data (components/Instead.js)
  const [shopOpen, setShopOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);
  const [barH, setBarH] = useState(64);
  // A new player's first open: the tour, once (createPlayer sets tour: "new").
  const tourAsked = useRef(false);
  // Not on top of the welcome screen or the first quests: the tour starts once the real board is there.
  const tourDue = player?.tour === "new" && !!player?.firstDone && !needsWelcome(player);
  useEffect(() => {
    if (tourAsked.current || !tourDue) return;
    tourAsked.current = true;
    setTourOpen(true);
  }, [tourDue]);
  const closeTour = () => {
    setTourOpen(false);
    setTab("quests");
    if (player?.tour === "new") updateDoc(doc(db, "players", user.uid), { tour: "seen" }).catch(() => {});
  };
  useEffect(() => onOpenShop(() => setShopOpen(true)), []);
  useEffect(() => onOpenGate((pick) => setGateOpen({ pick })), []);
  // Website: the page behind the app and Safari's own bars take your skin's background, so no white edges.
  useEffect(() => {
    if (Platform.OS !== "web" || typeof document === "undefined") return;
    document.documentElement.style.backgroundColor = color.bg;
    document.body.style.backgroundColor = color.bg;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", color.bg);
  }, [color.bg]);
  const inPenalty = isInPenalty(player);

  // A place without a tab stays on this one, except a Settings section (that means the Settings tab).
  const tabOf = (place) => place.tab ?? (place.settings ? "settings" : tab);
  const open = (place) => {
    const to = tabOf(place);
    fresh(to, true);
    // Leaving for another place closes the big sheets on top (blocking, shop, unlock), unless you go to one.
    setBlockingOpen(!!place.blocking);
    setShopOpen(!!place.shop);
    setGateOpen(null);
    if (place.blocking || place.shop) { if (place.tab) setTab(place.tab); return; }
    setTab(to);
    if (place.settings) setSettingsFocus(place.settings);
    if (place.focus) setFocus(place.focus);
    if (place.skillFocus) setSkillFocus(place.skillFocus);
    if (place.course) setCourseFocus(place.course);
    if (place.assess) setAssessFocus(true);
    if (place.gym) setGymFocus(true);
  };
  // from: the exact place you're leaving (defaults to the current tab).
  const goTo = (place, from) => { if (place.tab || place.settings) setTrail((tr) => [...tr, from ?? { tab }].slice(-8)); open(place); };
  const goBack = () => {
    const last = trail[trail.length - 1];
    if (!last) return;
    setTrail(trail.slice(0, -1));
    open(last);
  };

  // Your gym split for gym quests, and today's board saved once a day.
  setQuestCache(player);
  const dayDate = player?.day?.date;
  useEffect(() => {
    if (player && dayDate !== boardKey(player)) ensureDay(user.uid).catch(() => {});
  }, [player, dayDate, user.uid]);

  // Troll quests you sent: pay your title's coins back (or all of them when one ran out).
  useEffect(() => { settleTrolls(user.uid).catch(() => {}); }, [user.uid]);

  const playerRef = useRef(player);
  playerRef.current = player;
  // Day check, live (game/dayCheck.js): an open main whose skill you trained enough today some other way is done.
  const coverSig = player && !needsFirst(player) && player.day?.date === boardKey(player) && !isInPenalty(player)
    ? dayCheck(player.day, player, (id) => getQuest(id, player)).covered.map((c) => c.id).join(",") : "";
  const covering = useRef(new Set());
  useEffect(() => {
    if (!coverSig) return;
    const fresh = coverSig.split(",").filter((id) => !covering.current.has(id));
    if (!fresh.length) return;
    fresh.forEach((id) => covering.current.add(id));
    coverMains(user.uid, playerRef.current).then((done) => {
      done.forEach(({ id, r }, k) => setTimeout(() => showClear({ title: fill(t.dayCheck.coveredTitle, { title: r.title }), skills: [getQuest(id, playerRef.current)?.skill], coins: r.coins + (r.bonus ?? 0), bonus: r.bonus, xp: r.xp, streak: r.streak, allClear: r.allClear, loot: r.loot }), 1200 + k * 2500));
    }).catch(() => {});
  }, [coverSig, user.uid]);

  // Anonymous counts (only when turned on): a finished week goes out once (lib/stats.js).
  const statsDue = player?.shareStats && player.statsWeek?.key && player.statsWeek.key < mondayOf(todayKey()) ? player.statsWeek.key : null;
  useEffect(() => {
    if (!statsDue) return;
    sendWeek(user.uid, playerRef.current?.statsWeek).catch(() => {});
  }, [statsDue, user.uid]);

  // A "Lock in now" that ran to its end: its coins, once (game/bonusPay.js). Checked on open and every minute
  // while a lock is on (no re-render of the app for it).
  const lockUntil = player?.blocking?.lockNow?.until ?? null;
  useEffect(() => {
    if (!lockUntil) return undefined;
    let paying = false;
    const check = () => {
      if (paying || !lockReward(playerRef.current, Date.now())) return;
      paying = true;
      payLock(user.uid).then((r) => {
        if (r?.coins) showSystem({ title: t.lockPay.title, lines: [fill(t.lockPay.line, { min: r.min, n: r.coins })], tone: "buff" });
      }).catch(() => {}).finally(() => { paying = false; });
    };
    check();
    const id = setInterval(check, 60000);
    return () => clearInterval(id);
  }, [lockUntil, user.uid]);

  // Your sound and vibration choice for every vibration and sound in the app.
  useEffect(() => { setFeel(player?.feel); }, [player?.feel]);

  const goToRef = useRef(goTo);
  goToRef.current = goTo;
  // go() from lib/nav.js, for any screen.
  useEffect(() => { setNavHandler((place, from) => goToRef.current?.(place, from)); return () => setNavHandler(null); }, []);
  // Links from the Shortcuts app or a bookmark (thesystem://do/water and so on).
  useLinkActions(user.uid, goToRef);

  // Penalty check on open and every minute: deadline passed with open mains -> zone (or a shield is used).
  useEffect(() => {
    const run = () => {
      if (checking.current) return;
      checking.current = true;
      checkPenalty(user.uid).catch(() => {}).finally(() => { checking.current = false; });
    };
    run();
    const id = setInterval(run, 60000);
    return () => clearInterval(id);
  }, [user.uid]);

  useEffect(() => {
    if (inPenalty && player.penalty.seen === false && !penaltyView) setPenaltyView("intro");
  }, [inPenalty, player, penaltyView]);

  // Notifications: keep the phone's schedule in line with the player (debounced), and follow taps.
  useEffect(() => { setupNotifications(); }, []);
  useEffect(() => {
    if (!player) return;
    const id = setTimeout(() => { syncNotifications(player, user.uid).catch(() => {}); }, 1500);
    return () => clearTimeout(id);
  }, [player, user.uid]);
  // Your public card for friends (debounced; only written when something a friend sees changed).
  useEffect(() => {
    if (!player) return;
    const id = setTimeout(() => { syncPublic(user.uid, player).catch(() => {}); }, 3000);
    return () => clearTimeout(id);
  }, [player, user.uid]);
  useEffect(() => onNotificationTap((data) => {
    if (data.kind === "urgent") offerNotifiedUrgent(user.uid).catch(() => {});
    else if (data.kind === "quests" || data.kind === "log") goToRef.current({ tab: "quests" });
    else if (data.kind === "unlock") setGateOpen({ pick: null });
    else if (data.kind === "nudge") setInstead(data);
    else if (data.kind === "status") goToRef.current({ tab: "status" });
    else if (data.kind === "skill" && data.skill) goToRef.current({ tab: "skills", skillFocus: data.skill });
  }), [user.uid]);

  // The screen of a tab (Status while your player is still loading).
  const screen = (id) => {
    switch (id) {
      case "status": return <Status user={user} {...state} onOpenQuests={() => goTo({ tab: "quests" })} onOpenSettings={() => goTo({ tab: "settings" })} /> ;
      case "quests": return (state.player ? <Quests user={user} player={state.player} focus={focus} onFocusDone={() => setFocus(null)}
          onOpenCourse={(id, sheet) => goTo({ tab: "learn", course: id }, { tab: "quests", focus: sheet ?? undefined })}
          onOpenSkill={(id, sheet) => goTo({ tab: "skills", skillFocus: id }, { tab: "quests", focus: sheet ?? undefined })}
          onOpenAssess={() => goTo({ tab: "skills", assess: true })} /> : <Status user={user} {...state} />) ;
      case "skills": return (state.player ? <Skills user={user} player={state.player} focusSkill={skillFocus} onFocusDone={() => setSkillFocus(null)}
          openAssess={assessFocus} onAssessDone={() => setAssessFocus(false)}
          openGym={gymFocus} onGymDone={() => setGymFocus(false)}
          onGymQuest={(f) => goTo({ tab: "quests", focus: f }, { tab: "skills", gym: true })}
          onOpenCourse={(id, fromSkill) => goTo({ tab: "learn", course: id }, { tab: "skills", skillFocus: fromSkill ?? undefined })}
          onGoToQuest={(f, fromSkill) => goTo({ tab: "quests", focus: f }, { tab: "skills", skillFocus: fromSkill ?? undefined })} /> : <Status user={user} {...state} />) ;
      case "learn": return (state.player ? <Learn user={user} player={state.player}
          focusCourse={courseFocus} onCourseFocusDone={() => setCourseFocus(null)}
          onOpenSkill={(id) => goTo({ tab: "skills", skillFocus: id }, { tab: "learn" })}
          onGoToQuest={(f) => goTo({ tab: "quests", focus: f }, { tab: "learn" })} /> : <Status user={user} {...state} />) ;
      case "friends": return (state.player ? <Friends user={user} player={state.player} /> : <Status user={user} {...state} />) ;
      case "settings": return (state.player ? <Settings user={user} player={state.player} synced={state.synced} onTour={() => setTourOpen(true)} openSection={settingsFocus} onSectionDone={() => setSettingsFocus(null)} /> : <Status user={user} {...state} />) ;
      default: return null;
    }
  };

  return (
    <View style={{ flex: 1, backgroundColor: color.bg }}>
      {/* Swipe from the left edge = the back pill (when you came here from another tab). */}
      <SwipeBack onBack={goBack} enabled={trail.length > 0 && !penaltyView}>
        {/* One ErrorCatcher per tab: a broken screen resets when it starts fresh. */}
        {TABS.filter((id) => id === tab || (id in alive && id !== "friends")).map((id) => (
          <View key={`${id}:${alive[id] ?? 0}`} style={id === tab ? { flex: 1 } : { display: "none" }}>
            <Frozen active={id === tab} deps={[state.player, state.error, state.synced, state.offline, focus, skillFocus, assessFocus, gymFocus, courseFocus, settingsFocus, trail.length]}>
              <ErrorCatcher place={id} uid={user.uid} name={state.player?.name}>
                {screen(id)}
              </ErrorCatcher>
            </Frozen>
          </View>
        ))}
        {/* Coins at the top right of every tab but Status (which has its own Shop button); tap = the shop. */}
        {player && tab !== "status" && !penaltyView ? <CoinPill coins={player.coins ?? 0} top={insets.top + 10} /> : null}
        {activeAppTime(player) && !penaltyView ? <AppTimeBanner appTime={player.appTime} /> : null}
        {tryOn && !penaltyView ? <TryPill tryOn={tryOn} onShop={() => setShopOpen(true)} /> : null}
        {trail.length > 0 && !penaltyView ? <BackPill place={trail[trail.length - 1]} onPress={goBack} /> : null}
        {/* The first-start tip, on whichever tab a new player opens. */}
        {/* An account that was written over by an empty one gets its level back (Dec 30). */}
        {state.player ? <Rescue user={user} player={state.player} synced={state.synced} /> : null}
        {state.player ? <Welcome user={user} player={state.player} onDone={() => { setTrail([]); setTab("quests"); }} /> : null}
        {player && !penaltyView ? <Urgent user={user} player={player} /> : null}
        <QuestClear player={player} />
        <SystemPopup />
        {/* Every main quest cleared: your name's light over the whole app (lib/fx.js). */}
        {player ? <ScreenFx player={player} /> : null}
        {player ? <LiveActivityDriver uid={user.uid} player={player} /> : null}
        {player ? <SystemNotice uid={user.uid} player={player} /> : null}
      </SwipeBack>
      {player && penaltyView ? <PenaltyZone user={user} player={player} intro={penaltyView === "intro"} onClose={() => setPenaltyView(null)} /> : null}
      {player?.notice && !player.notice.seen && !penaltyView ? <ShieldNotice player={player} onClose={() => dismissNotice(user.uid)} /> : null}
      {inPenalty ? <PenaltyBar player={player} onOpen={() => setPenaltyView("manual")} /> : null}
      {player && blockingOpen ? <Blocking user={user} player={player} openAt={typeof blockingOpen === "string" ? blockingOpen : null} onClose={() => setBlockingOpen(false)} onQuests={() => { setBlockingOpen(false); goTo({ tab: "quests" }); }} /> : null}
      {player && shopOpen ? <Shop user={user} player={player} onClose={() => setShopOpen(false)} /> : null}
      {player && gateOpen ? (
        <UnlockSheet user={user} player={player} initialPick={gateOpen.pick} onClose={() => setGateOpen(null)}
          onQuests={() => goTo({ tab: "quests" })} onOpenBlocking={() => setBlockingOpen(true)} />
      ) : null}
      {player && instead ? <Instead user={user} player={player} data={instead} onClose={() => setInstead(null)} /> : null}
      {player && tourOpen ? <Tour barH={barH} onTab={(id) => { setTrail([]); setTab(id); }} onClose={closeTour} /> : null}
      <View accessibilityRole="tablist" onLayout={(e) => setBarH(e.nativeEvent.layout.height)} style={{ flexDirection: "row", borderTopWidth: 1, borderTopColor: color.line, backgroundColor: alpha(color.bg, 0.96), paddingBottom: Math.max(insets.bottom, 8) }}>
        {TABS.map((id) => {
          const active = tab === id;
          const c = active ? color.hi : color.muted;
          return (
            <Pressable key={id} accessibilityRole="tab" accessibilityLabel={t.tabs[id]} accessibilityState={{ selected: active }} onPress={() => { setTrail([]); if (id === tab) fresh(id, false); else setAlive((a) => (id in a ? a : { ...a, [id]: navSeq.current })); setTab(id); }}
              style={{ flex: 1, alignItems: "center", paddingTop: 10, paddingBottom: 4, gap: 4 }}>
              <View style={{ position: "absolute", top: -1, width: 28, height: 2, backgroundColor: active ? color.accent : "transparent" }} />
              <TabIcon id={id} active={active} c={c} />
              <Text style={{ fontFamily: font.bold, fontSize: 10, letterSpacing: 1, color: c }}>{t.tabs[id].toUpperCase()}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}
