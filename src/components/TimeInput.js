// A time you can set three ways: tap − / + (5 minutes), hold them to run fast, or tap the time and type it
// ("1510", "15:10", "9"). Value is in hours (15.1667 = 15:10); hours past 24 mean after midnight.
import { useEffect, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

const STEP = 5 / 60;
const roundMin = (h) => Math.round(h * 60) / 60;
export const fmtTime = (h) => {
  const m = Math.round(h * 60);
  const hh = Math.floor(m / 60) % 24;
  return `${String(hh).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
};
// "1510", "15:10", "15.10", "9", "930" → hours, or null. Times before `min` are read as after midnight.
export function parseTime(text, min = 0, max = 30) {
  const s = String(text ?? "").trim().replace(/[.,h ]/g, ":");
  let hh;
  let mm;
  if (s.includes(":")) [hh, mm] = s.split(":").map((x) => Number(x || 0));
  else if (/^\d{1,2}$/.test(s)) [hh, mm] = [Number(s), 0];
  else if (/^\d{3,4}$/.test(s)) [hh, mm] = [Number(s.slice(0, -2)), Number(s.slice(-2))];
  else return null;
  if (!Number.isFinite(hh) || !Number.isFinite(mm) || hh > 23 || mm > 59) return null;
  const h = hh + mm / 60;
  return h < min && h + 24 <= max ? h + 24 : h;
}

// How a hold runs: it only repeats after HOLD_DELAY of a real press, then 5 minutes at a time (15 after a while),
// and never more than HOLD_MAX ms or HOLD_SPAN hours in one press, so a lost release (a scroll that takes the
// touch, a re-render) can't send the time running off. The time shown is the input's own while you change it and
// for SETTLE ms after, so values saving in the background can't make it jump back and forth.
const HOLD_DELAY = 500;
const HOLD_MAX = 2500;
const HOLD_SPAN = 2;
const SETTLE = 1500;

export default function TimeInput({ label, value, onChange, min = 0, max = 30, compact = false }) {
  const { color, font } = useTheme();
  const [typing, setTyping] = useState(null);
  const [shown, setShown] = useState(value);
  const timer = useRef(null);
  const live = useRef(value);
  const holding = useRef(false);
  const touchedAt = useRef(0);
  const settle = useRef(null);
  // A value from outside counts only when you're not changing it.
  useEffect(() => {
    if (holding.current || Date.now() - touchedAt.current < SETTLE) return;
    live.current = value;
    setShown(value);
  }, [value]);
  useEffect(() => () => { holding.current = false; clearTimeout(timer.current); clearTimeout(settle.current); }, []);
  const valueRef = useRef(value);
  valueRef.current = value;

  const clamp = (h) => Math.min(max, Math.max(min, roundMin(h)));
  const set = (next) => {
    live.current = next;
    touchedAt.current = Date.now();
    setShown(next);
    onChange(next);
    // After you stop, take what's saved again (it should be the same).
    clearTimeout(settle.current);
    settle.current = setTimeout(() => { if (!holding.current) { live.current = valueRef.current; setShown(valueRef.current); } }, SETTLE + 50);
  };
  const bump = (d) => set(clamp(Math.round((live.current + d) / STEP) * STEP));
  const stop = () => { holding.current = false; clearTimeout(timer.current); };
  const start = (sign) => {
    if (holding.current) return; // a second press-in while one runs
    stop();
    holding.current = true;
    bump(sign * STEP);
    const began = Date.now();
    const from = live.current;
    let n = 0;
    const tick = () => {
      if (!holding.current || Date.now() - began > HOLD_MAX || Math.abs(live.current - from) >= HOLD_SPAN) { stop(); return; }
      n += 1;
      const before = live.current;
      bump(sign * (n > 14 ? 3 : 1) * STEP);
      if (live.current === before) { stop(); return; }
      timer.current = setTimeout(tick, n > 5 ? 90 : 150);
    };
    timer.current = setTimeout(tick, HOLD_DELAY);
  };
  const commit = () => {
    const h = parseTime(typing, min, max);
    setTyping(null);
    if (h != null) set(clamp(h));
  };

  const size = compact ? 40 : 44;
  const btn = (sign, s) => (
    <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${s}`} accessibilityHint={t.time.holdHint}
      onPressIn={() => start(sign)} onPressOut={stop} onBlur={stop} onTouchEnd={stop} onTouchCancel={stop} onResponderTerminate={stop}
      style={({ pressed }) => ({ width: size, height: size, alignItems: "center", justifyContent: "center", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: pressed ? alpha(color.accent, 0.14) : "transparent" })}>
      <Text style={{ fontFamily: font.bold, fontSize: 18, color: color.text }}>{s}</Text>
    </Pressable>
  );
  return (
    <View style={{ flex: compact ? 1 : undefined, flexDirection: "row", alignItems: "center", gap: 4 }}>
      {btn(-1, "−")}
      {typing != null ? (
        <TextInput value={typing} onChangeText={setTyping} onSubmitEditing={commit} onBlur={commit} autoFocus selectTextOnFocus
          keyboardType="numbers-and-punctuation" returnKeyType="done" maxLength={5} accessibilityLabel={label}
          style={{ flex: 1, minWidth: 62, height: size, textAlign: "center", fontFamily: font.num, fontSize: 18, color: "#FFFFFF", borderWidth: 1, borderColor: color.accent, backgroundColor: alpha(color.panelBottom, 0.8) }} />
      ) : (
        <Pressable accessibilityRole="button" accessibilityLabel={`${label} ${fmtTime(shown)}`} accessibilityHint={t.time.typeHint} onPress={() => setTyping(fmtTime(shown))}
          style={{ flex: 1, minWidth: 62, height: size, alignItems: "center", justifyContent: "center", borderBottomWidth: 1, borderBottomColor: alpha(color.accent, 0.3) }}>
          <Text style={{ fontFamily: font.num, fontSize: 18, color: "#FFFFFF" }}>{fmtTime(shown)}</Text>
        </Pressable>
      )}
      {btn(1, "+")}
    </View>
  );
}
