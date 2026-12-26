'use client';

import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Check,
  CheckCircle2,
  ClipboardList,
  Clock,
  Copy,
  Download,
  Expand,
  ExternalLink,
  FileText,
  Globe2,
  Link2,
  Loader2,
  Mail,
  Plus,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type {
  FormField,
  FormFieldKind,
  FormSpec,
  FormValidationRule,
} from '../bgremove/elementSpecs';
import {
  buildUniversalFormJson,
  FORMS_GUIDE_PATH,
  submissionsToCsv,
} from '@/lib/studioFormAdapters';

interface FormInspectorPanelProps {
  spec: FormSpec;
  selectedFieldIndex: number | null;
  onSelectField: (index: number | null) => void;
  onChange: (next: FormSpec) => void;
  onClose: () => void;
  onExpandFull?: () => void;
  onExportVisual?: (format: 'png' | 'svg' | 'pdf') => void;
}

const FIELD_TYPES: { kind: FormFieldKind; label: string }[] = [
  { kind: 'text', label: 'Short answer' },
  { kind: 'textarea', label: 'Paragraph' },
  { kind: 'email', label: 'Email' },
  { kind: 'phone', label: 'Phone' },
  { kind: 'number', label: 'Number' },
  { kind: 'radio', label: 'Multiple choice' },
  { kind: 'multiselect', label: 'Checkboxes' },
  { kind: 'checkbox', label: 'Single checkbox' },
  { kind: 'select', label: 'Drop-down' },
  { kind: 'file', label: 'File upload' },
  { kind: 'scale', label: 'Linear scale' },
  { kind: 'rating', label: 'Rating' },
  { kind: 'radio-grid', label: 'Multiple-choice grid' },
  { kind: 'checkbox-grid', label: 'Tick box grid' },
  { kind: 'date', label: 'Date' },
  { kind: 'time', label: 'Time' },
  { kind: 'toggle', label: 'Toggle switch' },
  { kind: 'signature', label: 'Signature' },
  { kind: 'heading', label: 'Section heading' },
  { kind: 'divider', label: 'Divider' },
  { kind: 'button', label: 'Submit button' },
];

const FORM_FONT_OPTIONS = [
  'Inter',
  'Plus Jakarta Sans',
  'Space Grotesk',
  'Playfair Display',
  'Fraunces',
  'Archivo Black',
  'DM Sans',
];

function buildFormZodSchema(fields: FormField[]) {
  const shape: Record<string, z.ZodTypeAny> = {};
  fields.forEach((f, idx) => {
    if (f.kind === 'heading' || f.kind === 'divider' || f.kind === 'button') return;
    const key = f.id || `field_${idx + 1}`;
    if (f.kind === 'checkbox' || f.kind === 'toggle') {
      shape[key] = f.required
        ? z.boolean().refine((v) => v === true, f.errorMessage || `${f.label} is required`)
        : z.boolean().optional();
      return;
    }
    if (f.kind === 'multiselect') {
      const arr = z.array(z.string());
      shape[key] = f.required
        ? arr.min(1, f.errorMessage || `${f.label} requires at least one selection`)
        : arr.optional();
      return;
    }
    if (f.kind === 'radio-grid' || f.kind === 'checkbox-grid') {
      shape[key] = z.any().optional();
      return;
    }
    if (f.kind === 'radio' || f.kind === 'select' || f.kind === 'scale' || f.kind === 'time') {
      const str = z.string();
      shape[key] = f.required
        ? str.min(1, f.errorMessage || `${f.label} is required`)
        : str.optional();
      return;
    }
    let str = z.string();
    if (f.required) str = str.min(1, f.errorMessage || `${f.label} is required`);
    if (f.kind === 'email' || f.validation === 'email') {
      str = str.refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), f.errorMessage || 'Invalid email');
    } else if (f.kind === 'phone' || f.validation === 'phone') {
      str = str.refine((v) => !v || /^[\d+\-\s()]{7,}$/.test(v), f.errorMessage || 'Invalid phone');
    } else if (f.kind === 'number' || f.validation === 'numeric') {
      str = str.refine((v) => !v || /^-?\d+(\.\d+)?$/.test(v), f.errorMessage || 'Numbers only');
    }
    shape[key] = f.required ? str : str.optional();
  });
  return z.object(shape);
}

