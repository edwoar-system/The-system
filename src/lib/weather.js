// The weather where you are (Open-Meteo: free, no account). Needs your location, or your saved home.
// Checked when the app opens and every 30 minutes while it's open.
import { useEffect, useRef, useState } from "react";
import { AppState } from "react-native";
import { here, placeName } from "./location";
import { badWeather } from "../game/weather";

let now = null; // { code, temp, wind, rain, day, at, bad, key, place, src: live|place|home }
const listeners = new Set();
export const weatherNow = () => (now && Date.now() - now.at < 2 * 3600000 ? now : null);

// Where the weather is for: your location when it's on, else the city you picked, else your saved home.
async function weatherSpot(player) {
  const live = player?.locationOn ? await here({ maxAgeMs: 10 * 60000 }).catch(() => null) : null;
  if (live) return { pos: live, src: "live" };
  if (player?.weatherPlace) return { pos: player.weatherPlace, src: "place" };
  if (player?.places?.home) return { pos: player.places.home, src: "home" };
  return null;
}

export async function refreshWeather(player) {
  const spot = await weatherSpot(player);
  if (!spot) return null;
  const { pos, src } = spot;
  // Somewhere else (you travelled, or picked another city): ask again right away.
  const key = `${src}:${pos.lat.toFixed(2)},${pos.lon.toFixed(2)}`;
  if (now && now.key === key && Date.now() - now.at < 30 * 60000) return now;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${pos.lat.toFixed(3)}&longitude=${pos.lon.toFixed(3)}&current=temperature_2m,precipitation,weather_code,wind_speed_10m,is_day`;
  try {
    const res = await fetch(url);
    if (!res.ok) return now;
    const c = (await res.json()).current ?? {};
    const w = { code: c.weather_code, temp: c.temperature_2m, wind: c.wind_speed_10m, rain: c.precipitation, day: c.is_day !== 0, at: Date.now() };
    const place = src === "live" ? await placeName(pos).catch(() => null) : pos.name ?? null;
    now = { ...w, bad: badWeather(w), key, place, src };
    listeners.forEach((f) => f(now));
  } catch {
    // Keep the last answer.
  }
  return now;
}

export function useWeather(player) {
  const [w, setW] = useState(weatherNow());
  const on = !!player?.locationOn || !!player?.places?.home || !!player?.weatherPlace;
  // Turning location on or picking another city asks again; other changes to the player don't.
  const where = `${!!player?.locationOn}|${player?.weatherPlace?.lat ?? ""},${player?.weatherPlace?.lon ?? ""}|${player?.places?.home?.lat ?? ""}`;
  const live = useRef(player);
  live.current = player;
  useEffect(() => {
    listeners.add(setW);
    return () => listeners.delete(setW);
  }, []);
  useEffect(() => {
    if (!on) return undefined;
    let alive = true;
    const tick = () => { if (alive) refreshWeather(live.current).catch(() => {}); };
    tick();
    const id = setInterval(tick, 30 * 60000);
    // Back in the app after a while (or after a trip): check again; refreshWeather only asks when it's stale or
    // you're somewhere else.
    const sub = AppState.addEventListener("change", (st) => { if (st === "active") tick(); });
    return () => { alive = false; clearInterval(id); sub.remove(); };
  }, [on, where]);
  return on ? w : null;
}

// The full forecast for the weather page: now, the next 24 hours and 7 days, plus sunrise, sunset and UV.
// Uses your location when it's on, else the city you picked (weatherPlace), else your saved home.
let forecast = null; // { at, key, data }
export async function fetchForecast(player, { force = false } = {}) {
  const live = player?.locationOn ? await here({ maxAgeMs: 10 * 60000 }).catch(() => null) : null;
  const pos = live ?? player?.weatherPlace ?? player?.places?.home ?? null;
  if (!pos) return null;
  const key = `${pos.lat.toFixed(2)},${pos.lon.toFixed(2)}`;
  if (!force && forecast && forecast.key === key && Date.now() - forecast.at < 20 * 60000) return forecast.data;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${pos.lat.toFixed(3)}&longitude=${pos.lon.toFixed(3)}`
    + "&current=temperature_2m,apparent_temperature,relative_humidity_2m,precipitation,weather_code,wind_speed_10m,is_day"
    + "&hourly=temperature_2m,precipitation_probability,weather_code,is_day"
    + "&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset,uv_index_max,wind_speed_10m_max"
    + "&timezone=auto&forecast_days=7";
  const res = await fetch(url);
  if (!res.ok) throw new Error("weather-failed");
  const j = await res.json();
  const c = j.current ?? {};
  const nowIso = c.time ?? new Date().toISOString().slice(0, 16);
  const start = Math.max(0, (j.hourly?.time ?? []).findIndex((tm) => tm >= nowIso.slice(0, 13)));
  const hourly = (j.hourly?.time ?? []).slice(start, start + 24).map((tm, i) => ({
    time: tm, temp: j.hourly.temperature_2m[start + i], rain: j.hourly.precipitation_probability?.[start + i] ?? 0, code: j.hourly.weather_code[start + i], day: j.hourly.is_day?.[start + i] === 1,
  }));
  const daily = (j.daily?.time ?? []).map((d, i) => ({
    date: d, code: j.daily.weather_code[i], max: j.daily.temperature_2m_max[i], min: j.daily.temperature_2m_min[i], rain: j.daily.precipitation_probability_max?.[i] ?? 0,
    mm: j.daily.precipitation_sum?.[i] ?? 0, sunrise: j.daily.sunrise?.[i], sunset: j.daily.sunset?.[i], uv: j.daily.uv_index_max?.[i], wind: j.daily.wind_speed_10m_max?.[i],
  }));
  const data = {
    place: live ? await placeName(live).catch(() => null) : pos.name ?? null, live: !!live,
    now: { temp: c.temperature_2m, feels: c.apparent_temperature, humidity: c.relative_humidity_2m, rain: c.precipitation, code: c.weather_code, wind: c.wind_speed_10m, day: c.is_day === 1 },
    hourly, daily,
  };
  forecast = { at: Date.now(), key, data };
  return data;
}

// Find a city by name (Open-Meteo geocoding): [{ name, country, lat, lon }].
export async function searchCity(name) {
  const q = String(name ?? "").trim();
  if (q.length < 2) return [];
  const res = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(q)}&count=6&language=en&format=json`);
  if (!res.ok) return [];
  const j = await res.json();
  return (j.results ?? []).map((r) => ({ name: r.name, country: r.country ?? "", region: r.admin1 ?? "", lat: r.latitude, lon: r.longitude }));
}
