// The System's own native bits (build 1.7.0+), loaded in JS by src/lib/systemNative.js.
//
// Alarms (AlarmKit, iOS 26+): real system alarms that ring through silent mode and Focus.
// When you press Stop or Snooze, a small App Intent runs inside the app and writes the time into the
// App Group, so the app can read when you actually got up (alarmEvents). Apps can't read the Clock app's alarms.
//
// Sleep (HealthKit): reads Apple Health's sleep analysis (read only, nothing is written).
// Structure follows expo-alarm-kit (MIT), with availability checks so older iOS versions still run the app.
import ExpoModulesCore
import Foundation
import HealthKit
import UIKit
#if canImport(AlarmKit)
import ActivityKit
import AVFoundation
import AlarmKit
import AppIntents
import SwiftUI
#endif

private let appGroup = "group.com.edwardapps.thesystem"
private let eventsKey = "system.alarmEvents"

// Stop/snooze presses, kept in the App Group until the app reads them (max 60).
func systemLogAlarmEvent(kind: String, alarmId: String) {
  let defaults = UserDefaults(suiteName: appGroup) ?? UserDefaults.standard
  var list = (defaults.array(forKey: eventsKey) as? [[String: Any]]) ?? []
  list.append(["kind": kind, "id": alarmId, "at": Date().timeIntervalSince1970 * 1000])
  if list.count > 60 { list.removeFirst(list.count - 60) }
  defaults.set(list, forKey: eventsKey)
}

#if canImport(AlarmKit)
@available(iOS 26.0, *)
struct SystemAlarmMeta: AlarmMetadata {}

// Runs when Stop is pressed (the system stops the alarm itself; this only notes the time).
@available(iOS 26.0, *)
public struct SystemAlarmStopIntent: LiveActivityIntent {
  public static var title: LocalizedStringResource = "Stop alarm"
  public static var description = IntentDescription("Notes when you stopped your alarm")
  public static var openAppWhenRun: Bool = false

  @Parameter(title: "alarmId")
  public var alarmId: String

  public init() {}
  public init(alarmId: String) { self.alarmId = alarmId }

  public func perform() async throws -> some IntentResult {
    systemLogAlarmEvent(kind: "stop", alarmId: alarmId)
    return .result()
  }
}

// Runs when Snooze is pressed.
@available(iOS 26.0, *)
public struct SystemAlarmSnoozeIntent: LiveActivityIntent {
  public static var title: LocalizedStringResource = "Snooze alarm"
  public static var description = IntentDescription("Notes when you snoozed your alarm")
  public static var openAppWhenRun: Bool = false

  @Parameter(title: "alarmId")
  public var alarmId: String

  public init() {}
  public init(alarmId: String) { self.alarmId = alarmId }

  public func perform() async throws -> some IntentResult {
    systemLogAlarmEvent(kind: "snooze", alarmId: alarmId)
    return .result()
  }
}

@available(iOS 26.0, *)
func systemAlarmAttributes(title: String) -> AlarmAttributes<SystemAlarmMeta> {
  let stopButton = AlarmButton(
    text: LocalizedStringResource(stringLiteral: "Stop"),
    textColor: Color.white,
    systemImageName: "stop.circle"
  )
  let snoozeButton = AlarmButton(
    text: LocalizedStringResource(stringLiteral: "Snooze"),
    textColor: Color.white,
    systemImageName: "clock.badge.checkmark"
  )
  let alert = AlarmPresentation.Alert(
    title: LocalizedStringResource(stringLiteral: title),
    stopButton: stopButton,
    secondaryButton: snoozeButton,
    secondaryButtonBehavior: .countdown
  )
  return AlarmAttributes<SystemAlarmMeta>(
    presentation: AlarmPresentation(alert: alert),
    metadata: SystemAlarmMeta(),
    tintColor: Color(red: 0.62, green: 0.80, blue: 1.0)
  )
}

@available(iOS 26.0, *)
func systemAuthState() -> String {
  switch AlarmManager.shared.authorizationState {
  case .authorized: return "authorized"
  case .denied: return "denied"
  case .notDetermined: return "notDetermined"
  @unknown default: return "notDetermined"
  }
}
#endif

public class SystemNativeModule: Module {
  private let healthStore = HKHealthStore()

  public func definition() -> ModuleDefinition {
    Name("SystemNative")

    // ---------- Live Activities (next build, SystemLive.swift) ----------

    Function("liveAvailable") { () -> Bool in
      return systemLiveAvailable()
    }

    AsyncFunction("liveStart") { (attrs: [String: Any], state: [String: Any]) async -> String? in
      return await systemLiveStart(attrs: attrs, state: state)
    }

    AsyncFunction("liveUpdate") { (id: String, state: [String: Any]) async -> Bool in
      return await systemLiveUpdate(id: id, state: state)
    }

    AsyncFunction("liveEnd") { (id: String) async -> Bool in
      return await systemLiveEnd(id: id)
    }

    Function("liveList") { () -> [[String: Any]] in
      return systemLiveList()
    }

    // ---------- App icons per skin (next build; the icons come from plugins/withSkinIcons.js) ----------

    Function("appIconsSupported") { () -> Bool in
      return UIApplication.shared.supportsAlternateIcons
    }

    Function("appIconName") { () -> String? in
      return UIApplication.shared.alternateIconName
    }

    // "" = the normal icon. iOS shows its own short note when the icon changes.
    AsyncFunction("setAppIcon") { (name: String, promise: Promise) in
      Task { @MainActor in
        do {
          try await UIApplication.shared.setAlternateIconName(name.isEmpty ? nil : name)
          promise.resolve(true)
        } catch {
          promise.resolve(false)
        }
      }
    }

    // ---------- Camera rep counter (build 1.9.0) ----------

    Function("repCameraAvailable") { () -> Bool in
      return AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: .unspecified) != nil
    }

