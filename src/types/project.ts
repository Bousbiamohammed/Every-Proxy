export interface ProjectConfig {
  appName: string;
  packageName: string;
  httpPort: number;
  socksPort: number;
  pacPort: number;
  minSdk: number;
  targetSdk: number;
}

export type FileCategory = 'gradle' | 'manifest' | 'kotlin' | 'layout' | 'resources' | 'tests' | 'docs';

export interface GeneratedFile {
  path: string;
  language: 'kotlin' | 'xml' | 'gradle' | 'properties' | 'markdown' | 'shell' | 'proguard' | 'png';
  category: FileCategory;
  description: string;
  content: string;
  isBinary?: boolean;
  assetUrl?: string;
}

export interface NetworkIface {
  id: string;
  name: string;
  ip: string;
  kind: 'wifi' | 'hotspot' | 'vpn' | 'cellular';
  active: boolean;
}

export interface ServerState {
  enabled: boolean;
  bindIp: string;
  port: string;
  powerSave: boolean;
  autoStart: boolean;
  broadcastHostname: boolean;
  hostname: string;
  authEnabled: boolean;
  username: string;
  password: string;
  status: 'stopped' | 'running' | 'error';
  error: string | null;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'warn' | 'error';
  tag: 'HTTP' | 'SOCKS' | 'PAC' | 'NET' | 'SVC' | 'CLIENT' | 'SELF-TEST';
  message: string;
}

export interface TrafficSample {
  sentBps: number;
  recvBps: number;
}

export interface UpstreamTestResult {
  success: boolean;
  statusLine: string;
  latencyMs: number;
  exitIp?: string;
  headersPreview: string;
  error?: string;
  testedAt: string;
}
