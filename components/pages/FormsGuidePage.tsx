import React from 'react';
import Link from 'next/link';
import type { ViewTab } from '../../types';
import PageShell, { Section, P, Callout } from './PageShell';
import { EPHEMERAL_FORM_GUIDELINES } from '../../lib/studioFormAdapters';
import {
  ArrowRight,
  Ban,
  CheckCircle2,
  Clock3,
  FileJson,
  FileSpreadsheet,
  FileText,
  Globe2,
  Images,
  Info,
  Link2,
  LockKeyhole,
  Mail,
  RefreshCw,
  ServerOff,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
  TriangleAlert,
  UploadCloud,
  XCircle,
} from 'lucide-react';

interface Props {
  onTabChange: (tab: ViewTab) => void;
}

const TOC = [
  { id: 'overview', label: 'At a glance' },
  { id: 'how-it-works', label: 'How it works' },
  { id: 'retention', label: '24h auto-deletion' },
  { id: 'acceptable-use', label: 'Acceptable use' },
  { id: 'prohibited-data', label: 'Never collect' },
  { id: 'uploads', label: 'File uploads' },
  { id: 'responses', label: 'Get responses' },
  { id: 'faq', label: 'FAQ' },
];

const LIFECYCLE = [
  {
    time: '00:00',
    title: 'Publish',
    copy: 'You tick the guidelines box and publish. Pixelify creates a unique link like /f/hqbq5xvfdprf and starts a 24-hour timer.',
    icon: Globe2,
  },
  {
    time: '00:00–24:00',
    title: 'Collect',
    copy: 'Anyone with the link can open the form, upload supported files, and submit responses straight into temporary form storage.',
    icon: UploadCloud,
  },
  {
    time: '24:00',
    title: 'Expire',
    copy: 'The link closes automatically. Late visitors see an expired-form message and can no longer submit or download files.',
    icon: Clock3,
  },
  {
    time: 'After 24:00',
    title: 'Purge',
    copy: 'The form schema, every response, and uploaded files are permanently removed from Pixelify storage. Nothing is kept for later.',
    icon: Trash2,
  },
];

const ALLOWED_USES = [
  'Event RSVPs, session sign-ups, and workshop waitlists',
  'Short feedback surveys, polls, and idea submissions',
  'Customer inquiry or quote-request forms where visitors choose to share details',
  'Community applications and club or team registrations',
  'Internal checklists, briefs, and one-off team intake forms',
];

const DISALLOWED_USES = [
  'Phishing, credential harvesting, or impersonating another brand or person',
  'Spam, chain messages, deceptive giveaways, or fake urgency/scarcity',
  'Malware, executable payloads, or links to harmful downloads',
  'Harassment, hate speech, threats, or illegal content',
  'Bypassing storage limits, rate limits, or moderation checks',
];

const PROHIBITED_DATA = [
  'Passwords, PINs, recovery codes, or API keys',
  'Credit or debit card numbers and bank account details',
  'Government IDs, passports, or Social Security numbers',
  'Medical records, diagnoses, or health secrets',
  'Biometric data or precise location tracking',
  'Any data from children under 13 or similarly protected groups',
];

const UPLOAD_TYPES = [
  'Images: PNG, JPG, WebP, GIF, AVIF, HEIC',
  'Documents: PDF, DOC/DOCX, XLS/XLSX, PPT/PPTX',
  'Text and archives: TXT, CSV, ZIP',
];

function FactCard({
  icon: Icon,
  value,
  label,
  description,
  tone,
}: {
  icon: React.ComponentType<{ className?: string }>;
  value: string;
  label: string;
  description: string;
  tone: 'emerald' | 'blue' | 'amber';
}) {
  const tones = {
    emerald:
      'border-emerald-500/25 bg-[linear-gradient(160deg,rgba(16,185,129,0.16),rgba(16,185,129,0.02))] text-emerald-300',
    blue: 'border-[#0099ff]/25 bg-[linear-gradient(160deg,rgba(0,153,255,0.16),rgba(0,153,255,0.02))] text-[#6cc6ff]',
    amber:
      'border-amber-500/25 bg-[linear-gradient(160deg,rgba(245,158,11,0.15),rgba(245,158,11,0.02))] text-amber-300',
  };
  const iconTones = {
    emerald: 'bg-emerald-500/15 text-emerald-300 ring-emerald-400/20',
    blue: 'bg-[#0099ff]/15 text-[#6cc6ff] ring-[#0099ff]/20',
    amber: 'bg-amber-500/15 text-amber-300 ring-amber-400/20',
  };
  return (
    <div className={`relative overflow-hidden rounded-2xl border p-5 ${tones[tone]}`}>
      <div className={`inline-flex h-9 w-9 items-center justify-center rounded-xl ring-1 ${iconTones[tone]}`}>
        <Icon className="h-4 w-4" />
      </div>
      <p className="mt-5 font-mono text-3xl font-black tracking-tight text-white">{value}</p>
      <p className="mt-1 text-[13px] font-semibold text-white">{label}</p>
      <p className="mt-2 text-[12.5px] leading-relaxed text-[#9a9a9a]">{description}</p>
    </div>
  );
}

