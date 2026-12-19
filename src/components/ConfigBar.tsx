import { RotateCcw } from 'lucide-react';
import type { ProjectConfig } from '../types/project';

interface ConfigBarProps {
  config: ProjectConfig;
  fileCount: number;
  onChange: (next: ProjectConfig) => void;
  onReset: () => void;
}

export function ConfigBar({ config, fileCount, onChange, onReset }: ConfigBarProps) {
  const clampPort = (raw: string, fallback: number) => {
    const parsed = Number.parseInt(raw, 10);
    if (Number.isNaN(parsed)) return fallback;
    return Math.min(65535, Math.max(1, parsed));
  };

  return (
    <section
      aria-label="Android project configuration"
      className="border-b border-[#E2E8F0] bg-[#FFFFFF]"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-4 px-4 py-4 sm:px-6 lg:flex-row lg:items-end lg:justify-between lg:px-8">
        <div className="grid flex-1 grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[#475569]">App Name</span>
            <input
              type="text"
              value={config.appName}
              onChange={(e) => onChange({ ...config, appName: e.target.value })}
              placeholder="ProxyRelay"
              className="h-9 rounded-md border border-[#E2E8F0] bg-[#F7F8FA] px-2.5 text-sm text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="col-span-2 flex flex-col gap-1 sm:col-span-2 lg:col-span-1">
            <span className="text-xs font-medium text-[#475569]">Package ID</span>
            <input
              type="text"
              value={config.packageName}
              onChange={(e) =>
                onChange({
                  ...config,
                  packageName: e.target.value.replace(/[^a-zA-Z0-9._]/g, ''),
                })
              }
              placeholder="com.proxyrelay.app"
              className="h-9 rounded-md border border-[#E2E8F0] bg-[#F7F8FA] px-2.5 font-mono text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[#475569]">HTTP Port</span>
            <input
              type="number"
              min={1}
              max={65535}
              value={config.httpPort}
              onChange={(e) =>
                onChange({ ...config, httpPort: clampPort(e.target.value, 8080) })
              }
              className="h-9 rounded-md border border-[#E2E8F0] bg-[#F7F8FA] px-2.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[#475569]">SOCKS Port</span>
            <input
              type="number"
              min={1}
              max={65535}
              value={config.socksPort}
              onChange={(e) =>
                onChange({ ...config, socksPort: clampPort(e.target.value, 1080) })
              }
              className="h-9 rounded-md border border-[#E2E8F0] bg-[#F7F8FA] px-2.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </label>

          <label className="flex flex-col gap-1">
            <span className="text-xs font-medium text-[#475569]">PAC Port</span>
            <input
              type="number"
              min={1}
              max={65535}
              value={config.pacPort}
              onChange={(e) =>
                onChange({ ...config, pacPort: clampPort(e.target.value, 8081) })
              }
              className="h-9 rounded-md border border-[#E2E8F0] bg-[#F7F8FA] px-2.5 font-mono text-xs tabular-nums text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </label>
        </div>

        <div className="flex items-center justify-between gap-4 border-t border-[#E2E8F0] pt-3 lg:justify-end lg:border-t-0 lg:pt-0">
          <div className="text-xs text-[#64748B] whitespace-nowrap">
            <span>Kotlin</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>XML Material 3</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">API {config.minSdk}–{config.targetSdk}</span>
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span className="tabular-nums">{fileCount} files</span>
          </div>

          <button
            type="button"
            onClick={onReset}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-md border border-[#E2E8F0] px-3 text-xs font-medium text-[#475569] transition-colors hover:bg-[#F1F5F9] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </button>
        </div>
      </div>
    </section>
  );
}
