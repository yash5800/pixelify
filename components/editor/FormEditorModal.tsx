'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ClipboardList,
  Copy,
  Eye,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type {
  FormField,
  FormFieldKind,
  FormSpec,
  FormValidationRule,
} from '@/components/bgremove/elementSpecs';
import { FORM_FIELD_TYPES, renderFormToSvg } from '@/lib/studioFormRenderer';

interface FormEditorModalProps {
  spec: FormSpec;
  canvasBackground?: string;
  embedded?: boolean;
  onSave: (nextSpec: FormSpec) => void;
  onClose: () => void;
}

function InteractiveFormPreview({ spec }: { spec: FormSpec }) {
  const [submittedMsg, setSubmittedMsg] = useState<string | null>(null);

  const schema = useMemo(() => {
    const shape: Record<string, z.ZodTypeAny> = {};
    spec.fields.forEach((field, idx) => {
      const key = `f_${idx}`;
      if (field.kind === 'divider' || field.kind === 'heading' || field.kind === 'button') return;
      if (field.kind === 'checkbox' || field.kind === 'toggle') {
        shape[key] = field.required
          ? z.boolean().refine((v) => v === true, { message: field.errorMessage || 'Required' })
          : z.boolean().optional();
        return;
      }
      if (field.kind === 'multiselect') {
        const arr = z.array(z.string());
        shape[key] = field.required
          ? arr.min(1, field.errorMessage || `${field.label} requires at least one selection`)
          : arr.optional();
        return;
      }
      if (field.kind === 'radio' || field.kind === 'select') {
        const str = z.string();
        shape[key] = field.required
          ? str.min(1, field.errorMessage || `${field.label} is required`)
          : str.optional();
        return;
      }
      let str = z.string();
      if (field.required) {
        str = str.min(1, field.errorMessage || `${field.label} is required`);
      }
      if (field.validation === 'email' || field.kind === 'email') {
        shape[key] = field.required
          ? str.email(field.errorMessage || 'Enter a valid email')
          : z.union([z.literal(''), z.string().email('Enter a valid email')]).optional();
        return;
      }
      if (field.validation === 'phone' || field.kind === 'phone') {
        const rx = /^[+]?[\d\s()-]{7,}$/;
        shape[key] = field.required
          ? str.regex(rx, field.errorMessage || 'Enter a valid phone number')
          : z.union([z.literal(''), z.string().regex(rx, 'Enter a valid phone number')]).optional();
        return;
      }
      if (field.validation === 'minLength') {
        shape[key] = str.min(3, field.errorMessage || 'Minimum 3 characters');
        return;
      }
      shape[key] = field.required ? str : str.optional();
    });
    return z.object(shape);
  }, [spec.fields]);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<Record<string, unknown>>({
    resolver: zodResolver(schema),
  });

  const isLight = spec.tone === 'light';
  const accent = spec.accentColor || '#0099ff';

  return (
    <form
      onSubmit={handleSubmit((data) => {
        setSubmittedMsg(`Validation passed (${Object.keys(data).length} fields).`);
      })}
      className="space-y-3 rounded-[14px] border p-4"
      style={{
        backgroundColor: spec.backgroundColor || (isLight ? '#ffffff' : '#14161c'),
        borderColor: spec.borderColor || (isLight ? '#e2e8f0' : '#262626'),
        color: isLight ? '#0f172a' : '#f8fafc',
      }}
    >
      {spec.title && <h3 className="text-[16px] font-bold">{spec.title}</h3>}
      {spec.description && <p className="text-[12px] opacity-70">{spec.description}</p>}
      <div className={`grid gap-3 ${spec.columns === 2 ? 'grid-cols-2' : 'grid-cols-1'}`}>
        {spec.fields.map((field, idx) => {
          const key = `f_${idx}`;
          const err = errors[key]?.message as string | undefined;
          const spanCls =
            spec.columns === 2 && (field.colSpan === 2 || ['heading', 'divider', 'button', 'textarea'].includes(field.kind))
              ? 'col-span-2'
              : '';
          if (field.kind === 'divider') return <hr key={key} className={`border-current/15 ${spanCls}`} />;
          if (field.kind === 'heading') {
            return (
              <h4 key={key} className={`text-[13px] font-bold ${spanCls}`}>
                {field.label}
              </h4>
            );
          }
          if (field.kind === 'button') {
            return (
              <button
                key={key}
                type="submit"
                style={{ backgroundColor: accent }}
                className={`h-9 cursor-pointer rounded-[9px] px-4 text-[12px] font-semibold text-white ${spanCls}`}
              >
                {field.label || 'Submit'}
              </button>
            );
          }
          return (
            <label key={key} className={`block text-[11.5px] font-medium ${spanCls}`}>
              <span>
                {field.label}
                {field.required && <span className="ml-0.5 text-[#ff5577]">*</span>}
              </span>
              {field.kind === 'textarea' ? (
                <textarea
                  {...register(key)}
                  rows={2}
                  placeholder={field.placeholder}
                  className="mt-1 w-full rounded-[8px] border border-current/20 bg-black/15 px-2.5 py-1.5 text-[12px] outline-none"
                />
              ) : field.kind === 'checkbox' || field.kind === 'toggle' ? (
                <div className="mt-1 flex items-center gap-2">
                  <input type="checkbox" {...register(key)} className="accent-[#0099ff]" />
                  <span className="text-[11.5px] opacity-80">{field.placeholder || field.label}</span>
                </div>
              ) : field.kind === 'multiselect' ? (
                <div className="mt-1 space-y-1">
                  {(field.options?.length ? field.options : ['Option 1', 'Option 2']).map((opt) => (
                    <label key={opt} className="flex items-center gap-2 text-[11.5px]">
                      <input
                        type="checkbox"
                        value={opt}
                        {...register(key)}
                        className="accent-[#0099ff]"
                      />
                      <span className="opacity-85">{opt}</span>
                    </label>
                  ))}
                </div>
              ) : field.kind === 'radio' ? (
                <div className="mt-1 space-y-1">
                  {(field.options?.length ? field.options : ['Option 1', 'Option 2']).map((opt) => (
                    <label key={opt} className="flex items-center gap-2 text-[11.5px]">
                      <input
                        type="radio"
                        value={opt}
                        {...register(key)}
                        className="accent-[#0099ff]"
                      />
                      <span className="opacity-85">{opt}</span>
                    </label>
                  ))}
                </div>
              ) : field.kind === 'select' ? (
                <select
                  {...register(key)}
                  className="mt-1 h-8 w-full rounded-[8px] border border-current/20 bg-black/15 px-2 text-[12px] outline-none"
                >
                  {(field.options || ['Option 1', 'Option 2']).map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={field.kind === 'date' ? 'date' : field.kind === 'number' ? 'number' : 'text'}
                  {...register(key)}
                  placeholder={field.placeholder}
                  className="mt-1 h-8 w-full rounded-[8px] border border-current/20 bg-black/15 px-2.5 text-[12px] outline-none"
                />
              )}
              {err && <span className="mt-0.5 block text-[10.5px] text-[#ff5577]">{err}</span>}
            </label>
          );
        })}
      </div>
      {submittedMsg && (
        <div className="flex items-center gap-1.5 rounded-[8px] bg-[#22c55e]/15 px-3 py-2 text-[11.5px] text-[#22c55e]">
          <CheckCircle2 size={14} />
          <span>{submittedMsg}</span>
        </div>
      )}
    </form>
  );
}

export default function FormEditorModal({
  spec,
  canvasBackground,
  embedded = false,
  onSave,
  onClose,
}: FormEditorModalProps) {
  const [draft, setDraft] = useState<FormSpec>(() => ({
    ...spec,
    fields: spec.fields.map((f, i) => ({ id: f.id || `field-${i}`, ...f })),
  }));
  const [tab, setTab] = useState<'fields' | 'design'>('fields');
  const [previewMode, setPreviewMode] = useState<'canvas' | 'interactive'>('canvas');
  const [newFieldKind, setNewFieldKind] = useState<FormFieldKind>('text');

  const renderedSvg = useMemo(
    () => renderFormToSvg(draft, 400, canvasBackground),
    [draft, canvasBackground]
  );

  const updateField = (idx: number, patch: Partial<FormField>) => {
    setDraft((prev) => ({
      ...prev,
      fields: prev.fields.map((f, i) => (i === idx ? { ...f, ...patch } : f)),
    }));
  };

  const addField = (kind: FormFieldKind) => {
    const labelMap: Partial<Record<FormFieldKind, string>> = {
      text: 'Full name',
      email: 'Email address',
      phone: 'Phone number',
      number: 'Quantity',
      date: 'Preferred date',
      time: 'Preferred time',
      select: 'Choose option',
      textarea: 'Message',
      radio: 'Select one',
      checkbox: 'I agree to the terms',
      multiselect: 'Select all that apply',
      scale: 'Linear scale',
      'radio-grid': 'Multiple-choice grid',
      'checkbox-grid': 'Tick box grid',
      toggle: 'Subscribe to updates',
      rating: 'Rating',
      file: 'Attachment',
      signature: 'Signature',
      heading: 'Section title',
      divider: 'Divider',
      button: 'Submit',
    };
    const next: FormField = {
      id: `field-${Date.now()}`,
      kind,
      label: labelMap[kind] || 'Field',
      placeholder: kind === 'email' ? 'you@example.com' : kind === 'phone' ? '+1 (555) 000-0000' : 'Enter value…',
      options:
        kind === 'select' || kind === 'radio' || kind === 'multiselect'
          ? ['Option A', 'Option B']
          : kind === 'radio-grid' || kind === 'checkbox-grid'
            ? ['Low', 'Medium', 'High']
            : undefined,
      rows: kind === 'radio-grid' || kind === 'checkbox-grid' ? ['Row 1', 'Row 2', 'Row 3'] : undefined,
      scaleMin: kind === 'scale' ? 1 : undefined,
      scaleMax: kind === 'scale' ? 5 : undefined,
      scaleMinLabel: kind === 'scale' ? 'Low' : undefined,
      scaleMaxLabel: kind === 'scale' ? 'High' : undefined,
      validation: kind === 'email' ? 'email' : kind === 'phone' ? 'phone' : 'none',
    };
    setDraft((prev) => ({ ...prev, fields: [...prev.fields, next] }));
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.fields.length) return;
    setDraft((prev) => {
      const next = [...prev.fields];
      [next[idx], next[target]] = [next[target], next[idx]];
      return { ...prev, fields: next };
    });
  };

  const duplicateField = (idx: number) => {
    setDraft((prev) => {
      const copy = { ...prev.fields[idx], id: `field-${Date.now()}` };
      const next = [...prev.fields];
      next.splice(idx + 1, 0, copy);
      return { ...prev, fields: next };
    });
  };

  const removeField = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      fields: prev.fields.filter((_, i) => i !== idx),
    }));
  };

  return (
    <div
      className={
        embedded
          ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-[#090909] text-white'
          : 'fixed inset-0 z-[130] grid place-items-center bg-black/75 p-4 backdrop-blur-sm'
      }
      onPointerDown={(e) => {
        if (!embedded && e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal={!embedded}
        aria-label="Visual Form Builder"
        className={
          embedded
            ? 'flex min-h-0 flex-1 flex-col overflow-hidden bg-[#141418] text-white'
            : 'flex max-h-[90vh] w-full max-w-[1020px] flex-col overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] text-white'
        }
      >
        <div className="flex items-center justify-between border-b border-[#262626] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#10b981]/15 text-[#10b981]">
              <ClipboardList size={16} />
            </span>
            <div>
              <h2 className="text-[14px] font-semibold">Visual Form Builder</h2>
              <p className="text-[11px] text-[#888888]">
                Build multi-column form layouts, validation states &amp; interactive previews
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form builder"
            className="grid h-8 w-8 cursor-pointer place-items-center rounded-full text-[#999999] hover:bg-[#1c1c1c] hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        <div className="grid min-h-0 flex-1 grid-cols-1 lg:grid-cols-[1.15fr_0.85fr]">
          {/* Left: Builder */}
          <div className="flex min-h-0 flex-col border-b border-[#262626] lg:border-b-0 lg:border-r">
            <div className="flex items-center gap-1 border-b border-[#262626] px-4 py-2">
              {(['fields', 'design'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTab(t)}
                  className={`cursor-pointer rounded-full px-3.5 py-1.5 text-[12px] font-medium capitalize ${
                    tab === t ? 'bg-white text-black' : 'text-[#999999] hover:text-white'
                  }`}
                >
                  {t === 'fields' ? `Fields (${draft.fields.length})` : 'Layout & Style'}
                </button>
              ))}
            </div>

            <div className="studio-hover-scroll min-h-0 flex-1 overflow-y-auto p-4">
              {tab === 'fields' ? (
                <div className="space-y-3">
                  {/* Quick add field bar */}
                  <div className="flex items-center gap-2 rounded-[12px] border border-[#262626] bg-[#090909] p-2.5">
                    <select
                      value={newFieldKind}
                      onChange={(e) => setNewFieldKind(e.target.value as FormFieldKind)}
                      className="h-8 flex-1 rounded-[8px] border border-[#262626] bg-[#141414] px-2.5 text-[12px] text-white outline-none"
                    >
                      {FORM_FIELD_TYPES.map((ft) => (
                        <option key={ft.kind} value={ft.kind}>
                          {ft.label}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => addField(newFieldKind)}
                      className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-[8px] bg-[#0099ff] px-3 text-[12px] font-semibold text-black hover:bg-[#33adff]"
                    >
                      <Plus size={13} /> Add field
                    </button>
                  </div>

                  {/* Field list */}
                  <div className="space-y-2">
                    {draft.fields.map((field, idx) => (
                      <div
                        key={field.id || idx}
                        className="space-y-2 rounded-[12px] border border-[#262626] bg-[#1a1a1a] p-3"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="rounded bg-[#090909] px-2 py-0.5 text-[10px] font-semibold uppercase text-[#0099ff]">
                            {field.kind}
                          </span>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => moveField(idx, -1)}
                              className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#999999] hover:bg-[#262626] hover:text-white disabled:opacity-30"
                            >
                              <ArrowUp size={12} />
                            </button>
                            <button
                              type="button"
                              disabled={idx === draft.fields.length - 1}
                              onClick={() => moveField(idx, 1)}
                              className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#999999] hover:bg-[#262626] hover:text-white disabled:opacity-30"
                            >
                              <ArrowDown size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => duplicateField(idx)}
                              className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#999999] hover:bg-[#262626] hover:text-white"
                            >
                              <Copy size={12} />
                            </button>
                            <button
                              type="button"
                              onClick={() => removeField(idx)}
                              className="grid h-6 w-6 cursor-pointer place-items-center rounded text-[#999999] hover:bg-[#ff5577]/15 hover:text-[#ff5577]"
                            >
                              <Trash2 size={12} />
                            </button>
                          </div>
                        </div>

                        {field.kind !== 'divider' && (
                          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                            <input
                              value={field.label}
                              onChange={(e) => updateField(idx, { label: e.target.value })}
                              placeholder="Field label"
                              className="h-8 rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 text-[11.5px] text-white outline-none focus:border-[#0099ff]"
                            />
                            {field.kind !== 'heading' && field.kind !== 'button' && (
                              <input
                                value={field.placeholder || ''}
                                onChange={(e) => updateField(idx, { placeholder: e.target.value })}
                                placeholder="Placeholder / helper"
                                className="h-8 rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 text-[11.5px] text-white outline-none focus:border-[#0099ff]"
                              />
                            )}
                          </div>
                        )}

                        {(field.kind === 'select' || field.kind === 'radio' || field.kind === 'multiselect') && (
                          <input
                            value={(field.options || []).join(', ')}
                            onChange={(e) =>
                              updateField(idx, {
                                options: e.target.value
                                  .split(',')
                                  .map((s) => s.trim())
                                  .filter(Boolean),
                              })
                            }
                            placeholder="Options (comma-separated, e.g. Basic, Pro, Enterprise)"
                            className="h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 text-[11.5px] text-white outline-none focus:border-[#0099ff]"
                          />
                        )}

                        {field.kind !== 'divider' && field.kind !== 'heading' && field.kind !== 'button' && (
                          <div className="flex flex-wrap items-center gap-3 text-[11px] text-[#cccccc]">
                            <label className="flex cursor-pointer items-center gap-1.5">
                              <input
                                type="checkbox"
                                checked={Boolean(field.required)}
                                onChange={(e) => updateField(idx, { required: e.target.checked })}
                                className="accent-[#0099ff]"
                              />
                              Required
                            </label>
                            {draft.columns === 2 && (
                              <label className="flex cursor-pointer items-center gap-1.5">
                                <input
                                  type="checkbox"
                                  checked={field.colSpan === 2}
                                  onChange={(e) =>
                                    updateField(idx, { colSpan: e.target.checked ? 2 : 1 })
                                  }
                                  className="accent-[#0099ff]"
                                />
                                Full width
                              </label>
                            )}
                            <select
                              value={field.validation || 'none'}
                              onChange={(e) =>
                                updateField(idx, {
                                  validation: e.target.value as FormValidationRule,
                                })
                              }
                              className="h-7 rounded-[7px] border border-[#262626] bg-[#090909] px-2 text-[11px] text-white outline-none"
                            >
                              <option value="none">No extra rule</option>
                              <option value="email">Email format</option>
                              <option value="phone">Phone format</option>
                              <option value="numeric">Numeric</option>
                              <option value="minLength">Min 3 chars</option>
                            </select>
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <label className="text-[11px] text-[#999999]">
                      Form title
                      <input
                        value={draft.title || ''}
                        onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                      />
                    </label>
                    <label className="text-[11px] text-[#999999]">
                      Description
                      <input
                        value={draft.description || ''}
                        onChange={(e) => setDraft((p) => ({ ...p, description: e.target.value }))}
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2.5 text-[12px] text-white outline-none focus:border-[#0099ff]"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-[11px] text-[#999999]">
                      Variant
                      <select
                        value={draft.variant}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, variant: e.target.value as FormSpec['variant'] }))
                        }
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2 text-[11.5px] text-white"
                      >
                        <option value="card">Card</option>
                        <option value="minimal">Minimal</option>
                        <option value="split">Split panel</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-[#999999]">
                      Theme tone
                      <select
                        value={draft.tone || 'dark'}
                        onChange={(e) =>
                          setDraft((p) => ({
                            ...p,
                            tone: e.target.value as FormSpec['tone'],
                            backgroundColor: undefined,
                            borderColor: undefined,
                          }))
                        }
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2 text-[11.5px] text-white"
                      >
                        <option value="dark">Dark</option>
                        <option value="light">Light</option>
                        <option value="custom">Custom</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-[#999999]">
                      Columns
                      <select
                        value={draft.columns || 1}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, columns: Number(e.target.value) as 1 | 2 }))
                        }
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2 text-[11.5px] text-white"
                      >
                        <option value={1}>1 column</option>
                        <option value={2}>2 columns</option>
                      </select>
                    </label>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <label className="text-[11px] text-[#999999]">
                      Accent color
                      <div className="mt-1 flex h-8 items-center gap-2 rounded-[8px] border border-[#262626] bg-[#090909] px-2">
                        <input
                          type="color"
                          value={draft.accentColor || '#0099ff'}
                          onChange={(e) => setDraft((p) => ({ ...p, accentColor: e.target.value }))}
                          className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <span className="font-mono text-[10px]">{draft.accentColor || '#0099ff'}</span>
                      </div>
                    </label>
                    <label className="text-[11px] text-[#999999]">
                      Spacing
                      <select
                        value={draft.spacing || 'normal'}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, spacing: e.target.value as FormSpec['spacing'] }))
                        }
                        className="mt-1 h-8 w-full rounded-[8px] border border-[#262626] bg-[#090909] px-2 text-[11.5px] text-white"
                      >
                        <option value="compact">Compact</option>
                        <option value="normal">Normal</option>
                        <option value="relaxed">Relaxed</option>
                      </select>
                    </label>
                    <label className="text-[11px] text-[#999999]">
                      Corner radius ({draft.borderRadius ?? 16}px)
                      <input
                        type="range"
                        min={0}
                        max={32}
                        value={draft.borderRadius ?? 16}
                        onChange={(e) =>
                          setDraft((p) => ({ ...p, borderRadius: Number(e.target.value) }))
                        }
                        className="mt-3 w-full accent-[#0099ff]"
                      />
                    </label>
                  </div>

                  <label className="flex cursor-pointer items-center justify-between rounded-[10px] border border-[#262626] bg-[#1a1a1a] px-3 py-2.5 text-[12px]">
                    <span>Preview error states on canvas</span>
                    <input
                      type="checkbox"
                      checked={Boolean(draft.showValidationPreview)}
                      onChange={(e) =>
                        setDraft((p) => ({ ...p, showValidationPreview: e.target.checked }))
                      }
                      className="accent-[#0099ff]"
                    />
                  </label>
                </div>
              )}
            </div>
          </div>

          {/* Right: Live Preview */}
          <div className="flex min-h-0 flex-col justify-between bg-[#090909] p-5">
            <div className="min-h-0 flex-1 overflow-y-auto">
              <div className="mb-3 flex items-center justify-between">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#888888]">
                  Form Preview
                </span>
                <div className="flex rounded-full border border-[#262626] bg-[#141414] p-0.5 text-[10.5px]">
                  <button
                    type="button"
                    onClick={() => setPreviewMode('canvas')}
                    className={`cursor-pointer rounded-full px-2.5 py-1 ${
                      previewMode === 'canvas' ? 'bg-white font-semibold text-black' : 'text-[#999999]'
                    }`}
                  >
                    Canvas SVG
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode('interactive')}
                    className={`flex cursor-pointer items-center gap-1 rounded-full px-2.5 py-1 ${
                      previewMode === 'interactive'
                        ? 'bg-[#0099ff] font-semibold text-black'
                        : 'text-[#999999]'
                    }`}
                  >
                    <Eye size={11} /> Test Validation
                  </button>
                </div>
              </div>

              {previewMode === 'canvas' ? (
                <div
                  className="flex items-start justify-center rounded-[14px] border border-[#262626] bg-[#141414] p-3 [&>svg]:h-auto [&>svg]:max-h-[54vh] [&>svg]:w-full"
                  dangerouslySetInnerHTML={{ __html: renderedSvg.svg }}
                />
              ) : (
                <InteractiveFormPreview spec={draft} />
              )}
            </div>

            <div className="mt-4 flex items-center justify-end gap-2.5 border-t border-[#262626] pt-4">
              <button
                type="button"
                onClick={onClose}
                className="h-9 cursor-pointer rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-4 text-[12px] font-medium text-white hover:border-[#3a3a3a]"
              >
                {embedded ? 'Back to Canvas' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={() => {
                  onSave(draft);
                  onClose();
                }}
                className="h-9 cursor-pointer rounded-[10px] bg-white px-5 text-[12px] font-semibold text-black hover:bg-white/90"
              >
                Apply form
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