    View(RepCounterView.self) {
      Events("onRep", "onStatus", "onDepth")
      Prop("exercise") { (view: RepCounterView, value: String) in view.exercise = value }
      Prop("front") { (view: RepCounterView, value: Bool) in view.front = value }
      Prop("active") { (view: RepCounterView, value: Bool) in view.active = value }
      Prop("resetKey") { (view: RepCounterView, value: Int) in view.resetKey = value }
    }

    // ---------- Alarms ----------

    Function("alarmsAvailable") { () -> Bool in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) { return true }
      #endif
      return false
    }

    AsyncFunction("alarmAuthorize") { () async -> String in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) {
        if systemAuthState() == "authorized" { return "authorized" }
        do {
          let state = try await AlarmManager.shared.requestAuthorization()
          switch state {
          case .authorized: return "authorized"
          case .denied: return "denied"
          case .notDetermined: return "notDetermined"
          @unknown default: return "notDetermined"
          }
        } catch {
          return "denied"
        }
      }
      #endif
      return "unavailable"
    }

    Function("alarmAuthState") { () -> String in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) { return systemAuthState() }
      #endif
      return "unavailable"
    }

    // One alarm on a date (epoch seconds).
    AsyncFunction("alarmOnce") { (id: String, epochSeconds: Double, title: String) async -> Bool in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) {
        guard let uuid = UUID(uuidString: id) else { return false }
        let config = AlarmManager.AlarmConfiguration<SystemAlarmMeta>(
          countdownDuration: Alarm.CountdownDuration(preAlert: nil, postAlert: TimeInterval(9 * 60)),
          schedule: .fixed(Date(timeIntervalSince1970: epochSeconds)),
          attributes: systemAlarmAttributes(title: title),
          stopIntent: SystemAlarmStopIntent(alarmId: id),
          secondaryIntent: SystemAlarmSnoozeIntent(alarmId: id),
          sound: .default
        )
        do {
          _ = try await AlarmManager.shared.schedule(id: uuid, configuration: config)
          return true
        } catch {
          return false
        }
      }
      #endif
      return false
    }

    // A repeating alarm: hour, minute and weekdays (1 = Sunday … 7 = Saturday).
    AsyncFunction("alarmWeekly") { (id: String, hour: Int, minute: Int, weekdays: [Int], title: String) async -> Bool in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) {
        guard let uuid = UUID(uuidString: id) else { return false }
        let days: [Locale.Weekday] = Array(Set(weekdays.compactMap { day -> Locale.Weekday? in
          switch day {
          case 1: return .sunday
          case 2: return .monday
          case 3: return .tuesday
          case 4: return .wednesday
          case 5: return .thursday
          case 6: return .friday
          case 7: return .saturday
          default: return nil
          }
        }))
        let time = Alarm.Schedule.Relative.Time(hour: hour, minute: minute)
        let schedule = Alarm.Schedule.relative(Alarm.Schedule.Relative(time: time, repeats: .weekly(days)))
        let config = AlarmManager.AlarmConfiguration<SystemAlarmMeta>(
          countdownDuration: Alarm.CountdownDuration(preAlert: nil, postAlert: TimeInterval(9 * 60)),
          schedule: schedule,
          attributes: systemAlarmAttributes(title: title),
          stopIntent: SystemAlarmStopIntent(alarmId: id),
          secondaryIntent: SystemAlarmSnoozeIntent(alarmId: id),
          sound: .default
        )
        do {
          _ = try await AlarmManager.shared.schedule(id: uuid, configuration: config)
          return true
        } catch {
          return false
        }
      }
      #endif
      return false
    }

    AsyncFunction("alarmCancel") { (id: String) -> Bool in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) {
        guard let uuid = UUID(uuidString: id) else { return false }
        do {
          try AlarmManager.shared.cancel(id: uuid)
          return true
        } catch {
          return false
        }
      }
      #endif
      return false
    }

    // Ids of the alarms the system holds for this app right now.
    Function("alarmIds") { () -> [String] in
      #if canImport(AlarmKit)
      if #available(iOS 26.0, *) {
        let alarms = (try? AlarmManager.shared.alarms) ?? []
        return alarms.map { $0.id.uuidString }
      }
      #endif
      return []
    }

    Function("newId") { () -> String in
      return UUID().uuidString
    }

    // Stop/snooze presses since the last read: [{ kind, id, at (ms) }].
    Function("alarmEvents") { () -> [[String: Any]] in
      let defaults = UserDefaults(suiteName: appGroup) ?? UserDefaults.standard
      return (defaults.array(forKey: eventsKey) as? [[String: Any]]) ?? []
    }

    Function("clearAlarmEvents") { () in
      let defaults = UserDefaults(suiteName: appGroup) ?? UserDefaults.standard
      defaults.removeObject(forKey: eventsKey)
    }

    // ---------- Apple Health sleep (read only) ----------

    Function("healthAvailable") { () -> Bool in
      return HKHealthStore.isHealthDataAvailable()
    }

    AsyncFunction("sleepAuthorize") { () async -> Bool in
      guard HKHealthStore.isHealthDataAvailable(),
            let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else { return false }
      do {
        try await self.healthStore.requestAuthorization(toShare: Set<HKSampleType>(), read: Set<HKObjectType>([sleepType]))
        return true
      } catch {
        return false
      }
    }

    // Build 1.9.0: sleep + steps + exercise minutes in one ask. iOS never tells an app whether reading
    // was allowed (privacy), so a "no" just reads as 0 steps.
    AsyncFunction("healthAuthorize") { () async -> Bool in
      guard HKHealthStore.isHealthDataAvailable() else { return false }
      var read = Set<HKObjectType>()
      if let t = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) { read.insert(t) }
      if let t = HKObjectType.quantityType(forIdentifier: .stepCount) { read.insert(t) }
      if let t = HKObjectType.quantityType(forIdentifier: .appleExerciseTime) { read.insert(t) }
      do {
        try await self.healthStore.requestAuthorization(toShare: Set<HKSampleType>(), read: read)
        return true
      } catch {
        return false
      }
    }

    // Steps or exercise minutes per day from a start day (ms, local midnight) for n days: [{ day (ms), value }].
    // kind: "steps" | "exercise". Uses Health's own sum, so iPhone + Watch steps aren't counted twice.
    AsyncFunction("healthDaily") { (kind: String, fromMs: Double, days: Int, promise: Promise) in
      let id: HKQuantityTypeIdentifier = kind == "exercise" ? .appleExerciseTime : .stepCount
      guard HKHealthStore.isHealthDataAvailable(), let type = HKObjectType.quantityType(forIdentifier: id) else {
        promise.resolve([[String: Any]]())
        return
      }
      let start = Date(timeIntervalSince1970: fromMs / 1000)
      let end = Calendar.current.date(byAdding: .day, value: max(1, days), to: start) ?? Date()
      let predicate = HKQuery.predicateForSamples(withStart: start, end: end, options: [])
      let query = HKStatisticsCollectionQuery(quantityType: type, quantitySamplePredicate: predicate, options: .cumulativeSum,
                                              anchorDate: start, intervalComponents: DateComponents(day: 1))
      query.initialResultsHandler = { _, results, error in
        guard error == nil, let results = results else {
          promise.resolve([[String: Any]]())
          return
        }
        let unit = kind == "exercise" ? HKUnit.minute() : HKUnit.count()
        var out: [[String: Any]] = []
        results.enumerateStatistics(from: start, to: end) { stats, _ in
          out.append([
            "day": stats.startDate.timeIntervalSince1970 * 1000,
            "value": stats.sumQuantity()?.doubleValue(for: unit) ?? 0
          ])
        }
        promise.resolve(out)
      }
      self.healthStore.execute(query)
    }

    // Sleep samples between two times (ms): [{ start, end, value, source }].
    // value: 0 in bed, 1 asleep, 2 awake, 3 core, 4 deep, 5 REM.
    AsyncFunction("sleepSamples") { (fromMs: Double, toMs: Double, promise: Promise) in
      guard HKHealthStore.isHealthDataAvailable(),
            let sleepType = HKObjectType.categoryType(forIdentifier: .sleepAnalysis) else {
        promise.resolve([[String: Any]]())
        return
      }
      let predicate = HKQuery.predicateForSamples(
        withStart: Date(timeIntervalSince1970: fromMs / 1000),
        end: Date(timeIntervalSince1970: toMs / 1000),
        options: []
      )
      let sort = NSSortDescriptor(key: HKSampleSortIdentifierStartDate, ascending: true)
      let query = HKSampleQuery(sampleType: sleepType, predicate: predicate, limit: HKObjectQueryNoLimit, sortDescriptors: [sort]) { _, samples, error in
        if error != nil {
          promise.resolve([[String: Any]]())
          return
        }
        var out: [[String: Any]] = []
        for sample in (samples ?? []) {
          guard let s = sample as? HKCategorySample else { continue }
          out.append([
            "start": s.startDate.timeIntervalSince1970 * 1000,
            "end": s.endDate.timeIntervalSince1970 * 1000,
            "value": s.value,
            "source": s.sourceRevision.source.name
          ])
        }
        promise.resolve(out)
      }
      self.healthStore.execute(query)
    }
  }
}
