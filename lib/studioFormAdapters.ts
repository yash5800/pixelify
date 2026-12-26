import type { FormSpec } from '../components/bgremove/elementSpecs';

export const EPHEMERAL_FORM_GUIDELINES = [
  'Hosted links remain active for 24 hours only, then the form schema, responses and uploaded files are permanently purged from Pixelify storage.',
  'Do not collect passwords, payment card details, government IDs, medical secrets, or regulated sensitive PII.',
  'Download your CSV responses and any uploaded files before the 24-hour expiration timer ends.',
  'Pixelify reserves the right to suspend links or purge data immediately for spam, phishing, malware, abuse, or legal compliance.',
];

export const FORMS_GUIDE_PATH = '/forms/guide/';
export const FORMS_GUIDE_URL = '/forms/guide/';

export function buildUniversalFormJson(spec: FormSpec): string {
  const payload = {
    schemaVersion: '1.0',
    source: 'Pixelify Studio Form Designer',
    title: spec.title || 'Untitled Form',
    description: spec.description || '',
    theme: {
      variant: spec.variant || 'card',
      tone: spec.tone || 'dark',
      columns: spec.columns || 1,
      accentColor: spec.accentColor || '#0099ff',
      backgroundColor: spec.backgroundColor || null,
      borderRadius: spec.borderRadius ?? 12,
      spacing: spec.spacing || 'normal',
    },
    submitLabel:
      spec.submitLabel ||
      spec.fields.find((f) => f.kind === 'button')?.label ||
      'Submit',
    fields: spec.fields.map((f, index) => ({
      id: f.id || `field_${index + 1}`,
      kind: f.kind,
      label: f.label,
      placeholder: f.placeholder || '',
      helperText: f.helperText || '',
      required: Boolean(f.required),
      options: f.options || [],
      colSpan: f.colSpan || 1,
      validation: f.validation || 'none',
      errorMessage: f.errorMessage || '',
    })),
  };
  return JSON.stringify(payload, null, 2);
}

/** Flattens any stored answer value (string, array, file metadata, boolean) into CSV-safe text. */
export function formatFormAnswerForCsv(value: unknown): string {
  if (value === null || value === undefined) return '';
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : '';
  if (Array.isArray(value)) {
    return value
      .map((item) => formatFormAnswerForCsv(item))
      .filter((item) => item !== '')
      .join('; ');
  }
  if (typeof value === 'object') {
    const record = value as Record<string, unknown>;
    const url =
      typeof record.url === 'string'
        ? record.url
        : typeof record.publicUrl === 'string'
          ? record.publicUrl
          : typeof record.href === 'string'
            ? record.href
            : '';
    const name =
      typeof record.name === 'string'
        ? record.name
        : typeof record.fileName === 'string'
          ? record.fileName
          : typeof record.filename === 'string'
            ? record.filename
            : '';
    if (url) return url;
    if (name) return name;
    try {
      return JSON.stringify(value);
    } catch {
      return '';
    }
  }
  return String(value);
}

function csvCell(value: unknown): string {
  let s = typeof value === 'string' ? value : formatFormAnswerForCsv(value);
  // Neutralise spreadsheet formula injection while keeping negative numbers intact.
  if (/^[=+\-@\t\r]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) {
    s = `'${s}`;
  }
  return s.includes(',') || s.includes('"') || s.includes('\n') || s.includes('\r')
    ? `"${s.replace(/"/g, '""')}"`
    : s;
}

export function submissionsToCsv(
  spec: FormSpec,
  submissions: Array<{ id?: string; submittedAt?: string; answers: Record<string, unknown> }>
): string {
  const cols = spec.fields
    .map((f, idx) => ({ field: f, id: f.id || `field_${idx + 1}` }))
    .filter(
      ({ field }) =>
        field.kind !== 'heading' && field.kind !== 'divider' && field.kind !== 'button'
    )
    .map(({ field, id }) => ({ id, label: field.label }));
  const header = ['Submitted At', ...cols.map((c) => csvCell(c.label))].join(',');
  const rows = submissions.map((sub) =>
    [
      csvCell(sub.submittedAt || ''),
      ...cols.map((c) => csvCell(sub.answers?.[c.id] ?? sub.answers?.[c.label] ?? '')),
    ].join(',')
  );
  // UTF-8 BOM so Excel opens accented text and emoji correctly.
  return `\uFEFF${[header, ...rows].join('\r\n')}`;
}
