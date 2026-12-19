import type { GeneratedFile, ProjectConfig } from '../types/project';

function packageToPath(pkg: string): string {
  return pkg.replace(/\./g, '/');
}

export function generateKotlinCore(config: ProjectConfig): GeneratedFile[] {
  const pkg = config.packageName.trim() || 'com.proxyrelay.app';
  const base = `app/src/main/java/${packageToPath(pkg)}`;

  return [
    {
      path: `${base}/model/ProxyModels.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Immutable state models including honest service lifecycle status, wake lock state, start-on-boot flag, and system kill/restart notices.',
      content: `package ${pkg}.model

enum class ServerKind { HTTP, SOCKS, PAC }

enum class ServerStatus { STOPPED, RUNNING, ERROR }

enum class UpstreamType { HTTP, SOCKS5, SOCKS4 }

data class ServerConfig(
    val kind: ServerKind,
    val enabled: Boolean = false,
    val bindAddress: String = "0.0.0.0",
    val port: Int,
    val powerSave: Boolean = false,
    val autoStart: Boolean = false,
    val broadcastHostname: Boolean = false,
    val hostname: String = defaultHostname(kind),
    val authEnabled: Boolean = false,
    val username: String = "",
    val password: String = "",
    val status: ServerStatus = ServerStatus.STOPPED,
    val error: String? = null
) {
    companion object {
        fun defaultHostname(kind: ServerKind): String = when (kind) {
            ServerKind.HTTP -> "http-proxy.local"
            ServerKind.SOCKS -> "socks-proxy.local"
            ServerKind.PAC -> "pac-proxy.local"
        }
    }
}

data class NetworkAddressInfo(
    val interfaceName: String,
    val ipAddress: String,
    val label: String
)

data class TrafficSample(
    val sentBytesPerSec: Long,
    val receivedBytesPerSec: Long
)

data class TrafficSnapshot(
    val totalSent: Long = 0L,
    val totalReceived: Long = 0L,
    val currentSentPerSec: Long = 0L,
    val currentReceivedPerSec: Long = 0L,
    val maxSentPerSec: Long = 0L,
    val maxReceivedPerSec: Long = 0L,
    val activeConnections: Int = 0,
    val recentConnections: Int = 0,
    val history: List<TrafficSample> = emptyList()
)

data class LogEntry(
    val timestamp: String,
    val tag: String,
    val level: String,
    val message: String
) {
    fun format(): String = "[$timestamp] [$tag/$level] $message"
}

data class UpstreamTestResult(
    val success: Boolean,
    val statusLine: String,
    val latencyMs: Long,
    val bodyPreview: String,
    val error: String? = null
)

data class ProxyUiState(
    val http: ServerConfig = ServerConfig(ServerKind.HTTP, port = ${config.httpPort}),
    val socks: ServerConfig = ServerConfig(ServerKind.SOCKS, port = ${config.socksPort}),
    val pac: ServerConfig = ServerConfig(ServerKind.PAC, port = ${config.pacPort}),
    val startOnBoot: Boolean = false,
    val wakeLockHeld: Boolean = false,
    val systemNotice: String? = null,
    val needsRestart: Boolean = false,
    val localNetworkBlocked: Boolean = false,
    val localNetworkError: String? = null,
    val vpnActive: Boolean = false,
    val vpnLanConfirmed: Boolean = false,
    val addresses: List<NetworkAddressInfo> = emptyList(),
    val traffic: TrafficSnapshot = TrafficSnapshot(),
    val logs: List<LogEntry> = emptyList()
) {
    val anyRunning: Boolean
        get() = http.status == ServerStatus.RUNNING ||
            socks.status == ServerStatus.RUNNING ||
            pac.status == ServerStatus.RUNNING

    val anyEnabledInPrefs: Boolean
        get() = http.enabled || socks.enabled || pac.enabled
}

object BindErrorFormatter {
    fun format(port: Int, error: Throwable): String = format("0.0.0.0", port, error)

    fun format(bindAddress: String, port: Int, error: Throwable): String {
        val type = error.javaClass.simpleName
        val detail = error.message?.takeIf { it.isNotBlank() } ?: "Socket bind failed"
        val portText = String.format(java.util.Locale.ROOT, "%d", port)
        return if (isLocalNetworkPermissionBlock(error)) {
            "$type on $bindAddress:$portText: $detail (local network permission denied or blocked by OS)"
        } else {
            "$type on $bindAddress:$portText: $detail"
        }
    }

    fun isLocalNetworkPermissionBlock(error: Throwable): Boolean {
        if (error is SecurityException) return true
        val msg = (error.message ?: "").lowercase()
        return msg.contains("permission denied") ||
            msg.contains("eacces") ||
            msg.contains("eperm") ||
            msg.contains("operation not permitted") ||
            msg.contains("local network")
    }
}
`,
    },
    {
      path: `${base}/core/LatinDigits.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Forces Western (Latin) 0-9 digits across numbers, ports, IP addresses, counters, and EditText port inputs regardless of device locale.',
      content: `package ${pkg}.core

import android.os.LocaleList
import android.text.InputFilter
import android.text.InputType
import android.text.method.DigitsKeyListener
import android.view.View
import android.widget.EditText
import java.util.Locale

object LatinDigits {
    private const val DIGITS = "0123456789"

    fun formatInt(value: Int): String = String.format(Locale.US, "%d", value)

    fun formatLong(value: Long): String = String.format(Locale.US, "%d", value)

    fun formatIp(ip: String): String = toLatinDigits(ip)

    fun formatBytes(bytes: Long): String {
        if (bytes < 1024L) return "\${formatLong(bytes)} B"
        val kb = bytes / 1024.0
        if (kb < 1024.0) return String.format(Locale.US, "%.1f KB", kb)
        val mb = kb / 1024.0
        if (mb < 1024.0) return String.format(Locale.US, "%.2f MB", mb)
        return String.format(Locale.US, "%.2f GB", mb / 1024.0)
    }

    fun formatRate(bps: Long): String = "\${formatBytes(bps)}/s"

    /**
     * Converts Arabic-Indic (٠-٩) and Extended Arabic-Indic / Persian (۰-۹)
     * digits to standard ASCII Latin digits (0-9).
     */
    fun toLatinDigits(input: String): String {
        if (input.isEmpty()) return input
        val sb = StringBuilder(input.length)
        for (ch in input) {
            when (ch) {
                in '\\u0660'..'\\u0669' -> sb.append(('0'.code + (ch.code - '\\u0660'.code)).toChar())
                in '\\u06F0'..'\\u06F9' -> sb.append(('0'.code + (ch.code - '\\u06F0'.code)).toChar())
                else -> sb.append(ch)
            }
        }
        return sb.toString()
    }

    fun installPortFilter(editText: EditText) {
        editText.inputType = InputType.TYPE_CLASS_NUMBER
        editText.keyListener = DigitsKeyListener.getInstance(DIGITS)
        editText.textDirection = View.TEXT_DIRECTION_LTR
        editText.imeHintLocales = LocaleList(Locale.US)
        val asciiDigitsOnly = InputFilter { source, start, end, _, _, _ ->
            val filtered = StringBuilder()
            for (i in start until end) {
                val ch = source[i]
                if (ch in '0'..'9') {
                    filtered.append(ch)
                }
            }
            if (filtered.length == end - start) null else filtered.toString()
        }
        editText.filters = arrayOf(asciiDigitsOnly, InputFilter.LengthFilter(5))
    }
}
`,
    },
    {
      path: `${base}/data/ProxyPreferences.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'SharedPreferences persisting ports, separate HTTP/SOCKS credentials, start-on-boot preference, OEM guide state, and honest unexpected-stop marker.',
      content: `package ${pkg}.data

import android.content.Context
import android.content.SharedPreferences

class ProxyPreferences(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    var httpBindAddress: String
        get() = prefs.getString(KEY_HTTP_BIND_IP, "0.0.0.0") ?: "0.0.0.0"
        set(value) = prefs.edit().putString(KEY_HTTP_BIND_IP, value).apply()

    var httpPort: Int
        get() = prefs.getInt(KEY_HTTP_PORT, ${config.httpPort})
        set(value) = prefs.edit().putInt(KEY_HTTP_PORT, value).apply()

    var httpPowerSave: Boolean
        get() = prefs.getBoolean(KEY_HTTP_POWER_SAVE, false)
        set(value) = prefs.edit().putBoolean(KEY_HTTP_POWER_SAVE, value).apply()

    var httpAutoStart: Boolean
        get() = prefs.getBoolean(KEY_HTTP_AUTO_START, false)
        set(value) = prefs.edit().putBoolean(KEY_HTTP_AUTO_START, value).apply()

    var httpBroadcastHostname: Boolean
        get() = prefs.getBoolean(KEY_HTTP_BROADCAST_MDNS, false)
        set(value) = prefs.edit().putBoolean(KEY_HTTP_BROADCAST_MDNS, value).apply()

    var httpHostname: String
        get() = prefs.getString(KEY_HTTP_HOSTNAME, "http-proxy.local") ?: "http-proxy.local"
        set(value) = prefs.edit().putString(KEY_HTTP_HOSTNAME, value).apply()

    var httpAuthEnabled: Boolean
        get() = prefs.getBoolean(KEY_HTTP_AUTH, false)
        set(value) = prefs.edit().putBoolean(KEY_HTTP_AUTH, value).apply()

    var httpUsername: String
        get() = prefs.getString(KEY_HTTP_USER, "") ?: ""
        set(value) = prefs.edit().putString(KEY_HTTP_USER, value).apply()

    var httpPassword: String
        get() = prefs.getString(KEY_HTTP_PASS, "") ?: ""
        set(value) = prefs.edit().putString(KEY_HTTP_PASS, value).apply()

    var socksBindAddress: String
        get() = prefs.getString(KEY_SOCKS_BIND_IP, "0.0.0.0") ?: "0.0.0.0"
        set(value) = prefs.edit().putString(KEY_SOCKS_BIND_IP, value).apply()

    var socksPort: Int
        get() = prefs.getInt(KEY_SOCKS_PORT, ${config.socksPort})
        set(value) = prefs.edit().putInt(KEY_SOCKS_PORT, value).apply()

    var socksPowerSave: Boolean
        get() = prefs.getBoolean(KEY_SOCKS_POWER_SAVE, false)
        set(value) = prefs.edit().putBoolean(KEY_SOCKS_POWER_SAVE, value).apply()

    var socksAutoStart: Boolean
        get() = prefs.getBoolean(KEY_SOCKS_AUTO_START, false)
        set(value) = prefs.edit().putBoolean(KEY_SOCKS_AUTO_START, value).apply()

    var socksBroadcastHostname: Boolean
        get() = prefs.getBoolean(KEY_SOCKS_BROADCAST_MDNS, false)
        set(value) = prefs.edit().putBoolean(KEY_SOCKS_BROADCAST_MDNS, value).apply()

    var socksHostname: String
        get() = prefs.getString(KEY_SOCKS_HOSTNAME, "socks-proxy.local") ?: "socks-proxy.local"
        set(value) = prefs.edit().putString(KEY_SOCKS_HOSTNAME, value).apply()

    var socksAuthEnabled: Boolean
        get() = prefs.getBoolean(KEY_SOCKS_AUTH, false)
        set(value) = prefs.edit().putBoolean(KEY_SOCKS_AUTH, value).apply()

    var socksUsername: String
        get() = prefs.getString(KEY_SOCKS_USER, "") ?: ""
        set(value) = prefs.edit().putString(KEY_SOCKS_USER, value).apply()

    var socksPassword: String
        get() = prefs.getString(KEY_SOCKS_PASS, "") ?: ""
        set(value) = prefs.edit().putString(KEY_SOCKS_PASS, value).apply()

    var pacBindAddress: String
        get() = prefs.getString(KEY_PAC_BIND_IP, "0.0.0.0") ?: "0.0.0.0"
        set(value) = prefs.edit().putString(KEY_PAC_BIND_IP, value).apply()

    var pacPort: Int
        get() = prefs.getInt(KEY_PAC_PORT, ${config.pacPort})
        set(value) = prefs.edit().putInt(KEY_PAC_PORT, value).apply()

    var pacPowerSave: Boolean
        get() = prefs.getBoolean(KEY_PAC_POWER_SAVE, false)
        set(value) = prefs.edit().putBoolean(KEY_PAC_POWER_SAVE, value).apply()

    var pacAutoStart: Boolean
        get() = prefs.getBoolean(KEY_PAC_AUTO_START, false)
        set(value) = prefs.edit().putBoolean(KEY_PAC_AUTO_START, value).apply()

    var pacBroadcastHostname: Boolean
        get() = prefs.getBoolean(KEY_PAC_BROADCAST_MDNS, false)
        set(value) = prefs.edit().putBoolean(KEY_PAC_BROADCAST_MDNS, value).apply()

    var pacHostname: String
        get() = prefs.getString(KEY_PAC_HOSTNAME, "pac-proxy.local") ?: "pac-proxy.local"
        set(value) = prefs.edit().putString(KEY_PAC_HOSTNAME, value).apply()

    var pacAuthEnabled: Boolean
        get() = prefs.getBoolean(KEY_PAC_AUTH, false)
        set(value) = prefs.edit().putBoolean(KEY_PAC_AUTH, value).apply()

    var pacUsername: String
        get() = prefs.getString(KEY_PAC_USER, "") ?: ""
        set(value) = prefs.edit().putString(KEY_PAC_USER, value).apply()

    var pacPassword: String
        get() = prefs.getString(KEY_PAC_PASS, "") ?: ""
        set(value) = prefs.edit().putString(KEY_PAC_PASS, value).apply()

    var httpEnabled: Boolean
        get() = prefs.getBoolean(KEY_HTTP_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_HTTP_ENABLED, value).apply()

    var socksEnabled: Boolean
        get() = prefs.getBoolean(KEY_SOCKS_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_SOCKS_ENABLED, value).apply()

    var pacEnabled: Boolean
        get() = prefs.getBoolean(KEY_PAC_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_PAC_ENABLED, value).apply()

    var startOnBoot: Boolean
        get() = prefs.getBoolean(KEY_START_ON_BOOT, false)
        set(value) = prefs.edit().putBoolean(KEY_START_ON_BOOT, value).apply()

    var oemGuideShown: Boolean
        get() = prefs.getBoolean(KEY_OEM_GUIDE_SHOWN, false)
        set(value) = prefs.edit().putBoolean(KEY_OEM_GUIDE_SHOWN, value).apply()

    var serviceExpectedAlive: Boolean
        get() = prefs.getBoolean(KEY_SERVICE_EXPECTED_ALIVE, false)
        set(value) = prefs.edit().putBoolean(KEY_SERVICE_EXPECTED_ALIVE, value).apply()

    var lastSystemNotice: String?
        get() = prefs.getString(KEY_LAST_SYSTEM_NOTICE, null)
        set(value) = prefs.edit().putString(KEY_LAST_SYSTEM_NOTICE, value).apply()

    var vpnLanConfirmed: Boolean
        get() = prefs.getBoolean(KEY_VPN_LAN_CONFIRMED, false)
        set(value) = prefs.edit().putBoolean(KEY_VPN_LAN_CONFIRMED, value).apply()

    var lastLocalNetworkError: String?
        get() = prefs.getString(KEY_LAST_LOCAL_NET_ERR, null)
        set(value) = prefs.edit().putString(KEY_LAST_LOCAL_NET_ERR, value).apply()

    val anyServerSavedEnabled: Boolean
        get() = httpEnabled || socksEnabled || pacEnabled

    val anyServerAutoStart: Boolean
        get() = httpAutoStart || socksAutoStart || pacAutoStart || (startOnBoot && anyServerSavedEnabled)

    companion object {
        private const val PREFS_NAME = "proxyrelay_prefs"
        private const val KEY_HTTP_BIND_IP = "http_bind_ip"
        private const val KEY_HTTP_PORT = "http_port"
        private const val KEY_HTTP_POWER_SAVE = "http_power_save"
        private const val KEY_HTTP_AUTO_START = "http_auto_start"
        private const val KEY_HTTP_BROADCAST_MDNS = "http_broadcast_mdns"
        private const val KEY_HTTP_HOSTNAME = "http_hostname"
        private const val KEY_HTTP_AUTH = "http_auth"
        private const val KEY_HTTP_USER = "http_user"
        private const val KEY_HTTP_PASS = "http_pass"
        private const val KEY_HTTP_ENABLED = "http_enabled"

        private const val KEY_SOCKS_BIND_IP = "socks_bind_ip"
        private const val KEY_SOCKS_PORT = "socks_port"
        private const val KEY_SOCKS_POWER_SAVE = "socks_power_save"
        private const val KEY_SOCKS_AUTO_START = "socks_auto_start"
        private const val KEY_SOCKS_BROADCAST_MDNS = "socks_broadcast_mdns"
        private const val KEY_SOCKS_HOSTNAME = "socks_hostname"
        private const val KEY_SOCKS_AUTH = "socks_auth"
        private const val KEY_SOCKS_USER = "socks_user"
        private const val KEY_SOCKS_PASS = "socks_pass"
        private const val KEY_SOCKS_ENABLED = "socks_enabled"

        private const val KEY_PAC_BIND_IP = "pac_bind_ip"
        private const val KEY_PAC_PORT = "pac_port"
        private const val KEY_PAC_POWER_SAVE = "pac_power_save"
        private const val KEY_PAC_AUTO_START = "pac_auto_start"
        private const val KEY_PAC_BROADCAST_MDNS = "pac_broadcast_mdns"
        private const val KEY_PAC_HOSTNAME = "pac_hostname"
        private const val KEY_PAC_AUTH = "pac_auth"
        private const val KEY_PAC_USER = "pac_user"
        private const val KEY_PAC_PASS = "pac_pass"
        private const val KEY_PAC_ENABLED = "pac_enabled"

        private const val KEY_START_ON_BOOT = "start_on_boot"
        private const val KEY_OEM_GUIDE_SHOWN = "oem_guide_shown"
        private const val KEY_SERVICE_EXPECTED_ALIVE = "service_expected_alive"
        private const val KEY_LAST_SYSTEM_NOTICE = "last_system_notice"
        private const val KEY_VPN_LAN_CONFIRMED = "vpn_lan_confirmed"
        private const val KEY_LAST_LOCAL_NET_ERR = "last_local_net_err"
    }
}
`,
    },
    {
      path: `${base}/core/SessionLogger.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Thread-safe bounded ring buffer for session log entries with copy and clear support.',
      content: `package ${pkg}.core

import ${pkg}.model.LogEntry
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class SessionLogger(private val maxEntries: Int = 250) {
    private val lock = Any()
    private val buffer = ArrayDeque<LogEntry>()
    private val timeFormat = SimpleDateFormat("HH:mm:ss", Locale.US)
    private val _logs = MutableStateFlow<List<LogEntry>>(emptyList())
    val logs: StateFlow<List<LogEntry>> = _logs.asStateFlow()

    fun info(tag: String, message: String) = add(tag, "INFO", message)
    fun warn(tag: String, message: String) = add(tag, "WARN", message)
    fun error(tag: String, message: String) = add(tag, "ERR", message)

    private fun add(tag: String, level: String, message: String) {
        synchronized(lock) {
            val entry = LogEntry(
                timestamp = LatinDigits.toLatinDigits(timeFormat.format(Date())),
                tag = tag,
                level = level,
                message = LatinDigits.toLatinDigits(message)
            )
            buffer.addFirst(entry)
            while (buffer.size > maxEntries) {
                buffer.removeLast()
            }
            _logs.value = buffer.toList()
        }
    }

    fun clear() {
        synchronized(lock) {
            buffer.clear()
            _logs.value = emptyList()
        }
    }

    fun asPlainText(): String {
        synchronized(lock) {
            return buffer.reversed().joinToString("\\n") { it.format() }
        }
    }
}
`,
    },
    {
      path: `${base}/core/TrafficMeter.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Atomic traffic counters (sent/received, current, max, total) and active/recent connection tracking with 60-sample sparkline ring buffer.',
      content: `package ${pkg}.core

import ${pkg}.model.TrafficSample
import ${pkg}.model.TrafficSnapshot
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

class TrafficMeter(private val historyLimit: Int = 60) {
    private val totalSent = AtomicLong(0L)
    private val totalReceived = AtomicLong(0L)
    private val windowSent = AtomicLong(0L)
    private val windowReceived = AtomicLong(0L)
    private val activeConnections = AtomicInteger(0)
    private val recentConnections = AtomicInteger(0)

    private var maxSentPerSec = 0L
    private var maxReceivedPerSec = 0L
    private val history = ArrayDeque<TrafficSample>()

    private val _snapshot = MutableStateFlow(TrafficSnapshot())
    val snapshot: StateFlow<TrafficSnapshot> = _snapshot.asStateFlow()

    fun addSent(bytes: Long) {
        if (bytes > 0) {
            totalSent.addAndGet(bytes)
            windowSent.addAndGet(bytes)
        }
    }

    fun addReceived(bytes: Long) {
        if (bytes > 0) {
            totalReceived.addAndGet(bytes)
            windowReceived.addAndGet(bytes)
        }
    }

    fun onConnectionOpened() {
        activeConnections.incrementAndGet()
        recentConnections.incrementAndGet()
        emitImmediate()
    }

    fun onConnectionClosed() {
        if (activeConnections.decrementAndGet() < 0) {
            activeConnections.set(0)
        }
        emitImmediate()
    }

    fun tickOneSecond() {
        val sentNow = windowSent.getAndSet(0L)
        val recvNow = windowReceived.getAndSet(0L)
        if (sentNow > maxSentPerSec) maxSentPerSec = sentNow
        if (recvNow > maxReceivedPerSec) maxReceivedPerSec = recvNow

        synchronized(history) {
            history.addLast(TrafficSample(sentNow, recvNow))
            while (history.size > historyLimit) {
                history.removeFirst()
            }
            _snapshot.value = TrafficSnapshot(
                totalSent = totalSent.get(),
                totalReceived = totalReceived.get(),
                currentSentPerSec = sentNow,
                currentReceivedPerSec = recvNow,
                maxSentPerSec = maxSentPerSec,
                maxReceivedPerSec = maxReceivedPerSec,
                activeConnections = activeConnections.get(),
                recentConnections = recentConnections.get(),
                history = history.toList()
            )
        }
    }

    private fun emitImmediate() {
        _snapshot.value = _snapshot.value.copy(
            activeConnections = activeConnections.get(),
            recentConnections = recentConnections.get()
        )
    }

    fun resetActiveConnections() {
        activeConnections.set(0)
        emitImmediate()
    }
}
`,
    },
    {
      path: `${base}/core/OemSettingsHelper.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Resolves manufacturer-specific Autostart / background settings intents (Xiaomi/Redmi/POCO HyperOS first, Samsung, Huawei, Oppo, Vivo), returning null if none resolve.',
      content: `package ${pkg}.core

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build

object OemSettingsHelper {
    data class OemInfo(
        val label: String,
        val intent: Intent?
    )

    fun resolve(context: Context): OemInfo {
        val manufacturer = Build.MANUFACTURER.lowercase()
        val label = when {
            manufacturer.contains("xiaomi") ||
                manufacturer.contains("redmi") ||
                manufacturer.contains("poco") -> "Xiaomi / Redmi / POCO (HyperOS / MIUI)"
            manufacturer.contains("samsung") -> "Samsung (One UI)"
            manufacturer.contains("huawei") || manufacturer.contains("honor") -> "Huawei (EMUI)"
            manufacturer.contains("oppo") || manufacturer.contains("realme") || manufacturer.contains("oneplus") -> "Oppo / ColorOS"
            manufacturer.contains("vivo") || manufacturer.contains("iqoo") -> "Vivo (Funtouch / OriginOS)"
            else -> Build.MANUFACTURER.replaceFirstChar { it.uppercase() }
        }

        val candidates = buildCandidates(context, manufacturer)
        val pm = context.packageManager
        val resolved = candidates.firstOrNull { intent ->
            runCatching {
                pm.resolveActivity(intent, PackageManager.MATCH_DEFAULT_ONLY) != null
            }.getOrDefault(false)
        }
        return OemInfo(label = label, intent = resolved)
    }

    private fun buildCandidates(context: Context, manufacturer: String): List<Intent> {
        val pkg = context.packageName
        val list = mutableListOf<Intent>()

        fun component(packageName: String, className: String): Intent =
            Intent().setComponent(ComponentName(packageName, className))
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)

        if (manufacturer.contains("xiaomi") || manufacturer.contains("redmi") || manufacturer.contains("poco")) {
            list += component(
                "com.miui.securitycenter",
                "com.miui.permcenter.autostart.AutoStartManagementActivity"
            )
            list += component(
                "com.miui.powerkeeper",
                "com.miui.powerkeeper.ui.HiddenAppsConfigActivity"
            ).apply {
                putExtra("package_name", pkg)
                putExtra("package_label", pkg)
            }
        }

        if (manufacturer.contains("samsung")) {
            list += component(
                "com.samsung.android.lool",
                "com.samsung.android.sm.battery.ui.BatteryActivity"
            )
            list += component(
                "com.samsung.android.sm",
                "com.samsung.android.sm.ui.battery.BatteryActivity"
            )
        }

        if (manufacturer.contains("huawei") || manufacturer.contains("honor")) {
            list += component(
                "com.huawei.systemmanager",
                "com.huawei.systemmanager.startupmgr.ui.StartupNormalAppListActivity"
            )
            list += component(
                "com.huawei.systemmanager",
                "com.huawei.systemmanager.optimize.process.ProtectActivity"
            )
        }

        if (manufacturer.contains("oppo") || manufacturer.contains("realme") || manufacturer.contains("oneplus")) {
            list += component(
                "com.coloros.safecenter",
                "com.coloros.safecenter.permission.startup.StartupAppListActivity"
            )
            list += component(
                "com.oplus.battery",
                "com.oplus.powermanager.fuelgaue.PowerUsageModelActivity"
            )
        }

        if (manufacturer.contains("vivo") || manufacturer.contains("iqoo")) {
            list += component(
                "com.vivo.permissionmanager",
                "com.vivo.permissionmanager.activity.BgStartUpManagerActivity"
            )
            list += component(
                "com.iqoo.secure",
                "com.iqoo.secure.ui.phoneoptimize.AddWhiteListActivity"
            )
        }

        // Only return manufacturer-specific intents; never fake success with a generic fallback
        // so the button hides cleanly when no OEM background settings activity resolves.
        return list
    }
}
`,
    },
    {
      path: `${base}/core/ProxyStateStore.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Honest process-wide state holder comparing saved preferences against real bound ServerSocket status.',
      content: `package ${pkg}.core

import android.content.Context
import ${pkg}.data.ProxyPreferences
import ${pkg}.model.NetworkAddressInfo
import ${pkg}.model.ProxyUiState
import ${pkg}.model.ServerConfig
import ${pkg}.model.ServerKind
import ${pkg}.model.ServerStatus
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update

object ProxyStateStore {
    val logger = SessionLogger()
    val trafficMeter = TrafficMeter()

    private val _state = MutableStateFlow(ProxyUiState())
    val state: StateFlow<ProxyUiState> = _state.asStateFlow()

    @Volatile
    private var serviceAliveInProcess = false

    fun loadFromPrefs(context: Context, serviceIsRunning: Boolean = serviceAliveInProcess) {
        val prefs = ProxyPreferences(context)
        val expectedAlive = prefs.serviceExpectedAlive
        val wasKilled = expectedAlive && !serviceIsRunning

        val notice = when {
            wasKilled -> "Service was stopped by Android while in the background. Servers are not running."
            else -> prefs.lastSystemNotice
        }

        _state.update { current ->
            // Never pretend a server is RUNNING unless the service actually bound its socket
            val httpStatus = if (serviceIsRunning) current.http.status else ServerStatus.STOPPED
            val socksStatus = if (serviceIsRunning) current.socks.status else ServerStatus.STOPPED
            val pacStatus = if (serviceIsRunning) current.pac.status else ServerStatus.STOPPED

            current.copy(
                http = ServerConfig(
                    kind = ServerKind.HTTP,
                    enabled = prefs.httpEnabled,
                    bindAddress = prefs.httpBindAddress,
                    port = prefs.httpPort,
                    powerSave = prefs.httpPowerSave,
                    autoStart = prefs.httpAutoStart,
                    broadcastHostname = prefs.httpBroadcastHostname,
                    hostname = prefs.httpHostname,
                    authEnabled = prefs.httpAuthEnabled,
                    username = prefs.httpUsername,
                    password = prefs.httpPassword,
                    status = httpStatus,
                    error = if (wasKilled && prefs.httpEnabled) "Killed by system" else current.http.error
                ),
                socks = ServerConfig(
                    kind = ServerKind.SOCKS,
                    enabled = prefs.socksEnabled,
                    bindAddress = prefs.socksBindAddress,
                    port = prefs.socksPort,
                    powerSave = prefs.socksPowerSave,
                    autoStart = prefs.socksAutoStart,
                    broadcastHostname = prefs.socksBroadcastHostname,
                    hostname = prefs.socksHostname,
                    authEnabled = prefs.socksAuthEnabled,
                    username = prefs.socksUsername,
                    password = prefs.socksPassword,
                    status = socksStatus,
                    error = if (wasKilled && prefs.socksEnabled) "Killed by system" else current.socks.error
                ),
                pac = ServerConfig(
                    kind = ServerKind.PAC,
                    enabled = prefs.pacEnabled,
                    bindAddress = prefs.pacBindAddress,
                    port = prefs.pacPort,
                    powerSave = prefs.pacPowerSave,
                    autoStart = prefs.pacAutoStart,
                    broadcastHostname = prefs.pacBroadcastHostname,
                    hostname = prefs.pacHostname,
                    authEnabled = prefs.pacAuthEnabled,
                    username = prefs.pacUsername,
                    password = prefs.pacPassword,
                    status = pacStatus,
                    error = if (wasKilled && prefs.pacEnabled) "Killed by system" else current.pac.error
                ),
                startOnBoot = prefs.startOnBoot,
                wakeLockHeld = if (serviceIsRunning) current.wakeLockHeld else false,
                systemNotice = notice,
                needsRestart = wasKilled && prefs.anyServerSavedEnabled,
                localNetworkBlocked = !prefs.lastLocalNetworkError.isNullOrBlank(),
                localNetworkError = prefs.lastLocalNetworkError,
                vpnLanConfirmed = prefs.vpnLanConfirmed
            )
        }
    }

    fun setServiceAlive(alive: Boolean) {
        serviceAliveInProcess = alive
    }

    fun updateServer(kind: ServerKind, transform: (ServerConfig) -> ServerConfig) {
        _state.update { current ->
            when (kind) {
                ServerKind.HTTP -> current.copy(http = transform(current.http))
                ServerKind.SOCKS -> current.copy(socks = transform(current.socks))
                ServerKind.PAC -> current.copy(pac = transform(current.pac))
            }
        }
    }

    fun setStatus(kind: ServerKind, status: ServerStatus, error: String? = null) {
        updateServer(kind) { it.copy(status = status, error = error) }
    }

    fun setStartOnBoot(enabled: Boolean) {
        _state.update { it.copy(startOnBoot = enabled) }
    }

    fun setWakeLockHeld(held: Boolean) {
        _state.update { it.copy(wakeLockHeld = held) }
    }

    fun setLocalNetworkError(context: Context?, error: String?) {
        context?.let { ProxyPreferences(it).lastLocalNetworkError = error }
        _state.update {
            it.copy(
                localNetworkBlocked = !error.isNullOrBlank(),
                localNetworkError = error
            )
        }
    }

    fun setVpnActive(active: Boolean) {
        _state.update { it.copy(vpnActive = active) }
    }

    fun setVpnLanConfirmed(confirmed: Boolean) {
        _state.update { it.copy(vpnLanConfirmed = confirmed) }
    }

    fun setSystemNotice(context: Context?, notice: String?, needsRestart: Boolean = false) {
        context?.let { ProxyPreferences(it).lastSystemNotice = notice }
        _state.update { it.copy(systemNotice = notice, needsRestart = needsRestart) }
    }

    fun setAddresses(addresses: List<NetworkAddressInfo>) {
        val vpnFromIfaces = addresses.any {
            val n = it.interfaceName.lowercase()
            n.startsWith("tun") || n.startsWith("wg")
        }
        _state.update { it.copy(addresses = addresses, vpnActive = it.vpnActive || vpnFromIfaces) }
    }
}
`,
    },
    {
      path: `${base}/core/NetworkMonitor.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Uses ConnectivityManager.NetworkCallback and hotspot broadcasts to refresh IPv4 addresses and trigger listener rebinds.',
      content: `package ${pkg}.core

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.net.NetworkCapabilities
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.os.Build
import ${pkg}.model.NetworkAddressInfo
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.Collections

class NetworkMonitor(
    private val context: Context,
    private val onChanged: (addresses: List<NetworkAddressInfo>, signatureChanged: Boolean) -> Unit
) {
    private val connectivityManager =
        context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    private var lastSignature: String = ""

    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) = refresh()
        override fun onLost(network: Network) = refresh()
        override fun onLinkPropertiesChanged(network: Network, linkProperties: LinkProperties) = refresh()
    }

    private val apReceiver = object : BroadcastReceiver() {
        override fun onReceive(context: Context?, intent: Intent?) {
            refresh()
        }
    }

    fun start() {
        val request = NetworkRequest.Builder().build()
        runCatching { connectivityManager.registerNetworkCallback(request, networkCallback) }

        val filter = IntentFilter().apply {
            addAction(ACTION_WIFI_AP_STATE_CHANGED)
            addAction(WifiManager.NETWORK_STATE_CHANGED_ACTION)
            addAction(WifiManager.WIFI_STATE_CHANGED_ACTION)
        }
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            context.registerReceiver(apReceiver, filter, Context.RECEIVER_NOT_EXPORTED)
        } else {
            @Suppress("DEPRECATION")
            context.registerReceiver(apReceiver, filter)
        }
        refresh()
    }

    fun stop() {
        runCatching { connectivityManager.unregisterNetworkCallback(networkCallback) }
        runCatching { context.unregisterReceiver(apReceiver) }
    }

    fun refresh() {
        val addrs = discoverIpv4Addresses()
        val signature = addrs.joinToString(",") { "\${it.interfaceName}=\${it.ipAddress}" }
        val changed = lastSignature.isNotEmpty() && signature != lastSignature
        lastSignature = signature
        onChanged(addrs, changed)
    }

    companion object {
        const val ACTION_WIFI_AP_STATE_CHANGED = "android.net.wifi.WIFI_AP_STATE_CHANGED"

        fun discoverIpv4Addresses(): List<NetworkAddressInfo> {
            val results = mutableListOf<NetworkAddressInfo>()
            val interfaces = runCatching {
                Collections.list(NetworkInterface.getNetworkInterfaces())
            }.getOrDefault(emptyList())

            for (iface in interfaces) {
                val isUp = runCatching { iface.isUp && !iface.isLoopback }.getOrDefault(false)
                if (!isUp) continue

                val addrs = runCatching { Collections.list(iface.inetAddresses) }
                    .getOrDefault(emptyList())
                for (addr in addrs) {
                    if (addr is Inet4Address && !addr.isLoopbackAddress) {
                        val ip = addr.hostAddress?.let { LatinDigits.formatIp(it) } ?: continue
                        results.add(
                            NetworkAddressInfo(
                                interfaceName = iface.name,
                                ipAddress = ip,
                                label = labelForInterface(iface.name)
                            )
                        )
                    }
                }
            }

            return results.sortedBy { sortPriority(it.interfaceName) }
        }

        private fun labelForInterface(name: String): String {
            val n = name.lowercase()
            return when {
                n.startsWith("ap") || n.startsWith("swlan") || n.startsWith("softap") -> "Hotspot"
                n.startsWith("wlan") -> "Wi-Fi"
                n.startsWith("tun") || n.startsWith("wg") -> "VPN Tunnel"
                n.startsWith("eth") || n.startsWith("rndis") -> "Ethernet / USB"
                n.startsWith("rmnet") || n.startsWith("ccmni") -> "Cellular"
                else -> "Interface"
            }
        }

        fun isVpnActive(context: Context): Boolean {
            val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
            val network = cm.activeNetwork
            val caps = if (network != null) cm.getNetworkCapabilities(network) else null
            if (caps?.hasTransport(NetworkCapabilities.TRANSPORT_VPN) == true) return true
            return discoverIpv4Addresses().any {
                val n = it.interfaceName.lowercase()
                n.startsWith("tun") || n.startsWith("wg")
            }
        }

        private fun sortPriority(name: String): Int {
            val n = name.lowercase()
            return when {
                n.startsWith("ap") || n.startsWith("swlan") -> 0
                n.startsWith("wlan") -> 1
                n.startsWith("eth") || n.startsWith("rndis") -> 2
                n.startsWith("tun") || n.startsWith("wg") -> 3
                else -> 4
            }
        }
    }
}
`,
    },
    {
      path: `${base}/proxy/SocketRelay.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Bidirectional socket stream copier with atomic traffic metering and clean coroutine cancellation.',
      content: `package ${pkg}.proxy

import ${pkg}.core.TrafficMeter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.io.InputStream
import java.io.OutputStream
import java.net.Socket

object SocketRelay {
    private const val BUFFER_SIZE = 8192

    suspend fun relay(
        client: Socket,
        remote: Socket,
        meter: TrafficMeter
    ) = coroutineScope {
        val uploadJob = launch(Dispatchers.IO) {
            copyStream(
                input = client.getInputStream(),
                output = remote.getOutputStream(),
                onBytes = meter::addSent
            )
            runCatching { remote.shutdownOutput() }
        }
        val downloadJob = launch(Dispatchers.IO) {
            copyStream(
                input = remote.getInputStream(),
                output = client.getOutputStream(),
                onBytes = meter::addReceived
            )
            runCatching { client.shutdownOutput() }
        }
        uploadJob.join()
        downloadJob.join()
    }

    private suspend fun copyStream(
        input: InputStream,
        output: OutputStream,
        onBytes: (Long) -> Unit
    ) = withContext(Dispatchers.IO) {
        val buffer = ByteArray(BUFFER_SIZE)
        try {
            while (true) {
                val read = input.read(buffer)
                if (read <= 0) break
                output.write(buffer, 0, read)
                output.flush()
                onBytes(read.toLong())
            }
        } catch (_: Exception) {
            // Normal socket close or reset
        }
    }
}
`,
    },
    {
      path: `${base}/proxy/HttpProxyServer.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'HTTP/HTTPS proxy with its own SupervisorJob coroutine scope, full socket tracking, and guaranteed close on stop.',
      content: `package ${pkg}.proxy

import ${pkg}.core.SessionLogger
import ${pkg}.core.TrafficMeter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URI
import java.util.Base64
import java.util.concurrent.ConcurrentHashMap

class HttpProxyServer(
    val bindAddress: String = "0.0.0.0",
    val port: Int,
    private val authEnabled: Boolean,
    private val username: String,
    private val password: String,
    private val meter: TrafficMeter,
    private val logger: SessionLogger
) {
    private var serverScope: CoroutineScope? = null
    private var serverSocket: ServerSocket? = null
    private val openSockets = ConcurrentHashMap.newKeySet<Socket>()

    @Volatile
    var isRunning: Boolean = false
        private set

    fun start() {
        stop()
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val socket = ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(InetAddress.getByName(bindAddress), port), 64)
        }
        serverScope = scope
        serverSocket = socket
        isRunning = true
        logger.info("HTTP", "Listening on $bindAddress:$port (auth=\${if (authEnabled) "on" else "off"})")

        scope.launch {
            while (isActive && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                openSockets.add(client)
                launch { handleClient(client) }
            }
        }
    }

    fun stop() {
        val wasOpen = serverSocket != null || openSockets.isNotEmpty()
        isRunning = false
        runCatching { serverSocket?.close() }
        serverSocket = null
        openSockets.forEach { sock -> runCatching { sock.close() } }
        openSockets.clear()
        serverScope?.cancel()
        serverScope = null
        if (wasOpen) {
            logger.info("HTTP", "Stopped and closed all sockets on port $port")
        }
    }

    private suspend fun handleClient(client: Socket) {
        meter.onConnectionOpened()
        client.soTimeout = 60_000
        try {
            val input = BufferedInputStream(client.getInputStream())
            val output = client.getOutputStream()

            val headerBytes = readHeaders(input) ?: return
            val headerText = headerBytes.toString(Charsets.ISO_8859_1)
            val lines = headerText.split("\\r\\n").filter { it.isNotEmpty() }
            if (lines.isEmpty()) return

            val parts = lines.first().split(" ")
            if (parts.size < 3) return
            val method = parts[0].uppercase()
            val target = parts[1]
            val version = parts[2]
            val headers = parseHeaders(lines.drop(1))

            if (authEnabled && !isAuthorized(headers["proxy-authorization"], username, password)) {
                val resp = (
                    "HTTP/1.1 407 Proxy Authentication Required\\r\\n" +
                        "Proxy-Authenticate: Basic realm=\\"ProxyRelay\\"\\r\\n" +
                        "Connection: close\\r\\n" +
                        "Content-Length: 0\\r\\n\\r\\n"
                    ).toByteArray(Charsets.ISO_8859_1)
                output.write(resp)
                output.flush()
                logger.warn("HTTP", "407 auth rejected from \${client.inetAddress.hostAddress}")
                return
            }

            if (method == "CONNECT") {
                val (host, targetPort) = parseConnectTarget(target) ?: return
                val remote = Socket()
                openSockets.add(remote)
                try {
                    remote.connect(InetSocketAddress(host, targetPort), 15_000)
                    remote.soTimeout = 60_000
                    val ok = "HTTP/1.1 200 Connection Established\\r\\n\\r\\n"
                        .toByteArray(Charsets.ISO_8859_1)
                    output.write(ok)
                    output.flush()
                    meter.addReceived(ok.size.toLong())
                    logger.info("HTTP", "CONNECT $host:$targetPort")
                    SocketRelay.relay(client, remote, meter)
                } finally {
                    openSockets.remove(remote)
                    runCatching { remote.close() }
                }
            } else {
                val uri = runCatching { URI(target) }.getOrNull()
                val hostHeader = headers["host"]
                val host = uri?.host ?: hostHeader?.substringBefore(":") ?: return
                val targetPort = when {
                    uri != null && uri.port > 0 -> uri.port
                    hostHeader != null && hostHeader.contains(":") ->
                        hostHeader.substringAfter(":").toIntOrNull() ?: 80
                    else -> 80
                }
                val originPath = buildOriginPath(uri, target)

                val remote = Socket()
                openSockets.add(remote)
                try {
                    remote.connect(InetSocketAddress(host, targetPort), 15_000)
                    remote.soTimeout = 60_000
                    val remoteOut = remote.getOutputStream()

                    val forwardedHeaders = StringBuilder()
                    forwardedHeaders.append("$method $originPath $version\\r\\n")
                    lines.drop(1).forEach { line ->
                        val lower = line.substringBefore(":").trim().lowercase()
                        if (lower != "proxy-authorization" && lower != "proxy-connection" && lower != "connection") {
                            forwardedHeaders.append(line).append("\\r\\n")
                        }
                    }
                    forwardedHeaders.append("Connection: close\\r\\n\\r\\n")
                    val headBytes = forwardedHeaders.toString().toByteArray(Charsets.ISO_8859_1)
                    remoteOut.write(headBytes)
                    remoteOut.flush()
                    meter.addSent(headBytes.size.toLong())

                    logger.info("HTTP", "$method $host:$targetPort$originPath")
                    SocketRelay.relay(client, remote, meter)
                } finally {
                    openSockets.remove(remote)
                    runCatching { remote.close() }
                }
            }
        } catch (e: Exception) {
            if (isRunning) {
                logger.warn("HTTP", e.message ?: "Connection error")
            }
        } finally {
            openSockets.remove(client)
            runCatching { client.close() }
            meter.onConnectionClosed()
        }
    }

    private fun readHeaders(input: BufferedInputStream): ByteArray? {
        val out = ByteArrayOutputStream()
        var state = 0
        while (out.size() < 32_768) {
            val b = input.read()
            if (b == -1) return null
            out.write(b)
            state = when (state) {
                0 -> if (b == '\\r'.code) 1 else 0
                1 -> if (b == '\\n'.code) 2 else if (b == '\\r'.code) 1 else 0
                2 -> if (b == '\\r'.code) 3 else 0
                3 -> if (b == '\\n'.code) return out.toByteArray() else 0
                else -> 0
            }
        }
        return null
    }

    companion object {
        fun parseHeaders(headerLines: List<String>): Map<String, String> {
            val map = mutableMapOf<String, String>()
            for (line in headerLines) {
                val idx = line.indexOf(':')
                if (idx > 0) {
                    map[line.substring(0, idx).trim().lowercase()] = line.substring(idx + 1).trim()
                }
            }
            return map
        }

        fun parseConnectTarget(target: String): Pair<String, Int>? {
            val idx = target.lastIndexOf(':')
            if (idx <= 0 || idx == target.lastIndex) return null
            val host = target.substring(0, idx).removeSurrounding("[", "]")
            val port = target.substring(idx + 1).toIntOrNull() ?: return null
            if (port !in 1..65535) return null
            return host to port
        }

        fun buildOriginPath(uri: URI?, fallback: String): String {
            if (uri == null || uri.scheme == null) return fallback
            val path = uri.rawPath.takeUnless { it.isNullOrEmpty() } ?: "/"
            val query = uri.rawQuery?.let { "?$it" } ?: ""
            return path + query
        }

        fun isAuthorized(headerValue: String?, expectedUser: String, expectedPass: String): Boolean {
            if (headerValue.isNullOrBlank()) return false
            if (!headerValue.startsWith("Basic ", ignoreCase = true)) return false
            val encoded = headerValue.substring(6).trim()
            val decoded = runCatching {
                String(Base64.getDecoder().decode(encoded), Charsets.UTF_8)
            }.getOrNull() ?: return false
            val sep = decoded.indexOf(':')
            if (sep < 0) return false
            return decoded.substring(0, sep) == expectedUser &&
                decoded.substring(sep + 1) == expectedPass
        }
    }
}
`,
    },
    {
      path: `${base}/proxy/SocksProxyServer.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'SOCKS5/4 proxy with its own SupervisorJob coroutine scope, full socket tracking, and guaranteed close on stop.',
      content: `package ${pkg}.proxy

import ${pkg}.core.SessionLogger
import ${pkg}.core.TrafficMeter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.DataInputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap

class SocksProxyServer(
    val bindAddress: String = "0.0.0.0",
    val port: Int,
    private val authEnabled: Boolean,
    private val username: String,
    private val password: String,
    private val meter: TrafficMeter,
    private val logger: SessionLogger
) {
    private var serverScope: CoroutineScope? = null
    private var serverSocket: ServerSocket? = null
    private val openSockets = ConcurrentHashMap.newKeySet<Socket>()

    @Volatile
    var isRunning: Boolean = false
        private set

    fun start() {
        stop()
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val socket = ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(InetAddress.getByName(bindAddress), port), 64)
        }
        serverScope = scope
        serverSocket = socket
        isRunning = true
        logger.info("SOCKS", "Listening on $bindAddress:$port (v5+v4 fallback, auth=\${if (authEnabled) "on" else "off"})")

        scope.launch {
            while (isActive && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                openSockets.add(client)
                launch { handleClient(client) }
            }
        }
    }

    fun stop() {
        val wasOpen = serverSocket != null || openSockets.isNotEmpty()
        isRunning = false
        runCatching { serverSocket?.close() }
        serverSocket = null
        openSockets.forEach { sock -> runCatching { sock.close() } }
        openSockets.clear()
        serverScope?.cancel()
        serverScope = null
        if (wasOpen) {
            logger.info("SOCKS", "Stopped and closed all sockets on port $port")
        }
    }

    private suspend fun handleClient(client: Socket) {
        meter.onConnectionOpened()
        client.soTimeout = 60_000
        try {
            val input = DataInputStream(client.getInputStream())
            val output = client.getOutputStream()

            val version = input.readUnsignedByte()
            when (version) {
                SOCKS5_VERSION -> handleSocks5(client, input, output)
                SOCKS4_VERSION -> handleSocks4(client, input, output)
                else -> logger.warn("SOCKS", "Unsupported SOCKS version: $version")
            }
        } catch (e: Exception) {
            if (isRunning) {
                logger.warn("SOCKS", e.message ?: "SOCKS session error")
            }
        } finally {
            openSockets.remove(client)
            runCatching { client.close() }
            meter.onConnectionClosed()
        }
    }

    private suspend fun handleSocks5(client: Socket, input: DataInputStream, output: OutputStream) {
        val methodCount = input.readUnsignedByte()
        val methods = ByteArray(methodCount)
        input.readFully(methods)

        val requiredMethod = if (authEnabled) METHOD_USER_PASS else METHOD_NO_AUTH
        if (!methods.contains(requiredMethod)) {
            output.write(byteArrayOf(SOCKS5_VERSION.toByte(), METHOD_NO_ACCEPTABLE))
            output.flush()
            logger.warn("SOCKS", "No acceptable auth method from \${client.inetAddress.hostAddress}")
            return
        }

        output.write(byteArrayOf(SOCKS5_VERSION.toByte(), requiredMethod))
        output.flush()

        if (authEnabled) {
            val authVer = input.readUnsignedByte()
            val uLen = input.readUnsignedByte()
            val uBytes = ByteArray(uLen)
            input.readFully(uBytes)
            val pLen = input.readUnsignedByte()
            val pBytes = ByteArray(pLen)
            input.readFully(pBytes)

            val user = String(uBytes, Charsets.UTF_8)
            val pass = String(pBytes, Charsets.UTF_8)
            val ok = authVer == 0x01 && user == username && pass == password
            output.write(byteArrayOf(0x01, if (ok) 0x00 else 0x01))
            output.flush()
            if (!ok) {
                logger.warn("SOCKS", "SOCKS5 auth failed for user '$user'")
                return
            }
        }

        val ver = input.readUnsignedByte()
        val cmd = input.readUnsignedByte()
        input.readUnsignedByte()
        val atyp = input.readUnsignedByte()
        if (ver != SOCKS5_VERSION || cmd != CMD_CONNECT) {
            sendSocks5Reply(output, 0x07)
            return
        }

        val host = when (atyp) {
            ATYP_IPV4 -> {
                val addr = ByteArray(4)
                input.readFully(addr)
                InetAddress.getByAddress(addr).hostAddress ?: return
            }
            ATYP_DOMAIN -> {
                val len = input.readUnsignedByte()
                val domainBytes = ByteArray(len)
                input.readFully(domainBytes)
                String(domainBytes, Charsets.UTF_8)
            }
            ATYP_IPV6 -> {
                val addr = ByteArray(16)
                input.readFully(addr)
                InetAddress.getByAddress(addr).hostAddress ?: return
            }
            else -> {
                sendSocks5Reply(output, 0x08)
                return
            }
        }
        val targetPort = input.readUnsignedShort()

        val remote = Socket()
        openSockets.add(remote)
        try {
            remote.connect(InetSocketAddress(host, targetPort), 15_000)
            remote.soTimeout = 60_000
            sendSocks5Reply(output, 0x00)
            logger.info("SOCKS", "SOCKS5 CONNECT $host:$targetPort")
            SocketRelay.relay(client, remote, meter)
        } catch (e: Exception) {
            runCatching { sendSocks5Reply(output, 0x04) }
            throw e
        } finally {
            openSockets.remove(remote)
            runCatching { remote.close() }
        }
    }

    private suspend fun handleSocks4(client: Socket, input: DataInputStream, output: OutputStream) {
        if (authEnabled) {
            output.write(byteArrayOf(0x00, 0x5B, 0, 0, 0, 0, 0, 0))
            output.flush()
            logger.warn("SOCKS", "Rejected SOCKS4 client because SOCKS auth is enabled")
            return
        }

        val cmd = input.readUnsignedByte()
        val targetPort = input.readUnsignedShort()
        val ipBytes = ByteArray(4)
        input.readFully(ipBytes)
        readNullTerminatedString(input)

        if (cmd != CMD_CONNECT) {
            output.write(byteArrayOf(0x00, 0x5B, 0, 0, 0, 0, 0, 0))
            output.flush()
            return
        }

        val isSocks4a = ipBytes[0].toInt() == 0 && ipBytes[1].toInt() == 0 &&
            ipBytes[2].toInt() == 0 && ipBytes[3].toInt() != 0
        val host = if (isSocks4a) {
            readNullTerminatedString(input)
        } else {
            InetAddress.getByAddress(ipBytes).hostAddress ?: return
        }

        val remote = Socket()
        openSockets.add(remote)
        try {
            remote.connect(InetSocketAddress(host, targetPort), 15_000)
            remote.soTimeout = 60_000
            output.write(byteArrayOf(0x00, 0x5A, 0, 0, 0, 0, 0, 0))
            output.flush()
            logger.info("SOCKS", "SOCKS4 CONNECT $host:$targetPort")
            SocketRelay.relay(client, remote, meter)
        } catch (e: Exception) {
            runCatching { output.write(byteArrayOf(0x00, 0x5B, 0, 0, 0, 0, 0, 0)) }
            throw e
        } finally {
            openSockets.remove(remote)
            runCatching { remote.close() }
        }
    }

    private fun readNullTerminatedString(input: DataInputStream): String {
        val sb = StringBuilder()
        while (sb.length < 512) {
            val b = input.readUnsignedByte()
            if (b == 0) break
            sb.append(b.toChar())
        }
        return sb.toString()
    }

    private fun sendSocks5Reply(output: OutputStream, replyCode: Int) {
        val reply = byteArrayOf(
            SOCKS5_VERSION.toByte(),
            replyCode.toByte(),
            0x00,
            ATYP_IPV4.toByte(),
            0, 0, 0, 0,
            0, 0
        )
        output.write(reply)
        output.flush()
    }

    companion object {
        const val SOCKS5_VERSION = 0x05
        const val SOCKS4_VERSION = 0x04
        const val CMD_CONNECT = 0x01
        const val ATYP_IPV4 = 0x01
        const val ATYP_DOMAIN = 0x03
        const val ATYP_IPV6 = 0x04
        const val METHOD_NO_AUTH: Byte = 0x00
        const val METHOD_USER_PASS: Byte = 0x02
        const val METHOD_NO_ACCEPTABLE: Byte = 0xFF.toByte()

        fun buildSocks5Greeting(useAuth: Boolean): ByteArray {
            return if (useAuth) byteArrayOf(0x05, 0x02, 0x00, 0x02) else byteArrayOf(0x05, 0x01, 0x00)
        }
    }
}
`,
    },
    {
      path: `${base}/proxy/PacHttpServer.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'PAC HTTP server with its own SupervisorJob coroutine scope, full socket tracking, and guaranteed close on stop.',
      content: `package ${pkg}.proxy

import ${pkg}.core.SessionLogger
import ${pkg}.core.TrafficMeter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ConcurrentHashMap

class PacHttpServer(
    val bindAddress: String = "0.0.0.0",
    val port: Int,
    private val httpProxyPortProvider: () -> Int,
    private val socksProxyPortProvider: () -> Int = { ${config.socksPort} },
    private val authEnabled: Boolean = false,
    private val username: String = "",
    private val password: String = "",
    private val meter: TrafficMeter,
    private val logger: SessionLogger
) {
    private var serverScope: CoroutineScope? = null
    private var serverSocket: ServerSocket? = null
    private val openSockets = ConcurrentHashMap.newKeySet<Socket>()

    @Volatile
    var isRunning: Boolean = false
        private set

    fun start() {
        stop()
        val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
        val socket = ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(InetAddress.getByName(bindAddress), port), 32)
        }
        serverScope = scope
        serverSocket = socket
        isRunning = true
        logger.info("PAC", "Listening on $bindAddress:$port (/proxy.pac & /setup, auth=\${if (authEnabled) "on" else "off"})")

        scope.launch {
            while (isActive && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                openSockets.add(client)
                launch { handleClient(client) }
            }
        }
    }

    fun stop() {
        val wasOpen = serverSocket != null || openSockets.isNotEmpty()
        isRunning = false
        runCatching { serverSocket?.close() }
        serverSocket = null
        openSockets.forEach { sock -> runCatching { sock.close() } }
        openSockets.clear()
        serverScope?.cancel()
        serverScope = null
        if (wasOpen) {
            logger.info("PAC", "Stopped and closed all sockets on port $port")
        }
    }

    private fun handleClient(client: Socket) {
        meter.onConnectionOpened()
        try {
            client.soTimeout = 10_000
            val reader = BufferedReader(InputStreamReader(client.getInputStream(), Charsets.ISO_8859_1))
            val requestLine = reader.readLine() ?: return
            var hostHeader: String? = null
            var authHeader: String? = null
            while (true) {
                val line = reader.readLine() ?: break
                if (line.isEmpty()) break
                if (line.startsWith("Host:", ignoreCase = true)) {
                    hostHeader = line.substring(5).trim().substringBefore(":")
                } else if (line.startsWith("Authorization:", ignoreCase = true)) {
                    authHeader = line.substring(14).trim()
                }
            }

            if (authEnabled && !HttpProxyServer.isAuthorized(authHeader, username, password)) {
                val unauth = "HTTP/1.1 401 Unauthorized\\r\\n" +
                    "WWW-Authenticate: Basic realm=\\"ProxyRelay\\"\\r\\n" +
                    "Content-Length: 0\\r\\n" +
                    "Connection: close\\r\\n\\r\\n"
                val out = unauth.toByteArray(Charsets.ISO_8859_1)
                client.getOutputStream().write(out)
                client.getOutputStream().flush()
                logger.warn("PAC", "401 auth rejected")
                return
            }

            val proxyHost = hostHeader.takeUnless { it.isNullOrBlank() }
                ?: client.localAddress.hostAddress
                ?: "127.0.0.1"
            val httpPort = httpProxyPortProvider()
            val socksPort = socksProxyPortProvider()
            val rawPath = requestLine.split(" ").getOrNull(1) ?: "/"
            val path = rawPath.substringBefore("?")

            val response = when (path) {
                "/proxy.pac" -> {
                    val body = buildPacScript(proxyHost, httpPort)
                    buildHttpResponse("200 OK", "application/x-ns-proxy-autoconfig; charset=utf-8", body)
                }
                "/setup", "/" -> {
                    val body = buildSetupHtml(proxyHost, httpPort, socksPort, port)
                    buildHttpResponse("200 OK", "text/html; charset=utf-8", body)
                }
                else -> {
                    buildHttpResponse(
                        "404 Not Found",
                        "text/plain; charset=utf-8",
                        "Use /proxy.pac or /setup\\n"
                    )
                }
            }

            val bytes = response.toByteArray(Charsets.UTF_8)
            client.getOutputStream().write(bytes)
            client.getOutputStream().flush()
            meter.addReceived(bytes.size.toLong())
            logger.info("PAC", "Served $path ($proxyHost -> HTTP :$httpPort)")
        } catch (e: Exception) {
            if (isRunning) {
                logger.warn("PAC", e.message ?: "PAC request error")
            }
        } finally {
            openSockets.remove(client)
            runCatching { client.close() }
            meter.onConnectionClosed()
        }
    }

    private fun buildHttpResponse(status: String, contentType: String, body: String): String {
        val len = body.toByteArray(Charsets.UTF_8).size
        return "HTTP/1.1 $status\\r\\n" +
            "Content-Type: $contentType\\r\\n" +
            "Content-Length: $len\\r\\n" +
            "Cache-Control: no-store\\r\\n" +
            "Connection: close\\r\\n\\r\\n$body"
    }

    companion object {
        fun buildPacScript(proxyHost: String, httpProxyPort: Int): String = """
            function FindProxyForURL(url, host) {
              if (
                isPlainHostName(host) ||
                dnsDomainIs(host, ".local") ||
                isInNet(host, "127.0.0.0", "255.0.0.0") ||
                isInNet(host, "10.0.0.0", "255.0.0.0") ||
                isInNet(host, "172.16.0.0", "255.240.0.0") ||
                isInNet(host, "192.168.0.0", "255.255.0.0")
              ) {
                return "DIRECT";
              }
              return "PROXY $proxyHost:$httpProxyPort; DIRECT";
            }
        """.trimIndent() + "\\n"

        fun buildSetupHtml(
            proxyHost: String,
            httpProxyPort: Int,
            socksProxyPort: Int,
            pacPort: Int
        ): String {
            val safeHost = proxyHost
                .let { java.lang.String.valueOf(it) }
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;")
            val httpStr = String.format(java.util.Locale.ROOT, "%d", httpProxyPort)
            val socksStr = String.format(java.util.Locale.ROOT, "%d", socksProxyPort)
            val pacStr = String.format(java.util.Locale.ROOT, "%d", pacPort)
            val pacUrl = "http://$safeHost:$pacStr/proxy.pac"
            return """
<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${config.appName.trim() || 'ProxyRelay'} Setup</title>
<style>
  body{font-family:system-ui,-apple-system,sans-serif;background:#F7F8FA;color:#0F172A;margin:0;padding:24px;line-height:1.5}
  main{max-width:560px;margin:0 auto}
  h1{font-size:22px;margin:0 0 6px}
  p.lead{color:#475569;font-size:14px;margin:0 0 20px}
  section{background:#fff;border:1px solid #E2E8F0;border-radius:12px;padding:18px;margin-bottom:14px}
  h2{font-size:16px;margin:0 0 6px}
  .row{display:flex;gap:8px;align-items:center;margin:10px 0}
  code{flex:1;background:#F1F5F9;padding:8px 10px;border-radius:8px;font-family:ui-monospace,monospace;font-size:13px;word-break:break-all}
  button{background:#2563EB;color:#fff;border:0;border-radius:8px;padding:8px 14px;font-weight:600;font-size:13px;cursor:pointer}
  button:active{opacity:.85}
  .hint{font-size:12px;color:#475569;margin:8px 0 0}
  .grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px}
  .kv{background:#F1F5F9;padding:8px 10px;border-radius:8px;font-family:ui-monospace,monospace;font-size:13px}
  .label{display:block;font-family:system-ui,sans-serif;font-size:11px;color:#64748B;margin-bottom:2px}
</style>
</head>
<body>
<main>
  <h1>${config.appName.trim() || 'ProxyRelay'} Client Setup</h1>
  <p class="lead">Configure this device using either option below.</p>
  <section>
    <h2>1. Automatic (PAC script)</h2>
    <div class="row">
      <code id="pac">$pacUrl</code>
      <button type="button" onclick="copyText('pac',this)">Copy</button>
    </div>
    <p class="hint">On Windows: Settings, Network &amp; Internet, Proxy, Use setup script.</p>
  </section>
  <section>
    <h2>2. Manual (IP and port)</h2>
    <div class="grid">
      <div class="kv"><span class="label">IP address</span><span id="host">$safeHost</span></div>
      <div class="kv"><span class="label">HTTP port</span><span id="hport">$httpStr</span></div>
    </div>
    <div class="row">
      <code id="hp">$safeHost:$httpStr</code>
      <button type="button" onclick="copyText('hp',this)">Copy</button>
    </div>
    <p class="hint">SOCKS5/4 port: $socksStr</p>
  </section>
</main>
<script>
function copyText(id,btn){
  var text=document.getElementById(id).textContent;
  if(navigator.clipboard){navigator.clipboard.writeText(text);}
  var old=btn.textContent;btn.textContent='Copied';
  setTimeout(function(){btn.textContent=old;},1400);
}
</script>
</body>
</html>
            """.trimIndent()
        }
    }
}
`,
    },
    {
      path: `${base}/proxy/UpstreamProxyTester.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Client-tab test runner that opens a real socket through an upstream HTTP, SOCKS5, or SOCKS4 proxy and returns status, latency, and response preview.',
      content: `package ${pkg}.proxy

import ${pkg}.model.UpstreamTestResult
import ${pkg}.model.UpstreamType
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.BufferedReader
import java.io.DataInputStream
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.Socket
import java.net.URI
import java.util.Base64

object UpstreamProxyTester {
    suspend fun test(
        type: UpstreamType,
        proxyHost: String,
        proxyPort: Int,
        username: String,
        password: String,
        targetUrl: String
    ): UpstreamTestResult = withContext(Dispatchers.IO) {
        val startedAt = System.currentTimeMillis()
        try {
            val uri = URI(targetUrl.trim())
            val targetHost = uri.host ?: throw IllegalArgumentException("Invalid target URL host")
            val isHttps = uri.scheme.equals("https", ignoreCase = true)
            val targetPort = if (uri.port > 0) uri.port else if (isHttps) 443 else 80
            val path = (uri.rawPath?.takeIf { it.isNotEmpty() } ?: "/") +
                (uri.rawQuery?.let { "?$it" } ?: "")

            Socket().use { socket ->
                socket.connect(InetSocketAddress(proxyHost.trim(), proxyPort), 10_000)
                socket.soTimeout = 10_000

                val out = socket.getOutputStream()
                val reader = BufferedReader(InputStreamReader(socket.getInputStream(), Charsets.ISO_8859_1))

                when (type) {
                    UpstreamType.HTTP -> {
                        val authLine = if (username.isNotEmpty()) {
                            val token = Base64.getEncoder()
                                .encodeToString("$username:$password".toByteArray(Charsets.UTF_8))
                            "Proxy-Authorization: Basic $token\\r\\n"
                        } else ""

                        val req = if (isHttps) {
                            "CONNECT $targetHost:$targetPort HTTP/1.1\\r\\n" +
                                "Host: $targetHost:$targetPort\\r\\n" +
                                authLine +
                                "\\r\\n"
                        } else {
                            "GET $targetUrl HTTP/1.1\\r\\n" +
                                "Host: $targetHost\\r\\n" +
                                authLine +
                                "Connection: close\\r\\n\\r\\n"
                        }
                        out.write(req.toByteArray(Charsets.ISO_8859_1))
                        out.flush()
                    }
                    UpstreamType.SOCKS5 -> {
                        val input = DataInputStream(socket.getInputStream())
                        val useAuth = username.isNotEmpty()
                        out.write(SocksProxyServer.buildSocks5Greeting(useAuth))
                        out.flush()
                        val ver = input.readUnsignedByte()
                        val method = input.readUnsignedByte()
                        if (ver != 5 || method == 0xFF) {
                            throw IllegalStateException("SOCKS5 handshake rejected (method=$method)")
                        }
                        if (method == 2) {
                            val u = username.toByteArray(Charsets.UTF_8)
                            val p = password.toByteArray(Charsets.UTF_8)
                            out.write(byteArrayOf(0x01, u.size.toByte()) + u + byteArrayOf(p.size.toByte()) + p)
                            out.flush()
                            input.readUnsignedByte()
                            if (input.readUnsignedByte() != 0) {
                                throw IllegalStateException("SOCKS5 authentication failed")
                            }
                        }
                        val hostBytes = targetHost.toByteArray(Charsets.UTF_8)
                        val req = byteArrayOf(0x05, 0x01, 0x00, 0x03, hostBytes.size.toByte()) +
                            hostBytes +
                            byteArrayOf(((targetPort shr 8) and 0xFF).toByte(), (targetPort and 0xFF).toByte())
                        out.write(req)
                        out.flush()
                        input.readUnsignedByte()
                        val rep = input.readUnsignedByte()
                        input.readUnsignedByte()
                        when (input.readUnsignedByte()) {
                            1 -> input.readFully(ByteArray(4))
                            3 -> input.readFully(ByteArray(input.readUnsignedByte()))
                            4 -> input.readFully(ByteArray(16))
                        }
                        input.readUnsignedShort()
                        if (rep != 0) throw IllegalStateException("SOCKS5 CONNECT failed (code=$rep)")
                        if (!isHttps) {
                            val httpReq = "GET $path HTTP/1.1\\r\\nHost: $targetHost\\r\\nConnection: close\\r\\n\\r\\n"
                            out.write(httpReq.toByteArray(Charsets.ISO_8859_1))
                            out.flush()
                        }
                    }
                    UpstreamType.SOCKS4 -> {
                        val input = DataInputStream(socket.getInputStream())
                        val resolved = InetAddress.getByName(targetHost).address
                        val req = byteArrayOf(
                            0x04, 0x01,
                            ((targetPort shr 8) and 0xFF).toByte(),
                            (targetPort and 0xFF).toByte()
                        ) + resolved + byteArrayOf(0x00)
                        out.write(req)
                        out.flush()
                        input.readUnsignedByte()
                        val status = input.readUnsignedByte()
                        input.readFully(ByteArray(6))
                        if (status != 0x5A) throw IllegalStateException("SOCKS4 CONNECT failed (code=$status)")
                        if (!isHttps) {
                            val httpReq = "GET $path HTTP/1.1\\r\\nHost: $targetHost\\r\\nConnection: close\\r\\n\\r\\n"
                            out.write(httpReq.toByteArray(Charsets.ISO_8859_1))
                            out.flush()
                        }
                    }
                }

                val latency = System.currentTimeMillis() - startedAt
                if (isHttps && type != UpstreamType.HTTP) {
                    return@withContext UpstreamTestResult(
                        success = true,
                        statusLine = "Tunnel established to $targetHost:$targetPort",
                        latencyMs = latency,
                        bodyPreview = "Raw TCP socket connected through $type proxy."
                    )
                }

                val statusLine = reader.readLine() ?: "Connected (no HTTP status returned)"
                val body = buildString {
                    var count = 0
                    while (count < 16) {
                        val line = reader.readLine() ?: break
                        append(line).append("\\n")
                        count++
                    }
                }.trim()

                val ok = statusLine.contains(" 200") || statusLine.contains("200 OK") || statusLine.contains("Established")
                UpstreamTestResult(
                    success = ok,
                    statusLine = statusLine,
                    latencyMs = latency,
                    bodyPreview = body.ifEmpty { "(empty response)" }
                )
            }
        } catch (e: Exception) {
            UpstreamTestResult(
                success = false,
                statusLine = "Connection failed",
                latencyMs = System.currentTimeMillis() - startedAt,
                bodyPreview = "",
                error = e.message ?: e.javaClass.simpleName
            )
        }
    }
}
`,
    },
    {
      path: `${base}/core/MdnsBroadcaster.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Advertises active proxy servers over mDNS using Android NsdManager so clients can connect by hostname.',
      content: `package ${pkg}.core

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import ${pkg}.model.ServerKind
import java.util.concurrent.ConcurrentHashMap

class MdnsBroadcaster(
    context: Context,
    private val logger: SessionLogger
) {
    private val nsdManager = context.applicationContext.getSystemService(Context.NSD_SERVICE) as NsdManager
    private val listeners = ConcurrentHashMap<ServerKind, NsdManager.RegistrationListener>()
    private val activeSignatures = ConcurrentHashMap<ServerKind, String>()

    fun sync(kind: ServerKind, shouldAdvertise: Boolean, hostname: String, port: Int) {
        if (!shouldAdvertise) {
            unregister(kind)
            return
        }
        val cleanName = sanitizeServiceName(hostname, kind)
        val signature = "$cleanName:$port"
        if (activeSignatures[kind] == signature && listeners.containsKey(kind)) return

        unregister(kind)

        val serviceType = when (kind) {
            ServerKind.HTTP -> "_http._tcp."
            ServerKind.SOCKS -> "_socks._tcp."
            ServerKind.PAC -> "_http._tcp."
        }
        val info = NsdServiceInfo().apply {
            serviceName = cleanName
            this.serviceType = serviceType
            this.port = port
        }

        val listener = object : NsdManager.RegistrationListener {
            override fun onServiceRegistered(serviceInfo: NsdServiceInfo) {
                logger.info(kind.name, "mDNS registered: \${serviceInfo.serviceName}.local (:$port)")
            }

            override fun onRegistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
                logger.warn(kind.name, "mDNS registration failed (code=$errorCode)")
                listeners.remove(kind)
                activeSignatures.remove(kind)
            }

            override fun onServiceUnregistered(serviceInfo: NsdServiceInfo) {
                logger.info(kind.name, "mDNS unregistered: \${serviceInfo.serviceName}.local")
            }

            override fun onUnregistrationFailed(serviceInfo: NsdServiceInfo, errorCode: Int) {
                logger.warn(kind.name, "mDNS unregister failed (code=$errorCode)")
            }
        }

        runCatching {
            nsdManager.registerService(info, NsdManager.PROTOCOL_DNS_SD, listener)
            listeners[kind] = listener
            activeSignatures[kind] = signature
        }.onFailure { err ->
            logger.warn(kind.name, "mDNS unavailable: \${err.message ?: err.javaClass.simpleName}")
        }
    }

    fun unregister(kind: ServerKind) {
        val listener = listeners.remove(kind)
        activeSignatures.remove(kind)
        if (listener != null) {
            runCatching { nsdManager.unregisterService(listener) }
        }
    }

    fun unregisterAll() {
        ServerKind.values().forEach { unregister(it) }
    }

    private fun sanitizeServiceName(raw: String, kind: ServerKind): String {
        val stripped = raw.trim().removeSuffix(".local").replace(Regex("[^a-zA-Z0-9-]"), "-")
            .trim('-')
        return if (stripped.isNotEmpty()) stripped.take(40) else "\${kind.name.lowercase()}-proxy"
    }
}
`,
    },
    {
      path: `${base}/receiver/BootCompletedReceiver.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'BroadcastReceiver for BOOT_COMPLETED that restarts servers with per-server autoStart enabled.',
      content: `package ${pkg}.receiver

import android.Manifest
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat
import ${pkg}.core.ProxyStateStore
import ${pkg}.data.ProxyPreferences
import ${pkg}.service.ProxyForegroundService

class BootCompletedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent?) {
        if (intent?.action != Intent.ACTION_BOOT_COMPLETED) return
        val prefs = ProxyPreferences(context)
        if (!prefs.anyServerAutoStart) return

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                context,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                prefs.serviceExpectedAlive = false
                prefs.lastSystemNotice = "Boot restart skipped: notification permission is required."
                ProxyStateStore.logger.warn("SVC", "Boot restart skipped (POST_NOTIFICATIONS denied)")
                return
            }
        }

        // Enable only the servers configured for Auto start on boot
        if (prefs.httpAutoStart) prefs.httpEnabled = true
        if (prefs.socksAutoStart) prefs.socksEnabled = true
        if (prefs.pacAutoStart) prefs.pacEnabled = true

        ProxyStateStore.loadFromPrefs(context, serviceIsRunning = false)
        val serviceIntent = Intent(context, ProxyForegroundService::class.java).apply {
            action = ProxyForegroundService.ACTION_BOOT_RESTART
        }
        runCatching {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(serviceIntent)
            } else {
                context.startService(serviceIntent)
            }
        }.onFailure { err ->
            prefs.serviceExpectedAlive = false
            prefs.lastSystemNotice = "Boot restart failed: \${err.message ?: "restricted by OS"}"
            ProxyStateStore.logger.error("SVC", "Boot restart blocked: \${err.message}")
        }
    }
}
`,
    },
    {
      path: `${base}/service/ProxyForegroundService.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Hardened Android 15 specialUse foreground service with per-server IP binding, optional Basic auth, mDNS broadcasting via NsdManager, Power save auto-pause/resume, and immediate rebinding.',
      content: `package ${pkg}.service

import android.app.Notification
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import ${pkg}.ProxyRelayApp
import ${pkg}.R
import ${pkg}.core.LatinDigits
import ${pkg}.core.MdnsBroadcaster
import ${pkg}.core.NetworkMonitor
import ${pkg}.core.ProxyStateStore
import ${pkg}.data.ProxyPreferences
import ${pkg}.model.BindErrorFormatter
import ${pkg}.model.ServerKind
import ${pkg}.model.ServerStatus
import ${pkg}.proxy.HttpProxyServer
import ${pkg}.proxy.PacHttpServer
import ${pkg}.proxy.SocksProxyServer
import ${pkg}.ui.MainActivity
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

class ProxyForegroundService : Service() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var tickerJob: Job? = null
    private var rebindJob: Job? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var networkMonitor: NetworkMonitor? = null
    private var mdnsBroadcaster: MdnsBroadcaster? = null

    private var httpServer: HttpProxyServer? = null
    private var socksServer: SocksProxyServer? = null
    private var pacServer: PacHttpServer? = null

    override fun onCreate() {
        super.onCreate()
        ProxyStateStore.setServiceAlive(true)
        ProxyStateStore.loadFromPrefs(this, serviceIsRunning = true)
        mdnsBroadcaster = MdnsBroadcaster(this, ProxyStateStore.logger)

        networkMonitor = NetworkMonitor(this) { addresses, signatureChanged ->
            ProxyStateStore.setAddresses(addresses)
            val prefs = ProxyPreferences(this)
            if (signatureChanged && (ProxyStateStore.state.value.anyRunning || prefs.anyServerSavedEnabled)) {
                scheduleRebind()
            } else {
                updateNotification()
            }
        }.also { it.start() }

        tickerJob = serviceScope.launch {
            while (isActive) {
                ProxyStateStore.trafficMeter.tickOneSecond()
                delay(1000L)
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        // Must promote to foreground within 5 seconds on modern Android
        promoteToForeground()

        val prefs = ProxyPreferences(this)
        val timeFmt = SimpleDateFormat("HH:mm:ss", Locale.US)

        when (intent?.action) {
            ACTION_STOP_ALL -> {
                prefs.httpEnabled = false
                prefs.socksEnabled = false
                prefs.pacEnabled = false
                prefs.serviceExpectedAlive = false
                ProxyStateStore.setSystemNotice(this, null, needsRestart = false)
                releaseAllResources(reason = "Stopped by user")
                stopSelf()
                return START_NOT_STICKY
            }

            ACTION_REBIND_SERVER -> {
                val kindName = intent.getStringExtra(EXTRA_SERVER_KIND)
                val targetKind = kindName?.let { runCatching { ServerKind.valueOf(it) }.getOrNull() }
                ProxyStateStore.loadFromPrefs(this, serviceIsRunning = true)
                syncServersWithPrefs(forceRebind = false, rebindKind = targetKind)
                updateWakeLock()
                updateNotification()
                if (!ProxyStateStore.state.value.anyRunning && !prefs.anyServerSavedEnabled) {
                    prefs.serviceExpectedAlive = false
                    releaseAllResources(reason = "No servers enabled")
                    stopSelf()
                    return START_NOT_STICKY
                }
            }

            null -> {
                // Process was killed and recreated by START_STICKY
                ProxyStateStore.loadFromPrefs(this, serviceIsRunning = true)
                val ts = LatinDigits.toLatinDigits(timeFmt.format(Date()))
                if (!prefs.anyServerSavedEnabled) {
                    prefs.serviceExpectedAlive = false
                    releaseAllResources(reason = "No enabled servers after restart")
                    stopSelf()
                    return START_NOT_STICKY
                }
                syncServersWithPrefs(forceRebind = true)
                updateWakeLock()
                val msg = "Service was killed and restarted by Android at $ts."
                ProxyStateStore.setSystemNotice(this, msg, needsRestart = false)
                ProxyStateStore.logger.warn("SVC", msg)
                updateNotification()
            }

            ACTION_BOOT_RESTART -> {
                ProxyStateStore.loadFromPrefs(this, serviceIsRunning = true)
                syncServersWithPrefs(forceRebind = true)
                updateWakeLock()
                val ts = LatinDigits.toLatinDigits(timeFmt.format(Date()))
                val msg = "Restarted saved servers after device boot ($ts)."
                ProxyStateStore.setSystemNotice(this, msg, needsRestart = false)
                ProxyStateStore.logger.info("SVC", msg)
                updateNotification()
            }

            else -> {
                ProxyStateStore.loadFromPrefs(this, serviceIsRunning = true)
                ProxyStateStore.setSystemNotice(this, null, needsRestart = false)
                syncServersWithPrefs(forceRebind = false)
                updateWakeLock()
                updateNotification()
                if (!ProxyStateStore.state.value.anyRunning && !prefs.anyServerSavedEnabled) {
                    prefs.serviceExpectedAlive = false
                    releaseAllResources(reason = "No servers running")
                    stopSelf()
                    return START_NOT_STICKY
                }
            }
        }

        prefs.serviceExpectedAlive = ProxyStateStore.state.value.anyRunning || prefs.anyServerSavedEnabled
        return START_STICKY
    }

    override fun onTaskRemoved(rootIntent: Intent?) {
        // Cleanly release sockets, mDNS, wake lock, and notification when user swipes away task
        val prefs = ProxyPreferences(this)
        prefs.serviceExpectedAlive = false
        ProxyStateStore.setSystemNotice(
            this,
            "Stopped because the app task was removed from Recents.",
            needsRestart = prefs.anyServerSavedEnabled
        )
        releaseAllResources(reason = "Task removed")
        stopSelf()
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        releaseAllResources(reason = "Service destroyed")
        networkMonitor?.stop()
        networkMonitor = null
        mdnsBroadcaster = null
        rebindJob?.cancel()
        tickerJob?.cancel()
        serviceScope.cancel()
        ProxyStateStore.setServiceAlive(false)
        super.onDestroy()
    }

    override fun onBind(intent: Intent?): IBinder? = null

    private fun promoteToForeground() {
        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            ServiceCompat.startForeground(
                this,
                NOTIFICATION_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            )
        } else {
            startForeground(NOTIFICATION_ID, notification)
        }
    }

    private fun scheduleRebind() {
        rebindJob?.cancel()
        rebindJob = serviceScope.launch {
            delay(500L)
            ProxyStateStore.logger.info("NET", "Network/hotspot changed — rebinding active listeners")
            syncServersWithPrefs(forceRebind = true)
            updateWakeLock()
            updateNotification()
        }
    }

    private fun syncServersWithPrefs(forceRebind: Boolean, rebindKind: ServerKind? = null) {
        val prefs = ProxyPreferences(this)
        val availableIps = NetworkMonitor.discoverIpv4Addresses().map { it.ipAddress }.toSet()

        // HTTP Proxy
        if (prefs.httpEnabled) {
            val bindIp = prefs.httpBindAddress.ifBlank { "0.0.0.0" }
            if (prefs.httpPowerSave && bindIp != "0.0.0.0" && bindIp !in availableIps) {
                httpServer?.stop()
                httpServer = null
                mdnsBroadcaster?.unregister(ServerKind.HTTP)
                val msg = "Power save: $bindIp unavailable"
                ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.STOPPED, msg)
                ProxyStateStore.logger.info("HTTP", msg)
            } else if (
                forceRebind ||
                rebindKind == ServerKind.HTTP ||
                httpServer == null ||
                httpServer?.port != prefs.httpPort ||
                httpServer?.bindAddress != bindIp ||
                httpServer?.isRunning != true
            ) {
                httpServer?.stop()
                httpServer = null
                try {
                    val server = HttpProxyServer(
                        bindAddress = bindIp,
                        port = prefs.httpPort,
                        authEnabled = prefs.httpAuthEnabled,
                        username = prefs.httpUsername,
                        password = prefs.httpPassword,
                        meter = ProxyStateStore.trafficMeter,
                        logger = ProxyStateStore.logger
                    )
                    server.start()
                    httpServer = server
                    ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.RUNNING, null)
                    ProxyStateStore.setLocalNetworkError(this, null)
                    mdnsBroadcaster?.sync(
                        ServerKind.HTTP,
                        prefs.httpBroadcastHostname,
                        prefs.httpHostname,
                        prefs.httpPort
                    )
                } catch (e: Exception) {
                    mdnsBroadcaster?.unregister(ServerKind.HTTP)
                    val realError = BindErrorFormatter.format(bindIp, prefs.httpPort, e)
                    ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.ERROR, realError)
                    if (BindErrorFormatter.isLocalNetworkPermissionBlock(e)) {
                        ProxyStateStore.setLocalNetworkError(this, realError)
                    }
                    ProxyStateStore.setSystemNotice(this, "HTTP bind failed: $realError", needsRestart = false)
                    ProxyStateStore.logger.error("HTTP", realError)
                }
            }
        } else {
            httpServer?.stop()
            httpServer = null
            mdnsBroadcaster?.unregister(ServerKind.HTTP)
            ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.STOPPED, null)
        }

        // SOCKS5/4 Proxy
        if (prefs.socksEnabled) {
            val bindIp = prefs.socksBindAddress.ifBlank { "0.0.0.0" }
            if (prefs.socksPowerSave && bindIp != "0.0.0.0" && bindIp !in availableIps) {
                socksServer?.stop()
                socksServer = null
                mdnsBroadcaster?.unregister(ServerKind.SOCKS)
                val msg = "Power save: $bindIp unavailable"
                ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.STOPPED, msg)
                ProxyStateStore.logger.info("SOCKS", msg)
            } else if (
                forceRebind ||
                rebindKind == ServerKind.SOCKS ||
                socksServer == null ||
                socksServer?.port != prefs.socksPort ||
                socksServer?.bindAddress != bindIp ||
                socksServer?.isRunning != true
            ) {
                socksServer?.stop()
                socksServer = null
                try {
                    val server = SocksProxyServer(
                        bindAddress = bindIp,
                        port = prefs.socksPort,
                        authEnabled = prefs.socksAuthEnabled,
                        username = prefs.socksUsername,
                        password = prefs.socksPassword,
                        meter = ProxyStateStore.trafficMeter,
                        logger = ProxyStateStore.logger
                    )
                    server.start()
                    socksServer = server
                    ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.RUNNING, null)
                    ProxyStateStore.setLocalNetworkError(this, null)
                    mdnsBroadcaster?.sync(
                        ServerKind.SOCKS,
                        prefs.socksBroadcastHostname,
                        prefs.socksHostname,
                        prefs.socksPort
                    )
                } catch (e: Exception) {
                    mdnsBroadcaster?.unregister(ServerKind.SOCKS)
                    val realError = BindErrorFormatter.format(bindIp, prefs.socksPort, e)
                    ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.ERROR, realError)
                    if (BindErrorFormatter.isLocalNetworkPermissionBlock(e)) {
                        ProxyStateStore.setLocalNetworkError(this, realError)
                    }
                    ProxyStateStore.setSystemNotice(this, "SOCKS bind failed: $realError", needsRestart = false)
                    ProxyStateStore.logger.error("SOCKS", realError)
                }
            }
        } else {
            socksServer?.stop()
            socksServer = null
            mdnsBroadcaster?.unregister(ServerKind.SOCKS)
            ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.STOPPED, null)
        }

        // PAC Server
        if (prefs.pacEnabled) {
            val bindIp = prefs.pacBindAddress.ifBlank { "0.0.0.0" }
            if (prefs.pacPowerSave && bindIp != "0.0.0.0" && bindIp !in availableIps) {
                pacServer?.stop()
                pacServer = null
                mdnsBroadcaster?.unregister(ServerKind.PAC)
                val msg = "Power save: $bindIp unavailable"
                ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.STOPPED, msg)
                ProxyStateStore.logger.info("PAC", msg)
            } else if (
                forceRebind ||
                rebindKind == ServerKind.PAC ||
                pacServer == null ||
                pacServer?.port != prefs.pacPort ||
                pacServer?.bindAddress != bindIp ||
                pacServer?.isRunning != true
            ) {
                pacServer?.stop()
                pacServer = null
                try {
                    val server = PacHttpServer(
                        bindAddress = bindIp,
                        port = prefs.pacPort,
                        httpProxyPortProvider = { prefs.httpPort },
                        socksProxyPortProvider = { prefs.socksPort },
                        authEnabled = prefs.pacAuthEnabled,
                        username = prefs.pacUsername,
                        password = prefs.pacPassword,
                        meter = ProxyStateStore.trafficMeter,
                        logger = ProxyStateStore.logger
                    )
                    server.start()
                    pacServer = server
                    ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.RUNNING, null)
                    ProxyStateStore.setLocalNetworkError(this, null)
                    mdnsBroadcaster?.sync(
                        ServerKind.PAC,
                        prefs.pacBroadcastHostname,
                        prefs.pacHostname,
                        prefs.pacPort
                    )
                } catch (e: Exception) {
                    mdnsBroadcaster?.unregister(ServerKind.PAC)
                    val realError = BindErrorFormatter.format(bindIp, prefs.pacPort, e)
                    ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.ERROR, realError)
                    if (BindErrorFormatter.isLocalNetworkPermissionBlock(e)) {
                        ProxyStateStore.setLocalNetworkError(this, realError)
                    }
                    ProxyStateStore.setSystemNotice(this, "PAC bind failed: $realError", needsRestart = false)
                    ProxyStateStore.logger.error("PAC", realError)
                }
            }
        } else {
            pacServer?.stop()
            pacServer = null
            mdnsBroadcaster?.unregister(ServerKind.PAC)
            ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.STOPPED, null)
        }
    }

    private fun releaseAllResources(reason: String) {
        mdnsBroadcaster?.unregisterAll()
        httpServer?.stop()
        httpServer = null
        socksServer?.stop()
        socksServer = null
        pacServer?.stop()
        pacServer = null

        ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.STOPPED, null)
        ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.STOPPED, null)
        ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.STOPPED, null)
        ProxyStateStore.trafficMeter.resetActiveConnections()

        releaseWakeLock()
        cancelNotification()
        ProxyStateStore.logger.info("SVC", "Released sockets, mDNS, wake lock, notification ($reason)")
    }

    private fun updateWakeLock() {
        if (ProxyStateStore.state.value.anyRunning) {
            if (wakeLock?.isHeld != true) {
                val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ProxyRelay::ServerLock").apply {
                    setReferenceCounted(false)
                    acquire()
                }
                ProxyStateStore.setWakeLockHeld(true)
                ProxyStateStore.logger.info("SVC", "PARTIAL_WAKE_LOCK acquired")
            }
        } else {
            releaseWakeLock()
        }
    }

    private fun releaseWakeLock() {
        runCatching {
            if (wakeLock?.isHeld == true) {
                wakeLock?.release()
                ProxyStateStore.logger.info("SVC", "PARTIAL_WAKE_LOCK released")
            }
        }
        wakeLock = null
        ProxyStateStore.setWakeLockHeld(false)
    }

    private fun buildNotification(): Notification {
        val state = ProxyStateStore.state.value
        val activePorts = buildList {
            if (state.http.status == ServerStatus.RUNNING) {
                add("HTTP \${LatinDigits.formatIp(state.http.bindAddress)}:\${String.format(Locale.ROOT, "%d", state.http.port)}")
            }
            if (state.socks.status == ServerStatus.RUNNING) {
                add("SOCKS \${LatinDigits.formatIp(state.socks.bindAddress)}:\${String.format(Locale.ROOT, "%d", state.socks.port)}")
            }
            if (state.pac.status == ServerStatus.RUNNING) {
                add("PAC \${LatinDigits.formatIp(state.pac.bindAddress)}:\${String.format(Locale.ROOT, "%d", state.pac.port)}")
            }
        }
        val contentText = if (activePorts.isEmpty()) {
            val activeIp = state.addresses.firstOrNull()?.ipAddress?.let {
                LatinDigits.formatIp(it)
            } ?: "0.0.0.0"
            "Waiting for interface ($activeIp)..."
        } else {
            activePorts.joinToString(" · ")
        }

        val openIntent = PendingIntent.getActivity(
            this,
            0,
            Intent(this, MainActivity::class.java),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        val stopIntent = PendingIntent.getService(
            this,
            1,
            Intent(this, ProxyForegroundService::class.java).apply { action = ACTION_STOP_ALL },
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
        )

        return NotificationCompat.Builder(this, ProxyRelayApp.CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_proxy)
            .setContentTitle(getString(R.string.notification_title))
            .setContentText(contentText)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setContentIntent(openIntent)
            .addAction(0, getString(R.string.action_stop_all), stopIntent)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .build()
    }

    private fun updateNotification() {
        val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        mgr.notify(NOTIFICATION_ID, buildNotification())
    }

    private fun cancelNotification() {
        val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        mgr.cancel(NOTIFICATION_ID)
        ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE)
    }

    companion object {
        const val ACTION_SYNC = "action_sync"
        const val ACTION_REBIND_SERVER = "action_rebind_server"
        const val ACTION_STOP_ALL = "action_stop_all"
        const val ACTION_BOOT_RESTART = "action_boot_restart"
        const val EXTRA_SERVER_KIND = "extra_server_kind"
        const val NOTIFICATION_ID = 1001

        fun sync(context: Context) {
            val prefs = ProxyPreferences(context)
            val intent = Intent(context, ProxyForegroundService::class.java).apply {
                action = ACTION_SYNC
            }
            if (prefs.anyServerSavedEnabled) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
            } else {
                context.startService(intent)
            }
        }

        fun rebindServer(context: Context, kind: ServerKind) {
            val intent = Intent(context, ProxyForegroundService::class.java).apply {
                action = ACTION_REBIND_SERVER
                putExtra(EXTRA_SERVER_KIND, kind.name)
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                context.startForegroundService(intent)
            } else {
                context.startService(intent)
            }
        }
    }
}
`,
    },
  ];
}
