// The weather page: now, the next 24 hours, 7 days, sunrise and sunset, the best time to go outside today and
// what to wear. Location when it's on, otherwise a city you pick (searchable). Data: Open-Meteo (lib/weather.js).
import { useCallback, useEffect, useState } from "react";
import { Modal, Platform, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import Svg, { Circle, Line, Path } from "react-native-svg";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { bestOutdoorHour, wearTips, weatherKind } from "../game/weather";
import { fetchForecast, searchCity } from "../lib/weather";
import { setWeatherPlace } from "../lib/player";
import { askLocation, setLocationOn } from "../lib/location";
import { Frame, Label } from "./sys";
import SwipeBack from "./SwipeBack";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const hh = (iso) => String(iso ?? "").slice(11, 16);
const deg = (n) => (n == null ? "–" : `${Math.round(n)}°`);

// Simple line icons for the weather kinds.
export function WeatherIcon({ code, day = true, size = 28 }) {
  const { color } = useTheme();
  const k = weatherKind(code);
  const sun = color.gold;
  const line = color.text;
  const sw = 1.6;
  const cloud = "M7 18h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 18z";
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24">
      {k === "clear" ? (day ? (
        <>
          <Circle cx={12} cy={12} r={4.5} fill="none" stroke={sun} strokeWidth={sw} />
          {[0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
            const r = (a * Math.PI) / 180;
            return <Line key={a} x1={12 + Math.cos(r) * 7} y1={12 + Math.sin(r) * 7} x2={12 + Math.cos(r) * 9.5} y2={12 + Math.sin(r) * 9.5} stroke={sun} strokeWidth={sw} strokeLinecap="round" />;
          })}
        </>
      ) : <Path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z" fill="none" stroke={line} strokeWidth={sw} strokeLinejoin="round" />) : null}
      {k === "partly" ? (
        <>
          {day ? <Circle cx={8} cy={8} r={3.5} fill="none" stroke={sun} strokeWidth={sw} /> : <Path d="M11 7.5A4 4 0 0 1 6 3a4 4 0 1 0 5 4.5z" fill="none" stroke={line} strokeWidth={sw} />}
          <Path d={cloud} fill={color.bg} stroke={line} strokeWidth={sw} strokeLinejoin="round" />
        </>
      ) : null}
      {["cloudy", "fog", "drizzle", "rain", "snow", "storm"].includes(k) ? <Path d={k === "cloudy" || k === "fog" ? "M7 17h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 17z" : "M7 14h10a4 4 0 0 0 0-8 5.5 5.5 0 0 0-10.6 1.5A3.3 3.3 0 0 0 7 14z"} fill="none" stroke={line} strokeWidth={sw} strokeLinejoin="round" /> : null}
      {k === "fog" ? [19.5, 22].map((y) => <Line key={y} x1={5} y1={y} x2={19} y2={y} stroke={line} strokeWidth={sw} strokeLinecap="round" />) : null}
      {k === "drizzle" || k === "rain" ? (k === "rain" ? [8, 12, 16] : [9, 15]).map((x) => <Line key={x} x1={x} y1={16.5} x2={x - 1.5} y2={21} stroke="#60AAFF" strokeWidth={sw} strokeLinecap="round" />) : null}
      {k === "snow" ? [8, 12, 16].map((x) => <Circle key={x} cx={x} cy={18.5 + (x === 12 ? 1.5 : 0)} r={1.1} fill={line} />) : null}
      {k === "storm" ? <Path d="M13 15l-3 4h3l-2 4" fill="none" stroke={sun} strokeWidth={sw} strokeLinecap="round" strokeLinejoin="round" /> : null}
    </Svg>
  );
}

// The weather at the top of the quest screen (Edward, Dec 27: "the weather where I'm at right now, a bit higher,
// where you can see it"): the sky now, the temperature and the place, so you see at once if it's the wrong town.
export function WeatherChip({ weather, onPress }) {
  const { color, font } = useTheme();
  const tone = alpha(color.accent, 0.32);
  const temp = weather ? Math.round(weather.temp) : null;
  const where = weather ? weather.place ?? (weather.src === "home" ? t.weatherPage.homeShort : null) : null;
  const a11y = weather ? fill(t.weatherPage.chipA11y, { temp, kind: t.weatherPage.kinds[weatherKind(weather.code)], where: where ?? t.weatherPage.here }) : t.weatherPage.open;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={a11y} onPress={onPress} hitSlop={4}
      style={({ pressed }) => ({ minHeight: 30, paddingLeft: weather ? 6 : 9, paddingRight: 9, flexDirection: "row", alignItems: "center", gap: 5, borderWidth: 1, borderColor: tone,
        backgroundColor: pressed ? alpha(color.accent, 0.18) : "transparent" })}>
      {weather ? <WeatherIcon code={weather.code} day={weather.day !== false} size={17} /> : null}
      <Text numberOfLines={1} style={{ maxWidth: 170, fontFamily: font.bodyBold, fontSize: 11, letterSpacing: 0.5, color: color.text }}>
        {weather ? `${temp}°${where ? `  ${where}` : ""}` : t.weatherPage.open}
      </Text>
    </Pressable>
  );
}

