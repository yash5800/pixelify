'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Eraser, PenLine, Type } from 'lucide-react';

type Point = { x: number; y: number };

export interface SignatureResult {
  /** Normalized SVG path inside (0..viewBoxWidth, 0..viewBoxHeight) for hand-drawn signatures. */
  path?: string;
  viewBoxWidth?: number;
  viewBoxHeight?: number;
  strokeWidth?: number;
  /** Typed signature text, for the script-font route. */
  text?: string;
  fontFamily?: string;
  color: string;
}

interface SignaturePadProps {
  onInsert: (result: SignatureResult) => void;
}

const INK = ['#111111', '#0099ff', '#1d4ed8', '#b91c1c', '#047857', '#7c3aed', '#ffffff'];
const SCRIPT_FONTS = [
  { id: 'Dancing Script', label: 'Script', css: "'Dancing Script', cursive" },
  { id: 'Caveat', label: 'Natural', css: "'Caveat', cursive" },
  { id: 'Satisfy', label: 'Elegance', css: "'Satisfy', cursive" },
];

/**
 * Converts all drawn strokes in normalized [0..1] canvas coordinates into a single
 * cropped SVG path & natural viewBox preserving the exact stroke geometry & aspect ratio.
 */
function buildCroppedSignatureVector(
  strokes: Point[][],
  padW: number,
  padH: number,
  thickness: number
): { path: string; viewBoxWidth: number; viewBoxHeight: number } | null {
  const validStrokes = strokes.filter((s) => s.length >= 1);
  if (!validStrokes.length) return null;

  const pixelStrokes = validStrokes.map((s) =>
    s.map((pt) => ({ x: pt.x * padW, y: pt.y * padH }))
  );
  const allPts = pixelStrokes.flat();
  const minX = Math.min(...allPts.map((p) => p.x));
  const maxX = Math.max(...allPts.map((p) => p.x));
  const minY = Math.min(...allPts.map((p) => p.y));
  const maxY = Math.max(...allPts.map((p) => p.y));

  const pad = Math.max(4, thickness * 1.25);
  const viewBoxWidth = Math.max(24, Math.round((maxX - minX + pad * 2) * 10) / 10);
  const viewBoxHeight = Math.max(24, Math.round((maxY - minY + pad * 2) * 10) / 10);

  const round = (v: number) => Math.round(v * 100) / 100;
  const segments = pixelStrokes.map((stroke) => {
    const mapped = stroke.map((p) => ({
      x: p.x - minX + pad,
      y: p.y - minY + pad,
    }));
    if (mapped.length === 1) {
      return `M ${round(mapped[0].x)} ${round(mapped[0].y)} l 0.1 0.1`;
    }
    let d = `M ${round(mapped[0].x)} ${round(mapped[0].y)}`;
    for (let i = 1; i < mapped.length - 1; i += 1) {
      const cur = mapped[i];
      const next = mapped[i + 1];
      d += ` Q ${round(cur.x)} ${round(cur.y)} ${round((cur.x + next.x) / 2)} ${round((cur.y + next.y) / 2)}`;
    }
    const last = mapped[mapped.length - 1];
    return `${d} L ${round(last.x)} ${round(last.y)}`;
  });

  return {
    path: segments.join(' '),
    viewBoxWidth,
    viewBoxHeight,
  };
}

/**
 * Signature studio: draw cleanly on the pad or preview & type in loaded script fonts.
 * Preserves exact proportions, stroke width, and ink color on the canvas.
 */
