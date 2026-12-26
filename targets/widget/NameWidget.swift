// Your name: your name in your name style's light, your title, level and EXP, streak and coins. In StandBy it
// fills the screen in the dark.
import SwiftUI
import WidgetKit

struct GlowName: View {
  let info: Info
  let size: CGFloat
  var body: some View {
    Text(info.name.isEmpty ? "PLAYER" : info.name.uppercased())
      .font(.system(size: size, weight: .heavy))
      .kerning(size * 0.04)
      .fontWidth(.expanded)
      .foregroundStyle(info.theme.name)
      .lineLimit(1)
      .minimumScaleFactor(0.5)
      .shadow(color: info.theme.nameGlow.opacity(0.9), radius: size * 0.12)
      .shadow(color: info.theme.nameAura.opacity(0.85), radius: size * 0.45)
  }
}

struct LevelLine: View {
  let info: Info
  var body: some View {
    VStack(alignment: .leading, spacing: 4) {
      HStack(spacing: 6) {
        Text("LV \(info.level)").font(.system(size: 13, weight: .heavy, design: .rounded)).foregroundStyle(info.theme.hi)
        Spacer(minLength: 4)
        Image(systemName: "flame.fill").font(.system(size: 11)).foregroundStyle(info.theme.gold)
        Text("\(info.streak)").font(.system(size: 12, weight: .bold, design: .rounded)).foregroundStyle(info.theme.gold)
      }
      Bar(part: info.xpPart, color: info.theme.progress, height: 3)
    }
  }
}

struct NameSmall: View {
  let info: Info
  var body: some View {
    VStack(alignment: .leading, spacing: 6) {
      if !info.title.isEmpty {
        Text("「\(info.title.uppercased())」").font(.system(size: 10, weight: .bold)).kerning(1).foregroundStyle(info.theme.gold).lineLimit(1).minimumScaleFactor(0.7)
      }
      Spacer(minLength: 0)
      GlowName(info: info, size: 22)
      Spacer(minLength: 0)
      LevelLine(info: info)
      Text(info.today ? "\(info.done)/\(info.total) main quests" : "A new day").font(.system(size: 11, weight: .medium)).foregroundStyle(info.theme.muted)
    }
  }
}

struct NameMedium: View {
  let info: Info
  var body: some View {
    HStack(alignment: .center, spacing: 16) {
      VStack(alignment: .leading, spacing: 6) {
        if !info.title.isEmpty {
          Text("「\(info.title.uppercased())」").font(.system(size: 11, weight: .bold)).kerning(1.2).foregroundStyle(info.theme.gold).lineLimit(1)
        }
        GlowName(info: info, size: 28)
        LevelLine(info: info)
      }
      VStack(alignment: .trailing, spacing: 4) {
        Caps(text: info.headline, color: info.theme.muted)
        Text(info.today ? "\(info.done)/\(info.total)" : "–").font(.system(size: 30, weight: .bold, design: .rounded)).foregroundStyle(info.theme.hi)
        HStack(spacing: 3) {
          Image(systemName: "circle.hexagongrid.fill").font(.system(size: 10))
          Text("\(info.coins)").font(.system(size: 12, weight: .bold, design: .rounded))
        }
        .foregroundStyle(info.theme.gold)
      }
      .frame(width: 84)
    }
  }
}

struct NameWidgetView: View {
  @Environment(\.widgetFamily) var family
  let entry: SystemEntry
  var body: some View {
    let info = entry.info
    Group {
      switch family {
      case .systemMedium: NameMedium(info: info)
      default: NameSmall(info: info)
      }
    }
    .widgetURL(URL(string: "thesystem://do/status"))
    .containerBackground(for: .widget) { info.theme.bg }
  }
}

struct NameWidget: Widget {
  let kind = "NameWidget"
  var body: some WidgetConfiguration {
    StaticConfiguration(kind: kind, provider: SystemProvider()) { entry in
      NameWidgetView(entry: entry)
    }
    .configurationDisplayName("Your name")
    .description("Your name in its light, your title, level and streak.")
    .supportedFamilies([.systemSmall, .systemMedium])
  }
}
