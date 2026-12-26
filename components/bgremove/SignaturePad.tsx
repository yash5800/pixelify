'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, ChevronDown, Trash2, Upload, X } from 'lucide-react';
import { ensureFontsLoaded } from '@/lib/lazyFonts';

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
  /** Uploaded signature image data URL. */
  imageDataUrl?: string;
  color: string;
}

interface SavedSignatureEntry {
  id: string;
  label: string;
  result: SignatureResult;
}

interface SignaturePadProps {
  onInsert: (result: SignatureResult) => void;
  onBack?: () => void;
  onClose?: () => void;
  fullBleed?: boolean;
  onNotify?: (tone: 'success' | 'info' | 'warning' | 'error', title: string, detail?: string) => void;
}

const SAVED_SIGNATURES_KEY = 'pixelify.studio.saved_signatures.v1';

const SCRIPT_FONTS = [
  { id: 'Great Vibes', label: 'Great Vibes', css: "'Great Vibes', cursive" },
  { id: 'Dancing Script', label: 'Dancing Script', css: "'Dancing Script', cursive" },
  { id: 'Allura', label: 'Allura', css: "'Allura', cursive" },
  { id: 'Alex Brush', label: 'Alex Brush', css: "'Alex Brush', cursive" },
  { id: 'Satisfy', label: 'Satisfy', css: "'Satisfy', cursive" },
  { id: 'Sacramento', label: 'Sacramento', css: "'Sacramento', cursive" },
  { id: 'Caveat', label: 'Caveat', css: "'Caveat', cursive" },
  { id: 'Pacifico', label: 'Pacifico', css: "'Pacifico', cursive" },
  { id: 'Mr Dafoe', label: 'Mr Dafoe', css: "'Mr Dafoe', cursive" },
];

const QUICK_INK = ['#000000', '#1d4ed8', '#b91c1c', '#047857'];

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

  return { path: segments.join(' '), viewBoxWidth, viewBoxHeight };
}

