// "Count with the camera" on the push-ups, pull-ups and pistol-squat pages (RepCamera, build 1.9.0):
// count your reps, and your best set becomes your max (used for duels).
import { useState } from "react";
import { Text, View } from "react-native";
import RepCamera from "./RepCamera";
import { cameraCounts } from "../lib/repCamera";
import { saveCamMax } from "../lib/duel";
import { SysButton } from "./sys";
import { useTheme } from "../theme";
import { t } from "../i18n";
import { tapFeel } from "../lib/haptics";

const fill = (s, vars) => Object.entries(vars ?? {}).reduce((acc, [k, v]) => acc.split(`{${k}}`).join(String(v)), String(s ?? ""));
export const CAM_EX = { pushups: "pushup", pullups: "pullup", pistol: "squat" };

export default function CamCount({ user, player, skill }) {
  const { color, font } = useTheme();
  const [open, setOpen] = useState(false);
  const [line, setLine] = useState(null);
  const ex = CAM_EX[skill];
  if (!ex) return null;
  const max = player?.camMax?.[ex]?.n ?? 0;
  return (
    <View style={{ marginTop: 14, gap: 6 }}>
      <SysButton label={t.camCount.go} onPress={() => { if (cameraCounts()) setOpen(true); else setLine(t.repCam.needBuild); }} />
      <Text style={{ fontFamily: font.body, fontSize: 12, lineHeight: 17, color: line ? color.text : color.muted }}>
        {line ?? (max ? fill(t.camCount.max, { n: max }) : t.camCount.sub)}
      </Text>
      {open ? (
        <RepCamera ex={ex} mode="attempt" limitSec={600} fixable title={fill(t.repCam.title, { what: t.duel.kinds[ex] })} onClose={() => setOpen(false)}
          onDone={async (r) => {
            setOpen(false);
            const best = r.best ?? 0;
            const isNew = await saveCamMax(user.uid, player, ex, best).catch(() => false);
            tapFeel();
            setLine(fill(isNew ? t.camCount.doneNew : t.camCount.done, { n: r.reps ?? 0, sets: (r.sets ?? []).length, best }));
          }} />
      ) : null}
    </View>
  );
}
