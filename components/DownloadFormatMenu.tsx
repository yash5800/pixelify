import { formatBytes } from '../lib/bgUtils';
import type { DownloadFormat } from '../lib/downloadSizes';

export interface DownloadFormatOption {
  format: DownloadFormat;
  label: string;
  tag: string;
  tagClass: string;
}

/**
 * One row of a download-format menu: format label on the left, the exact
 * encoded file size plus the format tag (HD / Web / Solid) on the right.
 * While sizes are being measured the size slot shows an ellipsis; if a
 * format cannot be encoded in this browser it shows an em dash.
 */
export default function DownloadFormatRow({
  option,
  size,
  measuring = false,
  onSelect,
  className = '',
}: {
  option: DownloadFormatOption;
  size?: number;
  measuring?: boolean;
  onSelect: (format: DownloadFormat) => void;
  className?: string;
}) {
  const sizeText =
    size != null ? formatBytes(size) : measuring ? '···' : '—';
  return (
    <button
      type="button"
      role="menuitem"
      onClick={() => onSelect(option.format)}
      aria-label={
        size != null
          ? `Download ${option.format.toUpperCase()} (${sizeText})`
          : `Download ${option.format.toUpperCase()}`
      }
      className={`flex cursor-pointer items-center justify-between rounded-[10px] px-3 py-2 text-left text-[13px] text-white transition-colors hover:bg-[#343642] ${className}`}
    >
      <span>{option.label}</span>
      <span className="flex items-center gap-2">
        <span className="font-mono text-[11px] tabular-nums text-white/55">{sizeText}</span>
        <span className={`min-w-6 text-right font-mono text-[11px] font-medium ${option.tagClass}`}>
          {option.tag}
        </span>
      </span>
    </button>
  );
}
