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
      description: 'Application entry point registering notification channel and loading honest persisted state.',
      content: `package ${pkg}

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import ${pkg}.core.ProxyStateStore

class ProxyRelayApp : Application() {
    override fun onCreate() {
        super.onCreate()
        // Honest initial state: service is not assumed alive until ProxyForegroundService starts
        ProxyStateStore.loadFromPrefs(this, serviceIsRunning = false)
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
      description: 'Single-activity host with MaterialToolbar, ViewPager2 (Server / Client), and first-run launch of OemSetupActivity.',
      content: `package ${pkg}.ui

import android.content.Intent
import android.os.Bundle
import androidx.appcompat.app.AppCompatActivity
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import com.google.android.material.tabs.TabLayoutMediator
import ${pkg}.R
import ${pkg}.data.ProxyPreferences
import ${pkg}.databinding.ActivityMainBinding

class MainActivity : AppCompatActivity() {
    private lateinit var binding: ActivityMainBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        installSplashScreen()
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

        val prefs = ProxyPreferences(this)
        if (!prefs.oemGuideShown) {
            startActivity(Intent(this, OemSetupActivity::class.java))
        }
    }
}
`,
    },
    {
      path: `${base}/ui/OemSetupActivity.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'First-run OEM killer guidance screen (Xiaomi HyperOS first, Samsung, Huawei, Oppo, Vivo). Shows the settings button only if the OEM intent resolves.',
      content: `package ${pkg}.ui

import android.os.Bundle
import android.view.View
import androidx.appcompat.app.AppCompatActivity
import ${pkg}.core.OemSettingsHelper
import ${pkg}.data.ProxyPreferences
import ${pkg}.databinding.ActivityOemSetupBinding

class OemSetupActivity : AppCompatActivity() {
    private lateinit var binding: ActivityOemSetupBinding

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityOemSetupBinding.inflate(layoutInflater)
        setContentView(binding.root)

        val oemInfo = OemSettingsHelper.resolve(this)
        binding.txtDetectedOem.text =
            "Detected device: \${oemInfo.label}. Configure Autostart and No restrictions battery saver so Android does not kill the proxy in the background."

        val resolvedIntent = oemInfo.intent
        if (resolvedIntent != null) {
            binding.btnOpenOemSettings.visibility = View.VISIBLE
            binding.btnOpenOemSettings.setOnClickListener {
                runCatching { startActivity(resolvedIntent) }
            }
        } else {
            // Hide the button when no manufacturer-specific activity resolves
            binding.btnOpenOemSettings.visibility = View.GONE
        }

        binding.btnContinue.setOnClickListener {
            ProxyPreferences(this).oemGuideShown = true
            finish()
        }
    }

    @Deprecated("Deprecated in Java")
    override fun onBackPressed() {
        ProxyPreferences(this).oemGuideShown = true
        super.onBackPressed()
    }
}
`,
    },
    {
      path: `${base}/core/LocalNetworkPermissions.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Checks and requests ACCESS_LOCAL_NETWORK, USE_LOOPBACK_INTERFACE, and NEARBY_WIFI_DEVICES on Android 14+ without breaking compileSdk 35 builds.',
      content: `package ${pkg}.core

import android.content.Context
import android.content.pm.PackageManager
import android.os.Build
import androidx.core.content.ContextCompat

object LocalNetworkPermissions {
    // Use literal strings so the project compiles cleanly on compileSdk 35 while still
    // handling Android 14+ and future Android 17+ local-network permission enforcement.
    const val ACCESS_LOCAL_NETWORK = "android.permission.ACCESS_LOCAL_NETWORK"
    const val USE_LOOPBACK_INTERFACE = "android.permission.USE_LOOPBACK_INTERFACE"
    const val NEARBY_WIFI_DEVICES = "android.permission.NEARBY_WIFI_DEVICES"

    val ALL = arrayOf(
        ACCESS_LOCAL_NETWORK,
        USE_LOOPBACK_INTERFACE,
        NEARBY_WIFI_DEVICES
    )

    data class Status(
        val ready: Boolean,
        val missingToRequest: Array<String>,
        val detail: String
    )

    fun evaluate(context: Context, lastBindError: String?): Status {
        if (!lastBindError.isNullOrBlank()) {
            return Status(
                ready = false,
                missingToRequest = getMissingRuntimePermissions(context),
                detail = "Binding to 0.0.0.0 was blocked: $lastBindError"
            )
        }

        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            return Status(
                ready = true,
                missingToRequest = emptyArray(),
                detail = "Android 13 or lower — local network binding is covered by INTERNET."
            )
        }

        val missing = getMissingRuntimePermissions(context)
        return if (missing.isEmpty()) {
            Status(
                ready = true,
                missingToRequest = emptyArray(),
                detail = "Local network permissions are granted or not enforced on this OS build."
            )
        } else {
            Status(
                ready = false,
                missingToRequest = missing,
                detail = "Missing: \${missing.joinToString(", ") { it.substringAfterLast('.') }}. Binding to 0.0.0.0 may be blocked."
            )
        }
    }

    private fun getMissingRuntimePermissions(context: Context): Array<String> {
        val pm = context.packageManager
        val missing = mutableListOf<String>()
        for (perm in ALL) {
            val recognizedByOs = runCatching {
                pm.getPermissionInfo(perm, 0)
                true
            }.getOrDefault(false)
            if (!recognizedByOs) continue

            val granted = ContextCompat.checkSelfPermission(context, perm) ==
                PackageManager.PERMISSION_GRANTED
            if (!granted) {
                missing.add(perm)
            }
        }
        return missing.toTypedArray()
    }
}
`,
    },
    {
      path: `${base}/ui/SetupChecklistActivity.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Live green/red 4-item Setup Checklist screen for Battery/Autostart, Notifications, Android 14+ local network permissions, and VPN LAN access.',
      content: `package ${pkg}.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.View
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import com.google.android.material.card.MaterialCardView
import ${pkg}.R
import ${pkg}.core.LatinDigits
import ${pkg}.core.LocalNetworkPermissions
import ${pkg}.core.NetworkMonitor
import ${pkg}.core.OemSettingsHelper
import ${pkg}.core.ProxyStateStore
import ${pkg}.data.ProxyPreferences
import ${pkg}.databinding.ActivitySetupChecklistBinding

class SetupChecklistActivity : AppCompatActivity() {
    private lateinit var binding: ActivitySetupChecklistBinding
    private lateinit var prefs: ProxyPreferences

    private val notifLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (!granted) {
            openNotificationSettings()
        }
        refreshChecklist()
    }

    private val localNetLauncher = registerForActivityResult(
        ActivityResultContracts.RequestMultiplePermissions()
    ) {
        refreshChecklist()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivitySetupChecklistBinding.inflate(layoutInflater)
        setContentView(binding.root)
        prefs = ProxyPreferences(this)

        binding.toolbarChecklist.setNavigationOnClickListener { finish() }

        binding.btnFixBattery.setOnClickListener { openBatterySettings() }

        binding.btnFixNotifications.setOnClickListener {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
                PackageManager.PERMISSION_GRANTED
            ) {
                notifLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                openNotificationSettings()
            }
        }

        binding.btnFixLocalNet.setOnClickListener {
            val status = LocalNetworkPermissions.evaluate(this, ProxyStateStore.state.value.localNetworkError)
            if (status.missingToRequest.isNotEmpty()) {
                localNetLauncher.launch(status.missingToRequest)
            } else {
                openAppDetailsSettings()
            }
        }

        binding.switchVpnLanConfirmed.isChecked = prefs.vpnLanConfirmed
        binding.switchVpnLanConfirmed.setOnCheckedChangeListener { _, checked ->
            prefs.vpnLanConfirmed = checked
            ProxyStateStore.setVpnLanConfirmed(checked)
            refreshChecklist()
        }

        binding.btnOpenVpnSettings.setOnClickListener {
            runCatching { startActivity(Intent(Settings.ACTION_VPN_SETTINGS)) }
                .onFailure { openAppDetailsSettings() }
        }
    }

    override fun onResume() {
        super.onResume()
        ProxyStateStore.setVpnActive(NetworkMonitor.isVpnActive(this))
        refreshChecklist()
    }

    private fun refreshChecklist() {
        val state = ProxyStateStore.state.value
        val pm = getSystemService(Context.POWER_SERVICE) as PowerManager
        val isXiaomiFamily = Build.MANUFACTURER.lowercase().let {
            it.contains("xiaomi") || it.contains("redmi") || it.contains("poco")
        }

        // 1. Battery (+ Xiaomi/Redmi/POCO Autostart note)
        val batteryReady = pm.isIgnoringBatteryOptimizations(packageName)
        applyCardState(binding.cardCheckBattery, binding.txtStatusBattery, batteryReady)
        binding.txtDetailBattery.text = buildString {
            if (batteryReady) {
                append("Battery optimisation is set to Unrestricted for this app.")
            } else {
                append("Open this app's battery settings and choose Unrestricted so Doze does not suspend sockets.")
            }
            if (isXiaomiFamily) {
                append("\\nXiaomi / Redmi / POCO: also enable Autostart and lock this app in Recents.")
            }
        }
        binding.btnFixBattery.text = if (batteryReady) {
            "Review battery settings"
        } else {
            getString(R.string.checklist_battery_btn)
        }

        val oemIntent = if (isXiaomiFamily) OemSettingsHelper.resolve(this).intent else null
        if (oemIntent != null) {
            binding.btnBatteryAutostart.visibility = View.VISIBLE
            binding.btnBatteryAutostart.setOnClickListener { runCatching { startActivity(oemIntent) } }
        } else {
            binding.btnBatteryAutostart.visibility = View.GONE
        }

        // 2. Notifications
        val postGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
        val notifEnabled = postGranted && NotificationManagerCompat.from(this).areNotificationsEnabled()
        applyCardState(binding.cardCheckNotifications, binding.txtStatusNotifications, notifEnabled)
        binding.txtDetailNotifications.text = if (notifEnabled) {
            "Notifications are enabled — the persistent proxy status notification can be shown."
        } else {
            "Notifications are off. Android kills foreground proxy services that cannot show their notification."
        }
        binding.btnFixNotifications.text = if (!postGranted) {
            getString(R.string.checklist_notif_btn_request)
        } else {
            getString(R.string.checklist_notif_btn_settings)
        }

        // 3. Local network permissions (Android 14+) + real 0.0.0.0 bind failure detection
        val localNet = LocalNetworkPermissions.evaluate(this, state.localNetworkError)
        applyCardState(binding.cardCheckLocalNet, binding.txtStatusLocalNet, localNet.ready)
        binding.txtDetailLocalNet.text = localNet.detail
        binding.btnFixLocalNet.visibility = if (localNet.ready) View.GONE else View.VISIBLE

        // 4. VPN LAN access
        val vpnReady = prefs.vpnLanConfirmed
        applyCardState(binding.cardCheckVpn, binding.txtStatusVpn, vpnReady)
        binding.txtDetailVpn.text = buildString {
            if (state.vpnActive) {
                append("Active VPN detected. ")
            } else {
                append("No active VPN detected right now. ")
            }
            append("Your VPN app must allow local network / LAN traffic, otherwise devices on the hotspot cannot reach the phone at all.")
        }

        val readyCount = listOf(batteryReady, notifEnabled, localNet.ready, vpnReady).count { it }
        binding.txtChecklistSummary.text = "\${LatinDigits.formatInt(readyCount)} of 4 checks ready."
    }

    private fun applyCardState(
        card: MaterialCardView,
        statusLabel: android.widget.TextView,
        ready: Boolean
    ) {
        if (ready) {
            card.setCardBackgroundColor(ContextCompat.getColor(this, R.color.surface_ok_bg))
            card.strokeColor = ContextCompat.getColor(this, R.color.surface_ok_stroke)
            statusLabel.text = getString(R.string.checklist_status_ready)
            statusLabel.setTextColor(ContextCompat.getColor(this, R.color.status_running))
        } else {
            card.setCardBackgroundColor(ContextCompat.getColor(this, R.color.surface_err_bg))
            card.strokeColor = ContextCompat.getColor(this, R.color.surface_err_stroke)
            statusLabel.text = getString(R.string.checklist_status_blocked)
            statusLabel.setTextColor(ContextCompat.getColor(this, R.color.status_error))
        }
    }

    @SuppressLint("BatteryLife")
    private fun openBatterySettings() {
        val request = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:$packageName")
        }
        runCatching { startActivity(request) }
            .onFailure { openAppDetailsSettings() }
    }

    private fun openNotificationSettings() {
        val intent = Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).apply {
            putExtra(Settings.EXTRA_APP_PACKAGE, packageName)
        }
        runCatching { startActivity(intent) }
            .onFailure { openAppDetailsSettings() }
    }

    private fun openAppDetailsSettings() {
        val intent = Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS).apply {
            data = Uri.parse("package:$packageName")
        }
        runCatching { startActivity(intent) }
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
      path: `${base}/core/QrCodeGenerator.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Generates QR code bitmaps using ZXing core for PAC and /setup URLs.',
      content: `package ${pkg}.core

import android.graphics.Bitmap
import android.graphics.Color
import com.google.zxing.BarcodeFormat
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.QRCodeWriter

object QrCodeGenerator {
    fun generate(content: String, sizePx: Int = 512): Bitmap {
        val hints = mapOf(
            EncodeHintType.MARGIN to 1,
            EncodeHintType.CHARACTER_SET to "UTF-8"
        )
        val matrix = QRCodeWriter().encode(content, BarcodeFormat.QR_CODE, sizePx, sizePx, hints)
        val pixels = IntArray(sizePx * sizePx)
        for (y in 0 until sizePx) {
            val offset = y * sizePx
            for (x in 0 until sizePx) {
                pixels[offset + x] = if (matrix[x, y]) Color.BLACK else Color.WHITE
            }
        }
        return Bitmap.createBitmap(sizePx, sizePx, Bitmap.Config.ARGB_8888).apply {
            setPixels(pixels, 0, sizePx, 0, 0, sizePx, sizePx)
        }
    }
}
`,
    },
    {
      path: `${base}/ui/PacUrlAdapter.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'RecyclerView adapter rendering PAC URL rows with Copy and QR actions.',
      content: `package ${pkg}.ui

import android.view.LayoutInflater
import android.view.ViewGroup
import androidx.recyclerview.widget.RecyclerView
import ${pkg}.databinding.ItemPacRowBinding

data class PacUrlRow(val url: String, val meta: String)

class PacUrlAdapter(
    private val onCopy: (String) -> Unit,
    private val onShowQr: (PacUrlRow) -> Unit
) : RecyclerView.Adapter<PacUrlAdapter.Holder>() {

    private var items: List<PacUrlRow> = emptyList()

    fun submitList(rows: List<PacUrlRow>) {
        items = rows
        notifyDataSetChanged()
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int): Holder {
        val binding = ItemPacRowBinding.inflate(LayoutInflater.from(parent.context), parent, false)
        return Holder(binding)
    }

    override fun onBindViewHolder(holder: Holder, position: Int) {
        val row = items[position]
        holder.binding.txtPacUrl.text = row.url
        holder.binding.txtPacMeta.text = row.meta
        holder.binding.btnPacCopy.setOnClickListener { onCopy(row.url) }
        holder.binding.btnPacQr.setOnClickListener { onShowQr(row) }
        holder.binding.root.setOnClickListener { onCopy(row.url) }
    }

    override fun getItemCount(): Int = items.size

    class Holder(val binding: ItemPacRowBinding) : RecyclerView.ViewHolder(binding.root)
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
      path: `${base}/ui/ServerEditBottomSheet.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Bottom sheet dialog for editing a single server: IP dropdown (hotspot/Wi-Fi default), Western-digits port, Power save, Auto start, mDNS hostname, Basic auth, non-saving Test button, Cancel and Save.',
      content: `package ${pkg}.ui

import android.os.Bundle
import android.util.Base64
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.ArrayAdapter
import androidx.core.content.ContextCompat
import androidx.lifecycle.lifecycleScope
import com.google.android.material.bottomsheet.BottomSheetDialogFragment
import ${pkg}.R
import ${pkg}.core.LatinDigits
import ${pkg}.core.NetworkMonitor
import ${pkg}.core.ProxyStateStore
import ${pkg}.core.SocketErrors
import ${pkg}.data.ProxyPreferences
import ${pkg}.databinding.BottomSheetServerEditBinding
import ${pkg}.model.ServerConfig
import ${pkg}.model.ServerKind
import ${pkg}.model.ServerStatus
import ${pkg}.model.UpstreamType
import ${pkg}.proxy.UpstreamProxyTester
import ${pkg}.service.ProxyForegroundService
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import java.net.HttpURLConnection
import java.net.URL

class ServerEditBottomSheet : BottomSheetDialogFragment() {
    private var _binding: BottomSheetServerEditBinding? = null
    private val binding get() = _binding!!

    private lateinit var kind: ServerKind
    private lateinit var prefs: ProxyPreferences
    private var selectedBindIp: String = "0.0.0.0"

    private data class IpOption(val ip: String, val label: String) {
        override fun toString(): String = label
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val raw = arguments?.getString(ARG_KIND) ?: ServerKind.HTTP.name
        kind = runCatching { ServerKind.valueOf(raw) }.getOrDefault(ServerKind.HTTP)
    }

    override fun onCreateView(
        inflater: LayoutInflater,
        container: ViewGroup?,
        savedInstanceState: Bundle?
    ): View {
        _binding = BottomSheetServerEditBinding.inflate(inflater, container, false)
        return binding.root
    }

    override fun onViewCreated(view: View, savedInstanceState: Bundle?) {
        super.onViewCreated(view, savedInstanceState)
        prefs = ProxyPreferences(requireContext())

        val current = currentConfig()
        binding.txtEditTitle.text = when (kind) {
            ServerKind.HTTP -> "Edit HTTP / HTTPS Proxy"
            ServerKind.SOCKS -> "Edit SOCKS5 / SOCKS4 Proxy"
            ServerKind.PAC -> "Edit PAC Auto-Config Server"
        }

        // 1. IP Address dropdown listing every local IPv4 + interface name.
        // Defaults to hotspot or Wi-Fi; VPN tunnel interfaces are marked not shareable.
        val discovered = NetworkMonitor.discoverIpv4Addresses()
        val options = buildList {
            discovered.forEach { info ->
                val ip = LatinDigits.formatIp(info.ipAddress)
                val suffix = if (info.isVpn) "\${info.interfaceName} · VPN — Not shareable" else "\${info.interfaceName} · \${info.label}"
                add(IpOption(ip, "$ip ($suffix)"))
            }
            add(IpOption("0.0.0.0", "0.0.0.0 (All LAN interfaces)"))
            if (current.bindAddress.isNotBlank() &&
                current.bindAddress != "0.0.0.0" &&
                none { it.ip == current.bindAddress }
            ) {
                val saved = LatinDigits.formatIp(current.bindAddress)
                add(0, IpOption(saved, "$saved (saved · offline)"))
            }
        }

        val defaultLanIp = NetworkMonitor.defaultLanBindAddress(discovered)
        val savedIsVpn = NetworkMonitor.isVpnAddress(current.bindAddress, discovered)
        selectedBindIp = when {
            current.bindAddress.isNotBlank() && current.bindAddress != "0.0.0.0" && !savedIsVpn -> current.bindAddress
            else -> defaultLanIp
        }

        val ipAdapter = ArrayAdapter(requireContext(), android.R.layout.simple_dropdown_item_1line, options)
        binding.actvEditBindIp.setAdapter(ipAdapter)
        val initialOption = options.firstOrNull { it.ip == selectedBindIp } ?: options.first()
        binding.actvEditBindIp.setText(initialOption.label, false)
        binding.actvEditBindIp.setOnItemClickListener { _, _, position, _ ->
            val picked = options[position]
            selectedBindIp = picked.ip
            if (NetworkMonitor.isVpnAddress(picked.ip, discovered)) {
                showTestResult(false, "VPN tunnel interface is not shareable. Select hotspot or Wi-Fi so LAN clients can connect.")
            }
        }

        // 2. Port (Western Latin digits only)
        LatinDigits.installPortFilter(binding.edtEditPort)
        binding.edtEditPort.setText(LatinDigits.formatInt(current.port))

        // 3. Power save
        binding.switchEditPowerSave.isChecked = current.powerSave

        // 4. Auto start (BOOT_COMPLETED)
        binding.switchEditAutoStart.isChecked = current.autoStart

        // 5. Broadcast hostname (mDNS)
        binding.switchEditBroadcast.isChecked = current.broadcastHostname
        binding.edtEditHostname.setText(current.hostname.ifBlank { ServerConfig.defaultHostname(kind) })
        binding.groupEditHostname.visibility = if (current.broadcastHostname) View.VISIBLE else View.GONE
        binding.switchEditBroadcast.setOnCheckedChangeListener { _, checked ->
            binding.groupEditHostname.visibility = if (checked) View.VISIBLE else View.GONE
        }

        // 6. Basic auth (applied to this server only)
        binding.switchEditAuth.isChecked = current.authEnabled
        binding.edtEditUser.setText(current.username)
        binding.edtEditPass.setText(current.password)
        binding.groupEditAuth.visibility = if (current.authEnabled) View.VISIBLE else View.GONE
        binding.switchEditAuth.setOnCheckedChangeListener { _, checked ->
            binding.groupEditAuth.visibility = if (checked) View.VISIBLE else View.GONE
        }

        // 7. Non-saving Test button
        binding.btnEditTest.setOnClickListener { runDraftTest() }

        // 8. Cancel and Save
        binding.btnEditCancel.setOnClickListener { dismiss() }
        binding.btnEditSave.setOnClickListener { saveChanges() }
    }

    private fun currentConfig(): ServerConfig {
        val state = ProxyStateStore.state.value
        return when (kind) {
            ServerKind.HTTP -> state.http
            ServerKind.SOCKS -> state.socks
            ServerKind.PAC -> state.pac
        }
    }

    private fun runDraftTest() {
        val port = LatinDigits.toLatinDigits(binding.edtEditPort.text?.toString().orEmpty()).toIntOrNull()
        if (port == null || port !in 1..65535) {
            binding.tilEditPort.error = "Port must be 1–65535"
            return
        }
        binding.tilEditPort.error = null

        val authEnabled = binding.switchEditAuth.isChecked
        val user = binding.edtEditUser.text?.toString()?.trim().orEmpty()
        val pass = binding.edtEditPass.text?.toString().orEmpty()
        if (authEnabled && (user.isEmpty() || pass.isEmpty())) {
            showTestResult(false, "Enter username and password to test Basic auth.")
            return
        }

        val testHost = if (selectedBindIp == "0.0.0.0") "127.0.0.1" else LatinDigits.formatIp(selectedBindIp)
        binding.btnEditTest.isEnabled = false
        binding.progressEditTest.visibility = View.VISIBLE
        binding.txtEditTestResult.visibility = View.VISIBLE
        binding.txtEditTestResult.setTextColor(ContextCompat.getColor(requireContext(), R.color.text_secondary))
        binding.txtEditTestResult.text = "Testing $testHost:\${LatinDigits.formatInt(port)} without saving..."

        viewLifecycleOwner.lifecycleScope.launch {
            val (ok, message) = when (kind) {
                ServerKind.HTTP -> {
                    val res = UpstreamProxyTester.test(
                        type = UpstreamType.HTTP,
                        proxyHost = testHost,
                        proxyPort = port,
                        username = if (authEnabled) user else "",
                        password = if (authEnabled) pass else "",
                        targetUrl = "http://api.ipify.org"
                    )
                    val ms = LatinDigits.formatLong(res.latencyMs)
                    if (res.success) {
                        true to "OK ($ms ms) · \${res.statusLine}"
                    } else {
                        false to "Failed ($ms ms) · \${res.error ?: res.statusLine}"
                    }
                }
                ServerKind.SOCKS -> {
                    val res = UpstreamProxyTester.test(
                        type = UpstreamType.SOCKS5,
                        proxyHost = testHost,
                        proxyPort = port,
                        username = if (authEnabled) user else "",
                        password = if (authEnabled) pass else "",
                        targetUrl = "http://api.ipify.org"
                    )
                    val ms = LatinDigits.formatLong(res.latencyMs)
                    if (res.success) {
                        true to "OK ($ms ms) · \${res.statusLine}"
                    } else {
                        false to "Failed ($ms ms) · \${res.error ?: res.statusLine}"
                    }
                }
                ServerKind.PAC -> testPacEndpoint(testHost, port, authEnabled, user, pass)
            }

            if (!isAdded || _binding == null) return@launch
            binding.btnEditTest.isEnabled = true
            binding.progressEditTest.visibility = View.GONE
            showTestResult(ok, message)
        }
    }

    private suspend fun testPacEndpoint(
        host: String,
        port: Int,
        authEnabled: Boolean,
        user: String,
        pass: String
    ): Pair<Boolean, String> = withContext(Dispatchers.IO) {
        val start = System.currentTimeMillis()
        try {
            val url = URL("http://$host:\${LatinDigits.formatInt(port)}/proxy.pac")
            val conn = (url.openConnection() as HttpURLConnection).apply {
                requestMethod = "GET"
                connectTimeout = 5000
                readTimeout = 5000
                if (authEnabled) {
                    val token = Base64.encodeToString("$user:$pass".toByteArray(Charsets.UTF_8), Base64.NO_WRAP)
                    setRequestProperty("Authorization", "Basic $token")
                }
            }
            val code = conn.responseCode
            val ms = LatinDigits.formatLong(System.currentTimeMillis() - start)
            conn.disconnect()
            if (code in 200..299) {
                true to "OK ($ms ms) · HTTP \${LatinDigits.formatInt(code)} /proxy.pac"
            } else {
                false to "Failed ($ms ms) · HTTP \${LatinDigits.formatInt(code)}"
            }
        } catch (e: Exception) {
            val ms = LatinDigits.formatLong(System.currentTimeMillis() - start)
            false to "Failed ($ms ms) · \${SocketErrors.format(e)}"
        }
    }

    private fun showTestResult(ok: Boolean, message: String) {
        binding.txtEditTestResult.visibility = View.VISIBLE
        val color = if (ok) R.color.status_running else R.color.status_error
        binding.txtEditTestResult.setTextColor(ContextCompat.getColor(requireContext(), color))
        binding.txtEditTestResult.text = LatinDigits.toLatinDigits(message)
    }

    private fun saveChanges() {
        val port = LatinDigits.toLatinDigits(binding.edtEditPort.text?.toString().orEmpty()).toIntOrNull()
        if (port == null || port !in 1..65535) {
            binding.tilEditPort.error = "Port must be 1–65535"
            return
        }
        binding.tilEditPort.error = null

        val powerSave = binding.switchEditPowerSave.isChecked
        val autoStart = binding.switchEditAutoStart.isChecked
        val broadcast = binding.switchEditBroadcast.isChecked
        val hostname = binding.edtEditHostname.text?.toString()?.trim()
            ?.takeIf { it.isNotEmpty() } ?: ServerConfig.defaultHostname(kind)
        val auth = binding.switchEditAuth.isChecked
        val user = binding.edtEditUser.text?.toString()?.trim().orEmpty()
        val pass = binding.edtEditPass.text?.toString().orEmpty()

        if (auth && (user.isEmpty() || pass.isEmpty())) {
            showTestResult(false, "Username and password are required when Basic authentication is ON.")
            return
        }

        val bindIp = selectedBindIp.ifBlank { "0.0.0.0" }
        if (NetworkMonitor.isVpnAddress(bindIp)) {
            showTestResult(false, "Cannot bind listener to VPN interface $bindIp. Hotspot/Wi-Fi clients cannot route to a 10.x tunnel address.")
            return
        }
        val wasActiveOrEnabled = when (kind) {
            ServerKind.HTTP -> {
                prefs.httpBindAddress = bindIp
                prefs.httpPort = port
                prefs.httpPowerSave = powerSave
                prefs.httpAutoStart = autoStart
                prefs.httpBroadcastHostname = broadcast
                prefs.httpHostname = hostname
                prefs.httpAuthEnabled = auth
                prefs.httpUsername = user
                prefs.httpPassword = pass
                prefs.httpEnabled || ProxyStateStore.state.value.http.status == ServerStatus.RUNNING
            }
            ServerKind.SOCKS -> {
                prefs.socksBindAddress = bindIp
                prefs.socksPort = port
                prefs.socksPowerSave = powerSave
                prefs.socksAutoStart = autoStart
                prefs.socksBroadcastHostname = broadcast
                prefs.socksHostname = hostname
                prefs.socksAuthEnabled = auth
                prefs.socksUsername = user
                prefs.socksPassword = pass
                prefs.socksEnabled || ProxyStateStore.state.value.socks.status == ServerStatus.RUNNING
            }
            ServerKind.PAC -> {
                prefs.pacBindAddress = bindIp
                prefs.pacPort = port
                prefs.pacPowerSave = powerSave
                prefs.pacAutoStart = autoStart
                prefs.pacBroadcastHostname = broadcast
                prefs.pacHostname = hostname
                prefs.pacAuthEnabled = auth
                prefs.pacUsername = user
                prefs.pacPassword = pass
                prefs.pacEnabled || ProxyStateStore.state.value.pac.status == ServerStatus.RUNNING
            }
        }

        ProxyStateStore.updateServer(kind) {
            it.copy(
                bindAddress = bindIp,
                port = port,
                powerSave = powerSave,
                autoStart = autoStart,
                broadcastHostname = broadcast,
                hostname = hostname,
                authEnabled = auth,
                username = user,
                password = pass
            )
        }

        if (wasActiveOrEnabled) {
            ProxyForegroundService.rebindServer(requireContext(), kind)
        }
        dismiss()
    }

    override fun onDestroyView() {
        super.onDestroyView()
        _binding = null
    }

    companion object {
        private const val ARG_KIND = "arg_kind"

        fun newInstance(kind: ServerKind): ServerEditBottomSheet = ServerEditBottomSheet().apply {
            arguments = Bundle().apply {
                putString(ARG_KIND, kind.name)
            }
        }
    }
}
`,
    },
    {
      path: `${base}/ui/ServerFragment.kt`,
      language: 'kotlin',
      category: 'kotlin',
      description: 'Server tab fragment enforcing runtime POST_NOTIFICATIONS before start, conditional battery optimisation card, start-on-boot toggle, honest system-killed status banner, OEM guide button, and live telemetry.',
      content: `package ${pkg}.ui

import android.Manifest
import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.app.NotificationManagerCompat
import androidx.core.content.ContextCompat
import androidx.fragment.app.Fragment
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.recyclerview.widget.LinearLayoutManager
import com.google.android.material.dialog.MaterialAlertDialogBuilder
import ${pkg}.R
import ${pkg}.core.LatinDigits
import ${pkg}.core.LocalNetworkPermissions
import ${pkg}.core.NetworkMonitor
import ${pkg}.core.ProxyStateStore
import ${pkg}.core.QrCodeGenerator
import ${pkg}.data.ProxyPreferences
import ${pkg}.databinding.DialogQrCodeBinding
import ${pkg}.databinding.FragmentServerBinding
import ${pkg}.model.ServerKind
import ${pkg}.model.ServerStatus
import ${pkg}.proxy.ProxySelfTester
import ${pkg}.service.ProxyForegroundService
import kotlinx.coroutines.launch

class ServerFragment : Fragment() {
    private var _binding: FragmentServerBinding? = null
    private val binding get() = _binding!!

    private lateinit var prefs: ProxyPreferences
    private lateinit var ipAdapter: CopyRowAdapter
    private lateinit var pacAdapter: PacUrlAdapter
    private lateinit var manualAdapter: CopyRowAdapter
    private lateinit var logAdapter: SessionLogAdapter
    private var suppressToggleCallbacks = false
    private var pendingStartKind: ServerKind? = null
    private var currentSetupPageUrl: String = ""

    private val notificationPermissionLauncher = registerForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        val pending = pendingStartKind
        pendingStartKind = null
        if (granted && pending != null) {
            completeStart(pending)
        } else if (!granted && pending != null) {
            revertSwitch(pending)
            toast("Notification permission is required to keep the proxy running on Android 13+")
        }
    }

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
        pacAdapter = PacUrlAdapter(
            onCopy = { copyToClipboard("PAC URL", it) },
            onShowQr = { row ->
                showQrDialog(
                    title = "PAC Auto-Config QR",
                    url = row.url,
                    hint = getString(R.string.setup_windows_hint)
                )
            }
        )
        manualAdapter = CopyRowAdapter { copyToClipboard("Proxy Address", it) }
        logAdapter = SessionLogAdapter()

        binding.rvIpAddresses.apply {
            layoutManager = LinearLayoutManager(requireContext())
            adapter = ipAdapter
        }
        binding.rvPacUrls.apply {
            layoutManager = LinearLayoutManager(requireContext())
            adapter = pacAdapter
        }
        binding.rvManualSetup.apply {
            layoutManager = LinearLayoutManager(requireContext())
            adapter = manualAdapter
        }
        binding.rvSessionLog.apply {
            layoutManager = LinearLayoutManager(requireContext())
            adapter = logAdapter
        }

        populateInputs()
        wireControls()
        ProxyStateStore.loadFromPrefs(requireContext())
        ProxyStateStore.setAddresses(NetworkMonitor.discoverIpv4Addresses())
        refreshBatteryOptCard()
        observeState()
    }

    override fun onResume() {
        super.onResume()
        refreshBatteryOptCard()
        ProxyStateStore.loadFromPrefs(requireContext())
    }

    private fun refreshBatteryOptCard() {
        val ctx = requireContext()
        val pm = ctx.getSystemService(Context.POWER_SERVICE) as PowerManager
        val isIgnoring = pm.isIgnoringBatteryOptimizations(ctx.packageName)
        binding.cardBatteryOpt.visibility = if (isIgnoring) View.GONE else View.VISIBLE

        val postGranted = Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU ||
            ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) ==
            PackageManager.PERMISSION_GRANTED
        val notifReady = postGranted && NotificationManagerCompat.from(ctx).areNotificationsEnabled()
        val localNetReady = LocalNetworkPermissions.evaluate(ctx, ProxyStateStore.state.value.localNetworkError).ready
        val vpnReady = prefs.vpnLanConfirmed
        val count = listOf(isIgnoring, notifReady, localNetReady, vpnReady).count { it }
        binding.txtChecklistQuickStatus.text = if (count == 4) {
            "4/4 checks ready"
        } else {
            "\${LatinDigits.formatInt(count)}/4 checks ready · tap to fix blockers"
        }
    }

    private fun populateInputs() {
        val state = ProxyStateStore.state.value
        LatinDigits.installPortFilter(binding.edtHttpPort)
        LatinDigits.installPortFilter(binding.edtSocksPort)
        LatinDigits.installPortFilter(binding.edtPacPort)

        binding.edtHttpPort.setText(LatinDigits.formatInt(state.http.port))
        binding.switchHttpAuth.isChecked = state.http.authEnabled
        binding.edtHttpUser.setText(state.http.username)
        binding.edtHttpPass.setText(state.http.password)
        binding.groupHttpAuth.visibility = if (state.http.authEnabled) View.VISIBLE else View.GONE

        binding.edtSocksPort.setText(LatinDigits.formatInt(state.socks.port))
        binding.switchSocksAuth.isChecked = state.socks.authEnabled
        binding.edtSocksUser.setText(state.socks.username)
        binding.edtSocksPass.setText(state.socks.password)
        binding.groupSocksAuth.visibility = if (state.socks.authEnabled) View.VISIBLE else View.GONE

        binding.edtPacPort.setText(LatinDigits.formatInt(state.pac.port))
        binding.switchStartOnBoot.isChecked = state.startOnBoot
    }

    private fun wireControls() {
        binding.switchHttpAuth.setOnCheckedChangeListener { _, checked ->
            if (suppressToggleCallbacks) return@setOnCheckedChangeListener
            binding.groupHttpAuth.visibility = if (checked) View.VISIBLE else View.GONE
            prefs.httpAuthEnabled = checked
            ProxyStateStore.updateServer(ServerKind.HTTP) { it.copy(authEnabled = checked) }
        }

        binding.switchSocksAuth.setOnCheckedChangeListener { _, checked ->
            if (suppressToggleCallbacks) return@setOnCheckedChangeListener
            binding.groupSocksAuth.visibility = if (checked) View.VISIBLE else View.GONE
            prefs.socksAuthEnabled = checked
            ProxyStateStore.updateServer(ServerKind.SOCKS) { it.copy(authEnabled = checked) }
        }

        binding.switchStartOnBoot.setOnCheckedChangeListener { _, checked ->
            if (suppressToggleCallbacks) return@setOnCheckedChangeListener
            prefs.startOnBoot = checked
            ProxyStateStore.setStartOnBoot(checked)
        }

        binding.cardHttp.setOnClickListener {
            ServerEditBottomSheet.newInstance(ServerKind.HTTP)
                .show(parentFragmentManager, "edit_http")
        }
        binding.cardSocks.setOnClickListener {
            ServerEditBottomSheet.newInstance(ServerKind.SOCKS)
                .show(parentFragmentManager, "edit_socks")
        }
        binding.cardPac.setOnClickListener {
            ServerEditBottomSheet.newInstance(ServerKind.PAC)
                .show(parentFragmentManager, "edit_pac")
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
            ProxyStateStore.logger.info("NET", "Refreshed \${LatinDigits.formatInt(addrs.size)} IPv4 interface(s)")
        }

        binding.btnOpenChecklist.setOnClickListener {
            startActivity(Intent(requireContext(), SetupChecklistActivity::class.java))
        }

        binding.btnBatteryOpt.setOnClickListener { requestBatteryExemption() }

        binding.btnOemGuide.setOnClickListener {
            startActivity(Intent(requireContext(), OemSetupActivity::class.java))
        }

        binding.btnRestartSaved.setOnClickListener {
            if (!ensureNotificationPermissionThenRun(ServerKind.HTTP)) return@setOnClickListener
            ProxyForegroundService.sync(requireContext())
        }

        binding.toggleSetupMode.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val automatic = checkedId == R.id.btnModeAutomatic
            binding.groupSetupAutomatic.visibility = if (automatic) View.VISIBLE else View.GONE
            binding.groupSetupManual.visibility = if (automatic) View.GONE else View.VISIBLE
        }

        binding.btnCopySetupPage.setOnClickListener {
            if (currentSetupPageUrl.isNotEmpty()) {
                copyToClipboard("Setup Page URL", currentSetupPageUrl)
            }
        }

        binding.btnQrSetupPage.setOnClickListener {
            if (currentSetupPageUrl.isNotEmpty()) {
                showQrDialog(
                    title = "Setup Page QR",
                    url = currentSetupPageUrl,
                    hint = "Scan on another device to open both Automatic and Manual setup options."
                )
            }
        }

        binding.btnRunSelfTest.setOnClickListener {
            runSelfTest()
        }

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

        if (!ensureNotificationPermissionThenRun(kind)) return
        completeStart(kind)
    }

    private fun ensureNotificationPermissionThenRun(kind: ServerKind): Boolean {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            val granted = ContextCompat.checkSelfPermission(
                requireContext(),
                Manifest.permission.POST_NOTIFICATIONS
            ) == PackageManager.PERMISSION_GRANTED
            if (!granted) {
                pendingStartKind = kind
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
                return false
            }
        }
        return true
    }

    private fun completeStart(kind: ServerKind) {
        val selectedPort = when (kind) {
            ServerKind.HTTP -> LatinDigits.toLatinDigits(binding.edtHttpPort.text?.toString().orEmpty()).toIntOrNull()
            ServerKind.SOCKS -> LatinDigits.toLatinDigits(binding.edtSocksPort.text?.toString().orEmpty()).toIntOrNull()
            ServerKind.PAC -> LatinDigits.toLatinDigits(binding.edtPacPort.text?.toString().orEmpty()).toIntOrNull()
        }

        if (selectedPort == null || selectedPort !in 1..65535) {
            setPortError(kind, "Port must be 1–65535")
            revertSwitch(kind)
            return
        }
        setPortError(kind, null)

        val state = ProxyStateStore.state.value
        val otherPorts = buildList {
            if (kind != ServerKind.HTTP && state.http.status == ServerStatus.RUNNING) add(state.http.port)
            if (kind != ServerKind.SOCKS && state.socks.status == ServerStatus.RUNNING) add(state.socks.port)
            if (kind != ServerKind.PAC && state.pac.status == ServerStatus.RUNNING) add(state.pac.port)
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
            }
            ServerKind.PAC -> {
                prefs.pacPort = selectedPort
                prefs.pacEnabled = true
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
                        // Honest UI: switches reflect REAL running listener status, not stale prefs
                        suppressToggleCallbacks = true
                        binding.switchHttp.isChecked = state.http.status == ServerStatus.RUNNING
                        binding.switchSocks.isChecked = state.socks.status == ServerStatus.RUNNING
                        binding.switchPac.isChecked = state.pac.status == ServerStatus.RUNNING
                        binding.switchHttpAuth.isChecked = state.http.authEnabled
                        binding.groupHttpAuth.visibility = if (state.http.authEnabled) View.VISIBLE else View.GONE
                        binding.switchSocksAuth.isChecked = state.socks.authEnabled
                        binding.groupSocksAuth.visibility = if (state.socks.authEnabled) View.VISIBLE else View.GONE
                        binding.switchStartOnBoot.isChecked = state.startOnBoot
                        suppressToggleCallbacks = false

                        val httpPortStr = LatinDigits.formatInt(state.http.port)
                        val socksPortStr = LatinDigits.formatInt(state.socks.port)
                        val pacPortStr = LatinDigits.formatInt(state.pac.port)

                        val httpBind = LatinDigits.formatIp(state.http.bindAddress)
                        val socksBind = LatinDigits.formatIp(state.socks.bindAddress)
                        val pacBind = LatinDigits.formatIp(state.pac.bindAddress)

                        bindStatus(binding.txtHttpStatus, state.http.status, "$httpBind:$httpPortStr", state.http.error)
                        bindStatus(binding.txtSocksStatus, state.socks.status, "$socksBind:$socksPortStr", state.socks.error)
                        bindStatus(binding.txtPacStatus, state.pac.status, "$pacBind:$pacPortStr/proxy.pac", state.pac.error)

                        binding.txtHttpMeta.text = formatServerMeta(state.http)
                        binding.txtSocksMeta.text = formatServerMeta(state.socks)
                        binding.txtPacMeta.text = formatServerMeta(state.pac)

                        // Keep inline card fields synced after Save in ServerEditBottomSheet
                        if (binding.edtHttpPort.text?.toString() != httpPortStr && !binding.edtHttpPort.hasFocus()) {
                            binding.edtHttpPort.setText(httpPortStr)
                        }
                        if (binding.edtHttpUser.text?.toString() != state.http.username && !binding.edtHttpUser.hasFocus()) {
                            binding.edtHttpUser.setText(state.http.username)
                        }
                        if (binding.edtHttpPass.text?.toString() != state.http.password && !binding.edtHttpPass.hasFocus()) {
                            binding.edtHttpPass.setText(state.http.password)
                        }
                        if (binding.edtSocksPort.text?.toString() != socksPortStr && !binding.edtSocksPort.hasFocus()) {
                            binding.edtSocksPort.setText(socksPortStr)
                        }
                        if (binding.edtSocksUser.text?.toString() != state.socks.username && !binding.edtSocksUser.hasFocus()) {
                            binding.edtSocksUser.setText(state.socks.username)
                        }
                        if (binding.edtSocksPass.text?.toString() != state.socks.password && !binding.edtSocksPass.hasFocus()) {
                            binding.edtSocksPass.setText(state.socks.password)
                        }
                        if (binding.edtPacPort.text?.toString() != pacPortStr && !binding.edtPacPort.hasFocus()) {
                            binding.edtPacPort.setText(pacPortStr)
                        }

                        if (!state.systemNotice.isNullOrBlank()) {
                            binding.cardSystemNotice.visibility = View.VISIBLE
                            binding.txtSystemNotice.text = state.systemNotice
                            binding.btnRestartSaved.visibility =
                                if (state.needsRestart) View.VISIBLE else View.GONE
                        } else {
                            binding.cardSystemNotice.visibility = View.GONE
                        }

                        binding.txtWakeLockStatus.text = if (state.wakeLockHeld) {
                            "PARTIAL_WAKE_LOCK: Held (prevents Doze from suspending sockets)"
                        } else {
                            "PARTIAL_WAKE_LOCK: Released (acquired automatically while any server runs)"
                        }

                        refreshBatteryOptCard()

                        val shareable = state.addresses.filter { it.isShareable }
                        val primaryIp = LatinDigits.formatIp(
                            shareable.firstOrNull { it.isHotspot }?.ipAddress
                                ?: shareable.firstOrNull()?.ipAddress
                                ?: "127.0.0.1"
                        )
                        binding.txtProxyDetails.text = buildString {
                            append("HTTP Proxy: $httpBind:$httpPortStr · Auth: \${if (state.http.authEnabled) "ON (\${state.http.username})" else "OFF"}\\n")
                            append("SOCKS Proxy: $socksBind:$socksPortStr · Auth: \${if (state.socks.authEnabled) "ON (\${state.socks.username})" else "OFF"}\\n")
                            append("PAC File: http://$primaryIp:$pacPortStr/proxy.pac · Auth: \${if (state.pac.authEnabled) "ON (\${state.pac.username})" else "OFF"}")
                        }

                        // Egress path readout
                        val egress = state.egress
                        if (egress.interfaceName != null) {
                            val tag = if (egress.isVpn) "VPN tunnel" else "Direct (no VPN)"
                            val timeNote = egress.updatedAt?.let { " · $it" } ?: ""
                            binding.txtEgressInterface.text =
                                "Outbound socket: \${egress.interfaceName} (\${egress.localIp ?: "?"}) · $tag$timeNote"
                            binding.txtEgressInterface.setTextColor(
                                ContextCompat.getColor(
                                    requireContext(),
                                    if (egress.isVpn) R.color.status_running else R.color.status_warn
                                )
                            )
                        } else {
                            binding.txtEgressInterface.text = "Outbound socket: Waiting for traffic"
                            binding.txtEgressInterface.setTextColor(
                                ContextCompat.getColor(requireContext(), R.color.text_secondary)
                            )
                        }
                        binding.txtEgressPublicIp.text = if (!egress.publicIp.isNullOrBlank()) {
                            "Public IP: \${LatinDigits.formatIp(egress.publicIp)}"
                        } else {
                            "Public IP: Not measured yet (run self-test)"
                        }

                        // Self-test readout
                        val report = state.selfTest
                        binding.btnRunSelfTest.isEnabled = !report.running
                        binding.progressSelfTest.visibility = if (report.running) View.VISIBLE else View.GONE
                        val stepViews = listOf(binding.txtSelfTestStep1, binding.txtSelfTestStep2, binding.txtSelfTestStep3)
                        val defaults = listOf(
                            "1. TCP listener: Not run",
                            "2. HTTP via proxy: Not run",
                            "3. Public IP via proxy: Not run"
                        )
                        stepViews.forEachIndexed { idx, tv ->
                            val step = report.steps.getOrNull(idx)
                            if (step == null) {
                                tv.text = if (report.running) "\${idx + 1}. Testing..." else defaults[idx]
                                tv.setTextColor(ContextCompat.getColor(requireContext(), R.color.text_secondary))
                            } else {
                                val badge = if (step.passed) "PASS" else "FAIL"
                                val ms = LatinDigits.formatLong(step.latencyMs)
                                tv.text = "$badge · \${step.name} ($ms ms) — \${LatinDigits.toLatinDigits(step.detail)}"
                                tv.setTextColor(
                                    ContextCompat.getColor(
                                        requireContext(),
                                        if (step.passed) R.color.status_running else R.color.status_error
                                    )
                                )
                            }
                        }
                        if (!report.summary.isNullOrBlank()) {
                            val ts = report.completedAt?.let { " [$it]" } ?: ""
                            binding.txtSelfTestSummary.text = LatinDigits.toLatinDigits(report.summary) + ts
                        }

                        currentSetupPageUrl = "http://$primaryIp:$pacPortStr/setup"
                        binding.txtSetupPageUrl.text = currentSetupPageUrl

                        ipAdapter.submitList(
                            state.addresses.map {
                                val ip = LatinDigits.formatIp(it.ipAddress)
                                val desc = if (it.isVpn) {
                                    "\${it.interfaceName} · Not shareable (VPN)"
                                } else {
                                    "\${it.interfaceName} · \${it.label}"
                                }
                                CopyRow(ip, desc, ip)
                            }
                        )
                        pacAdapter.submitList(
                            shareable.map {
                                val ip = LatinDigits.formatIp(it.ipAddress)
                                val url = "http://$ip:$pacPortStr/proxy.pac"
                                PacUrlRow(url, "\${it.interfaceName} · routes to HTTP :$httpPortStr")
                            }
                        )
                        manualAdapter.submitList(
                            shareable.map {
                                val ip = LatinDigits.formatIp(it.ipAddress)
                                val endpoint = "$ip:$httpPortStr"
                                CopyRow(
                                    primary = endpoint,
                                    secondary = "\${it.interfaceName} · IP $ip · HTTP $httpPortStr · SOCKS $socksPortStr",
                                    copyValue = endpoint
                                )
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

                        binding.txtHttpThroughput.text =
                            "in \${formatRate(snap.http.sentBytesPerSec)} · out \${formatRate(snap.http.receivedBytesPerSec)}"
                        binding.txtSocksThroughput.text =
                            "in \${formatRate(snap.socks.sentBytesPerSec)} · out \${formatRate(snap.socks.receivedBytesPerSec)}"
                        binding.txtPacThroughput.text =
                            "in \${formatRate(snap.pac.sentBytesPerSec)} · out \${formatRate(snap.pac.receivedBytesPerSec)}"

                        binding.txtTrafficPerServer.text =
                            "HTTP  in \${formatRate(snap.http.sentBytesPerSec)} · out \${formatRate(snap.http.receivedBytesPerSec)}\\n" +
                            "SOCKS in \${formatRate(snap.socks.sentBytesPerSec)} · out \${formatRate(snap.socks.receivedBytesPerSec)}\\n" +
                            "PAC   in \${formatRate(snap.pac.sentBytesPerSec)} · out \${formatRate(snap.pac.receivedBytesPerSec)}"

                        binding.txtConnections.text =
                            "Active: \${LatinDigits.formatInt(snap.activeConnections)} · Recent: \${LatinDigits.formatInt(snap.recentConnections)}"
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

    private fun runSelfTest() {
        val state = ProxyStateStore.state.value
        val shareable = state.addresses.filter { it.isShareable }
        val targetIp = when {
            state.http.bindAddress.isNotBlank() &&
                state.http.bindAddress != "0.0.0.0" &&
                !NetworkMonitor.isVpnAddress(state.http.bindAddress, state.addresses) -> state.http.bindAddress
            else -> shareable.firstOrNull { it.isHotspot }?.ipAddress
                ?: shareable.firstOrNull()?.ipAddress
                ?: "127.0.0.1"
        }

        ProxyStateStore.setSelfTest(
            ${pkg}.model.SelfTestReport(
                running = true,
                steps = emptyList(),
                summary = "Testing $targetIp:\${LatinDigits.formatInt(state.http.port)}..."
            )
        )
        viewLifecycleOwner.lifecycleScope.launch {
            val report = ProxySelfTester.run(
                lanIp = targetIp,
                port = state.http.port,
                authEnabled = state.http.authEnabled,
                username = state.http.username,
                password = state.http.password
            )
            ProxyStateStore.setSelfTest(report)
        }
    }

    private fun formatServerMeta(cfg: ${pkg}.model.ServerConfig): String {
        val flags = buildList {
            if (cfg.powerSave) add("Power save")
            if (cfg.autoStart) add("Auto start")
            if (cfg.broadcastHostname) add("mDNS: \${cfg.hostname}")
            if (cfg.authEnabled) add("Auth")
        }
        return if (flags.isEmpty()) {
            getString(R.string.tap_to_edit_hint)
        } else {
            flags.joinToString(" · ")
        }
    }

    private fun bindStatus(view: android.widget.TextView, status: ServerStatus, endpoint: String, error: String?) {
        val (text, colorRes) = when (status) {
            ServerStatus.RUNNING -> "Running · $endpoint" to R.color.status_running
            ServerStatus.ERROR -> "Error · \${error ?: "Socket bind exception"}" to R.color.status_error
            ServerStatus.STOPPED -> {
                val reason = if (!error.isNullOrBlank()) " ($error)" else ""
                "Stopped$reason · $endpoint" to if (reason.isNotEmpty()) R.color.status_warn else R.color.status_stopped
            }
        }
        view.text = text
        view.setTextColor(ContextCompat.getColor(requireContext(), colorRes))
    }

    @SuppressLint("BatteryLife")
    private fun requestBatteryExemption() {
        val ctx = requireContext()
        val intent = Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS).apply {
            data = Uri.parse("package:\${ctx.packageName}")
        }
        runCatching { startActivity(intent) }
            .onFailure { toast("Open App Settings > Battery > Unrestricted") }
    }

    private fun showQrDialog(title: String, url: String, hint: String) {
        val dialogBinding = DialogQrCodeBinding.inflate(layoutInflater)
        dialogBinding.imgQrCode.setImageBitmap(QrCodeGenerator.generate(url, 512))
        dialogBinding.txtQrUrl.text = url
        dialogBinding.txtQrHint.text = hint

        MaterialAlertDialogBuilder(requireContext())
            .setTitle(title)
            .setView(dialogBinding.root)
            .setPositiveButton("Close", null)
            .setNeutralButton(R.string.action_copy) { _, _ ->
                copyToClipboard(title, url)
            }
            .show()
    }

    private fun copyToClipboard(label: String, text: String) {
        val cm = requireContext().getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        cm.setPrimaryClip(ClipData.newPlainText(label, text))
        toast("$label copied")
    }

    private fun toast(message: String) {
        Toast.makeText(requireContext(), message, Toast.LENGTH_SHORT).show()
    }

    private fun formatBytes(bytes: Long): String = LatinDigits.formatBytes(bytes)

    private fun formatRate(bps: Long): String = LatinDigits.formatRate(bps)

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
import ${pkg}.core.LatinDigits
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

        LatinDigits.installPortFilter(binding.edtUpstreamPort)

        binding.toggleUpstreamType.addOnButtonCheckedListener { _, checkedId, isChecked ->
            if (!isChecked) return@addOnButtonCheckedListener
            val defaultPort = when (checkedId) {
                R.id.btnTypeSocks5, R.id.btnTypeSocks4 -> LatinDigits.formatInt(${config.socksPort})
                else -> LatinDigits.formatInt(${config.httpPort})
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
        val host = LatinDigits.toLatinDigits(binding.edtUpstreamHost.text?.toString()?.trim().orEmpty())
        val port = LatinDigits.toLatinDigits(binding.edtUpstreamPort.text?.toString().orEmpty()).toIntOrNull()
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

            val latencyStr = LatinDigits.formatLong(result.latencyMs)
            val portStr = LatinDigits.formatInt(port)
            val titleColor = if (result.success) R.color.status_running else R.color.status_error
            binding.txtTestResultTitle.setTextColor(ContextCompat.getColor(requireContext(), titleColor))
            binding.txtTestResultTitle.text = if (result.success) {
                "Success · $latencyStr ms"
            } else {
                "Failed · $latencyStr ms"
            }
            binding.txtTestResultBody.text = buildString {
                append(LatinDigits.toLatinDigits(result.statusLine))
                if (!result.error.isNullOrBlank()) {
                    append("\\nError: \${result.error}")
                }
                if (result.bodyPreview.isNotBlank()) {
                    append("\\n\\n\${result.bodyPreview}")
                }
            }

            ProxyStateStore.logger.info(
                "CLIENT",
                "$type test $host:$portStr -> \${result.statusLine} ($latencyStr ms)"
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

import ${pkg}.model.BindErrorFormatter
import ${pkg}.proxy.HttpProxyServer
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test
import java.net.BindException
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

    @Test
    fun formatsRealBindErrorsAndDetectsPermissionBlocks() {
        val bindErr = BindErrorFormatter.format(8080, BindException("Address already in use"))
        assertTrue(bindErr.contains("BindException"))
        assertTrue(bindErr.contains("Address already in use"))
        assertTrue(BindErrorFormatter.isLocalNetworkPermissionBlock(SecurityException("Permission denied")))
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

    @Test
    fun setupHtmlIncludesAutomaticAndManualOptions() {
        val html = PacHttpServer.buildSetupHtml("192.168.43.1", ${config.httpPort}, ${config.socksPort}, ${config.pacPort})
        assertTrue(html.contains("http://192.168.43.1:${config.pacPort}/proxy.pac"))
        assertTrue(html.contains("Settings, Network &amp; Internet, Proxy, Use setup script."))
        assertTrue(html.contains("192.168.43.1:${config.httpPort}"))
        assertTrue(html.contains("${config.socksPort}"))
    }
}
`,
    },
    {
      path: `${testBase}/LatinDigitsTest.kt`,
      language: 'kotlin',
      category: 'tests',
      description: 'JUnit test verifying Western (Latin) 0-9 digits are preserved even under Arabic (ar_EG) device locale.',
      content: `package ${pkg}

import ${pkg}.core.LatinDigits
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import java.util.Locale

class LatinDigitsTest {
    @Test
    fun formatsNumbersWithWesternDigitsUnderArabicLocale() {
        val previous = Locale.getDefault()
        try {
            Locale.setDefault(Locale("ar", "EG"))
            assertEquals("8080", LatinDigits.formatInt(8080))
            assertEquals("1024", LatinDigits.formatLong(1024L))
            assertEquals("1.5 KB", LatinDigits.formatBytes(1536L))
            assertEquals("192.168.43.1", LatinDigits.formatIp("\\u0661\\u0669\\u0662.\\u0661\\u0666\\u0668.\\u0664\\u0663.\\u0661"))
            assertTrue(LatinDigits.formatRate(2048L).all { it.code < 128 })
        } finally {
            Locale.setDefault(previous)
        }
    }
}
`,
    },
    {
      path: 'README.md',
      language: 'markdown',
      category: 'docs',
      description: 'Setup, build, full 13-point Android 15 background survivability checklist, and VPN/hotspot acceptance guide.',
      content: `# ${safeAppName} (Android Proxy Server)

Native Kotlin + XML Material Components Android application (\`minSdk ${config.minSdk}\`, \`targetSdk ${config.targetSdk}\`) running three independent local proxy servers bound to \`0.0.0.0\`:

- **HTTP / HTTPS Proxy** (default \`${config.httpPort}\`): plain HTTP forwarding, \`CONNECT\` tunneling, optional Basic \`Proxy-Authorization\`.
- **SOCKS5 / SOCKS4 Proxy** (default \`${config.socksPort}\`): full SOCKS5 handshake (no-auth & RFC 1929 username/password), IPv4 and domain names, plus SOCKS4/4a fallback when auth is disabled.
- **PAC Server** (default \`${config.pacPort}\`): serves \`http://<IP>:${config.pacPort}/proxy.pac\` pointing clients at the active HTTP proxy port, plus a browser setup page at \`http://<IP>:${config.pacPort}/setup\` repeating Automatic (PAC) and Manual (IP & port) instructions.

## Client Setup Modes

- **Automatic**: PAC URL for each interface with Copy and QR code buttons, the Windows path (\`Settings, Network & Internet, Proxy, Use setup script.\`), and the \`/setup\` page link.
- **Manual**: Plain IP and port for HTTP and SOCKS on each active interface.

## Per-Server Edit Sheet

Tap any server card (HTTP, SOCKS, or PAC) to open \`ServerEditBottomSheet\` with:

1. **IP Address** dropdown (all discovered local IPv4 interfaces plus \`0.0.0.0\`, defaulting to hotspot or Wi-Fi).
2. **Port** numeric field enforcing Western (\`0-9\`) digits.
3. **Power save** toggle: stops the server when its selected IP disappears and restarts it automatically when that IP returns.
4. **Auto start** toggle: starts that specific server on \`BOOT_COMPLETED\`.
5. **Broadcast hostname (mDNS)** toggle: advertises the proxy via \`NsdManager\` (e.g. \`every-proxy.local\`).
6. **Basic authentication** toggle with per-server username and password.
7. **Test connection** button verifying the draft settings without saving.
8. **Cancel** and **Save** (immediately rebinds running servers).

## Background Survivability on Modern Android

1. **Foreground service type \`specialUse\`** (no \`dataSync\`, avoiding Android 15's 6h/day limit) with \`android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE\` set to \`local network proxy server\`.
2. **Permissions**: \`FOREGROUND_SERVICE\`, \`FOREGROUND_SERVICE_SPECIAL_USE\`, \`POST_NOTIFICATIONS\`, \`REQUEST_IGNORE_BATTERY_OPTIMIZATIONS\`, \`RECEIVE_BOOT_COMPLETED\`, \`WAKE_LOCK\`, \`INTERNET\`, \`ACCESS_NETWORK_STATE\`, \`ACCESS_WIFI_STATE\`.
3. **Runtime notification gate**: \`ServerFragment\` requests \`POST_NOTIFICATIONS\` on Android 13+ **before** starting the foreground service.
4. **Immediate \`startForeground\`**: Called at the top of \`onStartCommand\` (within 5 seconds) with an ongoing notification displaying the active IP, port(s), and a **Stop** action.
5. **Automatic \`PARTIAL_WAKE_LOCK\`**: Held automatically while any server is running and released on stop, \`onTaskRemoved\`, and \`onDestroy\`.
6. **Battery optimisation card**: Checks \`PowerManager.isIgnoringBatteryOptimizations\`; shows a prompt card launching \`ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS\` only while not exempt.
7. **OEM killer first-run screen (\`OemSetupActivity\`)**: Ordered for **Xiaomi / Redmi / POCO HyperOS**, **Samsung**, **Huawei**, **Oppo**, and **Vivo**. The button to open OEM settings only appears when the intent resolves.
8. **\`START_STICKY\` recovery**: Restores saved server preferences and restarts enabled listeners when Android recreates the process (\`intent == null\`).
9. **\`BootCompletedReceiver\`**: Restarts saved servers on \`BOOT_COMPLETED\` when the user enables **Restart servers on device boot**.
10. **\`ConnectivityManager.NetworkCallback\`**: Refreshes IPv4 addresses and debounces a listener rebind whenever the active network or hotspot changes.
11. **Isolated server scopes**: Each server runs its accept loop on its own \`CoroutineScope(SupervisorJob() + Dispatchers.IO)\` and tracks every open socket so \`stop()\` closes them all immediately.
12. **Full cleanup**: \`onTaskRemoved\` and \`onDestroy\` close all sockets, release the wake lock, and cancel the foreground notification.
13. **Honest UI state**: Switches reflect actual bound \`ServerSocket\` status. If Android kills or restarts the service, a notice banner explains what happened and offers a one-tap restart.

## Performance & Speed Tips

1. **\`TCP_NODELAY\`** enabled on both client and upstream sockets for HTTP and SOCKS tunnels to eliminate Nagle lag.
2. **Simultaneous bidirectional copy**: dedicated relay threads pump client→upstream and upstream→client in parallel (never sequentially).
3. **64 KB buffers** with \`receiveBufferSize\` / \`sendBufferSize\` ≥ 64 KB on both sides; HTTP bodies stream in chunks instead of buffering in memory.
4. **Non-blocking ring-buffer logger**: bounded 300-line ring buffer fed via an \`ArrayBlockingQueue\` drained on a low-priority background thread; zero per-chunk or per-connection logging on the copy path.
5. **Bounded accept worker pools**: \`ThreadPoolExecutor\` (8 core, 64 max, bounded queue) for HTTP and SOCKS, with zero work on the accept thread.
6. **DNS cache (\`DnsCache.kt\`)**: caches resolved hosts for 5 minutes so repeated requests skip DNS lookups.
7. **HTTP/1.1 keep-alive & tunnel timeouts**: plain HTTP reuses the upstream socket when the client keeps its connection alive; \`CONNECT\` and SOCKS tunnels use \`soTimeout = 0\`.
8. **\`SO_REUSEADDR\` & deterministic close**: listeners set \`reuseAddress = true\` and every socket closes in a \`finally\` block so ports free instantly.
9. **Wake lock & off-main-thread I/O**: \`PARTIAL_WAKE_LOCK\` stays held while any server runs, with zero per-connection work on the main thread.
10. **Per-server throughput**: live bytes/sec in and out displayed on each server card and in the Live Traffic panel.

> **Hotspot & VPN Speed Tip**: On a hotspot, **5 GHz** gives far more throughput than 2.4 GHz. If speeds are still low, the **VPN tunnel itself** is often the real bottleneck.

## Brand Identity & App Icons

- **Adaptive launcher icons**: \`mipmap-anydpi-v26/ic_launcher.xml\` and \`ic_launcher_round.xml\` with solid \`#00C5D8\` background, white mark foreground inside the 66dp safe zone of the 108dp canvas, and Android 13+ \`<monochrome>\` alpha mask layer.
- **Legacy PNG mipmaps**: \`ic_launcher.png\` and \`ic_launcher_round.png\` generated at \`mdpi\` (48), \`hdpi\` (72), \`xhdpi\` (96), \`xxhdpi\` (144), and \`xxxhdpi\` (192).
- **SplashScreen API**: \`Theme.ProxyRelay.Starting\` centers the mark on \`#00C5D8\` via \`androidx.core:core-splashscreen\`, with \`drawable/splash_background_legacy.xml\` preventing a white flash on Android < 12.
- **Notifications**: white-on-transparent \`ic_stat_proxy.png\` small icon (safe for Android tinting) and full-color \`#00C5D8\` \`ic_notification_large.png\` large icon.
- **Material 3 Theme**: primary \`#00C5D8\` with white content (\`#FFFFFF\`), paired with accessible non-cyan Indigo accent \`#4338CA\` (\`#818CF8\` in dark mode).

## Tunnel Path, Self-Test & Diagnostics

1. **Normal UID-routed outbound sockets**: Outbound \`Socket()\` instances are created normally by the app process so Android routes them through the active VPN by UID. The app never calls \`bindSocket()\` on the VPN interface and never calls \`VpnService.protect()\`.
2. **LAN-only listener binding**: Listeners default to the hotspot interface (\`ap0\`/\`swlan0\`), fall back to Wi-Fi, and refuse binding to VPN tunnel interfaces (\`tun\`, \`wg\`, \`ppp\`, \`tap\`, \`ipsec\`, \`utun\`). VPN interfaces are marked **Not shareable** and excluded from PAC/Manual client setup URLs.
3. **Built-in 3-step self-test (\`ProxySelfTester.kt\`)**:
   - Step 1: TCP connect to the listener's own LAN IP and port.
   - Step 2: Send a real HTTP request through the proxy to \`example.com\`.
   - Step 3: Fetch the public IP through the proxy (\`api.ipify.org\`).
   Reports pass/fail, latency, and fault isolation (listener vs. tunnel vs. client).
4. **Live Egress Path**: Captures \`remote.localAddress\` after each outbound \`connect()\` and pairs it with the public IP fetched in Step 3 so you can verify traffic exits via the VPN.
5. **Exact errno logging (\`SocketErrors.kt\`)**: Walks the exception cause chain for \`android.system.ErrnoException\` and logs the exact exception class, message, and numeric/symbolic \`errno\` (e.g. \`[errno=111 ECONNREFUSED]\`) for every failed connection.

## Build Instructions

1. Extract this ZIP and open the folder in **Android Studio Ladybug (2024.2+)** or newer.
2. Let Gradle sync (AGP \`8.7.3\`, Gradle \`8.9\`, Kotlin \`2.0.21\`, JDK \`17\`).
3. Run \`./gradlew testDebugUnitTest\` to execute the unit tests.
4. Install on an Android 8.0+ (API ${config.minSdk}+) device.
`,
    },
  ];
}
