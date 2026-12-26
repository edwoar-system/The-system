// Controls (iOS 18): in Control Center, on the Lock Screen (the two buttons at the bottom) and on the Action
// button. These two work without opening the app; Lock in and Quests (in _shared/OpenControls.swift) open it.
import AppIntents
import SwiftUI
import WidgetKit

@available(iOS 18.0, *)
struct WaterControl: ControlWidget {
  static let kind = "com.edwardapps.thesystem.water"
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: Self.kind) {
      ControlWidgetButton(action: AddWaterIntent()) {
        Label("Water +1", systemImage: "drop.fill")
      }
    }
    .displayName("Water +1")
    .description("One glass of water in The System.")
  }
}

@available(iOS 18.0, *)
struct RowControl: ControlWidget {
  static let kind = "com.edwardapps.thesystem.row"
  var body: some ControlWidgetConfiguration {
    StaticControlConfiguration(kind: Self.kind) {
      ControlWidgetButton(action: RowDoneIntent(rowId: "next")) {
        Label("I did it today", systemImage: "flame.fill")
      }
    }
    .displayName("I did it today")
    .description("Ticks today for your Days in a row challenge.")
  }
}
