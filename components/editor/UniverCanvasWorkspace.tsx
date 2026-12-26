'use client';

import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { ArrowLeft, Download, Grid3x3, Type, Upload } from 'lucide-react';
import '@univerjs/preset-sheets-core/lib/index.css';
import type { FontPreset } from '@/components/bgremove/DesignAssets';
import type { SheetSpec } from '@/components/bgremove/elementSpecs';
import { isLightBackground } from '@/lib/studioTypes';
import {
  exportSheetCsv,
  parseSheetCsv,
  sheetSpecToUniverWorkbook,
  toUniverFontList,
  univerWorkbookToSheetSpec,
  type UniverWorkbookLike,
} from '@/lib/studioSheets';

export interface UniverCanvasWorkspaceHandle {
  getSnapshotSpec: () => SheetSpec;
}

interface UniverCanvasWorkspaceProps {
  spec: SheetSpec;
  canvasBackground?: string;
  fonts?: readonly FontPreset[];
  onUploadFontClick?: () => void;
  onSync: (nextSpec: SheetSpec) => void;
  onExit: (nextSpec: SheetSpec) => void;
}

const UniverCanvasWorkspace = forwardRef<
  UniverCanvasWorkspaceHandle,
  UniverCanvasWorkspaceProps
>(function UniverCanvasWorkspace(
  { spec, canvasBackground, fonts, onUploadFontClick, onSync, onExit },
  ref
) {
  const containerRef = useRef<HTMLDivElement>(null);
  const univerApiRef = useRef<{
    getActiveWorkbook?: () => { save?: () => UniverWorkbookLike } | null;
    dispose?: () => void;
  } | null>(null);
  const univerInstanceRef = useRef<{ dispose?: () => void } | null>(null);
  const csvFileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(spec.title || 'Spreadsheet');
  const [theme, setTheme] = useState<'auto' | 'dark' | 'light' | 'accent'>(
    spec.theme || 'auto'
  );
  const [showGridLetters, setShowGridLetters] = useState(
    spec.showGridLetters !== false
  );
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadSeed, setReloadSeed] = useState(0);
  const workingSpecRef = useRef<SheetSpec>(spec);
  const titleRef = useRef(title);
  const themeRef = useRef(theme);
  const gridLettersRef = useRef(showGridLetters);
  const fontsRef = useRef(fonts);
  fontsRef.current = fonts;
  const fontKey = fonts ? fonts.map((f) => f.id).join('|') : '';
  const prevFontKeyRef = useRef(fontKey);

  // When the user uploads a new custom font while editing, preserve the live
  // workbook snapshot and re-mount Univer so the new font appears right away.
  useEffect(() => {
    if (prevFontKeyRef.current === fontKey) return;
    prevFontKeyRef.current = fontKey;
    workingSpecRef.current = extractCurrentSpec();
    setReloadSeed((s) => s + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey]);

  titleRef.current = title;
  themeRef.current = theme;
  gridLettersRef.current = showGridLetters;

  const resolveDarkMode = (t: 'auto' | 'dark' | 'light' | 'accent') => {
    if (t === 'light') return false;
    if (t === 'dark' || t === 'accent') return true;
    return !isLightBackground(canvasBackground || '#121318');
  };

  const extractCurrentSpec = (): SheetSpec => {
    const base: SheetSpec = {
      ...workingSpecRef.current,
      title: titleRef.current.trim() || undefined,
      theme: themeRef.current,
      showGridLetters: gridLettersRef.current,
    };
    const snapshot = univerApiRef.current?.getActiveWorkbook?.()?.save?.();
    if (!snapshot) return base;
    return univerWorkbookToSheetSpec(snapshot, base);
  };

  useImperativeHandle(ref, () => ({
    getSnapshotSpec: () => {
      const next = extractCurrentSpec();
      workingSpecRef.current = next;
      return next;
    },
  }));

  const darkMode = resolveDarkMode(theme);

  useEffect(() => {
    let cancelled = false;
    const host = containerRef.current;
    if (!host) return;

    // Isolate each Univer React root inside its own dedicated child element
    // so re-mounts (font upload, theme switch, CSV import) never collide.
    const mountEl = document.createElement('div');
    mountEl.className = 'h-full w-full';
    host.appendChild(mountEl);

    let localInstance: { dispose?: () => void } | null = null;
    setLoading(true);
    setLoadError(null);

    void (async () => {
      try {
        const [
          { createUniver, LocaleType, mergeLocales },
          { UniverSheetsCorePreset },
          enUsMod,
        ] = await Promise.all([
          import('@univerjs/presets'),
          import('@univerjs/preset-sheets-core'),
          import('@univerjs/preset-sheets-core/locales/en-US'),
        ]);
        if (cancelled) return;

        // Let already-requested web fonts settle so Univer's canvas font check sees them as loaded
        if (typeof document !== 'undefined' && document.fonts?.ready) {
          await Promise.race([
            document.fonts.ready,
            new Promise((resolve) => setTimeout(resolve, 600)),
          ]);
        }
        if (cancelled) return;

        const enLocale =
          (enUsMod as { default?: Record<string, unknown> }).default ||
          (enUsMod as Record<string, unknown>);

        const customFontList = fontsRef.current?.length
          ? toUniverFontList(fontsRef.current)
          : [];

        const { univer, univerAPI } = createUniver({
          locale: LocaleType.EN_US,
          locales: {
            [LocaleType.EN_US]: mergeLocales(enLocale as never),
          },
          darkMode,
          presets: [
            UniverSheetsCorePreset({
              container: mountEl,
              header: true,
              toolbar: true,
              formulaBar: true,
              footer: { sheetBar: true, statisticBar: true },
              ...(customFontList.length
                ? {
                    customFontFamily: {
                      override: true,
                      list: customFontList as never,
                    },
                  }
                : {}),
            }),
          ],
        });

        localInstance = univer;
        if (cancelled) {
          window.setTimeout(() => {
            try {
              univer.dispose();
            } catch {
              // Ignore teardown race
            }
            mountEl.remove();
          }, 0);
          return;
        }

        univerInstanceRef.current = univer;
        univerApiRef.current = univerAPI as unknown as typeof univerApiRef.current;
        const workbookData = sheetSpecToUniverWorkbook(workingSpecRef.current);
        univerAPI.createWorkbook(workbookData as never);
        setLoading(false);
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error
              ? err.message
              : 'Could not initialize Univer spreadsheet engine.'
          );
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      let latestSnapshot: SheetSpec | null = null;
      try {
        latestSnapshot = extractCurrentSpec();
        workingSpecRef.current = latestSnapshot;
      } catch {
        // Ignore snapshot race during rapid unmount
      }
      const instanceToDispose = localInstance || univerInstanceRef.current;
      if (univerInstanceRef.current === instanceToDispose) {
        univerInstanceRef.current = null;
        univerApiRef.current = null;
      }
      // Hide immediately so old/new Univer roots never overlap visually, then
      // dispose asynchronously outside React's active render/commit cycle.
      mountEl.style.display = 'none';
      window.setTimeout(() => {
        if (latestSnapshot) onSync(latestSnapshot);
        try {
          instanceToDispose?.dispose?.();
        } catch {
          // Ignore teardown race
        }
        mountEl.remove();
      }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadSeed, darkMode]);

  // Refit Univer canvas edge-to-edge whenever the left rail drawer opens/closes
  useEffect(() => {
    const host = containerRef.current;
    if (!host || typeof ResizeObserver === 'undefined') return;
    let raf = 0;
    const ro = new ResizeObserver(() => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        window.dispatchEvent(new Event('resize'));
      });
    });
    ro.observe(host);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
    };
  }, []);

  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-hidden bg-[#090909] text-white">
      {/* Integrated In-Canvas Toolbar Header */}
      <div className="flex shrink-0 select-none flex-wrap items-center justify-between gap-2 border-b border-[#262626] bg-[#141418] px-3 py-2">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={() => onExit(extractCurrentSpec())}
            className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#2f2f38] bg-[#1e1e24] px-2.5 text-[12px] font-medium text-white transition-colors hover:border-[#0099ff]/60 hover:bg-[#25252e]"
          >
            <ArrowLeft size={13} />
            <span>Back to Canvas</span>
          </button>

          <span className="h-4 w-px bg-[#2c2c34]" />

          <span className="grid h-7 w-7 shrink-0 place-items-center rounded-[8px] bg-[#22c55e]/15 text-[#4ade80]">
            <Grid3x3 size={14} />
          </span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            aria-label="Spreadsheet title"
            className="w-40 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-[13px] font-semibold text-white outline-none focus:border-[#0099ff] focus:bg-[#090909] sm:w-52"
          />
          <span className="hidden rounded-full border border-[#2c2c34] bg-[#1b1b22] px-2 py-0.5 text-[10px] font-medium text-[#4ade80] md:inline">
            Live Univer Sheet
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <select
            value={theme}
            onChange={(e) => {
              workingSpecRef.current = extractCurrentSpec();
              setTheme(e.target.value as 'auto' | 'dark' | 'light' | 'accent');
            }}
            aria-label="Sheet theme"
            className="h-8 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2 text-[11.5px] text-white outline-none focus:border-[#0099ff]"
          >
            <option value="auto">Auto (Canvas)</option>
            <option value="dark">Dark</option>
            <option value="accent">Accent</option>
            <option value="light">Light</option>
          </select>

          <label className="hidden h-8 cursor-pointer items-center gap-1.5 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] text-[#d4d4dc] sm:flex">
            <input
              type="checkbox"
              checked={showGridLetters}
              onChange={(e) => setShowGridLetters(e.target.checked)}
              className="accent-[#0099ff]"
            />
            <span>A/B/C</span>
          </label>

          {onUploadFontClick && (
            <button
              type="button"
              onClick={onUploadFontClick}
              title="Upload custom font (.ttf, .otf, .woff, .woff2)"
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] text-[#d4d4dc] hover:border-[#0099ff] hover:text-white"
            >
              <Type size={12} /> <span className="hidden sm:inline">Upload Font</span>
            </button>
          )}
          <input
            ref={csvFileRef}
            type="file"
            accept=".csv,.tsv,text/csv"
            className="hidden"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const parsed = parseSheetCsv(await file.text());
              if (parsed) {
                workingSpecRef.current = {
                  ...workingSpecRef.current,
                  columns: parsed.columns,
                  rows: parsed.rows,
                  univerSnapshot: undefined,
                };
                setReloadSeed((s) => s + 1);
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => csvFileRef.current?.click()}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] text-[#d4d4dc] hover:border-[#0099ff] hover:text-white"
          >
            <Upload size={12} /> <span className="hidden sm:inline">Import CSV</span>
          </button>
          <button
            type="button"
            onClick={() => {
              const current = extractCurrentSpec();
              const blob = new Blob([exportSheetCsv(current)], {
                type: 'text/csv;charset=utf-8',
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = `${(title || 'spreadsheet').toLowerCase().replace(/\s+/g, '-')}.csv`;
              a.click();
              window.setTimeout(() => URL.revokeObjectURL(url), 1000);
            }}
            className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] border border-[#2e2e36] bg-[#1a1a20] px-2.5 text-[11.5px] text-[#d4d4dc] hover:border-[#0099ff] hover:text-white"
          >
            <Download size={12} /> <span className="hidden sm:inline">Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => onSync(extractCurrentSpec())}
            className="inline-flex h-8 cursor-pointer items-center rounded-[8px] bg-white px-3 text-[11.5px] font-semibold text-black hover:bg-white/90"
          >
            Sync
          </button>
        </div>
      </div>

      {/* Real Univer Canvas Viewport */}
      <div className="univer-container relative min-h-0 flex-1 bg-[#090909]">
        <div ref={containerRef} className="h-full w-full" />
        {loading && (
          <div className="absolute inset-0 grid place-items-center bg-[#090909]/90 text-[12.5px] text-[#999999]">
            Loading live Univer spreadsheet workspace…
          </div>
        )}
        {loadError && (
          <div className="absolute inset-0 grid place-items-center p-6 text-center">
            <div className="max-w-md rounded-[14px] border border-[#262626] bg-[#141414] p-5">
              <p className="text-[13px] font-semibold text-[#ff5577]">
                Spreadsheet workspace error
              </p>
              <p className="mt-1 text-[11.5px] text-[#999999]">{loadError}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
});

export default UniverCanvasWorkspace;
