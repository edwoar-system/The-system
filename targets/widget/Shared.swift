// Shared by The System's widgets, the Live Activity and the controls: what the app writes to the App Group
// (src/lib/widget.js `widgetSummary`), the taps waiting for the app, the skin's colours, and small helpers.
import Foundation
import SwiftUI
import WidgetKit

let appGroup = "group.com.edwardapps.thesystem"
let queueKey = "widgetQueue"

struct QuestItem: Codable, Hashable {
  var id: String?
  var title: String?
  var done: Bool?
}

struct RowItem: Codable, Hashable {
  var id: String?
  var what: String?
  var n: Double?
  var days: Double?
  var todayDone: Bool?
  var broken: Bool?
  var won: Bool?
  var left: Double?
  var chain: String?
}

struct ThemeColors: Codable, Hashable {
  var skin: String?
  var bg: String?
  var panel: String?
  var panel2: String?
  var accent: String?
  var frame: String?
  var hi: String?
  var text: String?
  var muted: String?
  var progress: String?
  var gold: String?
  var danger: String?
  var glow: String?
  var name: String?
  var nameGlow: String?
  var nameAura: String?
}

// What the app writes, as JSON under "summary". Numbers are read as Double so a decimal never breaks the widget.
struct Summary: Codable {
  var v: Double?
  var date: String?
  var level: Double?
  var streak: Double?
  var coins: Double?
  var done: Double?
  var total: Double?
  var next: [String]?
  var quests: [QuestItem]?
  var water: Double?
  var waterGoal: Double?
  var name: String?
  var title: String?
  var xp: Double?
  var xpNext: Double?
  var theme: ThemeColors?
  var rows: [RowItem]?
  var zoneUntil: Double?
  var deadline: Double?
}

func loadSummary() -> Summary? {
  guard let defaults = UserDefaults(suiteName: appGroup),
        let json = defaults.string(forKey: "summary"),
        let data = json.data(using: .utf8) else { return nil }
  return try? JSONDecoder().decode(Summary.self, from: data)
}

// Taps on widget buttons and controls wait here until the app opens (src/lib/widget.js applies them):
// [{ kind: "water" | "row", id?, at (ms) }] as a JSON string.
struct Tap: Hashable {
  let kind: String
  let id: String
  let at: Double
}

private func rawQueue() -> [[String: Any]] {
  guard let defaults = UserDefaults(suiteName: appGroup),
        let raw = defaults.string(forKey: queueKey),
        let data = raw.data(using: .utf8),
        let list = try? JSONSerialization.jsonObject(with: data) as? [[String: Any]] else { return [] }
  return list
}

func loadTaps() -> [Tap] {
  rawQueue().compactMap { item -> Tap? in
    guard let kind = item["kind"] as? String else { return nil }
    let at = (item["at"] as? Double) ?? (item["at"] as? NSNumber)?.doubleValue ?? 0
    return Tap(kind: kind, id: (item["id"] as? String) ?? "", at: at)
  }
}

func appendTap(kind: String, id: String = "") {
  guard let defaults = UserDefaults(suiteName: appGroup) else { return }
  var list = rawQueue()
  var item: [String: Any] = ["kind": kind, "at": (Date().timeIntervalSince1970 * 1000).rounded()]
  if !id.isEmpty { item["id"] = id }
  list.append(item)
  if list.count > 60 { list.removeFirst(list.count - 60) }
  if let data = try? JSONSerialization.data(withJSONObject: list), let json = String(data: data, encoding: .utf8) {
    defaults.set(json, forKey: queueKey)
  }
}

func todayKey(_ date: Date = Date()) -> String {
  let f = DateFormatter()
  f.calendar = Calendar(identifier: .gregorian)
  f.locale = Locale(identifier: "en_US_POSIX")
  f.timeZone = TimeZone.current
  f.dateFormat = "yyyy-MM-dd"
  return f.string(from: date)
}

func msDate(_ ms: Double) -> Date { Date(timeIntervalSince1970: ms / 1000) }

func clockText(_ date: Date) -> String {
  let f = DateFormatter()
  f.locale = Locale(identifier: "en_GB")
  f.dateFormat = "HH:mm"
  return f.string(from: date)
}