function PlacePicker({ user, onPicked }) {
  const { color, font } = useTheme();
  const [q, setQ] = useState("");
  const [found, setFound] = useState([]);
  const [busy, setBusy] = useState(false);
  async function search() {
    setBusy(true);
    try { setFound(await searchCity(q)); } catch { setFound([]); } finally { setBusy(false); }
  }
  return (
    <View style={{ gap: 8 }}>
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput value={q} onChangeText={setQ} onSubmitEditing={search} returnKeyType="search" placeholder={t.weatherPage.cityPlaceholder} placeholderTextColor={color.muted} accessibilityLabel={t.weatherPage.cityPlaceholder}
          style={{ flex: 1, minHeight: 46, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) }} />
        <Pressable accessibilityRole="button" onPress={search} disabled={busy} style={{ minHeight: 46, paddingHorizontal: 14, justifyContent: "center", borderWidth: 1, borderColor: color.frame }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{busy ? "…" : t.weatherPage.search}</Text>
        </Pressable>
      </View>
      {found.map((p) => (
        <Pressable key={`${p.lat},${p.lon}`} accessibilityRole="button" onPress={async () => { const place = { name: p.name, lat: p.lat, lon: p.lon }; await setWeatherPlace(user.uid, place).catch(() => {}); onPicked(place); }}
          style={{ minHeight: 44, justifyContent: "center", borderBottomWidth: 1, borderBottomColor: color.line }}>
          <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: "#FFFFFF" }}>{p.name}<Text style={{ fontFamily: font.body, color: color.muted }}>{`  ${[p.region, p.country].filter(Boolean).join(", ")}`}</Text></Text>
        </Pressable>
      ))}
    </View>
  );
}

