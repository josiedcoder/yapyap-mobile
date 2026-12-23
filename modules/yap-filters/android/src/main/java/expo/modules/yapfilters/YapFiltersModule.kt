package expo.modules.yapfilters

import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import io.livekit.reactnative.webrtc.videoEffects.ProcessorProvider

// Registers the camera filter with LiveKit's WebRTC video effects as "yap-filter"; JS turns
// it on for its camera track and sends the settings here.
class YapFiltersModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("YapFilters")

    OnCreate {
      ProcessorProvider.addProcessor("yap-filter") { YapFilterProcessor() }
    }

    Function("setFilter") { smooth: Double, brighten: Double, sharpen: Double, look: String ->
      YapFilterProcessor.settings = YapFilterProcessor.Settings(
        smooth.coerceIn(0.0, 1.0).toFloat(),
        brighten.coerceIn(0.0, 1.0).toFloat(),
        sharpen.coerceIn(0.0, 1.0).toFloat(),
        look,
      )
    }
  }
}
