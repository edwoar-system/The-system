// When is the weather bad for an outdoor quest? Uses WMO weather codes (as Open-Meteo gives them).
// Rain, snow, showers and thunder; strong wind; or real cold or heat.
const BAD_CODES = [
  51, 53, 55, 56, 57, // drizzle, freezing drizzle
  61, 63, 65, 66, 67, // rain, freezing rain
  71, 73, 75, 77, // snow
  80, 81, 82, 85, 86, // showers
  95, 96, 99, // thunderstorm
];
export const WEATHER_BONUS = 0.25; // going out anyway in bad weather pays 25% more

// w: { code, temp (°C), wind (km/h), rain (mm) }. Returns null (fine) or the reason: "rain" | "snow" | "storm" | "wind" | "cold" | "heat".
export function badWeather(w) {
  if (!w) return null;
  if ([95, 96, 99].includes(w.code)) return "storm";
  if ([71, 73, 75, 77, 85, 86].includes(w.code)) return "snow";
  if (BAD_CODES.includes(w.code) || (w.rain ?? 0) >= 0.5) return "rain";
  if ((w.wind ?? 0) >= 40) return "wind";
  if ((w.temp ?? 10) <= -5) return "cold";
  if ((w.temp ?? 10) >= 33) return "heat";
  return null;
}

// What a WMO weather code looks like: the icon to draw and the i18n key for its name.
export function weatherKind(code) {
  if (code === 0) return "clear";
  if (code === 1 || code === 2) return "partly";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "fog";
  if ([51, 53, 55, 56, 57].includes(code)) return "drizzle";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([95, 96, 99].includes(code)) return "storm";
  return "cloudy";
}

// The best hour to be outside in the next daylight hours: the lowest chance of rain, then the warmest.
export function bestOutdoorHour(hourly) {
  const light = (hourly ?? []).filter((h) => h.day).slice(0, 14);
  if (!light.length) return null;
  return [...light].sort((a, b) => a.rain - b.rain || b.temp - a.temp)[0];
}

// A short "what to wear" tip from the temperature it feels like, rain and wind. Returns i18n keys.
export function wearTips(now, today) {
  const tips = [];
  const feels = now?.feels ?? now?.temp ?? 12;
  if (feels <= 0) tips.push("freezing");
  else if (feels <= 8) tips.push("cold");
  else if (feels <= 15) tips.push("cool");
  else if (feels <= 22) tips.push("mild");
  else tips.push("warm");
  if ((today?.rain ?? 0) >= 50) tips.push("rain");
  if ((today?.wind ?? now?.wind ?? 0) >= 35) tips.push("wind");
  if ((today?.uv ?? 0) >= 6) tips.push("sun");
  return tips;
}
