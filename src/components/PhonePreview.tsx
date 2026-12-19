import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  QrCode,
  RefreshCw,
  Router,
  Shield,
  Smartphone,
  Trash2,
  Wifi,
  X,
} from 'lucide-react';
import { buildPacScript } from '../android/projectGenerator';
import type {
  LogEntry,
  NetworkIface,
  ProjectConfig,
  ServerState,
  TrafficSample,
  UpstreamTestResult,
} from '../types/project';
import { SparklineSvg } from './SparklineSvg';

interface PhonePreviewProps {
  config: ProjectConfig;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
}

function formatTime(): string {
  return new Intl.DateTimeFormat('en-US', {
    hour12: false,
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    numberingSystem: 'latn',
  }).format(new Date());
}

function sanitizeDigitsOnly(value: string): string {
  return value.replace(/[^0-9]/g, '').slice(0, 5);
}

const INITIAL_INTERFACES: NetworkIface[] = [
  { id: 'ap0', name: 'ap0', ip: '192.168.43.1', kind: 'hotspot', active: true },
  { id: 'wlan0', name: 'wlan0', ip: '192.168.1.42', kind: 'wifi', active: true },
  { id: 'tun0', name: 'tun0', ip: '10.8.0.2', kind: 'vpn', active: true },
  { id: 'rmnet0', name: 'rmnet0', ip: '100.68.14.9', kind: 'cellular', active: true },
];

const KIND_LABELS: Record<NetworkIface['kind'], string> = {
  hotspot: 'Hotspot',
  wifi: 'Wi-Fi',
  vpn: 'VPN Tunnel · Not shareable',
  cellular: 'Cellular',
};