export default function FormInspectorPanel({
  spec,
  selectedFieldIndex,
  onSelectField,
  onChange,
  onClose,
  onExpandFull,
  onExportVisual,
}: FormInspectorPanelProps) {
  const [tab, setTab] = useState<'fields' | 'design' | 'test' | 'export'>('fields');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [testResult, setTestResult] = useState<string | null>(null);
  const [notifyEmail, setNotifyEmail] = useState(spec.ephemeralShare?.notifyEmail || '');
  const [acceptedGuidelines, setAcceptedGuidelines] = useState(Boolean(spec.ephemeralShare?.slug));
  const [publishing, setPublishing] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [responses, setResponses] = useState<Array<{ id?: string; submittedAt?: string; answers: Record<string, unknown> }>>([]);
  const [responsesError, setResponsesError] = useState<string | null>(null);
  const [loadingResponses, setLoadingResponses] = useState(false);
  const [purging, setPurging] = useState(false);

  const activeIdx =
    selectedFieldIndex !== null && selectedFieldIndex < spec.fields.length
      ? selectedFieldIndex
      : spec.fields.length > 0
        ? 0
        : -1;
  const activeField = activeIdx >= 0 ? spec.fields[activeIdx] : null;

  const zodSchema = useMemo(() => buildFormZodSchema(spec.fields), [spec.fields]);
  const rhf = useForm<Record<string, unknown>>({
    resolver: zodResolver(zodSchema),
    mode: 'onBlur',
  });

  const copyText = async (id: string, text: string) => {
    await navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
  };

  const downloadFile = (name: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  };

  const updateField = (idx: number, patch: Partial<FormField>) => {
    const next = spec.fields.map((f, i) => (i === idx ? { ...f, ...patch } : f));
    onChange({ ...spec, fields: next });
  };

  const addField = (kind: FormFieldKind) => {
    const id = `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`;
    const defaults: Record<FormFieldKind, Partial<FormField>> = {
      text: { label: 'Full Name', placeholder: 'Enter your name' },
      email: { label: 'Email Address', placeholder: 'name@company.com', validation: 'email', required: true },
      phone: { label: 'Phone Number', placeholder: '+1 (555) 000-0000', validation: 'phone' },
      number: { label: 'Quantity', placeholder: '1', validation: 'numeric' },
      date: { label: 'Due date', placeholder: 'YYYY-MM-DD' },
      time: { label: 'Preferred time', placeholder: '--:--' },
      textarea: { label: 'More details', placeholder: 'Share more details...', colSpan: 2 },
      select: { label: 'Topic', placeholder: 'Choose one', options: ['General', 'Support', 'Pricing'] },
      checkbox: { label: 'I accept terms & 24h retention notice', required: true },
      multiselect: { label: 'Select all that apply', options: ['Option A', 'Option B', 'Option C'] },
      radio: { label: 'Plan Tier', options: ['Starter', 'Pro', 'Enterprise'] },
      scale: {
        label: 'How likely are you to recommend us?',
        scaleMin: 1,
        scaleMax: 5,
        scaleMinLabel: 'Not likely',
        scaleMaxLabel: 'Very likely',
        colSpan: 2,
      },
      'radio-grid': {
        label: 'Priority matrix',
        rows: ['Speed', 'Design', 'Support'],
        options: ['Low', 'Medium', 'High'],
        colSpan: 2,
      },
      'checkbox-grid': {
        label: 'Availability',
        rows: ['Monday', 'Wednesday', 'Friday'],
        options: ['Morning', 'Afternoon', 'Evening'],
        colSpan: 2,
      },
      toggle: { label: 'Send email confirmation' },
      rating: { label: 'How would you rate this?' },
      file: { label: 'Attachment Link' },
      signature: { label: 'Full Name Signature' },
      heading: { label: 'Section Details' },
      divider: { label: 'Divider' },
      button: { label: 'Submit Response' },
    };
    const nextFields = [...spec.fields, { id, kind, label: kind, ...defaults[kind] } as FormField];
    onChange({ ...spec, fields: nextFields });
    onSelectField(nextFields.length - 1);
  };

  const moveField = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= spec.fields.length) return;
    const copy = [...spec.fields];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onChange({ ...spec, fields: copy });
    onSelectField(target);
  };

  const handlePublishEphemeral = async () => {
    if (!acceptedGuidelines) {
      setPublishError('Please accept the 24-hour data retention & acceptable-use guidelines first.');
      return;
    }
    setPublishing(true);
    setPublishError(null);
    try {
      const res = await fetch('/api/forms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          spec,
          notifyEmail: notifyEmail.trim() || null,
          guidelinesAccepted: true,
        }),
      });
      const json = (await res.json()) as {
        slug?: string;
        expiresAt?: string;
        ownerToken?: string;
        error?: string;
      };
      if (!res.ok || !json.slug || !json.expiresAt) {
        throw new Error(json.error || 'Could not publish form.');
      }
      const previousSlug = spec.ephemeralShare?.slug;
      onChange({
        ...spec,
        ephemeralShare: {
          slug: json.slug,
          expiresAt: json.expiresAt,
          ownerToken: json.ownerToken,
          notifyEmail: notifyEmail.trim() || null,
        },
      });
      if (previousSlug !== json.slug) {
        setResponses([]);
        setResponsesError(null);
      }
    } catch (err) {
      setPublishError(err instanceof Error ? err.message : 'Publishing failed');
    } finally {
      setPublishing(false);
    }
  };

  const handleFetchResponses = async () => {
    if (!spec.ephemeralShare?.slug || !spec.ephemeralShare?.ownerToken) return;
    setLoadingResponses(true);
    setResponsesError(null);
    try {
      const res = await fetch(
        `/api/forms/${encodeURIComponent(spec.ephemeralShare.slug)}/responses?token=${encodeURIComponent(spec.ephemeralShare.ownerToken)}`
      );
      if (!res.ok) {
        setResponsesError('Could not load responses. The link may have expired or been purged.');
        return;
      }
      const data = (await res.json()) as {
        submissions?: Array<{ id?: string; submittedAt?: string; answers: Record<string, unknown> }>;
      };
      setResponses(data.submissions || []);
    } catch {
      setResponsesError('Could not load responses. Check your connection and try again.');
    } finally {
      setLoadingResponses(false);
    }
  };

  const handleDeleteHosted = async () => {
    if (!spec.ephemeralShare?.slug || !spec.ephemeralShare?.ownerToken) return;
    setPurging(true);
    setResponsesError(null);
    try {
      const res = await fetch(
        `/api/forms/${encodeURIComponent(spec.ephemeralShare.slug)}?token=${encodeURIComponent(spec.ephemeralShare.ownerToken)}`,
        { method: 'DELETE' }
      );
      if (!res.ok && res.status !== 404) {
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        setResponsesError(json.error || 'Could not purge form. Please try again.');
        return;
      }
      const { ephemeralShare: _removed, ...rest } = spec;
      onChange(rest);
      setResponses([]);
      setResponsesError(null);
    } catch {
      setResponsesError('Network error while purging. Try again.');
    } finally {
      setPurging(false);
    }
  };

  const shareOrigin = typeof window !== 'undefined' ? window.location.origin : '';
  const liveFormUrl = spec.ephemeralShare?.slug ? `${shareOrigin}/f/${spec.ephemeralShare.slug}` : '';

  return (
    <div className="studio-form-inspector flex h-full flex-col bg-[#141414] text-neutral-100 select-none">
      <div className="flex items-center justify-between border-b border-[#262626] px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <ClipboardList className="h-4 w-4 text-[#a855f7]" />
          <span className="text-[13px] font-semibold">Form</span>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-md p-1 text-neutral-400 hover:bg-[#242424] hover:text-white"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      {/* Tabs */}
      <div className="grid grid-cols-4 border-b border-[#262626] px-2 text-[11px] font-medium">
        {(
          [
            { id: 'fields', label: 'Fields' },
            { id: 'design', label: 'Design' },
            { id: 'test', label: 'Test' },
            { id: 'export', label: 'Export' },
          ] as const
        ).map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`py-2 border-b-2 transition-colors ${
              tab === t.id
                ? 'border-[#a855f7] text-white'
                : 'border-transparent text-neutral-400 hover:text-neutral-200'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      <div className="flex-1 overflow-y-auto px-3.5 py-3 space-y-4 text-[12px]">
        {tab === 'fields' && (
          <>
            <div className="space-y-2">
              <div className="text-[11px] font-semibold text-neutral-400">Form Header</div>
              <input
                value={spec.title || ''}
                placeholder="Form title"
                onChange={(e) => onChange({ ...spec, title: e.target.value })}
                className="w-full rounded-lg border border-[#303038] bg-[#1b1b20] px-2.5 py-1.5 text-[12px] text-white outline-none focus:border-[#a855f7]"
              />
              <textarea
                rows={2}
                value={spec.description || ''}
                placeholder="Description..."
                onChange={(e) => onChange({ ...spec, description: e.target.value })}
                className="w-full rounded-lg border border-[#303038] bg-[#1b1b20] px-2.5 py-1.5 text-[11.5px] text-neutral-200 outline-none focus:border-[#a855f7]"
              />
            </div>

            {/* Field List */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-semibold text-neutral-400">
                <span>Fields ({spec.fields.length})</span>
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value) addField(e.target.value as FormFieldKind);
                  }}
                  className="rounded border border-[#303038] bg-[#1b1b20] px-2 py-1 text-[11px] text-[#c084fc] outline-none transition-colors focus:border-[#a855f7]"
                >
                  <option value="">+ Add field</option>
                  {FIELD_TYPES.map((ft) => (
                    <option key={ft.kind} value={ft.kind}>
                      + {ft.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1 max-h-[160px] overflow-y-auto pr-0.5">
                {spec.fields.map((f, idx) => (
                  <div
                    key={f.id || idx}
                    onClick={() => onSelectField(idx)}
                    className={`flex items-center justify-between rounded-md border px-2.5 py-1.5 cursor-pointer ${
                      idx === activeIdx
                        ? 'border-[#a855f7] bg-[#a855f7]/15 text-white'
                        : 'border-[#27272e] bg-[#1a1a20] text-neutral-300 hover:border-[#3f3f4a]'
                    }`}
                  >
                    <div className="truncate">
                      <span className="font-medium">{f.label || f.kind}</span>
                      {f.required && <span className="ml-1 text-red-400">*</span>}
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveField(idx, -1);
                        }}
                        className="p-0.5 text-neutral-400 hover:text-white"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          moveField(idx, 1);
                        }}
                        className="p-0.5 text-neutral-400 hover:text-white"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          const next = spec.fields.filter((_, i) => i !== idx);
                          onChange({ ...spec, fields: next });
                          onSelectField(next.length ? Math.max(0, idx - 1) : null);
                        }}
                        className="p-0.5 text-neutral-400 hover:text-red-400"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Selected Field Editor */}
            {activeField && activeIdx >= 0 && (
              <div className="space-y-2.5 border-t border-[#26262e] pt-3">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-[#c084fc]">
                    Field #{activeIdx + 1} ({activeField.kind})
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      const copy: FormField = {
                        ...activeField,
                        id: `f_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
                      };
                      const next = [...spec.fields];
                      next.splice(activeIdx + 1, 0, copy);
                      onChange({ ...spec, fields: next });
                      onSelectField(activeIdx + 1);
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10.5px] text-neutral-300 hover:bg-[#23232c] hover:text-white"
                  >
                    <Copy className="h-3 w-3" /> Duplicate
                  </button>
                </div>
                <input
                  value={activeField.label}
                  onChange={(e) => updateField(activeIdx, { label: e.target.value })}
                  placeholder="Field label"
                  className="w-full rounded border border-[#303038] bg-[#121216] px-2 py-1 text-[12px] text-white outline-none transition-colors focus:border-[#a855f7]"
                />
                {activeField.kind !== 'heading' && activeField.kind !== 'divider' && activeField.kind !== 'button' && (
                  <>
                    <input
                      value={activeField.placeholder || ''}
                      onChange={(e) => updateField(activeIdx, { placeholder: e.target.value })}
                      placeholder="Placeholder"
                      className="w-full rounded border border-[#303038] bg-[#121216] px-2 py-1 text-[11.5px] text-neutral-200 outline-none transition-colors focus:border-[#a855f7]"
                    />
                    {activeField.kind === 'scale' && (
                      <div className="space-y-2 rounded-lg border border-[#2a2a32] bg-[#141418] p-2">
                        <div className="grid grid-cols-2 gap-2">
                          <label className="space-y-1 text-[10.5px] text-neutral-400">
                            <span>Min</span>
                            <select
                              value={activeField.scaleMin ?? 1}
                              onChange={(e) =>
                                updateField(activeIdx, { scaleMin: Number(e.target.value) })
                              }
                              className="w-full rounded border border-[#303038] bg-[#0e0e12] px-2 py-1 text-[11px] text-white outline-none focus:border-[#a855f7]"
                            >
                              <option value={0}>0</option>
                              <option value={1}>1</option>
                            </select>
                          </label>
                          <label className="space-y-1 text-[10.5px] text-neutral-400">
                            <span>Max</span>
                            <select
                              value={activeField.scaleMax ?? 5}
                              onChange={(e) =>
                                updateField(activeIdx, { scaleMax: Number(e.target.value) })
                              }
                              className="w-full rounded border border-[#303038] bg-[#0e0e12] px-2 py-1 text-[11px] text-white outline-none focus:border-[#a855f7]"
                            >
                              {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
                                <option key={n} value={n}>{n}</option>
                              ))}
                            </select>
                          </label>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <input
                            value={activeField.scaleMinLabel || ''}
                            onChange={(e) => updateField(activeIdx, { scaleMinLabel: e.target.value })}
                            placeholder="Low label"
                            className="w-full rounded border border-[#303038] bg-[#0e0e12] px-2 py-1 text-[11px] text-white outline-none focus:border-[#a855f7]"
                          />
                          <input
                            value={activeField.scaleMaxLabel || ''}
                            onChange={(e) => updateField(activeIdx, { scaleMaxLabel: e.target.value })}
                            placeholder="High label"
                            className="w-full rounded border border-[#303038] bg-[#0e0e12] px-2 py-1 text-[11px] text-white outline-none focus:border-[#a855f7]"
                          />
                        </div>
                      </div>
                    )}
                    {(activeField.kind === 'radio-grid' || activeField.kind === 'checkbox-grid') && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10.5px] text-neutral-400">
                          <span>Rows</span>
                          <button
                            type="button"
                            onClick={() =>
                              updateField(activeIdx, {
                                rows: [
                                  ...(activeField.rows || []),
                                  `Row ${(activeField.rows?.length || 0) + 1}`,
                                ],
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 text-[10px] text-[#c084fc] hover:bg-[#23232c]"
                          >
                            <Plus className="h-2.5 w-2.5" /> Add row
                          </button>
                        </div>
                        <div className="space-y-1">
                          {(activeField.rows || []).map((rowLabel, rowIdx) => (
                            <div key={rowIdx} className="flex items-center gap-1">
                              <input
                                value={rowLabel}
                                placeholder={`Row ${rowIdx + 1}`}
                                onChange={(e) => {
                                  const next = [...(activeField.rows || [])];
                                  next[rowIdx] = e.target.value;
                                  updateField(activeIdx, { rows: next });
                                }}
                                className="min-w-0 flex-1 rounded border border-[#303038] bg-[#121216] px-2 py-1 text-[11.5px] text-neutral-200 outline-none focus:border-[#a855f7]"
                              />
                              <button
                                type="button"
                                title="Remove row"
                                onClick={() =>
                                  updateField(activeIdx, {
                                    rows: (activeField.rows || []).filter((_, i) => i !== rowIdx),
                                  })
                                }
                                className="cursor-pointer rounded p-1 text-neutral-500 hover:bg-[#23232c] hover:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                    {(activeField.kind === 'select' ||
                      activeField.kind === 'radio' ||
                      activeField.kind === 'multiselect' ||
                      activeField.kind === 'radio-grid' ||
                      activeField.kind === 'checkbox-grid') && (
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-[10.5px] text-neutral-400">
                          <span>
                            {activeField.kind === 'radio-grid' || activeField.kind === 'checkbox-grid'
                              ? 'Columns'
                              : 'Options'}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              updateField(activeIdx, {
                                options: [
                                  ...(activeField.options || []),
                                  `Option ${(activeField.options?.length || 0) + 1}`,
                                ],
                              })
                            }
                            className="inline-flex cursor-pointer items-center gap-0.5 rounded px-1 py-0.5 text-[10px] text-[#c084fc] hover:bg-[#23232c]"
                          >
                            <Plus className="h-2.5 w-2.5" /> Add option
                          </button>
                        </div>
                        <div className="space-y-1">
                          {(activeField.options || []).map((opt, optIdx) => (
                            <div key={optIdx} className="flex items-center gap-1">
                              <input
                                value={opt}
                                placeholder={`Option ${optIdx + 1}`}
                                onChange={(e) => {
                                  const next = [...(activeField.options || [])];
                                  next[optIdx] = e.target.value;
                                  updateField(activeIdx, { options: next });
                                }}
                                className="min-w-0 flex-1 rounded border border-[#303038] bg-[#121216] px-2 py-1 text-[11.5px] text-neutral-200 outline-none focus:border-[#a855f7]"
                              />
                              <button
                                type="button"
                                title="Remove option"
                                onClick={() =>
                                  updateField(activeIdx, {
                                    options: (activeField.options || []).filter((_, i) => i !== optIdx),
                                  })
                                }
                                className="cursor-pointer rounded p-1 text-neutral-500 hover:bg-[#23232c] hover:text-red-400"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            </div>
                          ))}
                          {!(activeField.options || []).length && (
                            <div className="rounded border border-dashed border-[#303038] px-2 py-1.5 text-[10.5px] text-neutral-500">
                              No options yet — add one above.
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <label className="flex items-center gap-1.5 cursor-pointer text-[11.5px]">
                        <input
                          type="checkbox"
                          checked={Boolean(activeField.required)}
                          onChange={(e) => updateField(activeIdx, { required: e.target.checked })}
                          className="accent-[#a855f7]"
                        />
                        Required
                      </label>
                      <select
                        value={activeField.colSpan || 1}
                        onChange={(e) =>
                          updateField(activeIdx, { colSpan: Number(e.target.value) as 1 | 2 })
                        }
                        className="rounded border border-[#303038] bg-[#121216] px-1.5 py-1 text-[11px] outline-none transition-colors focus:border-[#a855f7]"
                      >
                        <option value={1}>1-col width</option>
                        <option value={2}>Full width</option>
                      </select>
                    </div>
                    <select
                      value={activeField.validation || 'none'}
                      onChange={(e) =>
                        updateField(activeIdx, { validation: e.target.value as FormValidationRule })
                      }
                      className="w-full rounded border border-[#303038] bg-[#121216] px-2 py-1 text-[11.5px] outline-none transition-colors focus:border-[#a855f7]"
                    >
                      <option value="none">No extra validation</option>
                      <option value="email">Email check</option>
                      <option value="phone">Phone check</option>
                      <option value="numeric">Numbers only</option>
                    </select>
                  </>
                )}
              </div>
            )}
          </>
        )}

        {tab === 'design' && (
          <div className="space-y-3">
            <div>
              <div className="mb-1 text-[11px] text-neutral-400">Layout Style</div>
              <div className="grid grid-cols-3 gap-1.5">
                {(['card', 'minimal', 'split'] as const).map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => onChange({ ...spec, variant: v })}
                    className={`rounded-md border py-1.5 capitalize ${
                      spec.variant === v
                        ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                        : 'border-[#303038] bg-[#1b1b20] text-neutral-300'
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-[11px] text-neutral-400">Theme Tone</div>
              <div className="grid grid-cols-4 gap-1">
                {(['auto', 'dark', 'light', 'custom'] as const).map((tone) => (
                  <button
                    key={tone}
                    type="button"
                    onClick={() =>
                      onChange({
                        ...spec,
                        tone,
                        ...(tone === 'auto'
                          ? { backgroundColor: undefined, textColor: undefined, borderColor: undefined }
                          : {}),
                      })
                    }
                    className={`cursor-pointer rounded-md border py-1.5 text-[11px] capitalize ${
                      (spec.tone || 'auto') === tone
                        ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                        : 'border-[#303038] bg-[#1b1b20] text-neutral-300'
                    }`}
                  >
                    {tone}
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-[11px] text-neutral-400">Canva-Style Themes</div>
              <div className="grid grid-cols-2 gap-1.5">
                {([
                  {
                    label: 'Pastel Blush',
                    swatch: 'linear-gradient(135deg,#fff5e8,#fbcfe8)',
                    patch: {
                      templateStyle: 'pastel-gradient' as const,
                      tone: 'custom' as const,
                      headerBg: '#ffffff',
                      bodyGradient: 'linear-gradient(160deg, #fff5e8 0%, #fde2e4 55%, #f9cfe0 100%)',
                      backgroundColor: '#fff5e8',
                      textColor: '#1c1917',
                      borderColor: '#d4a5a5',
                      accentColor: '#e11d48',
                      fieldLayout: 'inline' as const,
                      titleFont: 'Archivo Black',
                      sectionBarColor: undefined,
                    },
                  },
                  {
                    label: 'Corporate Navy',
                    swatch: 'linear-gradient(135deg,#0f2957,#dbeafe)',
                    patch: {
                      templateStyle: 'corporate-sections' as const,
                      tone: 'custom' as const,
                      headerBg: '#ffffff',
                      bodyGradient: '#ffffff',
                      backgroundColor: '#ffffff',
                      textColor: '#0f172a',
                      borderColor: '#94a3b8',
                      accentColor: '#0f2957',
                      sectionBarColor: '#0f2957',
                      fieldLayout: 'dotted' as const,
                      titleFont: 'Plus Jakarta Sans',
                    },
                  },
                  {
                    label: 'Medical Teal',
                    swatch: 'linear-gradient(135deg,#0f766e,#ccfbf1)',
                    patch: {
                      templateStyle: 'corporate-sections' as const,
                      tone: 'custom' as const,
                      headerBg: '#f0fdfa',
                      bodyGradient: '#ffffff',
                      backgroundColor: '#ffffff',
                      textColor: '#042f2e',
                      borderColor: '#5eead4',
                      accentColor: '#0f766e',
                      sectionBarColor: '#0f766e',
                      fieldLayout: 'inline' as const,
                      titleFont: 'Space Grotesk',
                    },
                  },
                  {
                    label: 'Editorial Cream',
                    swatch: 'linear-gradient(135deg,#faf6ef,#d6c7b2)',
                    patch: {
                      templateStyle: 'editorial-serif' as const,
                      tone: 'custom' as const,
                      headerBg: '#faf6ef',
                      bodyGradient: '#faf6ef',
                      backgroundColor: '#faf6ef',
                      textColor: '#292524',
                      borderColor: '#d6c7b2',
                      accentColor: '#78350f',
                      sectionBarColor: '#78350f',
                      fieldLayout: 'stacked' as const,
                      titleFont: 'Playfair Display',
                    },
                  },
                  {
                    label: 'Botanical Sage',
                    swatch: 'linear-gradient(135deg,#14532d,#dcfce7)',
                    patch: {
                      templateStyle: 'pastel-gradient' as const,
                      tone: 'custom' as const,
                      headerBg: '#ffffff',
                      bodyGradient: 'linear-gradient(160deg,#f0fdf4 0%,#dcfce7 100%)',
                      backgroundColor: '#f0fdf4',
                      textColor: '#14532d',
                      borderColor: '#86efac',
                      accentColor: '#166534',
                      fieldLayout: 'inline' as const,
                      titleFont: 'Fraunces',
                    },
                  },
                  {
                    label: 'Midnight Pro',
                    swatch: 'linear-gradient(135deg,#09090b,#312e81)',
                    patch: {
                      templateStyle: 'modern' as const,
                      tone: 'dark' as const,
                      headerBg: undefined,
                      bodyGradient: undefined,
                      backgroundColor: '#14161c',
                      textColor: '#f8fafc',
                      borderColor: 'rgba(255,255,255,0.14)',
                      accentColor: '#6366f1',
                      sectionBarColor: undefined,
                      fieldLayout: 'stacked' as const,
                      titleFont: 'Plus Jakarta Sans',
                    },
                  },
                ]).map((theme) => (
                  <button
                    key={theme.label}
                    type="button"
                    onClick={() => onChange({ ...spec, ...theme.patch })}
                    className="flex cursor-pointer items-center gap-2 rounded-md border border-[#303038] bg-[#1b1b20] px-2 py-1.5 text-left text-[10.5px] font-medium text-neutral-200 transition hover:border-[#a855f7]"
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-white/20"
                      style={{ background: theme.swatch }}
                    />
                    <span className="truncate">{theme.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div>
              <div className="mb-1 text-[11px] text-neutral-400">Field Spacing</div>
              <div className="grid grid-cols-3 gap-1">
                {(['compact', 'normal', 'relaxed'] as const).map((spacing) => (
                  <button
                    key={spacing}
                    type="button"
                    onClick={() => onChange({ ...spec, spacing })}
                    className={`cursor-pointer rounded-md border py-1.5 text-[11px] capitalize ${
                      (spec.spacing || 'normal') === spacing
                        ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                        : 'border-[#303038] bg-[#1b1b20] text-neutral-300'
                    }`}
                  >
                    {spacing}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Background</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChange({ ...spec, backgroundColor: 'transparent' })}
                  className={`rounded px-1.5 py-0.5 text-[10px] ${
                    spec.backgroundColor === 'transparent'
                      ? 'bg-[#a855f7]/20 font-medium text-[#d8b4fe]'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Clear
                </button>
                <input
                  type="color"
                  value={
                    spec.backgroundColor && spec.backgroundColor.startsWith('#')
                      ? spec.backgroundColor
                      : '#14161c'
                  }
                  onChange={(e) => onChange({ ...spec, backgroundColor: e.target.value, tone: 'custom' })}
                  className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-neutral-300">Text color</span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onChange({ ...spec, textColor: undefined })}
                  className={`rounded px-1.5 py-0.5 text-[10px] ${
                    !spec.textColor
                      ? 'bg-[#a855f7]/20 font-medium text-[#d8b4fe]'
                      : 'text-neutral-400 hover:text-white'
                  }`}
                >
                  Auto
                </button>
                <input
                  type="color"
                  value={
                    spec.textColor && spec.textColor.startsWith('#')
                      ? spec.textColor
                      : '#f4f4f5'
                  }
                  onChange={(e) => onChange({ ...spec, textColor: e.target.value })}
                  className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
                />
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span>Columns</span>
              <div className="flex gap-1">
                {([1, 2] as const).map((c) => (
                  <button
                    key={c}
                    type="button"
                    onClick={() => onChange({ ...spec, columns: c })}
                    className={`rounded border px-2.5 py-1 text-[11px] ${
                      (spec.columns || 1) === c
                        ? 'border-[#a855f7] bg-[#a855f7]/20 text-white'
                        : 'border-[#303038] bg-[#1b1b20] text-neutral-300'
                    }`}
                  >
                    {c}-col
                  </button>
                ))}
              </div>
            </div>
            <div className="flex items-center justify-between">
              <span>Accent color</span>
              <input
                type="color"
                value={spec.accentColor || '#0099ff'}
                onChange={(e) => onChange({ ...spec, accentColor: e.target.value })}
                className="h-6 w-8 cursor-pointer rounded border border-[#303038] bg-transparent"
              />
            </div>
            {/* Typography & Text Size */}
            <div className="space-y-2.5 rounded-lg border border-[#2a2a32] bg-[#141418] p-2.5">
              <div className="text-[11px] font-semibold text-white">Typography &amp; Text Size</div>
              <div>
                <div className="mb-1 flex items-center justify-between text-[10.5px] text-neutral-400">
                  <span>Title size</span>
                  <span className="tabular-nums text-white">{spec.titleSize ?? 16}px</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={14}
                    max={36}
                    value={spec.titleSize ?? 16}
                    onChange={(e) => onChange({ ...spec, titleSize: Number(e.target.value) })}
                    className="flex-1 accent-[#a855f7]"
                  />
                  <div className="flex gap-0.5">
                    {([['S', 14], ['M', 18], ['L', 24]] as const).map(([lbl, sz]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => onChange({ ...spec, titleSize: sz })}
                        className={`cursor-pointer rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${
                          (spec.titleSize ?? 16) === sz
                            ? 'border-[#a855f7] bg-[#a855f7]/25 text-white'
                            : 'border-[#303038] bg-[#1b1b20] text-neutral-400 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between text-[10.5px] text-neutral-400">
                  <span>Body / field text size</span>
                  <span className="tabular-nums text-white">{spec.fontSize ?? 12}px</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min={10}
                    max={22}
                    value={spec.fontSize ?? 12}
                    onChange={(e) => onChange({ ...spec, fontSize: Number(e.target.value) })}
                    className="flex-1 accent-[#a855f7]"
                  />
                  <div className="flex gap-0.5">
                    {([['S', 11], ['M', 13], ['L', 16]] as const).map(([lbl, sz]) => (
                      <button
                        key={lbl}
                        type="button"
                        onClick={() => onChange({ ...spec, fontSize: sz })}
                        className={`cursor-pointer rounded border px-1.5 py-0.5 text-[9.5px] font-semibold ${
                          (spec.fontSize ?? 12) === sz
                            ? 'border-[#a855f7] bg-[#a855f7]/25 text-white'
                            : 'border-[#303038] bg-[#1b1b20] text-neutral-400 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1 text-[10px] text-neutral-400">
                  <span>Title font</span>
                  <select
                    value={spec.titleFont || 'Plus Jakarta Sans'}
                    onChange={(e) => onChange({ ...spec, titleFont: e.target.value })}
                    className="w-full rounded border border-[#303038] bg-[#0e0e12] px-1.5 py-1 text-[10.5px] text-white outline-none focus:border-[#a855f7]"
                  >
                    {FORM_FONT_OPTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1 text-[10px] text-neutral-400">
                  <span>Body font</span>
                  <select
                    value={spec.bodyFont || 'Inter'}
                    onChange={(e) => onChange({ ...spec, bodyFont: e.target.value })}
                    className="w-full rounded border border-[#303038] bg-[#0e0e12] px-1.5 py-1 text-[10.5px] text-white outline-none focus:border-[#a855f7]"
                  >
                    {FORM_FONT_OPTIONS.map((f) => (
                      <option key={f} value={f}>{f}</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>
            <div>
              <div className="mb-1 flex justify-between text-[11px] text-neutral-400">
                <span>Corner radius</span>
                <span>{spec.borderRadius ?? 12}px</span>
              </div>
              <input
                type="range"
                min={0}
                max={24}
                value={spec.borderRadius ?? 12}
                onChange={(e) => onChange({ ...spec, borderRadius: Number(e.target.value) })}
                className="w-full accent-[#a855f7]"
              />
            </div>
            <label className="flex cursor-pointer items-center justify-between pt-1">
              <span>Preview inline errors</span>
              <input
                type="checkbox"
                checked={Boolean(spec.showValidationPreview)}
                onChange={(e) => onChange({ ...spec, showValidationPreview: e.target.checked })}
                className="h-4 w-4 accent-[#a855f7]"
              />
            </label>
            {onExpandFull && (
              <button
                type="button"
                onClick={onExpandFull}
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-[#a855f7]/40 bg-[#a855f7]/15 py-2 text-[12px] font-semibold text-[#d8b4fe] hover:bg-[#a855f7]/25"
              >
                <Expand className="h-3.5 w-3.5" /> Open Form Builder in Canvas
              </button>
            )}
          </div>
        )}

        {tab === 'test' && (
          <form
            onSubmit={rhf.handleSubmit((data) => {
              setTestResult(`Validated ${Object.keys(data).length} fields successfully!`);
            })}
            className="space-y-3"
          >
            <div className="rounded-lg border border-[#2b2b36] bg-[#181820] px-2.5 py-2 text-[11px] text-neutral-300">
              Live React Hook Form + Zod validation sandbox
            </div>
            {spec.fields.map((f, idx) => {
              if (f.kind === 'heading' || f.kind === 'divider' || f.kind === 'button') return null;
              const key = f.id || `field_${idx + 1}`;
              const err = rhf.formState.errors[key]?.message as string | undefined;
              return (
                <div key={key} className="space-y-1">
                  <label className="block text-[11.5px] font-medium text-neutral-200">
                    {f.label}
                    {f.required && <span className="ml-1 text-red-400">*</span>}
                  </label>
                  {f.kind === 'checkbox' || f.kind === 'toggle' ? (
                    <label className="flex items-center gap-2 text-[11.5px] text-neutral-300">
                      <input type="checkbox" {...rhf.register(key)} className="accent-[#a855f7]" />
                      {f.placeholder || 'Yes'}
                    </label>
                  ) : f.kind === 'multiselect' ? (
                    <div className="space-y-1">
                      {(f.options?.length ? f.options : ['Option 1', 'Option 2']).map((o) => (
                        <label key={o} className="flex items-center gap-2 text-[11.5px] text-neutral-300">
                          <input
                            type="checkbox"
                            value={o}
                            {...rhf.register(key)}
                            className="accent-[#a855f7]"
                          />
                          {o}
                        </label>
                      ))}
                    </div>
                  ) : f.kind === 'radio' ? (
                    <div className="space-y-1">
                      {(f.options?.length ? f.options : ['Option 1', 'Option 2']).map((o) => (
                        <label key={o} className="flex items-center gap-2 text-[11.5px] text-neutral-300">
                          <input
                            type="radio"
                            value={o}
                            {...rhf.register(key)}
                            className="accent-[#a855f7]"
                          />
                          {o}
                        </label>
                      ))}
                    </div>
                  ) : f.kind === 'select' ? (
                    <select
                      {...rhf.register(key)}
                      className="w-full rounded border border-[#303038] bg-[#1a1a20] px-2 py-1.5 text-[12px] text-white outline-none transition-colors focus:border-[#a855f7]"
                    >
                      <option value="">Select...</option>
                      {(f.options || []).map((o) => (
                        <option key={o} value={o}>
                          {o}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      {...rhf.register(key)}
                      placeholder={f.placeholder || ''}
                      className="w-full rounded border border-[#303038] bg-[#1a1a20] px-2 py-1.5 text-[12px] text-white outline-none focus:border-[#a855f7]"
                    />
                  )}
                  {err && <div className="text-[11px] text-red-400">{err}</div>}
                </div>
              );
            })}
            <button
              type="submit"
              className="w-full rounded-lg bg-[#a855f7] py-2 text-[12px] font-semibold text-white hover:bg-[#9333ea]"
            >
              Test Submit Validation
            </button>
            {testResult && (
              <div className="flex items-center gap-1.5 rounded-md border border-emerald-500/30 bg-emerald-500/10 p-2 text-[11px] text-emerald-300">
                <CheckCircle2 className="h-4 w-4 shrink-0" />
                {testResult}
              </div>
            )}
          </form>
        )}

        {tab === 'export' && (
          <div className="divide-y divide-[#232329]">
            {/* Section 1: Live 24h Hosted Link */}
            <section className="space-y-3 pb-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-[12px] font-semibold text-white">
                  <Globe2 className="h-3.5 w-3.5 text-emerald-400" />
                  Live Form Link
                </div>
                {spec.ephemeralShare?.slug ? (
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
                    Active
                  </span>
                ) : (
                  <span className="text-[10px] font-medium text-neutral-500">24h auto-expiry</span>
                )}
              </div>

              {spec.ephemeralShare?.slug && (
                <div className="space-y-2">
                  <div className="flex items-center gap-1 border-b border-[#2a2a32] pb-2">
                    <Link2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span
                      className="min-w-0 flex-1 truncate font-mono text-[11px] text-neutral-100"
                      title={liveFormUrl}
                    >
                      /f/{spec.ephemeralShare.slug}
                    </span>
                    <button
                      type="button"
                      onClick={() => copyText('live-url', liveFormUrl)}
                      className="inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-2 py-1 text-[10.5px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/15"
                    >
                      {copiedId === 'live-url' ? (
                        <>
                          <Check className="h-3 w-3" /> Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3 w-3" /> Copy
                        </>
                      )}
                    </button>
                    <a
                      href={`/f/${spec.ephemeralShare.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Open live form"
                      className="inline-flex shrink-0 items-center justify-center rounded-md p-1.5 text-neutral-400 transition-colors hover:bg-white/[0.06] hover:text-white"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-neutral-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3 text-neutral-500" />
                      Expires {new Date(spec.ephemeralShare.expiresAt).toLocaleString()}
                    </span>
                    <span className="inline-flex items-center gap-1 text-neutral-500">
                      <ShieldCheck className="h-3 w-3" />
                      {responses.length} loaded
                    </span>
                  </div>

                  {responsesError && (
                    <div className="flex items-start gap-1.5 text-[10.5px] text-red-400">
                      <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                      <span>{responsesError}</span>
                    </div>
                  )}

                  <div className="flex items-center gap-1.5 pt-0.5">
                    <button
                      type="button"
                      onClick={handleFetchResponses}
                      disabled={loadingResponses || purging}
                      className="flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#202026] py-1.5 text-[11px] font-medium text-neutral-100 transition-colors hover:bg-[#2a2a33] disabled:opacity-50"
                    >
                      {loadingResponses ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Clock className="h-3 w-3 text-neutral-400" />
                      )}
                      {loadingResponses ? 'Loading...' : 'Responses'}
                    </button>
                    {responses.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          downloadFile(
                            `form-${spec.ephemeralShare!.slug}-responses.csv`,
                            submissionsToCsv(spec, responses),
                            'text/csv'
                          )
                        }
                        className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-[#0099ff] px-2.5 py-1.5 text-[11px] font-semibold text-white transition-colors hover:bg-[#0084dc]"
                        title="Export responses as CSV"
                      >
                        <Download className="h-3 w-3" /> CSV
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={handleDeleteHosted}
                      disabled={purging}
                      className="inline-flex cursor-pointer items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-medium text-red-400 transition-colors hover:bg-red-500/15 hover:text-red-300 disabled:opacity-50"
                      title="Delete hosted form & uploads now"
                    >
                      {purging ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Trash2 className="h-3 w-3" />
                      )}
                      {purging ? 'Purging' : 'Purge'}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                  <input
                    id="form-notify-email"
                    type="email"
                    value={notifyEmail}
                    onChange={(e) => setNotifyEmail(e.target.value)}
                    placeholder="Reminder email (optional)"
                    autoComplete="email"
                    className="w-full rounded-lg border border-[#2c2c34] bg-[#0e0e12] py-2 pl-8 pr-2.5 text-[11.5px] text-white placeholder:text-neutral-600 outline-none transition-colors focus:border-emerald-400/70"
                  />
                </div>

                <div className="flex items-start justify-between gap-2">
                  <label
                    htmlFor="form-accept-guidelines"
                    className="flex cursor-pointer items-start gap-2 text-[10.5px] leading-snug text-neutral-400"
                  >
                    <input
                      id="form-accept-guidelines"
                      type="checkbox"
                      checked={acceptedGuidelines}
                      onChange={(e) => setAcceptedGuidelines(e.target.checked)}
                      className="mt-0.5 h-3.5 w-3.5 shrink-0 accent-emerald-500"
                    />
                    <span>
                      Accept{' '}
                      <a
                        href={`${FORMS_GUIDE_PATH}#retention`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-neutral-200 underline decoration-white/25 underline-offset-2 hover:text-emerald-300"
                      >
                        24h retention
                      </a>{' '}
                      &amp;{' '}
                      <a
                        href={`${FORMS_GUIDE_PATH}#acceptable-use`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-neutral-200 underline decoration-white/25 underline-offset-2 hover:text-emerald-300"
                      >
                        rules
                      </a>
                    </span>
                  </label>
                  <a
                    href={FORMS_GUIDE_PATH}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex shrink-0 items-center gap-1 text-[10px] font-medium text-neutral-500 transition-colors hover:text-emerald-300"
                    title="Read full hosting guide"
                  >
                    <BookOpen className="h-3 w-3" />
                    Guide
                    <ExternalLink className="h-2.5 w-2.5" />
                  </a>
                </div>

                {publishError && (
                  <div className="flex items-start gap-1.5 text-[10.5px] text-red-400">
                    <ShieldAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                    <span>{publishError}</span>
                  </div>
                )}

                <button
                  type="button"
                  disabled={publishing}
                  onClick={handlePublishEphemeral}
                  className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-emerald-600 py-2.5 text-[11.5px] font-semibold text-white transition-colors hover:bg-emerald-500 active:scale-[0.99] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {publishing ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" /> Publishing...
                    </>
                  ) : spec.ephemeralShare?.slug ? (
                    'Refresh 24h Link'
                  ) : (
                    'Publish 24h Link'
                  )}
                </button>
              </div>
            </section>

            {/* Section 2: Visual Export */}
            {onExportVisual && (
              <section className="space-y-2.5 py-4">
                <div className="text-[11.5px] font-semibold text-white">Visual Export</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {(['png', 'svg', 'pdf'] as const).map((fmt) => (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => onExportVisual(fmt)}
                      className="cursor-pointer rounded-lg bg-[#1e1e25] py-2 text-[11px] font-semibold uppercase tracking-wide text-neutral-200 transition-colors hover:bg-[#2a2a34] hover:text-white active:scale-[0.98]"
                    >
                      {fmt}
                    </button>
                  ))}
                </div>
              </section>
            )}

            {/* Section 3: Schema Backup */}
            <section className="space-y-2.5 pt-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-1.5 text-[11.5px] font-semibold text-white">
                  <FileText className="h-3.5 w-3.5 text-neutral-400" />
                  Schema Backup
                </div>
                <span className="text-[10px] text-neutral-500">JSON</span>
              </div>
              <button
                type="button"
                onClick={() =>
                  downloadFile(
                    'universal-form-schema.json',
                    buildUniversalFormJson(spec),
                    'application/json'
                  )
                }
                className="flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-[#1e1e25] py-2 text-[11px] font-medium text-neutral-200 transition-colors hover:bg-[#2a2a34] hover:text-white active:scale-[0.98]"
              >
                <Download className="h-3.5 w-3.5" />
                Download JSON Schema
              </button>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
