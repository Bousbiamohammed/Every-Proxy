import type { GeneratedFile, ProjectConfig } from '../types/project';

function packageToPath(pkg: string): string {
  return pkg.replace(/\./g, '/');
}

export function generateKotlinUiAndTests(config: ProjectConfig): GeneratedFile[] {
  const pkg = config.packageName.trim() || 'com.proxyrelay.app';
  const safeAppName = config.appName.trim() || 'ProxyRelay';
  const base = `app/src/main/java/${packageToPath(pkg)}`;
  const testBase = `app/src/test/java/${packageToPath(pkg)}`;

  return [
    {
      path: `${base}/ProxyRelayApp.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Application entry point registering notification channel and initializing state store.',
      content: `package ${pkg}

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import ${pkg}.core.ProxyStateStore

class ProxyRelayApp : Application() {
    override fun onCreate() {
        super.onCreate()
        ProxyStateStore.init(this)
        createNotificationChannel()
    }

    private fun createNotificationChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val channel = NotificationChannel(
                CHANNEL_ID,
                getString(R.string.notification_channel_name),
                NotificationManager.IMPORTANCE_LOW
            ).apply {
                description = getString(R.string.notification_channel_desc)
                setShowBadge(false)
            }
            val manager = getSystemService(NotificationManager::class.java)
            manager.createNotificationChannel(channel)
        }
    }

    companion object {
        const val CHANNEL_ID = "proxy_server_status"
    }
}
`,
    },
    {
      path: `${base}/ui/MainActivity.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Single-activity host with MaterialToolbar, ViewPager2, and Server / Client tabs.',
      content: `package ${pkg}.ui

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.google.android.material.tabs.TabLayoutMediator
import ${pkg}.R
import ${pkg}.databinding.ActivityMainBinding

class MainActivity : AppCompatActivity() {
    private lateinit var binding: ActivityMainBinding

    private val notificationPermission = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { /* Notification visibility handled gracefully by OS */ }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        binding.viewPager.adapter = MainPagerAdapter(this)
        TabLayoutMediator(binding.tabLayout, binding.viewPager) { tab, position ->
            tab.text = when (position) {
                0 -> getString(R.string.tab_server)
                else -> getString(R.string.tab_client)
            }
        }.attach()

        requestNotificationPermissionIfNeeded()
    }

    private fun requestNotificationPermissionIfNeeded() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                this,
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
            }
        }
    }
}
`,
    },
    {
      path: `${base}/ui/MainPagerAdapter.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'FragmentStateAdapter switching between ServerFragment and ClientFragment.',
      content: `package ${pkg}.ui

import androidx.fragment.app.Fragment
import androidx.fragment.app.FragmentActivity
import androidx.viewpager2.adapter.FragmentStateAdapter

class MainPagerAdapter(activity: FragmentActivity) : FragmentStateAdapter(activity) {
    override fun getItemCount(): Int = 2

    override fun createFragment(position: Int): Fragment = when (position) {
        0 -> ServerFragment()
        else -> ClientFragment()
    }
}
`,
    },
    {
      path: `${base}/ui/SparklineView.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Custom Canvas View rendering sent and received throughput sparklines.',
      content: `package ${pkg}.ui

import android.content.Context
import android.graphics.Canvas
import android.graphics.Paint
import android.graphics.Path
import android.util.AttributeSet
import android.view.View
import androidx.core.content.ContextCompat
import ${pkg}.R
import ${pkg}.model.TrafficSample
import kotlin.math.max

class SparklineView @JvmOverloads constructor(
    context: Context,
    attrs: AttributeSet? = null,
    defStyleAttr: Int = 0
) : View(context, attrs, defStyleAttr) {

    private var samples: List<TrafficSample> = emptyList()

    private val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.surface_muted)
        style = Paint.Style.FILL
    }
    private val gridPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.surface_stroke)
        strokeWidth = 1.5f
    }
    private val sentPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.spark_sent)
        strokeWidth = 3.5f
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }
    private val recvPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
        color = ContextCompat.getColor(context, R.color.spark_recv)
        strokeWidth = 3.5f
        style = Paint.Style.STROKE
        strokeCap = Paint.Cap.ROUND
        strokeJoin = Paint.Join.ROUND
    }

    private val sentPath = Path()
    private val recvPath = Path()

    fun setSamples(newSamples: List<TrafficSample>) {
        samples = newSamples
        invalidate()
    }

    override fun onDraw(canvas: Canvas) {
        super.onDraw(canvas)
        val w = width.toFloat()
        val h = height.toFloat()
        val pad = 8f

        canvas.drawRoundRect(0f, 0f, w, h, 14f, 14f, bgPaint)
        canvas.drawLine(pad, h / 2f, w - pad, h / 2f, gridPaint)

        if (samples.size < 2) return
        val maxVal = max(
            1024L,
            samples.maxOf { max(it.sentBytesPerSec, it.receivedBytesPerSec) }
        ).toFloat()

        val usableW = w - pad * 2f
        val usableH = h - pad * 2f
        val step = usableW / (samples.size - 1).toFloat()

        sentPath.reset()
        recvPath.reset()
        samples.forEachIndexed { idx, sample ->
            val x = pad + idx * step
            val ySent = h - pad - (sample.sentBytesPerSec / maxVal) * usableH
            val yRecv = h - pad - (sample.receivedBytesPerSec / maxVal) * usableH
            if (idx == 0) {
                sentPath.moveTo(x, ySent)
                recvPath.moveTo(x, yRecv)
            } else {
                sentPath.lineTo(x, ySent)
                recvPath.lineTo(x, yRecv)
            }
        }

        canvas.drawPath(recvPath, recvPaint)
        canvas.drawPath(sentPath, sentPaint)
    }
}
`,
    },
    {
      path: `${base}/ui/CopyRowAdapter.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'RecyclerView adapter powering both IP Addresses and copyable PAC URLs lists.',
      content: `package ${pkg}.ui

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.RecyclerView
import ${pkg}.databinding.ItemCopyRowBinding

data class CopyRow(val primary: String, val secondary: String, val copyValue: String)

class CopyRowAdapter(
    private val onCopy: (String) -> Unit
) : RecyclerView.Adapter<CopyRowAdapter.Holder>() {

    private var items: List<CopyRow> = emptyList()

    fun submitList(rows: List<CopyRow>) {
        items = rows
        notifyDataSetChanged()
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val binding = ItemCopyRowBinding.inflate(LayoutInflater.from(parent.context), parent, false)
        return Holder(binding)
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val row = items[position]
        holder.binding.txtPrimary.text = row.primary
        holder.binding.txtSecondary.text = row.secondary
        holder.binding.btnRowCopy.setOnClickListener { onCopy(row.copyValue) }
        holder.binding.root.setOnClickListener { onCopy(row.copyValue) }
    }

    override fun getItemCount(): Int = items.size

    class Holder(val binding: ItemCopyRowBinding) : RecyclerView.ViewHolder(binding.root)
}
`,
    },
    {
      path: `${base}/ui/SessionLogAdapter.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'RecyclerView adapter displaying color-coded monospace session log entries.',
      content: `package ${pkg}.ui

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.core.content.ContextCompat
import androidx.recyclerview.widget.RecyclerView
import ${pkg}.R
import ${pkg}.databinding.ItemLogEntryBinding
import ${pkg}.model.LogEntry

class SessionLogAdapter : RecyclerView.Adapter<SessionLogAdapter.Holder>() {
    private var items: List<LogEntry> = emptyList()

    fun submitList(entries: List<LogEntry>) {
        items = entries
        notifyDataSetChanged()
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val binding = ItemLogEntryBinding.inflate(LayoutInflater.from(parent.context), parent, false)
        return Holder(binding)
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val entry = items[position]
        val ctx = holder.binding.root.context
        val colorRes = when (entry.level) {
            "ERR" -> R.color.status_error
            "WARN" -> R.color.status_warn
            else -> R.color.text_secondary
        }
        holder.binding.txtLogLine.text = entry.format()
        holder.binding.txtLogLine.setTextColor(ContextCompat.getColor(ctx, colorRes))
    }

    override fun getItemCount(): Int = items.size

    class Holder(val binding: ItemLogEntryBinding) : RecyclerView.ViewHolder(binding.root)
}
`,
    },
    {
      path: `${base}/ui/ServerFragment.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Server tab fragment wiring all three server cards, separate HTTP/SOCKS auth, validation, live IPs, PAC URLs, traffic sparkline, connections, and session log.',
      content: `package ${pkg}.ui

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.fragment.app.Fragment
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.recyclerview.widget.LinearLayoutManager
import ${pkg}.R
import ${pkg}.core.NetworkMonitor
import ${pkg}.core.ProxyStateStore
import ${pkg}.data.ProxyPreferences
import ${pkg}.databinding.FragmentServerBinding
import ${pkg}.model.ServerKind
import ${pkg}.model.ServerStatus
import ${pkg}.service.ProxyForegroundService
import kotlinx.coroutines.launch
import java.util.Locale

class ServerFragment : Fragment() {
    private var _binding: FragmentServerBinding? = null
    private val binding get() = _binding!!

    private lateinit var prefs: ProxyPreferences
    private lateinit var ipAdapter: CopyRowAdapter
    private lateinit var pacAdapter: CopyRowAdapter
    private lateinit var logAdapter: SessionLogAdapter
    private var suppressToggleCallbacks = false

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        _binding = FragmentServerBinding.inflate(inflater, container, false)
        return binding.root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        prefs = ProxyPreferences(requireContext())

        ipAdapter = CopyRowAdapter { copyToClipboard("IP Address", it) }
        pacAdapter = CopyRowAdapter { copyToClipboard("PAC URL", it) }
        logAdapter = SessionLogAdapter()

        binding.rvIpAddresses.apply {
            layoutManager = LinearLayoutManager(requireContext())
            adapter = ipAdapter
        }
        binding.rvPacUrls.apply {
            layoutManager = LinearLayoutManager(requireContext())
            adapter = pacAdapter
        }
        binding.rvSessionLog.apply {
            layoutManager = LinearLayoutManager(requireContext())
            adapter = logAdapter
        }

        populateInputs()
        wireControls()
        ProxyStateStore.setAddresses(NetworkMonitor.discoverIpv4Addresses())
        observeState()
    }

    private fun populateInputs() {
        val state = ProxyStateStore.state.value
        binding.edtHttpPort.setText(state.http.port.toString())
        binding.switchHttpAuth.isChecked = state.http.authEnabled
        binding.edtHttpUser.setText(state.http.username)
        binding.edtHttpPass.setText(state.http.password)
        binding.groupHttpAuth.visibility = if (state.http.authEnabled) View.VISIBLE else View.GONE

        binding.edtSocksPort.setText(state.socks.port.toString())
        binding.switchSocksAuth.isChecked = state.socks.authEnabled
        binding.edtSocksUser.setText(state.socks.username)
        binding.edtSocksPass.setText(state.socks.password)
        binding.groupSocksAuth.visibility = if (state.socks.authEnabled) View.VISIBLE else View.GONE

        binding.edtPacPort.setText(state.pac.port.toString())
        binding.switchWakeLock.isChecked = state.wakeLockEnabled
    }

    private fun wireControls() {
        binding.switchHttpAuth.setOnCheckedChangeListener { _, checked ->
            binding.groupHttpAuth.visibility = if (checked) View.VISIBLE else View.GONE
            prefs.httpAuthEnabled = checked
            ProxyStateStore.updateServer(ServerKind.HTTP) { it.copy(authEnabled = checked) }
        }

        binding.switchSocksAuth.setOnCheckedChangeListener { _, checked ->
            binding.groupSocksAuth.visibility = if (checked) View.VISIBLE else View.GONE
            prefs.socksAuthEnabled = checked
            ProxyStateStore.updateServer(ServerKind.SOCKS) { it.copy(authEnabled = checked) }
        }

        binding.switchWakeLock.setOnCheckedChangeListener { _, checked ->
            prefs.wakeLockEnabled = checked
            ProxyStateStore.setWakeLockEnabled(checked)
            if (ProxyStateStore.state.value.anyRunning) {
                ProxyForegroundService.sync(requireContext())
            }
        }

        binding.switchHttp.setOnCheckedChangeListener { _, checked ->
            if (suppressToggleCallbacks) return@setOnCheckedChangeListener
            handleToggle(ServerKind.HTTP, checked)
        }
        binding.switchSocks.setOnCheckedChangeListener { _, checked ->
            if (suppressToggleCallbacks) return@setOnCheckedChangeListener
            handleToggle(ServerKind.SOCKS, checked)
        }
        binding.switchPac.setOnCheckedChangeListener { _, checked ->
            if (suppressToggleCallbacks) return@setOnCheckedChangeListener
            handleToggle(ServerKind.PAC, checked)
        }

        binding.btnRefreshIps.setOnClickListener {
            val addrs = NetworkMonitor.discoverIpv4Addresses()
            ProxyStateStore.setAddresses(addrs)
            ProxyStateStore.logger.info("NET", "Refreshed \${addrs.size} IPv4 interface(s)")
        }

        binding.btnBatteryOpt.setOnClickListener { requestBatteryExemption() }

        binding.btnCopyLog.setOnClickListener {
            copyToClipboard("Session Log", ProxyStateStore.logger.asPlainText())
        }
        binding.btnClearLog.setOnClickListener {
            ProxyStateStore.logger.clear()
        }
    }

    private fun handleToggle(kind: ServerKind, enable: Boolean) {
        if (!enable) {
            when (kind) {
                ServerKind.HTTP -> prefs.httpEnabled = false
                ServerKind.SOCKS -> prefs.socksEnabled = false
                ServerKind.PAC -> prefs.pacEnabled = false
            }
            ProxyStateStore.updateServer(kind) { it.copy(enabled = false) }
            ProxyForegroundService.sync(requireContext())
            return
        }

        val httpPort = binding.edtHttpPort.text?.toString()?.toIntOrNull()
        val socksPort = binding.edtSocksPort.text?.toString()?.toIntOrNull()
        val pacPort = binding.edtPacPort.text?.toString()?.toIntOrNull()

        val selectedPort = when (kind) {
            ServerKind.HTTP -> httpPort
            ServerKind.SOCKS -> socksPort
            ServerKind.PAC -> pacPort
        }

        if (selectedPort == null || selectedPort !in 1..65535) {
            setPortError(kind, "Port must be 1–65535")
            revertSwitch(kind)
            return
        }
        setPortError(kind, null)

        val state = ProxyStateStore.state.value
        val otherPorts = buildList {
            if (kind != ServerKind.HTTP && state.http.enabled) add(state.http.port)
            if (kind != ServerKind.SOCKS && state.socks.enabled) add(state.socks.port)
            if (kind != ServerKind.PAC && state.pac.enabled) add(state.pac.port)
        }
        if (selectedPort in otherPorts) {
            setPortError(kind, "Port already in use by another server")
            revertSwitch(kind)
            return
        }

        when (kind) {
            ServerKind.HTTP -> {
                val auth = binding.switchHttpAuth.isChecked
                val user = binding.edtHttpUser.text?.toString()?.trim().orEmpty()
                val pass = binding.edtHttpPass.text?.toString().orEmpty()
                if (auth && (user.isEmpty() || pass.isEmpty())) {
                    toast("Enter HTTP username and password")
                    revertSwitch(kind)
                    return
                }
                prefs.httpPort = selectedPort
                prefs.httpAuthEnabled = auth
                prefs.httpUsername = user
                prefs.httpPassword = pass
                prefs.httpEnabled = true
                ProxyStateStore.updateServer(kind) {
                    it.copy(enabled = true, port = selectedPort, authEnabled = auth, username = user, password = pass)
                }
            }
            ServerKind.SOCKS -> {
                val auth = binding.switchSocksAuth.isChecked
                val user = binding.edtSocksUser.text?.toString()?.trim().orEmpty()
                val pass = binding.edtSocksPass.text?.toString().orEmpty()
                if (auth && (user.isEmpty() || pass.isEmpty())) {
                    toast("Enter SOCKS username and password")
                    revertSwitch(kind)
                    return
                }
                prefs.socksPort = selectedPort
                prefs.socksAuthEnabled = auth
                prefs.socksUsername = user
                prefs.socksPassword = pass
                prefs.socksEnabled = true
                ProxyStateStore.updateServer(kind) {
                    it.copy(enabled = true, port = selectedPort, authEnabled = auth, username = user, password = pass)
                }
            }
            ServerKind.PAC -> {
                prefs.pacPort = selectedPort
                prefs.pacEnabled = true
                ProxyStateStore.updateServer(kind) {
                    it.copy(enabled = true, port = selectedPort)
                }
            }
        }

        ProxyForegroundService.sync(requireContext())
    }

    private fun setPortError(kind: ServerKind, message: String?) {
        when (kind) {
            ServerKind.HTTP -> binding.tilHttpPort.error = message
            ServerKind.SOCKS -> binding.tilSocksPort.error = message
            ServerKind.PAC -> binding.tilPacPort.error = message
        }
    }

    private fun revertSwitch(kind: ServerKind) {
        suppressToggleCallbacks = true
        when (kind) {
            ServerKind.HTTP -> binding.switchHttp.isChecked = false
            ServerKind.SOCKS -> binding.switchSocks.isChecked = false
            ServerKind.PAC -> binding.switchPac.isChecked = false
        }
        suppressToggleCallbacks = false
    }

    private fun observeState() {
        viewLifecycleOwner.lifecycleScope.launch {
            viewLifecycleOwner.repeatOnLifecycle(Lifecycle.State.STARTED) {
                launch {
                    ProxyStateStore.state.collect { state ->
                        suppressToggleCallbacks = true
                        binding.switchHttp.isChecked = state.http.enabled
                        binding.switchSocks.isChecked = state.socks.enabled
                        binding.switchPac.isChecked = state.pac.enabled
                        suppressToggleCallbacks = false

                        bindStatus(binding.txtHttpStatus, state.http.status, "0.0.0.0:\${state.http.port}", state.http.error)
                        bindStatus(binding.txtSocksStatus, state.socks.status, "0.0.0.0:\${state.socks.port}", state.socks.error)
                        bindStatus(binding.txtPacStatus, state.pac.status, "0.0.0.0:\${state.pac.port}/proxy.pac", state.pac.error)

                        val primaryIp = state.addresses.firstOrNull()?.ipAddress ?: "127.0.0.1"
                        binding.txtProxyDetails.text = buildString {
                            append("HTTP Proxy: $primaryIp:\${state.http.port} · Auth: \${if (state.http.authEnabled) "ON (\${state.http.username})" else "OFF"}\\n")
                            append("SOCKS Proxy: $primaryIp:\${state.socks.port} · Auth: \${if (state.socks.authEnabled) "ON (\${state.socks.username})" else "OFF"}\\n")
                            append("PAC File: http://$primaryIp:\${state.pac.port}/proxy.pac")
                        }

                        ipAdapter.submitList(
                            state.addresses.map {
                                CopyRow(it.ipAddress, "\${it.interfaceName} · \${it.label}", it.ipAddress)
                            }
                        )
                        pacAdapter.submitList(
                            state.addresses.map {
                                val url = "http://\${it.ipAddress}:\${state.pac.port}/proxy.pac"
                                CopyRow(url, "\${it.interfaceName} · routes to HTTP :\${state.http.port}", url)
                            }
                        )
                    }
                }
                launch {
                    ProxyStateStore.trafficMeter.snapshot.collect { snap ->
                        binding.txtTrafficSent.text =
                            "Sent   cur \${formatRate(snap.currentSentPerSec)} · max \${formatRate(snap.maxSentPerSec)} · total \${formatBytes(snap.totalSent)}"
                        binding.txtTrafficRecv.text =
                            "Recv   cur \${formatRate(snap.currentReceivedPerSec)} · max \${formatRate(snap.maxReceivedPerSec)} · total \${formatBytes(snap.totalReceived)}"
                        binding.txtConnections.text =
                            "Active: \${snap.activeConnections} · Recent: \${snap.recentConnections}"
                        binding.sparklineView.setSamples(snap.history)
                    }
                }
                launch {
                    ProxyStateStore.logger.logs.collect { logs ->
                        logAdapter.submitList(logs)
                    }
                }
            }
        }
    }

    private fun bindStatus(view: android.widget.TextView, status: ServerStatus, endpoint: String, error: String?) {
        val (text, colorRes) = when (status) {
            ServerStatus.RUNNING -> "Running · $endpoint" to R.color.status_running
            ServerStatus.ERROR -> "Error · \${error ?: "Bind failed"}" to R.color.status_error
            ServerStatus.STOPPED -> "Stopped · $endpoint" to R.color.status_stopped
        }
        view.text = text
        view.setTextColor(ContextCompat.getColor(requireContext(), colorRes))
    }

    @SuppressLint("BatteryLife")
    private fun requestBatteryExemption() {
        val ctx = requireContext()
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        if (pm.isIgnoringBatteryOptimizations(ctx.packageName)) {
            toast("Battery optimization is already disabled")
            return
        }
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:\${ctx.packageName}")
        }
        runCatching { startActivity(intent) }
            .onFailure { toast("Open App Settings > Battery > Unrestricted") }
    }

    private fun copyToClipboard(label: String, text: String) {
        val cm = requireContext().getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText(label, text))
        toast("$label copied")
    }

    private fun toast(message: String) {
        Toast.makeText(requireContext(), message, Toast.LENGTH_SHORT).show()
    }

    private fun formatBytes(bytes: Long): String {
        if (bytes < 1024) return "$bytes B"
        val kb = bytes / 1024.0
        if (kb < 1024) return String.format(Locale.US, "%.1f KB", kb)
        val mb = kb / 1024.0
        if (mb < 1024) return String.format(Locale.US, "%.2f MB", mb)
        return String.format(Locale.US, "%.2f GB", mb / 1024.0)
    }

    private fun formatRate(bps: Long): String = "\${formatBytes(bps)}/s"

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
`,
    },
    {
      path: `${base}/ui/ClientFragment.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Client tab fragment allowing the user to test an upstream HTTP, SOCKS5, or SOCKS4 proxy.',
      content: `package ${pkg}.ui

import android.os.Bundle
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import androidx.core.content.ContextCompat
import androidx.fragment.app.Fragment
import androidx.lifecycle.lifecycleScope
import ${pkg}.R
import ${pkg}.core.ProxyStateStore
import ${pkg}.databinding.FragmentClientBinding
import ${pkg}.model.UpstreamType
import ${pkg}.proxy.UpstreamProxyTester
import kotlinx.coroutines.launch

class ClientFragment : Fragment() {
    private var _binding: FragmentClientBinding? = null
    private val binding get() = _binding!!

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        _binding = FragmentClientBinding.inflate(inflater, container, false)
        return binding.root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)

        binding.toggleUpstreamType.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val defaultPort = when (checkedId) {
                R.id.btnTypeSocks5, R.id.btnTypeSocks4 -> "${config.socksPort}"
                else -> "${config.httpPort}"
            }
            binding.edtUpstreamPort.setText(defaultPort)
        }

        binding.btnRunTest.setOnClickListener { runUpstreamTest() }
    }

    private fun runUpstreamTest() {
        val type = when (binding.toggleUpstreamType.checkedButtonId) {
            R.id.btnTypeSocks5 -> UpstreamType.SOCKS5
            R.id.btnTypeSocks4 -> UpstreamType.SOCKS4
            else -> UpstreamType.HTTP
        }
        val host = binding.edtUpstreamHost.text?.toString()?.trim().orEmpty()
        val port = binding.edtUpstreamPort.text?.toString()?.toIntOrNull()
        val user = binding.edtUpstreamUser.text?.toString()?.trim().orEmpty()
        val pass = binding.edtUpstreamPass.text?.toString().orEmpty()
        val url = binding.edtTargetUrl.text?.toString()?.trim().orEmpty()

        if (host.isEmpty() || port == null || port !in 1..65535 || url.isEmpty()) {
            binding.txtTestResultTitle.text = "Invalid input"
            binding.txtTestResultTitle.setTextColor(ContextCompat.getColor(requireContext(), R.color.status_error))
            binding.txtTestResultBody.text = "Provide a valid host, port (1–65535), and target URL."
            return
        }

        binding.btnRunTest.isEnabled = false
        binding.progressTest.visibility = View.VISIBLE
        binding.txtTestResultTitle.text = "Testing $type proxy..."
        binding.txtTestResultTitle.setTextColor(ContextCompat.getColor(requireContext(), R.color.text_primary))

        viewLifecycleOwner.lifecycleScope.launch {
            val result = UpstreamProxyTester.test(type, host, port, user, pass, url)
            if (!isAdded || _binding == null) return@launch

            binding.btnRunTest.isEnabled = true
            binding.progressTest.visibility = View.GONE

            val titleColor = if (result.success) R.color.status_running else R.color.status_error
            binding.txtTestResultTitle.setTextColor(ContextCompat.getColor(requireContext(), titleColor))
            binding.txtTestResultTitle.text = if (result.success) {
                "Success · \${result.latencyMs} ms"
            } else {
                "Failed · \${result.latencyMs} ms"
            }
            binding.txtTestResultBody.text = buildString {
                append(result.statusLine)
                if (!result.error.isNullOrBlank()) {
                    append("\\nError: \${result.error}")
                }
                if (result.bodyPreview.isNotBlank()) {
                    append("\\n\\n\${result.bodyPreview}")
                }
            }

            ProxyStateStore.logger.info(
                "CLIENT",
                "$type test $host:$port -> \${result.statusLine} (\${result.latencyMs} ms)"
            )
        }
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }
}
`,
    },
    {
      path: `${testBase}/HttpProxyParserTest.kt`,
      language: 'kotlin',
      category: 'tests',
      description: 'JUnit tests for HTTP CONNECT target parsing, origin path rewriting, and Basic auth verification.',
      content: `package ${pkg}

import ${pkg}.proxy.HttpProxyServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.URI
import java.util.Base64

class HttpProxyParserTest {
    @Test
    fun parsesConnectTargetHostAndPort() {
        val result = HttpProxyServer.parseConnectTarget("example.com:443")
        assertEquals("example.com" to 443, result)
    }

    @Test
    fun stripsOriginFromAbsoluteHttpUri() {
        val uri = URI("http://example.com/status?verbose=1")
        assertEquals("/status?verbose=1", HttpProxyServer.buildOriginPath(uri, uri.toString()))
    }

    @Test
    fun validatesBasicProxyAuthorization() {
        val token = Base64.getEncoder().encodeToString("alice:secret123".toByteArray(Charsets.UTF_8))
        assertTrue(HttpProxyServer.isAuthorized("Basic $token", "alice", "secret123"))
        assertFalse(HttpProxyServer.isAuthorized("Basic $token", "alice", "wrong"))
    }
}
`,
    },
    {
      path: `${testBase}/PacGeneratorTest.kt`,
      language: 'kotlin',
      category: 'tests',
      description: 'JUnit test verifying generated proxy.pac routes external traffic through the HTTP proxy port.',
      content: `package ${pkg}

import ${pkg}.proxy.PacHttpServer
import org.junit.Assert.assertTrue
import org.junit.Test

class PacGeneratorTest {
    @Test
    fun pacScriptContainsProxyEndpointAndDirectRule() {
        val pac = PacHttpServer.buildPacScript("192.168.43.1", ${config.httpPort})
        assertTrue(pac.contains("function FindProxyForURL(url, host)"))
        assertTrue(pac.contains("PROXY 192.168.43.1:${config.httpPort}; DIRECT"))
        assertTrue(pac.contains("return \\"DIRECT\\";"))
    }
}
`,
    },
    {
      path: 'README.md',
      language: 'markdown',
      category: 'docs',
      description: 'Setup, build, Android 15 foreground service rationale, and VPN/hotspot acceptance guide.',
      content: `# ${safeAppName} (Android Proxy Server)

Native Kotlin + XML Material Components Android application (\`minSdk ${config.minSdk}\`, \`targetSdk ${config.targetSdk}\`) that runs three independent local proxy servers bound to \`0.0.0.0\`:

- **HTTP / HTTPS Proxy** (default \`${config.httpPort}\`): plain HTTP forwarding, \`CONNECT\` tunneling, optional Basic \`Proxy-Authorization\`.
- **SOCKS5 / SOCKS4 Proxy** (default \`${config.socksPort}\`): full SOCKS5 handshake (no-auth & RFC 1929 username/password), IPv4 and domain names, plus SOCKS4/4a fallback when auth is disabled.
- **PAC Server** (default \`${config.pacPort}\`): serves \`http://<IP>:${config.pacPort}/proxy.pac\` pointing clients at the active HTTP proxy port.

Because outbound sockets are opened directly by this app process, Android automatically routes client traffic through the phone's active VPN — **no root required**.

## Build Instructions

1. Extract this ZIP and open the folder in **Android Studio Ladybug (2024.2+)** or newer.
2. Let Gradle sync (AGP \`8.7.3\`, Gradle \`8.9\`, Kotlin \`2.0.21\`, JDK \`17\`).
3. Run \`./gradlew testDebugUnitTest\` to execute the unit tests.
4. Deploy to an Android 8.0+ (API ${config.minSdk}+) device and grant **Notifications** permission on Android 13+.

## Android 15 Foreground Service (\`specialUse\`)

Android 15 (\`targetSdk 35\`) imposes a 6-hour/24h runtime timeout on \`dataSync\` foreground services. Because a user-initiated local hotspot proxy must run continuously, \`ProxyForegroundService\` declares:

- \`android:foregroundServiceType="specialUse"\`
- \`FOREGROUND_SERVICE_SPECIAL_USE\` permission
- \`android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE\` manifest explanation
- Optional \`PowerManager.PARTIAL_WAKE_LOCK\` toggle and a button to request battery-optimization exemption so servers survive screen-off for over an hour.

## Hotspot & VPN Acceptance Test

1. Connect your Android phone to a VPN app.
2. Enable the phone's **Wi-Fi Hotspot**.
3. Open **${safeAppName}**, keep the WakeLock switch enabled, tap **Disable battery optimization**, and turn on **HTTP / HTTPS Proxy** (port \`${config.httpPort}\`).
4. Check the **IP Addresses** list for the hotspot interface (typically \`ap0\` / \`swlan0\`, e.g., \`192.168.43.1\`).
5. On another device connected to the hotspot, set its manual HTTP proxy to \`<phone-ip>:${config.httpPort}\` (or use the auto-config PAC URL \`http://<phone-ip>:${config.pacPort}/proxy.pac\`).
6. Open a browser on the second device and confirm its public IP matches the phone's VPN exit IP.
7. Lock the phone screen for 60+ minutes and verify the persistent notification remains active and requests still tunnel through.

## Separate Credentials

HTTP and SOCKS maintain independent **Require authentication** switches, usernames, and passwords stored locally in \`SharedPreferences\` (excluded from cloud backup via \`data_extraction_rules.xml\`).
`,
    },
  ];
}