extension Color {
  // "#RRGGBB" → a colour, or nil.
  init?(hex: String?) {
    guard var s = hex?.trimmingCharacters(in: .whitespaces), s.hasPrefix("#") else { return nil }
    s.removeFirst()
    guard s.count == 6, let v = UInt64(s, radix: 16) else { return nil }
    self.init(red: Double((v >> 16) & 0xFF) / 255, green: Double((v >> 8) & 0xFF) / 255, blue: Double(v & 0xFF) / 255)
  }
}

// The skin's colours (System blue until the app has written them).
struct Palette {
  let bg: Color
  let panel: Color
  let accent: Color
  let frame: Color
  let hi: Color
  let text: Color
  let muted: Color
  let progress: Color
  let gold: Color
  let danger: Color
  let name: Color
  let nameGlow: Color
  let nameAura: Color

  init(_ t: ThemeColors?) {
    bg = Color(hex: t?.bg) ?? Color(red: 0.004, green: 0.016, blue: 0.04)
    panel = Color(hex: t?.panel) ?? Color(red: 0.05, green: 0.10, blue: 0.20)
    accent = Color(hex: t?.accent) ?? Color(red: 0.62, green: 0.80, blue: 1.0)
    frame = Color(hex: t?.frame) ?? Color(red: 0.81, green: 0.89, blue: 1.0)
    hi = Color(hex: t?.hi) ?? Color(red: 0.92, green: 0.96, blue: 1.0)
    text = Color(hex: t?.text) ?? Color(red: 0.91, green: 0.94, blue: 1.0)
    muted = Color(hex: t?.muted) ?? Color(red: 0.58, green: 0.65, blue: 0.78)
    progress = Color(hex: t?.progress) ?? Color(red: 0.66, green: 0.49, blue: 1.0)
    gold = Color(hex: t?.gold) ?? Color(red: 0.94, green: 0.77, blue: 0.36)
    danger = Color(hex: t?.danger) ?? Color(red: 1.0, green: 0.23, blue: 0.31)
    name = Color(hex: t?.name) ?? hi
    nameGlow = Color(hex: t?.nameGlow) ?? accent
    nameAura = Color(hex: t?.nameAura) ?? Color(red: 0.06, green: 0.18, blue: 0.40)
  }
}

// What the widgets show: the summary when it's today's, plus taps the app hasn't seen yet (so +1 water shows at once).
struct Info {
  let today: Bool
  let level: Int
  let streak: Int
  let coins: Int
  let done: Int
  let total: Int
  let quests: [QuestItem]
  let next: [String]
  let water: Int
  let waterGoal: Int
  let name: String
  let title: String
  let xp: Double
  let xpNext: Double
  let rows: [RowItem]
  let zoneUntil: Date?
  let deadline: Date?
  let theme: Palette

  init(_ s: Summary?, at date: Date, taps: [Tap] = []) {
    let day = todayKey(date)
    today = s?.date == day
    level = Int(s?.level ?? 1)
    streak = Int(s?.streak ?? 0)
    coins = Int(s?.coins ?? 0)
    done = today ? Int(s?.done ?? 0) : 0
    total = today ? max(Int(s?.total ?? 0), 0) : 0
    quests = today ? Array((s?.quests ?? []).prefix(4)) : []
    next = today ? (s?.next ?? []) : []
    let tapsToday = taps.filter { $0.at > 0 && todayKey(msDate($0.at)) == day }
    let waterTaps = tapsToday.filter { $0.kind == "water" }.count
    water = (today ? Int(s?.water ?? 0) : 0) + waterTaps
    waterGoal = Int(s?.waterGoal ?? 8)
    name = s?.name ?? ""
    title = s?.title ?? ""
    xp = s?.xp ?? 0
    xpNext = max(s?.xpNext ?? 1, 1)
    // A row ticked on the widget shows as done today (the first one not done for "next").
    let rowTaps = tapsToday.filter { $0.kind == "row" }.map { $0.id.isEmpty ? "next" : $0.id }
    var list = s?.rows ?? []
    for tap in rowTaps {
      if let k = list.firstIndex(where: { tap == "next" ? !($0.todayDone ?? false) : $0.id == tap }), !(list[k].todayDone ?? false), today {
        list[k].todayDone = true
        list[k].n = (list[k].n ?? 0) + 1
        list[k].left = max((list[k].left ?? 0) - 1, 0)
        if var chain = list[k].chain, let i = chain.firstIndex(of: "t") {
          chain.replaceSubrange(i...i, with: "d")
          list[k].chain = chain
        }
      }
    }
    rows = today ? list : []
    if let z = s?.zoneUntil, z > 0, msDate(z) > date { zoneUntil = msDate(z) } else { zoneUntil = nil }
    if let d = s?.deadline, d > 0, msDate(d) > date, today { deadline = msDate(d) } else { deadline = nil }
    theme = Palette(s?.theme)
  }

