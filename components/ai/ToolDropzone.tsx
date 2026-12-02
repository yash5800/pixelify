'use client';

import { useCallback, useRef, useState } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import { ImagePlus, ShieldCheck, Sparkles, UploadCloud } from 'lucide-react';

interface ToolDropzoneProps {
  onFile: (file: File) => void;
  title: string;
  subtitle: string;
  hint: string;
  disabled?: boolean;
}

export default function ToolDropzone({
  onFile,
  title,
  subtitle,
  hint,
  disabled = false,
}: ToolDropzoneProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const reduced = useReducedMotion();

  const openPicker = useCallback(() => {
    if (!disabled) inputRef.current?.click();
  }, [disabled]);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      setDragging(false);
      if (disabled) return;
      const file = event.dataTransfer.files?.[0];
      if (file) onFile(file);
    },
    [disabled, onFile]
  );

  return (
    <motion.div
      initial={reduced ? false : { opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      onDragOver={(event) => {
        event.preventDefault();
        if (!disabled) setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={`relative flex min-h-[430px] flex-col items-center justify-center gap-6 overflow-hidden rounded-[24px] border border-dashed px-6 py-14 text-center transition-colors duration-300 ${
        dragging
          ? 'border-[#00FF85]/70 bg-[#00FF85]/[0.06]'
          : 'border-white/15 bg-white/[0.02] hover:border-white/25'
      }`}
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute left-1/2 top-0 h-64 w-64 -translate-x-1/2 -translate-y-1/2 rounded-full bg-[#00FF85]/10 blur-[90px]"
      />

      <motion.div
        animate={
          reduced
            ? undefined
            : dragging
              ? { scale: 1.08, rotate: -3 }
              : { scale: 1, rotate: 0 }
        }
        transition={{ type: 'spring', stiffness: 260, damping: 20 }}
        className="relative grid h-20 w-20 place-items-center rounded-[24px] border border-white/15 bg-white/[0.06] text-white shadow-[0_20px_60px_rgba(0,0,0,0.35)]"
      >
        <span className="absolute inset-0 rounded-[24px] bg-gradient-to-br from-white/10 to-transparent" />
        <ImagePlus size={30} strokeWidth={1.6} className="relative text-[#00FF85]" />
      </motion.div>

      <div className="relative max-w-md">
        <h2 className="text-xl font-semibold tracking-[-0.03em] text-white">
          {title}
        </h2>
        <p className="mt-2 text-sm leading-relaxed text-neutral-400">
          {subtitle}
        </p>
      </div>

      <div className="relative flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={openPicker}
          disabled={disabled}
          className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-6 text-sm font-semibold text-black transition-transform duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-50"
        >
          <UploadCloud size={16} strokeWidth={2.2} />
          Choose image
        </button>
        <span className="text-[11px] text-neutral-500">{hint}</span>
      </div>

      <div className="relative flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-[10px] font-medium uppercase tracking-[0.12em] text-neutral-500">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck size={12} className="text-[#00FF85]/80" />
          On-device
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Sparkles size={12} className="text-[#00FF85]/80" />
          No uploads
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-1 w-1 rounded-full bg-neutral-600" />
          Works offline after first load
        </span>
      </div>

      <input
        ref={inputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp,image/avif"
        className="sr-only"
        onChange={(event) => {
          const file = event.target.files?.[0];
          if (file) onFile(file);
          event.target.value = '';
        }}
      />
    </motion.div>
  );
}
