# The System's own native bits (from build 1.7.0): AlarmKit alarms (iOS 26+) and Apple Health sleep.
Pod::Spec.new do |s|
  s.name           = 'SystemNative'
  s.version        = '1.0.0'
  s.summary        = 'AlarmKit alarms and HealthKit sleep for The System'
  s.description    = 'AlarmKit alarms and HealthKit sleep for The System'
  s.license        = 'MIT'
  s.author         = 'The System'
  s.homepage       = 'https://github.com/edwoar-system/The-system'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true
  s.dependency 'ExpoModulesCore'
  s.frameworks = 'HealthKit'
  # AlarmKit only exists on iOS 26+: link it weakly so the app still opens on older iOS.
  s.weak_frameworks = 'AlarmKit'
  s.pod_target_xcconfig = { 'DEFINES_MODULE' => 'YES' }
  s.source_files = '**/*.{h,m,swift}'
end
