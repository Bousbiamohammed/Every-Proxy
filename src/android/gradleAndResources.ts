import type { GeneratedFile, ProjectConfig } from '../types/project';

function packageToPath(pkg: string): string {
  return pkg.replace(/\./g, '/');
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, "\\'");
}

export function generateGradleAndResources(config: ProjectConfig): GeneratedFile[] {
  const safeAppName = config.appName.trim() || 'ProxyRelay';
  const safeXmlAppName = escapeXml(safeAppName);
  const pkg = config.packageName.trim() || 'com.proxyrelay.app';
  const pkgPath = packageToPath(pkg);

  const files: GeneratedFile[] = [
    {
      path: '.gitignore',
      language: 'properties',
      category: 'gradle',
      description: 'Standard Android Studio ignore rules.',
      content: `*.iml
.gradle
/local.properties
/.idea/
.DS_Store
/build
/app/build
/captures
.externalNativeBuild
.cxx
local.properties
*.keystore
*.jks
`,
    },
    {
      path: 'settings.gradle.kts',
      language: 'gradle',
      category: 'gradle',
      description: 'Root Gradle settings and repository declarations.',
      content: `pluginManagement {
    repositories {
        google {
            content {
                includeGroupByRegex("com\\\\.android.*")
                includeGroupByRegex("com\\\\.google.*")
                includeGroupByRegex("androidx.*")
            }
        }
        mavenCentral()
        gradlePluginPortal()
    }
}

dependencyResolutionManagement {
    repositoriesMode.set(RepositoriesMode.FAIL_ON_PROJECT_REPOS)
    repositories {
        google()
        mavenCentral()
    }
}

rootProject.name = "${safeAppName.replace(/[^a-zA-Z0-9_-]/g, '') || 'ProxyRelay'}"
include(":app")
`,
    },
    {
      path: 'build.gradle.kts',
      language: 'gradle',
      category: 'gradle',
      description: 'Top-level Gradle plugin aliases.',
      content: `plugins {
    alias(libs.plugins.android.application) apply false
    alias(libs.plugins.kotlin.android) apply false
}
`,
    },
    {
      path: 'gradle.properties',
      language: 'properties',
      category: 'gradle',
      description: 'JVM memory, AndroidX, and Kotlin style configuration.',
      content: `org.gradle.jvmargs=-Xmx2048m -Dfile.encoding=UTF-8
org.gradle.parallel=true
org.gradle.caching=true
android.useAndroidX=true
android.nonTransitiveRClass=true
kotlin.code.style=official
`,
    },
    {
      path: 'gradle/libs.versions.toml',
      language: 'properties',
      category: 'gradle',
      description: 'Version catalog targeting Android 15 (compileSdk 35) and Material Components.',
      content: `[versions]
agp = "8.7.3"
kotlin = "2.0.21"
coreKtx = "1.15.0"
coreSplashscreen = "1.0.1"
appcompat = "1.7.0"
material = "1.12.0"
constraintlayout = "2.2.0"
viewpager2 = "1.1.0"
recyclerview = "1.3.2"
lifecycle = "2.8.7"
coroutines = "1.9.0"
zxingCore = "3.5.3"
junit = "4.13.2"
androidxJunit = "1.2.1"
espressoCore = "3.6.1"

[libraries]
androidx-core-ktx = { group = "androidx.core", name = "core-ktx", version.ref = "coreKtx" }
androidx-core-splashscreen = { group = "androidx.core", name = "core-splashscreen", version.ref = "coreSplashscreen" }
androidx-appcompat = { group = "androidx.appcompat", name = "appcompat", version.ref = "appcompat" }
material = { group = "com.google.android.material", name = "material", version.ref = "material" }
androidx-constraintlayout = { group = "androidx.constraintlayout", name = "constraintlayout", version.ref = "constraintlayout" }
androidx-viewpager2 = { group = "androidx.viewpager2", name = "viewpager2", version.ref = "viewpager2" }
androidx-recyclerview = { group = "androidx.recyclerview", name = "recyclerview", version.ref = "recyclerview" }
androidx-lifecycle-runtime-ktx = { group = "androidx.lifecycle", name = "lifecycle-runtime-ktx", version.ref = "lifecycle" }
kotlinx-coroutines-android = { group = "org.jetbrains.kotlinx", name = "kotlinx-coroutines-android", version.ref = "coroutines" }
zxing-core = { group = "com.google.zxing", name = "core", version.ref = "zxingCore" }
junit = { group = "junit", name = "junit", version.ref = "junit" }
androidx-junit = { group = "androidx.test.ext", name = "junit", version.ref = "androidxJunit" }
androidx-espresso-core = { group = "androidx.test.espresso", name = "espresso-core", version.ref = "espressoCore" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
`,
    },
    {
      path: 'gradle/wrapper/gradle-wrapper.properties',
      language: 'properties',
      category: 'gradle',
      description: 'Gradle 8.9 wrapper distribution required by AGP 8.7.3.',
      content: `distributionBase=GRADLE_USER_HOME
distributionPath=wrapper/dists
distributionUrl=https\\://services.gradle.org/distributions/gradle-8.9-bin.zip
networkTimeout=10000
validateDistributionUrl=true
zipStoreBase=GRADLE_USER_HOME
zipStorePath=wrapper/dists
`,
    },
    {
      path: 'app/build.gradle.kts',
      language: 'gradle',
      category: 'gradle',
      description: `App module Gradle configuration (minSdk ${config.minSdk}, targetSdk ${config.targetSdk}, ViewBinding).`,
      content: `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
}

android {
    namespace = "${pkg}"
    compileSdk = ${config.targetSdk}

    defaultConfig {
        applicationId = "${pkg}"
        minSdk = ${config.minSdk}
        targetSdk = ${config.targetSdk}
        versionCode = 1
        versionName = "1.0.0"

        testInstrumentationRunner = "androidx.test.runner.AndroidJUnitRunner"
    }

    buildTypes {
        release {
            isMinifyEnabled = false
            proguardFiles(
                getDefaultProguardFile("proguard-android-optimize.txt"),
                "proguard-rules.pro"
            )
        }
    }

    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }

    kotlinOptions {
        jvmTarget = "17"
    }

    buildFeatures {
        viewBinding = true
        buildConfig = true
    }

    packaging {
        resources {
            excludes += "/META-INF/{AL2.0,LGPL2.1}"
        }
    }
}

dependencies {
    implementation(libs.androidx.core.ktx)
    implementation(libs.androidx.core.splashscreen)
    implementation(libs.androidx.appcompat)
    implementation(libs.material)
    implementation(libs.androidx.constraintlayout)
    implementation(libs.androidx.viewpager2)
    implementation(libs.androidx.recyclerview)
    implementation(libs.androidx.lifecycle.runtime.ktx)
    implementation(libs.kotlinx.coroutines.android)
    implementation(libs.zxing.core)

    testImplementation(libs.junit)
    androidTestImplementation(libs.androidx.junit)
    androidTestImplementation(libs.androidx.espresso.core)
}
`,
    },
    {
      path: 'app/proguard-rules.pro',
      language: 'proguard',
      category: 'gradle',
      description: 'Keep rules for release builds.',
      content: `# Keep Kotlin coroutine stack traces readable
-keepattributes SourceFile,LineNumberTable
-keep class ${pkg}.model.** { *; }
`,
    },
    {
      path: 'app/src/main/AndroidManifest.xml',
      language: 'xml',
      category: 'manifest',
      description: 'Manifest declaring all required background survivability permissions, specialUse foreground service, OEM setup activity, and BOOT_COMPLETED receiver.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:tools="http://schemas.android.com/tools">

    <!-- Network & interface discovery -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />

    <!-- Local network permissions (Android 14+ / future enforcement) -->
    <uses-permission android:name="android.permission.ACCESS_LOCAL_NETWORK" />
    <uses-permission android:name="android.permission.USE_LOOPBACK_INTERFACE" />
    <uses-permission
        android:name="android.permission.NEARBY_WIFI_DEVICES"
        android:usesPermissionFlags="neverForLocation"
        tools:targetApi="33" />

    <!-- Foreground service (Android 14/15 specialUse avoids dataSync 6h/day limit) -->
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
    <uses-permission android:name="android.permission.FOREGROUND_SERVICE_SPECIAL_USE" />

    <!-- Background survivability, wake lock, notifications, battery exemption & boot -->
    <uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
    <uses-permission android:name="android.permission.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS" />
    <uses-permission android:name="android.permission.RECEIVE_BOOT_COMPLETED" />
    <uses-permission android:name="android.permission.WAKE_LOCK" />

    <application
        android:name=".ProxyRelayApp"
        android:allowBackup="false"
        android:dataExtractionRules="@xml/data_extraction_rules"
        android:fullBackupContent="false"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher_round"
        android:label="@string/app_name"
        android:supportsRtl="true"
        android:theme="@style/Theme.ProxyRelay"
        android:usesCleartextTraffic="true"
        tools:targetApi="35">

        <activity
            android:name=".ui.MainActivity"
            android:exported="true"
            android:theme="@style/Theme.ProxyRelay.Starting"
            android:windowSoftInputMode="adjustResize">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>

        <activity
            android:name=".ui.SetupChecklistActivity"
            android:exported="false"
            android:label="@string/checklist_title"
            android:parentActivityName=".ui.MainActivity" />

        <activity
            android:name=".ui.OemSetupActivity"
            android:exported="false"
            android:label="@string/oem_setup_title"
            android:parentActivityName=".ui.MainActivity" />

        <service
            android:name=".service.ProxyForegroundService"
            android:enabled="true"
            android:exported="false"
            android:foregroundServiceType="specialUse">
            <property
                android:name="android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE"
                android:value="local network proxy server" />
        </service>

        <receiver
            android:name=".receiver.BootCompletedReceiver"
            android:enabled="true"
            android:exported="true"
            android:permission="android.permission.RECEIVE_BOOT_COMPLETED">
            <intent-filter>
                <action android:name="android.intent.action.BOOT_COMPLETED" />
            </intent-filter>
        </receiver>

    </application>

</manifest>
`,
    },
    {
      path: 'app/src/main/res/xml/data_extraction_rules.xml',
      language: 'xml',
      category: 'resources',
      description: 'Disable cloud backup of proxy credentials.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<data-extraction-rules>
    <cloud-backup>
        <exclude domain="sharedpref" path="." />
    </cloud-backup>
    <device-transfer>
        <exclude domain="sharedpref" path="." />
    </device-transfer>
</data-extraction-rules>
`,
    },
    {
      path: 'app/src/main/res/values/colors.xml',
      language: 'xml',
      category: 'resources',
      description: 'Light palette tokens for Material 3 DayNight theme.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="brand_primary">#00C5D8</color>
    <color name="brand_on_primary">#FFFFFF</color>
    <color name="brand_primary_container">#E0F9FC</color>
    <color name="brand_on_primary_container">#004E56</color>

    <color name="brand_accent">#4338CA</color>
    <color name="brand_on_accent">#FFFFFF</color>
    <color name="brand_accent_container">#E0E7FF</color>
    <color name="brand_on_accent_container">#1E1B4B</color>

    <color name="ic_launcher_background">#00C5D8</color>
    <color name="splash_background">#00C5D8</color>

    <color name="surface_bg">#F7F8FA</color>
    <color name="surface_card">#FFFFFF</color>
    <color name="surface_muted">#F1F5F9</color>
    <color name="surface_stroke">#E2E8F0</color>
    <color name="surface_warn_bg">#FFFBEB</color>
    <color name="surface_warn_stroke">#FDE68A</color>
    <color name="surface_ok_bg">#F0FDF4</color>
    <color name="surface_ok_stroke">#BBF7D0</color>
    <color name="surface_err_bg">#FEF2F2</color>
    <color name="surface_err_stroke">#FECACA</color>

    <color name="text_primary">#0F172A</color>
    <color name="text_secondary">#475569</color>
    <color name="text_tertiary">#64748B</color>

    <color name="status_running">#15803D</color>
    <color name="status_stopped">#64748B</color>
    <color name="status_warn">#B45309</color>
    <color name="status_error">#B91C1C</color>

    <color name="spark_sent">#00C5D8</color>
    <color name="spark_recv">#4338CA</color>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values-night/colors.xml',
      language: 'xml',
      category: 'resources',
      description: 'Dark mode color overrides pairing #00C5D8 primary with accessible #818CF8 Indigo accent.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <color name="brand_primary">#00C5D8</color>
    <color name="brand_on_primary">#FFFFFF</color>
    <color name="brand_primary_container">#004E56</color>
    <color name="brand_on_primary_container">#E0F9FC</color>

    <color name="brand_accent">#818CF8</color>
    <color name="brand_on_accent">#1E1B4B</color>
    <color name="brand_accent_container">#312E81</color>
    <color name="brand_on_accent_container">#E0E7FF</color>

    <color name="ic_launcher_background">#00C5D8</color>
    <color name="splash_background">#00C5D8</color>

    <color name="surface_bg">#0B1120</color>
    <color name="surface_card">#111827</color>
    <color name="surface_muted">#1E293B</color>
    <color name="surface_stroke">#273449</color>
    <color name="surface_warn_bg">#29200A</color>
    <color name="surface_warn_stroke">#713F12</color>
    <color name="surface_ok_bg">#052E16</color>
    <color name="surface_ok_stroke">#166534</color>
    <color name="surface_err_bg">#450A0A</color>
    <color name="surface_err_stroke">#991B1B</color>

    <color name="text_primary">#F8FAFC</color>
    <color name="text_secondary">#CBD5E1</color>
    <color name="text_tertiary">#94A3B8</color>

    <color name="status_running">#4ADE80</color>
    <color name="status_stopped">#94A3B8</color>
    <color name="status_warn">#FBBF24</color>
    <color name="status_error">#F87171</color>

    <color name="spark_sent">#00C5D8</color>
    <color name="spark_recv">#818CF8</color>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/themes.xml',
      language: 'xml',
      category: 'resources',
      description: 'Material 3 DayNight theme (#00C5D8 primary, #4338CA accent) and SplashScreen API starting theme with pre-12 fallback.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.ProxyRelay" parent="Theme.Material3.DayNight.NoActionBar">
        <item name="colorPrimary">@color/brand_primary</item>
        <item name="colorOnPrimary">@color/brand_on_primary</item>
        <item name="colorPrimaryContainer">@color/brand_primary_container</item>
        <item name="colorOnPrimaryContainer">@color/brand_on_primary_container</item>
        <item name="colorSecondary">@color/brand_accent</item>
        <item name="colorOnSecondary">@color/brand_on_accent</item>
        <item name="colorSecondaryContainer">@color/brand_accent_container</item>
        <item name="colorOnSecondaryContainer">@color/brand_on_accent_container</item>
        <item name="android:windowBackground">@color/surface_bg</item>
        <item name="android:statusBarColor">@color/surface_card</item>
        <item name="android:navigationBarColor">@color/surface_card</item>
        <item name="android:windowLightStatusBar">true</item>
        <item name="colorSurface">@color/surface_card</item>
        <item name="colorOnSurface">@color/text_primary</item>
        <item name="colorOutline">@color/surface_stroke</item>
    </style>

    <style name="Theme.ProxyRelay.Starting" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">@color/splash_background</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/ic_splash_logo</item>
        <item name="postSplashScreenTheme">@style/Theme.ProxyRelay</item>
        <item name="android:windowBackground">@drawable/splash_background_legacy</item>
        <item name="android:statusBarColor">@color/splash_background</item>
        <item name="android:navigationBarColor">@color/splash_background</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>

    <style name="Widget.ProxyRelay.Card" parent="Widget.Material3.CardView.Outlined">
        <item name="cardBackgroundColor">@color/surface_card</item>
        <item name="strokeColor">@color/surface_stroke</item>
        <item name="strokeWidth">1dp</item>
        <item name="cardCornerRadius">14dp</item>
        <item name="cardElevation">0dp</item>
    </style>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values-night/themes.xml',
      language: 'xml',
      category: 'resources',
      description: 'Dark theme status bar adjustment with #00C5D8 primary, #818CF8 accent, and matching SplashScreen theme.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.ProxyRelay" parent="Theme.Material3.DayNight.NoActionBar">
        <item name="colorPrimary">@color/brand_primary</item>
        <item name="colorOnPrimary">@color/brand_on_primary</item>
        <item name="colorPrimaryContainer">@color/brand_primary_container</item>
        <item name="colorOnPrimaryContainer">@color/brand_on_primary_container</item>
        <item name="colorSecondary">@color/brand_accent</item>
        <item name="colorOnSecondary">@color/brand_on_accent</item>
        <item name="colorSecondaryContainer">@color/brand_accent_container</item>
        <item name="colorOnSecondaryContainer">@color/brand_on_accent_container</item>
        <item name="android:windowBackground">@color/surface_bg</item>
        <item name="android:statusBarColor">@color/surface_card</item>
        <item name="android:navigationBarColor">@color/surface_card</item>
        <item name="android:windowLightStatusBar">false</item>
        <item name="colorSurface">@color/surface_card</item>
        <item name="colorOnSurface">@color/text_primary</item>
        <item name="colorOutline">@color/surface_stroke</item>
    </style>

    <style name="Theme.ProxyRelay.Starting" parent="Theme.SplashScreen">
        <item name="windowSplashScreenBackground">@color/splash_background</item>
        <item name="windowSplashScreenAnimatedIcon">@drawable/ic_splash_logo</item>
        <item name="postSplashScreenTheme">@style/Theme.ProxyRelay</item>
        <item name="android:windowBackground">@drawable/splash_background_legacy</item>
        <item name="android:statusBarColor">@color/splash_background</item>
        <item name="android:navigationBarColor">@color/splash_background</item>
        <item name="android:windowLightStatusBar">false</item>
    </style>
</resources>
`,
    },
    {
      path: 'app/src/main/res/values/strings.xml',
      language: 'xml',
      category: 'resources',
      description: 'All user-facing strings, tab titles, OEM setup text, and notification labels.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <string name="app_name">${safeXmlAppName}</string>
    <string name="tab_server">Server</string>
    <string name="tab_client">Client</string>

    <string name="http_proxy_title">HTTP / HTTPS Proxy</string>
    <string name="socks_proxy_title">SOCKS5 / SOCKS4 Proxy</string>
    <string name="pac_server_title">PAC Auto-Config Server</string>

    <string name="label_port">Port</string>
    <string name="label_username">Username</string>
    <string name="label_password">Password</string>
    <string name="label_require_auth">Require authentication</string>
    <string name="label_start_on_boot">Restart servers on device boot</string>

    <string name="battery_card_title">Battery optimisation is active</string>
    <string name="battery_card_body">Android Doze can suspend sockets when the screen turns off. Exempt ${safeXmlAppName} so proxy connections stay alive.</string>
    <string name="action_battery_opt">Disable battery optimisation</string>
    <string name="action_oem_guide">Background &amp; Autostart guide</string>
    <string name="action_refresh">Refresh</string>
    <string name="action_copy">Copy</string>
    <string name="action_clear">Clear</string>
    <string name="action_stop_all">Stop</string>
    <string name="action_run_test">Test Upstream Proxy</string>
    <string name="action_restart_servers">Restart saved servers</string>

    <string name="oem_setup_title">Keep Proxy Alive in Background</string>
    <string name="oem_open_settings">Open device background settings</string>
    <string name="oem_continue">Continue to app</string>

    <string name="checklist_title">Setup Checklist</string>
    <string name="checklist_open_btn">Setup checklist</string>
    <string name="checklist_status_ready">Ready</string>
    <string name="checklist_status_blocked">Blocked</string>
    <string name="checklist_battery_title">1. Battery (Unrestricted)</string>
    <string name="checklist_battery_btn">Open battery settings</string>
    <string name="checklist_notif_title">2. Notifications</string>
    <string name="checklist_notif_btn_request">Allow notifications</string>
    <string name="checklist_notif_btn_settings">Open notification settings</string>
    <string name="checklist_localnet_title">3. Local network permissions</string>
    <string name="checklist_localnet_btn">Grant local network permissions</string>
    <string name="checklist_vpn_title">4. VPN LAN / local network access</string>
    <string name="checklist_vpn_confirm">I allowed local network / LAN traffic in my VPN app</string>
    <string name="checklist_vpn_btn">Open VPN settings</string>

    <string name="section_proxy_details">Proxy Details</string>
    <string name="section_egress_path">Egress Path</string>
    <string name="section_self_test">Built-in Self-Test</string>
    <string name="action_run_self_test">Run self-test</string>
    <string name="section_ip_addresses">IP Addresses</string>
    <string name="section_client_setup">Client Setup</string>
    <string name="setup_mode_automatic">Automatic</string>
    <string name="setup_mode_manual">Manual</string>
    <string name="setup_windows_hint">On Windows: Settings, Network &amp; Internet, Proxy, Use setup script.</string>
    <string name="action_qr">QR</string>
    <string name="section_pac_urls">PAC URLs</string>
    <string name="section_traffic">Live Traffic</string>
    <string name="section_connections">Connections</string>
    <string name="section_session_log">Session Log</string>
    <string name="speed_tip_title">Hotspot &amp; VPN Speed Tip</string>
    <string name="speed_tip_body">On a hotspot, 5 GHz gives far more throughput than 2.4 GHz. If speeds are still low, the VPN tunnel itself is often the real bottleneck.</string>

    <string name="notification_channel_name">Proxy Server Status</string>
    <string name="notification_channel_desc">Shows active local proxy IP, ports, and a quick stop action.</string>
    <string name="notification_title">${safeXmlAppName} is running</string>
    <string name="status_stopped">Stopped</string>
    <string name="status_running">Running</string>

    <string name="edit_ip_address">IP Address</string>
    <string name="edit_power_save">Power save</string>
    <string name="edit_power_save_hint">Stop when the selected IP disappears and restart when it returns.</string>
    <string name="edit_auto_start">Auto start</string>
    <string name="edit_auto_start_hint">Start this server automatically on device boot.</string>
    <string name="edit_broadcast_hostname">Broadcast hostname (mDNS)</string>
    <string name="edit_broadcast_hostname_hint">Advertise over mDNS via NsdManager (e.g. every-proxy.local).</string>
    <string name="edit_hostname_label">Hostname</string>
    <string name="edit_basic_auth">Basic authentication</string>
    <string name="edit_test_connection">Test connection</string>
    <string name="action_cancel">Cancel</string>
    <string name="action_save">Save</string>
    <string name="tap_to_edit_hint">Tap card to edit IP, Power save, Auto start, mDNS &amp; auth</string>
</resources>
`,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
      language: 'xml',
      category: 'resources',
      description: 'Adaptive launcher icon with solid #00C5D8 background, safe-zone white mark foreground, and Android 13+ monochrome layer.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`,
    },
    {
      path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher_round.xml',
      language: 'xml',
      category: 'resources',
      description: 'Round adaptive launcher icon sharing the exact same background, foreground, and monochrome layers.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@color/ic_launcher_background" />
    <foreground android:drawable="@drawable/ic_launcher_foreground" />
    <monochrome android:drawable="@drawable/ic_launcher_monochrome" />
</adaptive-icon>
`,
    },
    {
      path: 'app/src/main/res/drawable/splash_background_legacy.xml',
      language: 'xml',
      category: 'resources',
      description: 'Pre-Android 12 launch windowBackground with solid #00C5D8 and centered ProxyRelay mark to prevent any white flash.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<layer-list xmlns:android="http://schemas.android.com/apk/res/android">
    <item android:drawable="@color/splash_background" />
    <item
        android:width="192dp"
        android:height="192dp"
        android:drawable="@drawable/ic_splash_logo"
        android:gravity="center" />
</layer-list>
`,
    },
    {
      path: 'app/src/main/res/layout/activity_main.xml',
      language: 'xml',
      category: 'layout',
      description: 'Main single-screen layout with MaterialToolbar displaying the ProxyRelay brand mark next to the title, two-tab TabLayout (Server / Client), and ViewPager2.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<androidx.coordinatorlayout.widget.CoordinatorLayout xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/surface_bg">

    <com.google.android.material.appbar.AppBarLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:background="@color/surface_card"
        app:elevation="0dp">

        <com.google.android.material.appbar.MaterialToolbar
            android:id="@+id/toolbar"
            android:layout_width="match_parent"
            android:layout_height="?attr/actionBarSize"
            app:contentInsetStart="16dp"
            app:contentInsetEnd="16dp">

            <LinearLayout
                android:layout_width="wrap_content"
                android:layout_height="wrap_content"
                android:gravity="center_vertical"
                android:orientation="horizontal">

                <ImageView
                    android:id="@+id/imgToolbarMark"
                    android:layout_width="28dp"
                    android:layout_height="28dp"
                    android:contentDescription="@string/app_name"
                    android:scaleType="fitCenter"
                    android:src="@drawable/ic_brand_mark" />

                <TextView
                    android:id="@+id/txtToolbarTitle"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginStart="10dp"
                    android:text="@string/app_name"
                    android:textColor="@color/text_primary"
                    android:textSize="18sp"
                    android:textStyle="bold" />
            </LinearLayout>
        </com.google.android.material.appbar.MaterialToolbar>

        <com.google.android.material.tabs.TabLayout
            android:id="@+id/tabLayout"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:background="@color/surface_card"
            app:tabIndicatorColor="@color/brand_accent"
            app:tabIndicatorFullWidth="false"
            app:tabSelectedTextColor="@color/brand_accent"
            app:tabTextColor="@color/text_secondary" />

        <View
            android:layout_width="match_parent"
            android:layout_height="1dp"
            android:background="@color/surface_stroke" />

    </com.google.android.material.appbar.AppBarLayout>

    <androidx.viewpager2.widget.ViewPager2
        android:id="@+id/viewPager"
        android:layout_width="match_parent"
        android:layout_height="match_parent"
        app:layout_behavior="@string/appbar_scrolling_view_behavior" />

</androidx.coordinatorlayout.widget.CoordinatorLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/activity_oem_setup.xml',
      language: 'xml',
      category: 'layout',
      description: 'First-run screen guiding users through Autostart and No Restrictions battery settings for Xiaomi HyperOS, Samsung, Huawei, Oppo, and Vivo.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<androidx.core.widget.NestedScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/surface_bg"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="20dp">

        <TextView
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:text="@string/oem_setup_title"
            android:textColor="@color/text_primary"
            android:textSize="22sp"
            android:textStyle="bold" />

        <TextView
            android:id="@+id/txtDetectedOem"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:textColor="@color/text_secondary"
            android:textSize="13sp" />

        <com.google.android.material.button.MaterialButton
            android:id="@+id/btnOpenOemSettings"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:text="@string/oem_open_settings"
            android:visibility="gone" />

        <!-- 1. Xiaomi / Redmi / POCO HyperOS (first) -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="1. Xiaomi / Redmi / POCO (HyperOS &amp; MIUI)"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="4dp"
                    android:text="• Open Settings → Apps → Background autostart → turn ON for this app.\n• Open Settings → Apps → Manage apps → this app → Battery saver → select No restrictions.\n• Lock the app in Recents so HyperOS does not swipe-kill the foreground service."
                    android:textColor="@color/text_secondary"
                    android:textSize="13sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 2. Samsung -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="2. Samsung (One UI)"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="4dp"
                    android:text="• Settings → Apps → this app → Battery → select Unrestricted.\n• Settings → Device care → Battery → Background usage limits → add this app to Never auto sleeping apps."
                    android:textColor="@color/text_secondary"
                    android:textSize="13sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 3. Huawei -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="3. Huawei (EMUI)"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="4dp"
                    android:text="• Settings → Battery → App launch → disable Manage automatically for this app.\n• Enable Auto-launch, Secondary launch, and Run in background."
                    android:textColor="@color/text_secondary"
                    android:textSize="13sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 4. Oppo -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="4. Oppo (ColorOS)"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="4dp"
                    android:text="• Settings → Apps → App management → this app → Battery usage.\n• Turn ON Allow background activity and Allow auto-launch."
                    android:textColor="@color/text_secondary"
                    android:textSize="13sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 5. Vivo -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="5. Vivo (Funtouch OS / OriginOS)"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="4dp"
                    android:text="• Settings → Battery → Background power consumption management → select Unrestricted / High background power usage.\n• In iManager → App Manager → Autostart, enable this app."
                    android:textColor="@color/text_secondary"
                    android:textSize="13sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <com.google.android.material.button.MaterialButton
            android:id="@+id/btnContinue"
            style="@style/Widget.Material3.Button.OutlinedButton"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="20dp"
            android:layout_marginBottom="16dp"
            android:text="@string/oem_continue" />

    </LinearLayout>
</androidx.core.widget.NestedScrollView>
`,
    },
    {
      path: 'app/src/main/res/layout/activity_setup_checklist.xml',
      language: 'xml',
      category: 'layout',
      description: 'Live green/red 4-item Setup Checklist layout covering Battery/Autostart, Notifications, Android 14+ local network permissions, and VPN LAN access.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<androidx.core.widget.NestedScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@color/surface_bg"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="16dp">

        <com.google.android.material.appbar.MaterialToolbar
            android:id="@+id/toolbarChecklist"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:paddingHorizontal="0dp"
            app:navigationIcon="?attr/homeAsUpIndicator"
            app:title="@string/checklist_title"
            app:titleTextColor="@color/text_primary" />

        <TextView
            android:id="@+id/txtChecklistSummary"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="4dp"
            android:layout_marginBottom="14dp"
            android:text="Check all four items below so hotspot devices can stay connected."
            android:textColor="@color/text_secondary"
            android:textSize="13sp" />

        <!-- 1. Battery -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardCheckBattery"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            app:cardCornerRadius="14dp"
            app:cardElevation="0dp"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/checklist_battery_title"
                        android:textColor="@color/text_primary"
                        android:textSize="14sp"
                        android:textStyle="bold" />

                    <TextView
                        android:id="@+id/txtStatusBattery"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <TextView
                    android:id="@+id/txtDetailBattery"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="3dp"
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnFixBattery"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:text="@string/checklist_battery_btn" />

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnBatteryAutostart"
                    style="@style/Widget.Material3.Button.OutlinedButton"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:text="@string/oem_open_settings"
                    android:visibility="gone" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 2. Notifications -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardCheckNotifications"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            app:cardCornerRadius="14dp"
            app:cardElevation="0dp"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/checklist_notif_title"
                        android:textColor="@color/text_primary"
                        android:textSize="14sp"
                        android:textStyle="bold" />

                    <TextView
                        android:id="@+id/txtStatusNotifications"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <TextView
                    android:id="@+id/txtDetailNotifications"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="3dp"
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnFixNotifications"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:text="@string/checklist_notif_btn_request" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 3. Local Network Permissions (Android 14+) -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardCheckLocalNet"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            app:cardCornerRadius="14dp"
            app:cardElevation="0dp"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/checklist_localnet_title"
                        android:textColor="@color/text_primary"
                        android:textSize="14sp"
                        android:textStyle="bold" />

                    <TextView
                        android:id="@+id/txtStatusLocalNet"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <TextView
                    android:id="@+id/txtDetailLocalNet"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="3dp"
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnFixLocalNet"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:text="@string/checklist_localnet_btn" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 4. VPN LAN Access -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardCheckVpn"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="16dp"
            app:cardCornerRadius="14dp"
            app:cardElevation="0dp"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/checklist_vpn_title"
                        android:textColor="@color/text_primary"
                        android:textSize="14sp"
                        android:textStyle="bold" />

                    <TextView
                        android:id="@+id/txtStatusVpn"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:textSize="12sp"
                        android:textStyle="bold" />
                </LinearLayout>

                <TextView
                    android:id="@+id/txtDetailVpn"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:lineSpacingExtra="3dp"
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />

                <com.google.android.material.materialswitch.MaterialSwitch
                    android:id="@+id/switchVpnLanConfirmed"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:text="@string/checklist_vpn_confirm"
                    android:textColor="@color/text_primary"
                    android:textSize="12sp" />

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnOpenVpnSettings"
                    style="@style/Widget.Material3.Button.OutlinedButton"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:text="@string/checklist_vpn_btn" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

    </LinearLayout>
</androidx.core.widget.NestedScrollView>
`,
    },
    {
      path: 'app/src/main/res/layout/fragment_server.xml',
      language: 'xml',
      category: 'layout',
      description: 'Server tab layout with honest system-event banner, conditional battery optimisation card, 3 server cards, separate auth, start-on-boot toggle, IP list, PAC URLs, traffic sparkline, and log.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<androidx.core.widget.NestedScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:clipToPadding="false"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="16dp">

        <!-- Setup Checklist shortcut card -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:gravity="center_vertical"
                android:orientation="horizontal"
                android:padding="14dp">

                <LinearLayout
                    android:layout_width="0dp"
                    android:layout_height="wrap_content"
                    android:layout_weight="1"
                    android:orientation="vertical">

                    <TextView
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/checklist_title"
                        android:textColor="@color/text_primary"
                        android:textSize="14sp"
                        android:textStyle="bold" />

                    <TextView
                        android:id="@+id/txtChecklistQuickStatus"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="2dp"
                        android:text="Checking battery, notifications, LAN &amp; VPN..."
                        android:textColor="@color/text_secondary"
                        android:textSize="12sp" />
                </LinearLayout>

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnOpenChecklist"
                    style="@style/Widget.Material3.Button.OutlinedButton"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/checklist_open_btn" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Honest system kill / restart / bind-error banner -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardSystemNotice"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            android:visibility="gone"
            app:cardBackgroundColor="@color/surface_warn_bg"
            app:cardCornerRadius="14dp"
            app:cardElevation="0dp"
            app:strokeColor="@color/surface_warn_stroke"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="14dp">

                <TextView
                    android:id="@+id/txtSystemNotice"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:textColor="@color/status_warn"
                    android:textSize="12sp"
                    android:textStyle="bold" />

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnRestartSaved"
                    style="@style/Widget.Material3.Button.TextButton"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:text="@string/action_restart_servers" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Battery optimisation card (shown only when NOT exempt) -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardBatteryOpt"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            android:visibility="gone"
            app:cardBackgroundColor="@color/surface_warn_bg"
            app:cardCornerRadius="14dp"
            app:cardElevation="0dp"
            app:strokeColor="@color/surface_warn_stroke"
            app:strokeWidth="1dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/battery_card_title"
                    android:textColor="@color/text_primary"
                    android:textSize="14sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:text="@string/battery_card_body"
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnBatteryOpt"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:text="@string/action_battery_opt" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 1. HTTP / HTTPS Proxy Card -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardHttp"
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            android:clickable="true"
            android:focusable="true"
            android:foreground="?attr/selectableItemBackground">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="@string/http_proxy_title"
                            android:textColor="@color/text_primary"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:id="@+id/txtHttpStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="Stopped · 0.0.0.0:${config.httpPort}"
                            android:textColor="@color/status_stopped"
                            android:textDirection="ltr"
                            android:textSize="12sp" />

                        <TextView
                            android:id="@+id/txtHttpMeta"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/tap_to_edit_hint"
                            android:textColor="@color/text_tertiary"
                            android:textDirection="ltr"
                            android:textSize="11sp" />

                        <TextView
                            android:id="@+id/txtHttpThroughput"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:fontFamily="monospace"
                            android:text="in 0 B/s · out 0 B/s"
                            android:textColor="@color/text_secondary"
                            android:textDirection="ltr"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.materialswitch.MaterialSwitch
                        android:id="@+id/switchHttp"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <com.google.android.material.textfield.TextInputLayout
                    android:id="@+id/tilHttpPort"
                    style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:hint="@string/label_port">

                    <com.google.android.material.textfield.TextInputEditText
                        android:id="@+id/edtHttpPort"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:digits="0123456789"
                        android:fontFamily="monospace"
                        android:inputType="number"
                        android:maxLength="5"
                        android:text="${config.httpPort}"
                        android:textDirection="ltr" />
                </com.google.android.material.textfield.TextInputLayout>

                <com.google.android.material.materialswitch.MaterialSwitch
                    android:id="@+id/switchHttpAuth"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:text="@string/label_require_auth"
                    android:textColor="@color/text_secondary"
                    android:textSize="13sp" />

                <LinearLayout
                    android:id="@+id/groupHttpAuth"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:baselineAligned="false"
                    android:orientation="horizontal"
                    android:visibility="gone">

                    <com.google.android.material.textfield.TextInputLayout
                        style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginEnd="6dp"
                        android:layout_weight="1"
                        android:hint="@string/label_username">

                        <com.google.android.material.textfield.TextInputEditText
                            android:id="@+id/edtHttpUser"
                            android:layout_width="match_parent"
                            android:layout_height="wrap_content"
                            android:inputType="textNoSuggestions"
                            android:maxLines="1" />
                    </com.google.android.material.textfield.TextInputLayout>

                    <com.google.android.material.textfield.TextInputLayout
                        style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginStart="6dp"
                        android:layout_weight="1"
                        android:hint="@string/label_password"
                        app:endIconMode="password_toggle">

                        <com.google.android.material.textfield.TextInputEditText
                            android:id="@+id/edtHttpPass"
                            android:layout_width="match_parent"
                            android:layout_height="wrap_content"
                            android:inputType="textPassword"
                            android:maxLines="1" />
                    </com.google.android.material.textfield.TextInputLayout>
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 2. SOCKS5 / SOCKS4 Proxy Card -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardSocks"
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            android:clickable="true"
            android:focusable="true"
            android:foreground="?attr/selectableItemBackground">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="@string/socks_proxy_title"
                            android:textColor="@color/text_primary"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:id="@+id/txtSocksStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="Stopped · 0.0.0.0:${config.socksPort}"
                            android:textColor="@color/status_stopped"
                            android:textDirection="ltr"
                            android:textSize="12sp" />

                        <TextView
                            android:id="@+id/txtSocksMeta"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/tap_to_edit_hint"
                            android:textColor="@color/text_tertiary"
                            android:textDirection="ltr"
                            android:textSize="11sp" />

                        <TextView
                            android:id="@+id/txtSocksThroughput"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:fontFamily="monospace"
                            android:text="in 0 B/s · out 0 B/s"
                            android:textColor="@color/text_secondary"
                            android:textDirection="ltr"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.materialswitch.MaterialSwitch
                        android:id="@+id/switchSocks"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <com.google.android.material.textfield.TextInputLayout
                    android:id="@+id/tilSocksPort"
                    style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:hint="@string/label_port">

                    <com.google.android.material.textfield.TextInputEditText
                        android:id="@+id/edtSocksPort"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:digits="0123456789"
                        android:fontFamily="monospace"
                        android:inputType="number"
                        android:maxLength="5"
                        android:text="${config.socksPort}"
                        android:textDirection="ltr" />
                </com.google.android.material.textfield.TextInputLayout>

                <com.google.android.material.materialswitch.MaterialSwitch
                    android:id="@+id/switchSocksAuth"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:text="@string/label_require_auth"
                    android:textColor="@color/text_secondary"
                    android:textSize="13sp" />

                <LinearLayout
                    android:id="@+id/groupSocksAuth"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:baselineAligned="false"
                    android:orientation="horizontal"
                    android:visibility="gone">

                    <com.google.android.material.textfield.TextInputLayout
                        style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginEnd="6dp"
                        android:layout_weight="1"
                        android:hint="@string/label_username">

                        <com.google.android.material.textfield.TextInputEditText
                            android:id="@+id/edtSocksUser"
                            android:layout_width="match_parent"
                            android:layout_height="wrap_content"
                            android:inputType="textNoSuggestions"
                            android:maxLines="1" />
                    </com.google.android.material.textfield.TextInputLayout>

                    <com.google.android.material.textfield.TextInputLayout
                        style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginStart="6dp"
                        android:layout_weight="1"
                        android:hint="@string/label_password"
                        app:endIconMode="password_toggle">

                        <com.google.android.material.textfield.TextInputEditText
                            android:id="@+id/edtSocksPass"
                            android:layout_width="match_parent"
                            android:layout_height="wrap_content"
                            android:inputType="textPassword"
                            android:maxLines="1" />
                    </com.google.android.material.textfield.TextInputLayout>
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- 3. PAC Server Card -->
        <com.google.android.material.card.MaterialCardView
            android:id="@+id/cardPac"
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp"
            android:clickable="true"
            android:focusable="true"
            android:foreground="?attr/selectableItemBackground">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <LinearLayout
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:orientation="vertical">

                        <TextView
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:text="@string/pac_server_title"
                            android:textColor="@color/text_primary"
                            android:textSize="15sp"
                            android:textStyle="bold" />

                        <TextView
                            android:id="@+id/txtPacStatus"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="Stopped · 0.0.0.0:${config.pacPort}/proxy.pac"
                            android:textColor="@color/status_stopped"
                            android:textDirection="ltr"
                            android:textSize="12sp" />

                        <TextView
                            android:id="@+id/txtPacMeta"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:text="@string/tap_to_edit_hint"
                            android:textColor="@color/text_tertiary"
                            android:textDirection="ltr"
                            android:textSize="11sp" />

                        <TextView
                            android:id="@+id/txtPacThroughput"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:layout_marginTop="2dp"
                            android:fontFamily="monospace"
                            android:text="in 0 B/s · out 0 B/s"
                            android:textColor="@color/text_secondary"
                            android:textDirection="ltr"
                            android:textSize="11sp" />
                    </LinearLayout>

                    <com.google.android.material.materialswitch.MaterialSwitch
                        android:id="@+id/switchPac"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content" />
                </LinearLayout>

                <com.google.android.material.textfield.TextInputLayout
                    android:id="@+id/tilPacPort"
                    style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:hint="@string/label_port">

                    <com.google.android.material.textfield.TextInputEditText
                        android:id="@+id/edtPacPort"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:digits="0123456789"
                        android:fontFamily="monospace"
                        android:inputType="number"
                        android:maxLength="5"
                        android:text="${config.pacPort}"
                        android:textDirection="ltr" />
                </com.google.android.material.textfield.TextInputLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Background Reliability Card -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:id="@+id/txtWakeLockStatus"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:text="PARTIAL_WAKE_LOCK: Released (acquired automatically while any server runs)"
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />

                <com.google.android.material.materialswitch.MaterialSwitch
                    android:id="@+id/switchStartOnBoot"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:text="@string/label_start_on_boot"
                    android:textColor="@color/text_primary"
                    android:textSize="13sp" />

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnOemGuide"
                    style="@style/Widget.Material3.Button.OutlinedButton"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:text="@string/action_oem_guide" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Proxy Details Block -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/section_proxy_details"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/txtProxyDetails"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:fontFamily="monospace"
                    android:lineSpacingExtra="4dp"
                    android:textColor="@color/text_secondary"
                    android:textDirection="ltr"
                    android:textSize="12sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Egress Path Card -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/section_egress_path"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/txtEgressInterface"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="6dp"
                    android:fontFamily="monospace"
                    android:text="Outbound socket: Waiting for traffic"
                    android:textColor="@color/text_secondary"
                    android:textDirection="ltr"
                    android:textSize="12sp" />

                <TextView
                    android:id="@+id/txtEgressPublicIp"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="3dp"
                    android:fontFamily="monospace"
                    android:text="Public IP: Not measured yet"
                    android:textColor="@color/text_secondary"
                    android:textDirection="ltr"
                    android:textSize="12sp" />

                <TextView
                    android:id="@+id/txtEgressStatus"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:text="Outbound sockets use default UID routing (no bindSocket, no VpnService.protect)."
                    android:textColor="@color/text_muted"
                    android:textSize="11sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Built-in 3-Step Self-Test Card -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/section_self_test"
                        android:textColor="@color/text_primary"
                        android:textSize="15sp"
                        android:textStyle="bold" />

                    <ProgressBar
                        android:id="@+id/progressSelfTest"
                        style="?android:attr/progressBarStyleSmall"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:layout_marginEnd="8dp"
                        android:visibility="gone" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnRunSelfTest"
                        style="@style/Widget.Material3.Button.TonalButton"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/action_run_self_test" />
                </LinearLayout>

                <TextView
                    android:id="@+id/txtSelfTestStep1"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:fontFamily="monospace"
                    android:text="1. TCP listener: Not run"
                    android:textColor="@color/text_secondary"
                    android:textDirection="ltr"
                    android:textSize="12sp" />

                <TextView
                    android:id="@+id/txtSelfTestStep2"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:fontFamily="monospace"
                    android:text="2. HTTP via proxy: Not run"
                    android:textColor="@color/text_secondary"
                    android:textDirection="ltr"
                    android:textSize="12sp" />

                <TextView
                    android:id="@+id/txtSelfTestStep3"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:fontFamily="monospace"
                    android:text="3. Public IP via proxy: Not run"
                    android:textColor="@color/text_secondary"
                    android:textDirection="ltr"
                    android:textSize="12sp" />

                <TextView
                    android:id="@+id/txtSelfTestSummary"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:text="Runs on this phone to isolate listener, tunnel, or client faults."
                    android:textColor="@color/text_muted"
                    android:textSize="11sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- IP Addresses Block -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/section_ip_addresses"
                        android:textColor="@color/text_primary"
                        android:textSize="15sp"
                        android:textStyle="bold" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnRefreshIps"
                        style="@style/Widget.Material3.Button.TextButton"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/action_refresh" />
                </LinearLayout>

                <androidx.recyclerview.widget.RecyclerView
                    android:id="@+id/rvIpAddresses"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:nestedScrollingEnabled="false" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Client Setup: Automatic (PAC + QR + /setup page) vs Manual (IP & Port) -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/section_client_setup"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <com.google.android.material.button.MaterialButtonToggleGroup
                    android:id="@+id/toggleSetupMode"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    app:checkedButton="@id/btnModeAutomatic"
                    app:selectionRequired="true"
                    app:singleSelection="true">

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnModeAutomatic"
                        style="?attr/materialButtonOutlinedStyle"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/setup_mode_automatic" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnModeManual"
                        style="?attr/materialButtonOutlinedStyle"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/setup_mode_manual" />
                </com.google.android.material.button.MaterialButtonToggleGroup>

                <!-- Automatic Mode: PAC URLs with Copy + QR + Windows instruction + /setup browser URL -->
                <LinearLayout
                    android:id="@+id/groupSetupAutomatic"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:orientation="vertical">

                    <TextView
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:text="@string/setup_windows_hint"
                        android:textColor="@color/text_secondary"
                        android:textSize="12sp" />

                    <androidx.recyclerview.widget.RecyclerView
                        android:id="@+id/rvPacUrls"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="6dp"
                        android:nestedScrollingEnabled="false" />

                    <View
                        android:layout_width="match_parent"
                        android:layout_height="1dp"
                        android:layout_marginVertical="8dp"
                        android:background="@color/surface_stroke" />

                    <TextView
                        android:id="@+id/txtSetupPageHint"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:text="Or open the browser setup page on another device:"
                        android:textColor="@color/text_tertiary"
                        android:textSize="11sp" />

                    <LinearLayout
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="4dp"
                        android:gravity="center_vertical"
                        android:orientation="horizontal">

                        <TextView
                            android:id="@+id/txtSetupPageUrl"
                            android:layout_width="0dp"
                            android:layout_height="wrap_content"
                            android:layout_weight="1"
                            android:fontFamily="monospace"
                            android:textColor="@color/text_primary"
                            android:textDirection="ltr"
                            android:textSize="12sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnCopySetupPage"
                            style="@style/Widget.Material3.Button.TextButton"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:minWidth="44dp"
                            android:text="@string/action_copy"
                            android:textSize="12sp" />

                        <com.google.android.material.button.MaterialButton
                            android:id="@+id/btnQrSetupPage"
                            style="@style/Widget.Material3.Button.TextButton"
                            android:layout_width="wrap_content"
                            android:layout_height="wrap_content"
                            android:minWidth="40dp"
                            android:text="@string/action_qr"
                            android:textSize="12sp" />
                    </LinearLayout>
                </LinearLayout>

                <!-- Manual Mode: Plain IP and Port -->
                <LinearLayout
                    android:id="@+id/groupSetupManual"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:orientation="vertical"
                    android:visibility="gone">

                    <TextView
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:text="Type the IP and port into your other device's manual proxy settings."
                        android:textColor="@color/text_secondary"
                        android:textSize="12sp" />

                    <androidx.recyclerview.widget.RecyclerView
                        android:id="@+id/rvManualSetup"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="6dp"
                        android:nestedScrollingEnabled="false" />
                </LinearLayout>
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Live Traffic & Sparkline -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/section_traffic"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/txtTrafficSent"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:fontFamily="monospace"
                    android:textColor="@color/spark_sent"
                    android:textDirection="ltr"
                    android:textSize="12sp" />

                <TextView
                    android:id="@+id/txtTrafficRecv"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:fontFamily="monospace"
                    android:textColor="@color/spark_recv"
                    android:textDirection="ltr"
                    android:textSize="12sp" />

                <TextView
                    android:id="@+id/txtTrafficPerServer"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:background="@color/surface_muted"
                    android:fontFamily="monospace"
                    android:padding="10dp"
                    android:text="HTTP  in 0 B/s · out 0 B/s&#10;SOCKS in 0 B/s · out 0 B/s&#10;PAC   in 0 B/s · out 0 B/s"
                    android:textColor="@color/text_secondary"
                    android:textDirection="ltr"
                    android:textSize="11sp" />

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:background="@color/surface_muted"
                    android:orientation="vertical"
                    android:padding="10dp">

                    <TextView
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/speed_tip_title"
                        android:textColor="@color/text_primary"
                        android:textSize="12sp"
                        android:textStyle="bold" />

                    <TextView
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:layout_marginTop="2dp"
                        android:text="@string/speed_tip_body"
                        android:textColor="@color/text_secondary"
                        android:textSize="11sp" />
                </LinearLayout>

                <${pkg}.ui.SparklineView
                    android:id="@+id/sparklineView"
                    android:layout_width="match_parent"
                    android:layout_height="68dp"
                    android:layout_marginTop="12dp" />

                <View
                    android:layout_width="match_parent"
                    android:layout_height="1dp"
                    android:layout_marginVertical="12dp"
                    android:background="@color/surface_stroke" />

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="@string/section_connections"
                    android:textColor="@color/text_primary"
                    android:textSize="14sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/txtConnections"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:fontFamily="monospace"
                    android:text="Active: 0 · Recent: 0"
                    android:textColor="@color/text_secondary"
                    android:textDirection="ltr"
                    android:textSize="12sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <!-- Session Log -->
        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="16dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:gravity="center_vertical"
                    android:orientation="horizontal">

                    <TextView
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="@string/section_session_log"
                        android:textColor="@color/text_primary"
                        android:textSize="15sp"
                        android:textStyle="bold" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnCopyLog"
                        style="@style/Widget.Material3.Button.TextButton"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/action_copy" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnClearLog"
                        style="@style/Widget.Material3.Button.TextButton"
                        android:layout_width="wrap_content"
                        android:layout_height="wrap_content"
                        android:text="@string/action_clear" />
                </LinearLayout>

                <androidx.recyclerview.widget.RecyclerView
                    android:id="@+id/rvSessionLog"
                    android:layout_width="match_parent"
                    android:layout_height="220dp"
                    android:layout_marginTop="4dp"
                    android:background="@color/surface_muted"
                    android:padding="8dp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

    </LinearLayout>
</androidx.core.widget.NestedScrollView>
`,
    },
    {
      path: 'app/src/main/res/layout/fragment_client.xml',
      language: 'xml',
      category: 'layout',
      description: 'Client tab layout for testing an upstream HTTP or SOCKS5/4 proxy.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<androidx.core.widget.NestedScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="16dp">

        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginBottom="12dp">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="Upstream Proxy Test Client"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="4dp"
                    android:text="Opens a real socket through the upstream HTTP or SOCKS proxy and verifies connectivity, latency, and response headers."
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />

                <com.google.android.material.button.MaterialButtonToggleGroup
                    android:id="@+id/toggleUpstreamType"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="14dp"
                    app:checkedButton="@id/btnTypeHttp"
                    app:selectionRequired="true"
                    app:singleSelection="true">

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnTypeHttp"
                        style="?attr/materialButtonOutlinedStyle"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="HTTP" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnTypeSocks5"
                        style="?attr/materialButtonOutlinedStyle"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="SOCKS5" />

                    <com.google.android.material.button.MaterialButton
                        android:id="@+id/btnTypeSocks4"
                        style="?attr/materialButtonOutlinedStyle"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_weight="1"
                        android:text="SOCKS4" />
                </com.google.android.material.button.MaterialButtonToggleGroup>

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="12dp"
                    android:baselineAligned="false"
                    android:orientation="horizontal">

                    <com.google.android.material.textfield.TextInputLayout
                        style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginEnd="6dp"
                        android:layout_weight="2"
                        android:hint="Proxy Host / IP">

                        <com.google.android.material.textfield.TextInputEditText
                            android:id="@+id/edtUpstreamHost"
                            android:layout_width="match_parent"
                            android:layout_height="wrap_content"
                            android:fontFamily="monospace"
                            android:inputType="textUri"
                            android:text="127.0.0.1" />
                    </com.google.android.material.textfield.TextInputLayout>

                    <com.google.android.material.textfield.TextInputLayout
                        style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginStart="6dp"
                        android:layout_weight="1"
                        android:hint="Port">

                        <com.google.android.material.textfield.TextInputEditText
                            android:id="@+id/edtUpstreamPort"
                            android:layout_width="match_parent"
                            android:layout_height="wrap_content"
                            android:digits="0123456789"
                            android:fontFamily="monospace"
                            android:inputType="number"
                            android:maxLength="5"
                            android:text="${config.httpPort}"
                            android:textDirection="ltr" />
                    </com.google.android.material.textfield.TextInputLayout>
                </LinearLayout>

                <LinearLayout
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:baselineAligned="false"
                    android:orientation="horizontal">

                    <com.google.android.material.textfield.TextInputLayout
                        style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginEnd="6dp"
                        android:layout_weight="1"
                        android:hint="Username (optional)">

                        <com.google.android.material.textfield.TextInputEditText
                            android:id="@+id/edtUpstreamUser"
                            android:layout_width="match_parent"
                            android:layout_height="wrap_content"
                            android:inputType="textNoSuggestions" />
                    </com.google.android.material.textfield.TextInputLayout>

                    <com.google.android.material.textfield.TextInputLayout
                        style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                        android:layout_width="0dp"
                        android:layout_height="wrap_content"
                        android:layout_marginStart="6dp"
                        android:layout_weight="1"
                        android:hint="Password (optional)"
                        app:endIconMode="password_toggle">

                        <com.google.android.material.textfield.TextInputEditText
                            android:id="@+id/edtUpstreamPass"
                            android:layout_width="match_parent"
                            android:layout_height="wrap_content"
                            android:inputType="textPassword" />
                    </com.google.android.material.textfield.TextInputLayout>
                </LinearLayout>

                <com.google.android.material.textfield.TextInputLayout
                    style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="10dp"
                    android:hint="Target Test URL">

                    <com.google.android.material.textfield.TextInputEditText
                        android:id="@+id/edtTargetUrl"
                        android:layout_width="match_parent"
                        android:layout_height="wrap_content"
                        android:fontFamily="monospace"
                        android:inputType="textUri"
                        android:text="http://api.ipify.org" />
                </com.google.android.material.textfield.TextInputLayout>

                <com.google.android.material.button.MaterialButton
                    android:id="@+id/btnRunTest"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="14dp"
                    android:text="@string/action_run_test" />

                <ProgressBar
                    android:id="@+id/progressTest"
                    style="?android:attr/progressBarStyleHorizontal"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:indeterminate="true"
                    android:visibility="gone" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

        <com.google.android.material.card.MaterialCardView
            style="@style/Widget.ProxyRelay.Card"
            android:layout_width="match_parent"
            android:layout_height="wrap_content">

            <LinearLayout
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:orientation="vertical"
                android:padding="16dp">

                <TextView
                    android:id="@+id/txtTestResultTitle"
                    android:layout_width="wrap_content"
                    android:layout_height="wrap_content"
                    android:text="Test Result"
                    android:textColor="@color/text_primary"
                    android:textSize="15sp"
                    android:textStyle="bold" />

                <TextView
                    android:id="@+id/txtTestResultBody"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:layout_marginTop="8dp"
                    android:fontFamily="monospace"
                    android:lineSpacingExtra="4dp"
                    android:text="Enter an upstream proxy above and tap Test Upstream Proxy."
                    android:textColor="@color/text_secondary"
                    android:textSize="12sp" />
            </LinearLayout>
        </com.google.android.material.card.MaterialCardView>

    </LinearLayout>
</androidx.core.widget.NestedScrollView>
`,
    },
    {
      path: 'app/src/main/res/layout/item_copy_row.xml',
      language: 'xml',
      category: 'layout',
      description: 'Reusable row layout for IP addresses and copyable PAC URLs.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:minHeight="48dp"
    android:orientation="horizontal"
    android:paddingVertical="6dp">

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:orientation="vertical">

        <TextView
            android:id="@+id/txtPrimary"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:fontFamily="monospace"
            android:textColor="@color/text_primary"
            android:textDirection="ltr"
            android:textSize="13sp" />

        <TextView
            android:id="@+id/txtSecondary"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="@color/text_tertiary"
            android:textSize="11sp" />
    </LinearLayout>

    <com.google.android.material.button.MaterialButton
        android:id="@+id/btnRowCopy"
        style="@style/Widget.Material3.Button.TextButton"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:minWidth="48dp"
        android:text="@string/action_copy"
        android:textSize="12sp" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/item_log_entry.xml',
      language: 'xml',
      category: 'layout',
      description: 'Compact monospace row layout for session log lines.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<TextView xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/txtLogLine"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:fontFamily="monospace"
    android:paddingHorizontal="4dp"
    android:paddingVertical="2dp"
    android:textColor="@color/text_secondary"
    android:textDirection="ltr"
    android:textSize="11sp" />
`,
    },
    {
      path: 'app/src/main/res/layout/item_pac_row.xml',
      language: 'xml',
      category: 'layout',
      description: 'PAC URL row with interface label, Copy button, and QR button.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_vertical"
    android:minHeight="48dp"
    android:orientation="horizontal"
    android:paddingVertical="6dp">

    <LinearLayout
        android:layout_width="0dp"
        android:layout_height="wrap_content"
        android:layout_weight="1"
        android:orientation="vertical">

        <TextView
            android:id="@+id/txtPacUrl"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:ellipsize="middle"
            android:fontFamily="monospace"
            android:singleLine="true"
            android:textColor="@color/text_primary"
            android:textDirection="ltr"
            android:textSize="12sp" />

        <TextView
            android:id="@+id/txtPacMeta"
            android:layout_width="wrap_content"
            android:layout_height="wrap_content"
            android:textColor="@color/text_tertiary"
            android:textSize="11sp" />
    </LinearLayout>

    <com.google.android.material.button.MaterialButton
        android:id="@+id/btnPacCopy"
        style="@style/Widget.Material3.Button.TextButton"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:minWidth="44dp"
        android:text="@string/action_copy"
        android:textSize="12sp" />

    <com.google.android.material.button.MaterialButton
        android:id="@+id/btnPacQr"
        style="@style/Widget.Material3.Button.TextButton"
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:minWidth="40dp"
        android:text="@string/action_qr"
        android:textSize="12sp" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/dialog_qr_code.xml',
      language: 'xml',
      category: 'layout',
      description: 'Dialog layout displaying a generated QR bitmap, copyable URL, and setup hint.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:gravity="center_horizontal"
    android:orientation="vertical"
    android:padding="20dp">

    <ImageView
        android:id="@+id/imgQrCode"
        android:layout_width="220dp"
        android:layout_height="220dp"
        android:background="@android:color/white"
        android:contentDescription="QR code"
        android:padding="8dp"
        android:scaleType="fitCenter" />

    <TextView
        android:id="@+id/txtQrUrl"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="14dp"
        android:fontFamily="monospace"
        android:gravity="center"
        android:textColor="@color/text_primary"
        android:textDirection="ltr"
        android:textIsSelectable="true"
        android:textSize="12sp" />

    <TextView
        android:id="@+id/txtQrHint"
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:layout_marginTop="8dp"
        android:gravity="center"
        android:textColor="@color/text_secondary"
        android:textSize="12sp" />

</LinearLayout>
`,
    },
    {
      path: 'app/src/main/res/layout/bottom_sheet_server_edit.xml',
      language: 'xml',
      category: 'layout',
      description: 'Per-server configuration bottom sheet with IP dropdown, Western-digits port, Power save, Auto start, mDNS hostname, Basic auth, non-saving Test button, and Cancel/Save actions.',
      content: `<?xml version="1.0" encoding="utf-8"?>
<androidx.core.widget.NestedScrollView xmlns:android="http://schemas.android.com/apk/res/android"
    xmlns:app="http://schemas.android.com/apk/res-auto"
    android:layout_width="match_parent"
    android:layout_height="wrap_content"
    android:fillViewport="true">

    <LinearLayout
        android:layout_width="match_parent"
        android:layout_height="wrap_content"
        android:orientation="vertical"
        android:padding="20dp">

        <TextView
            android:id="@+id/txtEditTitle"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="Edit Server"
            android:textColor="@color/text_primary"
            android:textSize="18sp"
            android:textStyle="bold" />

        <!-- 1. IP Address dropdown -->
        <com.google.android.material.textfield.TextInputLayout
            android:id="@+id/tilEditBindIp"
            style="@style/Widget.Material3.TextInputLayout.OutlinedBox.ExposedDropdownMenu"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:hint="@string/edit_ip_address">

            <AutoCompleteTextView
                android:id="@+id/actvEditBindIp"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:fontFamily="monospace"
                android:inputType="none"
                android:textDirection="ltr"
                android:textSize="13sp" />
        </com.google.android.material.textfield.TextInputLayout>

        <!-- 2. Port (Western digits only) -->
        <com.google.android.material.textfield.TextInputLayout
            android:id="@+id/tilEditPort"
            style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:hint="@string/label_port">

            <com.google.android.material.textfield.TextInputEditText
                android:id="@+id/edtEditPort"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:digits="0123456789"
                android:fontFamily="monospace"
                android:inputType="number"
                android:maxLength="5"
                android:textDirection="ltr" />
        </com.google.android.material.textfield.TextInputLayout>

        <!-- 3. Power save -->
        <com.google.android.material.materialswitch.MaterialSwitch
            android:id="@+id/switchEditPowerSave"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:text="@string/edit_power_save"
            android:textColor="@color/text_primary"
            android:textSize="14sp" />

        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="@string/edit_power_save_hint"
            android:textColor="@color/text_tertiary"
            android:textSize="11sp" />

        <!-- 4. Auto start -->
        <com.google.android.material.materialswitch.MaterialSwitch
            android:id="@+id/switchEditAutoStart"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:text="@string/edit_auto_start"
            android:textColor="@color/text_primary"
            android:textSize="14sp" />

        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="@string/edit_auto_start_hint"
            android:textColor="@color/text_tertiary"
            android:textSize="11sp" />

        <!-- 5. Broadcast hostname (mDNS) -->
        <com.google.android.material.materialswitch.MaterialSwitch
            android:id="@+id/switchEditBroadcast"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:text="@string/edit_broadcast_hostname"
            android:textColor="@color/text_primary"
            android:textSize="14sp" />

        <TextView
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:text="@string/edit_broadcast_hostname_hint"
            android:textColor="@color/text_tertiary"
            android:textSize="11sp" />

        <com.google.android.material.textfield.TextInputLayout
            android:id="@+id/groupEditHostname"
            style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:hint="@string/edit_hostname_label"
            android:visibility="gone">

            <com.google.android.material.textfield.TextInputEditText
                android:id="@+id/edtEditHostname"
                android:layout_width="match_parent"
                android:layout_height="wrap_content"
                android:fontFamily="monospace"
                android:inputType="textNoSuggestions"
                android:maxLines="1"
                android:textDirection="ltr" />
        </com.google.android.material.textfield.TextInputLayout>

        <!-- 6. Basic authentication -->
        <com.google.android.material.materialswitch.MaterialSwitch
            android:id="@+id/switchEditAuth"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="12dp"
            android:text="@string/edit_basic_auth"
            android:textColor="@color/text_primary"
            android:textSize="14sp" />

        <LinearLayout
            android:id="@+id/groupEditAuth"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="6dp"
            android:baselineAligned="false"
            android:orientation="horizontal"
            android:visibility="gone">

            <com.google.android.material.textfield.TextInputLayout
                style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginEnd="6dp"
                android:layout_weight="1"
                android:hint="@string/label_username">

                <com.google.android.material.textfield.TextInputEditText
                    android:id="@+id/edtEditUser"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:inputType="textNoSuggestions"
                    android:maxLines="1" />
            </com.google.android.material.textfield.TextInputLayout>

            <com.google.android.material.textfield.TextInputLayout
                style="@style/Widget.Material3.TextInputLayout.OutlinedBox.Dense"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:layout_weight="1"
                android:hint="@string/label_password"
                app:endIconMode="password_toggle">

                <com.google.android.material.textfield.TextInputEditText
                    android:id="@+id/edtEditPass"
                    android:layout_width="match_parent"
                    android:layout_height="wrap_content"
                    android:inputType="textPassword"
                    android:maxLines="1" />
            </com.google.android.material.textfield.TextInputLayout>
        </LinearLayout>

        <!-- 7. Non-saving Test button & result -->
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="16dp"
            android:gravity="center_vertical"
            android:orientation="horizontal">

            <com.google.android.material.button.MaterialButton
                android:id="@+id/btnEditTest"
                style="@style/Widget.Material3.Button.OutlinedButton"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_weight="1"
                android:text="@string/edit_test_connection" />

            <ProgressBar
                android:id="@+id/progressEditTest"
                android:layout_width="24dp"
                android:layout_height="24dp"
                android:layout_marginStart="10dp"
                android:visibility="gone" />
        </LinearLayout>

        <TextView
            android:id="@+id/txtEditTestResult"
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="8dp"
            android:fontFamily="monospace"
            android:textDirection="ltr"
            android:textSize="12sp"
            android:visibility="gone" />

        <!-- 8. Cancel and Save -->
        <LinearLayout
            android:layout_width="match_parent"
            android:layout_height="wrap_content"
            android:layout_marginTop="20dp"
            android:orientation="horizontal">

            <com.google.android.material.button.MaterialButton
                android:id="@+id/btnEditCancel"
                style="@style/Widget.Material3.Button.TextButton"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginEnd="6dp"
                android:layout_weight="1"
                android:text="@string/action_cancel" />

            <com.google.android.material.button.MaterialButton
                android:id="@+id/btnEditSave"
                android:layout_width="0dp"
                android:layout_height="wrap_content"
                android:layout_marginStart="6dp"
                android:layout_weight="1"
                android:text="@string/action_save" />
        </LinearLayout>

    </LinearLayout>
</androidx.core.widget.NestedScrollView>
`,
    },
  ];

  void pkgPath;
  return files;
}
