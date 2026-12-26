// The Live Activity: one System window on the Lock Screen and in the Dynamic Island for what's running now
// (a quest timer, a lock-in, apps opened for a while, the next round of Spread it out, the Penalty Zone, the last
// hours of the day). The app starts, updates and ends it (modules/system-native, src/lib/liveActivity.js); the
// clocks count by themselves, so nothing has to run in the background.
import ActivityKit
import SwiftUI
import WidgetKit

// Must match SystemActivityAttributes in modules/system-native/ios/SystemLive.swift field for field.
struct SystemActivityAttributes: ActivityAttributes {
  public struct ContentState: Codable, Hashable {
    var kind: String      // timer | lock | free | spread | zone | day
    var title: String
    var line: String
    var start: Double     // ms since 1970, 0 = none
    var end: Double       // ms since 1970, 0 = none
    var paused: Double    // seconds shown while a timer is paused, -1 = running
    var done: Int
    var total: Int
    var symbol: String    // SF Symbol
    var tint: String      // "#RRGGBB"
  }
  var name: String
  var bg: String
  var accent: String
  var text: String
  var muted: String
}

typealias LiveState = SystemActivityAttributes.ContentState

struct LiveColors {
  let bg: Color
  let accent: Color
  let text: Color
  let muted: Color
  let tint: Color
  init(_ a: SystemActivityAttributes, _ s: LiveState) {
    bg = Color(hex: a.bg) ?? Color(red: 0.004, green: 0.016, blue: 0.04)
    accent = Color(hex: a.accent) ?? Color(red: 0.62, green: 0.80, blue: 1.0)
    text = Color(hex: a.text) ?? .white
    muted = Color(hex: a.muted) ?? Color(red: 0.58, green: 0.65, blue: 0.78)
    tint = Color(hex: s.tint) ?? accent
  }
}

// The time span the clocks and bars use (never backwards, so SwiftUI can't trip over it).
func liveSpan(_ s: LiveState) -> ClosedRange<Date> {
  let now = Date()
  let lo = s.start > 0 ? min(msDate(s.start), now) : now
  let hi = s.end > 0 ? max(msDate(s.end), lo) : lo
  return lo...hi
}

func pausedText(_ seconds: Double) -> String {
  let t = Int(max(seconds, 0))
  let h = t / 3600
  let m = (t % 3600) / 60
  let sec = t % 60
  return h > 0 ? String(format: "%d:%02d:%02d", h, m, sec) : String(format: "%d:%02d", m, sec)
}

// The clock: a running quest timer counts up, a paused one stands still, the rest count down to their end.
struct LiveClock: View {
  let s: LiveState
  var body: some View {
    if s.kind == "timer" {
      if s.paused >= 0 {
        Text(pausedText(s.paused))
      } else {
        Text(msDate(s.start), style: .timer)
      }
    } else if s.end > 0 {
      Text(timerInterval: liveSpan(s), countsDown: true)
    } else if s.total > 0 {
      Text("\(s.done)/\(s.total)")
    } else {
      Text("")
    }
  }
}

// The bar: time towards the goal for a timer, time left for the rest, or how many are done.
struct LiveBar: View {
  let s: LiveState
  let c: LiveColors
  var body: some View {
    Group {
      if s.kind == "timer" && s.end > s.start && s.paused < 0 {
        ProgressView(timerInterval: liveSpan(s), countsDown: false) { EmptyView() } currentValueLabel: { EmptyView() }
      } else if s.kind == "timer" && s.end > s.start {
        ProgressView(value: min(s.paused, (s.end - s.start) / 1000), total: max((s.end - s.start) / 1000, 1))
      } else if s.kind != "timer" && s.end > 0 && s.kind != "spread" && s.kind != "day" {
        ProgressView(timerInterval: liveSpan(s), countsDown: true) { EmptyView() } currentValueLabel: { EmptyView() }
      } else if s.total > 0 {
        ProgressView(value: Double(s.done), total: Double(max(s.total, 1)))
      }
    }
    .progressViewStyle(.linear)
    .tint(c.tint)
  }
}

func liveLink(_ s: LiveState) -> URL? {
  switch s.kind {
  case "lock", "free": return URL(string: "thesystem://do/blocking")
  default: return URL(string: "thesystem://do/quests")
  }
}

struct LiveLockScreen: View {
  let context: ActivityViewContext<SystemActivityAttributes>
  var body: some View {
    let s = context.state
    let c = LiveColors(context.attributes, s)
    VStack(alignment: .leading, spacing: 8) {
      HStack(spacing: 8) {
        Image(systemName: s.symbol).font(.system(size: 14, weight: .bold)).foregroundStyle(c.tint)
        Text("[ THE SYSTEM ]").font(.system(size: 10, weight: .heavy)).kerning(2).foregroundStyle(c.muted)
        Spacer(minLength: 6)
        LiveClock(s: s).font(.system(size: 24, weight: .bold, design: .rounded)).monospacedDigit()
          .foregroundStyle(c.text).multilineTextAlignment(.trailing).frame(maxWidth: 140, alignment: .trailing)
      }
      Text(s.title).font(.system(size: 17, weight: .bold)).foregroundStyle(c.text).lineLimit(1)
      if !s.line.isEmpty {
        Text(s.line).font(.system(size: 13)).foregroundStyle(c.muted).lineLimit(1)
      }
      LiveBar(s: s, c: c)
    }
    .padding(16)
    .overlay(Rectangle().stroke(c.tint.opacity(0.35), lineWidth: 1).padding(4))
  }
}

struct SystemLiveActivity: Widget {
  var body: some WidgetConfiguration {
    ActivityConfiguration(for: SystemActivityAttributes.self) { context in
      let c = LiveColors(context.attributes, context.state)
      LiveLockScreen(context: context)
        .activityBackgroundTint(c.bg.opacity(0.94))
        .activitySystemActionForegroundColor(c.accent)
        .widgetURL(liveLink(context.state))
    } dynamicIsland: { context in
      let s = context.state
      let c = LiveColors(context.attributes, s)
      return DynamicIsland {
        DynamicIslandExpandedRegion(.leading) {
          Image(systemName: s.symbol).font(.system(size: 22, weight: .bold)).foregroundStyle(c.tint).padding(.leading, 6)
        }
        DynamicIslandExpandedRegion(.trailing) {
          LiveClock(s: s).font(.system(size: 22, weight: .bold, design: .rounded)).monospacedDigit()
            .foregroundStyle(.white).multilineTextAlignment(.trailing).frame(maxWidth: 110, alignment: .trailing).padding(.trailing, 6)
        }
        DynamicIslandExpandedRegion(.center) {
          Text(s.title).font(.system(size: 15, weight: .bold)).foregroundStyle(.white).lineLimit(1)
        }
        DynamicIslandExpandedRegion(.bottom) {
          VStack(alignment: .leading, spacing: 6) {
            if !s.line.isEmpty {
              Text(s.line).font(.system(size: 13)).foregroundStyle(c.muted).lineLimit(1)
            }
            LiveBar(s: s, c: c)
          }
          .padding(.horizontal, 6)
        }
      } compactLeading: {
        Image(systemName: s.symbol).foregroundStyle(c.tint)
      } compactTrailing: {
        LiveClock(s: s).monospacedDigit().foregroundStyle(c.tint).multilineTextAlignment(.trailing).frame(maxWidth: 56)
      } minimal: {
        Image(systemName: s.symbol).foregroundStyle(c.tint)
      }
      .widgetURL(liveLink(s))
      .keylineTint(c.tint)
    }
  }
}
