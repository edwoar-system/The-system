// App blocking (build 1.8.0): a Screen Time extension from react-native-device-activity (MIT), built by
// @bacons/apple-targets (the library's own config plugin isn't used, it would clash with the widget target).
// The Swift files are copied from node_modules/react-native-device-activity; Info.plist names the App Group.
/** @type {import('@bacons/apple-targets/app.plugin').ConfigFunction} */
module.exports = (config) => ({
  type: "device-activity-monitor",
  name: "ActivityMonitor",
  bundleIdentifier: ".ActivityMonitor",
  deploymentTarget: "16.4",
  entitlements: {
    "com.apple.developer.family-controls": true,
    "com.apple.security.application-groups": config.ios.entitlements["com.apple.security.application-groups"],
  },
});
