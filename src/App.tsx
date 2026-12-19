import { useEffect, useMemo, useState } from 'react';
import { Check, X } from 'lucide-react';
import {
  DEFAULT_PROJECT_CONFIG,
  downloadProjectZip,
  generateAndroidProject,
} from './android/projectGenerator';
import { BuildGuide } from './components/BuildGuide';
import { CodeExplorer } from './components/CodeExplorer';
import { ConfigBar } from './components/ConfigBar';
import { PhonePreview } from './components/PhonePreview';
import { TopBar, type WorkspaceTab } from './components/TopBar';
import type { ProjectConfig } from './types/project';

const STORAGE_KEY = 'proxyrelay_studio_config_v1';

function loadInitialConfig(): ProjectConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_PROJECT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<ProjectConfig>;
    return {
      ...DEFAULT_PROJECT_CONFIG,
      ...parsed,
      minSdk: 26,
      targetSdk: 35,
    };
  } catch {
    return DEFAULT_PROJECT_CONFIG;
  }
}

export default function App() {
  const [config, setConfig] = useState<ProjectConfig>(loadInitialConfig);
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('preview');
  const [downloading, setDownloading] = useState(false);
  const [toast, setToast] = useState<{ kind: 'ok' | 'err'; message: string } | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const files = useMemo(() => generateAndroidProject(config), [config]);

  const showToast = (kind: 'ok' | 'err', message: string) => {
    setToast({ kind, message });
    window.setTimeout(() => {
      setToast((prev) => (prev?.message === message ? null : prev));
    }, 3200);
  };

  const handleDownloadZip = async () => {
    if (downloading) return;
    setDownloading(true);
    try {
      const fileName = await downloadProjectZip(config, files);
      showToast('ok', `Downloaded ${fileName} (${files.length} files)`);
    } catch (err) {
      showToast('err', err instanceof Error ? err.message : 'ZIP export failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div id="top" className="min-h-screen bg-[#F7F8FA] text-[#0F172A]">
      <TopBar
        activeTab={activeTab}
        onSelectTab={setActiveTab}
        onDownloadZip={handleDownloadZip}
        downloading={downloading}
      />

      <ConfigBar
        config={config}
        fileCount={files.length}
        onChange={setConfig}
        onReset={() => {
          setConfig(DEFAULT_PROJECT_CONFIG);
          showToast('ok', 'Reset project settings to defaults');
        }}
      />

      <main>
        {activeTab === 'preview' && <PhonePreview config={config} />}
        {activeTab === 'code' && <CodeExplorer files={files} />}
        {activeTab === 'guide' && <BuildGuide config={config} />}
      </main>

      <footer className="mt-12 border-t border-[#E2E8F0] bg-white">
        <div className="mx-auto flex max-w-[1440px] flex-col items-start justify-between gap-2 px-4 py-4 text-xs text-[#64748B] sm:flex-row sm:items-center sm:px-6 lg:px-8">
          <span>
            {config.appName || 'ProxyRelay'} · {config.packageName || 'com.proxyrelay.app'}
          </span>
          <span>
            Kotlin · XML Material Components · minSdk {config.minSdk} · targetSdk {config.targetSdk}
          </span>
        </div>
      </footer>

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed right-4 bottom-4 z-50 flex items-center gap-2.5 rounded-lg border px-4 py-2.5 text-sm shadow-lg ${
            toast.kind === 'ok'
              ? 'border-[#BBF7D0] bg-white text-[#0F172A]'
              : 'border-[#FECACA] bg-white text-[#B91C1C]'
          }`}
        >
          {toast.kind === 'ok' && (
            <Check className="h-4 w-4 text-[#15803D] shrink-0" aria-hidden="true" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 text-[#64748B] hover:text-[#0F172A] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
