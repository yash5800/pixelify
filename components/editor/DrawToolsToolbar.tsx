'use client';

import { useState } from 'react';
import {
  AlignJustify,
  Circle,
  Diamond,
  Hexagon,
  Pentagon,
  Square,
  Star,
  Triangle,
  Type,
  X,
} from 'lucide-react';
import { COLOR_PALETTE } from '@/components/bgremove/DesignAssets';
import type { BrushId } from '@/components/bgremove/elementSpecs';
import {
  DrawPencilSvg,
  HighlighterNibSvg,
  LineDiagonalSvg,
  MarkerNibSvg,
  PenNibSvg,
  PinkEraserSvg,
  SelectCursorSvg,
  ShapesStackSvg,
  SignatureScriptSvg,
  StickyNoteSvg,
  TableGridSvg,
} from './ToolIcons';

export type ActiveDrawTool = 'select' | BrushId | 'eraser';
type FlyoutKind = 'draw' | 'shapes' | 'lines' | 'sticky' | null;

export interface ToolShapeOption {
  id: string;
  label: string;
  kind: 'rect' | 'circle' | 'element';
  borderRadius?: number;
  elementKey?: string;
  path?: string;
}

export const TOOL_SHAPES: ToolShapeOption[] = [
  { id: 'square', label: 'Square', kind: 'rect', borderRadius: 0 },
  { id: 'rounded', label: 'Rounded Square', kind: 'rect', borderRadius: 24 },
  { id: 'circle', label: 'Circle', kind: 'circle' },
  {
    id: 'triangle-up',
    label: 'Triangle Up',
    kind: 'element',
    elementKey: 'shape-triangle-up',
    path: 'M12 3L22 20H2L12 3z',
  },
  {
    id: 'triangle-down',
    label: 'Triangle Down',
    kind: 'element',
    elementKey: 'shape-triangle-down',
    path: 'M2 4h20L12 21 2 4z',
  },
  {
    id: 'diamond',
    label: 'Diamond',
    kind: 'element',
    elementKey: 'shape-diamond',
    path: 'M12 2l9 10-9 10-9-10 9-10z',
  },
  {
    id: 'pentagon',
    label: 'Pentagon',
    kind: 'element',
    elementKey: 'shape-pentagon',
    path: 'M12 2l9.5 6.9-3.6 11.1H6.1L2.5 8.9 12 2z',
  },
  {
    id: 'hexagon',
    label: 'Hexagon',
    kind: 'element',
    elementKey: 'hexagon',
    path: 'M12 2l8.5 5v10L12 22l-8.5-5V7L12 2z',
  },
  {
    id: 'star',
    label: 'Star',
    kind: 'element',
    elementKey: 'star',
    path: 'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z',
  },
];

export const STICKY_NOTE_SWATCHES = [
  { bg: '#fde047', fold: '#eab308', text: '#18181b', name: 'Yellow Sticky' },
  { bg: '#fb923c', fold: '#ea580c', text: '#18181b', name: 'Orange Sticky' },
  { bg: '#ff5577', fold: '#e11d48', text: '#ffffff', name: 'Coral Sticky' },
  { bg: '#38bdf8', fold: '#0284c7', text: '#090909', name: 'Sky Sticky' },
  { bg: '#4ade80', fold: '#16a34a', text: '#090909', name: 'Mint Sticky' },
  { bg: '#c084fc', fold: '#9333ea', text: '#ffffff', name: 'Violet Sticky' },
];

interface DrawToolsToolbarProps {
  activeTool: ActiveDrawTool;
  brushColor: string;
  brushWidth: number;
  onSelectTool: (tool: ActiveDrawTool) => void;
  onBrushColorChange: (color: string) => void;
  onBrushWidthChange: (width: number) => void;
  onQuickAddShape: (shape: ToolShapeOption) => void;
  onQuickAddLine: (variant: 'straight' | 'curved' | 'elbow') => void;
  onQuickAddSticky: (bgHex: string, textHex: string) => void;
  onQuickAddText: () => void;
  onOpenSignature: () => void;
  onQuickAddTable: () => void;
  onClose: () => void;
}

