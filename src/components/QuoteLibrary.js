// The quote library: every System message, by school. Your own schools (Tune the System) come first,
// and tapping a quote opens what it means. Starred quotes come back more often.
import { useState } from "react";
import { Modal, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { QUOTES, SCHOOL_NAMES } from "../game/quotes";
import { Glow, Label } from "./sys";
import { addMyQuote, removeMyQuote } from "../lib/player";
import QuotePage, { StarButton } from "./QuotePage";
import { alpha, useTheme } from "../theme";
import { t } from "../i18n";

function Chip({ label, on, onPress }) {
  const { color, font } = useTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ selected: on }} onPress={onPress}
      style={{ minHeight: 40, paddingHorizontal: 12, justifyContent: "center", borderWidth: 1, borderColor: on ? color.frame : alpha(color.accent, 0.22), backgroundColor: on ? alpha(color.accent, 0.16) : "transparent" }}>
      <Text style={{ fontFamily: font.bold, fontSize: 13, color: on ? "#FFFFFF" : color.muted }}>{label}</Text>
    </Pressable>
  );
}

// Your own quotes (players.myQuotes = [{ id, text, who }], max 100): first in the library, and they show (with your
// starred ones) on the wait screen before an app opens.
function OwnQuotes({ user, list }) {
  const { color, font } = useTheme();
  const [text, setText] = useState("");
  const [who, setWho] = useState("");
  const [busy, setBusy] = useState(false);
  const add = async () => {
    const x = text.trim();
    if (x.length < 3 || busy) return;
    setBusy(true);
    try { await addMyQuote(user.uid, x, who.trim()); setText(""); setWho(""); } catch { /* the banner shows a lost connection */ } finally { setBusy(false); }
  };
  const input = { minHeight: 44, paddingHorizontal: 12, fontFamily: font.body, fontSize: 15, color: "#FFFFFF", borderWidth: 1, borderColor: alpha(color.accent, 0.3), backgroundColor: alpha(color.panelBottom, 0.7) };
  return (
    <View style={{ marginTop: 22, gap: 10 }}>
      <Label tone={color.hi}>{t.quote.ownTitle}</Label>
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.muted }}>{t.quote.ownSub}</Text>
      {list.map((q) => (
        <View key={q.id} style={{ flexDirection: "row", gap: 8, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: color.gold }}>
          <View style={{ flex: 1, gap: 4 }}>
            <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: "#FFFFFF" }}>{q.text}</Text>
            {q.who ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{q.who}</Text> : null}
          </View>
          <Pressable accessibilityRole="button" accessibilityLabel={t.quote.ownRemove} hitSlop={8} onPress={() => removeMyQuote(user.uid, q.id).catch(() => {})}
            style={{ width: 36, height: 40, alignItems: "center", justifyContent: "center" }}>
            <Text style={{ fontFamily: font.bold, fontSize: 16, color: color.muted }}>×</Text>
          </Pressable>
        </View>
      ))}
      <TextInput value={text} onChangeText={(x) => setText(x.slice(0, 200))} placeholder={t.quote.ownText} placeholderTextColor={color.muted} multiline accessibilityLabel={t.quote.ownText} style={[input, { paddingTop: 10 }]} />
      <View style={{ flexDirection: "row", gap: 8 }}>
        <TextInput value={who} onChangeText={(x) => setWho(x.slice(0, 60))} placeholder={t.quote.ownWho} placeholderTextColor={color.muted} accessibilityLabel={t.quote.ownWho} style={[input, { flex: 1 }]} />
        <Pressable accessibilityRole="button" disabled={busy || text.trim().length < 3} onPress={add}
          style={{ minHeight: 44, paddingHorizontal: 16, justifyContent: "center", borderWidth: 1, borderColor: color.frame, opacity: text.trim().length < 3 ? 0.5 : 1 }}>
          <Text style={{ fontFamily: font.bold, fontSize: 13, letterSpacing: 1, color: "#FFFFFF" }}>{t.quote.ownAdd}</Text>
        </Pressable>
      </View>
    </View>
  );
}

