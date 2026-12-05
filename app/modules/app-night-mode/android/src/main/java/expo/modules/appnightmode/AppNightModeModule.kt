package expo.modules.appnightmode

import android.app.UiModeManager
import android.content.Context
import android.os.Build
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Persists the in-app light/dark choice with the OS (Android 12+), so the
 * system splash and window on the next cold start already use it. Without
 * this, the splash follows the phone's theme and a forced-dark app flashes light.
 */
class AppNightModeModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AppNightMode")

    Function("set") { mode: String ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) return@Function
      val ctx = appContext.reactContext ?: return@Function
      val uiMode = ctx.getSystemService(Context.UI_MODE_SERVICE) as? UiModeManager ?: return@Function
      uiMode.setApplicationNightMode(
        when (mode) {
          "dark" -> UiModeManager.MODE_NIGHT_YES
          "light" -> UiModeManager.MODE_NIGHT_NO
          else -> UiModeManager.MODE_NIGHT_AUTO
        }
      )
    }
  }
}
