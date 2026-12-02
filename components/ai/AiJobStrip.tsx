'use client';

import { useRef } from 'react';
import { Check, Plus } from 'lucide-react';
import type { AiJobStatus } from '@/hooks/useAiJobs';
import type { SourceImage } from '@/utils/ai/image';

export interface AiJobStripItem {
  id: string;
  source: SourceImage;
  status: AiJobStatus;
  progress: number;
}

interface AiJobStripProps {
  jobs: AiJobStripItem[];
  selectedId: string | null;
  onSelect: (id: string) => void;
  onRemove: (id: string) => void;
  onAddFiles: (files: FileList | File[]) => void;
  accept: string;
  disabled?: boolean;
  addLabel?: string;
}

/**
 * Horizontal filmstrip shared by the AI tool workspaces. Mirrors the upscaler
 * strip: one stable add tile plus a thumbnail per job with live status.
 */
export default function AiJobStrip({
  jobs,
  selectedId,
  onSelect,
  onRemove,
  onAddFiles,
  accept,
  disabled = false,
  addLabel = 'Add',
}: AiJobStripProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  return (
    <div className="relative flex w-full flex-col items-center justify-center">
      <input
        ref={inputRef}
        type="file"
        accept={accept}
        multiple
        className="hidden"
        onChange={(event) => {
          const files = event.target.files;
          if (files && files.length > 0) onAddFiles(files);
          event.target.value = '';
        }}
      />

      <div className="flex max-w-full items-center justify-start gap-2.5 overflow-x-auto rounded-[20px] border border-[#262626] bg-[#141414] p-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={disabled}
          title="Add another image"
          className="group flex h-[68px] w-[68px] shrink-0 cursor-pointer flex-col items-center justify-center rounded-[10px] border border-dashed border-[#3a3a3a] bg-[#090909] text-[#999999] transition-colors hover:border-[#5a5a5a] hover:bg-[#1c1c1c] hover:text-[#ffffff] disabled:pointer-events-none disabled:opacity-40"
        >
          <Plus size={18} strokeWidth={2} />
          <span className="mt-1 text-[11px] font-medium tracking-[-0.11px]">
            {addLabel}
          </span>
        </button>

        {jobs.map((job) => {
          const selected = job.id === selectedId;
          const processing = job.status === 'processing';
          const completed = job.status === 'completed';
          const failed = job.status === 'error';

          return (
            <div key={job.id} className="group relative shrink-0">
              <button
                type="button"
                onClick={() => onSelect(job.id)}
                aria-label={`Show ${job.source.name}`}
                aria-current={selected ? 'true' : undefined}
                title={job.source.name}
                className={`relative block h-[68px] w-[68px] cursor-pointer overflow-hidden rounded-[10px] transition-all ${
                  selected
                    ? 'border border-[#0099ff] shadow-[0_0_0_3px_rgba(0,153,255,0.16)]'
                    : 'border border-[#262626] opacity-70 hover:border-[#444444] hover:opacity-100'
                }`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={job.source.url}
                  alt={job.source.name}
                  draggable={false}
                  className="h-full w-full select-none bg-[#1c1c1c] object-cover"
                />

                {processing ? (
                  <span className="absolute inset-0 flex flex-col items-center justify-center bg-black/70">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/20 border-t-white" />
                    <span className="mt-1 text-[9px] font-medium tabular-nums tracking-[-0.09px] text-[#ffffff]">
                      {Math.round(job.progress)}%
                    </span>
                  </span>
                ) : null}

                {completed ? (
                  <span className="absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#22c55e] text-black shadow-md">
                    <Check className="h-2.5 w-2.5 stroke-[3]" />
                  </span>
                ) : null}

                {failed ? (
                  <span className="absolute bottom-1 right-1 flex h-4 w-4 items-center justify-center rounded-full bg-[#ff5577] text-[9px] font-bold text-white shadow-md">
                    !
                  </span>
                ) : null}
              </button>

              <button
                type="button"
                onClick={(event) => {
                  event.stopPropagation();
                  onRemove(job.id);
                }}
                aria-label={`Remove ${job.source.name}`}
                title={`Remove ${job.source.name}`}
                className="absolute -right-1.5 -top-1.5 z-10 flex h-5 w-5 items-center justify-center rounded-full border border-[#262626] bg-[#090909] text-xs leading-none text-[#999999] opacity-100 transition-colors hover:bg-[#ffffff] hover:text-[#000000] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
              >
                ×
              </button>
            </div>
          );
        })}
      </div>
    </div>
  );
}
