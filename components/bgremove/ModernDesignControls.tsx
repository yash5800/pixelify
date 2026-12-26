import React, { useState, useRef, useEffect, useMemo } from 'react';
import {
  Bold,
  Italic,
  Underline,
  AlignLeft,
  AlignCenter,
  AlignRight,
  ChevronDown,
  Check,
  Upload,
  Search,
  SunMedium,
  Trash2,
  Copy,
  Plus,
  Minus,
} from 'lucide-react';
import type { TextLayer, ElementLayer, FontPreset } from './DesignAssets';
import { COLOR_PALETTE } from './DesignAssets';

const FONT_SIZE_PRESETS = [
  12, 14, 16, 18, 20, 24, 28, 32, 36, 40, 48, 56, 64, 72, 80, 96, 120, 144, 180, 240, 320, 480, 720, 1000,
];

// ============================================================================
// 1. FONT SIZE STEPPER WITH HOLD-TO-REPEAT (RANGE 1 - 1000)
// ============================================================================
export interface FontSizeControlProps {
  value: number;
  onChange: (newSize: number) => void;
  compact?: boolean;
}

export function FontSizeControl({ value, onChange, compact = false }: FontSizeControlProps) {
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  const safeValue = Math.max(1, Math.min(1000, Math.round(value || 32)));

  const valueRef = useRef(safeValue);
  valueRef.current = safeValue;

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const isHoldingRef = useRef(false);

  const stopRepeat = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    isHoldingRef.current = false;
  };

  useEffect(() => {
    return () => {
      stopRepeat();
    };
  }, []);

  const step = (delta: number) => {
    const next = Math.max(1, Math.min(1000, valueRef.current + delta));
    valueRef.current = next;
    onChangeRef.current(next);
  };

  const handlePointerDown = (delta: number) => (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    e.stopPropagation();

    stopRepeat();
    isHoldingRef.current = true;

    // 1. Immediate single step on press
    step(delta);

    // 2. Start repeating only if held down for more than 350ms
    let count = 0;
    timerRef.current = setTimeout(() => {
      if (!isHoldingRef.current) return;
      intervalRef.current = setInterval(() => {
        if (!isHoldingRef.current) {
          stopRepeat();
          return;
        }
        count++;
        const acceleration = count > 25 ? 5 : count > 10 ? 2 : 1;
        step(delta * acceleration);
      }, 50);
    }, 350);
  };

  const buttonHandlers = (delta: number) => ({
    onPointerDown: handlePointerDown(delta),
    onPointerUp: stopRepeat,
    onPointerLeave: stopRepeat,
    onPointerCancel: stopRepeat,
  });

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setIsDropdownOpen(false);
      }
    };
    if (isDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isDropdownOpen]);

  return (
    <div
      className={`relative flex items-center border border-[#262626] bg-[#141414] ${
        compact ? 'h-7 rounded-[9px] px-0.5' : 'rounded-[12px] p-1'
      }`}
      ref={dropdownRef}
    >
      {/* Decrease Button with Hold-to-repeat */}
      <button
        type="button"
        {...buttonHandlers(-1)}
        className={`flex items-center justify-center rounded-md text-white/80 transition-[background-color,transform] duration-150 hover:bg-[#1c1c1c] active:scale-95 ${
          compact ? 'h-6 w-5' : 'h-7 w-7 rounded-lg'
        }`}
        title="Decrease font size by 1 (hold to rapidly decrease)"
        aria-label="Decrease font size"
      >
        <Minus className={compact ? 'h-3 w-3 stroke-[2.5]' : 'h-3.5 w-3.5 stroke-[2.5]'} />
      </button>

      {/* Numerical Direct Input */}
      <div className={`flex items-center ${compact ? 'px-0.5' : 'px-1'}`}>
        <input
          type="number"
          min={1}
          max={1000}
          value={safeValue}
          onChange={(e) => {
            const parsed = parseInt(e.target.value, 10);
            if (!isNaN(parsed)) {
              onChange(Math.max(1, Math.min(1000, parsed)));
            }
          }}
          className={`bg-transparent text-center font-mono font-medium text-white outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${
            compact ? 'w-8 text-[11px]' : 'w-12 text-xs'
          }`}
          title="Directly enter font size (1 - 1000)"
          aria-label="Font size value"
        />
        {!compact && <span className="text-[10px] font-medium text-[#999999]">px</span>}
      </div>

      {/* Preset Dropdown Trigger */}
      <button
        type="button"
        onClick={() => setIsDropdownOpen((prev) => !prev)}
        className={`flex items-center justify-center rounded-md text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white ${
          compact ? 'h-6 w-4' : 'h-7 w-5'
        }`}
        title="Choose from preset font sizes"
        aria-label="Font size presets"
      >
        <ChevronDown className={`h-3 w-3 transition-transform duration-150 ${isDropdownOpen ? 'rotate-180' : ''}`} />
      </button>

      {/* Increase Button with Hold-to-repeat */}
      <button
        type="button"
        {...buttonHandlers(1)}
        className={`flex items-center justify-center rounded-md text-white/80 transition-[background-color,transform] duration-150 hover:bg-[#1c1c1c] active:scale-95 ${
          compact ? 'h-6 w-5' : 'h-7 w-7 rounded-lg'
        }`}
        title="Increase font size by 1 (hold to rapidly increase)"
        aria-label="Increase font size"
      >
        <Plus className={compact ? 'h-3 w-3 stroke-[2.5]' : 'h-3.5 w-3.5 stroke-[2.5]'} />
      </button>

      {/* Presets Popover Menu */}
      {isDropdownOpen && (
        <div className="studio-popover origin-top-right absolute right-0 top-full z-50 mt-1.5 max-h-56 w-36 overflow-y-auto rounded-[15px] border border-[#262626] bg-[#141414] p-1.5 shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
          <div className="px-2 py-1 text-[10px] font-medium uppercase tracking-wider text-[#999999]">
            Presets (1 - 1000)
          </div>
          <div className="grid grid-cols-2 gap-0.5">
            {FONT_SIZE_PRESETS.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  onChange(sz);
                  setIsDropdownOpen(false);
                }}
                className={`flex items-center justify-between rounded-[8px] px-2 py-1.5 text-xs font-medium transition-colors ${
                  safeValue === sz
                    ? 'bg-white text-black'
                    : 'text-white/80 hover:bg-[#1c1c1c]'
                }`}
              >
                <span>{sz}px</span>
                {safeValue === sz && <Check className="h-3 w-3 stroke-[3]" />}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 2. MODERN FONT PICKER DROPDOWN (PREVIEWS + SEARCH + UPLOAD)
// ============================================================================
export interface ModernFontPickerProps {
  selectedFontId: string;
  fonts: FontPreset[];
  onSelectFont: (fontId: string) => void;
  onUploadClick: () => void;
  onDeleteFont?: (fontId: string) => void;
  compact?: boolean;
}

export function ModernFontPicker({
  selectedFontId,
  fonts,
  onSelectFont,
  onUploadClick,
  onDeleteFont,
  compact = false,
}: ModernFontPickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<string>('all');
  const containerRef = useRef<HTMLDivElement | null>(null);

  const currentPreset = useMemo(
    () => fonts.find((f) => f.id === selectedFontId) || fonts[0],
    [fonts, selectedFontId]
  );

  const categories = [
    { id: 'all', label: 'All' },
    { id: 'sans', label: 'Sans' },
    { id: 'serif', label: 'Serif' },
    { id: 'display', label: 'Display' },
    { id: 'script', label: 'Script' },
    { id: 'mono', label: 'Mono' },
    { id: 'custom', label: 'Uploaded' },
  ];

  const filteredFonts = useMemo(() => {
    return fonts.filter((f) => {
      const matchesCategory =
        activeCategory === 'all' ||
        (activeCategory === 'custom' ? f.isCustom : f.category === activeCategory);
      const matchesSearch =
        f.label.toLowerCase().includes(searchQuery.toLowerCase()) ||
        f.id.toLowerCase().includes(searchQuery.toLowerCase());
      return matchesCategory && matchesSearch;
    });
  }, [fonts, activeCategory, searchQuery]);

  // Click outside listener
  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleOutside);
    }
    return () => document.removeEventListener('mousedown', handleOutside);
  }, [isOpen]);

  return (
    <div className="relative w-full" ref={containerRef}>
      {/* Trigger Button */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex w-full items-center justify-between border border-[#262626] bg-[#141414] text-left transition-colors hover:border-[#363636] ${
          compact ? 'h-7 gap-1 rounded-[9px] px-2 py-0.5' : 'gap-2 rounded-[12px] px-3 py-2'
        }`}
        aria-label="Font family selector"
      >
        <div className="flex min-w-0 items-center gap-1.5">
          <span
            className={`truncate font-medium text-white ${compact ? 'text-[11.5px]' : 'text-sm'}`}
            style={{ fontFamily: currentPreset?.id }}
          >
            {currentPreset?.label || selectedFontId}
          </span>
          {currentPreset?.isCustom && !compact && (
            <span className="rounded-md bg-[#1c1c1c] border border-[#262626] px-1.5 py-0.5 text-[9px] font-medium text-[#0099ff]">
              CUSTOM
            </span>
          )}
        </div>
        <ChevronDown
          className={`shrink-0 text-[#999999] transition-transform duration-150 ${
            compact ? 'h-3 w-3' : 'h-4 w-4'
          } ${isOpen ? 'rotate-180 text-[#0099ff]' : ''}`}
        />
      </button>

      {/* Popover Dropdown Panel */}
      {isOpen && (
        <div className="studio-popover origin-top absolute left-0 top-full z-50 mt-1.5 w-full min-w-[280px] rounded-[15px] border border-[#262626] bg-[#141414] p-2 shadow-[0_16px_40px_rgba(0,0,0,0.65)]">
          {/* Search Bar & Upload CTA */}
          <div className="flex items-center gap-1.5 pb-2">
            <div className="relative flex flex-1 items-center">
              <Search className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-[#999999]" />
              <input
                type="text"
                placeholder="Search font family..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="studio-no-focus-ring w-full rounded-[10px] border border-[#262626] bg-[#090909] py-1.5 pl-8 pr-2.5 text-xs font-medium text-white outline-none transition-colors focus:border-[#0099ff]/60"
                autoFocus
              />
            </div>
            <button
              type="button"
              onClick={() => {
                onUploadClick();
                setIsOpen(false);
              }}
              className="flex items-center gap-1 rounded-full border border-[#262626] bg-[#1c1c1c] px-2.5 py-1.5 text-xs font-medium text-white transition-colors hover:bg-[#262626]"
              title="Upload custom font (.ttf, .otf, .woff)"
            >
              <Upload className="h-3.5 w-3.5 text-[#0099ff]" />
              <span>Upload</span>
            </button>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1 overflow-x-auto border-b border-[#262626] pb-2">
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                onClick={() => setActiveCategory(cat.id)}
                className={`rounded-full px-2.5 py-1 text-[11px] font-medium capitalize transition-colors ${
                  activeCategory === cat.id
                    ? 'bg-white text-black'
                    : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Fonts List */}
          <div className="mt-1.5 max-h-60 overflow-y-auto space-y-0.5 pr-0.5">
            {filteredFonts.length === 0 ? (
              <div className="py-6 text-center text-xs text-[#999999]">
                No fonts match &quot;{searchQuery}&quot;
              </div>
            ) : (
              filteredFonts.map((font) => {
                const isSelected = selectedFontId === font.id;
                return (
                  <button
                    key={font.id}
                    type="button"
                    onClick={() => {
                      onSelectFont(font.id);
                      setIsOpen(false);
                    }}
                    className={`flex w-full items-center justify-between rounded-[10px] px-2.5 py-2 text-left transition-colors ${
                      isSelected
                        ? 'border border-[#0099ff]/50 bg-[#1c1c1c] text-white'
                        : 'text-white/90 hover:bg-[#1c1c1c]'
                    }`}
                  >
                    <div className="flex min-w-0 flex-1 items-center justify-between gap-2 pr-2">
                      <span
                        className="truncate text-sm font-medium"
                        style={{ fontFamily: font.id }}
                      >
                        {font.label}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {font.isCustom ? (
                          <>
                            <span className="rounded bg-[#141414] border border-[#262626] px-1.5 py-0.5 text-[9px] font-medium text-[#0099ff]">
                              UPLOADED
                            </span>
                            {onDeleteFont && (
                              <span
                                role="button"
                                tabIndex={0}
                                aria-label={`Delete font ${font.label}`}
                                title={`Delete custom font ${font.label}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onDeleteFont(font.id);
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter' || e.key === ' ') {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    onDeleteFont(font.id);
                                  }
                                }}
                                className="grid h-5 w-5 place-items-center rounded text-[#999999] transition-colors hover:bg-[#ff5577]/20 hover:text-[#ff5577]"
                              >
                                <Trash2 className="h-3 w-3" />
                              </span>
                            )}
                          </>
                        ) : (
                          <span className="text-[10px] font-medium uppercase tracking-wider text-[#999999]">
                            {font.category}
                          </span>
                        )}
                      </div>
                    </div>
                    {isSelected && <Check className="h-4 w-4 shrink-0 text-[#0099ff]" />}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ============================================================================
// 3. REFINED FULL TEXT LAYER INSPECTOR
// ============================================================================
export interface ModernTextInspectorProps {
  layer: TextLayer;
  fonts: FontPreset[];
  onUpdate: (changes: Partial<TextLayer>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onUploadFontClick: () => void;
}

export function ModernTextInspector({
  layer,
  fonts,
  onUpdate,
  onDelete,
  onDuplicate,
  onUploadFontClick,
}: ModernTextInspectorProps) {
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="flex flex-col gap-3 rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3.5">
      {/* Header bar: Title & Actions */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium uppercase tracking-wider text-white">
            Typography
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDuplicate}
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#999999] transition-colors hover:bg-[#262626] hover:text-white"
            title="Duplicate text layer"
          >
            <Copy className="h-3 w-3" />
            <span>Copy</span>
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#ff5577] transition-colors hover:bg-[#ff5577]/15"
            title="Delete text layer"
          >
            <Trash2 className="h-3 w-3" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {/* Multiline Text Box Input */}
      <textarea
        id="sidebar-text-layer-editor"
        rows={Math.min(4, Math.max(2, layer.text.split('\n').length))}
        value={layer.text}
        onChange={(e) => onUpdate({ text: e.target.value })}
        className="w-full resize-y rounded-[10px] border border-[#262626] bg-[#141414] px-3 py-2 text-sm font-medium text-white outline-none transition-colors focus:border-[#0099ff]/60 focus:shadow-[0_0_0_1px_rgba(0,153,255,0.15)]"
        placeholder="Type your text (Enter for new line)"
        aria-label="Text box content"
      />

      {/* Font Family Dropdown */}
      <div>
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-[#999999]">
          Font Family
        </label>
        <ModernFontPicker
          selectedFontId={layer.fontFamily}
          fonts={fonts}
          onSelectFont={(fontId) => onUpdate({ fontFamily: fontId })}
          onUploadClick={onUploadFontClick}
        />
      </div>

      {/* Font Size (1 - 1000 with hold repeat & input) */}
      <div>
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-[#999999]">
          Font Size (Max 1000)
        </label>
        <FontSizeControl
          value={layer.fontSize}
          onChange={(sz) => onUpdate({ fontSize: sz })}
        />
      </div>

      {/* Core Typography Formatting Row: B, I, U, Aa, Alignments */}
      <div className="flex flex-wrap items-center gap-1.5 pt-1">
        {/* Bold Button */}
        <button
          type="button"
          onClick={() =>
            onUpdate({ fontWeight: layer.fontWeight === 'normal' ? 'bold' : 'normal' })
          }
          className={`flex h-8 w-8 items-center justify-center rounded-[10px] border text-sm font-bold transition-colors ${
            layer.fontWeight !== 'normal'
              ? 'border-[#0099ff]/60 bg-[#141414] text-[#0099ff]'
              : 'border-[#262626] bg-[#141414] text-[#999999] hover:text-white'
          }`}
          title="Bold (B)"
          aria-label="Toggle Bold"
        >
          <Bold className="h-3.5 w-3.5" />
        </button>

        {/* Italic Button */}
        <button
          type="button"
          onClick={() => onUpdate({ italic: !layer.italic })}
          className={`flex h-8 w-8 items-center justify-center rounded-[10px] border text-sm font-bold transition-colors ${
            layer.italic
              ? 'border-[#0099ff]/60 bg-[#141414] text-[#0099ff]'
              : 'border-[#262626] bg-[#141414] text-[#999999] hover:text-white'
          }`}
          title="Italic (I)"
          aria-label="Toggle Italic"
        >
          <Italic className="h-3.5 w-3.5" />
        </button>

        {/* Underline Button */}
        <button
          type="button"
          onClick={() => onUpdate({ underline: !layer.underline })}
          className={`flex h-8 w-8 items-center justify-center rounded-[10px] border text-sm font-bold transition-colors ${
            layer.underline
              ? 'border-[#0099ff]/60 bg-[#141414] text-[#0099ff]'
              : 'border-[#262626] bg-[#141414] text-[#999999] hover:text-white'
          }`}
          title="Underline (U)"
          aria-label="Toggle Underline"
        >
          <Underline className="h-3.5 w-3.5" />
        </button>

        {/* Uppercase Toggle Button */}
        <button
          type="button"
          onClick={() => onUpdate({ uppercase: !layer.uppercase })}
          className={`flex h-8 px-2.5 items-center justify-center rounded-[10px] border text-xs font-medium transition-colors ${
            layer.uppercase
              ? 'border-[#0099ff]/60 bg-[#141414] text-[#0099ff]'
              : 'border-[#262626] bg-[#141414] text-[#999999] hover:text-white'
          }`}
          title="Uppercase (Aa)"
          aria-label="Toggle Uppercase"
        >
          Aa
        </button>

        <span className="h-5 w-px bg-[#262626]" />

        {/* Text Alignments */}
        <div className="flex items-center rounded-[10px] border border-[#262626] bg-[#141414] p-0.5">
          <button
            type="button"
            onClick={() => onUpdate({ align: 'left' })}
            className={`flex h-7 w-7 items-center justify-center rounded-[8px] transition-colors ${
              layer.align === 'left'
                ? 'bg-white text-black'
                : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
            }`}
            title="Align Left"
            aria-label="Align Left"
          >
            <AlignLeft className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdate({ align: 'center' })}
            className={`flex h-7 w-7 items-center justify-center rounded-[8px] transition-colors ${
              layer.align === 'center'
                ? 'bg-white text-black'
                : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
            }`}
            title="Align Center"
            aria-label="Align Center"
          >
            <AlignCenter className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={() => onUpdate({ align: 'right' })}
            className={`flex h-7 w-7 items-center justify-center rounded-[8px] transition-colors ${
              layer.align === 'right'
                ? 'bg-white text-black'
                : 'text-[#999999] hover:bg-[#1c1c1c] hover:text-white'
            }`}
            title="Align Right"
            aria-label="Align Right"
          >
            <AlignRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Glow & Shadow Toggles */}
        <button
          type="button"
          onClick={() => onUpdate({ glow: !layer.glow })}
          className={`flex h-8 px-2.5 items-center gap-1 rounded-[10px] border text-xs font-medium transition-colors ${
            layer.glow
              ? 'border-[#0099ff]/60 bg-[#141414] text-[#0099ff]'
              : 'border-[#262626] bg-[#141414] text-[#999999] hover:text-white'
          }`}
          title="Toggle Neon Glow"
        >
          <SunMedium className="h-3.5 w-3.5" />
          <span>Glow</span>
        </button>
      </div>

      {/* Font Color Picker */}
      <div className="flex flex-col gap-1.5 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-rose-500 via-amber-400 via-emerald-400 to-indigo-500 text-white shadow-sm transition-transform hover:scale-110"
            title="Pick custom color"
          >
            <Plus className="h-3.5 w-3.5 stroke-[3] text-white drop-shadow" />
            <input
              type="color"
              value={layer.color}
              onChange={(e) => onUpdate({ color: e.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          {COLOR_PALETTE.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => onUpdate({ color: col })}
              className={`h-6 w-6 rounded-lg border border-[#262626] transition-transform hover:scale-110 ${
                layer.color.toLowerCase() === col.toLowerCase()
                  ? 'ring-2 ring-[#0099ff] ring-offset-2 ring-offset-[#1c1c1c]'
                  : ''
              }`}
              style={{ backgroundColor: col }}
              title={col}
            />
          ))}
        </div>
      </div>

      {/* Background Pill Selector */}
      <div className="flex flex-col gap-1.5 pt-1">
        <div className="flex items-center justify-between">
          <label className="text-[10px] font-medium uppercase tracking-wider text-[#999999]">
            Background Fill
          </label>
          {typeof layer.bgPill === 'string' && layer.bgPill.startsWith('#') && (
            <span className="flex items-center gap-1 rounded-full border border-[#262626] bg-[#141414] px-2 py-0.5 font-mono text-[10px] text-white uppercase">
              <span
                className="h-2.5 w-2.5 rounded-full border border-white/20"
                style={{ backgroundColor: layer.bgPill }}
              />
              {layer.bgPill}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className={`relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-rose-500 via-amber-400 via-emerald-400 to-indigo-500 text-white shadow-sm transition-transform hover:scale-110 ${
              typeof layer.bgPill === 'string' && layer.bgPill.startsWith('#')
                ? 'ring-2 ring-[#0099ff] ring-offset-2 ring-offset-[#1c1c1c]'
                : ''
            }`}
            title="Pick custom background fill color"
          >
            <Plus className="h-3.5 w-3.5 stroke-[3] text-white drop-shadow" />
            <input
              type="color"
              value={typeof layer.bgPill === 'string' && layer.bgPill.startsWith('#') ? layer.bgPill : '#A855F7'}
              onChange={(e) => onUpdate({ bgPill: e.target.value })}
              aria-label="Pick custom background fill color"
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          {[
            { id: 'black', hex: '#09090D' },
            { id: 'white', hex: '#FFFFFF' },
            { id: 'mint', hex: '#00FF85' },
            { id: 'crimson', hex: '#F43F5E' },
            { id: 'sky', hex: '#38BDF8' },
            { id: 'amber', hex: '#F59E0B' },
            { id: 'purple', hex: '#A855F7' },
          ].map((sw) => (
            <button
              key={sw.id}
              type="button"
              onClick={() => onUpdate({ bgPill: sw.id as TextLayer['bgPill'] })}
              className={`h-6 w-6 rounded-lg border border-[#262626] transition-transform hover:scale-110 cursor-pointer ${
                layer.bgPill === sw.id
                  ? 'ring-2 ring-[#0099ff] ring-offset-2 ring-offset-[#1c1c1c]'
                  : ''
              }`}
              style={{ backgroundColor: sw.hex }}
              title={sw.hex}
              aria-label={`Use ${sw.hex} background fill`}
            />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-1.5 pt-1">
          {[
            { id: 'none', label: 'None' },
            { id: 'black', label: 'Dark Glass' },
            { id: 'mint', label: 'Mint Glow' },
            { id: 'white', label: 'White' },
            { id: 'crimson', label: 'Crimson' },
            { id: 'sky', label: 'Neon Sky' },
            { id: 'amber', label: 'Gold Amber' },
            { id: 'purple', label: 'Purple Haze' },
          ].map((pill) => (
            <button
              key={pill.id}
              type="button"
              onClick={() => onUpdate({ bgPill: pill.id as TextLayer['bgPill'] })}
              className={`rounded-full border px-2 py-1.5 text-center text-[10px] font-medium transition-colors cursor-pointer ${
                (layer.bgPill || 'none') === pill.id
                  ? 'border-white bg-white text-black font-semibold'
                  : 'border-[#262626] bg-[#141414] text-[#999999] hover:text-white'
              }`}
            >
              {pill.label}
            </button>
          ))}
        </div>
      </div>

      {/* Advanced Drawer: Spacing & Line Height */}
      <div className="pt-2 border-t border-[#262626]">
        <button
          type="button"
          onClick={() => setShowAdvanced((prev) => !prev)}
          className="flex w-full items-center justify-between text-[11px] font-medium text-[#999999] hover:text-white transition-colors"
        >
          <span>Advanced Spacing & Shadows</span>
          <ChevronDown className={`h-3.5 w-3.5 transition-transform duration-150 ${showAdvanced ? 'rotate-180' : ''}`} />
        </button>

        {showAdvanced && (
          <div className="mt-2.5 flex flex-col gap-2.5 rounded-[12px] border border-[#262626] bg-[#141414] p-2.5">
            {/* Letter Spacing */}
            <div>
              <div className="flex justify-between text-[10px] font-medium text-[#999999]">
                <span>Letter Spacing</span>
                <span>{layer.letterSpacing || 0}px</span>
              </div>
              <input
                type="range"
                min={-2}
                max={20}
                step={1}
                value={layer.letterSpacing || 0}
                onChange={(e) => onUpdate({ letterSpacing: Number(e.target.value) })}
                className="w-full accent-[#0099ff]"
              />
            </div>

            {/* Line Height */}
            <div>
              <div className="flex justify-between text-[10px] font-medium text-[#999999]">
                <span>Line Height</span>
                <span>{layer.lineHeight || 1.25}x</span>
              </div>
              <input
                type="range"
                min={0.9}
                max={2.5}
                step={0.05}
                value={layer.lineHeight || 1.25}
                onChange={(e) => onUpdate({ lineHeight: Number(e.target.value) })}
                className="w-full accent-[#0099ff]"
              />
            </div>

            {/* Shadow Toggle */}
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-medium text-white/85">
                Drop Shadow
              </span>
              <input
                type="checkbox"
                checked={!!layer.shadow}
                onChange={(e) => onUpdate({ shadow: e.target.checked })}
                className="h-4 w-4 rounded accent-[#0099ff]"
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 4. ELEMENT INSPECTOR (SHAPES, BADGES, STICKERS)
// ============================================================================
export interface ModernElementInspectorProps {
  layer: ElementLayer;
  onUpdate: (changes: Partial<ElementLayer>) => void;
  onDelete: () => void;
  onDuplicate: () => void;
}

export function ModernElementInspector({
  layer,
  onUpdate,
  onDelete,
  onDuplicate,
}: ModernElementInspectorProps) {
  return (
    <div id="sidebar-element-layer-inspector" className="flex flex-col gap-3 rounded-[15px] border border-[#262626] bg-[#1c1c1c] p-3.5">
      {/* Header bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-medium uppercase tracking-wider text-white">
            {layer.name} ({layer.type})
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={onDuplicate}
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#999999] transition-colors hover:bg-[#262626] hover:text-white"
            title="Duplicate element"
          >
            <Copy className="h-3 w-3" />
            <span>Copy</span>
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="flex h-7 items-center gap-1 rounded-lg px-2 text-[11px] font-medium text-[#ff5577] transition-colors hover:bg-[#ff5577]/15"
            title="Delete element"
          >
            <Trash2 className="h-3 w-3" />
            <span>Delete</span>
          </button>
        </div>
      </div>

      {layer.kind === 'image' && (
        <div className="flex items-start gap-2 rounded-[10px] border border-white/[0.07] bg-[#141414] px-2.5 py-2 text-[10px] leading-relaxed text-[#8c8c8c]">
          <span className="mt-0.5 h-1.5 w-1.5 shrink-0 rounded-full bg-indigo-300/80" />
          <span>
            IconScout asset by <strong className="font-medium text-[#c9c9c9]">{layer.imageContributor || 'IconScout creator'}</strong>
            {layer.imageAttributionRequired ? ' · creator credit required' : ' · no credit flag from API'}
          </span>
        </div>
      )}

      {/* Badge Text (if Badge type) */}
      {layer.type === 'badge' && (
        <div>
          <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-[#999999]">
            Badge Label Text
          </label>
          <input
            id="sidebar-element-badge-input"
            type="text"
            value={layer.badgeText || layer.name}
            onChange={(e) => onUpdate({ badgeText: e.target.value })}
            className="w-full rounded-[10px] border border-[#262626] bg-[#141414] px-3 py-2 text-sm font-medium text-white outline-none transition-colors focus:border-[#0099ff]/60 focus:shadow-[0_0_0_1px_rgba(0,153,255,0.15)]"
          />
        </div>
      )}

      {/* Size Stepper (Hold-repeat) */}
      <div>
        <label className="mb-1 block text-[10px] font-medium uppercase tracking-wider text-[#999999]">
          Element Size (px)
        </label>
        <FontSizeControl
          value={layer.size}
          onChange={(sz) => onUpdate({ size: sz })}
        />
      </div>

      {/* Rotation Slider */}
      <div>
        <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-[#999999]">
          <span>Rotation</span>
          <span>{layer.rotation || 0}°</span>
        </div>
        <div className="flex items-center gap-2">
          <input
            type="range"
            min={0}
            max={360}
            value={layer.rotation || 0}
            onChange={(e) => onUpdate({ rotation: Number(e.target.value) })}
            className="w-full accent-[#0099ff] cursor-pointer"
          />
          <button
            type="button"
            onClick={() => onUpdate({ rotation: ((layer.rotation || 0) + 90) % 360 })}
            className="rounded-full border border-[#262626] bg-[#141414] px-2.5 py-1 text-[10px] font-medium text-white hover:bg-[#262626] transition-colors"
            title="+90° Rotate"
          >
            +90°
          </button>
        </div>
      </div>

      {/* Opacity Slider */}
      <div>
        <div className="flex items-center justify-between text-[10px] font-medium uppercase tracking-wider text-[#999999]">
          <span>Opacity</span>
          <span>{Math.round((layer.opacity ?? 1) * 100)}%</span>
        </div>
        <input
          type="range"
          min={0.1}
          max={1}
          step={0.05}
          value={layer.opacity ?? 1}
          onChange={(e) => onUpdate({ opacity: Number(e.target.value) })}
          className="w-full accent-[#0099ff] cursor-pointer"
        />
      </div>

      {/* Color Swatches */}
      <div className="flex flex-col gap-1.5 pt-1">
        <div className="flex flex-wrap items-center gap-1.5">
          <label
            className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-lg border border-[#262626] bg-gradient-to-tr from-rose-500 via-amber-400 via-emerald-400 to-indigo-500 text-white shadow-sm transition-transform hover:scale-110"
            title="Pick custom color"
          >
            <Plus className="h-3.5 w-3.5 stroke-[3] text-white drop-shadow" />
            <input
              type="color"
              value={layer.color}
              onChange={(e) => onUpdate({ color: e.target.value })}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </label>
          {COLOR_PALETTE.map((col) => (
            <button
              key={col}
              type="button"
              onClick={() => onUpdate({ color: col })}
              className={`h-6 w-6 rounded-lg border border-[#262626] transition-transform hover:scale-110 ${
                layer.color.toLowerCase() === col.toLowerCase()
                  ? 'ring-2 ring-[#0099ff] ring-offset-2 ring-offset-[#1c1c1c]'
                  : ''
              }`}
              style={{ backgroundColor: col }}
              title={col}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
