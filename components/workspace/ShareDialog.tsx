'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Globe,
  Link2,
  Lock,
  Mail,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import QRCode from 'qrcode';

type ShareTab = 'hosted' | 'link' | 'qr' | 'email';

export interface ShareDialogProps {
  open: boolean;
  onClose: () => void;
  /** Result name without the extension. */
  title: string;
  fileName: string;
  /** Resolves the finished image; called only when an action needs it. */
  getBlob: () => Promise<Blob | null>;
  /** A displayable preview, when the workspace already has one. */
  previewUrl?: string | null;
  /** Public URL this dialog points people at. */
  shareUrl?: string;
}

const TABS: { id: ShareTab; label: string; Icon: typeof Copy }[] = [
  { id: 'hosted', label: 'Public link', Icon: Globe },
  { id: 'link', label: 'Link & copy', Icon: Link2 },
  { id: 'qr', label: 'QR code', Icon: QrCode },
  { id: 'email', label: 'Email', Icon: Mail },
];

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error('Could not read the image'));
    reader.readAsDataURL(blob);
  });
}

interface HostedLink {
  slug: string;
  url: string;
  ownerToken: string;
  expiresAt: string;
}

async function copyText(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try {
      ok = document.execCommand('copy');
    } catch {
      ok = false;
    }
    document.body.removeChild(area);
    return ok;
  }
}

async function copyBlob(blob: Blob): Promise<boolean> {
  const ClipboardItemCtor = (window as unknown as {
    ClipboardItem?: typeof ClipboardItem;
  }).ClipboardItem;
  if (!navigator.clipboard?.write || !ClipboardItemCtor) return false;
  try {
    await navigator.clipboard.write([
      new ClipboardItemCtor({ [blob.type || 'image/png']: blob }),
    ]);
    return true;
  } catch {
    return false;
  }
}

/**
 * Share surface for every workspace result.
 *
 * "Public link" uploads the finished render once so it can be viewed by anyone
 * with the link; the other tabs need no upload — a QR to open Pixelify on a
 * phone, a copyable workspace link, the image on the clipboard, and an email
 * draft.
 */