export default function FormsGuidePage({ onTabChange }: Props) {
  return (
    <PageShell
      eyebrow="Studio Forms"
      title="24-Hour Hosted Form Guide"
      description="How Pixelify's shareable form links work, what disappears after 24 hours, what you may collect, and how to keep your responses before the timer ends."
      updated="Updated December 2026"
      toc={TOC}
      documentTitle="24-Hour Hosted Form Guide & Acceptable Use | Pixelify"
      metaDescription="Learn how Pixelify Studio's 24-hour hosted forms work: automatic deletion, acceptable-use rules, prohibited data, upload limits, and CSV export steps."
      onTabChange={onTabChange}
    >
      {/* At a glance */}
      <section id="overview" className="scroll-mt-24">
        <div className="mb-5 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[12px] font-semibold text-emerald-300">
            <span className="relative flex h-1.5 w-1.5">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-60" />
              <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-emerald-400" />
            </span>
            Built into Studio → Form → Export
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-[#262626] bg-[#121212] px-3 py-1 text-[12px] text-[#999999]">
            <Sparkles className="h-3 w-3 text-[#0099ff]" />
            No external accounts or plugins
          </span>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <FactCard
            icon={Clock3}
            value="24h"
            label="Automatic expiry"
            description="Every hosted link self-destructs after 24 hours, taking its schema, responses, and uploads with it."
            tone="emerald"
          />
          <FactCard
            icon={ServerOff}
            value="0"
            label="Accounts required"
            description="Publish instantly and share the link. Pixelify does not ask creators or respondents to sign up."
            tone="blue"
          />
          <FactCard
            icon={ShieldAlert}
            value="10 MB"
            label="Upload cap per file"
            description="Images, PDFs, Office docs, CSV, TXT, and ZIP files can be attached to supported fields."
            tone="amber"
          />
        </div>
      </section>

      <Section id="how-it-works" num={1} title="How a hosted form works">
        <P>
          The <strong>24-Hour Hosted Live Form</strong> in Pixelify Studio turns your designed form
          into a working web page with a unique, shareable link. It needs no backend of your own:
          publish it from the Export tab, send the link to your audience, and collect answers while
          the link is live.
        </P>
        <div className="not-prose mt-6 grid gap-3 sm:grid-cols-2">
          {LIFECYCLE.map((step, i) => {
            const Icon = step.icon;
            return (
              <div
                key={step.title}
                className="group relative overflow-hidden rounded-2xl border border-[#242424] bg-[#111111] p-5 transition-colors duration-150 hover:border-[#3a3a3a]"
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#2b2b2b] bg-[#181818] text-[#6cc6ff]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <span className="font-mono text-[11px] font-bold uppercase tracking-[0.16em] text-[#6b6b6b]">
                    {String(i + 1).padStart(2, '0')} · {step.time}
                  </span>
                </div>
                <h3 className="mt-4 text-[15px] font-bold text-white">{step.title}</h3>
                <p className="mt-1.5 text-[13px] leading-relaxed text-[#999999]">{step.copy}</p>
              </div>
            );
          })}
        </div>
        <Callout title="Quick start">
          <ol className="space-y-2">
            <li>
              <strong>1.</strong> Open a form layer in Pixelify Studio and switch the inspector to{' '}
              <strong>Form → Export</strong>.
            </li>
            <li>
              <strong>2.</strong> Optionally add an expiry reminder email, then accept the
              24-hour auto-deletion rules and acceptable-use guidelines.
            </li>
            <li>
              <strong>3.</strong> Click <strong>Publish 24-Hour Live Form</strong>, copy the{' '}
              <code className="rounded bg-[#1c1c1c] px-1.5 py-0.5 font-mono text-[12px] text-emerald-300">
                /f/…
              </code>{' '}
              link, and share it.
            </li>
            <li>
              <strong>4.</strong> Before the timer runs out, click <strong>Load Responses</strong>{' '}
              and download the CSV.
            </li>
          </ol>
        </Callout>
      </Section>

      <Section id="retention" num={2} title="24-hour automatic deletion">
        <P>
          Hosted forms are intentionally ephemeral. When you publish, Pixelify records the expiry
          time as <strong>24 hours from publication</strong>. When that time arrives, the link stops
          accepting visitors and the stored data is purged. Nothing is archived and nothing can be
          recovered after deletion.
        </P>
        <div className="not-prose mt-6 overflow-hidden rounded-2xl border border-amber-500/25 bg-[linear-gradient(180deg,rgba(245,158,11,0.08),rgba(245,158,11,0.015))]">
          <div className="flex items-center gap-2.5 border-b border-amber-500/20 px-5 py-3.5">
            <ShieldAlert className="h-4 w-4 shrink-0 text-amber-300" />
            <p className="text-[13px] font-bold uppercase tracking-[0.14em] text-amber-200">
              The rules you accept when publishing
            </p>
          </div>
          <ul className="space-y-3 p-5">
            {EPHEMERAL_FORM_GUIDELINES.map((guideline, i) => (
              <li key={i} className="flex items-start gap-3 text-[13.5px] leading-relaxed text-[#d8cbb4]">
                <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-amber-500/15 font-mono text-[10px] font-bold text-amber-300">
                  {i + 1}
                </span>
                <span>{guideline}</span>
              </li>
            ))}
          </ul>
        </div>
        <P>
          <strong>What gets deleted:</strong> the form definition, all submitted answers, any
          uploaded files, and the optional reminder email attached to that form. Publishing again
          creates a fresh link with a new 24-hour window; it does not extend the old link.
        </P>
        <div className="not-prose mt-4 flex items-start gap-3 rounded-2xl border border-[#262626] bg-[#121212] p-4">
          <RefreshCw className="mt-0.5 h-4 w-4 shrink-0 text-[#0099ff]" />
          <p className="text-[13px] leading-relaxed text-[#999999]">
            <strong className="text-white">Need it gone sooner?</strong> Use{' '}
            <strong className="text-white">Purge</strong> in the Export tab to delete a hosted form
            and all of its responses immediately. Purging cannot be undone.
          </p>
        </div>
      </Section>

      <Section id="acceptable-use" num={3} title="Acceptable use & moderation">
        <P>
          Hosted links run on Pixelify infrastructure, so they are held to the{' '}
          <Link href="/terms/">Terms of Service</Link>. Use them for legitimate, time-limited
          collection of information that people knowingly choose to submit.
        </P>
        <div className="not-prose mt-6 grid gap-3 md:grid-cols-2">
          <div className="rounded-2xl border border-emerald-500/20 bg-emerald-500/[0.04] p-5">
            <div className="flex items-center gap-2 text-[13px] font-bold text-emerald-300">
              <CheckCircle2 className="h-4 w-4" />
              Good uses
            </div>
            <ul className="mt-3.5 space-y-2.5">
              {ALLOWED_USES.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#b9c7c1]">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border border-red-500/20 bg-red-500/[0.04] p-5">
            <div className="flex items-center gap-2 text-[13px] font-bold text-red-300">
              <XCircle className="h-4 w-4" />
              Not allowed
            </div>
            <ul className="mt-3.5 space-y-2.5">
              {DISALLOWED_USES.map((item) => (
                <li key={item} className="flex items-start gap-2.5 text-[13px] leading-relaxed text-[#c9b6b6]">
                  <span className="mt-[7px] h-1.5 w-1.5 shrink-0 rounded-full bg-red-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
        <div className="not-prose mt-4 flex items-start gap-3 rounded-2xl border border-amber-500/20 bg-amber-500/[0.05] p-4">
          <Ban className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
          <p className="text-[13px] leading-relaxed text-[#d6c7ae]">
            <strong className="text-white">Moderation:</strong> Pixelify may suspend a link, remove
            its content, or purge stored data immediately — without notice — if we detect spam,
            phishing, malware, abuse, or a legal requirement. Report a link that breaks these rules
            through the <Link href="/contact/">contact page</Link>.
          </p>
        </div>
      </Section>

      <Section id="prohibited-data" num={4} title="Never collect sensitive data">
        <P>
          A hosted link is an anonymous, temporary web page. Do not use it for secrets or regulated
          personal data. If you would not be comfortable with a submitted answer being exposed
          before the 24-hour purge, do not ask for it here.
        </P>
        <div className="not-prose mt-6 grid gap-2.5 sm:grid-cols-2">
          {PROHIBITED_DATA.map((item) => (
            <div
              key={item}
              className="flex items-start gap-3 rounded-xl border border-red-500/15 bg-[#161011] px-4 py-3"
            >
              <LockKeyhole className="mt-0.5 h-3.5 w-3.5 shrink-0 text-red-400" />
              <span className="text-[13px] leading-snug text-[#d2bdbd]">{item}</span>
            </div>
          ))}
        </div>
        <P>
          You are responsible for having a lawful basis and any required consent for the details you
          ask visitors to submit, and for following your own local privacy rules. Only request the
          minimum information your form actually needs.
        </P>
      </Section>

      <Section id="uploads" num={5} title="File uploads & limits">
        <P>
          File-upload fields use Pixelify's temporary <code className="font-mono text-[13px] text-[#6cc6ff]">form-uploads</code>{' '}
          storage. Visitors can attach one file per upload field, with a hard limit of{' '}
          <strong>10 MB per file</strong>. Files live only as long as the hosted form that accepted
          them.
        </P>
        <div className="not-prose mt-6 rounded-2xl border border-[#242424] bg-[#111111] p-5">
          <div className="flex items-center gap-2 text-[13px] font-bold text-white">
            <Images className="h-4 w-4 text-[#6cc6ff]" />
            Supported file types
          </div>
          <ul className="mt-3.5 space-y-2">
            {UPLOAD_TYPES.map((item) => (
              <li key={item} className="flex items-start gap-2.5 text-[13px] text-[#a8a8a8]">
                <UploadCloud className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#6cc6ff]" />
                <span>{item}</span>
              </li>
            ))}
          </ul>
          <div className="mt-4 flex items-start gap-2.5 border-t border-[#222222] pt-4 text-[12.5px] leading-relaxed text-[#8f8f8f]">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#0099ff]" />
            <span>
              Uploaded files are stored under the form's unique slug and expire with the 24-hour
              form. Download anything you need before the timer ends — upload links in an exported
              CSV stop working after the purge.
            </span>
          </div>
        </div>
      </Section>

      <Section id="responses" num={6} title="Getting responses out before expiry">
        <P>
          Responses are not emailed to you automatically. While the hosted link is live, open the
          form's <strong>Export</strong> tab and pull them down yourself.
        </P>
        <div className="not-prose mt-6 space-y-3">
          {[
            {
              icon: Clock3,
              title: 'Load responses',
              copy: 'Click Load Responses in the live-link card. Pixelify fetches every submission received so far, along with the count.',
            },
            {
              icon: FileSpreadsheet,
              title: 'Download CSV',
              copy: 'Once responses are loaded, download the CSV for a spreadsheet-ready table with submission timestamps, field labels, and uploaded-file links.',
            },
            {
              icon: FileJson,
              title: 'Keep a schema backup',
              copy: 'Download the Form JSON Schema separately if you want a portable copy of your fields and styling for another tool or backend.',
            },
            {
              icon: FileText,
              title: 'Export the visual template',
              copy: 'Need the design itself? Export the form as a PNG, SVG, or PDF for print, presentations, or sharing as a static image.',
            },
          ].map((item, i) => {
            const Icon = item.icon;
            return (
              <div
                key={item.title}
                className="flex items-start gap-4 rounded-2xl border border-[#242424] bg-[#111111] p-4"
              >
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-[#2b2b2b] bg-[#181818] font-mono text-[12px] font-bold text-[#0099ff]">
                  {i + 1}
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-[13.5px] font-semibold text-white">
                    <Icon className="h-3.5 w-3.5 text-[#0099ff]" />
                    {item.title}
                  </div>
                  <p className="mt-1 text-[13px] leading-relaxed text-[#999999]">{item.copy}</p>
                </div>
              </div>
            );
          })}
        </div>
        <P>
          <strong>Formatting note:</strong> multi-select answers join with semicolons, uploaded files
          appear as a filename plus link, and CSV exports start with a UTF-8 byte-order mark so Excel
          and Google Sheets open accented characters correctly.
        </P>
      </Section>

      <Section id="faq" num={7} title="Frequently asked questions">
        <div className="not-prose mt-6 space-y-2.5">
          {[
            {
              q: 'Can I extend the 24-hour window?',
              a: 'No. Hosted links are fixed at 24 hours from publication. If you need more time, republish to create a fresh link and a new 24-hour window — the old link keeps its original expiry.',
            },
            {
              q: 'What happens to the link after 24 hours?',
              a: 'It stops loading the form and returns an expired/not-found response. The form definition, responses, and uploaded files are purged from storage.',
            },
            {
              q: 'Can I use a hosted form for payments or logins?',
              a: 'No. Pixelify does not process payments and hosted forms must not be used to collect passwords, card numbers, or other regulated secrets.',
            },
            {
              q: 'Do I need a Google, Microsoft, or Typeform account?',
              a: 'No. Pixelify Studio hosts the form itself and exports CSV responses plus a portable JSON schema. There are no third-party form connectors to configure.',
            },
            {
              q: 'Why do you need me to accept the rules before publishing?',
              a: 'Because hosted forms run on our infrastructure and hold third-party submissions. The acknowledgement confirms you understand the automatic 24-hour deletion window and will not use the link for prohibited content or sensitive data.',
            },
            {
              q: 'What if the upload storage is not configured?',
              a: 'The Publish button requires the form storage migrations on the server. If you are self-hosting, apply the ephemeral form and upload migrations; otherwise the Export tab will show a clear storage-unavailable message and you can still download JSON and visual exports.',
            },
          ].map((item) => (
            <details
              key={item.q}
              className="group rounded-2xl border border-[#242424] bg-[#111111] px-5 py-4 open:border-[#343434] open:bg-[#131313]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-[14px] font-semibold text-white [&::-webkit-details-marker]:hidden">
                <span>{item.q}</span>
                <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-[#2e2e2e] text-[#999999] transition-transform duration-150 group-open:rotate-45 group-open:border-[#0099ff]/50 group-open:text-[#6cc6ff]">
                  <span aria-hidden className="text-[16px] leading-none">+</span>
                </span>
              </summary>
              <p className="mt-3 max-w-3xl text-[13.5px] leading-relaxed text-[#999999]">{item.a}</p>
            </details>
          ))}
        </div>
      </Section>

      {/* Closing CTA */}
      <section className="mt-16 overflow-hidden rounded-3xl border border-[#242424] bg-[linear-gradient(130deg,rgba(0,153,255,0.14),rgba(168,85,247,0.08)_55%,rgba(16,185,129,0.08))] p-6 sm:p-8">
        <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
          <div className="max-w-xl">
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.18em] text-[#6cc6ff]">
              <Sparkles className="h-3.5 w-3.5" />
              Ready when you are
            </p>
            <h2 className="mt-2 text-2xl font-black tracking-tight text-white">
              Design it once. Share it for 24 hours.
            </h2>
            <p className="mt-2 text-[14px] leading-relaxed text-[#a8a8a8]">
              Open Pixelify Studio, drop in a form element, and publish a live link from the Export
              tab. Export CSV responses any time before the timer hits zero.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap gap-2.5">
            <Link
              href="/editor/"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-[13px] font-bold text-[#090909] transition-transform hover:scale-[1.02] active:scale-[0.98]"
            >
              Open Studio <ArrowRight className="h-3.5 w-3.5" />
            </Link>
            <Link
              href="/terms/"
              className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.04] px-4 py-2.5 text-[13px] font-semibold text-white transition-colors hover:border-white/30 hover:bg-white/[0.08]"
            >
              Read Terms
            </Link>
          </div>
        </div>
      </section>

      {/* Footer trust strip */}
      <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-2 text-[12px] text-[#777777]">
        <span className="inline-flex items-center gap-1.5">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Automatic 24-hour purge
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Link2 className="h-3.5 w-3.5 text-[#6cc6ff]" /> Unique shareable link
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Mail className="h-3.5 w-3.5 text-amber-300" /> Optional expiry reminder email
        </span>
        <span className="inline-flex items-center gap-1.5">
          <TriangleAlert className="h-3.5 w-3.5 text-amber-300" /> Never for sensitive data
        </span>
      </div>
    </PageShell>
  );
}
