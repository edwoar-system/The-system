// Listen: the LibriVox recording of a public-domain book (volunteers read them aloud; archive.org keeps the files).
// From build 1.11.0 it keeps playing with the screen off or the app in the background (expo-audio's background mode,
// app.json enableBackgroundPlayback) with the book on the Lock Screen (play/pause, 15 s back, 30 s ahead); older
// builds play while the app is open. The recording is found once (game/books.js AUDIO: a search in LibriVox's
// collection, the most downloaded match) and kept on this phone with your place in it. The time you listen counts
// as reading (did:reading:train:<min>, from 2 minutes).
import { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, Text, View } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { setAudioModeAsync, useAudioPlayer, useAudioPlayerStatus } from "expo-audio";
import { audioSearchUrl, audioTracks, MIN_LOG_MIN, pickAudio } from "../game/books";
import { bookById } from "../game/library";
import { coverUrl } from "../lib/books";
import { hasNative } from "../lib/systemNative";
import { completeQuest } from "../lib/day";
import { didId } from "../game/didit";
import { tapFeel } from "../lib/haptics";
import { t } from "../i18n";

const RATES = [0.8, 1, 1.25, 1.5, 1.75, 2];
const fill = (s, v) => Object.entries(v ?? {}).reduce((a, [k, x]) => a.split(`{${k}}`).join(String(x)), String(s ?? ""));
const clock = (s) => {
  const x = Math.max(0, Math.round(Number(s) || 0));
  const h = Math.floor(x / 3600);
  const m = Math.floor((x % 3600) / 60);
  const sec = String(x % 60).padStart(2, "0");
  return h ? `${h}:${String(m).padStart(2, "0")}:${sec}` : `${m}:${sec}`;
};

async function findRecording(bookId) {
  const key = `listen:${bookId}`;
  const hit = await AsyncStorage.getItem(key).catch(() => null);
  if (hit) {
    try { return JSON.parse(hit); } catch { /* look again */ }
  }
  const url = audioSearchUrl(bookId);
  if (!url) return { item: null, tracks: [] };
  const found = await (await fetch(url)).json();
  const item = pickAudio(bookId, found);
  if (!item) return { item: null, tracks: [] };
  const meta = await (await fetch(`https://archive.org/metadata/${encodeURIComponent(item)}`)).json();
  const tracks = audioTracks(meta);
  const title = String(meta?.metadata?.title ?? "");
  const rec = { item, title, tracks };
  if (tracks.length) AsyncStorage.setItem(key, JSON.stringify(rec)).catch(() => {});
  return rec;
}

