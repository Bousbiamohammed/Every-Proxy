import type { ProjectConfig } from '../types/project';

interface BuildGuideProps {
  config: ProjectConfig;
}

export function BuildGuide({ config }: BuildGuideProps) {
  const appName = config.appName.trim() || 'ProxyRelay';

  return (
    <div className="mx-auto max-w-[1040px] space-y-8 px-4 py-8 sm:px-6 lg:px-8">
      <div>
        <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A]">
          Build &amp; Acceptance Guide
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-[#475569]">
          Everything needed to compile <span className="font-medium text-[#0F172A]">{appName}</span>{' '}
          in Android Studio, understand its Android 15 foreground service configuration, and verify
          VPN-backed hotspot routing.
        </p>
      </div>

      {/* Step-by-step build cards */}
      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs font-medium text-[#2563EB]">01. Extract &amp; Open</div>
          <h2 className="mt-1 text-base font-semibold text-[#0F172A]">Android Studio Sync</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            Unzip the downloaded archive and open the folder in Android Studio Ladybug (2024.2+) or
            newer. Gradle 8.9 and AGP 8.7.3 sync automatically using JDK 17.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs font-medium text-[#2563EB]">02. Run Unit Tests</div>
          <h2 className="mt-1 text-base font-semibold text-[#0F172A]">Verify Parsers</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            Run <code className="rounded bg-[#F1F5F9] px-1 py-0.5 text-xs">./gradlew testDebugUnitTest</code>{' '}
            to verify HTTP CONNECT parsing, Basic auth decoding, SOCKS5 greeting framing, and PAC
            script generation.
          </p>
        </div>

        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="text-xs font-medium text-[#2563EB]">03. Install on Phone</div>
          <h2 className="mt-1 text-base font-semibold text-[#0F172A]">Grant Permissions</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#475569]">
            Deploy to an Android {config.minSdk === 26 ? '8.0' : `API ${config.minSdk}`}+ device.
            Approve notification access on Android 13+ so the active port and Stop button stay
            visible.
          </p>
        </div>
      </section>

      {/* Architecture diagram */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Traffic Routing Architecture</h2>
        <p className="mt-1.5 text-sm text-[#475569]">
          Because outbound sockets are opened directly by {appName}&rsquo;s own process, Android
          routes them through whatever VPN tunnel is active on the phone — without root.
        </p>
        <pre className="thin-scroll mt-4 overflow-x-auto rounded-lg bg-[#0F172A] p-4 font-mono text-xs leading-relaxed text-[#E2E8F0]">
{`Client Device (Laptop / TV / Phone on Wi-Fi or Hotspot)
  │  Manual HTTP (:${config.httpPort})  |  SOCKS5/4 (:${config.socksPort})  |  PAC (:${config.pacPort}/proxy.pac)
  ▼
${appName} — ProxyForegroundService (Android 15 specialUse + WakeLock)
  ├── HttpProxyServer   (plain HTTP + CONNECT tunnel + HTTP Basic auth)
  ├── SocksProxyServer  (SOCKS5 RFC 1928/1929 + SOCKS4/4a fallback)
  └── PacHttpServer     (serves /proxy.pac pointing at HTTP :${config.httpPort})
  │  Outbound sockets opened by app process
  ▼
Active Android VPN Interface (tun0 / WireGuard / OpenVPN)
  │
  ▼
Internet (exits with phone VPN IP)`}
        </pre>
      </section>

      {/* Android 15 Foreground Service Note */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">
          Why Android 15 Uses <code className="font-mono text-sm">specialUse</code>
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-[#475569]">
          Android 15 (<code className="font-mono text-xs">targetSdk {config.targetSdk}</code>)
          caps <code className="font-mono text-xs">dataSync</code> foreground services at 6 hours
          per 24-hour period and terminates them via <code className="font-mono text-xs">onTimeout()</code>.
          To keep user-initiated local proxies running reliably with the screen off, the manifest
          declares <code className="font-mono text-xs">FOREGROUND_SERVICE_SPECIAL_USE</code> and
          the mandatory <code className="font-mono text-xs">PROPERTY_SPECIAL_USE_FGS_SUBTYPE</code>{' '}
          explanation alongside an optional <code className="font-mono text-xs">PARTIAL_WAKE_LOCK</code>{' '}
          toggle and battery optimization exemption button.
        </p>
      </section>

      {/* Acceptance Checklist */}
      <section className="rounded-xl border border-[#E2E8F0] bg-white p-6">
        <h2 className="text-base font-semibold text-[#0F172A]">Acceptance Verification</h2>
        <ol className="mt-3 space-y-2.5 text-sm text-[#334155]">
          <li className="flex gap-3">
            <span className="font-mono text-xs font-medium text-[#2563EB] tabular-nums">1.</span>
            <span>Connect the Android phone to your VPN and enable its Wi-Fi Hotspot.</span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-medium text-[#2563EB] tabular-nums">2.</span>
            <span>
              In {appName}, enable the HTTP proxy on port{' '}
              <code className="font-mono text-xs">{config.httpPort}</code>, keep WakeLock on, and
              tap <strong>Disable battery optimization</strong>.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-medium text-[#2563EB] tabular-nums">3.</span>
            <span>
              Read the hotspot interface IPv4 (<code className="font-mono text-xs">ap0</code> /{' '}
              <code className="font-mono text-xs">swlan0</code>) from the IP Addresses list.
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-medium text-[#2563EB] tabular-nums">4.</span>
            <span>
              On a second device connected to the hotspot, set its manual proxy to{' '}
              <code className="font-mono text-xs">&lt;phone-ip&gt;:{config.httpPort}</code> (or PAC
              URL <code className="font-mono text-xs">http://&lt;phone-ip&gt;:{config.pacPort}/proxy.pac</code>).
            </span>
          </li>
          <li className="flex gap-3">
            <span className="font-mono text-xs font-medium text-[#2563EB] tabular-nums">5.</span>
            <span>
              Verify the second device&rsquo;s browser exits with the phone&rsquo;s VPN IP and stays
              alive after locking the phone screen for 60+ minutes.
            </span>
          </li>
        </ol>
      </section>
    </div>
  );
}
