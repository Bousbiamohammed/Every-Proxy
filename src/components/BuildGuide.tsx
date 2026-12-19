import type { ProjectConfig } from '../types/project';

interface BuildGuideProps {
  config: ProjectConfig;
}

const SURVIVABILITY_ITEMS = [
  'Foreground service type specialUse (never dataSync) with android.app.PROPERTY_SPECIAL_USE_FGS_SUBTYPE = "local network proxy server".',
  'All 8 permissions declared: FOREGROUND_SERVICE, FOREGROUND_SERVICE_SPECIAL_USE, POST_NOTIFICATIONS, REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, RECEIVE_BOOT_COMPLETED, INTERNET, ACCESS_NETWORK_STATE, ACCESS_WIFI_STATE (plus WAKE_LOCK).',
  'Runtime POST_NOTIFICATIONS permission gate on Android 13+ before starting the foreground service.',
  'startForeground called immediately at the top of onStartCommand (within 5 seconds) with an ongoing notification showing active IP, port(s), and a Stop action.',
  'PARTIAL_WAKE_LOCK held automatically whenever any server is running and released cleanly on stop.',
  'PowerManager.isIgnoringBatteryOptimizations checked on launch and resume; shows a battery exemption card launching ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS only while not exempt.',
  'First-run OEM killer guide (OemSetupActivity) targeting Xiaomi/Redmi/POCO HyperOS first, then Samsung, Huawei, Oppo, and Vivo, hiding the Open Settings button when no intent resolves.',
  'START_STICKY returned from onStartCommand so Android recreates the service and restarts enabled listeners after process death.',
  'BootCompletedReceiver registered for BOOT_COMPLETED to restart saved servers when start-on-boot is enabled.',
  'ConnectivityManager.NetworkCallback refreshes IPv4 addresses and debounces a listener rebind whenever the active network or hotspot changes.',
  'Dedicated CoroutineScope(SupervisorJob() + Dispatchers.IO) per server; tracks every open client and remote socket and closes them all on stop.',
  'Full teardown in both onDestroy and onTaskRemoved: closes sockets, releases wake lock, and cancels the ongoing notification.',
  'Honest UI state: switches reflect actual bound ServerSocket status and display a notice banner if Android killed or restarted the service.',
];

const PERFORMANCE_ITEMS = [
  'TCP_NODELAY enabled on both client and upstream sockets for HTTP and SOCKS tunnels to eliminate Nagle lag.',
  'Simultaneous bidirectional copy using two parallel threads (client→upstream and upstream→client), never sequential.',
  '64 KB copy buffers with receiveBufferSize and sendBufferSize ≥ 64 KB on both sides; HTTP bodies stream without buffering full responses in memory.',
  'Non-blocking bounded ring-buffer SessionLogger (300 entries) fed via ArrayBlockingQueue and drained on a low-priority daemon thread.',
  'Bounded ThreadPoolExecutor (8 core, 64 max, bounded queue) for accept handling with zero per-connection work on the accept thread.',
  'In-memory DNS cache (DnsCache.kt, 5-minute TTL) so repeated host lookups do not re-resolve.',
  'HTTP/1.1 keep-alive with upstream socket reuse for plain HTTP, and no read timeout (soTimeout = 0) on CONNECT and SOCKS tunnels.',
  'SO_REUSEADDR on listeners and deterministic socket close in finally blocks so ports free immediately on stop.',
  'PARTIAL_WAKE_LOCK held while any server runs, with zero per-connection work on the main thread.',
  'Live per-server throughput (bytes/sec in and out) on each server card and in the Live Traffic panel.',
];

