'use client';

import { useEffect, useRef, useState } from 'react';
import { Download, Grid3x3, Type, Upload, X } from 'lucide-react';
import '@univerjs/preset-sheets-core/lib/index.css';
import type { FontPreset } from '@/components/bgremove/DesignAssets';
import type { SheetSpec } from '@/components/bgremove/elementSpecs';
import {
  exportSheetCsv,
  parseSheetCsv,
  sheetSpecToUniverWorkbook,
  toUniverFontList,
  univerWorkbookToSheetSpec,
  type UniverWorkbookLike,
} from '@/lib/studioSheets';

interface SheetEditorModalProps {
  spec: SheetSpec;
  fonts?: readonly FontPreset[];
  onUploadFontClick?: () => void;
  onSave: (nextSpec: SheetSpec) => void;
  onClose: () => void;
}

export default function SheetEditorModal({
  spec,
  fonts,
  onUploadFontClick,
  onSave,
  onClose,
}: SheetEditorModalProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const univerApiRef = useRef<{
    getActiveWorkbook?: () => { save?: () => UniverWorkbookLike } | null;
    dispose?: () => void;
  } | null>(null);
  const univerInstanceRef = useRef<{ dispose?: () => void } | null>(null);
  const csvFileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(spec.title || 'Spreadsheet');
  const [theme, setTheme] = useState<'auto' | 'dark' | 'light' | 'accent'>(spec.theme || 'auto');
  const [showGridLetters, setShowGridLetters] = useState(spec.showGridLetters !== false);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [reloadSeed, setReloadSeed] = useState(0);
  const workingSpecRef = useRef<SheetSpec>(spec);
  const fontsRef = useRef(fonts);
  fontsRef.current = fonts;
  const fontKey = fonts ? fonts.map((f) => f.id).join('|') : '';
  const prevFontKeyRef = useRef(fontKey);

  useEffect(() => {
    if (prevFontKeyRef.current === fontKey) return;
    prevFontKeyRef.current = fontKey;
    workingSpecRef.current = extractCurrentSpec();
    setReloadSeed((s) => s + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fontKey]);

  useEffect(() => {
    let cancelled = false;
    const host = containerRef.current;
    if (!host) return;

    const mountEl = document.createElement('div');
    mountEl.className = 'h-full w-full';
    host.appendChild(mountEl);

    let localInstance: { dispose?: () => void } | null = null;
    setLoading(true);
    setLoadError(null);

    void (async () => {
      try {
        const [{ createUniver, LocaleType, mergeLocales }, { UniverSheetsCorePreset }, enUsMod] =
          await Promise.all([
            import('@univerjs/presets'),
            import('@univerjs/preset-sheets-core'),
            import('@univerjs/preset-sheets-core/locales/en-US'),
          ]);
        if (cancelled) return;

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
          darkMode: theme !== 'light',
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
            err instanceof Error ? err.message : 'Could not initialize Univer spreadsheet engine.'
          );
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      const instanceToDispose = localInstance || univerInstanceRef.current;
      if (univerInstanceRef.current === instanceToDispose) {
        univerInstanceRef.current = null;
        univerApiRef.current = null;
      }
      mountEl.style.display = 'none';
      window.setTimeout(() => {
        try {
          instanceToDispose?.dispose?.();
        } catch {
          // Ignore teardown race
        }
        mountEl.remove();
      }, 0);
    };
  }, [reloadSeed, theme]);

  const extractCurrentSpec = (): SheetSpec => {
    const base: SheetSpec = {
      ...workingSpecRef.current,
      title: title.trim() || undefined,
      theme,
      showGridLetters,
    };
    const snapshot = univerApiRef.current?.getActiveWorkbook?.()?.save?.();
    if (!snapshot) return base;
    return univerWorkbookToSheetSpec(snapshot, base);
  };

  const handleApply = () => {
    onSave(extractCurrentSpec());
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-[130] grid place-items-center bg-black/80 p-3 backdrop-blur-sm sm:p-5"
      onPointerDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Spreadsheet Editor"
        className="flex h-[88vh] w-full max-w-[1160px] flex-col overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] text-white shadow-[0_30px_90px_rgba(0,0,0,0.88)]"
      >
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#262626] px-4 py-3">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#0099ff]/15 text-[#0099ff]">
              <Grid3x3 size={16} />
            </span>
            <div>
              <div className="flex items-center gap-2">
                <input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  aria-label="Spreadsheet title"
                  className="rounded border border-transparent bg-transparent px-1 text-[14px] font-semibold text-white outline-none focus:border-[#0099ff] focus:bg-[#090909]"
                />
                <span className="rounded-full border border-[#262626] bg-[#1c1c1c] px-2 py-0.5 text-[10px] text-[#0099ff]">
                  Univer Engine
                </span>
              </div>
              <p className="px-1 text-[11px] text-[#888888]">
                Formulas (=SUM, =AVERAGE, =IF), formatting, worksheets &amp; live canvas sync
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={theme}
              onChange={(e) => {
                workingSpecRef.current = extractCurrentSpec();
                setTheme(e.target.value as 'auto' | 'dark' | 'light' | 'accent');
              }}
              aria-label="Canvas preview theme"
              className="h-8 rounded-[9px] border border-[#262626] bg-[#090909] px-2.5 text-[11.5px] text-white outline-none"
            >
              <option value="auto">Auto (Canvas)</option>
              <option value="dark">Dark preview</option>
              <option value="accent">Accent header</option>
              <option value="light">Light preview</option>
            </select>

            <label className="flex h-8 cursor-pointer items-center gap-1.5 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc]">
              <input
                type="checkbox"
                checked={showGridLetters}
                onChange={(e) => setShowGridLetters(e.target.checked)}
                className="accent-[#0099ff]"
              />
              <span>A/B/C headers</span>
            </label>

            {onUploadFontClick && (
              <button
                type="button"
                onClick={onUploadFontClick}
                title="Upload custom font (.ttf, .otf, .woff, .woff2)"
                className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#0099ff] hover:text-white"
              >
                <Type size={12} /> Upload Font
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
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#0099ff] hover:text-white"
            >
              <Upload size={12} /> Import CSV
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
              className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[9px] border border-[#262626] bg-[#1c1c1c] px-2.5 text-[11.5px] text-[#cccccc] hover:border-[#0099ff] hover:text-white"
            >
              <Download size={12} /> Export CSV
            </button>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close spreadsheet editor"
              className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Univer Workspace Container */}
        <div className="relative min-h-0 flex-1 bg-[#090909]">
          <div ref={containerRef} className="h-full w-full" />
          {loading && (
            <div className="absolute inset-0 grid place-items-center bg-[#090909]/85 text-[12.5px] text-[#999999]">
              Loading Univer spreadsheet workspace…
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

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-[#262626] px-4 py-3">
          <span className="text-[11px] text-[#777777]">
            Tip: Use Excel-compatible formulas like =SUM(B2:B4), =AVERAGE(C2:C5), or drag cell fills.
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="h-9 cursor-pointer rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white hover:border-[#3a3a3a]"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleApply}
              className="h-9 cursor-pointer rounded-[10px] bg-white px-5 text-[12px] font-semibold text-black hover:bg-white/90"
            >
              Apply to canvas
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
