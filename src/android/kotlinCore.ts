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
    val label: String,
    val isVpn: Boolean = false,
    val isHotspot: Boolean = false
) {
    val isShareable: Boolean
        get() = !isVpn
}

data class EgressPathInfo(
    val interfaceName: String? = null,
    val localIp: String? = null,
    val isVpn: Boolean = false,
    val publicIp: String? = null,
    val updatedAt: String? = null
)

data class SelfTestStep(
    val name: String,
    val passed: Boolean,
    val detail: String,
    val latencyMs: Long = 0L
)

data class SelfTestReport(
    val running: Boolean = false,
    val steps: List<SelfTestStep> = emptyList(),
    val summary: String? = null,
    val completedAt: String? = null
)

data class TrafficSample(
    val sentBytesPerSec: Long,
    val receivedBytesPerSec: Long
)

data class ServerTrafficSnapshot(
    val sentBytesPerSec: Long = 0L,
    val receivedBytesPerSec: Long = 0L,
    val totalSent: Long = 0L,
    val totalReceived: Long = 0L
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
    val http: ServerTrafficSnapshot = ServerTrafficSnapshot(),
    val socks: ServerTrafficSnapshot = ServerTrafficSnapshot(),
    val pac: ServerTrafficSnapshot = ServerTrafficSnapshot(),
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
    val egress: EgressPathInfo = EgressPathInfo(),
    val selfTest: SelfTestReport = SelfTestReport(),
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
        val detail = ${pkg}.core.SocketErrors.format(error)
        val portText = String.format(java.util.Locale.ROOT, "%d", port)
        return if (isLocalNetworkPermissionBlock(error)) {
            "Bind on $bindAddress:$portText failed — $detail (local network permission denied or blocked by OS)"
        } else {
            "Bind on $bindAddress:$portText failed — $detail"
        }
    }

    fun isLocalNetworkPermissionBlock(error: Throwable): Boolean {
        if (error is SecurityException) return true
        val msg = (${pkg}.core.SocketErrors.format(error)).lowercase()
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
      path: `${base}/core/SocketErrors.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Extracts exact exception type, message, and Linux errno (numeric + symbolic via OsConstants) for every failed socket operation.',
      content: `package ${pkg}.core

import android.system.ErrnoException
import android.system.OsConstants

object SocketErrors {
    private val ERRNO_PATTERN = Regex("\\\\b(E[A-Z0-9_]+)\\\\b")
    private val ERRNO_NUM_PATTERN = Regex("errno\\\\s*=?\\\\s*(\\\\d+)", RegexOption.IGNORE_CASE)

    fun format(error: Throwable): String {
        val type = error.javaClass.simpleName
        val message = error.message?.trim()?.takeIf { it.isNotEmpty() } ?: "No error detail"
        val errnoTag = extractErrno(error)
        return if (errnoTag != null) {
            "$type: $message [$errnoTag]"
        } else {
            "$type: $message"
        }
    }

    private fun extractErrno(error: Throwable): String? {
        var cur: Throwable? = error
        var depth = 0
        while (cur != null && depth < 8) {
            if (cur is ErrnoException) {
                val name = runCatching { OsConstants.errnoName(cur.errno) }.getOrNull()
                return if (!name.isNullOrBlank()) {
                    "errno=\${LatinDigits.formatInt(cur.errno)} $name"
                } else {
                    "errno=\${LatinDigits.formatInt(cur.errno)}"
                }
            }
            val msg = cur.message.orEmpty()
            val numMatch = ERRNO_NUM_PATTERN.find(msg)
            val symMatch = ERRNO_PATTERN.find(msg)
            if (numMatch != null && symMatch != null) {
                return "errno=\${numMatch.groupValues[1]} \${symMatch.groupValues[1]}"
            }
            if (numMatch != null) {
                return "errno=\${numMatch.groupValues[1]}"
            }
            if (symMatch != null && isKnownErrnoName(symMatch.groupValues[1])) {
                return symMatch.groupValues[1]
            }
            cur = cur.cause
            depth++
        }
        return null
    }

    private fun isKnownErrnoName(token: String): Boolean {
        return token in KNOWN_ERRNOS
    }

    private val KNOWN_ERRNOS = setOf(
        "EACCES", "EPERM", "EADDRINUSE", "EADDRNOTAVAIL", "ECONNREFUSED",
        "ECONNRESET", "ECONNABORTED", "ETIMEDOUT", "EHOSTUNREACH", "ENETUNREACH",
        "ENETDOWN", "EPIPE", "EBADF", "EINVAL", "EMFILE", "ENFILE", "ENOBUFS",
        "EAFNOSUPPORT", "EPROTONOSUPPORT", "EINPROGRESS", "EALREADY", "ENOTCONN"
    )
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
      description: 'Non-blocking bounded ring-buffer logger drained asynchronously so logging never stalls socket copy threads.',
      content: `package ${pkg}.core

import ${pkg}.model.LogEntry
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.atomic.AtomicBoolean

class SessionLogger(private val maxEntries: Int = 300) {
    private val queue = ArrayBlockingQueue<LogEntry>(512)
    private val ring = arrayOfNulls<LogEntry>(maxEntries)
    private var head = 0
    private var size = 0
    private val lock = Any()
    private val timeFormat = ThreadLocal.withInitial { SimpleDateFormat("HH:mm:ss", Locale.US) }
    private val running = AtomicBoolean(true)

    private val _logs = MutableStateFlow<List<LogEntry>>(emptyList())
    val logs: StateFlow<List<LogEntry>> = _logs.asStateFlow()

    init {
        Thread({
            val batch = ArrayList<LogEntry>(32)
            while (running.get()) {
                try {
                    val first = queue.take()
                    batch.add(first)
                    queue.drainTo(batch, 63)
                    synchronized(lock) {
                        for (entry in batch) {
                            ring[head] = entry
                            head = (head + 1) % maxEntries
                            if (size < maxEntries) size++
                        }
                        _logs.value = snapshotNewestFirstLocked()
                    }
                    batch.clear()
                } catch (_: InterruptedException) {
                    break
                }
            }
        }, "proxy-logger").apply {
            isDaemon = true
            priority = Thread.MIN_PRIORITY
            start()
        }
    }

    fun info(tag: String, message: String) = enqueue(tag, "INFO", message)
    fun warn(tag: String, message: String) = enqueue(tag, "WARN", message)
    fun error(tag: String, message: String) = enqueue(tag, "ERR", message)

    // Never blocks the caller: drops immediately if the queue is saturated
    private fun enqueue(tag: String, level: String, message: String) {
        val fmt = timeFormat.get() ?: SimpleDateFormat("HH:mm:ss", Locale.US)
        val entry = LogEntry(
            timestamp = LatinDigits.toLatinDigits(fmt.format(Date())),
            tag = tag,
            level = level,
            message = LatinDigits.toLatinDigits(message)
        )
        queue.offer(entry)
    }

    fun clear() {
        queue.clear()
        synchronized(lock) {
            for (i in ring.indices) ring[i] = null
            head = 0
            size = 0
            _logs.value = emptyList()
        }
    }

    fun asPlainText(): String {
        synchronized(lock) {
            return snapshotNewestFirstLocked().reversed().joinToString("\\n") { it.format() }
        }
    }

    private fun snapshotNewestFirstLocked(): List<LogEntry> {
        if (size == 0) return emptyList()
        val out = ArrayList<LogEntry>(size)
        for (i in 0 until size) {
            val idx = (head - 1 - i + maxEntries) % maxEntries
            ring[idx]?.let { out.add(it) }
        }
        return out
    }
}
`,
    },
    {
      path: `${base}/core/TrafficMeter.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Lock-free atomic traffic counters tracking both aggregate and per-server (HTTP, SOCKS, PAC) bytes/sec in and out.',
      content: `package ${pkg}.core

import ${pkg}.model.ServerKind
import ${pkg}.model.ServerTrafficSnapshot
import ${pkg}.model.TrafficSample
import ${pkg}.model.TrafficSnapshot
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import java.util.concurrent.atomic.AtomicInteger
import java.util.concurrent.atomic.AtomicLong

class TrafficMeter(private val historyLimit: Int = 60) {
    private class ServerCounters {
        val totalSent = AtomicLong(0L)
        val totalReceived = AtomicLong(0L)
        val windowSent = AtomicLong(0L)
        val windowReceived = AtomicLong(0L)

        fun addSent(bytes: Long) {
            totalSent.addAndGet(bytes)
            windowSent.addAndGet(bytes)
        }

        fun addReceived(bytes: Long) {
            totalReceived.addAndGet(bytes)
            windowReceived.addAndGet(bytes)
        }

        fun tick(): ServerTrafficSnapshot {
            val sent = windowSent.getAndSet(0L)
            val recv = windowReceived.getAndSet(0L)
            return ServerTrafficSnapshot(
                sentBytesPerSec = sent,
                receivedBytesPerSec = recv,
                totalSent = totalSent.get(),
                totalReceived = totalReceived.get()
            )
        }
    }

    private val httpCounters = ServerCounters()
    private val socksCounters = ServerCounters()
    private val pacCounters = ServerCounters()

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

    fun addSent(bytes: Long) = addSent(ServerKind.HTTP, bytes)

    fun addSent(kind: ServerKind, bytes: Long) {
        if (bytes <= 0) return
        totalSent.addAndGet(bytes)
        windowSent.addAndGet(bytes)
        countersFor(kind).addSent(bytes)
    }

    fun addReceived(bytes: Long) = addReceived(ServerKind.HTTP, bytes)

    fun addReceived(kind: ServerKind, bytes: Long) {
        if (bytes <= 0) return
        totalReceived.addAndGet(bytes)
        windowReceived.addAndGet(bytes)
        countersFor(kind).addReceived(bytes)
    }

    private fun countersFor(kind: ServerKind): ServerCounters = when (kind) {
        ServerKind.HTTP -> httpCounters
        ServerKind.SOCKS -> socksCounters
        ServerKind.PAC -> pacCounters
    }

    fun onConnectionOpened() {
        activeConnections.incrementAndGet()
        recentConnections.incrementAndGet()
    }

    fun onConnectionClosed() {
        if (activeConnections.decrementAndGet() < 0) {
            activeConnections.set(0)
        }
    }

    fun tickOneSecond() {
        val sentNow = windowSent.getAndSet(0L)
        val recvNow = windowReceived.getAndSet(0L)
        if (sentNow > maxSentPerSec) maxSentPerSec = sentNow
        if (recvNow > maxReceivedPerSec) maxReceivedPerSec = recvNow

        val httpSnap = httpCounters.tick()
        val socksSnap = socksCounters.tick()
        val pacSnap = pacCounters.tick()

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
                http = httpSnap,
                socks = socksSnap,
                pac = pacSnap,
                history = history.toList()
            )
        }
    }

    fun resetActiveConnections() {
        activeConnections.set(0)
        _snapshot.value = _snapshot.value.copy(
            activeConnections = 0,
            recentConnections = recentConnections.get()
        )
    }
}
`,
    },
    {
      path: `${base}/core/DnsCache.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'In-memory DNS cache with 5-minute TTL so repeated hosts skip repeated DNS lookups.',
      content: `package ${pkg}.core

import java.net.InetAddress
import java.util.concurrent.ConcurrentHashMap

object DnsCache {
    private const val TTL_MS = 5 * 60 * 1000L
    private const val MAX_ENTRIES = 512

    private data class Entry(val address: InetAddress, val expiresAtMs: Long)

    private val cache = ConcurrentHashMap<String, Entry>()

    fun resolve(host: String): InetAddress {
        val key = host.trim().lowercase()
        if (isLiteralIp(key)) {
            return InetAddress.getByName(key)
        }

        val now = System.currentTimeMillis()
        cache[key]?.let { entry ->
            if (entry.expiresAtMs > now) return entry.address
            cache.remove(key)
        }

        val resolved = InetAddress.getByName(key)
        if (cache.size >= MAX_ENTRIES) {
            cache.entries.removeIf { it.value.expiresAtMs <= now }
            if (cache.size >= MAX_ENTRIES) {
                cache.clear()
            }
        }
        cache[key] = Entry(resolved, now + TTL_MS)
        return resolved
    }

    fun clear() {
        cache.clear()
    }

    private fun isLiteralIp(host: String): Boolean {
        if (host.contains(':')) return true
        if (host.isEmpty()) return false
        for (ch in host) {
            if (ch != '.' && ch !in '0'..'9') return false
        }
        return true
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
import ${pkg}.model.EgressPathInfo
import ${pkg}.model.NetworkAddressInfo
import ${pkg}.model.ProxyUiState
import ${pkg}.model.SelfTestReport
import ${pkg}.model.ServerConfig
import ${pkg}.model.ServerKind
import ${pkg}.model.ServerStatus
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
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
        val vpnFromIfaces = addresses.any { it.isVpn }
        _state.update { it.copy(addresses = addresses, vpnActive = vpnFromIfaces) }
    }

    fun recordOutboundSocket(localAddressRaw: String?) {
        val cleanIp = localAddressRaw?.trim()?.removePrefix("/")?.takeIf { it.isNotEmpty() } ?: return
        val formattedIp = LatinDigits.formatIp(cleanIp)
        _state.update { current ->
            val matched = current.addresses.firstOrNull { it.ipAddress == formattedIp }
            val ifaceName = matched?.interfaceName ?: when {
                formattedIp.startsWith("10.") && current.vpnActive -> "tun0 (inferred)"
                else -> "unknown"
            }
            val isVpn = matched?.isVpn ?: (ifaceName.lowercase().startsWith("tun") || ifaceName.lowercase().startsWith("wg"))
            val ts = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())
            current.copy(
                egress = current.egress.copy(
                    interfaceName = ifaceName,
                    localIp = formattedIp,
                    isVpn = isVpn,
                    updatedAt = ts
                )
            )
        }
    }

    fun setPublicIp(publicIp: String?) {
        val ts = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())
        _state.update { current ->
            current.copy(
                egress = current.egress.copy(
                    publicIp = publicIp?.let { LatinDigits.formatIp(it.trim()) },
                    updatedAt = ts
                )
            )
        }
    }

    fun setSelfTest(report: SelfTestReport) {
        _state.update { it.copy(selfTest = report) }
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
                        val vpn = isVpnInterface(iface.name)
                        val hotspot = isHotspotInterface(iface.name)
                        results.add(
                            NetworkAddressInfo(
                                interfaceName = iface.name,
                                ipAddress = ip,
                                label = labelForInterface(iface.name, vpn, hotspot),
                                isVpn = vpn,
                                isHotspot = hotspot
                            )
                        )
                    }
                }
            }

            return results.sortedBy { sortPriority(it.interfaceName, it.isVpn, it.isHotspot) }
        }

        fun isVpnInterface(name: String): Boolean {
            val n = name.lowercase()
            return n.startsWith("tun") ||
                n.startsWith("wg") ||
                n.startsWith("ppp") ||
                n.startsWith("tap") ||
                n.startsWith("ipsec") ||
                n.startsWith("utun")
        }

        fun isHotspotInterface(name: String): Boolean {
            val n = name.lowercase()
            return n.startsWith("ap") ||
                n.startsWith("swlan") ||
                n.startsWith("softap") ||
                n.startsWith("tether") ||
                n == "wlan1"
        }

        fun isVpnAddress(ip: String, addresses: List<NetworkAddressInfo> = discoverIpv4Addresses()): Boolean {
            if (ip.isBlank() || ip == "0.0.0.0") return false
            return addresses.any { it.ipAddress == ip && it.isVpn }
        }

        /**
         * Returns the preferred LAN address for listeners: hotspot first, then Wi-Fi,
         * then Ethernet/USB. Never returns a VPN tunnel address.
         */
        fun defaultLanBindAddress(addresses: List<NetworkAddressInfo> = discoverIpv4Addresses()): String {
            val shareable = addresses.filter { it.isShareable }
            val preferred = shareable.firstOrNull { it.isHotspot }
                ?: shareable.firstOrNull { it.interfaceName.lowercase().startsWith("wlan") }
                ?: shareable.firstOrNull {
                    val n = it.interfaceName.lowercase()
                    n.startsWith("eth") || n.startsWith("rndis")
                }
                ?: shareable.firstOrNull()
            return preferred?.ipAddress ?: "0.0.0.0"
        }

        private fun labelForInterface(name: String, isVpn: Boolean, isHotspot: Boolean): String {
            val n = name.lowercase()
            return when {
                isHotspot -> "Hotspot"
                n.startsWith("wlan") -> "Wi-Fi"
                isVpn -> "VPN Tunnel · Not shareable"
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
            return discoverIpv4Addresses().any { it.isVpn }
        }

        private fun sortPriority(name: String, isVpn: Boolean, isHotspot: Boolean): Int {
            val n = name.lowercase()
            return when {
                isHotspot -> 0
                n.startsWith("wlan") -> 1
                n.startsWith("eth") || n.startsWith("rndis") -> 2
                !isVpn -> 3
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
      description: 'High-throughput bidirectional socket copier with TCP_NODELAY, 64 KB buffers, bounded ThreadPoolExecutor, and zero whole-body buffering.',
      content: `package ${pkg}.proxy

