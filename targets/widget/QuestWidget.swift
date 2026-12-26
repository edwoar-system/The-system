// Today's quests: your main quests, streak and water, in your skin. Medium and large have a +1 water button that
// works without opening the app, and each quest opens its own window in the app. In the Penalty Zone it counts down.
import AppIntents
import SwiftUI
import WidgetKit

struct TopRow: View {
  let info: Info
  var body: some View {
    HStack(spacing: 6) {
      Text("LV \(info.level)").font(.system(size: 12, weight: .bold, design: .rounded)).foregroundStyle(info.theme.accent)
      Spacer(minLength: 4)
      Image(systemName: "flame.fill").font(.system(size: 11)).foregroundStyle(info.theme.gold)
      Text("\(info.streak)").font(.system(size: 12, weight: .bold, design: .rounded)).foregroundStyle(info.theme.gold)
    }
  }
}

// The Penalty Zone countdown (only while it runs).
struct ZoneLine: View {
  let info: Info
  let until: Date
  var body: some View {
    VStack(alignment: .leading, spacing: 2) {
      Caps(text: "PENALTY ZONE", color: info.theme.danger)
      Text(timerInterval: Date()...max(until, Date()), countsDown: true)
        .font(.system(size: 22, weight: .bold, design: .rounded)).monospacedDigit().foregroundStyle(info.theme.danger)
    }
  }
}

struct QuestProgress: View {
  let info: Info
  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      Caps(text: info.headline, color: info.theme.muted)
      Text(info.today ? "\(info.done)/\(info.total)" : "–").font(.system(size: 32, weight: .bold, design: .rounded)).foregroundStyle(info.theme.hi)
      Bar(part: Double(info.done) / Double(max(info.total, 1)), color: info.theme.progress)
    }
  }
}

struct WaterButton: View {
  let info: Info
  var body: some View {
    Button(intent: AddWaterIntent()) {
      HStack(spacing: 4) {
        Image(systemName: "drop.fill").font(.system(size: 11))
        Text("+1  \(info.water)/\(info.waterGoal)").font(.system(size: 12, weight: .semibold, design: .rounded))
      }
      .foregroundStyle(info.theme.accent)
      .padding(.horizontal, 8)
      .padding(.vertical, 5)
      .overlay(Rectangle().stroke(info.theme.accent.opacity(0.45), lineWidth: 1))
    }
    .buttonStyle(.plain)
  }
}

// One quest: a ring or a check, the title; tapping it opens that quest in the app.
struct QuestRow: View {
  let info: Info
  let quest: QuestItem
  var body: some View {
    let done = quest.done ?? false
    let id = (quest.id ?? "").addingPercentEncoding(withAllowedCharacters: .urlQueryAllowed) ?? ""
    Link(destination: URL(string: "thesystem://do/quest?id=\(id)") ?? URL(string: "thesystem://do/quests")!) {
      HStack(alignment: .top, spacing: 7) {
        Image(systemName: done ? "checkmark.circle.fill" : "circle")
          .font(.system(size: 12, weight: .bold)).foregroundStyle(done ? info.theme.progress : info.theme.accent).padding(.top, 1)
        Text(quest.title ?? "").font(.system(size: 13, weight: .medium)).strikethrough(done, color: info.theme.muted)
          .foregroundStyle(done ? info.theme.muted : info.theme.text).lineLimit(2)
      }
    }
  }
}

struct QuestSmall: View {
  let info: Info
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      TopRow(info: info)
      if let z = info.zoneUntil { ZoneLine(info: info, until: z) } else { QuestProgress(info: info) }
      Text(info.nextLine).font(.system(size: 12, weight: .medium)).foregroundStyle(info.theme.text.opacity(0.9)).lineLimit(2)
      Spacer(minLength: 0)
    }
  }
}

struct QuestMedium: View {
  let info: Info
  var body: some View {
    HStack(alignment: .top, spacing: 14) {
      VStack(alignment: .leading, spacing: 6) {
        TopRow(info: info)
        if let z = info.zoneUntil { ZoneLine(info: info, until: z) } else { QuestProgress(info: info) }
        Spacer(minLength: 0)
        WaterButton(info: info)
      }
      .frame(width: 118)
      QuestList(info: info, limit: 3)
    }
  }
}

