package expo.modules.apprestart

import android.content.Context
import android.content.Intent
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/**
 * Cold-restarts the app process. A JS-only reload (`reloadAppAsync`) keeps the
 * native side (react-native-screens, window, I18nUtil) from the old layout
 * direction, so after an RTL/LTR switch push animations run the wrong way until
 * the user kills the app. Returns false when there is no activity to relaunch
 * (headless widget task); the caller then falls back to a JS reload.
 */
class AppRestartModule : Module() {
  override fun definition() = ModuleDefinition {
    Name("AppRestart")

    Function("restart") {
      val activity = appContext.currentActivity ?: return@Function false
      val launch = activity.packageManager.getLaunchIntentForPackage(activity.packageName)
        ?.component ?: return@Function false
      // I18nManager.forceRTL saves with apply() (async); exit(0) would drop it.
      // commit() writes the pending in-memory state before we kill the process.
      activity
        .getSharedPreferences("com.facebook.react.modules.i18nmanager.I18nUtil", Context.MODE_PRIVATE)
        .edit()
        .commit()
      activity.startActivity(Intent.makeRestartActivityTask(launch))
      Runtime.getRuntime().exit(0)
      true
    }
  }
}
