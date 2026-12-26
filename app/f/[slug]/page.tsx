'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import {
  Check,
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  ShieldCheck,
  Star,
  UploadCloud,
} from 'lucide-react';
import type { FormField, FormSpec } from '@/components/bgremove/elementSpecs';
import { isLightBackground } from '@/lib/studioTypes';

interface LoadedFormPayload {
  slug: string;
  title: string;
  description?: string;
  formSpec: FormSpec;
  expiresAt: string;
}

interface UploadedFormFile {
  name: string;
  type: string;
  size: number;
  url: string;
}

type GridAnswer = Record<string, string | string[]>;
type AnswerValue = string | boolean | string[] | UploadedFormFile | GridAnswer;

function formatFileSize(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function formatExpiryRemaining(expiresAt: string): string {
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (!Number.isFinite(ms) || ms <= 0) return 'Expiring soon';
  const hrs = Math.ceil(ms / (1000 * 60 * 60));
  return hrs <= 1 ? 'Expires in <1h' : `Auto-deletes in ${hrs}h`;
}

function isAnswered(value: AnswerValue | undefined): boolean {
  if (value === undefined || value === null) return false;
  if (typeof value === 'string') return value.trim() !== '';
  if (typeof value === 'boolean') return value;
  if (Array.isArray(value)) return value.length > 0;
  if (typeof value === 'object' && 'url' in value) return Boolean((value as UploadedFormFile).url);
  if (typeof value === 'object') {
    return Object.values(value).some((v) =>
      Array.isArray(v) ? v.length > 0 : Boolean(v)
    );
  }
  return false;
}

function validateField(field: FormField, value: AnswerValue | undefined): string | null {
  if (!field.required) return null;
  if (!isAnswered(value)) {
    return field.errorMessage || `${field.label} is required`;
  }
  if (typeof value === 'string' && value.trim()) {
    const isEmail = field.kind === 'email' || field.validation === 'email';
    const isPhone = field.kind === 'phone' || field.validation === 'phone';
    const isNumber = field.kind === 'number' || field.validation === 'numeric';
    if (isEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      return field.errorMessage || 'Enter a valid email address';
    }
    if (isPhone && !/^[+]?[\d\s()-]{7,}$/.test(value)) {
      return field.errorMessage || 'Enter a valid phone number';
    }
    if (isNumber && !/^-?\d+(\.\d+)?$/.test(value)) {
      return field.errorMessage || 'Enter a valid number';
    }
  }
  return null;
}

export default function HostedEphemeralFormPage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug || '';
  const [data, setData] = useState<LoadedFormPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<string, AnswerValue>>({});
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [uploading, setUploading] = useState<Record<string, boolean>>({});
  const [uploadErrors, setUploadErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [submitErr, setSubmitErr] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let active = true;
    (async () => {
      try {
        const res = await fetch(`/api/forms/${encodeURIComponent(slug)}`);
        const json = (await res.json()) as LoadedFormPayload & { error?: string };
        if (!res.ok) throw new Error(json.error || 'Form expired or unavailable.');
        if (active) setData(json);
      } catch (err) {
        if (active) setError(err instanceof Error ? err.message : 'Unable to load form.');
      } finally {
        if (active) setLoading(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [slug]);

  const setAnswer = (key: string, value: AnswerValue) => {
    setAnswers((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleFileUpload = async (key: string, file: File | undefined) => {
    if (!file) return;
    setUploadErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
    if (file.size > 10 * 1024 * 1024) {
      setUploadErrors((prev) => ({ ...prev, [key]: 'File is too large (max 10 MB).' }));
      return;
    }
    setUploading((prev) => ({ ...prev, [key]: true }));
    try {
      const body = new FormData();
      body.append('file', file);
      const res = await fetch(`/api/forms/${encodeURIComponent(slug)}/upload`, {
        method: 'POST',
        body,
      });
      const json = (await res.json().catch(() => ({}))) as {
        file?: UploadedFormFile;
        error?: string;
      };
      if (!res.ok || !json.file?.url) {
        throw new Error(json.error || 'Upload failed.');
      }
      setAnswer(key, json.file);
    } catch (err) {
      setUploadErrors((prev) => ({
        ...prev,
        [key]: err instanceof Error ? err.message : 'Upload failed.',
      }));
    } finally {
      setUploading((prev) => ({ ...prev, [key]: false }));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) return;
    setSubmitErr(null);

    const errors: Record<string, string> = {};
    data.formSpec.fields.forEach((field, idx) => {
      if (field.kind === 'heading' || field.kind === 'divider' || field.kind === 'button') return;
      const key = field.id || `field_${idx + 1}`;
      const message = validateField(field, answers[key]);
      if (message) errors[key] = message;
    });
    if (Object.values(uploading).some(Boolean)) {
      setSubmitErr('Please wait for file uploads to finish.');
      return;
    }
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setSubmitErr('Please review the highlighted fields before submitting.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Record<string, AnswerValue> = {};
      Object.entries(answers).forEach(([key, value]) => {
        if (isAnswered(value)) payload[key] = value;
      });
      const res = await fetch(`/api/forms/${encodeURIComponent(slug)}/submit`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ answers: payload }),
      });
      const json = (await res.json()) as { error?: string };
      if (!res.ok) throw new Error(json.error || 'Could not submit response.');
      setSubmitted(true);
    } catch (err) {
      setSubmitErr(err instanceof Error ? err.message : 'Submission failed.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-[#09090b] text-neutral-300">
        <Loader2 className="h-6 w-6 animate-spin text-[#0099ff]" />
        <span className="text-sm font-medium">Loading form...</span>
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#09090b] px-4 text-center text-white">
        <div className="w-full max-w-md rounded-2xl border border-[#26262e] bg-[#131318] p-8 shadow-2xl">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-amber-500/15 text-amber-400">
            <Clock className="h-6 w-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Form Unavailable or Expired</h1>
          <p className="mt-2 text-sm leading-relaxed text-neutral-400">
            {error ||
              'Pixelify 24-hour hosted forms automatically purge after 24 hours for privacy and zero long-term storage.'}
          </p>
          <a
            href="/forms/guide/"
            className="mt-5 inline-flex items-center justify-center rounded-full border border-[#30303a] bg-[#1c1c22] px-4 py-2 text-xs font-semibold text-[#66c2ff] transition hover:border-[#0099ff]/60 hover:text-white"
          >
            Read the 24-hour form guide
          </a>
        </div>
      </div>
    );
  }

  const spec = data.formSpec;
  const effectiveBg =
    spec.backgroundColor && spec.backgroundColor !== 'transparent'
      ? spec.backgroundColor
      : spec.tone === 'light'
        ? '#ffffff'
        : '#121318';
  const isLight =
    spec.tone === 'light'
      ? true
      : spec.tone === 'dark'
        ? false
        : isLightBackground(effectiveBg);
  const accent = spec.accentColor || '#0099ff';
  const cols = spec.columns === 2 ? 2 : 1;
  const radius = spec.borderRadius ?? 16;
  const titleFont = spec.titleFont ? `'${spec.titleFont}', sans-serif` : undefined;
  const bodyFont = spec.bodyFont ? `'${spec.bodyFont}', sans-serif` : undefined;
  const titleSize = Math.max(20, Math.min(40, (spec.titleSize ?? 22) + 4));
  const bodySize = Math.max(12, Math.min(20, spec.fontSize ?? 14));
  const questionCount = spec.fields.filter(
    (f) => f.kind !== 'heading' && f.kind !== 'divider' && f.kind !== 'button'
  ).length;
  const cardText = spec.textColor || (isLight ? '#0f172a' : '#f4f4f5');
  const mutedText = isLight ? 'rgba(15,23,42,0.6)' : 'rgba(244,244,245,0.6)';
  const subtleBorder = spec.borderColor || (isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)');
  const inputBg = isLight ? 'rgba(15,23,42,0.035)' : 'rgba(255,255,255,0.05)';
  const inputBorder = isLight ? 'rgba(15,23,42,0.16)' : 'rgba(255,255,255,0.14)';

  return (
    <div
      className="min-h-screen px-4 py-10 sm:py-14"
      style={{
        background:
          spec.bodyGradient && spec.bodyGradient !== '#ffffff'
            ? spec.bodyGradient
            : isLight
              ? `radial-gradient(circle at top, ${accent}14, transparent 48%), #f3f5f8`
              : `radial-gradient(circle at top, ${accent}1e, transparent 52%), #09090d`,
        color: cardText,
        fontFamily: bodyFont,
        fontSize: `${bodySize}px`,
      }}
    >
      <div className="mx-auto max-w-2xl space-y-4">
        {/* Compact privacy metadata bar */}
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-full border px-4 py-2 text-[11.5px] backdrop-blur-md"
          style={{
            backgroundColor: isLight ? 'rgba(255,255,255,0.75)' : 'rgba(18,19,24,0.75)',
            borderColor: subtleBorder,
            color: mutedText,
          }}
        >
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="h-3.5 w-3.5" style={{ color: accent }} />
            <span>{questionCount} question{questionCount === 1 ? '' : 's'}</span>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3 w-3" />
              {formatExpiryRemaining(data.expiresAt)}
            </span>
            <a
              href="/forms/guide/"
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline decoration-current/30 underline-offset-2 transition hover:opacity-100"
              style={{ color: accent }}
            >
              Rules
            </a>
          </span>
        </div>

        {submitted ? (
          <div
            className="overflow-hidden border p-10 text-center shadow-2xl"
            style={{
              backgroundColor: effectiveBg,
              borderColor: subtleBorder,
              borderRadius: `${radius}px`,
            }}
          >
            <div
              className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl"
              style={{ backgroundColor: `${accent}1f`, color: accent }}
            >
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h2
              className="text-2xl font-bold tracking-tight"
              style={{ fontFamily: titleFont }}
            >
              Response Recorded
            </h2>
            <p className="mx-auto mt-2 max-w-md text-sm leading-relaxed" style={{ color: mutedText }}>
              Thank you for completing <strong>{spec.title || 'this form'}</strong>. Your response has been saved securely until this 24-hour link expires.
            </p>
            <button
              type="button"
              onClick={() => {
                setAnswers({});
                setFieldErrors({});
                setSubmitted(false);
              }}
              className="mt-6 inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition hover:opacity-90"
              style={{ borderColor: subtleBorder, color: cardText }}
            >
              <RotateCcw className="h-3.5 w-3.5" /> Submit another response
            </button>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="overflow-hidden border shadow-2xl"
            style={{
              backgroundColor: effectiveBg,
              borderColor: subtleBorder,
              borderRadius: `${radius}px`,
            }}
          >
            {/* Accent top bar */}
            <div className="h-1.5 w-full" style={{ backgroundColor: accent }} />

            {/* Header section */}
            <div
              className="border-b px-6 py-7 sm:px-8"
              style={{
                backgroundColor: spec.headerBg || undefined,
                borderColor: subtleBorder,
              }}
            >
              <h1
                className="font-bold leading-tight tracking-tight"
                style={{ fontFamily: titleFont, fontSize: `${titleSize}px` }}
              >
                {spec.title || data.title || 'Untitled Form'}
              </h1>
              {(spec.description || data.description) && (
                <p
                  className="mt-2 leading-relaxed"
                  style={{ color: mutedText, fontSize: `${Math.max(12.5, bodySize - 0.5)}px` }}
                >
                  {spec.description || data.description}
                </p>
              )}
              <p className="mt-3 text-[11px]" style={{ color: mutedText }}>
                Fields marked with <span className="font-bold text-rose-500">*</span> are required. Do not enter passwords or payment details.
              </p>
            </div>

            {/* Fields */}
            <div className="px-6 py-7 sm:px-8">
              <div
                className="grid gap-5"
                style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
              >
                {spec.fields.map((f, idx) => {
                  const key = f.id || `field_${idx + 1}`;
                  const colSpanClass =
                    f.colSpan === 2 ||
                    cols === 1 ||
                    f.kind === 'heading' ||
                    f.kind === 'divider' ||
                    f.kind === 'button' ||
                    f.kind === 'textarea' ||
                    f.kind === 'scale' ||
                    f.kind === 'radio-grid' ||
                    f.kind === 'checkbox-grid'
                      ? 'col-span-full'
                      : '';

                  if (f.kind === 'divider') {
                    return <hr key={key} className="col-span-full my-1" style={{ borderColor: subtleBorder }} />;
                  }
                  if (f.kind === 'heading') {
                    return (
                      <div
                        key={key}
                        className="col-span-full border-b pb-2 pt-3"
                        style={{ borderColor: subtleBorder }}
                      >
                        <h3 className="font-bold tracking-tight" style={{ fontFamily: titleFont, fontSize: `${bodySize + 3}px` }}>
                          {f.label}
                        </h3>
                        {f.helperText && (
                          <p className="mt-0.5 text-xs" style={{ color: mutedText }}>
                            {f.helperText}
                          </p>
                        )}
                      </div>
                    );
                  }
                  if (f.kind === 'button') {
                    return (
                      <button
                        key={key}
                        type="submit"
                        disabled={submitting}
                        style={{ backgroundColor: accent }}
                        className="col-span-full mt-2 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-55"
                      >
                        {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                        {submitting ? 'Submitting...' : f.label || 'Submit Response'}
                      </button>
                    );
                  }

                  const value = answers[key];
                  const fieldError = fieldErrors[key];
                  const options =
                    f.options && f.options.length > 0 ? f.options : ['Option A', 'Option B'];
                  const selectedList = Array.isArray(value) ? value : [];

                  const inputStyle = {
                    backgroundColor: inputBg,
                    borderColor: fieldError ? '#f43f5e' : inputBorder,
                    color: cardText,
                    fontSize: `${bodySize}px`,
                  };
                  const inputCls =
                    'w-full rounded-xl border px-3.5 py-2.5 outline-none transition focus:ring-2';

                  return (
                    <div key={key} className={`${colSpanClass} space-y-2`}>
                      <label className="block font-semibold" style={{ fontSize: `${bodySize}px` }}>
                        {f.label}
                        {f.required && <span className="ml-1 text-rose-500">*</span>}
                      </label>

                      {f.kind === 'textarea' ? (
                        <textarea
                          rows={4}
                          placeholder={f.placeholder || 'Your answer'}
                          value={typeof value === 'string' ? value : ''}
                          onChange={(e) => setAnswer(key, e.target.value)}
                          style={inputStyle}
                          className={`${inputCls} resize-y`}
                        />
                      ) : f.kind === 'select' ? (
                        <select
                          value={typeof value === 'string' ? value : ''}
                          onChange={(e) => setAnswer(key, e.target.value)}
                          style={inputStyle}
                          className={inputCls}
                        >
                          <option value="">{f.placeholder || 'Choose an option...'}</option>
                          {options.map((o) => (
                            <option key={o} value={o} className="bg-[#141418] text-white">
                              {o}
                            </option>
                          ))}
                        </select>
                      ) : f.kind === 'multiselect' ? (
                        <div className="space-y-1.5">
                          {options.map((o) => {
                            const checked = selectedList.includes(o);
                            return (
                              <label
                                key={o}
                                className="flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition"
                                style={{
                                  borderColor: checked ? accent : subtleBorder,
                                  backgroundColor: checked ? `${accent}14` : inputBg,
                                }}
                              >
                                <input
                                  type="checkbox"
                                  className="sr-only"
                                  checked={checked}
                                  onChange={(e) =>
                                    setAnswer(
                                      key,
                                      e.target.checked
                                        ? [...selectedList, o]
                                        : selectedList.filter((item) => item !== o)
                                    )
                                  }
                                />
                                <span
                                  className="grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border transition"
                                  style={{
                                    borderColor: checked ? accent : inputBorder,
                                    backgroundColor: checked ? accent : 'transparent',
                                  }}
                                >
                                  {checked && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                                </span>
                                <span>{o}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : f.kind === 'radio' ? (
                        <div className="space-y-1.5">
                          {options.map((o) => {
                            const checked = value === o;
                            return (
                              <label
                                key={o}
                                className="flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition"
                                style={{
                                  borderColor: checked ? accent : subtleBorder,
                                  backgroundColor: checked ? `${accent}14` : inputBg,
                                }}
                              >
                                <input
                                  type="radio"
                                  className="sr-only"
                                  name={key}
                                  checked={checked}
                                  onChange={() => setAnswer(key, o)}
                                />
                                <span
                                  className="grid h-4 w-4 shrink-0 place-items-center rounded-full border transition"
                                  style={{ borderColor: checked ? accent : inputBorder }}
                                >
                                  {checked && (
                                    <span
                                      className="h-2 w-2 rounded-full"
                                      style={{ backgroundColor: accent }}
                                    />
                                  )}
                                </span>
                                <span>{o}</span>
                              </label>
                            );
                          })}
                        </div>
                      ) : f.kind === 'checkbox' || f.kind === 'toggle' ? (
                        <label
                          className="flex cursor-pointer items-center gap-3 rounded-xl border px-3.5 py-2.5 transition"
                          style={{
                            borderColor: value === true ? accent : subtleBorder,
                            backgroundColor: value === true ? `${accent}12` : inputBg,
                          }}
                        >
                          <input
                            type="checkbox"
                            className="sr-only"
                            checked={value === true}
                            onChange={(e) => setAnswer(key, e.target.checked)}
                          />
                          {f.kind === 'toggle' ? (
                            <span
                              className="inline-flex h-6 w-11 shrink-0 items-center rounded-full border p-[2px] transition-colors"
                              style={{
                                borderColor: value === true ? accent : inputBorder,
                                backgroundColor: value === true ? accent : isLight ? '#e2e8f0' : '#26262a',
                              }}
                            >
                              <span
                                className={`block h-[18px] w-[18px] rounded-full bg-white shadow-sm transition-transform ${
                                  value === true ? 'translate-x-[20px]' : 'translate-x-0'
                                }`}
                              />
                            </span>
                          ) : (
                            <span
                              className="grid h-4 w-4 shrink-0 place-items-center rounded-[5px] border"
                              style={{
                                borderColor: value === true ? accent : inputBorder,
                                backgroundColor: value === true ? accent : 'transparent',
                              }}
                            >
                              {value === true && <Check className="h-3 w-3 text-white" strokeWidth={3} />}
                            </span>
                          )}
                          <span>{f.placeholder || 'Yes'}</span>
                        </label>
                      ) : f.kind === 'scale' ? (() => {
                        const minV = f.scaleMin ?? 1;
                        const maxV = Math.max(minV + 1, f.scaleMax ?? 5);
                        const vals = Array.from(
                          { length: Math.min(10, maxV - minV + 1) },
                          (_, i) => minV + i
                        );
                        return (
                          <div className="space-y-2 rounded-xl border p-3.5" style={{ borderColor: subtleBorder, backgroundColor: inputBg }}>
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {vals.map((v) => {
                                const active = value === String(v);
                                return (
                                  <button
                                    key={v}
                                    type="button"
                                    onClick={() => setAnswer(key, String(v))}
                                    className="flex h-10 min-w-[36px] flex-1 cursor-pointer items-center justify-center rounded-xl border text-sm font-semibold transition"
                                    style={{
                                      borderColor: active ? accent : inputBorder,
                                      backgroundColor: active ? accent : 'transparent',
                                      color: active ? '#ffffff' : cardText,
                                    }}
                                  >
                                    {v}
                                  </button>
                                );
                              })}
                            </div>
                            {(f.scaleMinLabel || f.scaleMaxLabel) && (
                              <div className="flex items-center justify-between text-xs" style={{ color: mutedText }}>
                                <span>{f.scaleMinLabel || ''}</span>
                                <span>{f.scaleMaxLabel || ''}</span>
                              </div>
                            )}
                          </div>
                        );
                      })() : f.kind === 'radio-grid' || f.kind === 'checkbox-grid' ? (() => {
                        const rows = f.rows?.length ? f.rows : ['Row 1', 'Row 2', 'Row 3'];
                        const gridVal = (value && typeof value === 'object' && !Array.isArray(value) && !('url' in value)
                          ? value
                          : {}) as GridAnswer;
                        const isRadioGrid = f.kind === 'radio-grid';
                        return (
                          <div className="overflow-x-auto rounded-xl border" style={{ borderColor: subtleBorder }}>
                            <table className="w-full min-w-[360px] border-collapse text-xs">
                              <thead>
                                <tr style={{ backgroundColor: inputBg }}>
                                  <th className="w-[34%] px-3 py-2.5 text-left font-semibold" style={{ color: mutedText }} />
                                  {options.map((col) => (
                                    <th key={col} className="px-2 py-2.5 text-center font-semibold" style={{ color: mutedText }}>
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody>
                                {rows.map((row) => {
                                  const rowVal = gridVal[row];
                                  return (
                                    <tr key={row} className="border-t" style={{ borderColor: subtleBorder }}>
                                      <td className="px-3 py-2.5 font-medium">{row}</td>
                                      {options.map((col) => {
                                        const checked = isRadioGrid
                                          ? rowVal === col
                                          : Array.isArray(rowVal) && rowVal.includes(col);
                                        return (
                                          <td key={col} className="px-2 py-2.5 text-center">
                                            <button
                                              type="button"
                                              aria-pressed={checked}
                                              onClick={() => {
                                                if (isRadioGrid) {
                                                  setAnswer(key, { ...gridVal, [row]: col });
                                                } else {
                                                  const cur = Array.isArray(rowVal) ? rowVal : [];
                                                  const next = checked
                                                    ? cur.filter((item) => item !== col)
                                                    : [...cur, col];
                                                  setAnswer(key, { ...gridVal, [row]: next });
                                                }
                                              }}
                                              className={`mx-auto grid h-5 w-5 cursor-pointer place-items-center border transition ${
                                                isRadioGrid ? 'rounded-full' : 'rounded-[5px]'
                                              }`}
                                              style={{
                                                borderColor: checked ? accent : inputBorder,
                                                backgroundColor:
                                                  checked && !isRadioGrid ? accent : 'transparent',
                                              }}
                                            >
                                              {checked &&
                                                (isRadioGrid ? (
                                                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: accent }} />
                                                ) : (
                                                  <Check className="h-3 w-3 text-white" strokeWidth={3} />
                                                ))}
                                            </button>
                                          </td>
                                        );
                                      })}
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        );
                      })() : f.kind === 'rating' ? (
                        <div className="flex items-center gap-1.5">
                          {[1, 2, 3, 4, 5].map((star) => {
                            const active = star <= Number(value || 0);
                            return (
                              <button
                                key={star}
                                type="button"
                                onClick={() => setAnswer(key, String(star))}
                                className="cursor-pointer rounded-xl border p-2 transition hover:scale-105"
                                style={{
                                  borderColor: active ? '#f59e0b' : subtleBorder,
                                  backgroundColor: active ? 'rgba(245,158,11,0.16)' : inputBg,
                                }}
                                aria-label={`${star} star${star > 1 ? 's' : ''}`}
                              >
                                <Star
                                  className={`h-5 w-5 ${active ? 'fill-amber-400 text-amber-400' : ''}`}
                                  style={active ? undefined : { color: mutedText }}
                                />
                              </button>
                            );
                          })}
                        </div>
                      ) : f.kind === 'file' ? (
                        <div className="space-y-2">
                          <label
                            className="flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed px-4 py-6 text-center transition hover:opacity-90"
                            style={{
                              borderColor: fieldError ? '#f43f5e' : inputBorder,
                              backgroundColor: inputBg,
                            }}
                          >
                            <UploadCloud className="h-6 w-6" style={{ color: accent }} />
                            <span className="text-sm font-medium">
                              {uploading[key] ? 'Uploading...' : 'Click to upload a file'}
                            </span>
                            <span className="text-xs" style={{ color: mutedText }}>
                              Images, PDF, Office docs, CSV or ZIP · max 10 MB
                            </span>
                            <input
                              type="file"
                              className="sr-only"
                              onChange={(e) => void handleFileUpload(key, e.target.files?.[0])}
                            />
                          </label>
                          {uploadErrors[key] && (
                            <div className="text-xs text-rose-500">{uploadErrors[key]}</div>
                          )}
                          {value && typeof value === 'object' && 'url' in value && (
                            <div className="flex items-center gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-500">
                              <UploadCloud className="h-4 w-4 shrink-0" />
                              <a
                                href={(value as UploadedFormFile).url}
                                target="_blank"
                                rel="noreferrer"
                                className="truncate font-medium underline"
                              >
                                {(value as UploadedFormFile).name}
                              </a>
                              <span className="shrink-0 opacity-75">
                                ({formatFileSize((value as UploadedFormFile).size)})
                              </span>
                            </div>
                          )}
                        </div>
                      ) : f.kind === 'signature' ? (
                        <input
                          type="text"
                          placeholder={f.placeholder || 'Type your full name as signature'}
                          value={typeof value === 'string' ? value : ''}
                          onChange={(e) => setAnswer(key, e.target.value)}
                          style={{ ...inputStyle, fontStyle: 'italic' }}
                          className={inputCls}
                        />
                      ) : (
                        <input
                          type={
                            f.kind === 'email'
                              ? 'email'
                              : f.kind === 'number'
                                ? 'number'
                                : f.kind === 'date'
                                  ? 'date'
                                  : f.kind === 'time'
                                    ? 'time'
                                    : f.kind === 'phone'
                                      ? 'tel'
                                      : 'text'
                          }
                          placeholder={f.placeholder || ''}
                          value={typeof value === 'string' ? value : ''}
                          onChange={(e) => setAnswer(key, e.target.value)}
                          style={inputStyle}
                          className={inputCls}
                        />
                      )}

                      {f.helperText && !fieldError && (
                        <div className="text-xs" style={{ color: mutedText }}>
                          {f.helperText}
                        </div>
                      )}
                      {fieldError && <div className="text-xs font-medium text-rose-500">{fieldError}</div>}
                    </div>
                  );
                })}

                {!spec.fields.some((f) => f.kind === 'button') && (
                  <button
                    type="submit"
                    disabled={submitting}
                    style={{ backgroundColor: accent }}
                    className="col-span-full mt-2 inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-xl text-sm font-semibold text-white shadow-lg transition hover:brightness-110 active:scale-[0.99] disabled:cursor-wait disabled:opacity-55"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    {submitting ? 'Submitting...' : spec.submitLabel || 'Submit Response'}
                  </button>
                )}
              </div>

              {submitErr && (
                <div className="mt-4 rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs font-medium text-rose-400">
                  {submitErr}
                </div>
              )}
            </div>
          </form>
        )}

        <p className="pt-1 text-center text-[11px]" style={{ color: mutedText }}>
          Powered by <strong>Pixelify</strong> · Ephemeral 24-hour forms
        </p>
      </div>
    </div>
  );
}
