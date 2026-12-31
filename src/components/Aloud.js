// The phone reads the book to you (rules: game/aloud.js, the voice: lib/aloud.js). Three parts for the reader:
// useAloud (state and buttons), AloudBar (a thin bar under the page while it reads: a paragraph back, pause, a
// paragraph ahead, the voice, stop) and AloudPanel (in the Listen sheet: start, speed, the voices with a sample).
// Real people's voices aren't copied: these are the voices that come with the phone or the browser.
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import Svg, { Path } from "react-native-svg";
import { aloudSettings, canReadAloud, inBackground, makeAloud, saveAloud, sayWith, unlock, voicesFor } from "../lib/aloud";
import { SPEEDS, pickVoice } from "../game/aloud";
import { textOf } from "../game/books";
import { chapterBlocks, coverUrl } from "../lib/books";
import { tapFeel } from "../lib/haptics";
import { t } from "../i18n";

const fill = (s, v) => Object.entries(v ?? {}).reduce((a, [k, x]) => a.split(`{${k}}`).join(String(x)), String(s ?? ""));
const SANS = "InstrumentSans_400Regular";
const BOLD = "InstrumentSans_600SemiBold";
export const BAR_H = 50;

export function useAloud({ id, base, index, title, author, onHeard }) {
  const [state, setState] = useState("off");
  const [spot, setSpot] = useState(null);
  const [pace, setPace] = useState(null);
  const [voices, setVoices] = useState(null); // null = not asked yet
  const [voice, setVoiceNow] = useState(null);
  const [speed, setSpeedNow] = useState("normal");
  const engine = useRef(null);
  const heard = useRef(onHeard);
  useEffect(() => { heard.current = onHeard; });
  const lang = textOf(id)?.lang ?? "en";

  // Another text (the plain version, another book) or leaving: the voice stops.
  useEffect(() => () => { engine.current?.close(); engine.current = null; setState("off"); setSpot(null); }, [id]);
  const get = () => {
    if (!engine.current && index) {
      engine.current = makeAloud({
        id, title, author, cover: coverUrl(base), lang, chapters: index.ch, words: { chapter: lang === "de" ? "Kapitel" : "Chapter" },
        load: (i) => chapterBlocks(id, i),
        onState: (s) => { setState(s); if (s === "on") setVoiceNow(engine.current?.voice() ?? null); if (s === "off" || s === "end") setSpot(null); },
        onPiece: setSpot,
        onHeard: (sec) => heard.current?.(sec),
        onPace: setPace,
      });
    }
    return engine.current;
  };
  // The voices are asked for when the panel opens (and again each time: you may have just downloaded one).
  const look = useCallback(async () => {
    const [saved, list] = await Promise.all([aloudSettings(), voicesFor(lang)]);
    setVoices(list);
    setSpeedNow(saved.speed);
    setVoiceNow((now) => list.find((v) => v.id === now?.id) ?? pickVoice(list, saved.voice[lang]));
  }, [lang]);

  return {
    can: canReadAloud(), state, spot, pace, voices, voice, speed, look,
    busy: state === "on" || state === "starting",
    open: state === "on" || state === "starting" || state === "paused" || state === "fail",
    play: (at) => { tapFeel(); unlock(); get()?.play(at); },
    toggle: () => { tapFeel(); unlock(); get()?.toggle(); },
    pause: () => engine.current?.pause(),
    skip: (d) => { tapFeel(); get()?.skip(d); },
    stop: () => engine.current?.stop(),
    pickVoice: (v) => {
      tapFeel(); unlock();
      setVoiceNow(v);
      saveAloud({ voice: { [lang]: v.id } });
      engine.current?.setVoice(v);
      if (!(state === "on" || state === "starting")) sayWith(fill(lang === "de" ? t.aloud.sampleDe : t.aloud.sample, { name: v.name }), v, speed);
    },
    pickSpeed: (s) => { tapFeel(); setSpeedNow(s); saveAloud({ speed: s }).then(() => engine.current?.setSpeed(s)); },
  };
}