// hush: a number that goes up when something else starts talking (the phone's voice): this one pauses. onPlay: the other way.
export default function Listen({ bookId, user, pal, hush = 0, onPlay = null }) {
  // This build can keep playing with the screen off (its Info.plist has the audio background mode).
  const background = Platform.OS === "ios" && hasNative("bgAudio");
  const [rec, setRec] = useState(null);
  const [state, setState] = useState("load"); // load | none | fail | ready
  const [cur, setCur] = useState(0);
  const [rate, setRate] = useState(1);
  const [all, setAll] = useState(false);
  const player = useAudioPlayer(null);
  const status = useAudioPlayerStatus(player);
  const loadedFor = useRef(null);
  const seekTo = useRef(null);
  const heard = useRef(0);
  const lastTick = useRef(null);
  const book = bookById[bookId];

  const load = useCallback(() => {
    setState("load");
    findRecording(bookId)
      .then(async (r) => {
        setRec(r);
        if (!r.tracks?.length) return setState("none");
        const saved = await AsyncStorage.getItem(`listen-pos:${bookId}`).then((s) => (s ? JSON.parse(s) : null)).catch(() => null);
        if (saved) {
          setCur(Math.min(r.tracks.length - 1, saved.t ?? 0));
          setRate(RATES.includes(saved.rate) ? saved.rate : 1);
          seekTo.current = saved.s ?? 0;
        }
        return setState("ready");
      })
      .catch(() => setState("fail"));
  }, [bookId]);
  useEffect(() => { load(); }, [load]);

  useEffect(() => { if (hush) { try { player.pause(); } catch { /* nothing loaded yet */ } } }, [hush]); // eslint-disable-line react-hooks/exhaustive-deps

  // Your place: kept every few seconds while playing.
  useEffect(() => {
    if (state !== "ready" || !status?.isLoaded) return;
    const s = Math.floor(status.currentTime ?? 0);
    if (s % 5 === 0) AsyncStorage.setItem(`listen-pos:${bookId}`, JSON.stringify({ t: cur, s, rate })).catch(() => {});
  }, [Math.floor((status?.currentTime ?? 0) / 5)]); // eslint-disable-line react-hooks/exhaustive-deps

  // The time heard, counted while it plays.
  useEffect(() => {
    const now = Date.now();
    if (status?.playing) {
      if (lastTick.current) heard.current += Math.min(30, (now - lastTick.current) / 1000);
      lastTick.current = now;
    } else lastTick.current = null;
  }, [status?.playing, Math.floor(status?.currentTime ?? 0)]); // eslint-disable-line react-hooks/exhaustive-deps

  // A chapter ends: the next one starts.
  useEffect(() => {
    if (status?.didJustFinish && rec?.tracks && cur < rec.tracks.length - 1) start(cur + 1, 0);
  }, [status?.didJustFinish]); // eslint-disable-line react-hooks/exhaustive-deps
  // Once a chapter has loaded: jump to where you were.
  useEffect(() => {
    if (status?.isLoaded && seekTo.current != null && loadedFor.current === cur) {
      const s = seekTo.current;
      seekTo.current = null;
      if (s > 2) player.seekTo(s).catch(() => {});
    }
  }, [status?.isLoaded]); // eslint-disable-line react-hooks/exhaustive-deps

  // Leaving: the Lock Screen controls go, back to the app's own sound settings, and the time heard logged as reading.
  useEffect(() => () => {
    try { player.clearLockScreenControls?.(); } catch { /* an older build */ }
    setAudioModeAsync({ playsInSilentMode: false, interruptionMode: "mixWithOthers", shouldPlayInBackground: false }).catch(() => {});
    const min = heard.current / 60;
    if (user && min >= MIN_LOG_MIN) {
      const m = Math.min(180, Math.round(min));
      completeQuest(user.uid, didId("reading", "train", m), "did", null, { note: fill(t.listen.logNote, { title: book?.title ?? "", min: m }).slice(0, 80) }).catch(() => {});
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The book on the Lock Screen while it plays (build 1.11.0; older builds just don't show it).
  function lockScreen(i) {
    if (Platform.OS === "web" || !background) return;
    const tr = rec?.tracks?.[i];
    const meta = { title: tr?.title || fill(t.listen.partN, { n: i + 1 }), artist: book?.author ?? "", albumTitle: book?.title ?? "", ...(coverUrl(bookId) ? { artworkUrl: coverUrl(bookId) } : {}) };
    // The same jumps as the buttons here: 15 s back, 30 s ahead.
    try { player.setActiveForLockScreen?.(true, meta, { showSeekBackward: true, showSeekForward: true, seekBackwardIntervalSeconds: 15, seekForwardIntervalSeconds: 30 }); } catch { /* an older build */ }
  }
  function start(i, at = null) {
    const tr = rec?.tracks?.[i];
    if (!tr?.url) return;
    onPlay?.();
    setAudioModeAsync({ playsInSilentMode: true, interruptionMode: "doNotMix", shouldPlayInBackground: background }).catch(() => {});
    setCur(i);
    if (at != null) seekTo.current = at;
    loadedFor.current = i;
    player.replace({ uri: tr.url });
    player.setPlaybackRate(rate);
    player.play();
    lockScreen(i);
    AsyncStorage.setItem(`listen-pos:${bookId}`, JSON.stringify({ t: i, s: at ?? 0, rate })).catch(() => {});
  }
  const toggle = () => {
    tapFeel();
    if (loadedFor.current !== cur) return start(cur, seekTo.current ?? 0);
    if (status?.playing) player.pause();
    else { onPlay?.(); player.play(); }
    return undefined;
  };
  const jump = (d) => {
    if (loadedFor.current !== cur) return;
    player.seekTo(Math.max(0, (status?.currentTime ?? 0) + d)).catch(() => {});
  };
  const setSpeed = (r) => {
    setRate(r);
    player.setPlaybackRate(r);
    AsyncStorage.setItem(`listen-pos:${bookId}`, JSON.stringify({ t: cur, s: Math.floor(status?.currentTime ?? 0), rate: r })).catch(() => {});
  };

  const text = { fontFamily: "InstrumentSans_400Regular", fontSize: 14, lineHeight: 20, color: pal.text };
  const muted = { ...text, fontSize: 12, lineHeight: 17, color: pal.muted };
  const label = { fontFamily: "InstrumentSans_600SemiBold", fontSize: 11, letterSpacing: 1.5, color: pal.muted, textTransform: "uppercase" };
  const btn = { minHeight: 44, minWidth: 44, paddingHorizontal: 12, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: pal.line };

  if (state === "load") return <View style={{ gap: 10, alignItems: "center", paddingVertical: 20 }}><ActivityIndicator color={pal.muted} /><Text style={muted}>{t.listen.finding}</Text></View>;
  if (state === "none") return <Text style={text}>{t.listen.none}</Text>;
  if (state === "fail") {
    return (
      <View style={{ gap: 10 }}>
        <Text style={text}>{t.listen.failed}</Text>
        <Pressable accessibilityRole="button" onPress={load} style={btn}><Text style={text}>{t.listen.retry}</Text></Pressable>
      </View>
    );
  }
  const tracks = rec.tracks;
  const tr = tracks[cur];
  const dur = status?.duration || tr?.secs || 0;
  const pos = loadedFor.current === cur ? status?.currentTime ?? 0 : seekTo.current ?? 0;
  const list = all ? tracks : tracks.slice(Math.max(0, cur - 2), cur + 4);
  const first = all ? 0 : Math.max(0, cur - 2);
  return (
    <View style={{ gap: 12 }}>
      <Text style={label}>{t.listen.title}</Text>
      <Text style={{ fontFamily: "InstrumentSans_600SemiBold", fontSize: 17, lineHeight: 23, color: pal.text }}>{tr?.title ?? ""}</Text>
      <Text style={muted}>{fill(t.listen.byLibrivox, { n: tracks.length })}</Text>
      <View style={{ height: 3, backgroundColor: pal.line }}><View style={{ height: 3, width: `${dur ? Math.min(100, (pos / dur) * 100) : 0}%`, backgroundColor: pal.accent }} /></View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        <Text style={muted}>{clock(pos)}</Text>
        <Text style={muted}>{dur ? clock(dur) : ""}</Text>
      </View>
      <View style={{ flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center" }}>
        <Pressable accessibilityRole="button" accessibilityLabel={t.listen.back15} onPress={() => jump(-15)} style={btn}><Text style={text}>−15 s</Text></Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={status?.playing ? t.listen.pause : t.listen.play} onPress={toggle}
          style={[btn, { minWidth: 96, borderColor: pal.accent }]}>
          {status?.isBuffering && status?.playing ? <ActivityIndicator color={pal.accent} /> : <Text style={[text, { fontFamily: "InstrumentSans_600SemiBold", color: pal.accent }]}>{status?.playing ? t.listen.pause : t.listen.play}</Text>}
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={t.listen.ahead30} onPress={() => jump(30)} style={btn}><Text style={text}>+30 s</Text></Pressable>
      </View>
      <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
        {RATES.map((r) => (
          <Pressable key={r} accessibilityRole="button" accessibilityState={{ selected: rate === r }} onPress={() => setSpeed(r)}
            style={{ minHeight: 36, minWidth: 48, paddingHorizontal: 8, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: rate === r ? pal.accent : pal.line }}>
            <Text style={[muted, { color: rate === r ? pal.accent : pal.text }]}>{`${r}×`}</Text>
          </Pressable>
        ))}
      </View>
      <Text style={label}>{t.listen.chapters}</Text>
      {list.map((x, k) => {
        const i = first + k;
        const on = i === cur;
        return (
          <Pressable key={x.file} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => start(i, 0)} style={{ minHeight: 44, paddingVertical: 6, justifyContent: "center", borderTopWidth: 1, borderColor: pal.line }}>
            <Text style={[text, on && { color: pal.accent, fontFamily: "InstrumentSans_600SemiBold" }]}>{`${i + 1}. ${x.title}`}</Text>
            {x.secs ? <Text style={muted}>{clock(x.secs)}</Text> : null}
          </Pressable>
        );
      })}
      {tracks.length > list.length || all ? (
        <Pressable accessibilityRole="button" onPress={() => setAll((v) => !v)} style={{ minHeight: 40, justifyContent: "center" }}>
          <Text style={[text, { color: pal.accent }]}>{all ? t.listen.fewer : fill(t.listen.allN, { n: tracks.length })}</Text>
        </Pressable>
      ) : null}
      <Text style={muted}>{Platform.OS === "web" ? t.listen.webNote : background ? t.listen.bgNote : t.listen.appNote}</Text>
      <Text style={muted}>{fill(t.listen.credit, { title: rec.title || rec.item })}</Text>
    </View>
  );
}
