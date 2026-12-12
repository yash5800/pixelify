'use client';

import { useEffect, useRef } from 'react';
import { useApp } from '@/components/AppProvider';
import UpscaleWorkspace from '@/components/UpscaleWorkspace';

interface InlineUpscalerWorkspaceProps {
  initialFile: File;
  onApplyToCanvas: (result: Blob) => void | Promise<void>;
}

/** Reuses the existing on-device upscaler inside the active design session. */
export default function InlineUpscalerWorkspace({ initialFile, onApplyToCanvas }: InlineUpscalerWorkspaceProps) {
  const {
    items, selectedId, setSelectedId, addUpscaleFile, modelLoading, modelProgress,
    onItemModelChange, onItemOptionsChange, onResetItemSettings, onUpscaleItem,
    onCancelUpscale, onDownloadItem, onRemoveItem, onClearAll, onExitWorkspace,
  } = useApp();
  const cancelRef = useRef(onCancelUpscale);
  const processingIdRef = useRef<string | null>(null);
  cancelRef.current = onCancelUpscale;
  processingIdRef.current = items.find((item) => item.id === selectedId && item.status === 'processing')?.id || null;

  useEffect(() => {
    addUpscaleFile(initialFile);
    return () => {
      if (processingIdRef.current) cancelRef.current(processingIdRef.current);
      onExitWorkspace();
    };
  }, [initialFile, addUpscaleFile, onExitWorkspace]);

  if (!selectedId || !items.some((item) => item.id === selectedId)) {
    return <div className="grid min-h-[50vh] place-items-center text-sm text-white/60">Preparing the image for upscaling…</div>;
  }

  return (
    <UpscaleWorkspace
      items={items}
      selectedId={selectedId}
      onSelectId={setSelectedId}
      onRemoveId={onRemoveItem}
      onAddFile={addUpscaleFile}
      isLoading={modelLoading}
      modelProgress={modelProgress}
      onModelChange={onItemModelChange}
      onOptionsChange={onItemOptionsChange}
      onResetSettings={onResetItemSettings}
      onUpscale={onUpscaleItem}
      onCancel={onCancelUpscale}
      onDownload={onDownloadItem}
      onReset={onClearAll}
      onExitWorkspace={onExitWorkspace}
      onApplyToCanvas={onApplyToCanvas}
      inlineMode
    />
  );
}
