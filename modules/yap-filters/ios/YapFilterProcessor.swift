import CoreImage
import CoreVideo
import Foundation
import Metal
import LiveKitWebRTC
import livekit_react_native_webrtc

// Filters each camera frame before WebRTC sends it, so viewers see the same picture as the
// host. Core Image on the GPU: skin smoothing that keeps edges (eyes, lips, hair) sharp,
// brightening, sharpening and a colour look. Off (all zero) passes frames through untouched.

struct FilterSettings: Equatable {
  var smooth: CGFloat = 0
  var brighten: CGFloat = 0
  var sharpen: CGFloat = 0
  var look = "none"

  var isOff: Bool { smooth < 0.01 && brighten < 0.01 && sharpen < 0.01 && look == "none" }
}

final class YapFilterProcessor: NSObject, LKRNVideoFrameProcessorDelegate {
  static let shared = YapFilterProcessor()

  private let lock = NSLock()
  private var current = FilterSettings()
  var settings: FilterSettings {
    get { lock.lock(); defer { lock.unlock() }; return current }
    set { lock.lock(); current = newValue; lock.unlock() }
  }

  private lazy var context: CIContext = {
    let options: [CIContextOption: Any] = [.workingColorSpace: NSNull(), .outputColorSpace: NSNull(), .cacheIntermediates: false]
    if let device = MTLCreateSystemDefaultDevice() { return CIContext(mtlDevice: device, options: options) }
    return CIContext(options: options)
  }()

  private var pool: CVPixelBufferPool?
  private var poolSize = (0, 0)
  private var poolFormat: OSType = 0

  func capturer(_ capturer: LKRTCVideoCapturer, didCapture frame: LKRTCVideoFrame) -> LKRTCVideoFrame {
    let s = settings
    if s.isOff { return frame }
    guard let buffer = frame.buffer as? LKRTCCVPixelBuffer else { return frame }
    let pixels: CVPixelBuffer? = buffer.pixelBuffer
    guard let source = pixels else { return frame }
    let width = CVPixelBufferGetWidth(source)
    let height = CVPixelBufferGetHeight(source)
    guard let out = makeBuffer(width, height, CVPixelBufferGetPixelFormatType(source)) else { return frame }
    CVBufferPropagateAttachments(source, out)
    let input = CIImage(cvPixelBuffer: source)
    context.render(apply(s, to: input), to: out, bounds: input.extent, colorSpace: nil)
    return LKRTCVideoFrame(buffer: LKRTCCVPixelBuffer(pixelBuffer: out), rotation: frame.rotation, timeStampNs: frame.timeStampNs)
  }