import ${pkg}.core.TrafficMeter
import ${pkg}.model.ServerKind
import java.io.BufferedInputStream
import java.io.InputStream
import java.io.OutputStream
import java.net.Socket
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.CountDownLatch
import java.util.concurrent.ThreadFactory
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

object SocketRelay {
    const val BUFFER_SIZE = 65_536
    const val SOCKET_BUFFER_SIZE = 65_536

    private val relayThreadCounter = AtomicInteger(1)
    private val relayExecutor = ThreadPoolExecutor(
        8,
        64,
        60L,
        TimeUnit.SECONDS,
        ArrayBlockingQueue(256),
        ThreadFactory { runnable ->
            Thread(runnable, "proxy-relay-\${relayThreadCounter.getAndIncrement()}").apply {
                isDaemon = true
            }
        },
        ThreadPoolExecutor.CallerRunsPolicy()
    )

    fun tuneSocket(socket: Socket, readTimeoutMs: Int) {
        runCatching { socket.tcpNoDelay = true }
        runCatching {
            if (socket.receiveBufferSize < SOCKET_BUFFER_SIZE) {
                socket.receiveBufferSize = SOCKET_BUFFER_SIZE
            }
        }
        runCatching {
            if (socket.sendBufferSize < SOCKET_BUFFER_SIZE) {
                socket.sendBufferSize = SOCKET_BUFFER_SIZE
            }
        }
        runCatching { socket.soTimeout = readTimeoutMs }
    }

