import UIKit
import DotLottie

// Đọc Documents/in/config.json + Documents/in/anim.lottie, ghi Documents/out/result.json và ảnh từng state.
final class Obs: StateMachineObserver {
  let lock = NSLock(); var log: [String] = []
  func onTransition(previousState: String, newState: String) {}
  func onStateEntered(enteringState: String) { lock.lock(); log.append(enteringState); lock.unlock() }
  func onStateExit(leavingState: String) {}
  var count: Int { lock.lock(); defer { lock.unlock() }; return log.count }
  func since(_ i: Int) -> [String] { lock.lock(); defer { lock.unlock() }; return Array(log[min(i, log.count)...]) }
}

final class AppDelegate: UIResponder, UIApplicationDelegate {
  var window: UIWindow?
  func application(_ application: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]?) -> Bool {
    let w = UIWindow(frame: UIScreen.main.bounds); let vc = UIViewController(); vc.view.backgroundColor = .white
    w.rootViewController = vc; w.makeKeyAndVisible(); window = w
    Task { @MainActor in await self.run(vc) }
    return true
  }
  func sleep(_ ms: Int) async { try? await Task.sleep(nanoseconds: UInt64(ms) * 1_000_000) }

  @MainActor func run(_ vc: UIViewController) async {
    let docs = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0]
    let out = docs.appendingPathComponent("out"); try? FileManager.default.removeItem(at: out)
    try? FileManager.default.createDirectory(at: out, withIntermediateDirectories: true)
    var res: [String: Any] = ["platform": "ios"]
    func finish() { if let d = try? JSONSerialization.data(withJSONObject: res) { try? d.write(to: out.appendingPathComponent("result.json")) } }
    guard let cfgData = try? Data(contentsOf: docs.appendingPathComponent("in/config.json")),
          let cfg = try? JSONSerialization.jsonObject(with: cfgData) as? [String: Any],
          let data = try? Data(contentsOf: docs.appendingPathComponent("in/anim.lottie")) else { res["error"] = "thiếu in/config.json hoặc in/anim.lottie"; finish(); return }
    let smId = cfg["smId"] as? String ?? ""
    let stable = cfg["stable"] as? [String] ?? []
    let mode = cfg["mode"] as? String ?? "event"
    let input = cfg["input"] as? String ?? "status"
    res["version"] = "dotlottie-ios 0.18.0"
    let anim = DotLottieAnimation(dotLottieData: data, config: AnimationConfig(autoplay: true, loop: false))
    let view: DotLottieAnimationView = anim.view()
    view.frame = CGRect(x: 20, y: 80, width: 240, height: 240); view.backgroundColor = .white
    vc.view.addSubview(view)
    for _ in 0..<100 { if anim.isLoaded() { break }; await sleep(50) }
    res["loaded"] = anim.isLoaded()
    if !anim.isLoaded() { res["error"] = "không nạp được file"; finish(); return }
    if smId.isEmpty || stable.count < 2 { res["pairs"] = ["pass": 0, "total": 0]; res["note"] = "không có state machine"; finish(); return }
    let obs = Obs(); _ = anim.stateMachineSubscribe(obs)
    res["smLoad"] = anim.stateMachineLoad(id: smId) && anim.stateMachineStart()
    func cur() -> String { anim.stateMachineCurrentState() }
    func fire(_ n: String) { if mode == "string" { _ = anim.stateMachineSetStringInput(key: input, value: n) } else { anim.stateMachineFire(event: n) } }
    func waitState(_ n: String, _ ms: Int = 6000) async -> Bool { var t = 0; while t < ms { if cur() == n { return true }; await sleep(8); t += 8 }; return false }
    _ = await waitState(stable[0], 8000)
    res["initial"] = obs.since(0)
    var pass = 0, total = 0; var fails: [String] = []; var durs: [Int] = []
    var pairs: [(String, String)] = []
    for x in stable { for y in stable where x != y { pairs.append((x, y)) } }
    let maxPairs = cfg["maxPairs"] as? Int ?? 30
    if pairs.count > maxPairs { var sub: [(String, String)] = []; for (i, x) in stable.enumerated() { sub.append((x, stable[(i + 1) % stable.count])); sub.append((x, stable[(i + stable.count - 1) % stable.count])) }; pairs = sub }
    for (x, y) in pairs {
      total += 1
      if cur() != x { fire(x); if !(await waitState(x)) { fails.append("không về được \(x)"); continue } }
      await sleep(100)
      let from = obs.count; let t0 = CACurrentMediaTime(); fire(y)
      let ok = await waitState(y); let ms = Int((CACurrentMediaTime() - t0) * 1000); await sleep(25)
      let seq = obs.since(from)
      if ok && seq.count >= 2 && seq.last == y { pass += 1; durs.append(ms) } else { fails.append("\(x)→\(y): \(seq)") }
    }
    res["pairs"] = ["pass": pass, "total": total, "fails": Array(fails.prefix(6))]
    if let mn = durs.min(), let mx = durs.max() { res["ms"] = ["min": mn, "max": mx, "avg": durs.reduce(0, +) / max(1, durs.count)] }
    // bắn hai lệnh liên tiếp cách 50 ms
    let a = stable[0], b = stable[1], c = stable.count > 2 ? stable[2] : stable[0]
    if cur() != a { fire(a); _ = await waitState(a) }; await sleep(100)
    let from = obs.count; fire(b); await sleep(50); let mid = cur(); fire(c); await sleep(2800)
    res["mid"] = ["state": mid, "final": cur(), "handled": cur() == c && c != b, "seq": obs.since(from)]
    // ảnh từng state (ép sRGB)
    var snaps: [String] = []
    for s in stable {
      if cur() != s { fire(s); _ = await waitState(s); await sleep(700) } else { await sleep(300) }
      let fmt = UIGraphicsImageRendererFormat(); fmt.scale = 1; fmt.preferredRange = .standard
      let r = UIGraphicsImageRenderer(size: view.bounds.size, format: fmt)
      let img = r.image { _ in view.drawHierarchy(in: view.bounds, afterScreenUpdates: true) }
      let name = "snap_\(snaps.count).png"; if let d = img.pngData() { try? d.write(to: out.appendingPathComponent(name)); snaps.append(name) }
    }
    res["snaps"] = snaps
    _ = anim.stateMachineStop(); finish()
  }
}
UIApplicationMain(CommandLine.argc, CommandLine.unsafeArgv, nil, NSStringFromClass(AppDelegate.self))