  var allClear: Bool { today && total > 0 && done >= total }
  var headline: String { !today ? "NEW DAY" : allClear ? "ALL CLEAR" : "MAIN QUESTS" }
  var nextLine: String { !today ? "Open The System to start your day." : allClear ? "Every main quest cleared." : (next.first ?? "Your quests are waiting.") }
  var xpPart: Double { min(max(xp / xpNext, 0), 1) }
}

struct SystemEntry: TimelineEntry {
  let date: Date
  let summary: Summary?
  let taps: [Tap]
  var info: Info { Info(summary, at: date, taps: taps) }
}

// One timeline for every widget: refresh on the hour (so a new day shows after midnight), or sooner when the
// Penalty Zone ends.
struct SystemProvider: TimelineProvider {
  func placeholder(in context: Context) -> SystemEntry {
    var s = Summary()
    s.date = todayKey(); s.level = 12; s.streak = 9; s.coins = 320; s.done = 1; s.total = 3
    s.next = ["Read 20 pages", "Walk 30 minutes"]
    s.quests = [QuestItem(id: "a", title: "Push-ups: 3 sets", done: true), QuestItem(id: "b", title: "Read 20 pages", done: false), QuestItem(id: "c", title: "Walk 30 minutes", done: false)]
    s.water = 3; s.waterGoal = 8; s.name = "PLAYER"; s.title = "The Awakened"; s.xp = 420; s.xpNext = 700
    s.rows = [RowItem(id: "r", what: "Cold shower", n: 5, days: 21, todayDone: false, broken: false, won: false, left: 16, chain: "ddddd" + "t" + String(repeating: "f", count: 15))]
    return SystemEntry(date: Date(), summary: s, taps: [])
  }

  func getSnapshot(in context: Context, completion: @escaping (SystemEntry) -> Void) {
    completion(SystemEntry(date: Date(), summary: loadSummary() ?? placeholder(in: context).summary, taps: loadTaps()))
  }

  func getTimeline(in context: Context, completion: @escaping (Timeline<SystemEntry>) -> Void) {
    let now = Date()
    let summary = loadSummary()
    var next = Calendar.current.nextDate(after: now, matching: DateComponents(minute: 0), matchingPolicy: .nextTime) ?? now.addingTimeInterval(3600)
    if let z = summary?.zoneUntil, z > 0, msDate(z) > now, msDate(z) < next { next = msDate(z).addingTimeInterval(5) }
    completion(Timeline(entries: [SystemEntry(date: now, summary: summary, taps: loadTaps())], policy: .after(next)))
  }
}

// A thin bar (WidgetKit can't animate, so this is a plain shape).
struct Bar: View {
  let part: Double
  let color: Color
  var height: CGFloat = 4
  var body: some View {
    GeometryReader { g in
      ZStack(alignment: .leading) {
        Rectangle().fill(color.opacity(0.22))
        Rectangle().fill(color).frame(width: max(0, min(1, part)) * g.size.width)
      }
    }
    .frame(height: height)
  }
}

// Small caps label in the System's voice.
struct Caps: View {
  let text: String
  let color: Color
  var size: CGFloat = 10
  var body: some View {
    Text(text).font(.system(size: size, weight: .heavy)).kerning(1.6).foregroundStyle(color).lineLimit(1)
  }
}