export default function QuoteLibrary({ mine = [], favs = [], onStar, onClose, user = null, own = [] }) {
  const { color, font } = useTheme();
  const insets = useSafeAreaInsets();
  const [school, setSchool] = useState(null); // a school id, or "starred"
  const [open, setOpen] = useState(null);
  const schools = Object.keys(SCHOOL_NAMES).sort((a, b) => (mine.includes(b) ? 1 : 0) - (mine.includes(a) ? 1 : 0));
  const shown = school === "starred" ? [] : schools.filter((s) => !school || s === school);
  const starredList = QUOTES.filter((q) => favs.includes(q.id));
  const row = (q, mineSchool) => (
    <Pressable key={q.id} accessibilityRole="button" accessibilityHint={t.quote.openHint} onPress={() => setOpen(q)}
      style={({ pressed }) => ({ flexDirection: "row", gap: 8, paddingLeft: 14, borderLeftWidth: 2, borderLeftColor: mineSchool ? color.frame : color.line, opacity: pressed ? 0.7 : 1 })}>
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={{ fontFamily: font.bodyMedium, fontSize: 16, lineHeight: 23, color: "#FFFFFF" }}>{q.text}</Text>
        <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{q.who === q.work ? q.who : `${q.who}, ${q.work}`}</Text>
      </View>
      {onStar ? <StarButton on={favs.includes(q.id)} onPress={() => onStar(q.id)} label={favs.includes(q.id) ? t.quote.unstar : t.quote.star} /> : null}
    </Pressable>
  );

  return (
    <Modal animationType="slide" visible onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: color.bg }}>
        <ScrollView contentContainerStyle={{ paddingTop: insets.top + 8, paddingBottom: insets.bottom + 30, paddingHorizontal: 14, maxWidth: 520, width: "100%", alignSelf: "center" }}>
          <Glow height={420} at={0.2} />
          <Pressable accessibilityRole="button" onPress={onClose} style={{ minHeight: 44, justifyContent: "center", alignSelf: "flex-start" }}>
            <Text style={{ fontFamily: font.bodyBold, fontSize: 14, color: color.accent }}>{`‹ ${t.quote.back}`}</Text>
          </Pressable>
          <Text accessibilityRole="header" style={{ marginTop: 6, textAlign: "center", fontFamily: font.bold, fontSize: 26, letterSpacing: 1, color: "#FFFFFF" }}>{t.quote.libraryTitle}</Text>
          <Text style={{ marginTop: 6, marginBottom: 14, textAlign: "center", fontFamily: font.body, fontSize: 13, lineHeight: 18, color: color.muted }}>{t.quote.librarySub}</Text>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingBottom: 4 }}>
            <Chip label={t.quote.all} on={!school} onPress={() => setSchool(null)} />
            {favs.length ? <Chip label={`${t.quote.starred} ${favs.length}`} on={school === "starred"} onPress={() => setSchool(school === "starred" ? null : "starred")} /> : null}
            {schools.map((s) => <Chip key={s} label={SCHOOL_NAMES[s]} on={school === s} onPress={() => setSchool(school === s ? null : s)} />)}
          </ScrollView>

          {user && !school ? <OwnQuotes user={user} list={own} /> : null}
          {school === "starred" ? <View style={{ marginTop: 22, gap: 14 }}>{starredList.map((q) => row(q, true))}</View> : null}
          {shown.map((s) => (
            <View key={s} style={{ marginTop: 22, gap: 14 }}>
              <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
                <Label tone={color.hi}>{SCHOOL_NAMES[s].toUpperCase()}</Label>
                {mine.includes(s) ? <Text style={{ fontFamily: font.body, fontSize: 12, color: color.muted }}>{t.quote.yours}</Text> : null}
              </View>
              <Text style={{ marginTop: -8, fontFamily: font.body, fontSize: 13, lineHeight: 19, color: color.text }}>{t.philo.means[s]}</Text>
              {QUOTES.filter((q) => q.school === s).map((q) => row(q, mine.includes(s)))}
            </View>
          ))}
        </ScrollView>
      </View>
      <QuotePage quote={open} starred={open ? favs.includes(open.id) : false} onStar={onStar && open ? () => onStar(open.id) : null} onClose={() => setOpen(null)} />
    </Modal>
  );
}