export default function SignaturePad({ onInsert }: SignaturePadProps) {
  const [mode, setMode] = useState<'draw' | 'type'>('draw');
  const [color, setColor] = useState(INK[0]);
  const [thickness, setThickness] = useState(3);
  const [typed, setTyped] = useState('');
  const [fontId, setFontId] = useState(SCRIPT_FONTS[0].id);
  const [hasInk, setHasInk] = useState(false);
  const strokesRef = useRef<Point[][]>([]);
  const activeRef = useRef<Point[] | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const redraw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = window.devicePixelRatio || 1;
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    if (!width || !height) return;
    if (canvas.width !== Math.round(width * ratio) || canvas.height !== Math.round(height * ratio)) {
      canvas.width = Math.round(width * ratio);
      canvas.height = Math.round(height * ratio);
    }
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const all = [...strokesRef.current, ...(activeRef.current ? [activeRef.current] : [])];
    all.forEach((stroke) => {
      if (!stroke.length) return;
      ctx.beginPath();
      ctx.strokeStyle = color;
      ctx.lineWidth = thickness;
      if (stroke.length === 1) {
        ctx.arc(stroke[0].x * width, stroke[0].y * height, thickness / 2, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
        return;
      }
      ctx.moveTo(stroke[0].x * width, stroke[0].y * height);
      for (let index = 1; index < stroke.length - 1; index += 1) {
        const current = stroke[index];
        const next = stroke[index + 1];
        ctx.quadraticCurveTo(
          current.x * width,
          current.y * height,
          ((current.x + next.x) / 2) * width,
          ((current.y + next.y) / 2) * height
        );
      }
      const last = stroke[stroke.length - 1];
      ctx.lineTo(last.x * width, last.y * height);
      ctx.stroke();
    });
  }, [color, thickness]);

  useEffect(() => {
    redraw();
  }, [redraw]);

  useEffect(() => {
    const onResize = () => redraw();
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [redraw]);

  const pointFromEvent = (event: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = event.currentTarget.getBoundingClientRect();
    return {
      x: Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (event.clientY - rect.top) / rect.height)),
    };
  };

  const clear = () => {
    strokesRef.current = [];
    activeRef.current = null;
    setHasInk(false);
    redraw();
  };

  const insert = () => {
    if (mode === 'type') {
      const value = typed.trim();
      if (!value) return;
      const font = SCRIPT_FONTS.find((entry) => entry.id === fontId) || SCRIPT_FONTS[0];
      onInsert({ text: value, fontFamily: font.id, color });
      return;
    }
    const canvas = canvasRef.current;
    const padW = canvas?.clientWidth || 260;
    const padH = canvas?.clientHeight || 132;
    const vec = buildCroppedSignatureVector(strokesRef.current, padW, padH, thickness);
    if (!vec) return;
    onInsert({
      path: vec.path,
      viewBoxWidth: vec.viewBoxWidth,
      viewBoxHeight: vec.viewBoxHeight,
      strokeWidth: thickness,
      color,
    });
    clear();
  };

  const activeScript = SCRIPT_FONTS.find((f) => f.id === fontId) || SCRIPT_FONTS[0];

  return (
    <div className="flex w-full flex-col gap-3 overflow-hidden rounded-[14px] border border-[#262626] bg-[#141414] p-3">
      {/* Header + Draw/Type Segmented Control */}
      <div className="flex items-center justify-between gap-2">
        <span className="flex min-w-0 items-center gap-1.5 text-[12px] font-semibold text-white">
          <PenLine size={13} className="shrink-0 text-[#0099ff]" />
          <span className="truncate">Signature</span>
        </span>
        <div className="flex shrink-0 items-center rounded-full border border-[#262626] bg-[#090909] p-0.5">
          {(['draw', 'type'] as const).map((entry) => (
            <button
              key={entry}
              type="button"
              onClick={() => setMode(entry)}
              className={`inline-flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 text-[10.5px] font-medium capitalize transition-colors ${
                mode === entry ? 'bg-white text-black' : 'text-[#999999] hover:text-white'
              }`}
            >
              {entry === 'draw' ? <PenLine size={10} /> : <Type size={10} />}
              {entry}
            </button>
          ))}
        </div>
      </div>

      {mode === 'draw' ? (
        <>
          <div className="relative overflow-hidden rounded-[10px] border border-dashed border-[#333333] bg-white">
            <canvas
              ref={canvasRef}
              className="block h-[132px] w-full cursor-crosshair touch-none"
              onPointerDown={(event) => {
                event.currentTarget.setPointerCapture(event.pointerId);
                activeRef.current = [pointFromEvent(event)];
                setHasInk(true);
                redraw();
              }}
              onPointerMove={(event) => {
                if (!activeRef.current) return;
                activeRef.current = [...activeRef.current, pointFromEvent(event)];
                redraw();
              }}
              onPointerUp={() => {
                if (activeRef.current && activeRef.current.length >= 1) {
                  strokesRef.current = [...strokesRef.current, activeRef.current];
                }
                activeRef.current = null;
                redraw();
              }}
              onPointerCancel={() => {
                activeRef.current = null;
                redraw();
              }}
              aria-label="Draw your signature"
            />
            {!hasInk && (
              <span className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap border-t border-black/15 px-8 pt-1 text-[9.5px] uppercase tracking-[0.16em] text-black/35">
                Sign here
              </span>
            )}
          </div>

          {/* Ink Color Swatches (Wrapped inside bounds) */}
          <div className="space-y-2.5 rounded-[10px] border border-[#222222] bg-[#090909] p-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-[10.5px] font-medium text-[#999999]">Ink color</span>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                {INK.map((entry) => (
                  <button
                    key={entry}
                    type="button"
                    onClick={() => setColor(entry)}
                    aria-label={`Ink ${entry}`}
                    className={`h-5 w-5 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                      color === entry ? 'ring-2 ring-[#0099ff] ring-offset-1 ring-offset-[#090909]' : ''
                    } ${entry === '#ffffff' ? 'border-[#3f3f46]' : 'border-transparent'}`}
                    style={{ backgroundColor: entry }}
                  />
                ))}
              </div>
            </div>

            {/* Nib Thickness Slider (Full width, never overflows) */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[10.5px]">
                <span className="font-medium text-[#999999]">Nib size</span>
                <span className="font-mono text-[10.5px] text-white">{thickness}px</span>
              </div>
              <input
                type="range"
                min={1}
                max={8}
                step={0.5}
                value={thickness}
                onChange={(event) => setThickness(Number(event.target.value))}
                className="block h-1.5 w-full cursor-pointer accent-[#0099ff]"
                aria-label="Signature nib thickness"
              />
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={clear}
              disabled={!hasInk}
              className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] text-[11px] font-medium text-[#cccccc] transition-colors hover:text-white disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Eraser size={12} /> Clear
            </button>
            <button
              type="button"
              onClick={insert}
              disabled={!hasInk}
              className="inline-flex h-8 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white text-[11px] font-semibold text-black transition-transform hover:bg-white/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
            >
              <Check size={12} /> Add to canvas
            </button>
          </div>
        </>
      ) : (
        <>
          <input
            type="text"
            value={typed}
            onChange={(event) => setTyped(event.target.value)}
            placeholder="Type your name"
            className="h-9 w-full rounded-[10px] border border-[#262626] bg-[#090909] px-3 text-[12px] text-white outline-none placeholder:text-[#555555] focus:border-[#0099ff]"
          />

          {/* Live Typed Preview Box */}
          <div className="flex min-h-[68px] items-center justify-center overflow-hidden rounded-[10px] border border-dashed border-[#333333] bg-[#090909] px-3 py-2 text-center">
            <span
              className="truncate text-[26px] leading-tight"
              style={{
                fontFamily: activeScript.css,
                color: typed.trim() ? color : '#555555',
              }}
            >
              {typed.trim() || 'Your signature'}
            </span>
          </div>

          <div className="grid grid-cols-3 gap-1.5">
            {SCRIPT_FONTS.map((font) => (
              <button
                key={font.id}
                type="button"
                onClick={() => setFontId(font.id)}
                style={{ fontFamily: font.css }}
                className={`cursor-pointer truncate rounded-[9px] border px-2 py-1.5 text-[14px] transition-colors ${
                  fontId === font.id
                    ? 'border-[#0099ff] bg-[#0099ff]/15 text-white'
                    : 'border-[#262626] bg-[#090909] text-[#cccccc] hover:text-white'
                }`}
              >
                {font.label}
              </button>
            ))}
          </div>

          <div className="flex items-center justify-between gap-2 rounded-[10px] border border-[#222222] bg-[#090909] p-2.5">
            <span className="text-[10.5px] font-medium text-[#999999]">Ink</span>
            <div className="flex flex-wrap items-center justify-end gap-1.5">
              {INK.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => setColor(entry)}
                  aria-label={`Ink ${entry}`}
                  className={`h-5 w-5 cursor-pointer rounded-full border transition-transform hover:scale-110 ${
                    color === entry ? 'ring-2 ring-[#0099ff] ring-offset-1 ring-offset-[#090909]' : ''
                  } ${entry === '#ffffff' ? 'border-[#3f3f46]' : 'border-transparent'}`}
                  style={{ backgroundColor: entry }}
                />
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={insert}
            disabled={!typed.trim()}
            className="inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white text-[11px] font-semibold text-black transition hover:bg-white/90 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
          >
            <Check size={12} /> Add signature to canvas
          </button>
        </>
      )}
    </div>
  );
}
