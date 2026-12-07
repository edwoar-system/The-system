// Camera rep counter (build 1.9.0; steadier from build 1.10.0). Apple's Vision finds the body's joints in each
// camera frame, on the phone; nothing is recorded or sent anywhere. A rep = the joint angle goes from straight to
// bent and back:
//   pushup: elbow (shoulder–elbow–wrist), body kept straight (shoulder–hip–ankle)
//   squat:  knee (hip–knee–ankle)
//   pullup: elbow, from a dead hang to chin height and back down
// Steadier (1.10.0): 30 checks a second, the median of the last three angles (no lag at the bottom of a fast rep),
// one side of the body kept unless the other is clearly better, a joint missing for a moment filled in from the
// last frame, a little more room on the thresholds, and a sagging body only rejects a rep when it's seen in
// several frames.
// Events: onRep { count }, onStatus { status } ("ready" | "nobody" | "partial" | "lower" | "hips" | "denied" | "nocamera"),
//         onDepth { depth } (0 = straight, 1 = deep enough), about 10 a second.
import AVFoundation
import ExpoModulesCore
import UIKit
import Vision

final class RepCounterView: ExpoView, AVCaptureVideoDataOutputSampleBufferDelegate {
  let onRep = EventDispatcher()
  let onStatus = EventDispatcher()
  let onDepth = EventDispatcher()

  // Props
  var exercise = "pushup" { didSet { queue.async { self.resetCount() } } }
  var front = false { didSet { if oldValue != front { queue.async { self.attachCamera() } } } }
  var active = false { didSet { active ? start() : stop() } }
  var resetKey = 0 { didSet { queue.async { self.resetCount() } } }

  private let session = AVCaptureSession()
  private let queue = DispatchQueue(label: "thesystem.repcounter")
  private var preview: AVCaptureVideoPreviewLayer?
  private var configured = false
  private var lastFrame: CFTimeInterval = 0
  private var lastDepthSent: CFTimeInterval = 0
  private var orientation: UIDeviceOrientation = .portrait

  // Rep state (only touched on `queue`)
  private var bent = false
  private var count = 0
  private var smooth: Double?
  private var minAngle = 180.0
  private var bentAt: CFTimeInterval = 0
  private var lastRepAt: CFTimeInterval = 0
  private var goodForm = true
  private var lastStatus = ""
  private var missing = 0
  private var recent: [Double] = [] // the last raw angles, for the median
  private var useLeft: Bool? = nil // the side of the body we follow
  private var lastPts: [Joint: CGPoint] = [:] // last place of each joint, for a frame where one drops out
  private var lastSeen: [Joint: CFTimeInterval] = [:]
  private var sagFrames = 0

  required init(appContext: AppContext? = nil) {
    super.init(appContext: appContext)
    clipsToBounds = true
    backgroundColor = .black
    UIDevice.current.beginGeneratingDeviceOrientationNotifications()
  }

  override func layoutSubviews() {
    super.layoutSubviews()
    preview?.frame = bounds
  }

  override func willMove(toWindow newWindow: UIWindow?) {
    super.willMove(toWindow: newWindow)
    if newWindow == nil { stop() } else if active { start() }
  }

  // ---------- Camera ----------

  // The screen stays on while counting (a 10-minute attempt is longer than auto-lock).
  private func keepAwake(_ on: Bool) {
    DispatchQueue.main.async { UIApplication.shared.isIdleTimerDisabled = on }
  }

  private func start() {
    keepAwake(true)
    switch AVCaptureDevice.authorizationStatus(for: .video) {
    case .authorized:
      queue.async { self.configure(); if !self.session.isRunning { self.session.startRunning() } }
    case .notDetermined:
      AVCaptureDevice.requestAccess(for: .video) { ok in
        if ok, self.active { self.start() } else if !ok { self.status("denied") }
      }
    default:
      status("denied")
    }
  }

  private func stop() {
    keepAwake(false)
    queue.async { if self.session.isRunning { self.session.stopRunning() } }
  }