function loadSavedSignatures(): SavedSignatureEntry[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(SAVED_SIGNATURES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveSignaturesList(list: SavedSignatureEntry[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(SAVED_SIGNATURES_KEY, JSON.stringify(list.slice(0, 12)));
  } catch {
    /* ignore quota errors */
  }
}

export default function SignaturePad({
  onInsert,
  onBack,
  onClose,
  fullBleed = false,
  onNotify,
}: SignaturePadProps) {
  const [mode, setMode] = useState<'text' | 'draw' | 'upload'>('text');
  const [fullName, setFullName] = useState('');
  const [fontId, setFontId] = useState(SCRIPT_FONTS[0].id);
  const [fontDropdownOpen, setFontDropdownOpen] = useState(false);
  const [color, setColor] = useState('#000000');
  const [thickness, setThickness] = useState(2);
  const [saveSignature, setSaveSignature] = useState(true);
  const [hasInk, setHasInk] = useState(false);
  const [uploadedDataUrl, setUploadedDataUrl] = useState<string | null>(null);
  const [savedList, setSavedList] = useState<SavedSignatureEntry[]>([]);

  const strokesRef = useRef<Point[][]>([]);
  const activeRef = useRef<Point[] | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fontMenuRef = useRef<HTMLDivElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    ensureFontsLoaded(SCRIPT_FONTS.map((f) => f.id));
    setSavedList(loadSavedSignatures());
  }, []);

  useEffect(() => {
    if (!fontDropdownOpen) return;
    const onDown = (e: PointerEvent) => {
      if (!fontMenuRef.current?.contains(e.target as Node)) setFontDropdownOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [fontDropdownOpen]);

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
      for (let i = 1; i < stroke.length - 1; i += 1) {
        const cur = stroke[i];
        const next = stroke[i + 1];
        ctx.quadraticCurveTo(
          cur.x * width,
          cur.y * height,
          ((cur.x + next.x) / 2) * width,
          ((cur.y + next.y) / 2) * height
        );
      }
      const last = stroke[stroke.length - 1];
      ctx.lineTo(last.x * width, last.y * height);
      ctx.stroke();
    });
  }, [color, thickness]);

  useEffect(() => {
    if (mode === 'draw') redraw();
  }, [mode, redraw]);

  useEffect(() => {
    const onResize = () => {
      if (mode === 'draw') redraw();
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, [mode, redraw]);

  const pointFrom = (e: React.PointerEvent<HTMLCanvasElement>): Point => {
    const rect = e.currentTarget.getBoundingClientRect();
    return {
      x: Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width)),
      y: Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height)),
    };
  };

  const handleStart = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    activeRef.current = [pointFrom(e)];
    setHasInk(true);
    redraw();
  };

  const handleMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (!activeRef.current) return;
    activeRef.current.push(pointFrom(e));
    redraw();
  };

  const handleEnd = () => {
    if (!activeRef.current) return;
    strokesRef.current.push(activeRef.current);
    activeRef.current = null;
    redraw();
  };

  const handleUndo = () => {
    if (!strokesRef.current.length) return;
    strokesRef.current.pop();
    setHasInk(strokesRef.current.length > 0);
    redraw();
  };

  const handleClear = () => {
    strokesRef.current = [];
    activeRef.current = null;
    setHasInk(false);
    redraw();
    onNotify?.('info', 'Signature cleared');
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      onNotify?.('warning', 'Unsupported file', 'Upload a PNG, JPEG, WebP, or SVG image.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedDataUrl(reader.result);
        onNotify?.('success', 'Signature image loaded');
      }
    };
    reader.readAsDataURL(file);
  };

  const persistIfRequested = (label: string, result: SignatureResult) => {
    if (!saveSignature) return;
    const next: SavedSignatureEntry[] = [
      { id: `sig-${Date.now().toString(36)}`, label, result },
      ...savedList,
    ].slice(0, 12);
    setSavedList(next);
    saveSignaturesList(next);
  };

  const handleAdd = () => {
    if (mode === 'text') {
      const value = fullName.trim();
      if (!value) {
        onNotify?.('warning', 'Enter your name first');
        return;
      }
      const res: SignatureResult = { text: value, fontFamily: fontId, color };
      persistIfRequested(value, res);
      onInsert(res);
      return;
    }

    if (mode === 'draw') {
      const canvas = canvasRef.current;
      const vector = buildCroppedSignatureVector(
        strokesRef.current,
        canvas?.clientWidth || 280,
        canvas?.clientHeight || 160,
        thickness
      );
      if (!vector) {
        onNotify?.('warning', 'Draw your signature first');
        return;
      }
      const res: SignatureResult = {
        path: vector.path,
        viewBoxWidth: vector.viewBoxWidth,
        viewBoxHeight: vector.viewBoxHeight,
        strokeWidth: thickness,
        color,
      };
      persistIfRequested('Drawn signature', res);
      onInsert(res);
      return;
    }

    if (!uploadedDataUrl) {
      onNotify?.('warning', 'Upload a signature image first');
      return;
    }
    const res: SignatureResult = { imageDataUrl: uploadedDataUrl, color };
    persistIfRequested('Uploaded signature', res);
    onInsert(res);
  };

  const deleteSaved = (id: string) => {
    const next = savedList.filter((s) => s.id !== id);
    setSavedList(next);
    saveSignaturesList(next);
    onNotify?.('info', 'Saved signature removed');
  };

  const activeFont = SCRIPT_FONTS.find((f) => f.id === fontId) || SCRIPT_FONTS[0];
  const canAdd =
    mode === 'text'
      ? Boolean(fullName.trim())
      : mode === 'draw'
        ? hasInk
        : Boolean(uploadedDataUrl);

  return (
    <div className={`flex w-full flex-col ${fullBleed ? 'h-full bg-[#141414]' : ''}`}>
      {/* Header (shown in full-rail mode matching Images 8–10) */}
      {(onBack || onClose || fullBleed) && (
        <div className="flex items-center justify-between px-4 pb-2 pt-3.5">
          <div className="flex items-center gap-2">
            {onBack && (
              <button
                type="button"
                onClick={onBack}
                aria-label="Back"
                className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#cccccc] transition hover:bg-[#1c1c1c] hover:text-white"
              >
                <ArrowLeft size={16} />
              </button>
            )}
            <h2 className="text-[15px] font-semibold tracking-tight text-white">
              Create signature
            </h2>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close Create signature"
              className="grid h-7 w-7 cursor-pointer place-items-center rounded-full text-[#999999] transition hover:bg-[#1c1c1c] hover:text-white"
            >
              <X size={16} />
            </button>
          )}
        </div>
      )}

      {/* Segmented Underline Tabs: Text | Draw | Upload */}
      <div className="grid w-full grid-cols-3 border-b border-[#262626]">
        {([
          { id: 'text' as const, label: 'Text' },
          { id: 'draw' as const, label: 'Draw' },
          { id: 'upload' as const, label: 'Upload' },
        ]).map((tab) => {
          const active = mode === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setMode(tab.id)}
              className={`relative cursor-pointer py-2.5 text-[12.5px] font-semibold transition-colors ${
                active ? 'text-white' : 'text-[#888888] hover:text-white'
              }`}
            >
              {tab.label}
              {active && (
                <span className="absolute inset-x-0 bottom-0 h-[2px] rounded-full bg-[#a855f7]" />
              )}
            </button>
          );
        })}
      </div>

      {/* Main Content — crisp edge-to-edge layout */}
      <div
        className={`studio-hover-scroll min-h-0 flex-1 space-y-4 overflow-y-auto ${
          fullBleed ? 'p-4' : 'py-3'
        }`}
      >
        {mode === 'text' && (
          <>
            {/* Live Crystal Preview Box */}
            <div className="flex min-h-[148px] w-full items-center justify-center overflow-x-auto overflow-y-visible rounded-[14px] border border-[#2e2e34] bg-white px-5 py-6 shadow-inner">
              {(() => {
                const display = fullName.trim() || 'Your Name';
                const autoSize = Math.max(24, Math.min(44, Math.round(340 / Math.max(8, display.length))));
                return (
                  <span
                    className="inline-block whitespace-nowrap py-2 text-center leading-[1.7]"
                    style={{
                      fontFamily: activeFont.css,
                      fontSize: `${autoSize}px`,
                      color,
                    }}
                  >
                    {display}
                  </span>
                );
              })()}
            </div>

            <label className="block space-y-1.5">
              <span className="text-[12px] font-semibold text-white">Full name</span>
              <input
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Enter your full name"
                className="studio-no-focus-ring h-10 w-full rounded-[11px] border border-[#303036] bg-[#090909] px-3 text-[13px] text-white outline-none transition focus:border-[#a855f7] placeholder:text-[#555555]"
              />
            </label>

            {/* Font Dropdown */}
            <div ref={fontMenuRef} className="relative space-y-1.5">
              <span className="block text-[12px] font-semibold text-white">Font</span>
              <button
                type="button"
                onClick={() => setFontDropdownOpen((v) => !v)}
                className="flex h-10 w-full cursor-pointer items-center justify-between rounded-[11px] border border-[#303036] bg-[#090909] px-3 text-left text-white transition hover:border-[#a855f7]/60"
              >
                <span className="text-[16px] leading-none" style={{ fontFamily: activeFont.css }}>
                  {activeFont.label}
                </span>
                <ChevronDown
                  size={14}
                  className={`text-[#888888] transition-transform ${
                    fontDropdownOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>
              {fontDropdownOpen && (
                <div className="studio-popover origin-top absolute inset-x-0 top-[calc(100%+6px)] z-40 max-h-56 overflow-y-auto rounded-[12px] border border-[#303036] bg-[#16161a] p-1">
                  {SCRIPT_FONTS.map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => {
                        setFontId(f.id);
                        setFontDropdownOpen(false);
                      }}
                      className={`flex w-full cursor-pointer items-center justify-between rounded-[9px] px-3 py-2 text-left transition ${
                        fontId === f.id
                          ? 'bg-[#a855f7]/20 text-white'
                          : 'text-[#d4d4dc] hover:bg-[#1c1c1c]'
                      }`}
                    >
                      <span className="text-[17px]" style={{ fontFamily: f.css }}>
                        {f.label}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        )}

        {mode === 'draw' && (
          <>
            {/* Crisp White Drawing Pad */}
            <div className="relative h-40 w-full overflow-hidden rounded-[14px] border border-[#2e2e34] bg-white shadow-inner">
              {!hasInk && (
                <div className="pointer-events-none absolute inset-0 flex items-center justify-center text-[13px] font-medium text-[#8a8a93]">
                  Draw your signature here
                </div>
              )}
              <canvas
                ref={canvasRef}
                onPointerDown={handleStart}
                onPointerMove={handleMove}
                onPointerUp={handleEnd}
                onPointerCancel={handleEnd}
                style={{ cursor: 'url("/pen-cursor.svg") 3 24, crosshair' }}
                className="h-full w-full touch-none"
                aria-label="Draw your signature"
              />
            </div>

            {/* Side-by-side Undo & Clear Signature */}
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={!hasInk}
                onClick={handleUndo}
                className="flex h-9 cursor-pointer items-center justify-center rounded-[10px] border border-[#303036] bg-[#1c1c1c] text-[12px] font-semibold text-white transition hover:border-[#a855f7]/60 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Undo
              </button>
              <button
                type="button"
                disabled={!hasInk}
                onClick={handleClear}
                className="flex h-9 cursor-pointer items-center justify-center rounded-[10px] border border-[#303036] bg-[#1c1c1c] text-[12px] font-semibold text-white transition hover:border-[#ff5577]/60 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Clear Signature
              </button>
            </div>

            {/* Weight Slider + Numeric Box */}
            <div className="space-y-1.5">
              <span className="block text-[12px] font-semibold text-white">Weight</span>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={10}
                  step={1}
                  value={thickness}
                  onChange={(e) => setThickness(Number(e.target.value))}
                  className="flex-1 cursor-pointer accent-[#a855f7]"
                />
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={thickness}
                  onChange={(e) =>
                    setThickness(Math.max(1, Math.min(10, Number(e.target.value) || 1)))
                  }
                  className="studio-no-focus-ring h-9 w-12 rounded-[9px] border border-[#303036] bg-[#090909] text-center text-[12.5px] font-semibold text-white outline-none focus:border-[#a855f7]"
                />
              </div>
            </div>
          </>
        )}

        {mode === 'upload' && (
          <>
            <input
              ref={uploadInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/svg+xml"
              onChange={handleFileChange}
              className="hidden"
            />
            {uploadedDataUrl ? (
              <div className="relative flex h-40 w-full items-center justify-center overflow-hidden rounded-[14px] border border-[#2e2e34] bg-white p-3">
                <img
                  src={uploadedDataUrl}
                  alt="Uploaded signature preview"
                  className="max-h-full max-w-full object-contain"
                />
                <button
                  type="button"
                  onClick={() => setUploadedDataUrl(null)}
                  aria-label="Remove uploaded signature"
                  className="absolute right-2 top-2 grid h-7 w-7 cursor-pointer place-items-center rounded-full bg-black/75 text-white hover:bg-[#ff5577]"
                >
                  <X size={13} />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => uploadInputRef.current?.click()}
                className="flex h-40 w-full cursor-pointer flex-col items-center justify-center gap-2 rounded-[14px] border border-dashed border-[#3a3a42] bg-[#1c1c1c] text-[#b4b4bc] transition hover:border-[#a855f7] hover:text-white"
              >
                <Upload size={22} />
                <span className="text-[13px] font-medium">Upload a signature image</span>
                <span className="text-[10.5px] text-[#777777]">PNG, JPEG, WebP, or SVG</span>
              </button>
            )}
          </>
        )}

        {/* Color Swatches (Text & Draw tabs) */}
        {mode !== 'upload' && (
          <div className="space-y-1.5">
            <span className="block text-[12px] font-semibold text-white">Color</span>
            <div className="flex items-center gap-2">
              {QUICK_INK.map((hex) => {
                const active = color.toLowerCase() === hex.toLowerCase();
                return (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => setColor(hex)}
                    aria-label={`Ink color ${hex}`}
                    className={`h-8 w-8 cursor-pointer rounded-full border border-white/20 transition-transform hover:scale-105 ${
                      active ? 'ring-2 ring-[#a855f7] ring-offset-2 ring-offset-[#141414]' : ''
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                );
              })}
              <label
                title="Custom ink color"
                className="relative grid h-8 w-8 cursor-pointer place-items-center rounded-full border border-white/20"
                style={{
                  background:
                    'conic-gradient(#ff3b30, #ff9500, #ffcc00, #34c759, #00c7be, #007aff, #af52de, #ff3b30)',
                }}
              >
                <span className="h-3.5 w-3.5 rounded-full bg-white shadow-sm" />
                <input
                  type="color"
                  value={color}
                  onChange={(e) => setColor(e.target.value)}
                  className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                />
              </label>
            </div>
          </div>
        )}

        {/* Save Signature Toggle (crisp white full-travel pill) */}
        <div className="flex items-center gap-3 pt-1">
          <button
            type="button"
            role="switch"
            aria-checked={saveSignature}
            aria-label="Save signature for reuse"
            onClick={() => setSaveSignature((v) => !v)}
            className={`studio-no-focus-ring relative inline-flex h-6 w-11 shrink-0 cursor-pointer items-center rounded-full border p-[2px] transition-colors duration-150 ${
              saveSignature ? 'border-white bg-white' : 'border-[#3f3f46] bg-[#26262a]'
            }`}
          >
            <span
              className={`block h-[18px] w-[18px] rounded-full shadow-sm transition-transform duration-150 ease-out ${
                saveSignature ? 'translate-x-[20px] bg-[#0a0a0a]' : 'translate-x-0 bg-[#e4e4e7]'
              }`}
            />
          </button>
          <span className="text-[12.5px] font-medium text-[#e5e5e5]">Save signature</span>
        </div>

        {/* Full-Width Primary Add Signature CTA */}
        <button
          type="button"
          disabled={!canAdd}
          onClick={handleAdd}
          className="flex h-11 w-full cursor-pointer items-center justify-center rounded-[12px] bg-[#8b5cf6] text-[13px] font-semibold text-white shadow-sm transition hover:bg-[#7c3aed] active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Add signature
        </button>

        {/* Saved Signatures Reuse Strip */}
        {savedList.length > 0 && (
          <section className="space-y-2 border-t border-[#262626] pt-3.5">
            <h3 className="text-[11.5px] font-semibold text-[#a1a1aa]">Saved signatures</h3>
            <div className="grid grid-cols-2 gap-2">
              {savedList.map((entry) => (
                <div
                  key={entry.id}
                  className="group relative flex h-16 items-center justify-center overflow-hidden rounded-[10px] border border-[#262626] bg-white p-2"
                >
                  <button
                    type="button"
                    onClick={() => onInsert(entry.result)}
                    title={`Insert ${entry.label}`}
                    className="flex h-full w-full cursor-pointer items-center justify-center"
                  >
                    {entry.result.imageDataUrl ? (
                      <img
                        src={entry.result.imageDataUrl}
                        alt={entry.label}
                        className="max-h-full max-w-full object-contain"
                      />
                    ) : entry.result.path ? (
                      <svg
                        viewBox={`0 0 ${entry.result.viewBoxWidth || 200} ${entry.result.viewBoxHeight || 80}`}
                        className="max-h-full max-w-full"
                        fill="none"
                      >
                        <path
                          d={entry.result.path}
                          stroke={entry.result.color}
                          strokeWidth={entry.result.strokeWidth || 2.5}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <span
                        className="truncate text-[20px] leading-none"
                        style={{
                          fontFamily: entry.result.fontFamily || 'Great Vibes',
                          color: entry.result.color,
                        }}
                      >
                        {entry.result.text}
                      </span>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteSaved(entry.id)}
                    aria-label="Delete saved signature"
                    className="absolute right-1 top-1 hidden h-5 w-5 cursor-pointer place-items-center rounded-full bg-black/80 text-white hover:bg-[#ff5577] group-hover:grid"
                  >
                    <Trash2 size={10} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