export default function DrawToolsToolbar({
  activeTool,
  brushColor,
  brushWidth,
  onSelectTool,
  onBrushColorChange,
  onBrushWidthChange,
  onQuickAddShape,
  onQuickAddLine,
  onQuickAddSticky,
  onQuickAddText,
  onOpenSignature,
  onQuickAddTable,
  onClose,
}: DrawToolsToolbarProps) {
  const [flyout, setFlyout] = useState<FlyoutKind>(null);
  const [weightOpen, setWeightOpen] = useState(false);

  const toggleFlyout = (kind: Exclude<FlyoutKind, null>) => {
    setWeightOpen(false);
    setFlyout((cur) => (cur === kind ? null : kind));
  };

  return (
    <div
      className="absolute left-3 top-1/2 z-30 flex -translate-y-1/2 items-center gap-2"
      aria-label="Tools dock"
    >
      {/* PRIMARY VERTICAL DOCK */}
      <div className="relative flex flex-col items-center gap-1 rounded-[18px] border border-[#262626] bg-[#141414]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl">
        {/* Close X placed OUTSIDE top-right corner of the tools box */}
        <button
          type="button"
          onClick={onClose}
          title="Close tools dock"
          aria-label="Close tools dock"
          className="absolute -right-3 -top-3 z-10 grid h-7 w-7 cursor-pointer place-items-center rounded-full border border-white/25 bg-[#1c1c1c] text-white shadow-lg transition hover:border-white hover:bg-[#2a2a2f] active:scale-95"
        >
          <X size={13} />
        </button>

        {/* 1. Select Cursor (Default active tool) */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('select');
            setFlyout(null);
          }}
          title="Select & Move"
          className={`grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] transition-colors ${
            activeTool === 'select' && flyout === null
              ? 'bg-[#fb923c]/20 text-[#fb923c] ring-1 ring-[#fb923c]/60'
              : 'text-[#e5e5e5] hover:bg-[#1c1c1c]'
          }`}
        >
          <SelectCursorSvg />
        </button>

        {/* 2. Draw Pencil / Brushes */}
        <button
          type="button"
          onClick={() => {
            if (activeTool === 'select') onSelectTool('pen');
            toggleFlyout('draw');
          }}
          title="Draw & Eraser"
          className={`grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] transition-colors ${
            flyout === 'draw' || activeTool !== 'select'
              ? 'bg-[#1c1c1c] ring-1 ring-[#0099ff]/60'
              : 'hover:bg-[#1c1c1c]'
          }`}
        >
          <DrawPencilSvg />
        </button>

        {/* 3. Shapes */}
        <button
          type="button"
          onClick={() => toggleFlyout('shapes')}
          title="Shapes"
          className={`grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] transition-colors ${
            flyout === 'shapes'
              ? 'bg-[#1c1c1c] text-white ring-1 ring-[#0099ff]/60'
              : 'text-[#e5e5e5] hover:bg-[#1c1c1c]'
          }`}
        >
          <ShapesStackSvg />
        </button>

        {/* 4. Lines */}
        <button
          type="button"
          onClick={() => toggleFlyout('lines')}
          title="Lines & Connectors"
          className={`grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] transition-colors ${
            flyout === 'lines'
              ? 'bg-[#1c1c1c] ring-1 ring-[#0099ff]/60'
              : 'hover:bg-[#1c1c1c]'
          }`}
        >
          <LineDiagonalSvg />
        </button>

        {/* 5. Sticky Notes */}
        <button
          type="button"
          onClick={() => toggleFlyout('sticky')}
          title="Sticky notes"
          className={`grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] transition-colors ${
            flyout === 'sticky'
              ? 'bg-[#1c1c1c] ring-1 ring-[#0099ff]/60'
              : 'hover:bg-[#1c1c1c]'
          }`}
        >
          <StickyNoteSvg />
        </button>

        {/* 6. Text */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('select');
            onQuickAddText();
          }}
          title="Add text"
          className="grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] text-[#d44df0] hover:bg-[#1c1c1c]"
        >
          <Type size={18} />
        </button>

        {/* 7. Signature */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('select');
            onOpenSignature();
          }}
          title="Create signature"
          className="grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] text-[#e5e5e5] hover:bg-[#1c1c1c]"
        >
          <SignatureScriptSvg />
        </button>

        {/* 8. Real Interactive Table */}
        <button
          type="button"
          onClick={() => {
            onSelectTool('select');
            onQuickAddTable();
          }}
          title="Add editable table"
          className="grid h-10 w-10 cursor-pointer place-items-center rounded-[12px] hover:bg-[#1c1c1c]"
        >
          <TableGridSvg />
        </button>
      </div>

      {/* SECONDARY FLYOUT BAR (Matches Images 1, 2, 3, 4) */}
      {flyout === 'draw' && (
        <div className="studio-popover-right relative flex flex-col items-center gap-1.5 rounded-[18px] border border-[#262626] bg-[#141414]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <button
            type="button"
            onClick={() => onSelectTool('pen')}
            title="Pen"
            className={`grid h-9 w-10 cursor-pointer place-items-center rounded-[10px] transition ${
              activeTool === 'pen' ? 'bg-[#0099ff]/20 ring-1 ring-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <PenNibSvg color={brushColor} />
          </button>
          <button
            type="button"
            onClick={() => onSelectTool('marker')}
            title="Marker"
            className={`grid h-9 w-10 cursor-pointer place-items-center rounded-[10px] transition ${
              activeTool === 'marker' ? 'bg-[#0099ff]/20 ring-1 ring-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <MarkerNibSvg color={brushColor} />
          </button>
          <button
            type="button"
            onClick={() => onSelectTool('highlighter')}
            title="Highlighter"
            className={`grid h-9 w-10 cursor-pointer place-items-center rounded-[10px] transition ${
              activeTool === 'highlighter' ? 'bg-[#0099ff]/20 ring-1 ring-[#0099ff]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <HighlighterNibSvg color={brushColor} />
          </button>
          <button
            type="button"
            onClick={() => onSelectTool('eraser')}
            title="Eraser"
            className={`grid h-9 w-10 cursor-pointer place-items-center rounded-[10px] transition ${
              activeTool === 'eraser' ? 'bg-[#ff5577]/20 ring-1 ring-[#ff5577]' : 'hover:bg-[#1c1c1c]'
            }`}
          >
            <PinkEraserSvg />
          </button>

          <div className="h-px w-7 bg-[#262626]" />

          {/* Ink Color Picker Dot */}
          <label
            title="Ink color"
            className="relative grid h-7 w-7 cursor-pointer place-items-center rounded-full border-2 border-white/25"
            style={{ backgroundColor: brushColor }}
          >
            <input
              type="color"
              value={brushColor}
              onChange={(e) => onBrushColorChange(e.target.value)}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          <div className="grid grid-cols-2 gap-1">
            {['#0099ff', '#ff5577', '#00ff85', '#ffffff'].map((hex) => (
              <button
                key={hex}
                type="button"
                onClick={() => onBrushColorChange(hex)}
                className={`h-3 w-3 cursor-pointer rounded-full border border-white/25 ${
                  brushColor.toLowerCase() === hex ? 'ring-1 ring-[#0099ff]' : ''
                }`}
                style={{ backgroundColor: hex }}
              />
            ))}
          </div>

          {/* Stroke Weight Trigger (Image 1) */}
          <button
            type="button"
            onClick={() => setWeightOpen((v) => !v)}
            title="Stroke weight"
            className={`grid h-8 w-8 cursor-pointer place-items-center rounded-[10px] transition ${
              weightOpen ? 'bg-[#0099ff]/20 text-[#0099ff]' : 'text-[#cccccc] hover:bg-[#1c1c1c]'
            }`}
          >
            <AlignJustify size={15} />
          </button>

          {weightOpen && (
            <div className="absolute bottom-0 left-[calc(100%+10px)] w-56 rounded-[15px] border border-[#262626] bg-[#141414] p-3.5 shadow-[0_20px_50px_rgba(0,0,0,0.85)]">
              <div className="mb-2 text-[12px] font-medium text-white">Weight</div>
              <div className="flex items-center gap-3">
                <input
                  type="range"
                  min={1}
                  max={48}
                  value={brushWidth}
                  onChange={(e) => onBrushWidthChange(Number(e.target.value))}
                  className="flex-1 cursor-pointer accent-[#0099ff]"
                />
                <input
                  type="number"
                  min={1}
                  max={48}
                  value={brushWidth}
                  onChange={(e) =>
                    onBrushWidthChange(Math.max(1, Math.min(48, Number(e.target.value) || 1)))
                  }
                  className="h-9 w-12 rounded-[9px] border border-[#262626] bg-[#090909] text-center text-[12px] font-semibold text-white outline-none focus:border-[#0099ff]"
                />
              </div>
            </div>
          )}
        </div>
      )}

      {flyout === 'shapes' && (
        <div className="studio-popover-right studio-hover-scroll flex max-h-[340px] flex-col items-center gap-1.5 overflow-y-auto rounded-[18px] border border-[#262626] bg-[#141414]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          {TOOL_SHAPES.map((shape) => (
            <button
              key={shape.id}
              type="button"
              onClick={() => {
                onSelectTool('select');
                onQuickAddShape(shape);
              }}
              title={shape.label}
              className="grid h-9 w-9 shrink-0 cursor-pointer place-items-center rounded-[10px] text-[#e5e5e5] transition hover:bg-[#1c1c1c] hover:text-[#0099ff]"
            >
              {shape.id === 'square' && <Square size={17} fill="currentColor" />}
              {shape.id === 'rounded' && <Square size={17} rx={4} fill="currentColor" className="rounded" />}
              {shape.id === 'circle' && <Circle size={17} fill="currentColor" />}
              {shape.id === 'triangle-up' && <Triangle size={17} fill="currentColor" />}
              {shape.id === 'triangle-down' && <Triangle size={17} fill="currentColor" className="rotate-180" />}
              {shape.id === 'diamond' && <Diamond size={17} fill="currentColor" />}
              {shape.id === 'pentagon' && <Pentagon size={17} fill="currentColor" />}
              {shape.id === 'hexagon' && <Hexagon size={17} fill="currentColor" />}
              {shape.id === 'star' && <Star size={17} fill="currentColor" />}
            </button>
          ))}
        </div>
      )}

      {flyout === 'lines' && (
        <div className="studio-popover-right flex flex-col items-center gap-1.5 rounded-[18px] border border-[#262626] bg-[#141414]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          <button
            type="button"
            onClick={() => {
              onSelectTool('select');
              onQuickAddLine('straight');
            }}
            title="Straight line"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] text-[#e5e5e5] hover:bg-[#1c1c1c] hover:text-[#0099ff]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="5" cy="19" r="2" />
              <circle cx="19" cy="5" r="2" />
              <line x1="6.5" y1="17.5" x2="17.5" y2="6.5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectTool('select');
              onQuickAddLine('curved');
            }}
            title="Curved line"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] text-[#e5e5e5] hover:bg-[#1c1c1c] hover:text-[#0099ff]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="5" cy="18" r="2" />
              <circle cx="19" cy="6" r="2" />
              <path d="M6.5 16.5C8 8 16 16 17.5 7.5" />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => {
              onSelectTool('select');
              onQuickAddLine('elbow');
            }}
            title="Elbow connector"
            className="grid h-10 w-10 cursor-pointer place-items-center rounded-[10px] text-[#e5e5e5] hover:bg-[#1c1c1c] hover:text-[#0099ff]"
          >
            <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="5" cy="18" r="2" />
              <circle cx="19" cy="6" r="2" />
              <path d="M5 16V10a4 4 0 0 1 4-4h8" />
            </svg>
          </button>
        </div>
      )}

      {flyout === 'sticky' && (
        <div className="studio-popover-right flex flex-col items-center gap-1.5 rounded-[18px] border border-[#262626] bg-[#141414]/95 p-1.5 shadow-[0_20px_50px_rgba(0,0,0,0.8)] backdrop-blur-xl">
          {STICKY_NOTE_SWATCHES.map((swatch) => (
            <button
              key={swatch.bg}
              type="button"
              onClick={() => {
                onSelectTool('select');
                onQuickAddSticky(swatch.bg, swatch.text);
              }}
              title={swatch.name}
              className="grid h-9 w-9 cursor-pointer place-items-center rounded-[10px] transition hover:bg-[#1c1c1c]"
            >
              <StickyNoteSvg color={swatch.bg} foldColor={swatch.fold} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