    /**
     * Copies client -> remote and remote -> client simultaneously on two threads.
     * The calling worker thread pumps upload; relayExecutor pumps download.
     */
    fun relay(
        client: Socket,
        remote: Socket,
        meter: TrafficMeter,
        kind: ServerKind
    ) {
        // Ensure raw bidirectional tunnels never time out while idle
        runCatching { client.soTimeout = 0 }
        runCatching { remote.soTimeout = 0 }

        val done = CountDownLatch(1)
        relayExecutor.execute {
            try {
                copyStream(
                    input = remote.getInputStream(),
                    output = client.getOutputStream(),
                    onBytes = { meter.addReceived(kind, it) }
                )
                runCatching { client.shutdownOutput() }
            } finally {
                done.countDown()
            }
        }

        try {
            copyStream(
                input = client.getInputStream(),
                output = remote.getOutputStream(),
                onBytes = { meter.addSent(kind, it) }
            )
            runCatching { remote.shutdownOutput() }
        } finally {
            runCatching { done.await() }
        }
    }

    fun copyStream(
        input: InputStream,
        output: OutputStream,
        onBytes: (Long) -> Unit
    ) {
        val buffer = ByteArray(BUFFER_SIZE)
        try {
            while (true) {
                val read = input.read(buffer)
                if (read <= 0) break
                output.write(buffer, 0, read)
                onBytes(read.toLong())
            }
        } catch (_: Exception) {
            // Normal socket close or reset
        }
    }

    fun copyFixedLength(
        input: InputStream,
        output: OutputStream,
        contentLength: Long,
        onBytes: (Long) -> Unit
    ): Boolean {
        val buffer = ByteArray(BUFFER_SIZE)
        var remaining = contentLength
        while (remaining > 0L) {
            val toRead = if (remaining < BUFFER_SIZE) remaining.toInt() else BUFFER_SIZE
            val read = input.read(buffer, 0, toRead)
            if (read <= 0) return false
            output.write(buffer, 0, read)
            remaining -= read
            onBytes(read.toLong())
        }
        return true
    }

