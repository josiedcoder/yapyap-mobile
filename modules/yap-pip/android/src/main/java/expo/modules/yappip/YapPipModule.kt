package expo.modules.yappip

import android.app.Activity
import android.app.PictureInPictureParams
import android.content.pm.PackageManager
import android.os.Build
import android.util.Log
import android.util.Rational
import androidx.fragment.app.Fragment
import androidx.fragment.app.FragmentActivity
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.lang.ref.WeakReference

// Picture in picture for a live on Android: the whole window shrinks into a small one when
// the app goes to the background (Android 12+ enters it by itself). JS hears when it starts
// and stops, and shows only the video meanwhile. iOS uses the video views' own PiP.

class PipWatcher() : Fragment() {
  var onChange: WeakReference<(Boolean) -> Unit>? = null

  override fun onPictureInPictureModeChanged(isInPictureInPictureMode: Boolean) {
    super.onPictureInPictureModeChanged(isInPictureInPictureMode)
    onChange?.get()?.invoke(isInPictureInPictureMode)
  }
}

class YapPipModule : Module() {
  private val tag = "YapPipWatcher"
  private val listener: (Boolean) -> Unit = { active -> sendEvent("onChange", mapOf("active" to active)) }

  private fun supported(activity: Activity) =
    Build.VERSION.SDK_INT >= Build.VERSION_CODES.O &&
      activity.packageManager.hasSystemFeature(PackageManager.FEATURE_PICTURE_IN_PICTURE)

  private fun params(enabled: Boolean, width: Int, height: Int): PictureInPictureParams? {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return null
    val builder = PictureInPictureParams.Builder()
    val ratio = Rational(width, height)
    // Outside these limits Android throws.
    if (ratio.toFloat() in 0.41841..2.39) builder.setAspectRatio(ratio)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      try {
        builder.setAutoEnterEnabled(enabled)
        builder.setSeamlessResizeEnabled(false)
      } catch (e: NoSuchMethodError) {
        Log.w("YapPip", "auto-enter PiP is missing on this device", e)
      }
    }
    return builder.build()
  }

  private fun watch(activity: Activity) {
    val fa = activity as? FragmentActivity ?: return
    val fm = fa.supportFragmentManager
    val existing = fm.findFragmentByTag(tag) as? PipWatcher
    if (existing != null) {
      existing.onChange = WeakReference(listener)
      return
    }
    fm.beginTransaction().add(PipWatcher().also { it.onChange = WeakReference(listener) }, tag).commitAllowingStateLoss()
  }

  override fun definition() = ModuleDefinition {
    Name("YapPip")
    Events("onChange")

    /** Turns auto-enter on while a live is open, and off when it closes. */
    Function("setAutoEnter") { enabled: Boolean, width: Int, height: Int ->
      val activity = appContext.currentActivity ?: return@Function false
      if (!supported(activity)) return@Function false
      activity.runOnUiThread {
        try {
          watch(activity)
          params(enabled, width, height)?.let { activity.setPictureInPictureParams(it) }
        } catch (e: IllegalStateException) {
          // The activity doesn't declare supportsPictureInPicture.
          Log.e("YapPip", "picture in picture isn't set up for this activity", e)
        }
      }
      true
    }

    /** Older Androids can't enter by themselves: JS calls this when the app is leaving. */
    Function("enter") { width: Int, height: Int ->
      val activity = appContext.currentActivity ?: return@Function false
      if (!supported(activity)) return@Function false
      activity.runOnUiThread {
        try {
          watch(activity)
          params(true, width, height)?.let { activity.enterPictureInPictureMode(it) }
        } catch (e: IllegalStateException) {
          Log.e("YapPip", "couldn't enter picture in picture", e)
        }
      }
      true
    }

    Function("isActive") {
      val activity = appContext.currentActivity ?: return@Function false
      Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && activity.isInPictureInPictureMode
    }
  }
}
