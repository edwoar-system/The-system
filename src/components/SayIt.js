// One line for everything you did (Jan 1, from a reel: "Log anything. Type it how you'd say it"). While you type, what
// the System makes of it lights up under the line (game/say.js): "45 min Japanese, 2 coffees, call opa tomorrow" is
// three rows, each with what it pays. LOG IT saves them all (lib/say.js). It stands on top of the + QUEST sheet; the
// list with every activity is one tap further.
import { useEffect, useMemo, useRef, useState } from "react";
import { Animated, Easing, Platform, Pressable, Text, TextInput, View } from "react-native";
import Svg, { Path, Polygon } from "react-native-svg";
import { exerciseById } from "../game/gym";
import { activityById } from "../game/activities";
import { skillAliases } from "../game/custom";
import { OWN_SKILLS, didId, didQuest, didSkills } from "../game/didit";
import { questCoins, questXp } from "../game/economy";
import { byName, skillById } from "../game/guild";
import { dayTimes } from "../game/profile";
import { todayKey } from "../game/quests";
import { say, usualLines } from "../game/say";
import { currentDay, rewardPreview } from "../lib/day";
import { logSaid, questFor } from "../lib/say";
import { doneFeel, tapFeel } from "../lib/haptics";
import { Vessel } from "./Drinks";
import { LitArt } from "./Lights";
import { Coins, SysButton, nativeDriver, useStill } from "./sys";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const clock = (h) => `${String(Math.floor(h)).padStart(2, "0")}:${String(Math.round((h % 1) * 60)).padStart(2, "0")}`;
const LEVELS = ["play", "train", "push"];
// "Tomorrow", "Fri 8 Jan". inLine: as part of a sentence.
export const dayWord = (date, inLine = false) => {
  const n = Math.round((Date.parse(`${date}T12:00:00Z`) - Date.parse(`${todayKey()}T12:00:00Z`)) / 86400000);
  const near = n === 0 ? t.todos.today : n === 1 ? t.todos.tomorrow : null;
  return near ? (inLine ? near.toLowerCase() : near) : new Date(`${date}T12:00:00`).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" });
};
const setsText = (ex) => Object.entries(ex).map(([id, v]) => {
  const e = exerciseById[id];
  return `${e?.name ?? id} ${v.sets > 1 ? `${v.sets}×` : ""}${v.reps}${e?.unit === "secs" ? " s" : ""}${v.kg?.[0] ? ` · ${v.kg[0]} kg` : ""}`;
}).join(", ");
export const nameOf = (x) => x.own ?? (x.ex ? setsText(x.ex) : x.act ? activityById[x.act]?.name : skillById[x.skill]?.name) ?? "";

// What you did is a lit day square, a drink its glass, a to-do an open hexagon, sleep the moon.
function Mark({ x }) {
  const { color } = useTheme();
  const box = { width: 26, height: 26, alignItems: "center", justifyContent: "center" };
  if (x.kind === "did") return <View style={box}><View style={{ width: 14, height: 14 }}><View style={{ position: "absolute", left: -10, top: -10 }}><LitArt parts={{ [x.level === "play" ? 2 : 3]: "M0 0h10l4 4v10h-14z" }} w={14} h={14} pad={10} bloom={x.level === "push" ? 1 : 0.7} /></View></View></View>;
  if (x.kind === "drink") return <View style={box}><Vessel id={x.drink} line={color.text} size={26} /></View>;
  if (x.kind === "todo") return <View style={box}><Svg width={18} height={20} viewBox="0 0 18 20"><Polygon points="9,1 17,5.5 17,14.5 9,19 1,14.5 1,5.5" fill="none" stroke={color.hi} strokeWidth={1.5} /></Svg></View>;
  if (x.kind === "sleep") return <View style={box}><Svg width={20} height={20} viewBox="0 0 24 24"><Path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z" fill="none" stroke={color.hi} strokeWidth={1.6} strokeLinejoin="round" /></Svg></View>;
  return <View style={box}><Text style={{ fontSize: 17, lineHeight: 22, color: color.muted }}>?</Text></View>;
}

// A row lights up the moment the System understands it, then settles.
function Lit({ children }) {
  const { color } = useTheme();
  const still = useStill();
  const [v] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) { v.setValue(1); return undefined; }
    const a = Animated.timing(v, { toValue: 1, duration: 420, easing: Easing.out(Easing.cubic), useNativeDriver: nativeDriver });
    a.start();
    return () => a.stop();
  }, [v, still]);
  return (
    <Animated.View style={{ opacity: v.interpolate({ inputRange: [0, 0.3, 1], outputRange: [0, 1, 1] }), transform: [{ translateX: v.interpolate({ inputRange: [0, 1], outputRange: [-8, 0] }) }] }}>
      <Animated.View pointerEvents="none" style={{ position: "absolute", left: 0, right: 0, top: 0, bottom: 0, backgroundColor: color.accent, opacity: v.interpolate({ inputRange: [0, 0.2, 1], outputRange: [0, 0.3, 0] }) }} />
      {children}
    </Animated.View>
  );
}

