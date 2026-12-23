import ExpoModulesCore
import livekit_react_native_webrtc

public class YapFiltersModule: Module {
  public func definition() -> ModuleDefinition {
    Name("YapFilters")

    OnCreate {
      LKRNProcessorProvider.addProcessor(YapFilterProcessor.shared, forName: "yap-filter")
    }

    Function("setFilter") { (smooth: Double, brighten: Double, sharpen: Double, look: String) in
      YapFilterProcessor.shared.settings = FilterSettings(
        smooth: CGFloat(min(max(smooth, 0), 1)),
        brighten: CGFloat(min(max(brighten, 0), 1)),
        sharpen: CGFloat(min(max(sharpen, 0), 1)),
        look: look
      )
    }
  }
}