    fun copyChunked(
        input: BufferedInputStream,
        output: OutputStream,
        onBytes: (Long) -> Unit
    ): Boolean {
        while (true) {
            val sizeLineBytes = readLineBytes(input) ?: return false
            output.write(sizeLineBytes)
            onBytes(sizeLineBytes.size.toLong())

            val sizeLine = String(sizeLineBytes, Charsets.ISO_8859_1).trim()
            val hex = sizeLine.substringBefore(';').trim()
            val chunkSize = hex.toLongOrNull(16) ?: return false

            if (chunkSize == 0L) {
                // Copy optional trailers until blank CRLF line
                while (true) {
                    val trailer = readLineBytes(input) ?: return false
                    output.write(trailer)
                    onBytes(trailer.size.toLong())
                    if (trailer.size == 2 && trailer[0] == '\\r'.code.toByte() && trailer[1] == '\\n'.code.toByte()) {
                        return true
                    }
                    if (trailer.size == 1 && trailer[0] == '\\n'.code.toByte()) {
                        return true
                    }
                }
            }

            if (!copyFixedLength(input, output, chunkSize, onBytes)) return false

            val crlf = readLineBytes(input) ?: return false
            output.write(crlf)
            onBytes(crlf.size.toLong())
        }
    }

    private fun readLineBytes(input: BufferedInputStream): ByteArray? {
        val out = java.io.ByteArrayOutputStream(64)
        while (out.size() < 16_384) {
            val b = input.read()
            if (b == -1) return null
            out.write(b)
            if (b == '\\n'.code) return out.toByteArray()
        }
        return null
    }
}
`,
    },
    {
      path: `${base}/proxy/HttpProxyServer.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'High-throughput HTTP/HTTPS proxy: bounded ThreadPoolExecutor (8–64), TCP_NODELAY, 64 KB buffers, DNS cache, HTTP/1.1 keep-alive upstream reuse, no read timeout on CONNECT, SO_REUSEADDR, and zero hot-path logging.',
      content: `package ${pkg}.proxy

import ${pkg}.core.DnsCache
import ${pkg}.core.ProxyStateStore
import ${pkg}.core.SessionLogger
import ${pkg}.core.SocketErrors
import ${pkg}.core.TrafficMeter
import ${pkg}.model.ServerKind
import java.io.BufferedInputStream
import java.io.ByteArrayOutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.net.URI
import java.util.Base64
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.ThreadFactory
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

class HttpProxyServer(
    val bindAddress: String = "0.0.0.0",
    val port: Int,
    private val authEnabled: Boolean,
    private val username: String,
    private val password: String,
    private val meter: TrafficMeter,
    private val logger: SessionLogger
) {
    private var serverSocket: ServerSocket? = null
    private var acceptThread: Thread? = null
    private var workerPool: ThreadPoolExecutor? = null
    private val openSockets = ConcurrentHashMap.newKeySet<Socket>()

    @Volatile
    var isRunning: Boolean = false
        private set

    fun start() {
        stop()
        val socket = ServerSocket().apply {
            reuseAddress = true
            receiveBufferSize = SocketRelay.SOCKET_BUFFER_SIZE
            bind(InetSocketAddress(InetAddress.getByName(bindAddress), port), 128)
        }
        val counter = AtomicInteger(1)
        val pool = ThreadPoolExecutor(
            8,
            64,
            60L,
            TimeUnit.SECONDS,
            ArrayBlockingQueue(128),
            ThreadFactory { r ->
                Thread(r, "http-worker-\${counter.getAndIncrement()}").apply { isDaemon = true }
            },
            ThreadPoolExecutor.AbortPolicy()
        )

        serverSocket = socket
        workerPool = pool
        isRunning = true
        logger.info("HTTP", "Listening on $bindAddress:$port (auth=\${if (authEnabled) "on" else "off"}, 64KB, TCP_NODELAY)")

        acceptThread = Thread({
            while (isRunning && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                openSockets.add(client)
                try {
                    pool.execute { handleClient(client) }
                } catch (_: RejectedExecutionException) {
                    openSockets.remove(client)
                    runCatching { client.close() }
                }
            }
        }, "http-accept").apply {
            isDaemon = true
            start()
        }
    }

    fun stop() {
        val wasOpen = serverSocket != null || openSockets.isNotEmpty()
        isRunning = false
        runCatching { serverSocket?.close() }
        serverSocket = null
        openSockets.forEach { sock -> runCatching { sock.close() } }
        openSockets.clear()
        workerPool?.shutdownNow()
        workerPool = null
        acceptThread?.interrupt()
        acceptThread = null
        if (wasOpen) {
            logger.info("HTTP", "Stopped and closed all sockets on port $port")
        }
    }

    private fun handleClient(client: Socket) {
        meter.onConnectionOpened()
        SocketRelay.tuneSocket(client, KEEP_ALIVE_TIMEOUT_MS)

        var upstreamSocket: Socket? = null
        var upstreamHost: String? = null
        var upstreamPort = -1
        var upstreamIn: BufferedInputStream? = null

        try {
            val clientIn = BufferedInputStream(client.getInputStream(), SocketRelay.BUFFER_SIZE)
            val clientOut = client.getOutputStream()

            while (isRunning && !client.isClosed) {
                val headerBytes = readHeaders(clientIn) ?: return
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
                    clientOut.write(resp)
                    logger.warn("HTTP", "407 auth rejected from \${client.inetAddress?.hostAddress ?: "client"}")
                    return
                }

                if (method == "CONNECT") {
                    // Close any pooled plain HTTP upstream before switching to raw tunnel
                    closeUpstream(upstreamSocket)
                    upstreamSocket = null

                    val (host, targetPort) = parseConnectTarget(target) ?: return
                    val remote = openUpstream(host, targetPort, readTimeoutMs = 0)
                    try {
                        val ok = "HTTP/1.1 200 Connection Established\\r\\n\\r\\n"
                            .toByteArray(Charsets.ISO_8859_1)
                        clientOut.write(ok)
                        meter.addReceived(ServerKind.HTTP, ok.size.toLong())
                        // Simultaneous bidirectional copy with no read timeout
                        SocketRelay.relay(client, remote, meter, ServerKind.HTTP)
                    } finally {
                        closeUpstream(remote)
                    }
                    return
                }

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

                val clientConnHeader = (headers["proxy-connection"] ?: headers["connection"] ?: "").lowercase()
                val clientWantsKeepAlive = if (version.endsWith("1.1")) {
                    !clientConnHeader.contains("close")
                } else {
                    clientConnHeader.contains("keep-alive")
                }

                // Reuse existing upstream socket when host & port match
                if (upstreamSocket == null || upstreamSocket.isClosed || upstreamHost != host || upstreamPort != targetPort) {
                    closeUpstream(upstreamSocket)
                    upstreamSocket = openUpstream(host, targetPort, readTimeoutMs = KEEP_ALIVE_TIMEOUT_MS)
                    upstreamHost = host
                    upstreamPort = targetPort
                    upstreamIn = BufferedInputStream(upstreamSocket.getInputStream(), SocketRelay.BUFFER_SIZE)
                }

                val remote = upstreamSocket
                val remoteIn = upstreamIn!!
                val remoteOut = remote.getOutputStream()

                val reqHead = buildString {
                    append("$method $originPath $version\\r\\n")
                    lines.drop(1).forEach { line ->
                        val lower = line.substringBefore(":").trim().lowercase()
                        if (lower != "proxy-authorization" && lower != "proxy-connection" && lower != "connection") {
                            append(line).append("\\r\\n")
                        }
                    }
                    append(if (clientWantsKeepAlive) "Connection: keep-alive\\r\\n\\r\\n" else "Connection: close\\r\\n\\r\\n")
                }.toByteArray(Charsets.ISO_8859_1)

                remoteOut.write(reqHead)
                meter.addSent(ServerKind.HTTP, reqHead.size.toLong())

                // Stream request body without buffering whole body
                val reqTransfer = headers["transfer-encoding"]?.lowercase()
                val reqContentLength = headers["content-length"]?.toLongOrNull() ?: 0L
                val reqBodyOk = when {
                    reqTransfer?.contains("chunked") == true ->
                        SocketRelay.copyChunked(clientIn, remoteOut) { meter.addSent(ServerKind.HTTP, it) }
                    reqContentLength > 0L ->
                        SocketRelay.copyFixedLength(clientIn, remoteOut, reqContentLength) { meter.addSent(ServerKind.HTTP, it) }
                    else -> true
                }
                if (!reqBodyOk) return

                // Read and forward response headers
                val respHeaderBytes = readHeaders(remoteIn) ?: return
                val respHeaderText = respHeaderBytes.toString(Charsets.ISO_8859_1)
                val respLines = respHeaderText.split("\\r\\n").filter { it.isNotEmpty() }
                if (respLines.isEmpty()) return

                val statusCode = respLines.first().split(" ").getOrNull(1)?.toIntOrNull() ?: 0
                val respHeaders = parseHeaders(respLines.drop(1))
                val respTransfer = respHeaders["transfer-encoding"]?.lowercase()
                val respContentLength = respHeaders["content-length"]?.toLongOrNull()
                val respConnHeader = (respHeaders["connection"] ?: "").lowercase()
                val serverWantsClose = respConnHeader.contains("close")

                clientOut.write(respHeaderBytes)
                meter.addReceived(ServerKind.HTTP, respHeaderBytes.size.toLong())

                val noBody = method == "HEAD" || statusCode in 100..199 || statusCode == 204 || statusCode == 304
                val canKeepAlive: Boolean = when {
                    noBody -> clientWantsKeepAlive && !serverWantsClose
                    respTransfer?.contains("chunked") == true -> {
                        val ok = SocketRelay.copyChunked(remoteIn, clientOut) { meter.addReceived(ServerKind.HTTP, it) }
                        ok && clientWantsKeepAlive && !serverWantsClose
                    }
                    respContentLength != null -> {
                        val ok = SocketRelay.copyFixedLength(remoteIn, clientOut, respContentLength) { meter.addReceived(ServerKind.HTTP, it) }
                        ok && clientWantsKeepAlive && !serverWantsClose
                    }
                    else -> {
                        // Close-delimited response: stream remaining bytes directly and close
                        SocketRelay.copyStream(remoteIn, clientOut) { meter.addReceived(ServerKind.HTTP, it) }
                        false
                    }
                }

                if (!canKeepAlive) return
            }
        } catch (e: java.io.EOFException) {
            // Normal client EOF
        } catch (e: Exception) {
            if (isRunning) {
                logger.error("HTTP", "Connection failed — \${SocketErrors.format(e)}")
            }
        } finally {
            closeUpstream(upstreamSocket)
            openSockets.remove(client)
            runCatching { client.close() }
            meter.onConnectionClosed()
        }
    }

    private fun openUpstream(host: String, port: Int, readTimeoutMs: Int): Socket {
        val resolved = DnsCache.resolve(host)
        // Outbound sockets are created normally by the app process so Android routes them
        // through the active VPN by UID. Never bindSocket() to the VPN interface and never
        // call VpnService.protect(), which would bypass the VPN.
        val remote = Socket()
        openSockets.add(remote)
        SocketRelay.tuneSocket(remote, readTimeoutMs)
        try {
            remote.connect(InetSocketAddress(resolved, port), CONNECT_TIMEOUT_MS)
            SocketRelay.tuneSocket(remote, readTimeoutMs)
            ProxyStateStore.recordOutboundSocket(remote.localAddress?.hostAddress)
            return remote
        } catch (e: Exception) {
            logger.error("HTTP", "Upstream connect $host:$port failed — \${SocketErrors.format(e)}")
            openSockets.remove(remote)
            runCatching { remote.close() }
            throw e
        }
    }

    private fun closeUpstream(socket: Socket?) {
        if (socket == null) return
        openSockets.remove(socket)
        runCatching { socket.close() }
    }

    private fun readHeaders(input: BufferedInputStream): ByteArray? {
        val out = ByteArrayOutputStream(512)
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
        private const val CONNECT_TIMEOUT_MS = 15_000
        private const val KEEP_ALIVE_TIMEOUT_MS = 60_000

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
      description: 'High-throughput SOCKS5/4 proxy: bounded ThreadPoolExecutor (8–64), TCP_NODELAY, 64 KB buffers, DNS cache, no read timeout on tunnels, SO_REUSEADDR, and deterministic socket close.',
      content: `package ${pkg}.proxy

