import { useMemo, useState } from 'react';
import { Check, Copy, Search } from 'lucide-react';
import type { FileCategory, GeneratedFile } from '../types/project';

interface CodeExplorerProps {
  files: GeneratedFile[];
}

const CATEGORIES: { id: FileCategory | 'all'; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'kotlin', label: 'Kotlin' },
  { id: 'layout', label: 'XML' },
  { id: 'manifest', label: 'Manifest' },
  { id: 'resources', label: 'Res' },
  { id: 'gradle', label: 'Gradle' },
  { id: 'tests', label: 'Tests' },
];

export function CodeExplorer({ files }: CodeExplorerProps) {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<FileCategory | 'all'>('all');
  const [selectedPath, setSelectedPath] = useState<string>(
    files.find((f) => f.path.endsWith('HttpProxyServer.kt'))?.path ?? files[0]?.path ?? ''
  );
  const [copied, setCopied] = useState(false);

  const filteredFiles = useMemo(() => {
    const q = query.trim().toLowerCase();
    return files.filter((file) => {
      if (category !== 'all' && file.category !== category) return false;
      if (!q) return true;
      return (
        file.path.toLowerCase().includes(q) ||
        file.description.toLowerCase().includes(q) ||
        file.content.toLowerCase().includes(q)
      );
    });
  }, [files, query, category]);

  const activeFile =
    filteredFiles.find((f) => f.path === selectedPath) ??
    files.find((f) => f.path === selectedPath) ??
    filteredFiles[0] ??
    files[0];

  const handleCopy = () => {
    if (!activeFile) return;
    navigator.clipboard?.writeText(activeFile.content).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-6 sm:px-6 lg:px-8">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar file browser */}
        <aside className="flex flex-col rounded-xl border border-[#E2E8F0] bg-white lg:col-span-4 xl:col-span-3">
          <div className="border-b border-[#E2E8F0] p-3">
            <label className="relative flex items-center">
              <Search className="pointer-events-none absolute left-2.5 h-4 w-4 text-[#64748B]" aria-hidden="true" />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter files or symbols..."
                className="h-9 w-full rounded-lg border border-[#E2E8F0] bg-[#F7F8FA] pr-3 pl-8 text-xs text-[#0F172A] focus:border-[#2563EB] focus:bg-white focus:outline-none"
              />
            </label>

            <div className="mt-2.5 flex flex-wrap gap-1">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    category === cat.id
                      ? 'bg-[#2563EB] text-white'
                      : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {cat.label}
                </button>
              ))}
            </div>
          </div>

          <div className="thin-scroll max-h-[600px] overflow-y-auto divide-y divide-[#F1F5F9]">
            {filteredFiles.length === 0 ? (
              <div className="p-4 text-xs text-[#64748B]">
                No files match &ldquo;{query}&rdquo;.
              </div>
            ) : (
              filteredFiles.map((file) => {
                const fileName = file.path.split('/').pop() ?? file.path;
                const isSelected = activeFile?.path === file.path;
                return (
                  <button
                    key={file.path}
                    type="button"
                    onClick={() => setSelectedPath(file.path)}
                    className={`flex w-full flex-col items-start px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#EFF6FF]' : 'hover:bg-[#F7F8FA]'
                    }`}
                  >
                    <span
                      className={`font-mono text-xs font-medium truncate w-full ${
                        isSelected ? 'text-[#2563EB]' : 'text-[#0F172A]'
                      }`}
                    >
                      {fileName}
                    </span>
                    <span className="mt-0.5 w-full truncate text-[11px] text-[#64748B]">
                      {file.path}
                    </span>
                  </button>
                );
              })
            )}
          </div>
        </aside>

        {/* Code Viewer */}
        <section className="flex min-w-0 flex-col rounded-xl border border-[#E2E8F0] bg-white lg:col-span-8 xl:col-span-9">
          {activeFile ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E2E8F0] px-4 py-3">
                <div className="min-w-0">
                  <div className="truncate font-mono text-xs font-medium text-[#0F172A]">
                    {activeFile.path}
                  </div>
                  <div className="mt-0.5 text-xs text-[#64748B]">{activeFile.description}</div>
                </div>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex min-h-[34px] items-center gap-1.5 rounded-md border border-[#E2E8F0] px-3 text-xs font-medium text-[#0F172A] transition-colors hover:bg-[#F1F5F9] cursor-pointer whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <Check className="h-3.5 w-3.5 text-[#15803D]" aria-hidden="true" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{copied ? 'Copied' : 'Copy file'}</span>
                </button>
              </div>

              {activeFile.isBinary && activeFile.assetUrl ? (
                <div className="flex min-h-[380px] flex-col items-center justify-center gap-4 rounded-b-xl bg-[#F8FAFC] p-8">
                  <div
                    className="flex items-center justify-center rounded-2xl border border-[#E2E8F0] p-8 shadow-sm"
                    style={{
                      backgroundImage:
                        'linear-gradient(45deg, #E2E8F0 25%, transparent 25%), linear-gradient(-45deg, #E2E8F0 25%, transparent 25%), linear-gradient(45deg, transparent 75%, #E2E8F0 75%), linear-gradient(-45deg, transparent 75%, #E2E8F0 75%)',
                      backgroundSize: '16px 16px',
                      backgroundPosition: '0 0, 0 8px, 8px -8px, -8px 0px',
                      backgroundColor: '#FFFFFF',
                    }}
                  >
                    <img
                      src={activeFile.assetUrl}
                      alt={activeFile.path}
                      className="max-h-56 max-w-56 object-contain"
                    />
                  </div>
                  <div className="font-mono text-xs text-[#475569]">
                    Bundled as binary PNG inside the exported Android Studio ZIP
                  </div>
                </div>
              ) : (
                <div className="thin-scroll max-h-[640px] overflow-auto bg-[#0F172A] p-4 rounded-b-xl">
                  <pre className="font-mono text-xs leading-relaxed text-[#E2E8F0]">
                    <code>{activeFile.content}</code>
                  </pre>
                </div>
              )}
            </>
          ) : (
            <div className="p-8 text-sm text-[#64748B]">Select a file to inspect its code.</div>
          )}
        </section>
      </div>
    </div>
  );
}
