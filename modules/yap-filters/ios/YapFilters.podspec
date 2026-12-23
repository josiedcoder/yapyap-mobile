Pod::Spec.new do |s|
  s.name           = 'YapFilters'
  s.version        = '1.0.0'
  s.summary        = 'Beauty and colour filters for the live camera'
  s.description    = 'Beauty and colour filters for the live camera'
  s.license        = 'UNLICENSED'
  s.author         = 'YapLive'
  s.homepage       = 'https://yapliveapp.com'
  s.platforms      = { :ios => '16.4' }
  s.swift_version  = '5.9'
  s.source         = { git: '' }
  s.static_framework = true

  s.dependency 'ExpoModulesCore'
  s.dependency 'livekit-react-native-webrtc'
  s.dependency 'LiveKitWebRTC'
  s.frameworks = 'CoreImage', 'CoreVideo', 'Metal'

  s.source_files = "**/*.{h,m,swift}"
  s.pod_target_xcconfig = {
    'DEFINES_MODULE' => 'YES',
    'SWIFT_COMPILATION_MODE' => 'wholemodule'
  }
end
