'use client';

import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Copy,
  Plus,
  Star,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import { isLightBackground } from '@/lib/studioTypes';
import type { FormField, FormSpec } from '../bgremove/elementSpecs';

interface FormElementProps {
  form: FormSpec;
  isSelected: boolean;
  isEditable: boolean;
  visualScale: number;
  zoom: number;
  pageBackground?: string;
  selectedFieldIndex: number | null;
  onSelectField: (index: number | null) => void;
  onUpdateForm: (next: FormSpec, growthMeta?: { addedField?: boolean }) => void;
  onRequestHeight?: (heightPx: number) => void;
}

export default function FormElement({
  form,
  isSelected,
  isEditable,
  visualScale,
  zoom,
  pageBackground,
  selectedFieldIndex,
  onSelectField,
  onUpdateForm,
  onRequestHeight,
}: FormElementProps) {
  const [editingTarget, setEditingTarget] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const requestHeightRef = useRef(onRequestHeight);
  requestHeightRef.current = onRequestHeight;

  useEffect(() => {
    if (!isSelected) setEditingTarget(null);
  }, [isSelected]);

  const isTransparent = form.variant === 'minimal' || form.backgroundColor === 'transparent';
  const effectiveBg = isTransparent
    ? pageBackground || (form.tone === 'light' ? '#ffffff' : '#14161c')
    : form.backgroundColor ||
      (form.tone === 'light'
        ? '#ffffff'
        : form.tone === 'dark'
          ? '#14161c'
          : pageBackground || '#14161c');
  const isLight =
    form.tone === 'light' && !isTransparent
      ? true
      : form.tone === 'dark' && !isTransparent
        ? false
        : isLightBackground(effectiveBg);

  const bg = isTransparent ? 'transparent' : form.backgroundColor || (isLight ? '#ffffff' : '#14161c');
  const subtleBorder =
    form.borderColor || (isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)');
  const text = form.textColor || (isLight ? '#0f172a' : '#f4f4f5');
  const muted = isLight ? 'rgba(15,23,42,0.56)' : 'rgba(255,255,255,0.58)';
  const inputBg = isLight ? 'rgba(15,23,42,0.045)' : 'rgba(255,255,255,0.065)';
  const accent = form.accentColor || '#0099ff';
  const radius = form.borderRadius ?? 12;
  const cols = form.columns === 2 ? 2 : 1;
  const scale = Math.max(0.65, visualScale * zoom);
  const gapPx = form.spacing === 'compact' ? 6 : form.spacing === 'relaxed' ? 14 : 10;
  const isSplit = form.variant === 'split';
  const hasHeaderBand = Boolean(form.headerBg);
  const isCorporate = form.templateStyle === 'corporate-sections';
  const sectionBarBg = form.sectionBarColor || accent;
  const baseBodyPx = form.fontSize ?? 12;
  const baseTitlePx = form.titleSize ?? 16;
  const bodyFontCss = form.bodyFont ? `'${form.bodyFont}', sans-serif` : undefined;
  let sectionCounter = 0;

  // Auto-fit the form layer height to its rendered content (Canva-style).
  // Observing the natural-height content wrapper keeps the canvas in sync
  // whenever fields are added, removed, reordered or options change.
  const outerPadY =
    form.variant === 'minimal'
      ? Math.max(4, 8 * scale)
      : isSplit || hasHeaderBand
        ? 0
        : Math.max(10, 18 * scale);
  const outerBorderY = form.variant === 'minimal' ? 0 : 2;
  useEffect(() => {
    const el = contentRef.current;
    if (!el) return undefined;
    let last = 0;
    const measure = () => {
      const h = Math.ceil(el.offsetHeight + outerPadY * 2 + outerBorderY);
      if (h > 0 && Math.abs(h - last) > 0.5) {
        last = h;
        requestHeightRef.current?.(h);
      }
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [outerPadY, outerBorderY]);

  const updateField = (idx: number, patch: Partial<FormField>) => {
    onUpdateForm({
      ...form,
      fields: form.fields.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    });
  };

  return (
    <div
      className={`flex min-h-full w-full select-none overflow-visible ${isSplit ? 'flex-row' : 'flex-col'}`}
      style={{
        background: form.bodyGradient || bg,
        padding:
          form.variant === 'minimal'
            ? `${Math.max(4, 8 * scale)}px`
            : isSplit || hasHeaderBand
              ? 0
              : `${Math.max(10, 18 * scale)}px`,
        border:
          form.variant === 'minimal' || isSelected
            ? 'none'
            : `1px solid ${subtleBorder}`,
        borderRadius: form.variant === 'minimal' ? undefined : `${radius}px`,
        color: text,
        fontSize: `${Math.max(9.5, baseBodyPx * scale)}px`,
        fontFamily: bodyFontCss,
      }}
    >
      {isSplit && (
        <div
          className="flex w-[28%] shrink-0 flex-col justify-between p-3"
          style={{
            backgroundColor: `${accent}1f`,
            borderRight: `1px solid ${subtleBorder}`,
          }}
        >
          <div className="space-y-1">
            <div
              className="h-1.5 w-8 rounded-full"
              style={{ backgroundColor: accent }}
            />
            <div className="text-[11px] font-semibold opacity-90">
              {form.title || 'Form'}
            </div>
          </div>
          <div className="text-[9.5px] opacity-60">
            {form.fields.length} fields
          </div>
        </div>
      )}
      <div
        ref={contentRef}
        className="flex min-w-0 flex-col"
        style={isSplit ? { padding: `${Math.max(10, 16 * scale)}px` } : undefined}
      >
      <div
        style={
          hasHeaderBand
            ? {
                backgroundColor: form.headerBg,
                padding: `${Math.max(12, 20 * scale)}px ${Math.max(12, 22 * scale)}px`,
                borderBottom: isCorporate ? `2px solid ${sectionBarBg}` : undefined,
                borderTopLeftRadius: `${radius}px`,
                borderTopRightRadius: `${radius}px`,
              }
            : undefined
        }
      >
      {/* Form Title — single-click inline edit when selected */}
      <div
        data-canvas-interactive="true"
        onClick={(e) => {
          if (!isEditable || !isSelected) return;
          e.stopPropagation();
          setEditingTarget('title');
        }}
        className="mb-1 cursor-text"
      >
        {editingTarget === 'title' ? (
          <input
            autoFocus
            value={form.title || ''}
            onPointerDown={(e) => e.stopPropagation()}
            onChange={(e) => onUpdateForm({ ...form, title: e.target.value })}
            onBlur={() => setEditingTarget(null)}
            onKeyDown={(e) => {
              e.stopPropagation();
              if (e.key === 'Enter' || e.key === 'Escape') setEditingTarget(null);
            }}
            className="studio-no-focus-ring w-full rounded bg-transparent px-1 font-bold outline-none"
            style={{
              color: text,
              fontSize: `${Math.max(12, baseTitlePx * scale)}px`,
              fontFamily: form.titleFont ? `'${form.titleFont}', sans-serif` : undefined,
            }}
          />
        ) : (
          <div
            className="font-bold leading-snug"
            style={{
              fontSize: `${Math.max(12, baseTitlePx * scale)}px`,
              fontFamily: form.titleFont ? `'${form.titleFont}', sans-serif` : undefined,
              textAlign: isCorporate ? 'center' : undefined,
            }}
          >
            {form.title || 'Untitled Form'}
          </div>
        )}
      </div>

      {/* Form Description — single-click inline edit when selected */}
      {(form.description || isSelected) && (
        <div
          data-canvas-interactive="true"
          onClick={(e) => {
            if (!isEditable || !isSelected) return;
            e.stopPropagation();
            setEditingTarget('description');
          }}
          className="cursor-text"
          style={{
            color: muted,
            fontStyle: form.templateStyle === 'pastel-gradient' ? 'italic' : undefined,
            textAlign: isCorporate ? 'center' : undefined,
          }}
        >
          {editingTarget === 'description' ? (
            <input
              autoFocus
              value={form.description || ''}
              placeholder="Add description..."
              onPointerDown={(e) => e.stopPropagation()}
              onChange={(e) => onUpdateForm({ ...form, description: e.target.value })}
              onBlur={() => setEditingTarget(null)}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter' || e.key === 'Escape') setEditingTarget(null);
              }}
              className="studio-no-focus-ring w-full rounded bg-transparent px-1 text-xs outline-none"
              style={{ color: muted }}
            />
          ) : (
            <div className="text-xs leading-snug">
              {form.description || 'Click to add description...'}
            </div>
          )}
        </div>
      )}
      </div>

      {/* Fields Grid — zero-scroll natural height layout */}
      <div
        className="grid flex-1 content-start"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gap: `${Math.max(4, gapPx * scale)}px`,
          padding: hasHeaderBand ? `${Math.max(10, 18 * scale)}px` : undefined,
        }}
      >
        {form.fields.map((field, idx) => {
          const isFieldSel = isSelected && selectedFieldIndex === idx;
          const spanFull = field.colSpan === 2 || cols === 1;
          const labelEditKey = `label:${idx}`;
          const btnEditKey = `btn:${idx}`;
          const placeholderEditKey = `ph:${idx}`;

          return (
            <div
              key={field.id || idx}
              data-canvas-interactive="true"
              onPointerDown={(e) => {
                if (!isEditable) return;
                if (isSelected) e.stopPropagation();
              }}
              onClick={(e) => {
                if (!isEditable) return;
                e.stopPropagation();
                onSelectField(idx);
                if (isSelected && field.kind !== 'divider') {
                  if (field.kind === 'button') setEditingTarget(btnEditKey);
                }
              }}
              className={`group/field relative rounded-md px-1.5 py-1 transition-all ${
                spanFull ? 'col-span-full' : ''
              } ${
                isFieldSel
                  ? 'bg-[#0099ff]/[0.06] ring-2 ring-[#0099ff] shadow-[0_0_0_3px_rgba(0,153,255,0.18)]'
                  : isSelected
                    ? 'ring-1 ring-transparent hover:bg-[#0099ff]/[0.04] hover:ring-[#0099ff]/45'
                    : ''
              }`}
            >
              {isFieldSel && isEditable && (
                <div
                  data-canvas-interactive="true"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                  className="absolute -top-3.5 right-1 z-30 flex items-center gap-0.5 rounded-md border border-white/15 bg-[#101015] px-1 py-0.5 text-white shadow-xl"
                >
                  <span className="px-1 text-[9px] font-semibold uppercase tracking-wide text-[#7dd3fc]">
                    {field.kind === 'multiselect' ? 'multi-select' : field.kind}
                  </span>
                  <button
                    type="button"
                    title="Move field up"
                    disabled={idx === 0}
                    onClick={() => {
                      if (idx === 0) return;
                      const next = [...form.fields];
                      [next[idx - 1], next[idx]] = [next[idx], next[idx - 1]];
                      onUpdateForm({ ...form, fields: next });
                      onSelectField(idx - 1);
                    }}
                    className="cursor-pointer rounded p-0.5 text-neutral-300 hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-30"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Move field down"
                    disabled={idx === form.fields.length - 1}
                    onClick={() => {
                      if (idx === form.fields.length - 1) return;
                      const next = [...form.fields];
                      [next[idx + 1], next[idx]] = [next[idx], next[idx + 1]];
                      onUpdateForm({ ...form, fields: next });
                      onSelectField(idx + 1);
                    }}
                    className="cursor-pointer rounded p-0.5 text-neutral-300 hover:bg-white/10 hover:text-white disabled:cursor-default disabled:opacity-30"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Duplicate field"
                    onClick={() => {
                      const copy: FormField = {
                        ...field,
                        id: `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
                      };
                      const next = [...form.fields];
                      next.splice(idx + 1, 0, copy);
                      onUpdateForm({ ...form, fields: next });
                      onSelectField(idx + 1);
                    }}
                    className="cursor-pointer rounded p-0.5 text-neutral-300 hover:bg-white/10 hover:text-white"
                  >
                    <Copy className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    title="Delete field"
                    onClick={() => {
                      onUpdateForm({
                        ...form,
                        fields: form.fields.filter((_, i) => i !== idx),
                      });
                      onSelectField(null);
                    }}
                    className="cursor-pointer rounded p-0.5 text-red-400 hover:bg-red-500/20 hover:text-red-300"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              )}

              {field.kind === 'divider' ? (
                <hr className="my-1" style={{ borderColor: subtleBorder }} />
              ) : field.kind === 'heading' ? (() => {
                sectionCounter += 1;
                const secNum = sectionCounter;
                return (
                <div
                  onClick={(e) => {
                    if (!isEditable || !isSelected) return;
                    e.stopPropagation();
                    onSelectField(idx);
                    setEditingTarget(labelEditKey);
                  }}
                  className={
                    isCorporate
                      ? 'flex cursor-text items-center overflow-hidden rounded-[4px]'
                      : 'cursor-text text-sm font-bold'
                  }
                  style={isCorporate ? { backgroundColor: `${sectionBarBg}18`, border: `1px solid ${sectionBarBg}40` } : undefined}
                >
                  {isCorporate && (
                    <span
                      className="shrink-0 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider text-white"
                      style={{ backgroundColor: sectionBarBg }}
                    >
                      Section {secNum}
                    </span>
                  )}
                  {editingTarget === labelEditKey ? (
                    <input
                      autoFocus
                      value={field.label}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) => updateField(idx, { label: e.target.value })}
                      onBlur={() => setEditingTarget(null)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingTarget(null);
                      }}
                      className={`studio-no-focus-ring w-full bg-transparent outline-none ${isCorporate ? 'px-2 py-1 text-[11px] font-bold uppercase' : 'text-sm font-bold'}`}
                      style={{ color: isCorporate ? sectionBarBg : text }}
                    />
                  ) : (
                    <span
                      className={isCorporate ? 'px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide' : undefined}
                      style={isCorporate ? { color: sectionBarBg } : undefined}
                    >
                      {field.label}
                    </span>
                  )}
                </div>
                );
              })() : field.kind === 'button' ? (
                <div
                  onClick={(e) => {
                    if (!isEditable || !isSelected) return;
                    e.stopPropagation();
                    onSelectField(idx);
                    setEditingTarget(btnEditKey);
                  }}
                  className="cursor-text rounded-lg py-2 text-center text-xs font-semibold text-white"
                  style={{ backgroundColor: accent }}
                >
                  {editingTarget === btnEditKey ? (
                    <input
                      autoFocus
                      value={field.label}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) => updateField(idx, { label: e.target.value })}
                      onBlur={() => setEditingTarget(null)}
                      onKeyDown={(e) => {
                        e.stopPropagation();
                        if (e.key === 'Enter' || e.key === 'Escape') setEditingTarget(null);
                      }}
                      className="studio-no-focus-ring w-full bg-transparent text-center text-white outline-none"
                    />
                  ) : (
                    field.label || 'Submit'
                  )}
                </div>
              ) : (
                <div className="space-y-1">
                  {/* Single-click editable label */}
                  <div
                    onClick={(e) => {
                      if (!isEditable || !isSelected) return;
                      e.stopPropagation();
                      onSelectField(idx);
                      setEditingTarget(labelEditKey);
                    }}
                    className="cursor-text text-[11px] font-semibold"
                  >
                    {editingTarget === labelEditKey ? (
                      <input
                        autoFocus
                        value={field.label}
                        onPointerDown={(e) => e.stopPropagation()}
                        onChange={(e) => updateField(idx, { label: e.target.value })}
                        onBlur={() => setEditingTarget(null)}
                        onKeyDown={(e) => {
                          e.stopPropagation();
                          if (e.key === 'Enter' || e.key === 'Escape') setEditingTarget(null);
                        }}
                        className="studio-no-focus-ring w-full bg-transparent text-[11px] font-semibold outline-none"
                        style={{ color: text }}
                      />
                    ) : (
                      <>
                        {field.label}
                        {field.required && <span className="ml-0.5 text-red-500">*</span>}
                      </>
                    )}
                  </div>

                  {/* Field visual control (flat tonal fill — no stacked double borders!) */}
                  {field.kind === 'checkbox' ? (
                    <div className="flex items-center gap-1.5 text-[11px]" style={{ color: muted }}>
                      <span
                        className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[4px] border"
                        style={{ borderColor: accent }}
                      />
                      <span>{field.placeholder || 'Yes'}</span>
                    </div>
                  ) : field.kind === 'radio' || field.kind === 'multiselect' ? (
                    <div className="space-y-1">
                      {(field.options?.length ? field.options : [field.placeholder || 'Option 1']).map(
                        (opt, oIdx) => {
                          const active = oIdx === 0;
                          const isRadio = field.kind === 'radio';
                          return (
                            <div
                              key={oIdx}
                              className="flex items-center gap-1.5 text-[11px]"
                              style={{ color: muted }}
                            >
                              <span
                                className={`inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center border ${
                                  isRadio ? 'rounded-full' : 'rounded-[4px]'
                                }`}
                                style={{
                                  borderColor: accent,
                                  backgroundColor: active ? accent : 'transparent',
                                }}
                              >
                                {active &&
                                  (isRadio ? (
                                    <span className="h-1.5 w-1.5 rounded-full bg-white" />
                                  ) : (
                                    <Check className="h-2.5 w-2.5 text-white" strokeWidth={3} />
                                  ))}
                              </span>
                              <span>{opt}</span>
                            </div>
                          );
                        }
                      )}
                    </div>
                  ) : field.kind === 'toggle' ? (
                    <div className="flex items-center gap-2 text-[11px]" style={{ color: muted }}>
                      <span
                        className="inline-flex h-4 w-7 items-center rounded-full p-0.5"
                        style={{ backgroundColor: accent }}
                      >
                        <span className="ml-auto h-3 w-3 rounded-full bg-white" />
                      </span>
                      <span>{field.placeholder || 'Enabled'}</span>
                    </div>
                  ) : field.kind === 'rating' ? (
                    <div className="flex items-center gap-1 py-0.5">
                      {[0, 1, 2, 3, 4].map((starIdx) => (
                        <Star
                          key={starIdx}
                          size={14}
                          className={starIdx < 4 ? 'fill-[#fbbf24] text-[#fbbf24]' : ''}
                          style={starIdx >= 4 ? { color: subtleBorder } : undefined}
                        />
                      ))}
                    </div>
                  ) : field.kind === 'scale' ? (() => {
                    const minV = field.scaleMin ?? 1;
                    const maxV = Math.max(minV + 1, field.scaleMax ?? 5);
                    const vals = Array.from({ length: Math.min(10, maxV - minV + 1) }, (_, k) => minV + k);
                    return (
                      <div className="space-y-1 py-0.5">
                        <div className="flex items-center justify-between gap-1">
                          {vals.map((v) => (
                            <div key={v} className="flex flex-1 flex-col items-center gap-1">
                              <span className="text-[9.5px]" style={{ color: muted }}>{v}</span>
                              <span
                                className="h-3.5 w-3.5 rounded-full border"
                                style={{
                                  borderColor: accent,
                                  backgroundColor: v === vals[Math.floor(vals.length / 2)] ? `${accent}28` : 'transparent',
                                }}
                              />
                            </div>
                          ))}
                        </div>
                        {(field.scaleMinLabel || field.scaleMaxLabel) && (
                          <div className="flex items-center justify-between text-[9px]" style={{ color: muted }}>
                            <span>{field.scaleMinLabel || ''}</span>
                            <span>{field.scaleMaxLabel || ''}</span>
                          </div>
                        )}
                      </div>
                    );
                  })() : field.kind === 'radio-grid' || field.kind === 'checkbox-grid' ? (() => {
                    const rows = field.rows?.length ? field.rows : ['Row 1', 'Row 2', 'Row 3'];
                    const colsList = field.options?.length ? field.options : ['1', '2', '3', '4'];
                    const isRadioGrid = field.kind === 'radio-grid';
                    return (
                      <div className="overflow-x-auto py-0.5">
                        <table className="w-full border-separate border-spacing-y-1 text-[10px]">
                          <thead>
                            <tr>
                              <th className="w-[34%]" />
                              {colsList.map((c, ci) => (
                                <th key={ci} className="px-1 text-center font-medium" style={{ color: muted }}>
                                  {c}
                                </th>
                              ))}
                            </tr>
                          </thead>
                          <tbody>
                            {rows.map((r, ri) => (
                              <tr key={ri} style={{ backgroundColor: inputBg }}>
                                <td className="rounded-l-md px-2 py-1.5 font-medium" style={{ color: text }}>
                                  {r}
                                </td>
                                {colsList.map((_, ci) => (
                                  <td
                                    key={ci}
                                    className={`px-1 py-1.5 text-center ${ci === colsList.length - 1 ? 'rounded-r-md' : ''}`}
                                  >
                                    <span
                                      className={`mx-auto inline-block h-3.5 w-3.5 border ${isRadioGrid ? 'rounded-full' : 'rounded-[4px]'}`}
                                      style={{ borderColor: accent }}
                                    />
                                  </td>
                                ))}
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    );
                  })() : field.kind === 'file' ? (
                    <div
                      className="flex min-h-[38px] items-center justify-center gap-1.5 rounded-md border border-dashed px-2.5 text-[11px]"
                      style={{ borderColor: subtleBorder, backgroundColor: inputBg, color: muted }}
                    >
                      <UploadCloud size={13} />
                      <span>{field.placeholder || 'Drop file or click to upload'}</span>
                    </div>
                  ) : field.kind === 'signature' ? (
                    <div
                      className="flex min-h-[38px] items-center rounded-md px-3"
                      style={{ backgroundColor: inputBg }}
                    >
                      <svg viewBox="0 0 120 28" className="h-6 w-28 overflow-visible">
                        <path
                          d="M4 22 C 18 4, 30 26, 48 12 C 62 2, 76 22, 114 8"
                          fill="none"
                          stroke={accent}
                          strokeWidth="2"
                          strokeLinecap="round"
                        />
                      </svg>
                    </div>
                  ) : (
                    <div
                      onClick={(e) => {
                        if (!isEditable || !isSelected || field.kind === 'select') return;
                        e.stopPropagation();
                        onSelectField(idx);
                        setEditingTarget(placeholderEditKey);
                      }}
                      className={`flex cursor-text items-center rounded-md px-2.5 text-[11px] ${
                        field.kind === 'textarea' ? 'min-h-[44px] items-start py-1.5' : 'min-h-[30px]'
                      }`}
                      style={{ backgroundColor: inputBg, color: muted }}
                    >
                      {editingTarget === placeholderEditKey ? (
                        <input
                          autoFocus
                          value={field.placeholder || ''}
                          placeholder="Type placeholder..."
                          onPointerDown={(e) => e.stopPropagation()}
                          onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                          onBlur={() => setEditingTarget(null)}
                          onKeyDown={(e) => {
                            e.stopPropagation();
                            if (e.key === 'Enter' || e.key === 'Escape') setEditingTarget(null);
                          }}
                          className="studio-no-focus-ring w-full bg-transparent text-[11px] outline-none"
                          style={{ color: muted }}
                        />
                      ) : (
                        field.placeholder ||
                        (field.kind === 'select'
                          ? (field.options || ['Choose...'])[0]
                          : `Enter ${field.label.toLowerCase()}...`)
                      )}
                    </div>
                  )}

                  {field.helperText && (
                    <div className="text-[10px]" style={{ color: muted }}>
                      {field.helperText}
                    </div>
                  )}

                  {form.showValidationPreview && field.required && (
                    <div className="text-[10px] text-red-500">
                      {field.errorMessage || `${field.label} is required`}
                    </div>
                  )}
                </div>
              )}
            </div>
          );
        })}
      </div>

      {isSelected && isEditable && (
        <button
          type="button"
          data-canvas-interactive="true"
          onPointerDown={(e) => e.stopPropagation()}
          onClick={(e) => {
            e.stopPropagation();
            const nextFields: FormField[] = [
              ...form.fields,
              {
                id: `f_${Date.now()}`,
                kind: 'text',
                label: `Question ${form.fields.length + 1}`,
                placeholder: 'Type your answer',
              },
            ];
            onUpdateForm({ ...form, fields: nextFields }, { addedField: true });
            onSelectField(nextFields.length - 1);
          }}
          className="mt-2.5 flex cursor-pointer items-center justify-center gap-1 rounded-lg border border-dashed py-1.5 text-[11px] font-medium transition-colors"
          style={{
            borderColor: `${accent}88`,
            color: accent,
          }}
        >
          <Plus className="h-3 w-3" /> Add Field
        </button>
      )}
      </div>
    </div>
  );
}
