import JSZip from 'jszip';
import type { GeneratedFile, ProjectConfig } from '../types/project';
import { generateBrandPngAssets } from './brandAssets';
import { generateGradleAndResources } from './gradleAndResources';
import { generateKotlinCore } from './kotlinCore';
import { generateKotlinUiAndTests } from './kotlinUiAndTests';

export const DEFAULT_PROJECT_CONFIG: ProjectConfig = {
  appName: 'ProxyRelay',
  packageName: 'com.proxyrelay.app',
  httpPort: 8080,
  socksPort: 1080,
  pacPort: 8081,
  minSdk: 26,
  targetSdk: 35,
};

export function generateAndroidProject(config: ProjectConfig): GeneratedFile[] {
  const all = [
    ...generateGradleAndResources(config),
    ...generateBrandPngAssets(),
    ...generateKotlinCore(config),
    ...generateKotlinUiAndTests(config),
  ];

  // Add a quick SOCKS handshake unit test
  const pkg = config.packageName.trim() || 'com.proxyrelay.app';
  const testBase = `app/src/test/java/${pkg.replace(/\./g, '/')}`;
  all.push({
    path: `${testBase}/SocksProtocolTest.kt`,
    language: 'kotlin',
    category: 'tests',
    description: 'JUnit test verifying SOCKS5 greeting framing with and without username/password auth.',
    content: `package ${pkg}

import ${pkg}.proxy.SocksProxyServer
import org.junit.Assert.assertArrayEquals
import org.junit.Test

class SocksProtocolTest {
    @Test
    fun buildsNoAuthGreeting() {
        assertArrayEquals(
            byteArrayOf(0x05, 0x01, 0x00),
            SocksProxyServer.buildSocks5Greeting(useAuth = false)
        )
    }

    @Test
    fun buildsAuthGreeting() {
        assertArrayEquals(
            byteArrayOf(0x05, 0x02, 0x00, 0x02),
            SocksProxyServer.buildSocks5Greeting(useAuth = true)
        )
    }
}
`,
  });

  return all;
}

export async function downloadProjectZip(
  config: ProjectConfig,
  files: GeneratedFile[]
): Promise<string> {
  const zip = new JSZip();
  const folderName = (config.appName.trim() || 'ProxyRelay')
    .replace(/[^a-zA-Z0-9_-]+/g, '')
    .toLowerCase() || 'proxyrelay';
  const root = zip.folder(folderName);
  if (!root) {
    throw new Error('Could not initialize ZIP archive');
  }

  for (const file of files) {
    if (file.isBinary && file.assetUrl) {
      const res = await fetch(file.assetUrl);
      if (!res.ok) {
        throw new Error(`Failed to fetch brand asset: ${file.path}`);
      }
      const bytes = await res.arrayBuffer();
      root.file(file.path, bytes);
    } else {
      root.file(file.path, file.content);
    }
  }

  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const fileName = `${folderName}-android-api${config.targetSdk}.zip`;
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return fileName;
}

export function buildPacScript(proxyHost: string, httpPort: number): string {
  return `function FindProxyForURL(url, host) {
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
  return "PROXY ${proxyHost}:${httpPort}; DIRECT";
}`;
}
