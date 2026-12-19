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
      description: 'Immutable state models for servers, network interfaces, traffic, logs, and upstream test results.',
      content: `package ${pkg}.model

enum class ServerKind { HTTP, SOCKS, PAC }

enum class ServerStatus { STOPPED, RUNNING, ERROR }

enum class UpstreamType { HTTP, SOCKS5, SOCKS4 }

data class ServerConfig(
    val kind: ServerKind,
    val enabled: Boolean = false,
    val port: Int,
    val authEnabled: Boolean = false,
    val username: String = "",
    val password: String = "",
    val status: ServerStatus = ServerStatus.STOPPED,
    val error: String? = null
)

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
    val wakeLockEnabled: Boolean = true,
    val addresses: List<NetworkAddressInfo> = emptyList(),
    val traffic: TrafficSnapshot = TrafficSnapshot(),
    val logs: List<LogEntry> = emptyList()
) {
    val anyRunning: Boolean
        get() = http.status == ServerStatus.RUNNING ||
            socks.status == ServerStatus.RUNNING ||
            pac.status == ServerStatus.RUNNING
}
`,
    },
    {
      path: `${base}/data/ProxyPreferences.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Local SharedPreferences repository persisting ports, wake lock preference, and separate HTTP/SOCKS credentials.',
      content: `package ${pkg}.data

import android.content.Context
import android.content.SharedPreferences

class ProxyPreferences(context: Context) {
    private val prefs: SharedPreferences =
        context.applicationContext.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)

    var httpPort: Int
        get() = prefs.getInt(KEY_HTTP_PORT, ${config.httpPort})
        set(value) = prefs.edit().putInt(KEY_HTTP_PORT, value).apply()

    var httpAuthEnabled: Boolean
        get() = prefs.getBoolean(KEY_HTTP_AUTH, false)
        set(value) = prefs.edit().putBoolean(KEY_HTTP_AUTH, value).apply()

    var httpUsername: String
        get() = prefs.getString(KEY_HTTP_USER, "") ?: ""
        set(value) = prefs.edit().putString(KEY_HTTP_USER, value).apply()

    var httpPassword: String
        get() = prefs.getString(KEY_HTTP_PASS, "") ?: ""
        set(value) = prefs.edit().putString(KEY_HTTP_PASS, value).apply()

    var socksPort: Int
        get() = prefs.getInt(KEY_SOCKS_PORT, ${config.socksPort})
        set(value) = prefs.edit().putInt(KEY_SOCKS_PORT, value).apply()

    var socksAuthEnabled: Boolean
        get() = prefs.getBoolean(KEY_SOCKS_AUTH, false)
        set(value) = prefs.edit().putBoolean(KEY_SOCKS_AUTH, value).apply()

    var socksUsername: String
        get() = prefs.getString(KEY_SOCKS_USER, "") ?: ""
        set(value) = prefs.edit().putString(KEY_SOCKS_USER, value).apply()

    var socksPassword: String
        get() = prefs.getString(KEY_SOCKS_PASS, "") ?: ""
        set(value) = prefs.edit().putString(KEY_SOCKS_PASS, value).apply()

    var pacPort: Int
        get() = prefs.getInt(KEY_PAC_PORT, ${config.pacPort})
        set(value) = prefs.edit().putInt(KEY_PAC_PORT, value).apply()

    var wakeLockEnabled: Boolean
        get() = prefs.getBoolean(KEY_WAKE_LOCK, true)
        set(value) = prefs.edit().putBoolean(KEY_WAKE_LOCK, value).apply()

    var httpEnabled: Boolean
        get() = prefs.getBoolean(KEY_HTTP_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_HTTP_ENABLED, value).apply()

    var socksEnabled: Boolean
        get() = prefs.getBoolean(KEY_SOCKS_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_SOCKS_ENABLED, value).apply()

    var pacEnabled: Boolean
        get() = prefs.getBoolean(KEY_PAC_ENABLED, false)
        set(value) = prefs.edit().putBoolean(KEY_PAC_ENABLED, value).apply()

    companion object {
        private const val PREFS_NAME = "proxyrelay_prefs"
        private const val KEY_HTTP_PORT = "http_port"
        private const val KEY_HTTP_AUTH = "http_auth"
        private const val KEY_HTTP_USER = "http_user"
        private const val KEY_HTTP_PASS = "http_pass"
        private const val KEY_HTTP_ENABLED = "http_enabled"

        private const val KEY_SOCKS_PORT = "socks_port"
        private const val KEY_SOCKS_AUTH = "socks_auth"
        private const val KEY_SOCKS_USER = "socks_user"
        private const val KEY_SOCKS_PASS = "socks_pass"
        private const val KEY_SOCKS_ENABLED = "socks_enabled"

        private const val KEY_PAC_PORT = "pac_port"
        private const val KEY_PAC_ENABLED = "pac_enabled"
        private const val KEY_WAKE_LOCK = "wake_lock"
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
                timestamp = timeFormat.format(Date()),
                tag = tag,
                level = level,
                message = message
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

    fun reset() {
        totalSent.set(0L)
        totalReceived.set(0L)
        windowSent.set(0L)
        windowReceived.set(0L)
        recentConnections.set(activeConnections.get())
        maxSentPerSec = 0L
        maxReceivedPerSec = 0L
        synchronized(history) {
            history.clear()
        }
        _snapshot.value = TrafficSnapshot(activeConnections = activeConnections.get())
    }
}
`,
    },
    {
      path: `${base}/core/ProxyStateStore.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Process-wide state holder synchronizing server switches, ports, separate auth configs, live IPs, traffic, and logs between UI and foreground service.',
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
    private var initialized = false

    fun init(context: Context) {
        if (initialized) return
        synchronized(this) {
            if (initialized) return
            val prefs = ProxyPreferences(context)
            _state.value = ProxyUiState(
                http = ServerConfig(
                    kind = ServerKind.HTTP,
                    enabled = prefs.httpEnabled,
                    port = prefs.httpPort,
                    authEnabled = prefs.httpAuthEnabled,
                    username = prefs.httpUsername,
                    password = prefs.httpPassword
                ),
                socks = ServerConfig(
                    kind = ServerKind.SOCKS,
                    enabled = prefs.socksEnabled,
                    port = prefs.socksPort,
                    authEnabled = prefs.socksAuthEnabled,
                    username = prefs.socksUsername,
                    password = prefs.socksPassword
                ),
                pac = ServerConfig(
                    kind = ServerKind.PAC,
                    enabled = prefs.pacEnabled,
                    port = prefs.pacPort
                ),
                wakeLockEnabled = prefs.wakeLockEnabled
            )
            initialized = true
        }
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

    fun setWakeLockEnabled(enabled: Boolean) {
        _state.update { it.copy(wakeLockEnabled = enabled) }
    }

    fun setAddresses(addresses: List<NetworkAddressInfo>) {
        _state.update { it.copy(addresses = addresses) }
    }
}
`,
    },
    {
      path: `${base}/core/NetworkMonitor.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Discovers all non-loopback IPv4 interfaces with NetworkInterface.getNetworkInterfaces() and listens for Wi-Fi and hotspot state changes.',
      content: `package ${pkg}.core

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.net.ConnectivityManager
import android.net.Network
import android.net.NetworkRequest
import android.net.wifi.WifiManager
import android.os.Build
import ${pkg}.model.NetworkAddressInfo
import java.net.Inet4Address
import java.net.NetworkInterface
import java.util.Collections

class NetworkMonitor(
    private val context: Context,
    private val onChanged: (List<NetworkAddressInfo>) -> Unit
) {
    private val connectivityManager =
        context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager

    private val networkCallback = object : ConnectivityManager.NetworkCallback() {
        override fun onAvailable(network: Network) = refresh()
        override fun onLost(network: Network) = refresh()
        override fun onLinkPropertiesChanged(
            network: Network,
            linkProperties: android.net.LinkProperties
        ) = refresh()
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
        onChanged(discoverIpv4Addresses())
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
                        val ip = addr.hostAddress ?: continue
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
      description: 'HTTP/HTTPS proxy server bound to 0.0.0.0 supporting plain HTTP forwarding, CONNECT tunneling, and Basic Proxy-Authorization.',
      content: `package ${pkg}.proxy

import ${pkg}.core.SessionLogger
import ${pkg}.core.TrafficMeter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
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

class HttpProxyServer(
    val port: Int,
    private val authEnabled: Boolean,
    private val username: String,
    private val password: String,
    private val meter: TrafficMeter,
    private val logger: SessionLogger
) {
    private var serverSocket: ServerSocket? = null
    private var acceptJob: Job? = null

    fun start(scope: CoroutineScope) {
        val socket = ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(InetAddress.getByName("0.0.0.0"), port), 64)
        }
        serverSocket = socket
        logger.info("HTTP", "Listening on 0.0.0.0:$port (auth=\${if (authEnabled) "on" else "off"})")

        acceptJob = scope.launch(Dispatchers.IO) {
            while (isActive && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                launch(Dispatchers.IO) { handleClient(client) }
            }
        }
    }

    fun stop() {
        acceptJob?.cancel()
        runCatching { serverSocket?.close() }
        serverSocket = null
        logger.info("HTTP", "Stopped on port $port")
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

            val requestLine = lines.first()
            val parts = requestLine.split(" ")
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
                    runCatching { remote.close() }
                }
            }
        } catch (e: Exception) {
            logger.warn("HTTP", e.message ?: "Connection error")
        } finally {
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
                    val key = line.substring(0, idx).trim().lowercase()
                    val value = line.substring(idx + 1).trim()
                    map[key] = value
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
            val user = decoded.substring(0, sep)
            val pass = decoded.substring(sep + 1)
            return user == expectedUser && pass == expectedPass
        }
    }
}
`,
    },
    {
      path: `${base}/proxy/SocksProxyServer.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'SOCKS5 proxy (RFC 1928 + RFC 1929 auth, IPv4 & domain names) with automatic SOCKS4/4a fallback.',
      content: `package ${pkg}.proxy

import ${pkg}.core.SessionLogger
import ${pkg}.core.TrafficMeter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.DataInputStream
import java.io.OutputStream
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket

class SocksProxyServer(
    val port: Int,
    private val authEnabled: Boolean,
    private val username: String,
    private val password: String,
    private val meter: TrafficMeter,
    private val logger: SessionLogger
) {
    private var serverSocket: ServerSocket? = null
    private var acceptJob: Job? = null

    fun start(scope: CoroutineScope) {
        val socket = ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(InetAddress.getByName("0.0.0.0"), port), 64)
        }
        serverSocket = socket
        logger.info("SOCKS", "Listening on 0.0.0.0:$port (v5+v4 fallback, auth=\${if (authEnabled) "on" else "off"})")

        acceptJob = scope.launch(Dispatchers.IO) {
            while (isActive && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                launch(Dispatchers.IO) { handleClient(client) }
            }
        }
    }

    fun stop() {
        acceptJob?.cancel()
        runCatching { serverSocket?.close() }
        serverSocket = null
        logger.info("SOCKS", "Stopped on port $port")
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
            logger.warn("SOCKS", e.message ?: "SOCKS session error")
        } finally {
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
        input.readUnsignedByte() // RSV
        val atyp = input.readUnsignedByte()
        if (ver != SOCKS5_VERSION || cmd != CMD_CONNECT) {
            sendSocks5Reply(output, 0x07) // Command not supported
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
                sendSocks5Reply(output, 0x08) // Address type not supported
                return
            }
        }
        val targetPort = input.readUnsignedShort()

        val remote = Socket()
        try {
            remote.connect(InetSocketAddress(host, targetPort), 15_000)
            remote.soTimeout = 60_000
            sendSocks5Reply(output, 0x00)
            logger.info("SOCKS", "SOCKS5 CONNECT $host:$targetPort")
            SocketRelay.relay(client, remote, meter)
        } catch (e: Exception) {
            sendSocks5Reply(output, 0x04) // Host unreachable
            throw e
        } finally {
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
        readNullTerminatedString(input) // userId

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
        try {
            remote.connect(InetSocketAddress(host, targetPort), 15_000)
            remote.soTimeout = 60_000
            output.write(byteArrayOf(0x00, 0x5A, 0, 0, 0, 0, 0, 0))
            output.flush()
            logger.info("SOCKS", "SOCKS4 CONNECT $host:$targetPort")
            SocketRelay.relay(client, remote, meter)
        } catch (e: Exception) {
            output.write(byteArrayOf(0x00, 0x5B, 0, 0, 0, 0, 0, 0))
            output.flush()
            throw e
        } finally {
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
      description: 'Minimal HTTP server serving /proxy.pac that directs clients to the HTTP proxy address.',
      content: `package ${pkg}.proxy

