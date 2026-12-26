// Controls that open The System (iOS 18): Lock in and Quests. A control can only open its app when its intent is
// in the app as well as in the widget extension, so this file sits in _shared (built into both). The intent runs
// in the app: it leaves the place in the App Group ("pendingOpen"), and src/lib/widget.js goes there.
import AppIntents
import SwiftUI
import WidgetKit

@available(iOS 18.0, *)
struct SystemOpenIntent: AppIntent {
  static var title: LocalizedStringResource = "Open The System"
  static var description = IntentDescription("Opens The System at a place.")
  static var openAppWhenRun: Bool = true
  static var isDiscoverable: Bool = false

  @Parameter(title: "Place")
  var place: String

  init() {}
  init(place: String) { self.place = place }

  func perform() async throws -> some IntentResult {
    UserDefaults(suiteName: "group.com.edwardapps.thesystem")?.set(place, forKey: "pendingOpen")
    return .result()
  }
}

@available(iOS 18.0, *)
struct SystemLockControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "com.edwardapps.thesystem.lock") {
      ControlWidgetButton(action: SystemOpenIntent(place: "lock")) {
        Label("Lock in", systemImage: "lock.fill")
      }
    }
    .displayName("Lock in")
    .description("Opens The System to lock your apps for a while.")
  }
}

@available(iOS 18.0, *)
struct SystemQuestsControl: ControlWidget {
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: "com.edwardapps.thesystem.quests") {
      ControlWidgetButton(action: SystemOpenIntent(place: "quests")) {
        Label("Quests", systemImage: "checklist")
      }
    }
    .displayName("Quests")
    .description("Opens today's quests in The System.")
  }
}