const ICONS = {
  play: "M7 4.5v15l12-7.5z",
  pause: "M7 4.5h3.6v15H7zM13.4 4.5H17v15h-3.6z",
  back: "M12 5.5 5 12l7 6.5zM19 5.5 12 12l7 6.5z",
  ahead: "M12 5.5l7 6.5-7 6.5zM5 5.5l7 6.5-7 6.5z",
};
const Icon = ({ name, tone, size = 22 }) => <Svg width={size} height={size} viewBox="0 0 24 24"><Path d={ICONS[name]} fill={tone} /></Svg>;

function RoundButton({ name, label, tone, onPress, disabled = false }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} disabled={disabled} onPress={onPress} hitSlop={4}
      style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center", opacity: disabled ? 0.35 : 1 }}>
      <Icon name={name} tone={tone} />
    </Pressable>
  );
}

// Under the page while it reads. `away` = you turned to another page: one tap brings you back to the voice.
export function AloudBar({ al, pal, away, onToggle, onBack, onOpen, style }) {
  return (
    <View style={[{ height: BAR_H, flexDirection: "row", alignItems: "center", backgroundColor: pal.bar, borderTopWidth: 1, borderBottomWidth: 1, borderColor: pal.line }, style]}>
      <RoundButton name="back" label={t.aloud.back} tone={pal.text} onPress={() => al.skip(-1)} />
      {al.state === "starting" ? <View style={{ width: 48, alignItems: "center" }}><ActivityIndicator color={pal.accent} /></View>
        : <RoundButton name={al.state === "on" ? "pause" : "play"} label={al.state === "on" ? t.aloud.pause : t.aloud.goOn} tone={pal.accent} onPress={onToggle} />}
      <RoundButton name="ahead" label={t.aloud.ahead} tone={pal.text} onPress={() => al.skip(1)} />
      <Pressable accessibilityRole="button" onPress={away ? onBack : onOpen} style={{ flex: 1, minHeight: 48, justifyContent: "center", paddingHorizontal: 6 }}>
        <Text numberOfLines={1} style={{ fontFamily: BOLD, fontSize: 13, color: away ? pal.accent : pal.text }}>
          {al.state === "fail" ? t.aloud.failedShort : away ? t.aloud.toVoice : al.voice ? fill(al.state === "paused" ? t.aloud.paused : t.aloud.reads, { name: al.voice.name }) : t.aloud.getting}
        </Text>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={t.aloud.stop} onPress={al.stop} style={{ minWidth: 48, minHeight: 48, alignItems: "center", justifyContent: "center" }}>
        <Text style={{ fontFamily: BOLD, fontSize: 15, color: pal.muted }}>✕</Text>
      </Pressable>
    </View>
  );
}