import ${pkg}.core.SessionLogger
import ${pkg}.core.TrafficMeter
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import java.io.BufferedReader
import java.io.InputStreamReader
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.ServerSocket
import java.net.Socket

class PacHttpServer(
    val port: Int,
    private val httpProxyPortProvider: () -> Int,
    private val meter: TrafficMeter,
    private val logger: SessionLogger
) {
    private var serverSocket: ServerSocket? = null
    private var acceptJob: Job? = null

    fun start(scope: CoroutineScope) {
        val socket = ServerSocket().apply {
            reuseAddress = true
            bind(InetSocketAddress(InetAddress.getByName("0.0.0.0"), port), 32)
        }
        serverSocket = socket
        logger.info("PAC", "Listening on 0.0.0.0:$port/proxy.pac")

        acceptJob = scope.launch(Dispatchers.IO) {
            while (isActive && !socket.isClosed) {
                val client = try {
                    socket.accept()
                } catch (_: Exception) {
                    break
                }
                launch(Dispatchers.IO) { handleClient(client) }
            }
        }
    }

    fun stop() {
        acceptJob?.cancel()
        runCatching { serverSocket?.close() }
        serverSocket = null
        logger.info("PAC", "Stopped on port $port")
    }

    private fun handleClient(client: Socket) {
        meter.onConnectionOpened()
        try {
            client.soTimeout = 10_000
            val reader = BufferedReader(InputStreamReader(client.getInputStream(), Charsets.ISO_8859_1))
            val requestLine = reader.readLine() ?: return
            var hostHeader: String? = null
            while (true) {
                val line = reader.readLine() ?: break
                if (line.isEmpty()) break
                if (line.startsWith("Host:", ignoreCase = true)) {
                    hostHeader = line.substring(5).trim().substringBefore(":")
                }
            }

            val proxyHost = hostHeader.takeUnless { it.isNullOrBlank() }
                ?: client.localAddress.hostAddress
                ?: "127.0.0.1"
            val httpPort = httpProxyPortProvider()
            val path = requestLine.split(" ").getOrNull(1) ?: "/"

            val response = if (path.startsWith("/proxy.pac") || path == "/") {
                val body = buildPacScript(proxyHost, httpPort)
                buildHttpResponse("200 OK", "application/x-ns-proxy-autoconfig; charset=utf-8", body)
            } else {
                buildHttpResponse("404 Not Found", "text/plain; charset=utf-8", "Use /proxy.pac\\n")
            }

            val bytes = response.toByteArray(Charsets.UTF_8)
            client.getOutputStream().write(bytes)
            client.getOutputStream().flush()
            meter.addReceived(bytes.size.toLong())
            logger.info("PAC", "Served $path -> PROXY $proxyHost:$httpPort")
        } catch (e: Exception) {
            logger.warn("PAC", e.message ?: "PAC request error")
        } finally {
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
      path: `${base}/service/ProxyForegroundService.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Android 15 specialUse foreground service managing all 3 servers, persistent notification with Stop action, wake lock, and 1-second traffic ticker.',
      content: `package ${pkg}.service

import android.app.Notification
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
import ${pkg}.core.NetworkMonitor
import ${pkg}.core.ProxyStateStore
import ${pkg}.data.ProxyPreferences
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

class ProxyForegroundService : Service() {
    private val serviceScope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private var tickerJob: Job? = null
    private var wakeLock: PowerManager.WakeLock? = null
    private var networkMonitor: NetworkMonitor? = null

    private var httpServer: HttpProxyServer? = null
    private var socksServer: SocksProxyServer? = null
    private var pacServer: PacHttpServer? = null

    override fun onCreate() {
        super.onCreate()
        ProxyStateStore.init(this)
        networkMonitor = NetworkMonitor(this) { addresses ->
            ProxyStateStore.setAddresses(addresses)
        }.also { it.start() }

        tickerJob = serviceScope.launch {
            while (isActive) {
                ProxyStateStore.trafficMeter.tickOneSecond()
                delay(1000L)
            }
        }
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            ACTION_STOP_ALL -> {
                stopAllServers()
                stopSelf()
                return START_NOT_STICKY
            }
            ACTION_SYNC -> {
                promoteToForeground()
                syncServersWithState()
                updateWakeLock()
                updateNotification()
                if (!ProxyStateStore.state.value.anyRunning) {
                    stopSelf()
                    return START_NOT_STICKY
                }
            }
            else -> {
                promoteToForeground()
                syncServersWithState()
                updateWakeLock()
                updateNotification()
            }
        }
        return START_STICKY
    }

    override fun onDestroy() {
        stopAllServers()
        releaseWakeLock()
        networkMonitor?.stop()
        tickerJob?.cancel()
        serviceScope.cancel()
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

    private fun syncServersWithState() {
        val state = ProxyStateStore.state.value

        // HTTP Proxy
        if (state.http.enabled) {
            if (httpServer == null || httpServer?.port != state.http.port) {
                httpServer?.stop()
                httpServer = null
                try {
                    val server = HttpProxyServer(
                        port = state.http.port,
                        authEnabled = state.http.authEnabled,
                        username = state.http.username,
                        password = state.http.password,
                        meter = ProxyStateStore.trafficMeter,
                        logger = ProxyStateStore.logger
                    )
                    server.start(serviceScope)
                    httpServer = server
                    ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.RUNNING, null)
                } catch (e: Exception) {
                    ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.ERROR, e.message)
                    ProxyStateStore.logger.error("HTTP", e.message ?: "Bind failed")
                }
            }
        } else {
            httpServer?.stop()
            httpServer = null
            ProxyStateStore.setStatus(ServerKind.HTTP, ServerStatus.STOPPED, null)
        }

        // SOCKS5/4 Proxy
        if (state.socks.enabled) {
            if (socksServer == null || socksServer?.port != state.socks.port) {
                socksServer?.stop()
                socksServer = null
                try {
                    val server = SocksProxyServer(
                        port = state.socks.port,
                        authEnabled = state.socks.authEnabled,
                        username = state.socks.username,
                        password = state.socks.password,
                        meter = ProxyStateStore.trafficMeter,
                        logger = ProxyStateStore.logger
                    )
                    server.start(serviceScope)
                    socksServer = server
                    ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.RUNNING, null)
                } catch (e: Exception) {
                    ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.ERROR, e.message)
                    ProxyStateStore.logger.error("SOCKS", e.message ?: "Bind failed")
                }
            }
        } else {
            socksServer?.stop()
            socksServer = null
            ProxyStateStore.setStatus(ServerKind.SOCKS, ServerStatus.STOPPED, null)
        }

        // PAC Server
        if (state.pac.enabled) {
            if (pacServer == null || pacServer?.port != state.pac.port) {
                pacServer?.stop()
                pacServer = null
                try {
                    val server = PacHttpServer(
                        port = state.pac.port,
                        httpProxyPortProvider = { ProxyStateStore.state.value.http.port },
                        meter = ProxyStateStore.trafficMeter,
                        logger = ProxyStateStore.logger
                    )
                    server.start(serviceScope)
                    pacServer = server
                    ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.RUNNING, null)
                } catch (e: Exception) {
                    ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.ERROR, e.message)
                    ProxyStateStore.logger.error("PAC", e.message ?: "Bind failed")
                }
            }
        } else {
            pacServer?.stop()
            pacServer = null
            ProxyStateStore.setStatus(ServerKind.PAC, ServerStatus.STOPPED, null)
        }
    }

    private fun stopAllServers() {
        val prefs = ProxyPreferences(this)
        httpServer?.stop()
        httpServer = null
        socksServer?.stop()
        socksServer = null
        pacServer?.stop()
        pacServer = null

        prefs.httpEnabled = false
        prefs.socksEnabled = false
        prefs.pacEnabled = false

        ProxyStateStore.updateServer(ServerKind.HTTP) {
            it.copy(enabled = false, status = ServerStatus.STOPPED, error = null)
        }
        ProxyStateStore.updateServer(ServerKind.SOCKS) {
            it.copy(enabled = false, status = ServerStatus.STOPPED, error = null)
        }
        ProxyStateStore.updateServer(ServerKind.PAC) {
            it.copy(enabled = false, status = ServerStatus.STOPPED, error = null)
        }
        releaseWakeLock()
    }

    private fun updateWakeLock() {
        val wantsLock = ProxyStateStore.state.value.wakeLockEnabled &&
            ProxyStateStore.state.value.anyRunning
        if (wantsLock) {
            if (wakeLock?.isHeld != true) {
                val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
                wakeLock = pm.newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "ProxyRelay::ServerLock").apply {
                    setReferenceCounted(false)
                    acquire()
                }
                ProxyStateStore.logger.info("SVC", "Partial wake lock acquired")
            }
        } else {
            releaseWakeLock()
        }
    }

    private fun releaseWakeLock() {
        runCatching {
            if (wakeLock?.isHeld == true) {
                wakeLock?.release()
                ProxyStateStore.logger.info("SVC", "Partial wake lock released")
            }
        }
        wakeLock = null
    }

    private fun buildNotification(): Notification {
        val state = ProxyStateStore.state.value
        val activePorts = buildList {
            if (state.http.status == ServerStatus.RUNNING) add("HTTP :\${state.http.port}")
            if (state.socks.status == ServerStatus.RUNNING) add("SOCKS :\${state.socks.port}")
            if (state.pac.status == ServerStatus.RUNNING) add("PAC :\${state.pac.port}")
        }
        val contentText = if (activePorts.isEmpty()) {
            "Starting proxy service..."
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
        val mgr = getSystemService(Context.NOTIFICATION_SERVICE) as android.app.NotificationManager
        mgr.notify(NOTIFICATION_ID, buildNotification())
    }

    companion object {
        const val ACTION_SYNC = "action_sync"
        const val ACTION_STOP_ALL = "action_stop_all"
        const val NOTIFICATION_ID = 1001

        fun sync(context: Context) {
            val intent = Intent(context, ProxyForegroundService::class.java).apply {
                action = ACTION_SYNC
            }
            val anyEnabled = ProxyStateStore.state.value.let {
                it.http.enabled || it.socks.enabled || it.pac.enabled
            }
            if (anyEnabled) {
                if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                    context.startForegroundService(intent)
                } else {
                    context.startService(intent)
                }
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