export default function Weather({ user, player, onClose }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState(null);
  const [state, setState] = useState("loading"); // loading | ok | none | error
  const [picking, setPicking] = useState(false);
  const load = useCallback(async (force = false, p = player) => {
    setState("loading");
    try {
      const d = await fetchForecast(p, { force });
      setData(d);
      setState(d ? "ok" : "none");
    } catch {
      setState("error");
    }
  }, [player]);
  useEffect(() => { load(); }, [load]);

  const today = data?.daily?.[0];
  const best = data ? bestOutdoorHour(data.hourly) : null;
  const tips = data ? wearTips(data.now, today) : [];
  const allMin = data ? Math.min(...data.daily.map((d) => d.min)) : 0;
  const allMax = data ? Math.max(...data.daily.map((d) => d.max)) : 1;
  const where = data?.live ? data.place ?? t.weatherPage.here : data?.place ?? player.weatherPlace?.name ?? t.weatherPage.home;
  const [hereMsg, setHereMsg] = useState(null);
  // Away from home with location off: one tap to use where you are now (it's the same switch as on the quest screen).
  async function useHere() {
    setHereMsg(null);
    const p = await askLocation();
    if (p !== "granted") { setHereMsg(p === "unavailable" ? t.fit.unavailable : t.fit.denied); return; }
    await setLocationOn(user.uid, true).catch(() => {});
    setPicking(false);
    load(true, { ...player, locationOn: true });
  }

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <SwipeBack home onBack={onClose}>
        <View style={{ flex: 1, backgroundColor: color.bg }}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 48, paddingHorizontal: 16, maxWidth: 600, width: "100%", alignSelf: "center", gap: 16 }}>
            {/* Back on the left; the top right is the QUESTS button's, so Change place sits under the title. */}
            <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
              <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.weatherPage.back}`}</Text>
            </Pressable>
            <View style={{ gap: 2 }}>
              <Text accessibilityRole="header" style={{ fontFamily: font.bold, fontSize: 24, color: "#FFFFFF" }}>{fill(t.weatherPage.title, { where })}</Text>
              <Pressable accessibilityRole="button" onPress={() => setPicking((x) => !x)} hitSlop={6} style={{ minHeight: 36, justifyContent: "center", alignSelf: "flex-start" }}>
                <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.muted }}>{picking ? t.weatherPage.cancel : `${t.weatherPage.change} ›`}</Text>
              </Pressable>
            </View>
            {!player.locationOn && Platform.OS !== "web" ? (
              <View style={{ gap: 4 }}>
                <Pressable accessibilityRole="button" onPress={useHere} style={({ pressed }) => ({ minHeight: 44, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: color.frame, backgroundColor: pressed ? alpha(color.accent, 0.16) : alpha(color.accent, 0.06) })}>
                  <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{t.weatherPage.useHere}</Text>
                  <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.weatherPage.useHereSub}</Text>
                </Pressable>
                {hereMsg ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.gold }}>{hereMsg}</Text> : null}
              </View>
            ) : null}

            {picking || state === "none" ? (
              <View style={{ gap: 8 }}>
                <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: color.text }}>{state === "none" ? t.weatherPage.noPlace : t.weatherPage.pickSub}</Text>
                <PlacePicker user={user} onPicked={(place) => { setPicking(false); load(true, { ...player, locationOn: false, weatherPlace: place }); }} />
              </View>
            ) : null}
            {state === "loading" ? <Text style={{ fontFamily: font.body, fontSize: 14, color: color.muted }}>{t.weatherPage.loading}</Text> : null}
            {state === "error" ? (
              <Pressable accessibilityRole="button" onPress={() => load(true)} style={{ minHeight: 44, justifyContent: "center" }}>
                <Text style={{ fontFamily: font.body, fontSize: 14, color: color.dangerSoft }}>{t.weatherPage.failed}</Text>
              </Pressable>
            ) : null}

            {data && state === "ok" ? (
              <>
                {/* Now */}
                <Frame cut={14} contentStyle={{ padding: 18, flexDirection: "row", alignItems: "center", gap: 16 }}>
                  <WeatherIcon code={data.now.code} day={data.now.day} size={64} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={{ fontFamily: font.num, fontSize: 48, lineHeight: 52, color: "#FFFFFF" }}>{deg(data.now.temp)}</Text>
                    <Text style={{ fontFamily: font.bodyBold, fontSize: 15, color: color.text }}>{t.weatherPage.kinds[weatherKind(data.now.code)]}</Text>
                    <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.weatherPage.nowLine, { feels: deg(data.now.feels), wind: Math.round(data.now.wind ?? 0), hum: Math.round(data.now.humidity ?? 0) })}</Text>
                    {today ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.weatherPage.todayLine, { min: deg(today.min), max: deg(today.max), rain: today.rain })}</Text> : null}
                  </View>
                </Frame>

                {/* For you today */}
                <Frame cut={12} contentStyle={{ padding: 14, gap: 8 }}>
                  <Label tone={color.gold}>{t.weatherPage.forYou}</Label>
                  {best ? <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{fill(best.rain >= 60 ? t.weatherPage.bestWet : t.weatherPage.best, { time: hh(best.time), temp: deg(best.temp), rain: best.rain })}</Text> : null}
                  <Text style={{ fontFamily: font.bodyMedium, fontSize: 14, lineHeight: 20, color: color.text }}>{tips.map((k) => t.weatherPage.wear[k]).join(" ")}</Text>
                  {today?.sunrise ? <Text style={{ fontFamily: font.body, fontSize: 13, color: color.muted }}>{fill(t.weatherPage.sun, { rise: hh(today.sunrise), set: hh(today.sunset), uv: Math.round(today.uv ?? 0) })}</Text> : null}
                </Frame>

                {/* Next 24 hours */}
                <Label tone={color.hi}>{t.weatherPage.hours}</Label>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
                  {data.hourly.map((h, i) => (
                    <View key={h.time} style={{ width: 58, paddingVertical: 10, alignItems: "center", gap: 4, borderWidth: 1, borderColor: i === 0 ? color.frame : alpha(color.accent, 0.18) }}>
                      <Text style={{ fontFamily: font.bodyBold, fontSize: 12, color: i === 0 ? "#FFFFFF" : color.muted }}>{i === 0 ? t.weatherPage.now : hh(h.time)}</Text>
                      <WeatherIcon code={h.code} day={h.day} size={26} />
                      <Text style={{ fontFamily: font.num, fontSize: 15, color: "#FFFFFF" }}>{deg(h.temp)}</Text>
                      <Text style={{ fontFamily: font.body, fontSize: 11, color: h.rain >= 40 ? "#60AAFF" : color.muted }}>{`${h.rain}%`}</Text>
                    </View>
                  ))}
                </ScrollView>

                {/* 7 days */}
                <Label tone={color.hi}>{t.weatherPage.days}</Label>
                <Frame cut={12} contentStyle={{ paddingHorizontal: 14, paddingVertical: 4 }}>
                  {data.daily.map((d, i) => {
                    const span = Math.max(1, allMax - allMin);
                    const left = ((d.min - allMin) / span) * 100;
                    const width = Math.max(6, ((d.max - d.min) / span) * 100);
                    const name = i === 0 ? t.weatherPage.today : t.weatherPage.weekdays[new Date(`${d.date}T12:00:00`).getDay()];
                    return (
                      <View key={d.date} style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 10, borderTopWidth: i ? 1 : 0, borderTopColor: color.line }}>
                        <Text style={{ width: 46, fontFamily: font.bodyBold, fontSize: 14, color: "#FFFFFF" }}>{name}</Text>
                        <WeatherIcon code={d.code} size={24} />
                        <Text style={{ width: 34, fontFamily: font.body, fontSize: 12, color: d.rain >= 40 ? "#60AAFF" : color.muted }}>{`${d.rain}%`}</Text>
                        <Text style={{ width: 30, fontFamily: font.num, fontSize: 14, color: color.muted, textAlign: "right" }}>{deg(d.min)}</Text>
                        <View style={{ flex: 1, height: 4, backgroundColor: alpha(color.accent, 0.12) }}>
                          <View style={{ position: "absolute", left: `${left}%`, width: `${Math.min(width, 100 - left)}%`, height: 4, backgroundColor: color.accent }} />
                        </View>
                        <Text style={{ width: 30, fontFamily: font.num, fontSize: 14, color: "#FFFFFF" }}>{deg(d.max)}</Text>
                      </View>
                    );
                  })}
                </Frame>
                <Text style={{ fontFamily: font.body, fontSize: 11, color: color.muted }}>{t.weatherPage.credit}</Text>
              </>
            ) : null}
          </ScrollView>
        </View>
      </SwipeBack>
    </Modal>
  );
}