const SHOWN = 4;
// onHere: you turned to another page while it reads (or waits) somewhere else.
export function AloudPanel({ al, pal, onStart, onHere = null }) {
  const [all, setAll] = useState(false);
  const { look } = al;
  useEffect(() => { look(); }, [look]);
  const text = { fontFamily: SANS, fontSize: 14, lineHeight: 20, color: pal.text };
  const muted = { ...text, fontSize: 12, lineHeight: 17, color: pal.muted };
  const label = { fontFamily: BOLD, fontSize: 13, color: pal.text };
  if (!al.can || (al.voices && !al.voices.length)) return <Text style={text}>{Platform.OS === "web" ? t.aloud.noneWeb : al.can ? t.aloud.noneApp : t.aloud.oldApp}</Text>;
  const list = al.voices ?? [];
  // The chosen voice always shows, also when it's far down the list.
  const top = list.filter((v, i) => i < SHOWN || v.id === al.voice?.id);
  const shown = all ? list : top;
  const plainOnly = Platform.OS === "ios" && list.length > 0 && !list.some((v) => v.q >= 3);
  const about = (v) => [t.aloud.accents[v.accent], v.fun ? t.aloud.fun : t.aloud.quality[v.q]].filter(Boolean).join(", ");
  return (
    <View style={{ gap: 14 }}>
      <Pressable accessibilityRole="button" onPress={onStart}
        style={{ minHeight: 50, paddingHorizontal: 14, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: pal.accent, backgroundColor: pal.bg }}>
        {al.state === "starting" ? <ActivityIndicator color={pal.accent} /> : <Icon name={al.state === "on" ? "pause" : "play"} tone={pal.accent} size={18} />}
        <Text style={{ fontFamily: BOLD, fontSize: 15, color: pal.accent }}>{al.state === "on" ? t.aloud.pause : al.state === "paused" ? t.aloud.goOn : t.aloud.start}</Text>
      </Pressable>
      {onHere ? (
        <Pressable accessibilityRole="button" onPress={onHere} style={{ minHeight: 40, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ fontFamily: BOLD, fontSize: 14, color: pal.accent }}>{t.aloud.here}</Text>
        </Pressable>
      ) : null}
      {al.state === "fail" ? <Text accessibilityLiveRegion="polite" style={{ ...text, color: pal.accent }}>{t.aloud.failed}</Text> : <Text style={muted}>{t.aloud.sub}</Text>}

      <View style={{ gap: 8 }}>
        <Text style={label}>{t.aloud.speed}</Text>
        <View accessibilityRole="radiogroup" style={{ flexDirection: "row", flexWrap: "wrap", gap: 6 }}>
          {SPEEDS.map((s) => {
            const on = al.speed === s;
            return (
              <Pressable key={s} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => al.pickSpeed(s)}
                style={{ minHeight: 44, paddingHorizontal: 11, justifyContent: "center", borderWidth: 1, borderColor: on ? pal.accent : pal.line, backgroundColor: on ? pal.bg : "transparent" }}>
                <Text style={{ fontFamily: on ? BOLD : SANS, fontSize: 13, color: on ? pal.accent : pal.text }}>{t.aloud.speeds[s]}</Text>
              </Pressable>
            );
          })}
        </View>
        {al.pace ? <Text style={muted}>{fill(t.aloud.pace, { n: Math.round(al.pace / 5) * 5 })}</Text> : null}
      </View>

      <View>
        <Text style={[label, { marginBottom: 4 }]}>{t.aloud.voice}</Text>
        {al.voices ? null : <ActivityIndicator color={pal.muted} style={{ alignSelf: "flex-start", marginVertical: 10 }} />}
        {plainOnly ? <Text style={{ ...text, fontSize: 13, lineHeight: 19, marginBottom: 6 }}>{t.aloud.better}</Text> : null}
        {shown.map((v) => {
          const on = v.id === al.voice?.id;
          return (
            <Pressable key={v.id} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => al.pickVoice(v)}
              style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: 1, borderColor: pal.line }}>
              <Text style={{ width: 16, fontFamily: BOLD, fontSize: 14, color: pal.accent }}>{on ? "✓" : ""}</Text>
              <Text style={{ flex: 1, fontFamily: on ? BOLD : SANS, fontSize: 15, color: on ? pal.accent : pal.text }}>{v.name}</Text>
              <Text style={muted}>{about(v)}</Text>
            </Pressable>
          );
        })}
        {list.length > top.length ? (
          <Pressable accessibilityRole="button" accessibilityState={{ expanded: all }} onPress={() => setAll((x) => !x)} style={{ minHeight: 44, justifyContent: "center", borderTopWidth: 1, borderColor: pal.line }}>
            <Text style={{ fontFamily: BOLD, fontSize: 14, color: pal.accent }}>{all ? t.aloud.fewer : fill(t.aloud.all, { n: list.length })}</Text>
          </Pressable>
        ) : null}
      </View>
      {Platform.OS === "ios" && !plainOnly ? <Text style={muted}>{t.aloud.better}</Text> : null}
      <Text style={muted}>{Platform.OS === "web" ? t.aloud.webNote : inBackground() ? t.aloud.bgNote : t.aloud.appNote}</Text>
    </View>
  );
}
