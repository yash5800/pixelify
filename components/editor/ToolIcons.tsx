import React from 'react';

export function SelectCursorSvg({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M5 4l6.5 16 2.3-5.8L19.5 12 5 4z"
        stroke="#ffffff"
        strokeWidth="2.8"
        strokeLinejoin="round"
        fill="none"
        opacity="0.35"
      />
      <path
        d="M5 4l6.5 16 2.3-5.8L19.5 12 5 4z"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinejoin="round"
        fill="none"
      />
    </svg>
  );
}

export function DrawPencilSvg({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path
        d="M15.8 3.6l4.6 4.6-10.2 10.2-5.4 1.2 1.2-5.4L15.8 3.6z"
        fill="#ff5577"
        stroke="#ffffff"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M13.5 5.9l4.6 4.6" stroke="#ffffff" strokeWidth="1.5" />
      <path d="M5.4 16.5l2.1 2.1" stroke="#141414" strokeWidth="1.4" />
      <path
        d="M10.5 20.5c1.8-1.5 3.2-1.5 4.4 0 1.2 1.3 2.6 1.2 4.1-.3"
        stroke="#ff8aa3"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function PenNibSvg({
  color = '#0099ff',
  className = 'h-6 w-8',
}: {
  color?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 42 20" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="4" width="24" height="12" rx="2" fill="#e5e7eb" stroke="#ffffff" strokeWidth="1.1" />
      <rect x="7" y="4" width="2.5" height="12" fill={color} />
      <path d="M26 5l9 2.5v5L26 15V5z" fill="#cbd5e1" stroke="#ffffff" strokeWidth="1" />
      <path d="M35 7.5l5.5 2.5L35 12.5V7.5z" fill={color} stroke="#ffffff" strokeWidth="0.9" />
    </svg>
  );
}

export function MarkerNibSvg({
  color = '#ff5577',
  className = 'h-6 w-8',
}: {
  color?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 42 20" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="3.5" width="24" height="13" rx="2" fill="#e5e7eb" stroke="#ffffff" strokeWidth="1.1" />
      <rect x="7" y="3.5" width="3" height="13" fill={color} />
      <path d="M26 4.5l8 2.5v6l-8 2.5v-11z" fill="#d1d5db" stroke="#ffffff" strokeWidth="1" />
      <path d="M34 7l5.5 1.8c1 .3 1 2.1 0 2.4L34 13V7z" fill={color} stroke="#ffffff" strokeWidth="0.9" />
    </svg>
  );
}

export function HighlighterNibSvg({
  color = '#f59e0b',
  className = 'h-6 w-8',
}: {
  color?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 42 20" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="3" width="24" height="14" rx="2" fill="#e5e7eb" stroke="#ffffff" strokeWidth="1.1" />
      <rect x="7" y="3" width="3.5" height="14" fill={color} />
      <path d="M26 4.5l7 2v7l-7 2v-11z" fill="#cbd5e1" stroke="#ffffff" strokeWidth="1" />
      <path d="M33 6.5l6.5-1.2v9.4L33 13.5v-7z" fill={color} stroke="#ffffff" strokeWidth="0.9" />
    </svg>
  );
}

export function PinkEraserSvg({ className = 'h-6 w-8' }: { className?: string }) {
  return (
    <svg viewBox="0 0 42 20" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="3.5" width="24" height="13" rx="2.5" fill="#fb7185" stroke="#ffffff" strokeWidth="1.1" />
      <path d="M26 3.5h11a2.5 2.5 0 0 1 2.5 2.5v8a2.5 2.5 0 0 1-2.5 2.5H26v-13z" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.1" />
      <rect x="29.5" y="3.5" width="2.5" height="13" fill="#fda4af" />
    </svg>
  );
}

export function ShapesStackSvg({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="9.5" cy="9.5" r="5" fill="#94a3b8" stroke="#ffffff" strokeWidth="1.2" />
      <rect x="9.5" y="9.5" width="10" height="10" rx="2" fill="currentColor" stroke="#ffffff" strokeWidth="1.2" />
    </svg>
  );
}

export function LineDiagonalSvg({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <line x1="5" y1="19" x2="19" y2="5" stroke="#ffffff" strokeWidth="4.4" strokeLinecap="round" opacity="0.45" />
      <line x1="5" y1="19" x2="19" y2="5" stroke="#0099ff" strokeWidth="2.4" strokeLinecap="round" />
    </svg>
  );
}

export function StickyNoteSvg({
  color = '#fde047',
  foldColor = '#eab308',
  className = 'h-5 w-5',
}: {
  color?: string;
  foldColor?: string;
  className?: string;
}) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 4.5A1.5 1.5 0 0 1 5.5 3h13A1.5 1.5 0 0 1 20 4.5v10.2L14.7 20H5.5A1.5 1.5 0 0 1 4 18.5v-14z" fill={color} stroke="#ffffff" strokeWidth="1.2" />
      <path d="M14.7 20v-4.3a1 1 0 0 1 1-1H20L14.7 20z" fill={foldColor} stroke="#ffffff" strokeWidth="0.8" />
    </svg>
  );
}

export function SignatureScriptSvg({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    /* eslint-disable-next-line @next/next/no-img-element */
    <img
      src="/pen-svgrepo-com.svg"
      alt=""
      aria-hidden="true"
      draggable={false}
      className={`${className} object-contain [filter:drop-shadow(0_0_2px_rgba(255,255,255,0.55))]`}
    />
  );
}

export function TableGridSvg({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="#ffffff" strokeWidth="2.4" opacity="0.4" />
      <rect x="3.5" y="4.5" width="17" height="15" rx="2" stroke="#38bdf8" strokeWidth="1.6" />
      <path d="M3.5 9.5h17M3.5 14.5h17M9.2 4.5v15M14.8 4.5v15" stroke="#38bdf8" strokeWidth="1.4" />
    </svg>
  );
}

// Custom inline SVG cursors while drawing or erasing on canvas
export const PENCIL_CURSOR =
  `url("data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><path d="M3 21l1.6-5.2L17.4 3l3.6 3.6L8.2 19.4 3 21z" fill="%230099ff" stroke="%23ffffff" stroke-width="1.6"/></svg>'
  )}") 2 22, crosshair`;

export const ERASER_CURSOR =
  `url("data:image/svg+xml;utf8,${encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24"><rect x="4" y="8" width="16" height="10" rx="3" transform="rotate(-30 12 13)" fill="%23fb7185" stroke="%23ffffff" stroke-width="1.6"/></svg>'
  )}") 8 18, crosshair`;
