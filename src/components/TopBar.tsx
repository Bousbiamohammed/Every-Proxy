import { Download } from 'lucide-react';

export type WorkspaceTab = 'preview' | 'code' | 'guide';

interface TopBarProps {
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  onDownloadZip: () => void;
  downloading: boolean;
}

export function TopBar({ activeTab, onSelectTab, onDownloadZip, downloading }: TopBarProps) {
  const navItems: { id: WorkspaceTab; label: string }[] = [
    { id: 'preview', label: 'Preview' },
    { id: 'code', label: 'Source Code' },
    { id: 'guide', label: 'Build Guide' },
  ];

  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E8F0] bg-white">
      <div className="mx-auto flex h-15 max-w-[1440px] items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        <a
          href="#top"
          onClick={(e) => {
            e.preventDefault();
            onSelectTab('preview');
          }}
          className="inline-flex items-center gap-2.5 font-display text-lg font-semibold tracking-tight text-[#0F172A] whitespace-nowrap shrink-0"
        >
          <img
            src="/assets/brand/logo-header.png"
            alt="ProxyRelay logo"
            className="h-7 w-7 rounded-lg object-contain"
          />
          <span>ProxyRelay Studio</span>
        </a>

        <nav className="flex items-center gap-6" aria-label="Workspace sections">
          {navItems.map((item) => {
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                className={`relative py-2 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  isActive
                    ? 'text-[#4338CA]'
                    : 'text-[#475569] hover:text-[#0F172A]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span className="absolute right-0 bottom-[-14px] left-0 h-[2px] bg-[#4338CA]" />
                )}
              </button>
            );
          })}
        </nav>

        <div className="flex items-center shrink-0">
          <button
            type="button"
            onClick={onDownloadZip}
            disabled={downloading}
            className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-[#00C5D8] px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-[#00A8B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#4338CA] disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>{downloading ? 'Packing...' : 'Download ZIP'}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