export function PhonePreview({ config }: PhonePreviewProps) {
  const [phoneTab, setPhoneTab] = useState<'server' | 'client'>('server');
  const [showOemScreen, setShowOemScreen] = useState(false);
  const [showChecklistScreen, setShowChecklistScreen] = useState(false);
  const [showSetupPagePreview, setShowSetupPagePreview] = useState(false);
  const [setupMode, setSetupMode] = useState<'automatic' | 'manual'>('automatic');
  const [qrModal, setQrModal] = useState<{
    title: string;
    url: string;
    hint: string;
    dataUrl: string;
  } | null>(null);
  const [oemIntentResolves, setOemIntentResolves] = useState(true);
  const [isXiaomiDevice, setIsXiaomiDevice] = useState(true);
  const [notifGranted, setNotifGranted] = useState(true);
  const [batteryExempt, setBatteryExempt] = useState(false);
  const [localNetGranted, setLocalNetGranted] = useState(true);
  const [localNetBindError, setLocalNetBindError] = useState<string | null>(null);
  const [vpnLanConfirmed, setVpnLanConfirmed] = useState(false);
  const [startOnBoot, setStartOnBoot] = useState(false);
  const [systemNotice, setSystemNotice] = useState<string | null>(null);
  const [needsRestart, setNeedsRestart] = useState(false);

  const [interfaces, setInterfaces] = useState<NetworkIface[]>(INITIAL_INTERFACES);

  const [httpSrv, setHttpSrv] = useState<ServerState>({
    enabled: true,
    bindIp: '192.168.43.1',
    port: String(config.httpPort),
    powerSave: true,
    autoStart: false,
    broadcastHostname: false,
    hostname: 'every-proxy.local',
    authEnabled: false,
    username: '',
    password: '',
    status: 'running',
    error: null,
  });

  const [socksSrv, setSocksSrv] = useState<ServerState>({
    enabled: false,
    bindIp: '192.168.43.1',
    port: String(config.socksPort),
    powerSave: false,
    autoStart: false,
    broadcastHostname: false,
    hostname: 'socks-proxy.local',
    authEnabled: true,
    username: 'socksuser',
    password: 'changeme',
    status: 'stopped',
    error: null,
  });

  const [pacSrv, setPacSrv] = useState<ServerState>({
    enabled: true,
    bindIp: '192.168.43.1',
    port: String(config.pacPort),
    powerSave: true,
    autoStart: false,
    broadcastHostname: false,
    hostname: 'pac-proxy.local',
    authEnabled: false,
    username: '',
    password: '',
    status: 'running',
    error: null,
  });

  // Per-server Edit Sheet state
  const [editingKind, setEditingKind] = useState<'HTTP' | 'SOCKS' | 'PAC' | null>(null);
  const [editDraft, setEditDraft] = useState<ServerState | null>(null);
  const [editTesting, setEditTesting] = useState(false);
  const [editTestResult, setEditTestResult] = useState<{ ok: boolean; message: string } | null>(
    null
  );

  const [samples, setSamples] = useState<TrafficSample[]>(() =>
    Array.from({ length: 24 }, (_, i) => ({
      sentBps: Math.round(1800 + Math.sin(i * 0.45) * 900 + Math.random() * 600),
      recvBps: Math.round(6400 + Math.cos(i * 0.35) * 2600 + Math.random() * 1400),
    }))
  );
  const [totalSent, setTotalSent] = useState(418_240);
  const [totalRecv, setTotalRecv] = useState(2_149_880);
  const [maxSent, setMaxSent] = useState(14_200);
  const [maxRecv, setMaxRecv] = useState(52_400);
  const [activeConns, setActiveConns] = useState(3);
  const [recentConns, setRecentConns] = useState(28);
  const [httpTraffic, setHttpTraffic] = useState({ inBps: 0, outBps: 0 });
  const [socksTraffic, setSocksTraffic] = useState({ inBps: 0, outBps: 0 });
  const [pacTraffic, setPacTraffic] = useState({ inBps: 0, outBps: 0 });

  const [logs, setLogs] = useState<LogEntry[]>([
    {
      id: 'init-1',
      timestamp: formatTime(),
      level: 'info',
      tag: 'HTTP',
      message: `Listening on 0.0.0.0:${config.httpPort} (auth=off)`,
    },
    {
      id: 'init-2',
      timestamp: formatTime(),
      level: 'info',
      tag: 'PAC',
      message: `Listening on 0.0.0.0:${config.pacPort}/proxy.pac`,
    },
    {
      id: 'init-3',
      timestamp: formatTime(),
      level: 'info',
      tag: 'SVC',
      message: 'PARTIAL_WAKE_LOCK acquired',
    },
  ]);

  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const copyTimerRef = useRef<number | null>(null);

  // Client tab state
  const [upstreamType, setUpstreamType] = useState<'HTTP' | 'SOCKS5' | 'SOCKS4'>('HTTP');
  const [upstreamHost, setUpstreamHost] = useState('192.168.43.1');
  const [upstreamPort, setUpstreamPort] = useState(String(config.httpPort));
  const [upstreamUser, setUpstreamUser] = useState('');
  const [upstreamPass, setUpstreamPass] = useState('');
  const [targetUrl, setTargetUrl] = useState('http://api.ipify.org');
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<UpstreamTestResult | null>(null);

  // Built-in 3-step Self-Test & Egress Path state
  const [egressPublicIp, setEgressPublicIp] = useState<string | null>(null);
  const [selfTestRunning, setSelfTestRunning] = useState(false);
  const [selfTestSteps, setSelfTestSteps] = useState<
    Array<{ name: string; passed: boolean; detail: string; latencyMs: number }>
  >([]);
  const [selfTestSummary, setSelfTestSummary] = useState<string | null>(null);
  const [selfTestCompletedAt, setSelfTestCompletedAt] = useState<string | null>(null);

  useEffect(() => {
    setHttpSrv((prev) => ({ ...prev, port: String(config.httpPort) }));
  }, [config.httpPort]);

  useEffect(() => {
    setSocksSrv((prev) => ({ ...prev, port: String(config.socksPort) }));
  }, [config.socksPort]);

  useEffect(() => {
    setPacSrv((prev) => ({ ...prev, port: String(config.pacPort) }));
  }, [config.pacPort]);

  const anyRunning =
    httpSrv.status === 'running' ||
    socksSrv.status === 'running' ||
    pacSrv.status === 'running';

  const activeIfaces = useMemo(
    () => interfaces.filter((iface) => iface.active),
    [interfaces]
  );

  const shareableIfaces = useMemo(
    () => activeIfaces.filter((iface) => iface.kind !== 'vpn'),
    [activeIfaces]
  );

  const primaryIp =
    shareableIfaces.find((i) => i.kind === 'hotspot')?.ip ??
    shareableIfaces[0]?.ip ??
    '127.0.0.1';
  const hasVpn = interfaces.some((i) => i.id === 'tun0' && i.active);
  const vpnIpSet = useMemo(
    () => new Set(interfaces.filter((i) => i.kind === 'vpn').map((i) => i.ip)),
    [interfaces]
  );
  const egressIface = hasVpn
    ? { name: 'tun0', ip: '10.8.0.2', isVpn: true }
    : { name: 'rmnet0', ip: '100.68.14.9', isVpn: false };

  const addLog = (tag: LogEntry['tag'], level: LogEntry['level'], message: string) => {
    setLogs((prev) => [
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        timestamp: formatTime(),
        tag,
        level,
        message,
      },
      ...prev.slice(0, 49),
    ]);
  };

  useEffect(() => {
    const id = window.setInterval(() => {
      if (!anyRunning) {
        setSamples((prev) => [...prev.slice(-23), { sentBps: 0, recvBps: 0 }]);
        setHttpTraffic({ inBps: 0, outBps: 0 });
        setSocksTraffic({ inBps: 0, outBps: 0 });
        setPacTraffic({ inBps: 0, outBps: 0 });
        setActiveConns(0);
        return;
      }

      const httpIn = httpSrv.status === 'running' ? Math.round(900 + Math.random() * 5400) : 0;
      const httpOut = httpSrv.status === 'running' ? Math.round(2800 + Math.random() * 21000) : 0;
      const socksIn = socksSrv.status === 'running' ? Math.round(600 + Math.random() * 3800) : 0;
      const socksOut = socksSrv.status === 'running' ? Math.round(1800 + Math.random() * 14500) : 0;
      const pacIn = pacSrv.status === 'running' ? Math.round(80 + Math.random() * 260) : 0;
      const pacOut = pacSrv.status === 'running' ? Math.round(180 + Math.random() * 680) : 0;

      setHttpTraffic({ inBps: httpIn, outBps: httpOut });
      setSocksTraffic({ inBps: socksIn, outBps: socksOut });
      setPacTraffic({ inBps: pacIn, outBps: pacOut });

      const sentNow = httpIn + socksIn + pacIn;
      const recvNow = httpOut + socksOut + pacOut;

      const activeMultiplier =
        (httpSrv.status === 'running' ? 1 : 0) +
        (socksSrv.status === 'running' ? 0.7 : 0) +
        (pacSrv.status === 'running' ? 0.15 : 0);

      setSamples((prev) => [...prev.slice(-23), { sentBps: sentNow, recvBps: recvNow }]);
      setTotalSent((t) => t + sentNow);
      setTotalRecv((t) => t + recvNow);
      setMaxSent((m) => Math.max(m, sentNow));
      setMaxRecv((m) => Math.max(m, recvNow));
      setActiveConns(Math.max(1, Math.round(activeMultiplier * (1 + Math.random() * 3))));
      if (Math.random() > 0.55) {
        setRecentConns((r) => r + 1);
      }
    }, 1000);

    return () => window.clearInterval(id);
  }, [anyRunning, httpSrv.status, socksSrv.status, pacSrv.status]);

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    if (copyTimerRef.current) window.clearTimeout(copyTimerRef.current);
    copyTimerRef.current = window.setTimeout(() => setCopiedKey(null), 1600);
  };

  const openQrModal = async (title: string, url: string, hint: string) => {
    try {
      const dataUrl = await QRCode.toDataURL(url, {
        width: 220,
        margin: 1,
        color: { dark: '#0F172A', light: '#FFFFFF' },
      });
      setQrModal({ title, url, hint, dataUrl });
    } catch {
      addLog('PAC', 'error', `Failed to generate QR code for ${url}`);
    }
  };

  const validateAndToggle = (kind: 'HTTP' | 'SOCKS' | 'PAC', enable: boolean) => {
    const setter =
      kind === 'HTTP' ? setHttpSrv : kind === 'SOCKS' ? setSocksSrv : setPacSrv;
    const current = kind === 'HTTP' ? httpSrv : kind === 'SOCKS' ? socksSrv : pacSrv;

    if (!enable) {
      setter((s) => ({ ...s, enabled: false, status: 'stopped', error: null }));
      addLog(kind, 'info', `Stopped and closed all sockets on port ${current.port}`);
      return;
    }

    // Android 13+ runtime POST_NOTIFICATIONS gate BEFORE starting foreground service
    if (!notifGranted) {
      setter((s) => ({
        ...s,
        enabled: false,
        status: 'error',
        error: 'Allow POST_NOTIFICATIONS first',
      }));
      addLog('SVC', 'warn', `Blocked ${kind} start: POST_NOTIFICATIONS denied`);
      return;
    }

    const portNum = Number.parseInt(current.port, 10);
    if (Number.isNaN(portNum) || portNum < 1 || portNum > 65535) {
      setter((s) => ({ ...s, enabled: false, status: 'error', error: 'Port must be 1–65535' }));
      addLog(kind, 'error', `Invalid port: ${current.port}`);
      return;
    }

    const otherPorts: number[] = [];
    if (kind !== 'HTTP' && httpSrv.status === 'running') otherPorts.push(Number(httpSrv.port));
    if (kind !== 'SOCKS' && socksSrv.status === 'running') otherPorts.push(Number(socksSrv.port));
    if (kind !== 'PAC' && pacSrv.status === 'running') otherPorts.push(Number(pacSrv.port));

    const bindIp = current.bindIp || '0.0.0.0';
    const availableIps = new Set(activeIfaces.map((i) => i.ip));

    if (current.powerSave && bindIp !== '0.0.0.0' && !availableIps.has(bindIp)) {
      const msg = `Power save: ${bindIp} unavailable`;
      setter((s) => ({ ...s, enabled: true, status: 'stopped', error: msg }));
      addLog(kind, 'info', msg);
      return;
    }

    if (otherPorts.includes(portNum)) {
      const realErr = `BindException on ${bindIp}:${portNum}: Address already in use`;
      setter((s) => ({
        ...s,
        enabled: false,
        status: 'error',
        error: realErr,
      }));
      setSystemNotice(`${kind} bind failed: ${realErr}`);
      setNeedsRestart(false);
      addLog(kind, 'error', realErr);
      return;
    }

    if (!localNetGranted) {
      const realErr = `SecurityException on ${bindIp}:${portNum}: Permission denied (local network permission denied or blocked by OS)`;
      setter((s) => ({
        ...s,
        enabled: false,
        status: 'error',
        error: realErr,
      }));
      setLocalNetBindError(realErr);
      setSystemNotice(`${kind} bind failed: ${realErr}`);
      setNeedsRestart(false);
      addLog(kind, 'error', realErr);
      return;
    }

    if (current.authEnabled && (!current.username.trim() || !current.password)) {
      setter((s) => ({
        ...s,
        enabled: false,
        status: 'error',
        error: 'Enter username and password',
      }));
      addLog(kind, 'warn', 'Auth enabled without credentials');
      return;
    }

    setSystemNotice(null);
    setNeedsRestart(false);
    setLocalNetBindError(null);
    setter((s) => ({ ...s, enabled: true, status: 'running', error: null }));
    if (kind === 'PAC') {
      addLog('PAC', 'info', `Listening on ${bindIp}:${portNum}/proxy.pac (auth=${current.authEnabled ? 'on' : 'off'})`);
    } else {
      addLog(
        kind,
        'info',
        `Listening on ${bindIp}:${portNum} (auth=${current.authEnabled ? 'on' : 'off'})`
      );
    }
    if (current.broadcastHostname) {
      addLog(kind, 'info', `mDNS registered: ${current.hostname || 'every-proxy.local'} (:${portNum})`);
    }
  };

  const openEditSheet = (kind: 'HTTP' | 'SOCKS' | 'PAC') => {
    const current = kind === 'HTTP' ? httpSrv : kind === 'SOCKS' ? socksSrv : pacSrv;
    const defaultIface =
      shareableIfaces.find((i) => i.kind === 'hotspot') ??
      shareableIfaces.find((i) => i.kind === 'wifi') ??
      shareableIfaces[0];
    const currentIsVpn = vpnIpSet.has(current.bindIp);
    setEditingKind(kind);
    setEditDraft({
      ...current,
      bindIp:
        current.bindIp && current.bindIp !== '0.0.0.0' && !currentIsVpn
          ? current.bindIp
          : defaultIface?.ip || '0.0.0.0',
    });
    setEditTestResult(null);
    setEditTesting(false);
  };

  const closeEditSheet = () => {
    setEditingKind(null);
    setEditDraft(null);
    setEditTestResult(null);
    setEditTesting(false);
  };

  const runEditSheetTest = () => {
    if (!editingKind || !editDraft) return;
    const portNum = Number.parseInt(editDraft.port, 10);
    if (Number.isNaN(portNum) || portNum < 1 || portNum > 65535) {
      setEditTestResult({ ok: false, message: 'Port must be 1–65535.' });
      return;
    }
    if (editDraft.authEnabled && (!editDraft.username.trim() || !editDraft.password)) {
      setEditTestResult({
        ok: false,
        message: 'Enter username and password to test Basic auth.',
      });
      return;
    }

    const host = editDraft.bindIp === '0.0.0.0' ? '127.0.0.1' : editDraft.bindIp;
    setEditTesting(true);
    setEditTestResult(null);

    window.setTimeout(() => {
      setEditTesting(false);
      const availableIps = new Set(activeIfaces.map((i) => i.ip));
      if (editDraft.bindIp !== '0.0.0.0' && !availableIps.has(editDraft.bindIp)) {
        setEditTestResult({
          ok: false,
          message: `Failed · ConnectException: ${host}:${portNum} is unreachable (interface offline)`,
        });
        return;
      }
      if (!localNetGranted) {
        setEditTestResult({
          ok: false,
          message: `Failed · SecurityException: Permission denied on ${host}:${portNum}`,
        });
        return;
      }
      const latency = 18 + Math.round(Math.random() * 44);
      const suffix =
        editingKind === 'PAC'
          ? 'HTTP 200 /proxy.pac'
          : editingKind === 'HTTP'
            ? 'HTTP/1.1 200 OK via api.ipify.org'
            : 'SOCKS5 CONNECT succeeded';
      setEditTestResult({
        ok: true,
        message: `OK (${latency} ms) · ${host}:${portNum} · ${suffix} (not saved)`,
      });
    }, 360);
  };

  const saveEditSheet = () => {
    if (!editingKind || !editDraft) return;
    if (vpnIpSet.has(editDraft.bindIp)) {
      setEditTestResult({
        ok: false,
        message: `Cannot bind listener to VPN interface ${editDraft.bindIp}. Clients on hotspot/Wi-Fi cannot route to a 10.x tunnel address.`,
      });
      return;
    }
    const portNum = Number.parseInt(editDraft.port, 10);
    if (Number.isNaN(portNum) || portNum < 1 || portNum > 65535) {
      setEditTestResult({ ok: false, message: 'Port must be 1–65535.' });
      return;
    }
    if (editDraft.authEnabled && (!editDraft.username.trim() || !editDraft.password)) {
      setEditTestResult({
        ok: false,
        message: 'Username and password are required when Basic authentication is ON.',
      });
      return;
    }

    const setter =
      editingKind === 'HTTP' ? setHttpSrv : editingKind === 'SOCKS' ? setSocksSrv : setPacSrv;
    const current =
      editingKind === 'HTTP' ? httpSrv : editingKind === 'SOCKS' ? socksSrv : pacSrv;
    const wasRunningOrEnabled = current.status === 'running' || current.enabled;
    const cleanHostname =
      editDraft.hostname.trim() || `${editingKind.toLowerCase()}-proxy.local`;
    const availableIps = new Set(activeIfaces.map((i) => i.ip));

    const updated: ServerState = {
      ...editDraft,
      port: String(portNum),
      hostname: cleanHostname,
      error: null,
    };

    if (wasRunningOrEnabled) {
      if (
        updated.powerSave &&
        updated.bindIp !== '0.0.0.0' &&
        !availableIps.has(updated.bindIp)
      ) {
        const msg = `Power save: ${updated.bindIp} unavailable`;
        setter({ ...updated, enabled: true, status: 'stopped', error: msg });
        addLog(editingKind, 'info', msg);
      } else {
        setter({ ...updated, enabled: true, status: 'running', error: null });
        addLog(
          editingKind,
          'info',
          `Rebound ${updated.bindIp}:${portNum}${
            editingKind === 'PAC' ? '/proxy.pac' : ''
          } (auth=${updated.authEnabled ? 'on' : 'off'})`
        );
        if (updated.broadcastHostname) {
          addLog(editingKind, 'info', `mDNS registered: ${cleanHostname} (:${portNum})`);
        }
      }
    } else {
      setter({ ...updated, status: 'stopped', error: null });
      addLog(editingKind, 'info', `Saved config (${updated.bindIp}:${portNum})`);
    }
    closeEditSheet();
  };

  const stopAllFromNotification = () => {
    setHttpSrv((s) => ({ ...s, enabled: false, status: 'stopped', error: null }));
    setSocksSrv((s) => ({ ...s, enabled: false, status: 'stopped', error: null }));
    setPacSrv((s) => ({ ...s, enabled: false, status: 'stopped', error: null }));
    setSystemNotice(null);
    setNeedsRestart(false);
    addLog('SVC', 'info', 'Released sockets, wake lock, notification (Stopped by user)');
  };

  const simulateOsKill = () => {
    if (!anyRunning) return;
    setHttpSrv((s) =>
      s.status === 'running' ? { ...s, status: 'stopped', error: 'Killed by system' } : s
    );
    setSocksSrv((s) =>
      s.status === 'running' ? { ...s, status: 'stopped', error: 'Killed by system' } : s
    );
    setPacSrv((s) =>
      s.status === 'running' ? { ...s, status: 'stopped', error: 'Killed by system' } : s
    );
    setSystemNotice('Service was stopped by Android while in the background. Servers are not running.');
    setNeedsRestart(true);
    addLog('SVC', 'error', 'Process killed by OS — honest state shown (stopped)');
  };

  const simulateStickyRestart = () => {
    const ts = formatTime();
    setHttpSrv((s) => (s.enabled ? { ...s, status: 'running', error: null } : s));
    setSocksSrv((s) => (s.enabled ? { ...s, status: 'running', error: null } : s));
    setPacSrv((s) => (s.enabled ? { ...s, status: 'running', error: null } : s));
    setSystemNotice(`Service was killed and restarted by Android at ${ts}.`);
    setNeedsRestart(false);
    addLog('SVC', 'warn', `START_STICKY recreated service and rebound enabled listeners at ${ts}`);
  };

  const toggleInterface = (id: string) => {
    const nextInterfaces = interfaces.map((iface) =>
      iface.id === id ? { ...iface, active: !iface.active } : iface
    );
    setInterfaces(nextInterfaces);
    const availableIps = new Set(nextInterfaces.filter((i) => i.active).map((i) => i.ip));
    const target = interfaces.find((i) => i.id === id);
    if (target) {
      addLog(
        'NET',
        'info',
        `${target.name} (${KIND_LABELS[target.kind]}) ${target.active ? 'disconnected' : 'connected'}`
      );
    }

    // Power save: auto-stop servers whose selected IP disappeared, and auto-restart when it returns
    const syncPowerSave = (
      kind: 'HTTP' | 'SOCKS' | 'PAC',
      srv: ServerState,
      setter: React.Dispatch<React.SetStateAction<ServerState>>
    ) => {
      if (!srv.enabled || !srv.powerSave || srv.bindIp === '0.0.0.0') return;
      const ipPresent = availableIps.has(srv.bindIp);
      if (!ipPresent && srv.status === 'running') {
        const msg = `Power save: ${srv.bindIp} unavailable`;
        setter((s) => ({ ...s, status: 'stopped', error: msg }));
        addLog(kind, 'info', msg);
      } else if (ipPresent && srv.status === 'stopped') {
        setter((s) => ({ ...s, status: 'running', error: null }));
        addLog(kind, 'info', `Power save resumed ${srv.bindIp}:${srv.port}`);
      }
    };

    syncPowerSave('HTTP', httpSrv, setHttpSrv);
    syncPowerSave('SOCKS', socksSrv, setSocksSrv);
    syncPowerSave('PAC', pacSrv, setPacSrv);
  };

  const runSimulatedTest = () => {
    const portNum = Number.parseInt(upstreamPort, 10);
    if (!upstreamHost.trim() || Number.isNaN(portNum) || portNum < 1 || portNum > 65535 || !targetUrl.trim()) {
      setTestResult({
        success: false,
        statusLine: 'Invalid input',
        latencyMs: 0,
        headersPreview: '',
        error: 'Provide a valid proxy host, port (1–65535), and target URL.',
        testedAt: formatTime(),
      });
      return;
    }

    setTesting(true);
    window.setTimeout(() => {
      const latency = 38 + Math.round(Math.random() * 64);
      const exitIp = hasVpn ? '185.212.149.74 (VPN exit)' : '100.68.14.9 (Cellular)';
      setTesting(false);
      setTestResult({
        success: true,
        statusLine: upstreamType === 'HTTP' ? 'HTTP/1.1 200 OK' : `${upstreamType} CONNECT succeeded`,
        latencyMs: latency,
        exitIp,
        headersPreview: `via: ${upstreamType} ${upstreamHost}:${portNum}\nauth: ${
          upstreamUser.trim() ? `provided (${upstreamUser.trim()})` : 'none'
        }\ntarget: ${targetUrl}\nbody: ${exitIp.split(' ')[0]}`,
        testedAt: formatTime(),
      });
      addLog('CLIENT', 'info', `${upstreamType} test ${upstreamHost}:${portNum} -> 200 OK (${latency} ms)`);
    }, 520);
  };

  const runBuiltInSelfTest = () => {
    const targetIp =
      httpSrv.bindIp && httpSrv.bindIp !== '0.0.0.0' && !vpnIpSet.has(httpSrv.bindIp)
        ? httpSrv.bindIp
        : primaryIp;
    const port = httpSrv.port || String(config.httpPort);
    setSelfTestRunning(true);
    setSelfTestSteps([]);
    setSelfTestSummary(`Testing ${targetIp}:${port}...`);
    setSelfTestCompletedAt(null);

    window.setTimeout(() => {
      // Step 1: TCP connect to listener's own LAN IP:port
      if (!localNetGranted) {
        const err = `SecurityException: Permission denied on ${targetIp}:${port} [errno=13 EACCES]`;
        setSelfTestSteps([{ name: '1. TCP listener', passed: false, detail: err, latencyMs: 4 }]);
        setSelfTestSummary(
          `Listener fault: OS blocked local socket bind on ${targetIp}:${port}. Grant local network permissions.`
        );
        setSelfTestRunning(false);
        setSelfTestCompletedAt(formatTime());
        addLog('SELF-TEST', 'error', `Step 1 failed — ${err}`);
        return;
      }
      if (httpSrv.status !== 'running') {
        const err = `ConnectException: failed to connect to /${targetIp} (port ${port}) [errno=111 ECONNREFUSED]`;
        setSelfTestSteps([{ name: '1. TCP listener', passed: false, detail: err, latencyMs: 3 }]);
        setSelfTestSummary(
          `Listener fault: cannot reach ${targetIp}:${port}. Verify HTTP proxy is started and bound to LAN.`
        );
        setSelfTestRunning(false);
        setSelfTestCompletedAt(formatTime());
        addLog('SELF-TEST', 'error', `Step 1 failed — ${err}`);
        return;
      }

      const step1 = {
        name: '1. TCP listener',
        passed: true,
        detail: `Connected to ${targetIp}:${port}`,
        latencyMs: 2 + Math.round(Math.random() * 4),
      };
      setSelfTestSteps([step1]);

      window.setTimeout(() => {
        // Step 2: Real HTTP request through the proxy to example.com
        const step2 = {
          name: '2. HTTP via proxy',
          passed: true,
          detail: 'example.com → HTTP/1.1 200 OK',
          latencyMs: 38 + Math.round(Math.random() * 46),
        };
        setSelfTestSteps([step1, step2]);

        window.setTimeout(() => {
          // Step 3: Fetch public IP through the proxy
          const exitIp = hasVpn ? '185.212.149.74' : '100.68.14.9';
          setEgressPublicIp(exitIp);
          const step3 = {
            name: '3. Public IP via proxy',
            passed: true,
            detail: `Exit IP: ${exitIp} (HTTP/1.1 200 OK)`,
            latencyMs: 42 + Math.round(Math.random() * 58),
          };
          setSelfTestSteps([step1, step2, step3]);
          const pathNote = hasVpn ? ' via tun0 (VPN)' : ' via rmnet0 (Direct)';
          const summary = `Proxy & tunnel OK${pathNote}. If PC still fails, check VPN LAN access or client config.`;
          setSelfTestSummary(summary);
          setSelfTestRunning(false);
          setSelfTestCompletedAt(formatTime());
          addLog('SELF-TEST', 'info', summary);
        }, 280);
      }, 260);
    }, 240);
  };

  const activePortsLabel = [
    httpSrv.status === 'running' ? `HTTP :${httpSrv.port}` : null,
    socksSrv.status === 'running' ? `SOCKS :${socksSrv.port}` : null,
    pacSrv.status === 'running' ? `PAC :${pacSrv.port}` : null,
  ]
    .filter(Boolean)
    .join(' · ');

  const currentSample = samples[samples.length - 1] ?? { sentBps: 0, recvBps: 0 };
  const pacPreview = buildPacScript(primaryIp, Number(httpSrv.port) || config.httpPort);
  const localNetReady = localNetGranted && !localNetBindError;
  const checklistReadyCount = [batteryExempt, notifGranted, localNetReady, vpnLanConfirmed].filter(
    Boolean
  ).length;

  const triggerSimulatedLocalNetBlock = () => {
    const portNum = Number(httpSrv.port) || config.httpPort;
    const realErr = `SecurityException on 0.0.0.0:${portNum}: Permission denied (local network permission denied or blocked by OS)`;
    setLocalNetGranted(false);
    setLocalNetBindError(realErr);
    setHttpSrv((s) => ({ ...s, enabled: false, status: 'error', error: realErr }));
    setSystemNotice(`HTTP bind failed: ${realErr}`);
    setNeedsRestart(false);
    addLog('HTTP', 'error', realErr);
  };

  return (
    <div className="mx-auto grid max-w-[1440px] grid-cols-1 gap-8 px-4 py-8 sm:px-6 lg:grid-cols-12 lg:items-start lg:px-8">
      {/* Left Column: Background Survivability Simulation Controls */}
      <div className="flex flex-col gap-6 lg:col-span-5">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#0F172A] text-balance sm:text-3xl">
            Every Proxy-style Android server, hardened for background survival.
          </h1>
          <p className="mt-2.5 text-sm leading-relaxed text-[#475569]">
            Test how the Kotlin and XML Material Components app handles Android 15{' '}
            <code className="font-mono text-xs">specialUse</code> foreground rules, runtime
            notification permission, battery optimisation, OEM killer setup, network rebinding, and
            honest restart states.
          </p>
        </div>

        {/* Android Lifecycle & Permission Simulator */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">OS &amp; Survivability Controls</h2>
            <span className="text-xs text-[#64748B]">Preview</span>
          </div>

          <div className="mt-3 divide-y divide-[#F1F5F9]">
            <ToggleRow
              label="POST_NOTIFICATIONS granted"
              hint="Required on Android 13+ before starting"
              checked={notifGranted}
              onToggle={() => setNotifGranted((v) => !v)}
            />
            <ToggleRow
              label="Battery optimisation exempt"
              hint="Hides warning card when ignoring Doze"
              checked={batteryExempt}
              onToggle={() => setBatteryExempt((v) => !v)}
            />
            <ToggleRow
              label="OEM settings intent resolves"
              hint="Shows/hides Open OEM Settings button"
              checked={oemIntentResolves}
              onToggle={() => setOemIntentResolves((v) => !v)}
            />
            <ToggleRow
              label="Local network permissions granted"
              hint="ACCESS_LOCAL_NETWORK / NEARBY_WIFI_DEVICES"
              checked={localNetGranted}
              onToggle={() => {
                setLocalNetGranted((v) => {
                  const next = !v;
                  if (next) setLocalNetBindError(null);
                  return next;
                });
              }}
            />
            <ToggleRow
              label="Xiaomi / Redmi / POCO device"
              hint="Shows Autostart step under Battery item"
              checked={isXiaomiDevice}
              onToggle={() => setIsXiaomiDevice((v) => !v)}
            />
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                setShowSetupPagePreview(false);
                setShowOemScreen(false);
                setShowChecklistScreen((v) => !v);
              }}
              className="min-h-[34px] rounded-md border border-[#2563EB] bg-[#EFF6FF] px-3 text-xs font-medium text-[#2563EB] hover:bg-[#DBEAFE] cursor-pointer"
            >
              {showChecklistScreen ? 'Close checklist' : `Setup checklist (${checklistReadyCount}/4)`}
            </button>
            <button
              type="button"
              onClick={triggerSimulatedLocalNetBlock}
              className="min-h-[34px] rounded-md border border-[#E2E8F0] px-3 text-xs font-medium text-[#B91C1C] hover:bg-[#FEF2F2] cursor-pointer"
            >
              Simulate 0.0.0.0 block
            </button>
            <button
              type="button"
              onClick={() => {
                setShowSetupPagePreview(false);
                setShowChecklistScreen(false);
                setShowOemScreen((v) => !v);
              }}
              className="min-h-[34px] rounded-md border border-[#E2E8F0] px-3 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
            >
              {showOemScreen ? 'Close OEM screen' : 'OEM guide'}
            </button>
            <button
              type="button"
              onClick={simulateOsKill}
              disabled={!anyRunning}
              className="min-h-[34px] rounded-md border border-[#E2E8F0] px-3 text-xs font-medium text-[#B45309] hover:bg-[#FFFBEB] disabled:opacity-50 cursor-pointer"
            >
              Simulate OS kill
            </button>
            <button
              type="button"
              onClick={simulateStickyRestart}
              className="min-h-[34px] rounded-md border border-[#E2E8F0] px-3 text-xs font-medium text-[#2563EB] hover:bg-[#EFF6FF] cursor-pointer"
            >
              Simulate START_STICKY
            </button>
          </div>
        </div>

        {/* Simulated Phone Network */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Simulated Phone Network</h2>
            <span className="text-xs text-[#64748B]">Triggers rebind</span>
          </div>

          <div className="mt-3 divide-y divide-[#F1F5F9]">
            {interfaces.map((iface) => (
              <div key={iface.id} className="flex min-h-[44px] items-center justify-between py-2">
                <div className="flex items-center gap-3">
                  {iface.kind === 'vpn' ? (
                    <Shield className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                  ) : iface.kind === 'hotspot' ? (
                    <Router className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                  ) : iface.kind === 'wifi' ? (
                    <Wifi className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                  ) : (
                    <Smartphone className="h-4 w-4 text-[#475569]" aria-hidden="true" />
                  )}
                  <div>
                    <div className="text-sm font-medium text-[#0F172A]">
                      {KIND_LABELS[iface.kind]}
                    </div>
                    <div className="font-mono text-xs tabular-nums text-[#64748B]">
                      {iface.name} · {iface.ip}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  role="switch"
                  aria-checked={iface.active}
                  aria-label={`Toggle ${KIND_LABELS[iface.kind]} interface`}
                  onClick={() => toggleInterface(iface.id)}
                  className={`relative h-6 w-11 rounded-full transition-colors cursor-pointer ${
                    iface.active ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
                  }`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
                      iface.active ? 'translate-x-5' : 'translate-x-0'
                    }`}
                  />
                </button>
              </div>
            ))}
          </div>
        </div>

        {/* Brand Identity & Launcher Icons Preview */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">App Identity &amp; Icons</h2>
            <span className="font-mono text-[11px] text-[#64748B]">#00C5D8 · #4338CA</span>
          </div>

          <div className="mt-3.5 grid grid-cols-4 gap-3 text-center">
            <div className="flex flex-col items-center gap-1.5">
              <img
                src="/assets/brand/mipmap-xxxhdpi/ic_launcher.png"
                alt="Adaptive launcher icon"
                className="h-12 w-12 rounded-xl shadow-xs"
              />
              <span className="text-[10px] text-[#475569]">Adaptive</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <img
                src="/assets/brand/mipmap-xxxhdpi/ic_launcher_round.png"
                alt="Round launcher icon"
                className="h-12 w-12 rounded-full shadow-xs"
              />
              <span className="text-[10px] text-[#475569]">Round</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#334155]">
                <img
                  src="/assets/brand/drawable-nodpi/ic_launcher_monochrome.png"
                  alt="Monochrome themed icon"
                  className="h-11 w-11 object-contain"
                />
              </div>
              <span className="text-[10px] text-[#475569]">Themed</span>
            </div>
            <div className="flex flex-col items-center gap-1.5">
              <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#00C5D8]">
                <img
                  src="/assets/brand/drawable-nodpi/ic_splash_logo.png"
                  alt="SplashScreen centered mark"
                  className="h-10 w-10 object-contain"
                />
              </div>
              <span className="text-[10px] text-[#475569]">Splash</span>
            </div>
          </div>

          <div className="mt-3.5 flex items-center justify-between border-t border-[#F1F5F9] pt-3 text-[11px] text-[#475569]">
            <div className="flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5 rounded border border-[#E2E8F0] bg-[#00C5D8]" />
              <span className="font-mono">#00C5D8</span>
              <span className="text-[#94A3B8]">Primary</span>
            </div>
            <div className="flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5 rounded border border-[#E2E8F0] bg-[#4338CA]" />
              <span className="font-mono">#4338CA</span>
              <span className="text-[#94A3B8]">Accent</span>
            </div>
          </div>
        </div>

        {/* Ongoing Foreground Notification Preview */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#0F172A]">Foreground Notification</h2>
            <span className="text-xs text-[#64748B]">specialUse · ongoing</span>
          </div>

          {anyRunning ? (
            <div className="mt-3 rounded-lg border border-[#E2E8F0] bg-[#F7F8FA] p-3.5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-start gap-2.5 min-w-0">
                  <img
                    src="/assets/brand/drawable-nodpi/ic_notification_large.png"
                    alt="Notification large icon"
                    className="mt-0.5 h-8 w-8 rounded-full shrink-0"
                  />
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 text-xs font-medium text-[#0F172A]">
                      <span className="inline-flex h-3.5 w-3.5 items-center justify-center rounded-sm bg-[#00C5D8]">
                        <img
                          src="/assets/brand/drawable-xxxhdpi/ic_stat_proxy.png"
                          alt="Small icon"
                          className="h-2.5 w-2.5 object-contain"
                        />
                      </span>
                      <span className="truncate">{config.appName || 'ProxyRelay'} is running</span>
                    </div>
                    <div className="mt-0.5 font-mono text-xs tabular-nums text-[#475569]">
                      {primaryIp} · {activePortsLabel}
                    </div>
                    <div className="mt-1 text-[11px] text-[#64748B]">
                      PARTIAL_WAKE_LOCK: Held · Outbound: {hasVpn ? 'tun0 (VPN)' : 'direct'}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={stopAllFromNotification}
                  className="min-h-[32px] rounded-md border border-[#CBD5E1] bg-white px-3 text-xs font-medium text-[#B91C1C] transition-colors hover:bg-[#FEF2F2] cursor-pointer whitespace-nowrap shrink-0"
                >
                  Stop
                </button>
              </div>
            </div>
          ) : (
            <p className="mt-2.5 text-xs text-[#64748B]">
              Service stopped. Notification cancelled and PARTIAL_WAKE_LOCK released.
            </p>
          )}
        </div>

        {/* Live PAC Preview */}
        <div className="rounded-xl border border-[#E2E8F0] bg-white p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-[#0F172A]">Generated proxy.pac</h2>
              <p className="mt-0.5 font-mono text-[11px] text-[#64748B]">
                http://{primaryIp}:{pacSrv.port}/proxy.pac
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('pac-script', pacPreview)}
              className="inline-flex min-h-[32px] items-center gap-1.5 rounded-md border border-[#E2E8F0] px-2.5 text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
            >
              {copiedKey === 'pac-script' ? (
                <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
              ) : (
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              <span>{copiedKey === 'pac-script' ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
          <pre className="thin-scroll mt-3 overflow-x-auto rounded-lg bg-[#0F172A] p-3 font-mono text-[11px] leading-relaxed text-[#E2E8F0]">
            {pacPreview}
          </pre>
        </div>
      </div>

      {/* Right Column: Interactive Android Device Frame */}
      <div className="flex justify-center lg:col-span-7">
        <div className="w-full max-w-[420px] rounded-[2.25rem] border-[6px] border-[#0F172A] bg-[#F7F8FA] p-0.5 shadow-xl shadow-slate-900/10">
          <div className="overflow-hidden rounded-[1.85rem] bg-[#F7F8FA]">
            {/* Status Bar */}
            <div className="flex items-center justify-between bg-white px-5 pt-2.5 pb-1 text-[11px] font-medium tabular-nums text-[#0F172A]">
              <span>10:54</span>
              <span className="h-2.5 w-16 rounded-full bg-[#0F172A]" aria-hidden="true" />
              <span>{hasVpn ? 'VPN · Wi-Fi' : 'Wi-Fi'}</span>
            </div>

            {showSetupPagePreview ? (
              /* Preview of served http://IP:pacPort/setup HTML page */
              <div className="phone-scroll max-h-[736px] overflow-y-auto p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate font-mono text-[10px] text-[#64748B]">
                      http://{primaryIp}:{pacSrv.port}/setup
                    </div>
                    <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                      {config.appName || 'ProxyRelay'} Client Setup
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowSetupPagePreview(false)}
                    className="text-xs font-medium text-[#2563EB] cursor-pointer shrink-0"
                  >
                    Back
                  </button>
                </div>
                <p className="text-xs text-[#475569]">
                  Configure this device using either option below.
                </p>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2">
                  <div className="text-xs font-semibold text-[#0F172A]">
                    1. Automatic (PAC script)
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg bg-[#F1F5F9] px-2.5 py-2 font-mono text-[11px] tabular-nums text-[#0F172A]">
                      http://{primaryIp}:{pacSrv.port}/proxy.pac
                    </code>
                    <button
                      type="button"
                      onClick={() =>
                        handleCopy('setup-pac', `http://${primaryIp}:${pacSrv.port}/proxy.pac`)
                      }
                      className="h-8 rounded-lg bg-[#2563EB] px-3 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer shrink-0"
                    >
                      {copiedKey === 'setup-pac' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[11px] text-[#475569]">
                    On Windows: Settings, Network &amp; Internet, Proxy, Use setup script.
                  </p>
                </div>

                <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2.5">
                  <div className="text-xs font-semibold text-[#0F172A]">
                    2. Manual (IP and port)
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div className="rounded-lg bg-[#F1F5F9] px-2.5 py-2">
                      <div className="text-[10px] text-[#64748B]">IP address</div>
                      <div className="font-mono text-xs tabular-nums text-[#0F172A]">
                        {primaryIp}
                      </div>
                    </div>
                    <div className="rounded-lg bg-[#F1F5F9] px-2.5 py-2">
                      <div className="text-[10px] text-[#64748B]">HTTP port</div>
                      <div className="font-mono text-xs tabular-nums text-[#0F172A]">
                        {httpSrv.port}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <code className="min-w-0 flex-1 truncate rounded-lg bg-[#F1F5F9] px-2.5 py-2 font-mono text-[11px] tabular-nums text-[#0F172A]">
                      {primaryIp}:{httpSrv.port}
                    </code>
                    <button
                      type="button"
                      onClick={() => handleCopy('setup-manual', `${primaryIp}:${httpSrv.port}`)}
                      className="h-8 rounded-lg bg-[#2563EB] px-3 text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer shrink-0"
                    >
                      {copiedKey === 'setup-manual' ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                  <p className="text-[11px] font-mono tabular-nums text-[#475569]">
                    SOCKS5/4 port: {socksSrv.port}
                  </p>
                </div>
              </div>
            ) : showChecklistScreen ? (
              /* Live Green / Red 4-Item Setup Checklist Screen */
              <div className="phone-scroll max-h-[736px] overflow-y-auto p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                    Setup Checklist
                  </h2>
                  <button
                    type="button"
                    onClick={() => setShowChecklistScreen(false)}
                    className="text-xs font-medium text-[#2563EB] cursor-pointer"
                  >
                    Back
                  </button>
                </div>
                <p className="text-xs text-[#475569]">
                  {checklistReadyCount} of 4 checks ready. Fix any blocked item so hotspot devices
                  stay connected.
                </p>

                {/* 1. Battery */}
                <ChecklistCard
                  title="1. Battery (Unrestricted)"
                  ready={batteryExempt}
                  detail={
                    (batteryExempt
                      ? 'Battery optimisation is set to Unrestricted for this app.'
                      : "Open this app's battery settings and select Unrestricted.") +
                    (isXiaomiDevice
                      ? ' Xiaomi / Redmi / POCO: also enable Autostart and lock in Recents.'
                      : '')
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      setBatteryExempt(true);
                      addLog('SVC', 'info', 'Opened battery settings — Unrestricted granted');
                    }}
                    className="h-8 w-full rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    {batteryExempt ? 'Review battery settings' : 'Open battery settings'}
                  </button>
                  {isXiaomiDevice && oemIntentResolves && (
                    <button
                      type="button"
                      onClick={() => addLog('SVC', 'info', 'Opened Xiaomi Autostart settings')}
                      className="h-8 w-full rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                    >
                      Open device background settings
                    </button>
                  )}
                </ChecklistCard>

                {/* 2. Notifications */}
                <ChecklistCard
                  title="2. Notifications"
                  ready={notifGranted}
                  detail={
                    notifGranted
                      ? 'POST_NOTIFICATIONS is allowed — persistent status notification is active.'
                      : 'Notifications are off. Android kills foreground proxy services when notifications are blocked.'
                  }
                >
                  <button
                    type="button"
                    onClick={() => {
                      setNotifGranted(true);
                      addLog('SVC', 'info', 'POST_NOTIFICATIONS granted');
                    }}
                    className="h-8 w-full rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    {notifGranted ? 'Open notification settings' : 'Allow notifications'}
                  </button>
                </ChecklistCard>

                {/* 3. Local network permissions (Android 14+) */}
                <ChecklistCard
                  title="3. Local network permissions"
                  ready={localNetReady}
                  detail={
                    localNetBindError
                      ? `Binding to 0.0.0.0 was blocked: ${localNetBindError}`
                      : localNetGranted
                        ? 'ACCESS_LOCAL_NETWORK, USE_LOOPBACK_INTERFACE, and NEARBY_WIFI_DEVICES are ready.'
                        : 'Missing ACCESS_LOCAL_NETWORK / USE_LOOPBACK_INTERFACE / NEARBY_WIFI_DEVICES. Binding to 0.0.0.0 may be blocked.'
                  }
                >
                  {!localNetReady && (
                    <button
                      type="button"
                      onClick={() => {
                        setLocalNetGranted(true);
                        setLocalNetBindError(null);
                        setSystemNotice(null);
                        addLog('NET', 'info', 'Local network permissions granted');
                      }}
                      className="h-8 w-full rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                    >
                      Grant local network permissions
                    </button>
                  )}
                </ChecklistCard>

                {/* 4. VPN LAN access */}
                <ChecklistCard
                  title="4. VPN LAN / local network access"
                  ready={vpnLanConfirmed}
                  detail={`${
                    hasVpn ? 'Active VPN detected. ' : 'No active VPN detected. '
                  }Your VPN app must allow local network / LAN traffic, otherwise devices on the hotspot cannot reach the phone at all.`}
                >
                  <div className="flex items-center justify-between gap-2 pt-0.5">
                    <span className="text-[11px] text-[#0F172A]">
                      I allowed LAN traffic in my VPN app
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={vpnLanConfirmed}
                      onClick={() => setVpnLanConfirmed((v) => !v)}
                      className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer shrink-0 ${
                        vpnLanConfirmed ? 'bg-[#15803D]' : 'bg-[#CBD5E1]'
                      }`}
                    >
                      <span
                        className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                          vpnLanConfirmed ? 'translate-x-4' : 'translate-x-0'
                        }`}
                      />
                    </button>
                  </div>
                </ChecklistCard>
              </div>
            ) : showOemScreen ? (
              /* First-run OEM Killer Setup Screen */
              <div className="phone-scroll max-h-[736px] overflow-y-auto p-4 space-y-3">
                <h2 className="font-display text-lg font-semibold text-[#0F172A]">
                  Keep Proxy Alive in Background
                </h2>
                <p className="text-xs leading-relaxed text-[#475569]">
                  Detected device: Xiaomi / Redmi / POCO (HyperOS / MIUI). Enable Autostart and set
                  battery saver to No restrictions so Android does not kill the proxy.
                </p>

                {oemIntentResolves && (
                  <button
                    type="button"
                    onClick={() => addLog('SVC', 'info', 'Opened OEM Autostart settings intent')}
                    className="h-9 w-full rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                  >
                    Open device background settings
                  </button>
                )}

                <OemCard
                  title="1. Xiaomi / Redmi / POCO (HyperOS & MIUI)"
                  steps="Settings → Apps → Background autostart → ON. Then Manage apps → Battery saver → No restrictions. Lock app in Recents."
                />
                <OemCard
                  title="2. Samsung (One UI)"
                  steps="Settings → Apps → Battery → Unrestricted. Add to Device care → Never auto sleeping apps."
                />
                <OemCard
                  title="3. Huawei (EMUI)"
                  steps="Settings → Battery → App launch → disable Manage automatically; turn ON Auto-launch, Secondary launch, and Run in background."
                />
                <OemCard
                  title="4. Oppo (ColorOS)"
                  steps="Settings → Apps → App management → Battery usage → enable Allow background activity and Allow auto-launch."
                />
                <OemCard
                  title="5. Vivo (Funtouch / OriginOS)"
                  steps="Settings → Battery → Background power consumption → Unrestricted. Enable Autostart in iManager."
                />

                <button
                  type="button"
                  onClick={() => setShowOemScreen(false)}
                  className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Continue to app
                </button>
              </div>
            ) : (
              <>
                {/* MaterialToolbar */}
                <div className="bg-white px-4 pt-2 pb-1">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <img
                        src="/assets/brand/drawable-nodpi/ic_brand_mark.png"
                        alt="ProxyRelay mark"
                        className="h-6 w-6 rounded-md object-contain"
                      />
                      <span className="font-display text-lg font-semibold text-[#0F172A]">
                        {config.appName || 'ProxyRelay'}
                      </span>
                    </div>
                    <span className="text-[11px] text-[#64748B]">
                      {anyRunning ? 'Active' : 'Stopped'}
                    </span>
                  </div>
                </div>

                {/* Server | Client Tabs */}
                <div className="grid grid-cols-2 border-b border-[#E2E8F0] bg-white">
                  <button
                    type="button"
                    onClick={() => setPhoneTab('server')}
                    className={`relative py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      phoneTab === 'server' ? 'text-[#4338CA]' : 'text-[#475569]'
                    }`}
                  >
                    Server
                    {phoneTab === 'server' && (
                      <span className="absolute right-8 bottom-0 left-8 h-[2.5px] rounded-t bg-[#4338CA]" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhoneTab('client')}
                    className={`relative py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                      phoneTab === 'client' ? 'text-[#4338CA]' : 'text-[#475569]'
                    }`}
                  >
                    Client
                    {phoneTab === 'client' && (
                      <span className="absolute right-8 bottom-0 left-8 h-[2.5px] rounded-t bg-[#4338CA]" />
                    )}
                  </button>
                </div>

                {/* Fragment Scroll Body */}
                <div className="phone-scroll max-h-[680px] overflow-y-auto p-3.5 space-y-3">
                  {phoneTab === 'server' ? (
                    <>
                      {/* Setup Checklist Quick Entry */}
                      <div className="flex items-center justify-between gap-2 rounded-xl border border-[#E2E8F0] bg-white p-3">
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-[#0F172A]">Setup Checklist</div>
                          <div
                            className={`text-[11px] font-medium ${
                              checklistReadyCount === 4 ? 'text-[#15803D]' : 'text-[#B91C1C]'
                            }`}
                          >
                            {checklistReadyCount}/4 checks ready
                            {checklistReadyCount < 4 ? ' · tap to fix' : ''}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowChecklistScreen(true)}
                          className="h-8 rounded-lg border border-[#CBD5E1] px-2.5 text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap shrink-0"
                        >
                          Open
                        </button>
                      </div>

                      {/* Honest System Kill / Restart / Real Bind Error Notice Banner */}
                      {systemNotice && (
                        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
                          <div className="text-xs font-medium text-[#B45309]">{systemNotice}</div>
                          {needsRestart && (
                            <button
                              type="button"
                              onClick={simulateStickyRestart}
                              className="mt-2 text-xs font-medium text-[#2563EB] cursor-pointer"
                            >
                              Restart saved servers
                            </button>
                          )}
                        </div>
                      )}

                      {/* Conditional Battery Optimisation Card */}
                      {!batteryExempt && (
                        <div className="rounded-xl border border-[#FDE68A] bg-[#FFFBEB] p-3.5">
                          <div className="text-xs font-semibold text-[#0F172A]">
                            Battery optimisation is active
                          </div>
                          <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">
                            Android Doze can suspend sockets when the screen turns off. Exempt{' '}
                            {config.appName || 'ProxyRelay'} so connections stay alive.
                          </p>
                          <button
                            type="button"
                            onClick={() => {
                              setBatteryExempt(true);
                              addLog('SVC', 'info', 'Battery optimisation exemption granted');
                            }}
                            className="mt-2.5 h-8 w-full rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                          >
                            Disable battery optimisation
                          </button>
                        </div>
                      )}

                      {/* Server Cards — tap card to open Edit Sheet */}
                      <ServerCard
                        title="HTTP / HTTPS Proxy"
                        endpoint={`${httpSrv.bindIp}:${httpSrv.port}`}
                        state={httpSrv}
                        traffic={httpTraffic}
                        showAuth
                        onEdit={() => openEditSheet('HTTP')}
                        onToggle={(checked) => validateAndToggle('HTTP', checked)}
                        onPortChange={(port) => setHttpSrv((s) => ({ ...s, port, error: null }))}
                        onAuthToggle={(authEnabled) =>
                          setHttpSrv((s) => ({ ...s, authEnabled, error: null }))
                        }
                        onUserChange={(username) => setHttpSrv((s) => ({ ...s, username }))}
                        onPassChange={(password) => setHttpSrv((s) => ({ ...s, password }))}
                      />

                      <ServerCard
                        title="SOCKS5 / SOCKS4 Proxy"
                        endpoint={`${socksSrv.bindIp}:${socksSrv.port}`}
                        state={socksSrv}
                        traffic={socksTraffic}
                        showAuth
                        onEdit={() => openEditSheet('SOCKS')}
                        onToggle={(checked) => validateAndToggle('SOCKS', checked)}
                        onPortChange={(port) => setSocksSrv((s) => ({ ...s, port, error: null }))}
                        onAuthToggle={(authEnabled) =>
                          setSocksSrv((s) => ({ ...s, authEnabled, error: null }))
                        }
                        onUserChange={(username) => setSocksSrv((s) => ({ ...s, username }))}
                        onPassChange={(password) => setSocksSrv((s) => ({ ...s, password }))}
                      />

                      <ServerCard
                        title="PAC Auto-Config Server"
                        endpoint={`${pacSrv.bindIp}:${pacSrv.port}/proxy.pac`}
                        state={pacSrv}
                        traffic={pacTraffic}
                        showAuth={false}
                        onEdit={() => openEditSheet('PAC')}
                        onToggle={(checked) => validateAndToggle('PAC', checked)}
                        onPortChange={(port) => setPacSrv((s) => ({ ...s, port, error: null }))}
                      />

                      {/* Background Reliability Card */}
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 space-y-2.5">
                        <div className="text-[11px] font-mono text-[#475569]">
                          PARTIAL_WAKE_LOCK: {anyRunning ? 'Held' : 'Released'}
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs text-[#0F172A]">
                            Restart servers on device boot
                          </span>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={startOnBoot}
                            onClick={() => {
                              setStartOnBoot((v) => !v);
                              addLog(
                                'SVC',
                                'info',
                                `Start on boot ${startOnBoot ? 'disabled' : 'enabled'}`
                              );
                            }}
                            className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer shrink-0 ${
                              startOnBoot ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
                            }`}
                          >
                            <span
                              className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                                startOnBoot ? 'translate-x-4' : 'translate-x-0'
                              }`}
                            />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => setShowOemScreen(true)}
                          className="h-8 w-full rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
                        >
                          Background &amp; Autostart guide
                        </button>
                      </div>

                      {/* Proxy Details */}
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <h3 className="text-xs font-semibold text-[#0F172A]">Proxy Details</h3>
                        <div className="mt-2 space-y-1 font-mono text-[11px] tabular-nums text-[#475569]">
                          <div>
                            HTTP: {primaryIp}:{httpSrv.port} · Auth:{' '}
                            {httpSrv.authEnabled ? `ON (${httpSrv.username || 'unset'})` : 'OFF'}
                          </div>
                          <div>
                            SOCKS: {primaryIp}:{socksSrv.port} · Auth:{' '}
                            {socksSrv.authEnabled ? `ON (${socksSrv.username || 'unset'})` : 'OFF'}
                          </div>
                          <div>
                            PAC: http://{primaryIp}:{pacSrv.port}/proxy.pac
                          </div>
                        </div>
                      </div>

                      {/* Egress Path Card */}
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <h3 className="text-xs font-semibold text-[#0F172A]">Egress Path</h3>
                        <div dir="ltr" className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
                          <div className={hasVpn ? 'text-[#15803D]' : 'text-[#B45309]'}>
                            Outbound socket: {egressIface.name} ({egressIface.ip}) ·{' '}
                            {hasVpn ? 'VPN tunnel' : 'Direct (no VPN)'}
                          </div>
                          <div className="text-[#475569]">
                            Public IP:{' '}
                            {egressPublicIp ? egressPublicIp : 'Not measured yet (run self-test)'}
                          </div>
                        </div>
                        <p className="mt-1.5 text-[10px] leading-relaxed text-[#64748B]">
                          Outbound sockets use default UID routing (no bindSocket, no
                          VpnService.protect).
                        </p>
                      </div>

                      {/* Built-in 3-Step Self-Test Card */}
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <div className="flex items-center justify-between gap-2">
                          <h3 className="text-xs font-semibold text-[#0F172A]">
                            Built-in Self-Test
                          </h3>
                          <button
                            type="button"
                            onClick={runBuiltInSelfTest}
                            disabled={selfTestRunning}
                            className="h-7 rounded-md border border-[#CBD5E1] bg-white px-2.5 text-[11px] font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 cursor-pointer shrink-0"
                          >
                            {selfTestRunning ? 'Running...' : 'Run self-test'}
                          </button>
                        </div>
                        <div
                          dir="ltr"
                          className="mt-2 space-y-1 font-mono text-[10px] leading-relaxed tabular-nums"
                        >
                          {[
                            '1. TCP listener: Not run',
                            '2. HTTP via proxy: Not run',
                            '3. Public IP via proxy: Not run',
                          ].map((fallback, idx) => {
                            const step = selfTestSteps[idx];
                            if (!step) {
                              return (
                                <div key={idx} className="text-[#64748B]">
                                  {selfTestRunning ? `${idx + 1}. Testing...` : fallback}
                                </div>
                              );
                            }
                            return (
                              <div
                                key={idx}
                                className={step.passed ? 'text-[#15803D]' : 'text-[#B91C1C]'}
                              >
                                {step.passed ? 'PASS' : 'FAIL'} · {step.name} ({step.latencyMs} ms)
                                {' — '}
                                {step.detail}
                              </div>
                            );
                          })}
                        </div>
                        <p className="mt-2 text-[10px] leading-relaxed text-[#475569]">
                          {selfTestSummary
                            ? `${selfTestSummary}${selfTestCompletedAt ? ` [${selfTestCompletedAt}]` : ''}`
                            : 'Runs on this phone to isolate listener, tunnel, or client faults.'}
                        </p>
                      </div>

                      {/* IP Addresses */}
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold text-[#0F172A]">IP Addresses</h3>
                          <button
                            type="button"
                            onClick={() =>
                              addLog('NET', 'info', `Refreshed ${activeIfaces.length} IPv4 interface(s)`)
                            }
                            className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] cursor-pointer"
                          >
                            <RefreshCw className="h-3 w-3" aria-hidden="true" />
                            <span>Refresh</span>
                          </button>
                        </div>
                        {activeIfaces.length === 0 ? (
                          <p className="mt-2 text-xs text-[#64748B]">
                            No active non-loopback IPv4 addresses.
                          </p>
                        ) : (
                          <div className="mt-2 divide-y divide-[#F1F5F9]">
                            {activeIfaces.map((iface) => (
                              <div key={iface.id} className="flex items-center justify-between py-1.5">
                                <div>
                                  <div className="font-mono text-xs tabular-nums text-[#0F172A]">
                                    {iface.ip}
                                  </div>
                                  <div className="text-[10px] text-[#64748B]">
                                    {iface.name} · {KIND_LABELS[iface.kind]}
                                  </div>
                                </div>
                                <button
                                  type="button"
                                  onClick={() => handleCopy(`ip-${iface.id}`, iface.ip)}
                                  className="text-[11px] font-medium text-[#2563EB] cursor-pointer"
                                >
                                  {copiedKey === `ip-${iface.id}` ? 'Copied' : 'Copy'}
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Client Setup: Automatic (PAC + QR + /setup) vs Manual (IP & Port) */}
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <h3 className="text-xs font-semibold text-[#0F172A]">Client Setup</h3>

                        <div className="mt-2.5 grid grid-cols-2 gap-1 rounded-lg bg-[#F1F5F9] p-1">
                          {(['automatic', 'manual'] as const).map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              onClick={() => setSetupMode(mode)}
                              className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                setupMode === mode
                                  ? 'bg-white text-[#2563EB] shadow-sm'
                                  : 'text-[#475569]'
                              }`}
                            >
                              {mode === 'automatic' ? 'Automatic' : 'Manual'}
                            </button>
                          ))}
                        </div>

                        {setupMode === 'automatic' ? (
                          <div className="mt-2.5 space-y-2.5">
                            <p className="text-[11px] leading-relaxed text-[#475569]">
                              On Windows: Settings, Network &amp; Internet, Proxy, Use setup script.
                            </p>

                            {shareableIfaces.length === 0 ? (
                              <p className="text-xs text-[#64748B]">
                                Enable Wi-Fi or Hotspot to generate PAC URLs.
                              </p>
                            ) : (
                              <div className="divide-y divide-[#F1F5F9]">
                                {shareableIfaces.map((iface) => {
                                  const url = `http://${iface.ip}:${pacSrv.port}/proxy.pac`;
                                  return (
                                    <div
                                      key={`pac-${iface.id}`}
                                      className="flex items-center justify-between gap-2 py-1.5"
                                    >
                                      <div className="min-w-0">
                                        <div className="truncate font-mono text-[11px] tabular-nums text-[#0F172A]">
                                          {url}
                                        </div>
                                        <div className="text-[10px] text-[#64748B]">
                                          {iface.name} · routes to HTTP :{httpSrv.port}
                                        </div>
                                      </div>
                                      <div className="flex items-center gap-2 shrink-0">
                                        <button
                                          type="button"
                                          onClick={() => handleCopy(`pac-${iface.id}`, url)}
                                          className="text-[11px] font-medium text-[#2563EB] cursor-pointer"
                                        >
                                          {copiedKey === `pac-${iface.id}` ? 'Copied' : 'Copy'}
                                        </button>
                                        <button
                                          type="button"
                                          onClick={() =>
                                            openQrModal(
                                              'PAC Auto-Config QR',
                                              url,
                                              'On Windows: Settings, Network & Internet, Proxy, Use setup script.'
                                            )
                                          }
                                          aria-label={`Show QR code for ${url}`}
                                          className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0F172A] hover:text-[#2563EB] cursor-pointer"
                                        >
                                          <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                                          <span>QR</span>
                                        </button>
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}

                            <div className="border-t border-[#F1F5F9] pt-2.5">
                              <div className="text-[10px] text-[#64748B]">
                                Or open the browser setup page on another device:
                              </div>
                              <div className="mt-1 flex items-center justify-between gap-2">
                                <span className="min-w-0 truncate font-mono text-[11px] tabular-nums text-[#0F172A]">
                                  http://{primaryIp}:{pacSrv.port}/setup
                                </span>
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleCopy(
                                        'setup-page-url',
                                        `http://${primaryIp}:${pacSrv.port}/setup`
                                      )
                                    }
                                    className="text-[11px] font-medium text-[#2563EB] cursor-pointer"
                                  >
                                    {copiedKey === 'setup-page-url' ? 'Copied' : 'Copy'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      openQrModal(
                                        'Setup Page QR',
                                        `http://${primaryIp}:${pacSrv.port}/setup`,
                                        'Scan on another device to open both Automatic and Manual setup options.'
                                      )
                                    }
                                    className="inline-flex items-center gap-0.5 text-[11px] font-medium text-[#0F172A] hover:text-[#2563EB] cursor-pointer"
                                  >
                                    <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                                    <span>QR</span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setShowSetupPagePreview(true)}
                                    className="text-[11px] font-medium text-[#475569] hover:text-[#0F172A] cursor-pointer"
                                  >
                                    Preview
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : (
                          <div className="mt-2.5 space-y-2">
                            <p className="text-[11px] leading-relaxed text-[#475569]">
                              Type the IP and port into your other device&rsquo;s manual proxy settings.
                            </p>
                            {shareableIfaces.length === 0 ? (
                              <p className="text-xs text-[#64748B]">
                                Enable Wi-Fi or Hotspot to see manual proxy addresses.
                              </p>
                            ) : (
                              <div className="divide-y divide-[#F1F5F9]">
                                {shareableIfaces.map((iface) => {
                                  const endpoint = `${iface.ip}:${httpSrv.port}`;
                                  return (
                                    <div
                                      key={`manual-${iface.id}`}
                                      className="flex items-center justify-between gap-2 py-1.5"
                                    >
                                      <div className="min-w-0">
                                        <div className="font-mono text-xs tabular-nums text-[#0F172A]">
                                          {endpoint}
                                        </div>
                                        <div className="text-[10px] font-mono tabular-nums text-[#64748B]">
                                          {iface.name} · IP {iface.ip} · HTTP {httpSrv.port} · SOCKS {socksSrv.port}
                                        </div>
                                      </div>
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(`manual-${iface.id}`, endpoint)}
                                        className="text-[11px] font-medium text-[#2563EB] shrink-0 cursor-pointer"
                                      >
                                        {copiedKey === `manual-${iface.id}` ? 'Copied' : 'Copy'}
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                      </div>

                      {/* Live Traffic & Sparkline */}
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <h3 className="text-xs font-semibold text-[#0F172A]">Live Traffic</h3>
                        <div dir="ltr" className="mt-2 space-y-1 font-mono text-[11px] tabular-nums">
                          <div className="text-[#2563EB]">
                            Sent cur {formatBytes(currentSample.sentBps)}/s · max {formatBytes(maxSent)}/s · total {formatBytes(totalSent)}
                          </div>
                          <div className="text-[#0F766E]">
                            Recv cur {formatBytes(currentSample.recvBps)}/s · max {formatBytes(maxRecv)}/s · total {formatBytes(totalRecv)}
                          </div>
                        </div>
                        <div
                          dir="ltr"
                          className="mt-2.5 rounded-lg bg-[#F1F5F9] px-2.5 py-2 font-mono text-[10px] leading-relaxed tabular-nums text-[#334155]"
                        >
                          <div>
                            HTTP&nbsp;&nbsp;in {formatBytes(httpTraffic.inBps)}/s · out {formatBytes(httpTraffic.outBps)}/s
                          </div>
                          <div>
                            SOCKS in {formatBytes(socksTraffic.inBps)}/s · out {formatBytes(socksTraffic.outBps)}/s
                          </div>
                          <div>
                            PAC&nbsp;&nbsp;&nbsp;in {formatBytes(pacTraffic.inBps)}/s · out {formatBytes(pacTraffic.outBps)}/s
                          </div>
                        </div>
                        <div className="mt-2.5 rounded-lg bg-[#F1F5F9] px-2.5 py-2">
                          <div className="text-[11px] font-semibold text-[#0F172A]">
                            Hotspot &amp; VPN Speed Tip
                          </div>
                          <p className="mt-0.5 text-[10px] leading-relaxed text-[#475569]">
                            On a hotspot, 5 GHz gives far more throughput than 2.4 GHz. If speeds
                            are still low, the VPN tunnel itself is often the real bottleneck.
                          </p>
                        </div>
                        <div className="mt-2.5">
                          <SparklineSvg samples={samples} />
                        </div>
                        <div
                          dir="ltr"
                          className="mt-2.5 border-t border-[#F1F5F9] pt-2 text-[11px] font-mono tabular-nums text-[#475569]"
                        >
                          Connections · Active: {activeConns} · Recent: {recentConns}
                        </div>
                      </div>

                      {/* Session Log */}
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold text-[#0F172A]">Session Log</h3>
                          <div className="flex items-center gap-3">
                            <button
                              type="button"
                              onClick={() =>
                                handleCopy(
                                  'session-log',
                                  logs
                                    .map((l) => `[${l.timestamp}] [${l.tag}/${l.level}] ${l.message}`)
                                    .join('\n')
                                )
                              }
                              className="text-[11px] font-medium text-[#2563EB] cursor-pointer"
                            >
                              {copiedKey === 'session-log' ? 'Copied' : 'Copy'}
                            </button>
                            <button
                              type="button"
                              onClick={() => setLogs([])}
                              className="inline-flex items-center gap-1 text-[11px] font-medium text-[#64748B] hover:text-[#B91C1C] cursor-pointer"
                            >
                              <Trash2 className="h-3 w-3" aria-hidden="true" />
                              <span>Clear</span>
                            </button>
                          </div>
                        </div>
                        <div className="phone-scroll mt-2 max-h-36 overflow-y-auto rounded-lg bg-[#F1F5F9] p-2 font-mono text-[10px] leading-relaxed">
                          {logs.length === 0 ? (
                            <div className="text-[#64748B]">Log cleared.</div>
                          ) : (
                            logs.map((entry) => (
                              <div
                                key={entry.id}
                                className={
                                  entry.level === 'error'
                                    ? 'text-[#B91C1C]'
                                    : entry.level === 'warn'
                                      ? 'text-[#B45309]'
                                      : 'text-[#334155]'
                                }
                              >
                                [{entry.timestamp}] [{entry.tag}] {entry.message}
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                    </>
                  ) : (
                    /* Client Tab */
                    <div className="space-y-3">
                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <h3 className="text-sm font-semibold text-[#0F172A]">
                          Upstream Proxy Test Client
                        </h3>
                        <p className="mt-1 text-[11px] text-[#64748B]">
                          Opens a socket through the upstream HTTP or SOCKS proxy and reports status,
                          latency, and exit IP.
                        </p>

                        <div className="mt-3 grid grid-cols-3 gap-1 rounded-lg bg-[#F1F5F9] p-1">
                          {(['HTTP', 'SOCKS5', 'SOCKS4'] as const).map((type) => (
                            <button
                              key={type}
                              type="button"
                              onClick={() => {
                                setUpstreamType(type);
                                setUpstreamPort(
                                  type === 'HTTP' ? String(config.httpPort) : String(config.socksPort)
                                );
                              }}
                              className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                                upstreamType === type
                                  ? 'bg-white text-[#2563EB] shadow-sm'
                                  : 'text-[#475569]'
                              }`}
                            >
                              {type}
                            </button>
                          ))}
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-2">
                          <label className="col-span-2 flex flex-col gap-1">
                            <span className="text-[11px] text-[#475569]">Proxy Host / IP</span>
                            <input
                              type="text"
                              value={upstreamHost}
                              onChange={(e) => setUpstreamHost(e.target.value)}
                              className="h-8 rounded-md border border-[#CBD5E1] px-2 font-mono text-xs text-[#0F172A]"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[11px] text-[#475569]">Port</span>
                            <input
                              type="text"
                              inputMode="numeric"
                              pattern="[0-9]*"
                              maxLength={5}
                              dir="ltr"
                              value={upstreamPort}
                              onChange={(e) => setUpstreamPort(sanitizeDigitsOnly(e.target.value))}
                              className="h-8 rounded-md border border-[#CBD5E1] px-2 font-mono text-xs tabular-nums text-[#0F172A]"
                            />
                          </label>
                        </div>

                        <div className="mt-2.5 grid grid-cols-2 gap-2">
                          <label className="flex flex-col gap-1">
                            <span className="text-[11px] text-[#475569]">Username (opt)</span>
                            <input
                              type="text"
                              value={upstreamUser}
                              onChange={(e) => setUpstreamUser(e.target.value)}
                              className="h-8 rounded-md border border-[#CBD5E1] px-2 text-xs text-[#0F172A]"
                            />
                          </label>
                          <label className="flex flex-col gap-1">
                            <span className="text-[11px] text-[#475569]">Password (opt)</span>
                            <input
                              type="password"
                              value={upstreamPass}
                              onChange={(e) => setUpstreamPass(e.target.value)}
                              className="h-8 rounded-md border border-[#CBD5E1] px-2 text-xs text-[#0F172A]"
                            />
                          </label>
                        </div>

                        <label className="mt-2.5 flex flex-col gap-1">
                          <span className="text-[11px] text-[#475569]">Target Test URL</span>
                          <input
                            type="text"
                            value={targetUrl}
                            onChange={(e) => setTargetUrl(e.target.value)}
                            className="h-8 rounded-md border border-[#CBD5E1] px-2 font-mono text-xs text-[#0F172A]"
                          />
                        </label>

                        <button
                          type="button"
                          onClick={runSimulatedTest}
                          disabled={testing}
                          className="mt-3.5 h-9 w-full rounded-lg bg-[#2563EB] text-xs font-medium text-white transition-colors hover:bg-[#1D4ED8] disabled:opacity-60 cursor-pointer"
                        >
                          {testing ? 'Testing socket...' : 'Test Upstream Proxy'}
                        </button>
                      </div>

                      <div className="rounded-xl border border-[#E2E8F0] bg-white p-3.5">
                        <div className="flex items-center justify-between">
                          <h3 className="text-xs font-semibold text-[#0F172A]">
                            {testResult
                              ? testResult.success
                                ? `Success · ${testResult.latencyMs} ms`
                                : `Failed · ${testResult.latencyMs} ms`
                              : 'Test Result'}
                          </h3>
                          {testResult && (
                            <span className="text-[10px] text-[#64748B] tabular-nums">
                              {testResult.testedAt}
                            </span>
                          )}
                        </div>
                        {testResult ? (
                          <pre className="mt-2 whitespace-pre-wrap rounded-lg bg-[#F1F5F9] p-2.5 font-mono text-[11px] leading-relaxed text-[#334155]">
                            {testResult.statusLine}
                            {testResult.error ? `\nError: ${testResult.error}` : ''}
                            {testResult.headersPreview ? `\n\n${testResult.headersPreview}` : ''}
                          </pre>
                        ) : (
                          <p className="mt-2 text-xs text-[#64748B]">
                            Run a simulated connectivity test matching UpstreamProxyTester.kt.
                          </p>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </>
            )}

            {/* Gesture Bar */}
            <div className="flex justify-center bg-white py-2">
              <span className="h-1 w-24 rounded-full bg-[#CBD5E1]" aria-hidden="true" />
            </div>
          </div>
        </div>
      </div>

      {/* QR Code Modal Dialog */}
      {qrModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={qrModal.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          onClick={() => setQrModal(null)}
        >
          <div
            className="w-full max-w-xs rounded-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-semibold text-[#0F172A]">{qrModal.title}</h3>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                aria-label="Close QR dialog"
                className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
            <div className="mt-4 flex justify-center rounded-xl border border-[#E2E8F0] bg-white p-3">
              <img src={qrModal.dataUrl} alt={`QR code for ${qrModal.url}`} className="h-48 w-48" />
            </div>
            <div className="mt-3 break-all rounded-lg bg-[#F1F5F9] px-3 py-2 text-center font-mono text-xs tabular-nums text-[#0F172A]">
              {qrModal.url}
            </div>
            <p className="mt-2.5 text-center text-xs leading-relaxed text-[#475569]">
              {qrModal.hint}
            </p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => handleCopy('qr-modal-url', qrModal.url)}
                className="h-9 flex-1 rounded-lg border border-[#CBD5E1] text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] cursor-pointer"
              >
                {copiedKey === 'qr-modal-url' ? 'Copied' : 'Copy URL'}
              </button>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="h-9 flex-1 rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Per-Server Edit Bottom Sheet */}
      {editingKind && editDraft && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Edit ${editingKind} server`}
          className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 p-0 sm:items-center sm:p-4"
          onClick={closeEditSheet}
        >
          <div
            className="phone-scroll max-h-[92vh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-[#E2E8F0] bg-white p-5 shadow-xl sm:rounded-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-[#0F172A]">
                {editingKind === 'HTTP'
                  ? 'Edit HTTP / HTTPS Proxy'
                  : editingKind === 'SOCKS'
                    ? 'Edit SOCKS5 / SOCKS4 Proxy'
                    : 'Edit PAC Auto-Config Server'}
              </h3>
              <button
                type="button"
                onClick={closeEditSheet}
                aria-label="Close edit sheet"
                className="rounded-md p-1 text-[#64748B] hover:bg-[#F1F5F9] hover:text-[#0F172A] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 space-y-3.5">
              {/* 1. IP Address dropdown */}
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-[#0F172A]">IP Address</span>
                <select
                  value={editDraft.bindIp}
                  onChange={(e) => {
                    const nextIp = e.target.value;
                    setEditDraft((d) => (d ? { ...d, bindIp: nextIp } : d));
                    if (vpnIpSet.has(nextIp)) {
                      setEditTestResult({
                        ok: false,
                        message:
                          'VPN tunnel interface is not shareable. Select hotspot or Wi-Fi so LAN clients can connect.',
                      });
                    }
                  }}
                  dir="ltr"
                  className="h-9 rounded-lg border border-[#CBD5E1] bg-white px-2.5 font-mono text-xs text-[#0F172A]"
                >
                  {activeIfaces.map((iface) => (
                    <option key={iface.id} value={iface.ip}>
                      {iface.ip} ({iface.name} · {KIND_LABELS[iface.kind]})
                    </option>
                  ))}
                  {editDraft.bindIp !== '0.0.0.0' &&
                    !activeIfaces.some((i) => i.ip === editDraft.bindIp) && (
                      <option value={editDraft.bindIp}>
                        {editDraft.bindIp} (saved · offline)
                      </option>
                    )}
                  <option value="0.0.0.0">0.0.0.0 (All LAN interfaces)</option>
                </select>
              </label>

              {/* 2. Port (Western digits only) */}
              <label className="flex flex-col gap-1">
                <span className="text-xs font-medium text-[#0F172A]">Port</span>
                <input
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={5}
                  dir="ltr"
                  value={editDraft.port}
                  onChange={(e) =>
                    setEditDraft((d) => (d ? { ...d, port: sanitizeDigitsOnly(e.target.value) } : d))
                  }
                  className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 font-mono text-xs tabular-nums text-[#0F172A]"
                />
              </label>

              {/* 3–6. Power save, Auto start, mDNS Broadcast, Basic auth */}
              <div className="divide-y divide-[#F1F5F9] rounded-lg border border-[#E2E8F0] px-3">
                <ToggleRow
                  label="Power save"
                  hint="Stop when selected IP disappears; restart when it returns"
                  checked={editDraft.powerSave}
                  onToggle={() =>
                    setEditDraft((d) => (d ? { ...d, powerSave: !d.powerSave } : d))
                  }
                />

                <ToggleRow
                  label="Auto start"
                  hint="Start this server automatically on boot"
                  checked={editDraft.autoStart}
                  onToggle={() =>
                    setEditDraft((d) => (d ? { ...d, autoStart: !d.autoStart } : d))
                  }
                />

                <ToggleRow
                  label="Broadcast hostname (mDNS)"
                  hint="Advertise via NsdManager so clients connect by name"
                  checked={editDraft.broadcastHostname}
                  onToggle={() =>
                    setEditDraft((d) => (d ? { ...d, broadcastHostname: !d.broadcastHostname } : d))
                  }
                />

                <ToggleRow
                  label="Basic authentication"
                  hint="Applies to this server only"
                  checked={editDraft.authEnabled}
                  onToggle={() =>
                    setEditDraft((d) => (d ? { ...d, authEnabled: !d.authEnabled } : d))
                  }
                />
              </div>

              {editDraft.broadcastHostname && (
                <label className="flex flex-col gap-1">
                  <span className="text-xs font-medium text-[#0F172A]">Hostname</span>
                  <input
                    type="text"
                    dir="ltr"
                    value={editDraft.hostname}
                    onChange={(e) =>
                      setEditDraft((d) => (d ? { ...d, hostname: e.target.value } : d))
                    }
                    placeholder="every-proxy.local"
                    className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 font-mono text-xs text-[#0F172A]"
                  />
                </label>
              )}

              {editDraft.authEnabled && (
                <div className="grid grid-cols-2 gap-2">
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-[#0F172A]">Username</span>
                    <input
                      type="text"
                      value={editDraft.username}
                      onChange={(e) =>
                        setEditDraft((d) => (d ? { ...d, username: e.target.value } : d))
                      }
                      className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs text-[#0F172A]"
                    />
                  </label>
                  <label className="flex flex-col gap-1">
                    <span className="text-xs font-medium text-[#0F172A]">Password</span>
                    <input
                      type="password"
                      value={editDraft.password}
                      onChange={(e) =>
                        setEditDraft((d) => (d ? { ...d, password: e.target.value } : d))
                      }
                      className="h-9 rounded-lg border border-[#CBD5E1] px-2.5 text-xs text-[#0F172A]"
                    />
                  </label>
                </div>
              )}

              {/* 7. Non-saving Test button */}
              <button
                type="button"
                onClick={runEditSheetTest}
                disabled={editTesting}
                className="h-9 w-full rounded-lg border border-[#CBD5E1] bg-white text-xs font-medium text-[#0F172A] hover:bg-[#F1F5F9] disabled:opacity-60 cursor-pointer"
              >
                {editTesting ? 'Testing connection...' : 'Test connection (without saving)'}
              </button>

              {editTestResult && (
                <div
                  dir="ltr"
                  className={`rounded-lg border px-3 py-2 font-mono text-[11px] leading-relaxed break-words ${
                    editTestResult.ok
                      ? 'border-[#BBF7D0] bg-[#F0FDF4] text-[#15803D]'
                      : 'border-[#FECACA] bg-[#FEF2F2] text-[#B91C1C]'
                  }`}
                >
                  {editTestResult.message}
                </div>
              )}

              {/* 8. Cancel and Save */}
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={closeEditSheet}
                  className="h-9 flex-1 rounded-lg border border-[#E2E8F0] text-xs font-medium text-[#475569] hover:bg-[#F1F5F9] cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={saveEditSheet}
                  className="h-9 flex-1 rounded-lg bg-[#2563EB] text-xs font-medium text-white hover:bg-[#1D4ED8] cursor-pointer"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onToggle,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onToggle: () => void;
}) {
  return (
    <div className="flex min-h-[44px] items-center justify-between gap-3 py-2">
      <div>
        <div className="text-xs font-medium text-[#0F172A]">{label}</div>
        <div className="text-[11px] text-[#64748B]">{hint}</div>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        onClick={onToggle}
        className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer shrink-0 ${
          checked ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
        }`}
      >
        <span
          className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
            checked ? 'translate-x-4' : 'translate-x-0'
          }`}
        />
      </button>
    </div>
  );
}

function ChecklistCard({
  title,
  ready,
  detail,
  children,
}: {
  title: string;
  ready: boolean;
  detail: string;
  children?: React.ReactNode;
}) {
  return (
    <div
      className={`rounded-xl border p-3.5 space-y-2 ${
        ready ? 'border-[#BBF7D0] bg-[#F0FDF4]' : 'border-[#FECACA] bg-[#FEF2F2]'
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-semibold text-[#0F172A]">{title}</div>
        <span
          className={`text-[11px] font-semibold whitespace-nowrap shrink-0 ${
            ready ? 'text-[#15803D]' : 'text-[#B91C1C]'
          }`}
        >
          {ready ? 'Ready' : 'Blocked'}
        </span>
      </div>
      <p className="text-[11px] leading-relaxed text-[#334155] break-words">{detail}</p>
      {children && <div className="space-y-1.5 pt-0.5">{children}</div>}
    </div>
  );
}

function OemCard({ title, steps }: { title: string; steps: string }) {
  return (
    <div className="rounded-xl border border-[#E2E8F0] bg-white p-3">
      <div className="text-xs font-semibold text-[#0F172A]">{title}</div>
      <p className="mt-1 text-[11px] leading-relaxed text-[#475569]">{steps}</p>
    </div>
  );
}

interface ServerCardProps {
  title: string;
  endpoint: string;
  state: ServerState;
  traffic: { inBps: number; outBps: number };
  showAuth: boolean;
  onEdit: () => void;
  onToggle: (checked: boolean) => void;
  onPortChange: (port: string) => void;
  onAuthToggle?: (enabled: boolean) => void;
  onUserChange?: (user: string) => void;
  onPassChange?: (pass: string) => void;
}

function ServerCard({
  title,
  endpoint,
  state,
  traffic,
  showAuth,
  onEdit,
  onToggle,
  onPortChange,
  onAuthToggle,
  onUserChange,
  onPassChange,
}: ServerCardProps) {
  const statusText =
    state.status === 'running'
      ? `Running · ${endpoint}`
      : state.status === 'error'
        ? `Error · ${state.error ?? 'Bind failed'}`
        : state.error
          ? `Stopped (${state.error}) · ${endpoint}`
          : `Stopped · ${endpoint}`;

  const statusColor =
    state.status === 'running'
      ? 'text-[#15803D]'
      : state.status === 'error'
        ? 'text-[#B91C1C]'
        : state.error
          ? 'text-[#B45309]'
          : 'text-[#64748B]';

  const metaFlags = [
    state.powerSave ? 'Power save' : null,
    state.autoStart ? 'Auto start' : null,
    state.broadcastHostname ? `mDNS: ${state.hostname}` : null,
    state.authEnabled ? 'Auth' : null,
  ].filter(Boolean);

  return (
    <div
      onClick={onEdit}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onEdit();
        }
      }}
      className="rounded-xl border border-[#E2E8F0] bg-white p-3.5 text-left transition-colors hover:border-[#93C5FD] cursor-pointer"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <div className="text-sm font-semibold text-[#0F172A]">{title}</div>
          <div
            dir="ltr"
            className={`mt-0.5 truncate font-mono text-[11px] tabular-nums ${statusColor}`}
          >
            {statusText}
          </div>
          <div dir="ltr" className="mt-0.5 truncate text-[10px] text-[#64748B]">
            {metaFlags.length > 0
              ? metaFlags.join(' · ')
              : 'Tap card to edit IP, Power save, Auto start, mDNS & auth'}
          </div>
          <div
            dir="ltr"
            className="mt-0.5 truncate font-mono text-[10px] tabular-nums text-[#475569]"
          >
            in {formatBytes(traffic.inBps)}/s · out {formatBytes(traffic.outBps)}/s
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={state.status === 'running'}
          aria-label={`Toggle ${title}`}
          onClick={(e) => {
            e.stopPropagation();
            onToggle(state.status !== 'running');
          }}
          className={`relative mt-0.5 h-6 w-11 rounded-full transition-colors cursor-pointer shrink-0 ${
            state.status === 'running' ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
          }`}
        >
          <span
            className={`absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white transition-transform ${
              state.status === 'running' ? 'translate-x-5' : 'translate-x-0'
            }`}
          />
        </button>
      </div>

      <label
        className="mt-2.5 flex flex-col gap-1"
        onClick={(e) => e.stopPropagation()}
      >
        <span className="text-[11px] text-[#475569]">Port</span>
        <input
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          maxLength={5}
          dir="ltr"
          value={state.port}
          onChange={(e) => onPortChange(sanitizeDigitsOnly(e.target.value))}
          className={`h-8 rounded-md border px-2 font-mono text-xs tabular-nums text-[#0F172A] ${
            state.error ? 'border-[#B91C1C]' : 'border-[#CBD5E1]'
          }`}
        />
      </label>

      {showAuth && onAuthToggle && onUserChange && onPassChange && (
        <div className="mt-2.5" onClick={(e) => e.stopPropagation()}>
          <div className="flex items-center justify-between">
            <span className="text-xs text-[#475569]">Require authentication</span>
            <button
              type="button"
              role="switch"
              aria-checked={state.authEnabled}
              onClick={() => onAuthToggle(!state.authEnabled)}
              className={`relative h-5 w-9 rounded-full transition-colors cursor-pointer shrink-0 ${
                state.authEnabled ? 'bg-[#2563EB]' : 'bg-[#CBD5E1]'
              }`}
            >
              <span
                className={`absolute top-0.5 left-0.5 h-4 w-4 rounded-full bg-white transition-transform ${
                  state.authEnabled ? 'translate-x-4' : 'translate-x-0'
                }`}
              />
            </button>
          </div>
          {state.authEnabled && (
            <div className="mt-2 grid grid-cols-2 gap-2">
              <input
                type="text"
                value={state.username}
                onChange={(e) => onUserChange(e.target.value)}
                placeholder="Username"
                className="h-8 rounded-md border border-[#CBD5E1] px-2 text-xs text-[#0F172A]"
              />
              <input
                type="password"
                value={state.password}
                onChange={(e) => onPassChange(e.target.value)}
                placeholder="Password"
                className="h-8 rounded-md border border-[#CBD5E1] px-2 text-xs text-[#0F172A]"
              />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