export default function ShareDialog({
  open,
  onClose,
  title,
  fileName,
  getBlob,
  previewUrl,
  shareUrl,
}: ShareDialogProps) {
  const [tab, setTab] = useState<ShareTab>('hosted');
  const [link, setLink] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [emailTo, setEmailTo] = useState('');
  const [emailMessage, setEmailMessage] = useState('');
  // Hosted, view-only link (stored server-side).
  const [hosted, setHosted] = useState<HostedLink | null>(null);
  const [hostedViews, setHostedViews] = useState<number | null>(null);
  const [notifyEmail, setNotifyEmail] = useState('');
  const [hostError, setHostError] = useState<string | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const copiedTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flash = useCallback((message: string) => {
    setStatus(message);
    if (statusTimer.current) clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(null), 2600);
  }, []);

  const markCopied = useCallback((key: string) => {
    setCopiedKey(key);
    if (copiedTimer.current) clearTimeout(copiedTimer.current);
    copiedTimer.current = setTimeout(() => setCopiedKey((cur) => (cur === key ? null : cur)), 2000);
  }, []);

  // Resolve the URL on the client so the dialog can be rendered on the server.
  useEffect(() => {
    if (!open) return;
    const url = shareUrl || `${window.location.origin}${window.location.pathname}`;
    setLink(url);
    setStatus(null);
  }, [open, shareUrl]);

  // QR is only generated when its tab is visible, at a size that scans from a
  // phone held at arm's length.
  useEffect(() => {
    if (!open || tab !== 'qr' || !link) return;
    let cancelled = false;
    void QRCode.toDataURL(link, {
      width: 640,
      margin: 1,
      errorCorrectionLevel: 'M',
      color: { dark: '#090909', light: '#ffffff' },
    })
      .then((dataUrl) => {
        if (!cancelled) setQrDataUrl(dataUrl);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [open, tab, link]);

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', onKey);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previousOverflow;
      if (statusTimer.current) clearTimeout(statusTimer.current);
      if (copiedTimer.current) clearTimeout(copiedTimer.current);
    };
  }, [open, onClose]);

  const handleCopyLink = useCallback(async () => {
    const ok = await copyText(link);
    if (ok) markCopied('link');
    flash(ok ? 'Link copied' : 'Could not copy the link');
  }, [link, flash, markCopied]);

  const handleCopyHosted = useCallback(async () => {
    if (!hosted) return;
    const ok = await copyText(hosted.url);
    if (ok) markCopied('hosted');
    flash(ok ? 'Public link copied' : 'Could not copy the link');
  }, [hosted, flash, markCopied]);

  const handleCopyImage = useCallback(async () => {
    setBusy('copy');
    try {
      const blob = await getBlob();
      if (!blob) {
        flash('The result is not ready yet');
        return;
      }
      const ok = await copyBlob(blob);
      if (ok) markCopied('image');
      flash(
        ok
          ? 'Image copied — paste it into WhatsApp, Docs or Slack'
          : 'This browser blocks image clipboard access. Download instead.'
      );
    } finally {
      setBusy(null);
    }
  }, [getBlob, flash, markCopied]);

  const handleDownload = useCallback(async () => {
    setBusy('download');
    try {
      const blob = await getBlob();
      if (!blob) {
        flash('The result is not ready yet');
        return;
      }
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = fileName;
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      setTimeout(() => URL.revokeObjectURL(url), 1500);
      flash('Download started');
    } finally {
      setBusy(null);
    }
  }, [getBlob, fileName, flash]);

  const handleDownloadQr = useCallback(() => {
    if (!qrDataUrl) return;
    const anchor = document.createElement('a');
    anchor.href = qrDataUrl;
    anchor.download = `pixelify-${fileName.replace(/\.[^.]+$/, '')}-qr.png`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
  }, [qrDataUrl, fileName]);

  const createHostedLink = useCallback(async () => {
    setBusy('host');
    setHostError(null);
    try {
      const blob = await getBlob();
      if (!blob) {
        setHostError('The result is not ready yet.');
        return;
      }
      const dataUrl = await blobToDataUrl(blob);
      const response = await fetch('/api/share', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          dataUrl,
          title,
          fileName,
          workspace: undefined,
          notifyEmail: notifyEmail.trim() || undefined,
          expiresInDays: 30,
        }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        slug?: string;
        url?: string;
        ownerToken?: string;
        expiresAt?: string;
        error?: string;
      };
      if (!response.ok || !payload.slug || !payload.url || !payload.ownerToken) {
        setHostError(payload.error || 'Could not create the link. Try again.');
        return;
      }
      setHosted({
        slug: payload.slug,
        url: payload.url,
        ownerToken: payload.ownerToken,
        expiresAt: payload.expiresAt || '',
      });
      setHostedViews(0);
      setLink(payload.url);
    } catch {
      setHostError('Could not create the link. Check your connection and retry.');
    } finally {
      setBusy(null);
    }
  }, [getBlob, title, fileName, notifyEmail, setLink]);

  const refreshHostedStats = useCallback(async () => {
    if (!hosted) return;
    setBusy('stats');
    try {
      const response = await fetch(`/api/share/${hosted.slug}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerToken: hosted.ownerToken }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        viewCount?: number;
        error?: string;
      };
      if (!response.ok) {
        setHostError(payload.error || 'Could not refresh the view count.');
        return;
      }
      if (typeof payload.viewCount === 'number') setHostedViews(payload.viewCount);
    } catch {
      setHostError('Could not refresh the view count.');
    } finally {
      setBusy(null);
    }
  }, [hosted]);

  const removeHostedLink = useCallback(async () => {
    if (!hosted) return;
    setBusy('delete');
    try {
      const response = await fetch(`/api/share/${hosted.slug}`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ownerToken: hosted.ownerToken }),
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => ({}))) as { error?: string };
        setHostError(payload.error || 'Could not remove the link.');
        return;
      }
      setHosted(null);
      setHostedViews(null);
      flash('Public link revoked');
    } catch {
      setHostError('Could not remove the link.');
    } finally {
      setBusy(null);
    }
  }, [hosted, flash]);

  const handleEmail = useCallback(() => {
    const subject = `Pixelify · ${title}`;
    const lines = [
      emailMessage.trim(),
      emailMessage.trim() ? '' : 'I edited this image with Pixelify and wanted to share it with you.',
      '',
      'Open the tool here:',
      link,
      '',
      'The image itself is attached separately — it never leaves the browser it was edited in.',
    ].filter((line, index, all) => !(line === '' && all[index - 1] === ''));
    const body = lines.join('\n');
    window.location.href = `mailto:${encodeURIComponent(emailTo.trim())}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }, [emailTo, emailMessage, link, title]);

  if (!open || typeof document === 'undefined') return null;

  const hasPreview = Boolean(previewUrl);

  return createPortal(
    <div className="fixed inset-0 z-[120] flex items-center justify-center p-4 sm:p-6">
      <button
        type="button"
        aria-label="Close share dialog"
        onClick={onClose}
        className="absolute inset-0 cursor-default bg-[#070709]/80 backdrop-blur-md"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
        className="relative flex w-full max-w-[540px] flex-col overflow-hidden rounded-[22px] border border-[#2d2d36] bg-[#141417] text-white shadow-[0_40px_120px_rgba(0,0,0,0.78)]"
      >
        {/* Header with design preview context */}
        <div className="flex items-center justify-between gap-3 border-b border-[#24242b] px-5 py-4">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-[11px] border border-[#2d2d36] bg-[#1c1c22]">
              {hasPreview ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  src={previewUrl as string}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <Globe size={18} className="text-[#38bdf8]" />
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h2
                  id="share-dialog-title"
                  className="truncate text-[16px] font-semibold leading-tight tracking-[-0.02em] text-white"
                >
                  Share
                </h2>
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                    hosted
                      ? 'border-emerald-500/35 bg-emerald-500/12 text-emerald-300'
                      : 'border-[#30303a] bg-[#1c1c22] text-[#a1a1aa]'
                  }`}
                >
                  {hosted ? <Globe size={10} /> : <Lock size={10} />}
                  {hosted ? 'View-only live' : 'Private'}
                </span>
              </div>
              <p className="mt-0.5 truncate text-[12px] text-[#9494a0]">
                {title || fileName}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-[#8e8e98] transition-colors hover:bg-[#22222a] hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Icon + Label underlined tabs */}
        <div
          role="tablist"
          aria-label="Share method"
          className="grid grid-cols-4 border-b border-[#24242b] bg-[#111114] px-2"
        >
          {TABS.map(({ id, label, Icon }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`relative -mb-px flex cursor-pointer items-center justify-center gap-1.5 py-3 text-[12px] font-medium transition-colors ${
                  active ? 'text-white' : 'text-[#8c8c98] hover:text-white'
                }`}
              >
                <Icon size={13.5} className={active ? 'text-[#38bdf8]' : ''} />
                <span className="truncate">{label}</span>
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-2 -bottom-px h-[2px] rounded-full bg-[#38bdf8] transition-opacity duration-150 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="p-5">
          {tab === 'hosted' && (
            <div className="flex flex-col gap-4">
              {!hosted ? (
                <>
                  <div className="rounded-[15px] border border-[#26262f] bg-[#1a1a21] p-4">
                    <div className="flex items-start gap-3">
                      <span className="grid h-10 w-10 shrink-0 place-items-center rounded-[12px] bg-[#0ea5e9]/15 text-[#38bdf8]">
                        <Globe size={18} />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[13.5px] font-semibold text-white">
                          Publish a view-only link
                        </p>
                        <p className="mt-1 text-[11.5px] leading-relaxed text-[#9b9ba8]">
                          Upload your finished render once and share a clean private page anyone can view without signing in.
                        </p>
                      </div>
                    </div>
                    <div className="mt-3.5 grid grid-cols-3 gap-2 border-t border-[#26262f] pt-3 text-[10.5px] text-[#a1a1aa]">
                      <span className="flex items-center gap-1.5">
                        <Eye size={12} className="shrink-0 text-[#38bdf8]" /> View-only
                      </span>
                      <span className="flex items-center gap-1.5">
                        <Clock size={12} className="shrink-0 text-amber-400" /> 30-day link
                      </span>
                      <span className="flex items-center gap-1.5">
                        <ShieldCheck size={12} className="shrink-0 text-emerald-400" /> Revocable
                      </span>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="flex items-center gap-1.5 text-[11.5px] font-medium text-[#a1a1aa]">
                      <Mail size={12} /> Notify me on view (optional)
                    </span>
                    <input
                      type="email"
                      value={notifyEmail}
                      onChange={(event) => setNotifyEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="h-10 rounded-[11px] border border-[#2a2a33] bg-[#0e0e12] px-3 text-[12.5px] text-white outline-none transition-colors placeholder:text-[#5b5b66] focus:border-[#38bdf8]/70"
                    />
                  </label>

                  {hostError && (
                    <p className="rounded-[10px] border border-[#ff5577]/35 bg-[#ff5577]/10 px-3 py-2 text-[12px] leading-relaxed text-[#ffb3c3]">
                      {hostError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={createHostedLink}
                    disabled={Boolean(busy)}
                    className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-white text-[13px] font-semibold text-black transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99] disabled:opacity-50"
                  >
                    {busy === 'host' ? (
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-black/20 border-t-black" />
                    ) : (
                      <Globe size={15} />
                    )}
                    {busy === 'host' ? 'Creating link…' : 'Create public link'}
                  </button>
                </>
              ) : (
                <>
                  <div className="flex items-center justify-between gap-2 rounded-[12px] border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-[12px] font-medium text-emerald-300">
                    <span className="flex items-center gap-2">
                      <Check size={14} /> Public view-only link is live
                    </span>
                    {hostedViews !== null && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10.5px] tabular-nums">
                        <Eye size={11} /> {hostedViews}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 rounded-[12px] border border-[#2a2a33] bg-[#0e0e12] p-1.5 pl-3">
                    <Link2 size={14} className="shrink-0 text-[#38bdf8]" />
                    <input
                      readOnly
                      value={hosted.url}
                      onFocus={(event) => event.currentTarget.select()}
                      className="min-w-0 flex-1 bg-transparent text-[12.5px] text-white outline-none"
                    />
                    <button
                      type="button"
                      onClick={handleCopyHosted}
                      className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] px-3 text-[12px] font-semibold transition-colors ${
                        copiedKey === 'hosted'
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-white text-black hover:bg-white/90'
                      }`}
                    >
                      {copiedKey === 'hosted' ? <Check size={13} /> : <Copy size={13} />}
                      {copiedKey === 'hosted' ? 'Copied!' : 'Copy'}
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <button
                      type="button"
                      onClick={refreshHostedStats}
                      disabled={Boolean(busy)}
                      className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-[#2a2a33] bg-[#1a1a21] text-[11.5px] font-medium text-[#e4e4e7] transition hover:bg-[#23232c] disabled:opacity-50"
                    >
                      <RefreshCw size={12} className={busy === 'stats' ? 'animate-spin' : ''} />
                      Refresh
                    </button>
                    <a
                      href={hosted.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-[10px] border border-[#2a2a33] bg-[#1a1a21] text-[11.5px] font-medium text-[#e4e4e7] transition hover:bg-[#23232c]"
                    >
                      <ExternalLink size={12} /> Open
                    </a>
                    <button
                      type="button"
                      onClick={removeHostedLink}
                      disabled={Boolean(busy)}
                      className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-[10px] border border-rose-500/30 bg-rose-500/10 text-[11.5px] font-medium text-rose-300 transition hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <Trash2 size={12} /> Revoke
                    </button>
                  </div>

                  {hostError && (
                    <p className="rounded-[10px] border border-[#ff5577]/35 bg-[#ff5577]/10 px-3 py-2 text-[12px] leading-relaxed text-[#ffb3c3]">
                      {hostError}
                    </p>
                  )}

                  <p className="text-[11px] leading-relaxed text-[#7c7c88]">
                    The revoke token is stored only in this session — keep it open if you want to remove the link right away.
                  </p>
                </>
              )}
            </div>
          )}

          {tab === 'link' && (
            <div className="flex flex-col gap-4">
              {/* Quick Share Actions */}
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={handleCopyImage}
                  disabled={Boolean(busy)}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[13px] border border-[#26262f] bg-[#1a1a21] px-2 py-3 text-[11.5px] font-medium text-[#e4e4e7] transition hover:border-[#38bdf8]/60 hover:bg-[#22222b] disabled:opacity-50"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-[#0ea5e9]/15 text-[#38bdf8]">
                    {copiedKey === 'image' ? <Check size={15} /> : <Copy size={15} />}
                  </span>
                  <span>{copiedKey === 'image' ? 'Copied!' : 'Copy image'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={Boolean(busy)}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[13px] border border-[#26262f] bg-[#1a1a21] px-2 py-3 text-[11.5px] font-medium text-[#e4e4e7] transition hover:border-emerald-400/60 hover:bg-[#22222b] disabled:opacity-50"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-emerald-500/15 text-emerald-400">
                    <Download size={15} />
                  </span>
                  <span>Download</span>
                </button>
                <button
                  type="button"
                  onClick={() => setTab('qr')}
                  className="flex cursor-pointer flex-col items-center gap-1.5 rounded-[13px] border border-[#26262f] bg-[#1a1a21] px-2 py-3 text-[11.5px] font-medium text-[#e4e4e7] transition hover:border-violet-400/60 hover:bg-[#22222b]"
                >
                  <span className="grid h-8 w-8 place-items-center rounded-[10px] bg-violet-500/15 text-violet-300">
                    <QrCode size={15} />
                  </span>
                  <span>QR code</span>
                </button>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-[11.5px] font-medium text-[#a1a1aa]">
                  Workspace link (stays local in your browser)
                </span>
                <div className="flex items-center gap-2 rounded-[12px] border border-[#2a2a33] bg-[#0e0e12] p-1.5 pl-3">
                  <Link2 size={14} className="shrink-0 text-[#38bdf8]" />
                  <input
                    readOnly
                    value={link}
                    onFocus={(event) => event.currentTarget.select()}
                    className="min-w-0 flex-1 bg-transparent text-[12.5px] text-white outline-none"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className={`inline-flex h-8 shrink-0 cursor-pointer items-center gap-1.5 rounded-[9px] px-3 text-[12px] font-semibold transition-colors ${
                      copiedKey === 'link'
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-white text-black hover:bg-white/90'
                    }`}
                  >
                    {copiedKey === 'link' ? <Check size={13} /> : <Copy size={13} />}
                    {copiedKey === 'link' ? 'Copied!' : 'Copy'}
                  </button>
                </div>
              </label>

              <p className="text-[11px] leading-relaxed text-[#7c7c88]">
                Copy the image to paste directly into Slack, WhatsApp, Docs, or email — nothing leaves your device.
              </p>
            </div>
          )}

          {tab === 'qr' && (
            <div className="flex flex-col items-center gap-4">
              <div className="rounded-[18px] border border-[#2d2d36] bg-white p-3.5 shadow-lg">
                {qrDataUrl ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={qrDataUrl}
                    alt="QR code that opens Pixelify on this workspace"
                    width={196}
                    height={196}
                    className="h-[196px] w-[196px]"
                  />
                ) : (
                  <div className="grid h-[196px] w-[196px] place-items-center">
                    <span className="h-5 w-5 animate-spin rounded-full border-2 border-black/15 border-t-black" />
                  </div>
                )}
              </div>
              <div className="text-center">
                <p className="text-[13.5px] font-semibold text-white">Scan with your phone</p>
                <p className="mx-auto mt-1 max-w-[320px] text-[11.5px] leading-relaxed text-[#9494a0]">
                  {hosted
                    ? 'Opens your live view-only design on any mobile device.'
                    : 'Opens this Pixelify workspace on your phone. Download or copy the image first to send the rendered file.'}
                </p>
              </div>
              <div className="flex w-full max-w-[300px] gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className={`inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full border text-[12px] font-medium transition ${
                    copiedKey === 'link'
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#2d2d36] bg-[#1a1a21] text-white hover:bg-[#23232c]'
                  }`}
                >
                  {copiedKey === 'link' ? <Check size={13} /> : <Copy size={13} />}
                  {copiedKey === 'link' ? 'Copied!' : 'Copy link'}
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={!qrDataUrl}
                  className="inline-flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-full bg-white text-[12px] font-semibold text-black transition hover:bg-white/90 disabled:opacity-40"
                >
                  <Download size={13} />
                  Save QR
                </button>
              </div>
            </div>
          )}

          {tab === 'email' && (
            <div className="flex flex-col gap-3.5">
              <label className="flex flex-col gap-1.5">
                <span className="text-[11.5px] font-medium text-[#a1a1aa]">Recipient email</span>
                <input
                  type="email"
                  value={emailTo}
                  onChange={(event) => setEmailTo(event.target.value)}
                  placeholder="name@example.com"
                  className="h-10 rounded-[11px] border border-[#2a2a33] bg-[#0e0e12] px-3 text-[12.5px] text-white outline-none transition-colors placeholder:text-[#5b5b66] focus:border-[#38bdf8]/70"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[11.5px] font-medium text-[#a1a1aa]">Message</span>
                <textarea
                  value={emailMessage}
                  onChange={(event) => setEmailMessage(event.target.value)}
                  rows={3}
                  placeholder="Add a short note (optional)"
                  className="resize-none rounded-[11px] border border-[#2a2a33] bg-[#0e0e12] px-3 py-2.5 text-[12.5px] leading-relaxed text-white outline-none transition-colors placeholder:text-[#5b5b66] focus:border-[#38bdf8]/70"
                />
              </label>
              <p className="text-[11px] leading-relaxed text-[#7c7c88]">
                Opens your default mail app with the link prefilled. Attach the downloaded image to include the render.
              </p>
              <button
                type="button"
                onClick={handleEmail}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-white text-[13px] font-semibold text-black transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99]"
              >
                <Mail size={15} />
                Open email draft
              </button>
            </div>
          )}
        </div>

        <div
          aria-live="polite"
          className={`flex items-center gap-1.5 border-t border-[#24242b] bg-[#111114] px-5 py-2.5 text-[11.5px] font-medium transition-opacity duration-150 ${
            status ? 'opacity-100' : 'opacity-60'
          }`}
        >
          <Check size={13} className={status ? 'text-emerald-400' : 'text-[#52525b]'} />
          <span className={status ? 'text-emerald-200' : 'text-[#7c7c88]'}>
            {status || 'Ready to share'}
          </span>
        </div>
      </div>
    </div>,
    document.body
  );
}