  private func makeBuffer(_ width: Int, _ height: Int, _ format: OSType) -> CVPixelBuffer? {
    if pool == nil || poolSize != (width, height) || poolFormat != format {
      let attrs: [String: Any] = [
        kCVPixelBufferPixelFormatTypeKey as String: format,
        kCVPixelBufferWidthKey as String: width,
        kCVPixelBufferHeightKey as String: height,
        kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any](),
        kCVPixelBufferMetalCompatibilityKey as String: true,
      ]
      var created: CVPixelBufferPool?
      CVPixelBufferPoolCreate(nil, [kCVPixelBufferPoolMinimumBufferCountKey as String: 4] as CFDictionary, attrs as CFDictionary, &created)
      pool = created
      poolSize = (width, height)
      poolFormat = format
    }
    guard let pool else { return nil }
    var out: CVPixelBuffer?
    CVPixelBufferPoolCreatePixelBuffer(nil, pool, &out)
    return out
  }

  private func apply(_ s: FilterSettings, to input: CIImage) -> CIImage {
    let extent = input.extent
    // Radii are tuned for 720p; scale them for bigger frames.
    let k = max(min(extent.width, extent.height) / 720, 0.5)
    var img = input

    if s.smooth >= 0.01 {
      // Blur the skin, but keep the original wherever the blur changes a pixel a lot (eyes,
      // brows, lips, teeth, hair): a cheap edge-preserving blur.
      let blur = img.clampedToExtent().applyingGaussianBlur(sigma: Double(2.5 + 3 * s.smooth) * Double(k)).cropped(to: extent)
      let detail = img
        .applyingFilter("CIDifferenceBlendMode", parameters: ["inputBackgroundImage": blur])
        .applyingFilter("CIMaximumComponent")
        .applyingFilter("CIColorMatrix", parameters: [
          "inputRVector": CIVector(x: 14, y: 0, z: 0, w: 0),
          "inputGVector": CIVector(x: 0, y: 14, z: 0, w: 0),
          "inputBVector": CIVector(x: 0, y: 0, z: 14, w: 0),
          "inputBiasVector": CIVector(x: -0.1, y: -0.1, z: -0.1, w: 0),
        ])
        .applyingFilter("CIColorClamp")
        .clampedToExtent()
        .applyingGaussianBlur(sigma: 1.2 * Double(k))
        .cropped(to: extent)
      let soft = img.applyingFilter("CIDissolveTransition", parameters: ["inputTargetImage": blur, "inputTime": 0.8 * s.smooth])
      img = img.applyingFilter("CIBlendWithMask", parameters: ["inputBackgroundImage": soft, "inputMaskImage": detail])
    }

    if s.brighten >= 0.01 {
      img = img
        .applyingFilter("CIHighlightShadowAdjust", parameters: ["inputShadowAmount": 0.6 * s.brighten, "inputHighlightAmount": 1.0])
        .applyingFilter("CIExposureAdjust", parameters: ["inputEV": 0.45 * s.brighten])
    }

    if s.sharpen >= 0.01 {
      img = img.applyingFilter("CISharpenLuminance", parameters: ["inputSharpness": 0.9 * s.sharpen, "inputRadius": 1.5 * k])
    }

    switch s.look {
    case "warm": img = matrix(img, r: 1.08, g: 1.02, b: 0.9, bias: (0.02, 0.01, 0))
    case "cool": img = matrix(img, r: 0.93, g: 1.0, b: 1.08, bias: (0, 0.005, 0.02))
    case "vivid":
      img = img
        .applyingFilter("CIVibrance", parameters: ["inputAmount": 0.7])
        .applyingFilter("CIColorControls", parameters: ["inputContrast": 1.06, "inputSaturation": 1.05, "inputBrightness": 0.0])
    case "film":
      let film = img.applyingFilter("CIPhotoEffectTransfer")
      img = img
        .applyingFilter("CIDissolveTransition", parameters: ["inputTargetImage": film, "inputTime": 0.75])
        .applyingFilter("CIColorControls", parameters: ["inputContrast": 0.95, "inputSaturation": 0.95, "inputBrightness": 0.01])
    case "mono": img = img.applyingFilter("CIPhotoEffectMono")
    case "rose":
      img = matrix(img, r: 1.05, g: 0.97, b: 1.0, bias: (0.025, 0, 0.012)).applyingFilter("CIVibrance", parameters: ["inputAmount": 0.15])
    default: break
    }
    return img.cropped(to: extent)
  }

  private func matrix(_ img: CIImage, r: CGFloat, g: CGFloat, b: CGFloat, bias: (CGFloat, CGFloat, CGFloat)) -> CIImage {
    img.applyingFilter("CIColorMatrix", parameters: [
      "inputRVector": CIVector(x: r, y: 0, z: 0, w: 0),
      "inputGVector": CIVector(x: 0, y: g, z: 0, w: 0),
      "inputBVector": CIVector(x: 0, y: 0, z: b, w: 0),
      "inputAVector": CIVector(x: 0, y: 0, z: 0, w: 1),
      "inputBiasVector": CIVector(x: bias.0, y: bias.1, z: bias.2, w: 0),
    ])
  }
}
