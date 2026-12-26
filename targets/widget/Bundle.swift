// Everything the widget extension offers. Controls exist from iOS 18, so the bundle picks the list at the top level
// (a #available check inside the bundle builder crashed on iOS 17 with some Xcode versions).
import SwiftUI
import WidgetKit

@main
struct TheSystemWidgets: WidgetBundle {
  var body: some Widget {
    if #available(iOS 18.0, *) {
      return widgets18
    } else {
      return widgets17
    }
  }

  @WidgetBundleBuilder
  var widgets17: some Widget {
    QuestWidget()
    RowWidget()
    NameWidget()
    SystemLiveActivity()
  }

  @available(iOS 18.0, *)
  @WidgetBundleBuilder
  var widgets18: some Widget {
    QuestWidget()
    RowWidget()
    NameWidget()
    SystemLiveActivity()
    WaterControl()
    RowControl()
    SystemLockControl()
    SystemQuestsControl()
  }
}