export function BuildGuide({ config }: BuildGuideProps) {
  const appName = config.appName.trim() || 'ProxyRelay';

  return (
    <div className="mx-auto max-w-[1040px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
          Build &amp; Background Survivability Guide
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#475569]">
          Summary of the 13 reliability guarantees built into{' '}
          <span className="font-medium text-[#0F172A]">{appName}</span> plus Android Studio build
          and hotspot/VPN verification steps.
        </p>
      </div>

      {/* Client Setup Modes */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Client Setup Modes &amp; /setup Page</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
          The Server tab provides two setup modes: <strong>Automatic</strong> lists each
          interface&rsquo;s <code className="font-mono text-xs">http://IP:{config.pacPort}/proxy.pac</code>{' '}
          with Copy and QR code buttons plus the Windows path (<em>Settings, Network &amp; Internet, Proxy, Use setup script</em>), while{' '}
          <strong>Manual</strong> lists plain IP and port values. Opening{' '}
          <code className="font-mono text-xs">http://IP:{config.pacPort}/setup</code> in any client
          browser serves a self-contained HTML page repeating both options.
        </p>
      </section>

      {/* Tunnel Path & Diagnostics */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Tunnel Path &amp; Diagnostics</h2>
        <ol className="mt-3 space-y-2 text-sm leading-relaxed text-[#334155]">
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">01.</span>
            <span>
              <strong>Normal UID-routed outbound sockets:</strong> outbound sockets are created via
              standard <code className="font-mono text-xs">Socket()</code> calls so Android routes
              them through the active VPN by UID. Never calls{' '}
              <code className="font-mono text-xs">bindSocket()</code> or{' '}
              <code className="font-mono text-xs">VpnService.protect()</code>.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">02.</span>
            <span>
              <strong>LAN-only listeners:</strong> defaults to hotspot, falls back to Wi-Fi, marks
              VPN interfaces as <strong>Not shareable</strong>, and refuses binding listeners to a
              tunnel address.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">03.</span>
            <span>
              <strong>Built-in 3-step self-test (<code className="font-mono text-xs">ProxySelfTester.kt</code>):</strong>{' '}
              tests TCP to the listener&rsquo;s LAN IP:port, sends a real HTTP request through the
              proxy, and fetches the public IP through the proxy to isolate listener, tunnel, or
              client faults.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">04.</span>
            <span>
              <strong>Live Egress Path:</strong> records{' '}
              <code className="font-mono text-xs">remote.localAddress</code> on each outbound
              connect and pairs it with the public exit IP so you can confirm traffic exits via VPN.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">05.</span>
            <span>
              <strong>Exact errno logging (<code className="font-mono text-xs">SocketErrors.kt</code>):</strong>{' '}
              extracts the exception class, message, and numeric/symbolic{' '}
              <code className="font-mono text-xs">errno</code> from{' '}
              <code className="font-mono text-xs">ErrnoException</code> on every failed connection.
            </span>
          </li>
        </ol>
      </section>

      {/* Brand Identity & App Icons */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">App Identity, Icons &amp; Theme</h2>
        <div className="mt-2 grid grid-cols-1 gap-4 sm:grid-cols-2 text-sm leading-relaxed text-[#475569]">
          <div className="space-y-1.5">
            <p>
              <strong>Adaptive &amp; round icons:</strong>{' '}
              <code className="font-mono text-xs">mipmap-anydpi-v26/ic_launcher.xml</code> and{' '}
              <code className="font-mono text-xs">ic_launcher_round.xml</code> use solid{' '}
              <code className="font-mono text-xs">#00C5D8</code>, a safe-zone foreground mark
              (53% of the 108dp canvas, inside 66dp), and an Android 13+{' '}
              <code className="font-mono text-xs">&lt;monochrome&gt;</code> alpha mask layer.
            </p>
            <p>
              <strong>Legacy PNG mipmaps:</strong>{' '}
              <code className="font-mono text-xs">ic_launcher.png</code> and{' '}
              <code className="font-mono text-xs">ic_launcher_round.png</code> bundled at mdpi (48),
              hdpi (72), xhdpi (96), xxhdpi (144), and xxxhdpi (192).
            </p>
          </div>
          <div className="space-y-1.5">
            <p>
              <strong>SplashScreen &amp; header:</strong>{' '}
              <code className="font-mono text-xs">Theme.ProxyRelay.Starting</code> centers the white
              mark on <code className="font-mono text-xs">#00C5D8</code> via the Android 12+
              SplashScreen API with a matching pre-12{' '}
              <code className="font-mono text-xs">windowBackground</code>, and the toolbar places
              the mark next to <strong>ProxyRelay</strong>.
            </p>
            <p>
              <strong>Notifications &amp; palette:</strong> white-on-transparent{' '}
              <code className="font-mono text-xs">ic_stat_proxy.png</code> small icon plus cyan
              large icon. Material theme uses <code className="font-mono text-xs">#00C5D8</code>{' '}
              primary (white text) and accessible non-cyan Indigo{' '}
              <code className="font-mono text-xs">#4338CA</code> accent.
            </p>
          </div>
        </div>
      </section>

      {/* Per-Server Edit Sheet */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Per-Server Edit Sheet</h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
          Tapping any server card opens <code className="font-mono text-xs">ServerEditBottomSheet</code>{' '}
          with an IP address dropdown (hotspot/Wi-Fi default), Western-digits port input,{' '}
          <strong>Power save</strong> (auto-stop when the bound IP disappears and auto-restart when
          it returns), <strong>Auto start</strong> on boot, <strong>Broadcast hostname</strong> over
          mDNS via <code className="font-mono text-xs">NsdManager</code>, per-server Basic auth, a
          non-saving <strong>Test</strong> button, and <strong>Cancel / Save</strong> with instant
          listener rebinding.
        </p>
      </section>

      {/* Performance Optimizations & Speed Tips */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">
          Proxy Performance &amp; Throughput Optimizations
        </h2>
        <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
          Built to minimize latency and keep throughput high across client devices:
        </p>
        <ol className="mt-4 space-y-2 text-sm leading-relaxed text-[#334155]">
          {PERFORMANCE_ITEMS.map((item, idx) => (
            <li key={idx} className="flex gap-3">
              <span className="w-6 shrink-0 font-mono text-xs font-medium tabular-nums text-[#2563EB]">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
        <p className="mt-4 rounded-lg bg-[#F1F5F9] px-3.5 py-2.5 text-xs leading-relaxed text-[#334155]">
          <strong>Hotspot &amp; VPN Speed Tip:</strong> On a hotspot, <strong>5 GHz</strong> gives
          far more throughput than 2.4 GHz. If speeds are still low, the{' '}
          <strong>VPN tunnel itself</strong> is often the real bottleneck.
        </p>
      </section>

      {/* 4-Item Setup Checklist */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">4-Item Setup Checklist Screen</h2>
        <p className="mt-1.5 text-sm text-[#475569]">
          Each check displays a live green (<strong>Ready</strong>) or red (<strong>Blocked</strong>)
          status and links directly to the relevant Android setting:
        </p>
        <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#334155]">
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">01.</span>
            <span>
              <strong>Battery (Unrestricted):</strong> opens this app&rsquo;s battery settings. On
              Xiaomi, Redmi, and POCO devices, also instructs enabling Autostart and shows the OEM
              Autostart shortcut when resolvable.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">02.</span>
            <span>
              <strong>Notifications:</strong> requests <code className="font-mono text-xs">POST_NOTIFICATIONS</code>{' '}
              at runtime and opens app notification settings whenever notifications are off.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">03.</span>
            <span>
              <strong>Local network permissions (Android 14+):</strong> declares and requests{' '}
              <code className="font-mono text-xs">ACCESS_LOCAL_NETWORK</code>,{' '}
              <code className="font-mono text-xs">USE_LOOPBACK_INTERFACE</code>, and{' '}
              <code className="font-mono text-xs">NEARBY_WIFI_DEVICES</code>, and flips red with the
              exact OS exception if binding to <code className="font-mono text-xs">0.0.0.0</code> is
              blocked.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="w-6 shrink-0 font-mono text-xs font-medium text-[#2563EB]">04.</span>
            <span>
              <strong>VPN LAN / local network traffic:</strong> reminds the user to enable local
              network / LAN access in their VPN app so hotspot clients can reach the phone.
            </span>
          </li>
        </ol>
      </section>

      {/* 13-point Background Survivability Checklist */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">
          Background Survivability Implementation
        </h2>
        <ol className="mt-4 space-y-2.5 text-sm leading-relaxed text-[#334155]">
          {SURVIVABILITY_ITEMS.map((item, idx) => (
            <li key={idx} className="flex gap-3">
              <span className="w-6 shrink-0 font-mono text-xs font-medium tabular-nums text-[#2563EB]">
                {String(idx + 1).padStart(2, '0')}.
              </span>
              <span>{item}</span>
            </li>
          ))}
        </ol>
      </section>

      {/* Build Steps */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs font-medium text-[#2563EB]">01. Extract &amp; Open</div>
          <h2 className="mt-1 text-base font-semibold text-[#0F172A]">Android Studio Sync</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            Unzip the archive and open in Android Studio Ladybug (2024.2+) or newer. Gradle 8.9 and
            AGP 8.7.3 sync automatically using JDK 17.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs font-medium text-[#2563EB]">02. Run Unit Tests</div>
          <h2 className="mt-1 text-base font-semibold text-[#0F172A]">Verify Parsers</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            Run <code className="rounded bg-[#F1F5F9] px-1 py-0.5 text-xs">./gradlew testDebugUnitTest</code>{' '}
            to verify HTTP CONNECT parsing, Basic auth decoding, SOCKS5 greetings, and PAC output.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs font-medium text-[#2563EB]">03. Install on Phone</div>
          <h2 className="mt-1 text-base font-semibold text-[#0F172A]">Complete OEM Setup</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            On first launch, follow the OEM Autostart &amp; No restrictions screen, approve
            notifications, and exempt battery optimisation.
          </p>
        </div>
      </section>

      {/* Architecture */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Service Lifecycle &amp; Rebind Flow</h2>
        <pre className="thin-scroll mt-4 overflow-x-auto rounded-lg bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
{`BOOT_COMPLETED (if start-on-boot enabled)   ServerFragment toggle (POST_NOTIFICATIONS checked)
              │                                            │
              └───────────────────┬────────────────────────┘
                                  ▼
             ProxyForegroundService (specialUse · START_STICKY)
               ├─ startForeground() < 5s (IP + ports + Stop action)
               ├─ PARTIAL_WAKE_LOCK acquired while any server runs
               ├─ NetworkCallback → refresh IPs + debounced rebind (500ms)
               ├─ HttpProxyServer  (own SupervisorJob scope + openSockets set)
               ├─ SocksProxyServer (own SupervisorJob scope + openSockets set)
               └─ PacHttpServer    (own SupervisorJob scope + openSockets set)
                                  │
                     onTaskRemoved / onDestroy / Stop
                                  ▼
       Close all sockets · Cancel scopes · Release WakeLock · Cancel notification`}
        </pre>
      </section>
    </div>
  );
}
