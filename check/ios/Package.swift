// swift-tools-version:5.9
import PackageDescription
let package = Package(
  name: "DLTestApp",
  platforms: [.iOS(.v15)],
  dependencies: [ .package(url: "https://github.com/LottieFiles/dotlottie-ios.git", exact: "0.18.0") ],
  targets: [ .executableTarget(name: "DLTestApp", dependencies: [ .product(name: "DotLottie", package: "dotlottie-ios") ]) ]
)
