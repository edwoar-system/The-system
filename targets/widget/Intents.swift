// Buttons on the widgets and in Control Center that work without opening the app (iOS 17+). They only write the
// tap to the App Group; the app applies it when it opens (src/lib/widget.js), and the widgets show it right away.
import AppIntents
import WidgetKit

struct AddWaterIntent: AppIntent {
  static var title: LocalizedStringResource = "Water +1"
  static var description = IntentDescription("Adds one glass of water to today in The System.")

  init() {}

  func perform() async throws -> some IntentResult {
    appendTap(kind: "water")
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}

struct RowDoneIntent: AppIntent {
  static var title: LocalizedStringResource = "I did it today"
  static var description = IntentDescription("Ticks today for a Days in a row challenge in The System.")

  // A row's id, or "next" = the first one not done today.
  @Parameter(title: "Row")
  var rowId: String

  init() {}
  init(rowId: String) { self.rowId = rowId }

  func perform() async throws -> some IntentResult {
    appendTap(kind: "row", id: rowId)
    WidgetCenter.shared.reloadAllTimelines()
    return .result()
  }
}
