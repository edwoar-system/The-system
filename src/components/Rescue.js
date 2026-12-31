// "Your level got lost" (Dec 30, game/rescue.js): finds your old save by itself, shows what it found, and puts it back
// when you tap. Only on an account that was written over by an empty one.
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Modal, ScrollView, Text, View } from "react-native";
import { Frame, Label, SysButton } from "./sys";
import { looksWiped } from "../game/rescue";
import { levelFromXp } from "../game/economy";
import { findOldSave, restoreSave } from "../lib/rescue";
import { doneFeel, tapFeel } from "../lib/haptics";
import { t } from "../i18n";
import { alpha, useTheme } from "../theme";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
const big = (n) => String(Math.round(n ?? 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ",");

export default function Rescue({ user, player, synced }) {
  const { color, font } = useTheme();
  const wiped = looksWiped(player);
  const [found, setFound] = useState(null);
  const [step, setStep] = useState("look"); // look | found | busy | done | failed
  const [error, setError] = useState(null);
  const [result, setResult] = useState(null);
  const [away, setAway] = useState(false);
  const started = useRef(false);
  const w = t.rescue;

  async function look() {
    setStep("look"); setError(null);
    try { setFound(await findOldSave(user, player)); setStep("found"); } catch (e) { setError(String(e?.message ?? e)); setStep("failed"); }
  }
  useEffect(() => {
    if (!wiped || !synced || started.current) return;
    started.current = true;
    look();
  }, [wiped, synced]); // eslint-disable-line react-hooks/exhaustive-deps

  async function back() {
    tapFeel(); setStep("busy"); setError(null);
    try { setResult(await restoreSave(user, found)); doneFeel(); setStep("done"); } catch (e) { setError(String(e?.message ?? e)); setStep("found"); }
  }
  if (away || (!wiped && step !== "done") || !started.current) return null;
  const xp = found?.how === "server" ? (found.old.xp ?? 0) + (player?.xp ?? 0) : found?.xp ?? 0;
  const P = ({ children, tone }) => <Text style={{ fontFamily: font.body, fontSize: 14, lineHeight: 20, color: tone ?? color.text }}>{children}</Text>;
  return (
    <Modal transparent animationType="fade" visible onRequestClose={() => {}}>
      <View style={{ flex: 1, justifyContent: "center", padding: 18, backgroundColor: alpha(color.bg, 0.84) }}>
        <ScrollView style={{ flexGrow: 0, width: "100%", maxWidth: 460, alignSelf: "center" }}>
          <Frame kind="premium" cut={16} contentStyle={{ padding: 18, gap: 12 }}>
            <Label tone={color.hi}>{w.title}</Label>
            {step === "look" ? <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}><ActivityIndicator color={color.accent} /><View style={{ flex: 1 }}><P>{w.looking}</P></View></View> : null}
            {step === "found" || step === "busy" ? (
              <>
                <P>{found.how === "server" ? w.foundServer : fill(w.foundLog, { date: found.since ?? "" })}</P>
                <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
                  <Text style={{ fontFamily: font.num, fontSize: 40, color: "#FFFFFF" }}>{fill(w.level, { n: levelFromXp(xp).level })}</Text>
                  <Text style={{ fontFamily: font.num, fontSize: 15, color: color.muted }}>{fill(w.xp, { n: big(xp) })}</Text>
                </View>
                {found.how === "server" ? <Text style={{ fontFamily: font.num, fontSize: 18, color: color.gold }}>{fill(w.coins, { n: big((found.old.coins ?? 0) + (player?.coins ?? 0)) })}</Text> : <P tone={color.gold}>{w.noCoins}</P>}
                <P tone={color.muted}>{w.plus}</P>
                <SysButton label={step === "busy" ? w.busy : w.back} disabled={step === "busy"} onPress={back} />
                {found.why ? <Text selectable style={{ fontFamily: font.body, fontSize: 11, lineHeight: 15, color: color.muted }}>{found.why}</Text> : null}
              </>
            ) : null}
            {step === "failed" ? <><P tone={color.gold}>{w.failed}</P><SysButton label={w.again} onPress={() => { tapFeel(); look(); }} /></> : null}
            {step === "done" ? (
              <>
                <Text accessibilityLiveRegion="polite" style={{ fontFamily: font.bold, fontSize: 20, color: "#FFFFFF" }}>{fill(w.done, { n: result?.level ?? 1 })}</Text>
                <P>{found?.how === "server" ? w.doneSub : w.doneSubLog}</P>
                <SysButton label={w.close} onPress={() => { tapFeel(); setAway(true); }} />
              </>
            ) : null}
            {error ? <Text selectable style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: color.gold }}>{error}</Text> : null}
            {step === "failed" || step === "found" ? <SysButton label={w.later} tone={color.line} onPress={() => { tapFeel(); setAway(true); }} /> : null}
          </Frame>
        </ScrollView>
      </View>
    </Modal>
  );
}
