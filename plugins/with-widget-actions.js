const { withFinalizedMod } = require("expo/config-plugins");
const fs = require("fs");
const path = require("path");
// Expo's Android widget buttons broadcast target IDs. Route our two fixed targets
// to the app even after its JS process has ended; no in-memory listener required.
module.exports = (config) =>
  withFinalizedMod(config, [
    "android",
    async (config) => {
      const pkg = config.android.package;
      const directory = path.join(
        config.modRequest.platformProjectRoot,
        "app/src/main/java",
        ...pkg.split("."),
      );
      fs.mkdirSync(directory, { recursive: true });
      fs.writeFileSync(
        path.join(directory, "TodayWidgetProvider.kt"),
        `package ${pkg}
import android.content.Context
import android.content.Intent
import android.net.Uri
import expo.modules.widgets.ExpoWidgetsAppWidgetProvider
class TodayWidgetProvider : ExpoWidgetsAppWidgetProvider("TodayWidget") {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == "expo.modules.widgets.ACTION_WIDGET_INTERACTION") {
      val target = intent.getStringExtra("expo.modules.widgets.extra.TARGET")
      val url = when (target) {
        "quick-add" -> "littleplace://editor?kind=task"
        "open-today" -> "littleplace:///"
        else -> null
      }
      if (url != null) {
        context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)).setPackage(context.packageName).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP))
        return
      }
    }
    super.onReceive(context, intent)
  }
}
`,
      );
      return config;
    },
  ]);
