// Days in a row: the chain of days for your first row (21, 30, 66 or 100), and "I did it today" right on the
// widget. On the Lock Screen: the day and a ring.
import AppIntents
import SwiftUI
import WidgetKit

// The chain: d done, b bridged (never miss twice), m missed, t today, f still to come.
struct Chain: View {
  let row: RowItem
  let theme: Palette
  let columns: Int
  var gap: CGFloat = 3

  var body: some View {
    let marks = Array(row.chain ?? "")
    let rowsN = max(1, Int(ceil(Double(marks.count) / Double(max(columns, 1)))))
    GeometryReader { g in
      let cell = min((g.size.width - gap * CGFloat(columns - 1)) / CGFloat(columns), (g.size.height - gap * CGFloat(rowsN - 1)) / CGFloat(rowsN))
      VStack(alignment: .leading, spacing: gap) {
        ForEach(0..<rowsN, id: \.self) { r in
          HStack(spacing: gap) {
            ForEach(0..<columns, id: \.self) { c in
              let k = r * columns + c
              if k < marks.count { ChainMark(kind: marks[k], theme: theme).frame(width: cell, height: cell) }
            }
          }
        }
      }
    }
  }
}

struct ChainMark: View {
  let kind: Character
  let theme: Palette
  var body: some View {
    switch kind {
    case "d": RoundedRectangle(cornerRadius: 1.5).fill(theme.progress)
    case "b": RoundedRectangle(cornerRadius: 1.5).stroke(theme.progress, lineWidth: 1.2)
    case "m": RoundedRectangle(cornerRadius: 1.5).fill(theme.danger.opacity(0.8))
    case "t": RoundedRectangle(cornerRadius: 1.5).stroke(theme.accent, lineWidth: 1.6)
    default: RoundedRectangle(cornerRadius: 1.5).fill(theme.muted.opacity(0.22))
    }
  }
}

func chainColumns(_ days: Int) -> Int { days <= 21 ? 7 : days <= 30 ? 10 : days <= 66 ? 11 : 10 }

struct RowButton: View {
  let row: RowItem
  let theme: Palette
  var body: some View {
    if row.todayDone ?? false {
      Label("Done today", systemImage: "checkmark").font(.system(size: 12, weight: .semibold)).foregroundStyle(theme.progress)
    } else if !(row.broken ?? false) && !(row.won ?? false) {
      Button(intent: RowDoneIntent(rowId: row.id ?? "next")) {
        Text("I DID IT TODAY").font(.system(size: 11, weight: .heavy)).kerning(1.2)
          .foregroundStyle(theme.hi)
          .frame(maxWidth: .infinity, minHeight: 26)
          .overlay(Rectangle().stroke(theme.frame.opacity(0.8), lineWidth: 1))
      }
      .buttonStyle(.plain)
    }
  }
}

func rowHeadline(_ row: RowItem) -> String {
  if row.won ?? false { return "\(Int(row.days ?? 21)) DAYS IN A ROW" }
  if row.broken ?? false { return "THE ROW BROKE" }
  return "DAY \(Int(row.n ?? 0)) OF \(Int(row.days ?? 21))"
}

struct RowSmall: View {
  let info: Info
  var body: some View {
    if let row = info.rows.first {
      VStack(alignment: .leading, spacing: 6) {
        Caps(text: rowHeadline(row), color: (row.broken ?? false) ? info.theme.danger : info.theme.accent)
        Text(row.what ?? "").font(.system(size: 14, weight: .bold)).foregroundStyle(info.theme.hi).lineLimit(1)
        Chain(row: row, theme: info.theme, columns: chainColumns(Int(row.days ?? 21)))
        RowButton(row: row, theme: info.theme)
      }
    } else {
      RowEmpty(info: info)
    }
  }
}

struct RowMedium: View {
  let info: Info
  var body: some View {
    if let row = info.rows.first {
      HStack(alignment: .top, spacing: 14) {
        VStack(alignment: .leading, spacing: 6) {
          Caps(text: rowHeadline(row), color: (row.broken ?? false) ? info.theme.danger : info.theme.accent)
          Text(row.what ?? "").font(.system(size: 16, weight: .bold)).foregroundStyle(info.theme.hi).lineLimit(2)
          Text((row.todayDone ?? false) ? "\(Int(row.left ?? 0)) days to go" : "Not done yet today")
            .font(.system(size: 12, weight: .medium)).foregroundStyle(info.theme.muted)
          Spacer(minLength: 0)
          RowButton(row: row, theme: info.theme)
        }
        .frame(width: 128)
        Chain(row: row, theme: info.theme, columns: chainColumns(Int(row.days ?? 21)) + (Int(row.days ?? 21) <= 21 ? 0 : 2))
      }
    } else {
      RowEmpty(info: info)
    }
  }
}

struct RowEmpty: View {
  let info: Info
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      Caps(text: "DAYS IN A ROW", color: info.theme.accent)
      Text("One thing, every day. Start one in The System: + QUEST › Days in a row.")
        .font(.system(size: 12, weight: .medium)).foregroundStyle(info.theme.text.opacity(0.9))
      Spacer(minLength: 0)
    }
  }
}

struct RowCircular: View {
  let info: Info
  var body: some View {
    if let row = info.rows.first {
      Gauge(value: Double(row.n ?? 0), in: 0...max(Double(row.days ?? 21), 1)) {
        Image(systemName: "flame")
      } currentValueLabel: {
        Text("\(Int(row.n ?? 0))")
      }
      .gaugeStyle(.accessoryCircularCapacity)
    } else {
      Image(systemName: "flame")
    }
  }
}

struct RowRectangular: View {
  let info: Info
  var body: some View {
    if let row = info.rows.first {
      VStack(alignment: .leading, spacing: 1) {
        Text(rowHeadline(row)).font(.system(size: 11, weight: .bold))
        Text(row.what ?? "").font(.system(size: 13, weight: .semibold)).lineLimit(1)
        Text((row.todayDone ?? false) ? "Done today" : "Not done yet today").font(.system(size: 12))
      }
    } else {
      Text("Days in a row: start one in The System").font(.system(size: 12))
    }
  }
}

struct RowWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: SystemEntry
  var body: some View {
    let info = entry.info
    Group {
      switch family {
      case .accessoryCircular: RowCircular(info: info)
      case .accessoryRectangular: RowRectangular(info: info)
      case .systemMedium: RowMedium(info: info)
      default: RowSmall(info: info)
      }
    }
    .widgetURL(URL(string: "thesystem://do/quests"))
    .containerBackground(for: .widget) { info.theme.bg }
  }
}

struct RowWidget: Widget {
  let kind = "RowWidget"
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: SystemProvider()) { entry in
      RowWidgetView(entry: entry)
    }
    .configurationDisplayName("Days in a row")
    .description("Your chain of days, and I did it today.")
    .supportedFamilies([.systemSmall, .systemMedium, .accessoryCircular, .accessoryRectangular])
  }
}