struct QuestList: View {
  let info: Info
  let limit: Int
  var body: some View {
    VStack(alignment: .leading, spacing: 7) {
      if info.quests.isEmpty {
        Text(info.nextLine).font(.system(size: 13, weight: .medium)).foregroundStyle(info.theme.text.opacity(0.9))
      } else {
        ForEach(Array(info.quests.prefix(limit).enumerated()), id: \.offset) { _, q in
          QuestRow(info: info, quest: q)
        }
      }
      if let d = info.deadline, !info.allClear {
        Text("Due at \(clockText(d))").font(.system(size: 11, weight: .medium)).foregroundStyle(info.theme.muted)
      }
      Spacer(minLength: 0)
    }
  }
}

struct QuestLarge: View {
  let info: Info
  var body: some View {
    VStack(alignment: .leading, spacing: 10) {
      HStack(alignment: .firstTextBaseline) {
        Text(info.name.isEmpty ? "THE SYSTEM" : info.name.uppercased())
          .font(.system(size: 15, weight: .heavy)).kerning(1.5).foregroundStyle(info.theme.name)
          .shadow(color: info.theme.nameGlow.opacity(0.8), radius: 4)
        Spacer()
        TopRow(info: info).frame(width: 96)
      }
      if let z = info.zoneUntil { ZoneLine(info: info, until: z) } else { QuestProgress(info: info) }
      QuestList(info: info, limit: 4)
      HStack {
        WaterButton(info: info)
        Spacer()
        if let row = info.rows.first {
          Text("Day \(Int(row.n ?? 0)) of \(Int(row.days ?? 21)) · \(row.what ?? "")")
            .font(.system(size: 12, weight: .semibold)).foregroundStyle(info.theme.gold).lineLimit(1)
        }
      }
    }
  }
}

struct QuestCircular: View {
  let info: Info
  var body: some View {
    Gauge(value: Double(info.done), in: 0...Double(max(info.total, 1))) {
      Text("Q")
    } currentValueLabel: {
      Text(info.today ? "\(info.done)/\(info.total)" : "–")
    }
    .gaugeStyle(.accessoryCircularCapacity)
  }
}

struct QuestRectangular: View {
  let info: Info
  var body: some View {
    VStack(alignment: .leading, spacing: 1) {
      Text("THE SYSTEM · \(info.headline)").font(.system(size: 11, weight: .bold))
      if let z = info.zoneUntil {
        Text(timerInterval: Date()...max(z, Date()), countsDown: true).font(.system(size: 13, weight: .semibold)).monospacedDigit()
      } else {
        Text(info.today ? "\(info.done)/\(info.total) quests · streak \(info.streak)" : "New day").font(.system(size: 13, weight: .semibold))
      }
      Text(info.nextLine).font(.system(size: 12)).lineLimit(1)
    }
  }
}

// The line above the clock.
struct QuestInline: View {
  let info: Info
  var body: some View {
    if let row = info.rows.first {
      Label("\(info.done)/\(info.total) · Day \(Int(row.n ?? 0))/\(Int(row.days ?? 21))", systemImage: "checkmark.seal")
    } else {
      Label(info.today ? "\(info.done)/\(info.total) main quests" : "A new day", systemImage: "checkmark.seal")
    }
  }
}

struct QuestWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: SystemEntry
  var body: some View {
    let info = entry.info
    Group {
      switch family {
      case .accessoryCircular: QuestCircular(info: info)
      case .accessoryRectangular: QuestRectangular(info: info)
      case .accessoryInline: QuestInline(info: info)
      case .systemMedium: QuestMedium(info: info)
      case .systemLarge: QuestLarge(info: info)
      default: QuestSmall(info: info)
      }
    }
    .widgetURL(URL(string: "thesystem://do/quests"))
    .containerBackground(for: .widget) { info.theme.bg }
  }
}

struct QuestWidget: Widget {
  let kind = "QuestWidget"
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: SystemProvider()) { entry in
      QuestWidgetView(entry: entry)
    }
    .configurationDisplayName("Today's quests")
    .description("Your main quests, streak and water, in your skin.")
    .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .accessoryCircular, .accessoryRectangular, .accessoryInline])
  }
}
