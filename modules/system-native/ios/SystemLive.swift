// Live Activities and app icons (next build), called from SystemNativeModule.swift.
//
// Live Activity: one System window on the Lock Screen and in the Dynamic Island (src/lib/liveActivity.js decides
// what it shows). Its look lives in the widget extension (targets/widget/LiveActivity.swift); ActivityKit matches
// the two by the type's name and fields, so SystemActivityAttributes here must match that file field for field.
// App icons: one per skin, in the app's asset catalog (plugins/withSkinIcons.js); "" = the normal icon.
import ActivityKit
import Foundation
import UIKit

public struct SystemActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var kind: String
    var title: String
    var line: String
    var start: Double
    var end: Double
    var paused: Double
    var done: Int
    var total: Int
    var symbol: String
    var tint: String
  }
  var name: String
  var bg: String
  var accent: String
  var text: String
  var muted: String
}

private func str(_ d: [String: Any], _ k: String, _ fallback: String = "") -> String {
  if let s = d[k] as? String { return s }
  return fallback
}
private func num(_ d: [String: Any], _ k: String, _ fallback: Double = 0) -> Double {
  if let v = d[k] as? Double { return v }
  if let v = d[k] as? Int { return Double(v) }
  if let v = d[k] as? NSNumber { return v.doubleValue }
  return fallback
}

func systemLiveState(_ d: [String: Any]) -> SystemActivityAttributes.ContentState {
  return SystemActivityAttributes.ContentState(
    kind: str(d, "kind", "timer"),
    title: String(str(d, "title").prefix(80)),
    line: String(str(d, "line").prefix(100)),
    start: num(d, "start"),
    end: num(d, "end"),
    paused: num(d, "paused", -1),
    done: Int(num(d, "done")),
    total: Int(num(d, "total")),
    symbol: str(d, "symbol", "sparkles"),
    tint: str(d, "tint", "#9FCBFF")
  )
}

// When it goes stale: a while after its end (a countdown that ran out), else never.
private func staleDate(_ s: SystemActivityAttributes.ContentState) -> Date? {
  guard s.end > 0, s.kind != "timer" else { return nil }
  return Date(timeIntervalSince1970: s.end / 1000).addingTimeInterval(60)
}

func systemLiveAvailable() -> Bool {
  return ActivityAuthorizationInfo().areActivitiesEnabled
}

func systemLiveStart(attrs: [String: Any], state: [String: Any]) async -> String? {
  guard ActivityAuthorizationInfo().areActivitiesEnabled else { return nil }
  let a = SystemActivityAttributes(
    name: str(attrs, "name"),
    bg: str(attrs, "bg", "#01040A"),
    accent: str(attrs, "accent", "#9FCBFF"),
    text: str(attrs, "text", "#E8F0FF"),
    muted: str(attrs, "muted", "#93A6C8")
  )
  let s = systemLiveState(state)
  do {
    let activity = try Activity<SystemActivityAttributes>.request(
      attributes: a,
      content: ActivityContent(state: s, staleDate: staleDate(s)),
      pushType: nil
    )
    return activity.id
  } catch {
    return nil
  }
}

func systemLiveUpdate(id: String, state: [String: Any]) async -> Bool {
  guard let activity = Activity<SystemActivityAttributes>.activities.first(where: { $0.id == id }),
        activity.activityState == .active || activity.activityState == .stale else { return false }
  let s = systemLiveState(state)
  await activity.update(ActivityContent(state: s, staleDate: staleDate(s)))
  return true
}

// "" ends every System Live Activity.
func systemLiveEnd(id: String) async -> Bool {
  var ended = false
  for activity in Activity<SystemActivityAttributes>.activities where id.isEmpty || activity.id == id {
    await activity.end(nil, dismissalPolicy: .immediate)
    ended = true
  }
  return ended
}

func systemLiveList() -> [[String: Any]] {
  return Activity<SystemActivityAttributes>.activities
    .filter { $0.activityState == .active || $0.activityState == .stale }
    .map { a -> [String: Any] in ["id": a.id, "kind": a.content.state.kind] }
}
