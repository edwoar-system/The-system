// Camera rep counter (build 1.9.0). Apple's Vision finds the body's joints in each camera frame, on the
// phone; nothing is recorded or sent anywhere. A rep = the joint angle goes from straight to bent and back:
//   pushup: elbow (shoulder–elbow–wrist), body kept straight (shoulder–hip–ankle)
//   squat:  knee (hip–knee–ankle)
//   pullup: elbow, from a dead hang to chin height and back down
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
    if now - lastFrame < 1.0 / 15.0 { return } // 15 checks a second is plenty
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

  // The side of the body the camera sees best: three joints, all found.
  private func side(_ p: [Joint: VNRecognizedPoint], _ left: [Joint], _ right: [Joint]) -> [CGPoint]? {
    func pick(_ js: [Joint]) -> (pts: [CGPoint], conf: Float)? {
      var pts: [CGPoint] = []
      var conf: Float = 0
      for j in js {
        guard let r = p[j], r.confidence > 0.3 else { return nil }
        pts.append(r.location); conf += r.confidence
      }
      return (pts, conf)
    }
    let l = pick(left), r = pick(right)
    if let l = l, let r = r { return l.conf >= r.conf ? l.pts : r.pts }
    return l?.pts ?? r?.pts
  }

  private func judge(_ p: [Joint: VNRecognizedPoint], _ now: CFTimeInterval) {
    // straight = above this angle, bent = below this one
    let straightAt: Double, bentAt: Double
    let joints: [CGPoint]?
    switch exercise {
    case "squat":
      straightAt = 155; bentAt = 105
      joints = side(p, [.leftHip, .leftKnee, .leftAnkle], [.rightHip, .rightKnee, .rightAnkle])
    case "pullup":
      straightAt = 145; bentAt = 75
      joints = side(p, [.leftShoulder, .leftElbow, .leftWrist], [.rightShoulder, .rightElbow, .rightWrist])
    default:
      straightAt = 150; bentAt = 95
      joints = side(p, [.leftShoulder, .leftElbow, .leftWrist], [.rightShoulder, .rightElbow, .rightWrist])
    }
    guard let j = joints else { lost("partial"); return }
    missing = 0
    if lastStatus != "ready" && lastStatus != "lower" && lastStatus != "hips" { status("ready") }

    let raw = angle(j[0], j[1], j[2])
    let a = smooth.map { $0 * 0.5 + raw * 0.5 } ?? raw
    smooth = a

    // Push-ups: the body has to stay in a line (shoulder–hip–ankle, or knee if the feet are out of view).
    if exercise == "pushup" && bent {
      if let line = side(p, [.leftShoulder, .leftHip, .leftAnkle], [.rightShoulder, .rightHip, .rightAnkle])
          ?? side(p, [.leftShoulder, .leftHip, .leftKnee], [.rightShoulder, .rightHip, .rightKnee]),
         angle(line[0], line[1], line[2]) < 145 {
        goodForm = false
      }
    }

    if now - lastDepthSent > 0.1 {
      lastDepthSent = now
      let depth = max(0, min(1, (straightAt - a) / (straightAt - bentAt)))
      DispatchQueue.main.async { self.onDepth(["depth": depth]) }
    }

    if !bent {
      if a < straightAt - 15 { minAngle = min(minAngle, a) }
      if a < bentAt { bent = true; self.bentAt = now; goodForm = true; minAngle = a }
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
        if held < 0.12 || now - lastRepAt < 0.45 { return }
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
