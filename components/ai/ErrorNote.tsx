'use client';

import { AlertTriangle } from 'lucide-react';

interface ErrorNoteProps {
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

/** Inline, recoverable error shown in a tool rail. */
export default function ErrorNote({ message, actionLabel, onAction }: ErrorNoteProps) {
  return (
    <div
      role="alert"
      className="mt-3 flex items-start gap-2.5 rounded-[10px] border border-[#ff5577]/25 bg-[#ff5577]/[0.07] px-3 py-2.5 text-[12px] font-normal leading-[1.4] tracking-[-0.12px] text-[#ffffff]"
    >
      <AlertTriangle size={13} className="mt-0.5 shrink-0 text-[#ff5577]" />
      <div className="min-w-0 flex-1">
        <p>{message}</p>
        {actionLabel && onAction ? (
          <button
            type="button"
            onClick={onAction}
            className="mt-2 inline-flex min-h-8 items-center rounded-full bg-[#1c1c1c] px-3 text-[12px] font-medium leading-none tracking-[-0.12px] text-[#ffffff] transition-colors hover:bg-[#262626]"
          >
            {actionLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
