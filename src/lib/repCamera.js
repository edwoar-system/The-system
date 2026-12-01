// The camera rep counter (native view in modules/system-native, build 1.9.0). Older builds and the web: not available.
import { Platform } from "react-native";
import { repCameraAvailable } from "./systemNative";

let View;
export function RepCounterNative() {
  if (View !== undefined) return View;
  View = null;
  if (Platform.OS !== "ios" || !repCameraAvailable()) return View;
  try { View = require("expo").requireNativeView("SystemNative"); } catch { View = null; }
  return View;
}
export const cameraCounts = () => !!RepCounterNative();