  private func configure() {
    guard !configured else { return }
    configured = true
    session.beginConfiguration()
    session.sessionPreset = .vga640x480 // enough for body joints, light on the battery
    let out = AVCaptureVideoDataOutput()
    out.alwaysDiscardsLateVideoFrames = true
    out.videoSettings = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_420YpCbCr8BiPlanarFullRange]
    out.setSampleBufferDelegate(self, queue: queue)
    if session.canAddOutput(out) { session.addOutput(out) }
    session.commitConfiguration()
    attachCamera()
    DispatchQueue.main.async {
      let layer = AVCaptureVideoPreviewLayer(session: self.session)
      layer.videoGravity = .resizeAspectFill
      layer.frame = self.bounds
      self.layer.insertSublayer(layer, at: 0)
      self.preview = layer
    }
  }

  private func attachCamera() {
    guard configured else { return }
    session.beginConfiguration()
    for input in session.inputs { session.removeInput(input) }
    let pos: AVCaptureDevice.Position = front ? .front : .back
    if let device = AVCaptureDevice.default(.builtInWideAngleCamera, for: .video, position: pos),
       let input = try? AVCaptureDeviceInput(device: device), session.canAddInput(input) {
      session.addInput(input)
    } else {
      status("nocamera")
    }
    session.commitConfiguration()
  }

  // Which way the picture is up, from how the phone is held (stood up, or on its side).
  private func visionOrientation() -> CGImagePropertyOrientation {
    let o = UIDevice.current.orientation
    if o == .portrait || o == .portraitUpsideDown || o == .landscapeLeft || o == .landscapeRight { orientation = o }
    switch (orientation, front) {
    case (.landscapeLeft, false): return .up
    case (.landscapeRight, false): return .down
    case (.portraitUpsideDown, false): return .left
    case (_, false): return .right
    case (.landscapeLeft, true): return .downMirrored
    case (.landscapeRight, true): return .upMirrored
    case (.portraitUpsideDown, true): return .rightMirrored
    default: return .leftMirrored
    }
  }

  func captureOutput(_ output: AVCaptureOutput, didOutput sampleBuffer: CMSampleBuffer, from connection: AVCaptureConnection) {
    let now = CACurrentMediaTime()
    if now - lastFrame < 1.0 / 30.0 { return } // 30 checks a second: the bottom of a fast rep isn't missed
    lastFrame = now
    guard let pixels = CMSampleBufferGetImageBuffer(sampleBuffer) else { return }
    let request = VNDetectHumanBodyPoseRequest()
    let handler = VNImageRequestHandler(cvPixelBuffer: pixels, orientation: visionOrientation(), options: [:])
    do { try handler.perform([request]) } catch { return }
    guard let body = request.results?.first, let points = try? body.recognizedPoints(.all) else {
      lost("nobody")
      return
    }
    judge(points, now)
  }

  // ---------- Counting ----------

  private typealias Joint = VNHumanBodyPoseObservation.JointName

  private func resetCount() {
    count = 0; bent = false; smooth = nil; minAngle = 180; goodForm = true
    recent = []; useLeft = nil; lastPts = [:]; lastSeen = [:]; sagFrames = 0
  }

  private func lost(_ s: String) {
    missing += 1
    if missing >= 8 { status(s) } // about half a second without a body
  }

  private func angle(_ a: CGPoint, _ b: CGPoint, _ c: CGPoint) -> Double {
    let v1 = CGVector(dx: a.x - b.x, dy: a.y - b.y)
    let v2 = CGVector(dx: c.x - b.x, dy: c.y - b.y)
    let dot = Double(v1.dx * v2.dx + v1.dy * v2.dy)
    let len = Double(hypot(v1.dx, v1.dy) * hypot(v2.dx, v2.dy))
    guard len > 0 else { return 180 }
    return acos(max(-1, min(1, dot / len))) * 180 / .pi
  }

  // One side of the body: three joints. A joint the camera loses for a moment (under 0.3 s) keeps its last place.
  // The side we follow only changes when the other one is clearly better (or ours is gone), so the angle
  // doesn't jump between the left and the right arm.
  private func side(_ p: [Joint: VNRecognizedPoint], _ left: [Joint], _ right: [Joint], follow: Bool = false) -> [CGPoint]? {
    let now = CACurrentMediaTime()
    func pick(_ js: [Joint]) -> (pts: [CGPoint], conf: Float)? {
      var pts: [CGPoint] = []
      var conf: Float = 0
      var filled = 0
      for j in js {
        if let r = p[j], r.confidence > 0.2 {
          pts.append(r.location); conf += r.confidence
          lastPts[j] = r.location; lastSeen[j] = now
        } else if let last = lastPts[j], let at = lastSeen[j], now - at < 0.3, filled == 0 {
          pts.append(last); conf += 0.1; filled += 1
        } else {
          return nil
        }
      }
      return (pts, conf)
    }
    let l = pick(left), r = pick(right)
    guard follow else {
      if let l = l, let r = r { return l.conf >= r.conf ? l.pts : r.pts }
      return l?.pts ?? r?.pts
    }
    switch (l, r) {
    case let (l?, r?):
      if useLeft == nil { useLeft = l.conf >= r.conf }
      else if useLeft == true && r.conf > l.conf + 0.45 { useLeft = false }
      else if useLeft == false && l.conf > r.conf + 0.45 { useLeft = true }
      return useLeft == true ? l.pts : r.pts
    case let (l?, nil): useLeft = true; return l.pts
    case let (nil, r?): useLeft = false; return r.pts
    default: return nil
    }
  }

  private func judge(_ p: [Joint: VNRecognizedPoint], _ now: CFTimeInterval) {
    // straight = above this angle, bent = below this one
    let straightAt: Double, bentAt: Double
    let joints: [CGPoint]?
    switch exercise {
    case "squat":
      straightAt = 152; bentAt = 110
      joints = side(p, [.leftHip, .leftKnee, .leftAnkle], [.rightHip, .rightKnee, .rightAnkle], follow: true)
    case "pullup":
      straightAt = 140; bentAt = 80
      joints = side(p, [.leftShoulder, .leftElbow, .leftWrist], [.rightShoulder, .rightElbow, .rightWrist], follow: true)
    default:
      straightAt = 145; bentAt = 100
      joints = side(p, [.leftShoulder, .leftElbow, .leftWrist], [.rightShoulder, .rightElbow, .rightWrist], follow: true)
    }
    guard let j = joints else { lost("partial"); return }
    missing = 0
    if lastStatus != "ready" && lastStatus != "lower" && lastStatus != "hips" { status("ready") }

    // The median of the last three angles: one wild frame is ignored, and the lowest point isn't smoothed away.
    let raw = angle(j[0], j[1], j[2])
    recent.append(raw)
    if recent.count > 3 { recent.removeFirst() }
    let a = recent.count < 3 ? raw : recent.sorted()[1]
    smooth = a

    // Push-ups: the body has to stay in a line (shoulder–hip–ankle, or knee if the feet are out of view). One bad
    // frame is often just a misplaced hip point: only four in a row count as sagging.
    if exercise == "pushup" && bent {
      if let line = side(p, [.leftShoulder, .leftHip, .leftAnkle], [.rightShoulder, .rightHip, .rightAnkle])
          ?? side(p, [.leftShoulder, .leftHip, .leftKnee], [.rightShoulder, .rightHip, .rightKnee]),
         angle(line[0], line[1], line[2]) < 140 {
        sagFrames += 1
        if sagFrames >= 4 { goodForm = false }
      } else {
        sagFrames = 0
      }
    }

    if now - lastDepthSent > 0.1 {
      lastDepthSent = now
      let depth = max(0, min(1, (straightAt - a) / (straightAt - bentAt)))
      DispatchQueue.main.async { self.onDepth(["depth": depth]) }
    }

    if !bent {
      if a < straightAt - 15 { minAngle = min(minAngle, a) }
      if a < bentAt { bent = true; self.bentAt = now; goodForm = true; sagFrames = 0; minAngle = a }
      else if a > straightAt && minAngle < straightAt - 25 {
        // Went part of the way down and came back up: not a rep.
        status("lower"); minAngle = 180
      }
    } else {
      minAngle = min(minAngle, a)
      if a > straightAt {
        bent = false
        minAngle = 180
        let held = now - self.bentAt
        // Too fast to be real (a jitter), or the body sagged: no rep.
        if held < 0.1 || now - lastRepAt < 0.35 { return }
        if !goodForm { status("hips"); return }
        lastRepAt = now
        count += 1
        let c = count
        status("ready")
        DispatchQueue.main.async { self.onRep(["count": c]) }
      }
    }
  }

  private func status(_ s: String) {
    if s == lastStatus && s != "lower" && s != "hips" { return }
    lastStatus = s
    DispatchQueue.main.async { self.onStatus(["status": s]) }
  }
}