import ${pkg}.core.DnsCache
import ${pkg}.core.ProxyStateStore
import ${pkg}.core.SessionLogger
import ${pkg}.core.SocketErrors
import ${pkg}.core.TrafficMeter
import ${pkg}.model.ServerKind
import java.io.DataInputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.ThreadFactory
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

class SocksProxyServer(
    val bindAddress: String = "0.0.0.0",
    val port: Int,
    private val authEnabled: Boolean,
    private val username: String,
    private val password: String,
    private val meter: TrafficMeter,
    private val logger: SessionLogger
) {
    private var serverSocket: ServerSocket? = null
    private var acceptThread: Thread? = null
    private var workerPool: ThreadPoolExecutor? = null
    private val openSockets = ConcurrentHashMap.newKeySet<Socket>()

    @Volatile
    var isRunning: Boolean = false
        private set

    fun start() {
        stop()
        val socket = ServerSocket().apply {
            reuseAddress = true
            receiveBufferSize = SocketRelay.SOCKET_BUFFER_SIZE
            bind(InetSocketAddress(InetAddress.getByName(bindAddress), port), 128)
        }
        val counter = AtomicInteger(1)
        val pool = ThreadPoolExecutor(
            8,
            64,
            60L,
            TimeUnit.SECONDS,
            ArrayBlockingQueue(128),
            ThreadFactory { r ->
                Thread(r, "socks-worker-\${counter.getAndIncrement()}").apply { isDaemon = true }
            },
            ThreadPoolExecutor.AbortPolicy()
        )

        serverSocket = socket
        workerPool = pool
        isRunning = true
        logger.info("SOCKS", "Listening on $bindAddress:$port (v5+v4, auth=\${if (authEnabled) "on" else "off"}, 64KB, TCP_NODELAY)")

        acceptThread = Thread({
            while (isRunning && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                openSockets.add(client)
                try {
                    pool.execute { handleClient(client) }
                } catch (_: RejectedExecutionException) {
                    openSockets.remove(client)
                    runCatching { client.close() }
                }
            }
        }, "socks-accept").apply {
            isDaemon = true
            start()
        }
    }

    fun stop() {
        val wasOpen = serverSocket != null || openSockets.isNotEmpty()
        isRunning = false
        runCatching { serverSocket?.close() }
        serverSocket = null
        openSockets.forEach { sock -> runCatching { sock.close() } }
        openSockets.clear()
        workerPool?.shutdownNow()
        workerPool = null
        acceptThread?.interrupt()
        acceptThread = null
        if (wasOpen) {
            logger.info("SOCKS", "Stopped and closed all sockets on port $port")
        }
    }

    private fun handleClient(client: Socket) {
        meter.onConnectionOpened()
        SocketRelay.tuneSocket(client, HANDSHAKE_TIMEOUT_MS)
        try {
            val input = DataInputStream(client.getInputStream())
            val output = client.getOutputStream()

            val version = input.readUnsignedByte()
            when (version) {
                SOCKS5_VERSION -> handleSocks5(client, input, output)
                SOCKS4_VERSION -> handleSocks4(client, input, output)
                else -> logger.warn("SOCKS", "Unsupported SOCKS version: $version")
            }
        } catch (_: java.io.EOFException) {
            // Normal client EOF
        } catch (e: Exception) {
            if (isRunning) {
                logger.error("SOCKS", "Connection failed — \${SocketErrors.format(e)}")
            }
        } finally {
            openSockets.remove(client)
            runCatching { client.close() }
            meter.onConnectionClosed()
        }
    }

    private fun handleSocks5(client: Socket, input: DataInputStream, output: OutputStream) {
        val methodCount = input.readUnsignedByte()
        val methods = ByteArray(methodCount)
        input.readFully(methods)

        val requiredMethod = if (authEnabled) METHOD_USER_PASS else METHOD_NO_AUTH
        if (!methods.contains(requiredMethod)) {
            output.write(byteArrayOf(SOCKS5_VERSION.toByte(), METHOD_NO_ACCEPTABLE))
            return
        }

        output.write(byteArrayOf(SOCKS5_VERSION.toByte(), requiredMethod))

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

        val resolvedAddress: InetAddress = when (atyp) {
            ATYP_IPV4 -> {
                val addr = ByteArray(4)
                input.readFully(addr)
                InetAddress.getByAddress(addr)
            }
            ATYP_DOMAIN -> {
                val len = input.readUnsignedByte()
                val domainBytes = ByteArray(len)
                input.readFully(domainBytes)
                DnsCache.resolve(String(domainBytes, Charsets.UTF_8))
            }
            ATYP_IPV6 -> {
                val addr = ByteArray(16)
                input.readFully(addr)
                InetAddress.getByAddress(addr)
            }
            else -> {
                sendSocks5Reply(output, 0x08)
                return
            }
        }
        val targetPort = input.readUnsignedShort()

        // Outbound sockets are created normally so Android routes them through the active
        // VPN by UID. Never bindSocket() to the VPN interface and never call VpnService.protect().
        val remote = Socket()
        openSockets.add(remote)
        SocketRelay.tuneSocket(remote, 0)
        try {
            remote.connect(InetSocketAddress(resolvedAddress, targetPort), CONNECT_TIMEOUT_MS)
            SocketRelay.tuneSocket(remote, 0)
            ProxyStateStore.recordOutboundSocket(remote.localAddress?.hostAddress)
            sendSocks5Reply(output, 0x00)
            // Simultaneous bidirectional copy with no read timeout
            SocketRelay.relay(client, remote, meter, ServerKind.SOCKS)
        } catch (e: Exception) {
            logger.error("SOCKS5", "Connect \${resolvedAddress.hostAddress}:$targetPort failed — \${SocketErrors.format(e)}")
            runCatching { sendSocks5Reply(output, 0x04) }
            throw e
        } finally {
            openSockets.remove(remote)
            runCatching { remote.close() }
        }
    }

    private fun handleSocks4(client: Socket, input: DataInputStream, output: OutputStream) {
        if (authEnabled) {
            output.write(byteArrayOf(0x00, 0x5B, 0, 0, 0, 0, 0, 0))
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
            return
        }

        val isSocks4a = ipBytes[0].toInt() == 0 && ipBytes[1].toInt() == 0 &&
            ipBytes[2].toInt() == 0 && ipBytes[3].toInt() != 0
        val resolvedAddress = if (isSocks4a) {
            DnsCache.resolve(readNullTerminatedString(input))
        } else {
            InetAddress.getByAddress(ipBytes)
        }

        // Outbound sockets are created normally so Android routes them through the active
        // VPN by UID. Never bindSocket() to the VPN interface and never call VpnService.protect().
        val remote = Socket()
        openSockets.add(remote)
        SocketRelay.tuneSocket(remote, 0)
        try {
            remote.connect(InetSocketAddress(resolvedAddress, targetPort), CONNECT_TIMEOUT_MS)
            SocketRelay.tuneSocket(remote, 0)
            ProxyStateStore.recordOutboundSocket(remote.localAddress?.hostAddress)
            output.write(byteArrayOf(0x00, 0x5A, 0, 0, 0, 0, 0, 0))
            // Simultaneous bidirectional copy with no read timeout
            SocketRelay.relay(client, remote, meter, ServerKind.SOCKS)
        } catch (e: Exception) {
            logger.error("SOCKS4", "Connect \${resolvedAddress.hostAddress}:$targetPort failed — \${SocketErrors.format(e)}")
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
    }

    companion object {
        private const val CONNECT_TIMEOUT_MS = 15_000
        private const val HANDSHAKE_TIMEOUT_MS = 15_000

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
      description: 'PAC HTTP server with bounded ThreadPoolExecutor, SO_REUSEADDR, TCP_NODELAY, 64 KB buffers, per-server metering, and instant deterministic socket close.',
      content: `package ${pkg}.proxy

import ${pkg}.core.SessionLogger
import ${pkg}.core.SocketErrors
import ${pkg}.core.TrafficMeter
import ${pkg}.model.ServerKind
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.ArrayBlockingQueue
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.RejectedExecutionException
import java.util.concurrent.ThreadFactory
import java.util.concurrent.ThreadPoolExecutor
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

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
    private var serverSocket: ServerSocket? = null
    private var acceptThread: Thread? = null
    private var workerPool: ThreadPoolExecutor? = null
    private val openSockets = ConcurrentHashMap.newKeySet<Socket>()

    @Volatile
    var isRunning: Boolean = false
        private set

    fun start() {
        stop()
        val socket = ServerSocket().apply {
            reuseAddress = true
            receiveBufferSize = SocketRelay.SOCKET_BUFFER_SIZE
            bind(InetSocketAddress(InetAddress.getByName(bindAddress), port), 64)
        }
        val counter = AtomicInteger(1)
        val pool = ThreadPoolExecutor(
            2,
            16,
            60L,
            TimeUnit.SECONDS,
            ArrayBlockingQueue(64),
            ThreadFactory { r ->
                Thread(r, "pac-worker-\${counter.getAndIncrement()}").apply { isDaemon = true }
            },
            ThreadPoolExecutor.AbortPolicy()
        )
        serverSocket = socket
        workerPool = pool
        isRunning = true
        logger.info("PAC", "Listening on $bindAddress:$port (/proxy.pac & /setup, auth=\${if (authEnabled) "on" else "off"})")

        acceptThread = Thread({
            while (isRunning && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                openSockets.add(client)
                try {
                    pool.execute { handleClient(client) }
                } catch (_: RejectedExecutionException) {
                    openSockets.remove(client)
                    runCatching { client.close() }
                }
            }
        }, "pac-accept").apply {
            isDaemon = true
            start()
        }
    }

    fun stop() {
        val wasOpen = serverSocket != null || openSockets.isNotEmpty()
        isRunning = false
        runCatching { serverSocket?.close() }
        serverSocket = null
        openSockets.forEach { sock -> runCatching { sock.close() } }
        openSockets.clear()
        workerPool?.shutdownNow()
        workerPool = null
        acceptThread?.interrupt()
        acceptThread = null
        if (wasOpen) {
            logger.info("PAC", "Stopped and closed all sockets on port $port")
        }
    }

    private fun handleClient(client: Socket) {
        meter.onConnectionOpened()
        SocketRelay.tuneSocket(client, 10_000)
        try {
            val reader = BufferedReader(InputStreamReader(client.getInputStream(), Charsets.ISO_8859_1))
            val requestLine = reader.readLine() ?: return
            meter.addSent(ServerKind.PAC, requestLine.length.toLong())
            var hostHeader: String? = null
            var authHeader: String? = null
            while (true) {
                val line = reader.readLine() ?: break
                if (line.isEmpty()) break
                meter.addSent(ServerKind.PAC, line.length.toLong())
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
            meter.addReceived(ServerKind.PAC, bytes.size.toLong())
        } catch (_: java.io.EOFException) {
            // Normal client EOF
        } catch (e: Exception) {
            if (isRunning) {
                logger.error("PAC", "Request failed — \${SocketErrors.format(e)}")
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
  button{background:#00C5D8;color:#fff;border:0;border-radius:8px;padding:8px 14px;font-weight:600;font-size:13px;cursor:pointer}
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

import ${pkg}.core.SocketErrors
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
                error = SocketErrors.format(e)
            )
        }
    }
}
`,
    },
    {
      path: `${base}/proxy/ProxySelfTester.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Built-in 3-step self-test: (1) TCP connect to listener LAN IP:port, (2) HTTP request through proxy, (3) fetch public IP through proxy, reporting exact errno on failure.',
      content: `package ${pkg}.proxy

import ${pkg}.core.LatinDigits
import ${pkg}.core.ProxyStateStore
import ${pkg}.core.SocketErrors
import ${pkg}.model.SelfTestReport
import ${pkg}.model.SelfTestStep
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetSocketAddress
import java.net.Socket
import java.text.SimpleDateFormat
import java.util.Base64
import java.util.Date
import java.util.Locale

object ProxySelfTester {
    private const val TIMEOUT_MS = 8_000
    private val IPV4_PATTERN = Regex("\\\\b(\\\\d{1,3}(?:\\\\.\\\\d{1,3}){3})\\\\b")

    suspend fun run(
        lanIp: String,
        port: Int,
        authEnabled: Boolean,
        username: String,
        password: String
    ): SelfTestReport = withContext(Dispatchers.IO) {
        val cleanIp = LatinDigits.formatIp(lanIp.trim())
        val portStr = LatinDigits.formatInt(port)
        val steps = mutableListOf<SelfTestStep>()

        val authHeader = if (authEnabled && username.isNotEmpty()) {
            val token = Base64.getEncoder()
                .encodeToString("$username:$password".toByteArray(Charsets.UTF_8))
            "Proxy-Authorization: Basic $token\\r\\n"
        } else ""

        // Step 1: TCP connect to the listener's own LAN IP and port
        val t1 = System.currentTimeMillis()
        val step1Ok = try {
            Socket().use { sock ->
                sock.tcpNoDelay = true
                sock.connect(InetSocketAddress(cleanIp, port), 5_000)
            }
            val ms = System.currentTimeMillis() - t1
            steps.add(
                SelfTestStep(
                    name = "1. TCP listener",
                    passed = true,
                    detail = "Connected to $cleanIp:$portStr",
                    latencyMs = ms
                )
            )
            true
        } catch (e: Exception) {
            val ms = System.currentTimeMillis() - t1
            val detail = SocketErrors.format(e)
            ProxyStateStore.logger.error("SELF-TEST", "Step 1 TCP $cleanIp:$portStr failed — $detail")
            steps.add(
                SelfTestStep(
                    name = "1. TCP listener",
                    passed = false,
                    detail = detail,
                    latencyMs = ms
                )
            )
            false
        }

        if (!step1Ok) {
            return@withContext finish(
                steps,
                "Listener fault: cannot reach $cleanIp:$portStr. Verify HTTP proxy is started and bound to LAN."
            )
        }

        // Step 2: Real HTTP request through the proxy to a known host
        val t2 = System.currentTimeMillis()
        val step2Ok = try {
            val statusLine = sendProxiedGet(cleanIp, port, "http://example.com/", "example.com", authHeader).first
            val ms = System.currentTimeMillis() - t2
            val ok = statusLine.contains(" 200") || statusLine.contains(" 301") || statusLine.contains(" 302")
            if (!ok) {
                ProxyStateStore.logger.error("SELF-TEST", "Step 2 HTTP returned: $statusLine")
            }
            steps.add(
                SelfTestStep(
                    name = "2. HTTP via proxy",
                    passed = ok,
                    detail = if (ok) "example.com → $statusLine" else "Unexpected status: $statusLine",
                    latencyMs = ms
                )
            )
            ok
        } catch (e: Exception) {
            val ms = System.currentTimeMillis() - t2
            val detail = SocketErrors.format(e)
            ProxyStateStore.logger.error("SELF-TEST", "Step 2 HTTP failed — $detail")
            steps.add(
                SelfTestStep(
                    name = "2. HTTP via proxy",
                    passed = false,
                    detail = detail,
                    latencyMs = ms
                )
            )
            false
        }

        if (!step2Ok) {
            return@withContext finish(
                steps,
                "Tunnel / upstream fault: listener accepted TCP, but proxied HTTP request failed."
            )
        }

        // Step 3: Fetch public IP through the proxy
        val t3 = System.currentTimeMillis()
        val step3Ok = try {
            val (statusLine, body) = sendProxiedGet(
                cleanIp, port, "http://api.ipify.org/?format=text", "api.ipify.org", authHeader
            )
            val ms = System.currentTimeMillis() - t3
            val ip = IPV4_PATTERN.find(body)?.value
            if (ip != null) {
                val formatted = LatinDigits.formatIp(ip)
                ProxyStateStore.setPublicIp(formatted)
                steps.add(
                    SelfTestStep(
                        name = "3. Public IP via proxy",
                        passed = true,
                        detail = "Exit IP: $formatted ($statusLine)",
                        latencyMs = ms
                    )
                )
                true
            } else {
                val detail = "No IPv4 in response ($statusLine)"
                ProxyStateStore.logger.error("SELF-TEST", "Step 3 public IP failed — $detail")
                steps.add(
                    SelfTestStep(
                        name = "3. Public IP via proxy",
                        passed = false,
                        detail = detail,
                        latencyMs = ms
                    )
                )
                false
            }
        } catch (e: Exception) {
            val ms = System.currentTimeMillis() - t3
            val detail = SocketErrors.format(e)
            ProxyStateStore.logger.error("SELF-TEST", "Step 3 public IP failed — $detail")
            steps.add(
                SelfTestStep(
                    name = "3. Public IP via proxy",
                    passed = false,
                    detail = detail,
                    latencyMs = ms
                )
            )
            false
        }

        return@withContext if (step3Ok) {
            val egress = ProxyStateStore.state.value.egress
            val pathNote = if (egress.interfaceName != null) {
                " via \${egress.interfaceName}\${if (egress.isVpn) " (VPN)" else ""}"
            } else ""
            finish(steps, "Proxy & tunnel OK$pathNote. If PC still fails, check VPN LAN access or client config.")
        } else {
            finish(steps, "Partial fault: HTTP reached example.com, but public IP lookup failed.")
        }
    }

    private fun sendProxiedGet(
        proxyIp: String,
        proxyPort: Int,
        url: String,
        hostHeader: String,
        authHeader: String
    ): Pair<String, String> {
        Socket().use { socket ->
            socket.tcpNoDelay = true
            socket.soTimeout = TIMEOUT_MS
            socket.connect(InetSocketAddress(proxyIp, proxyPort), 5_000)

            val out = socket.getOutputStream()
            val req = "GET $url HTTP/1.1\\r\\n" +
                "Host: $hostHeader\\r\\n" +
                authHeader +
                "User-Agent: ProxyRelay-SelfTest/1.0\\r\\n" +
                "Connection: close\\r\\n\\r\\n"
            out.write(req.toByteArray(Charsets.ISO_8859_1))
            out.flush()

            val reader = BufferedReader(InputStreamReader(socket.getInputStream(), Charsets.ISO_8859_1))
            val statusLine = reader.readLine() ?: throw IllegalStateException("Empty HTTP response from proxy")
            // Skip headers
            while (true) {
                val line = reader.readLine() ?: break
                if (line.isEmpty()) break
            }
            val body = buildString {
                var lines = 0
                while (lines < 16) {
                    val line = reader.readLine() ?: break
                    append(line).append("\\n")
                    lines++
                }
            }.trim()
            return statusLine to body
        }
    }

    private fun finish(steps: List<SelfTestStep>, summary: String): SelfTestReport {
        val ts = SimpleDateFormat("HH:mm:ss", Locale.US).format(Date())
        ProxyStateStore.logger.info("SELF-TEST", summary)
        return SelfTestReport(
            running = false,
            steps = steps,
            summary = summary,
            completedAt = ts
        )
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
import android.graphics.BitmapFactory
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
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
        val discovered = NetworkMonitor.discoverIpv4Addresses()
        val availableIps = discovered.map { it.ipAddress }.toSet()

        // HTTP Proxy
        if (prefs.httpEnabled) {
            val bindIp = prefs.httpBindAddress.ifBlank { "0.0.0.0" }
            if (NetworkMonitor.isVpnAddress(bindIp, discovered)) {
                httpServer?.stop()
                httpServer = null
                mdnsBroadcaster?.unregister(ServerKind.HTTP)
                val msg = "Refused VPN bind on $bindIp — clients on hotspot/Wi-Fi cannot route to a VPN tunnel address. Select a LAN interface."
                ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.ERROR, msg)
                ProxyStateStore.setSystemNotice(this, "HTTP: $msg", needsRestart = false)
                ProxyStateStore.logger.error("HTTP", msg)
            } else if (prefs.httpPowerSave && bindIp != "0.0.0.0" && bindIp !in availableIps) {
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
            if (NetworkMonitor.isVpnAddress(bindIp, discovered)) {
                socksServer?.stop()
                socksServer = null
                mdnsBroadcaster?.unregister(ServerKind.SOCKS)
                val msg = "Refused VPN bind on $bindIp — clients on hotspot/Wi-Fi cannot route to a VPN tunnel address. Select a LAN interface."
                ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.ERROR, msg)
                ProxyStateStore.setSystemNotice(this, "SOCKS: $msg", needsRestart = false)
                ProxyStateStore.logger.error("SOCKS", msg)
            } else if (prefs.socksPowerSave && bindIp != "0.0.0.0" && bindIp !in availableIps) {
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
            if (NetworkMonitor.isVpnAddress(bindIp, discovered)) {
                pacServer?.stop()
                pacServer = null
                mdnsBroadcaster?.unregister(ServerKind.PAC)
                val msg = "Refused VPN bind on $bindIp — clients on hotspot/Wi-Fi cannot route to a VPN tunnel address. Select a LAN interface."
                ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.ERROR, msg)
                ProxyStateStore.setSystemNotice(this, "PAC: $msg", needsRestart = false)
                ProxyStateStore.logger.error("PAC", msg)
            } else if (prefs.pacPowerSave && bindIp != "0.0.0.0" && bindIp !in availableIps) {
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

        val largeIcon = BitmapFactory.decodeResource(resources, R.drawable.ic_notification_large)
        return NotificationCompat.Builder(this, ProxyRelayApp.CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_stat_proxy)
            .setLargeIcon(largeIcon)
            .setColor(ContextCompat.getColor(this, R.color.brand_primary))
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
