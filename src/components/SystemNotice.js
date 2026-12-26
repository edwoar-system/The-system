// A System message Edward wrote in the Firebase console (config/app › notice, game/config.js): shown once per id,
// a moment after the app opens, never over the welcome screen.
import { useEffect, useRef } from "react";
import { activeNotice } from "../game/config";
import { todayKey } from "../game/quests";
import { markNoticeSeen, useAppConfig } from "../lib/config";
import { showSystem } from "../lib/popup";
import { needsWelcome } from "./Welcome";
import { t } from "../i18n";

export default function SystemNotice({ uid, player }) {
  const cfg = useAppConfig();
  const shown = useRef(new Set());
  const notice = player && !needsWelcome(player) ? activeNotice(cfg, todayKey(), player.noticesSeen) : null;
  const id = notice?.id ?? null;
  useEffect(() => {
    if (!id || shown.current.has(id)) return;
    const timer = setTimeout(() => {
      shown.current.add(id);
      showSystem({ title: notice.title || t.config.notice, lines: notice.lines, tone: notice.tone });
      markNoticeSeen(uid, player.noticesSeen, id).catch(() => {});
    }, 1500);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, uid]);
  return null;
}