export default function SayIt({ user, player, onLogged, onList, onTyping }) {
  const { color, font } = useTheme();
  const w = t.say;
  const [text, setText] = useState("");
  const [levels, setLevels] = useState({}); // what you changed yourself: row → level
  const [counts, setCounts] = useState({}); // words that aren't in any list → the skill you picked for them
  const [asking, setAsking] = useState(null);
  const [focus, setFocus] = useState(false);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [tall, setTall] = useState(46); // the field grows with the text: by itself on a phone, measured on the web
  const input = useRef(null);

  const mine = useMemo(() => [...new Set([...didSkills(player), ...Object.keys(player?.skills ?? {})])], [player]);
  const opts = useMemo(() => ({ aliases: skillAliases, today: todayKey(), wake: dayTimes(player?.profile).wake, player, mine }), [player, mine]);
  const heard = useMemo(() => say(text, opts), [text, opts]);
  const usual = useMemo(() => {
    const a = usualLines(player, opts);
    return [...a, ...w.examples.filter((x) => !a.some((y) => y.slice(-6) === x.slice(-6)))].slice(0, 3);
  }, [player, opts, w]);

  const rows = heard.items.map((x, i) => {
    const key = `${i}${x.kind}${x.act ?? x.skill ?? x.drink ?? x.text ?? ""}`;
    if (x.kind === "unknown" && counts[x.text]) return { key, asked: x.text, kind: "did", skill: counts[x.text], act: null, level: levels[key] ?? "play", minutes: x.minutes ?? 20, about: x.minutes == null, own: x.text, ex: null };
    return x.kind === "did" ? { ...x, key, level: levels[key] ?? x.level } : { ...x, key };
  });
  const day = currentDay(player, user.uid);
  const used = new Set();
  const paid = rows.map((x) => {
    if (x.kind !== "did") return null;
    const open = heard.late ? null : questFor(user.uid, player, x);
    const fresh = open && !used.has(open.id);
    if (fresh) used.add(open.id);
    if (fresh && open.tick) return { ...rewardPreview(day, open.id, player.profile), quest: open.title, tick: true };
    const q = didQuest(didId(x.skill, x.level, x.minutes, x.act));
    return { coins: heard.late ? 0 : questCoins(q), xp: questXp(q), quest: fresh ? open.title : null };
  });
  const known = rows.filter((x) => x.kind !== "unknown");
  const sum = (k) => paid.reduce((n, x) => n + (x?.[k] ?? 0), 0);
  const typing = focus || !!text.trim();
  useEffect(() => { onTyping?.(typing); }, [typing, onTyping]);

  async function log() {
    if (busy || !known.length) return;
    setBusy(true); setFailed(false);
    const r = await logSaid(user.uid, player, { late: heard.late, items: known }).catch(() => null);
    setBusy(false);
    if (!r || r.failed.length === known.length) { setFailed(true); return; }
    doneFeel();
    onLogged(r);
  }
  const add = (x) => { tapFeel(); setText((v) => (v.trim() ? `${v.trim().replace(/,$/, "")}, ${x}` : x)); };

  return (
    <View style={{ gap: 10 }}>
      <View style={{ backgroundColor: alpha(color.accent, 0.1), borderLeftWidth: 3, borderLeftColor: color.accent, paddingHorizontal: 14, paddingTop: 12, paddingBottom: 12, gap: 8 }}>
        <Pressable onPress={() => input.current?.focus()} accessible={false}>
          <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 17, color: "#FFFFFF" }}>{w.title}</Text>
          <Text style={{ fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.text }}>{w.hint}</Text>
        </Pressable>
        <TextInput ref={input} value={text} onChangeText={(v) => { setText(v); setFailed(false); }} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} onSubmitEditing={log}
          onContentSizeChange={Platform.OS === "web" ? (e) => setTall(Math.max(46, Math.min(140, Math.ceil(e.nativeEvent.contentSize.height)))) : undefined}
          multiline submitBehavior="submit" returnKeyType="done" maxLength={240} placeholder={w.placeholder} placeholderTextColor={color.muted} accessibilityLabel={w.title} accessibilityHint={w.hint}
          style={{ minHeight: 46, ...(Platform.OS === "web" ? { height: text ? tall : 46 } : null), paddingHorizontal: 12, paddingTop: 11, paddingBottom: 11, fontFamily: font.bodyMedium, fontSize: 17, lineHeight: 23, color: "#FFFFFF", borderWidth: 1, borderColor: focus ? color.frame : alpha(color.accent, 0.35), backgroundColor: color.panelBottom }} />

        {rows.length ? (
          <View style={{ marginTop: 2 }}>
            {heard.late ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.text, paddingBottom: 4 }}>{w.late}</Text> : null}
            {rows.map((x, i) => {
              const p = paid[i];
              const title = x.kind === "did" ? nameOf(x) : x.kind === "drink" ? fill(x.n > 1 ? w.drinks : w.drink, { n: x.n, name: t.drinks.names[x.drink] }) : x.kind === "sleep" ? fill(w.slept, { h: x.hours }) : x.kind === "todo" ? x.title : x.text;
              const skill = x.kind === "did" ? skillById[x.skill]?.name : null;
              const sub = x.kind === "did" ? [skill !== title ? skill : null, fill(x.about ? w.about : w.min, { n: x.minutes })].filter(Boolean).join(" · ")
                : x.kind === "sleep" ? fill(x.about ? w.sleptAbout : w.sleptFrom, { from: clock(x.bed), to: clock(x.wake) })
                : x.kind === "todo" ? fill(w.todo, { day: dayWord(x.date, true) })
                : x.kind === "drink" ? (x.at != null ? fill(w.drinkAt, { time: clock(x.at / 60) }) : null)
                : x.why === "late" ? w.onlyToday : null;
              const ask = x.kind === "unknown" && !x.why;
              return (
                <Lit key={x.key}>
                  <View style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 6, borderTopWidth: i ? 1 : 0, borderTopColor: alpha(color.accent, 0.14) }}>
                    <Mark x={x} />
                    <View style={{ flex: 1, gap: 1 }}>
                      <Text numberOfLines={2} style={{ fontFamily: font.bodyBold, fontSize: 15, lineHeight: 19, color: ask ? color.text : "#FFFFFF" }}>{title}</Text>
                      {sub ? <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 16, color: color.muted }}>{sub}</Text> : null}
                      {p?.quest ? <Text numberOfLines={1} style={{ fontFamily: font.bodyMedium, fontSize: 12, lineHeight: 16, color: color.gold }}>{fill(w.quest, { quest: p.quest })}</Text> : null}
                    </View>
                    {x.kind === "did" && !p?.tick ? (
                      <Pressable accessibilityRole="button" accessibilityLabel={fill(w.level, { level: t.did.levels[x.level] })} hitSlop={6}
                        onPress={() => { tapFeel(); setLevels((v) => ({ ...v, [x.key]: LEVELS[(LEVELS.indexOf(x.level) + 1) % LEVELS.length] })); }}
                        style={({ pressed }) => ({ minHeight: 32, paddingHorizontal: 9, flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: pressed ? alpha(color.accent, 0.2) : "transparent" })}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: color.text }}>{t.did.levels[x.level]}</Text>
                        <Svg width={9} height={13} viewBox="0 0 12 18"><Path d="M2 7l4-4 4 4M2 11l4 4 4-4" fill="none" stroke={color.muted} strokeWidth={1.8} /></Svg>
                      </Pressable>
                    ) : null}
                    {ask ? (
                      <Pressable accessibilityRole="button" accessibilityState={{ expanded: asking === x.text }} onPress={() => { tapFeel(); setAsking(asking === x.text ? null : x.text); }} hitSlop={6} style={{ minHeight: 40, justifyContent: "center" }}>
                        <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{w.countsFor}</Text>
                      </Pressable>
                    ) : null}
                  </View>
                  {ask && asking === x.text ? (
                    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, paddingBottom: 10 }}>
                      {[...new Set([...OWN_SKILLS, ...mine.slice(0, 10)])].filter((id) => skillById[id]).sort((a, b) => byName(skillById[a], skillById[b])).map((id) => (
                        <Pressable key={id} accessibilityRole="button" onPress={() => { tapFeel(); setCounts((v) => ({ ...v, [x.text]: id })); setAsking(null); }}
                          style={({ pressed }) => ({ minHeight: 38, paddingHorizontal: 11, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.28), backgroundColor: pressed ? alpha(color.accent, 0.18) : "transparent" })}>
                          <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.text }}>{skillById[id].name}</Text>
                        </Pressable>
                      ))}
                    </View>
                  ) : null}
                </Lit>
              );
            })}
          </View>
        ) : (
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
            {usual.map((x) => (
              <Pressable key={x} accessibilityRole="button" accessibilityLabel={fill(w.addThis, { text: x })} onPress={() => add(x)}
                style={({ pressed }) => ({ minHeight: 36, paddingHorizontal: 10, justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.28), backgroundColor: pressed ? alpha(color.accent, 0.2) : "transparent" })}>
                <Text style={{ fontFamily: font.bodyMedium, fontSize: 13, color: color.text }}>{x}</Text>
              </Pressable>
            ))}
          </View>
        )}

        {failed ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.dangerSoft }}>{t.did.failed}</Text> : null}
        {known.length ? (
          <View style={{ flexDirection: "row", alignItems: "center", gap: 14, marginTop: 2 }}>
            {sum("coins") ? <Coins value={sum("coins")} sign="+" size={16} /> : null}
            {sum("xp") ? <Text style={{ fontFamily: font.num, fontSize: 16, color: color.accent }}>{`+${sum("xp")} EXP`}</Text> : null}
            <SysButton label={busy ? t.did.saving : t.did.save} onPress={log} disabled={busy} style={{ flex: 1 }} />
          </View>
        ) : null}
        {text.trim() ? null : (
          <Pressable accessibilityRole="button" onPress={() => { tapFeel(); onList(); }} hitSlop={{ left: 8, right: 8 }} style={{ minHeight: 34, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 13, color: color.accent }}>{w.list}</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
