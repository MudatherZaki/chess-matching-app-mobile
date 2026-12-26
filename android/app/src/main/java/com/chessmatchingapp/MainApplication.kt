package com.chessmatchingapp

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import com.facebook.react.PackageList
import com.facebook.react.ReactApplication
import com.facebook.react.ReactHost
import com.facebook.react.ReactNativeHost
import com.facebook.react.ReactPackage
import com.facebook.react.defaults.DefaultNewArchitectureEntryPoint.load
import com.facebook.react.defaults.DefaultReactHost.getDefaultReactHost
import com.facebook.react.defaults.DefaultReactNativeHost
import com.facebook.react.flipper.ReactNativeFlipper
import com.facebook.react.modules.i18nmanager.I18nUtil
import com.facebook.soloader.SoLoader

class MainApplication : Application(), ReactApplication {

  override val reactNativeHost: ReactNativeHost =
      object : DefaultReactNativeHost(this) {
        override fun getPackages(): List<ReactPackage> {
          // Packages that cannot be autolinked yet can be added manually here, for example:
          // packages.add(new MyReactNativePackage());
          return PackageList(this).packages
        }

        override fun getJSMainModuleName(): String = "index"

        override fun getUseDeveloperSupport(): Boolean = BuildConfig.DEBUG

        override val isNewArchEnabled: Boolean = BuildConfig.IS_NEW_ARCHITECTURE_ENABLED
        override val isHermesEnabled: Boolean = BuildConfig.IS_HERMES_ENABLED
      }

  override val reactHost: ReactHost
    get() = getDefaultReactHost(this.applicationContext, reactNativeHost)

  override fun onCreate() {
    super.onCreate()
    SoLoader.init(this, false)
    // The UI is English-only, so keep it left-to-right even on RTL devices (e.g. Arabic);
    // otherwise React Native mirrors every row and swaps left/right offsets
    I18nUtil.getInstance().allowRTL(this, false)
    I18nUtil.getInstance().forceRTL(this, false)
    if (BuildConfig.IS_NEW_ARCHITECTURE_ENABLED) {
      // If you opted-in for the New Architecture, we load the native entry point for this app.
      load()
    }
    ReactNativeFlipper.initializeFlipper(this, reactNativeHost.reactInstanceManager)
    createNotificationChannels()
  }

  /**
   * One channel per kind of push, so people can mute chat in the phone's
   * settings and keep requests. The ids match PushChannels on the server.
   */
  private fun createNotificationChannels() {
    if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
    val manager = getSystemService(NotificationManager::class.java) ?: return
    manager.createNotificationChannels(
        listOf(
            NotificationChannel(
                    "quick_match",
                    getString(R.string.channel_quick_match),
                    NotificationManager.IMPORTANCE_HIGH)
                .apply { description = getString(R.string.channel_quick_match_description) },
            NotificationChannel(
                    "gatherings",
                    getString(R.string.channel_gatherings),
                    NotificationManager.IMPORTANCE_HIGH)
                .apply { description = getString(R.string.channel_gatherings_description) },
            NotificationChannel(
                    "chat", getString(R.string.channel_chat), NotificationManager.IMPORTANCE_DEFAULT)
                .apply { description = getString(R.string.channel_chat_description) }))
  }
}
