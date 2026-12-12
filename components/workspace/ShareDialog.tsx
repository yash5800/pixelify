'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, Copy, Download, Eye, Globe, Mail, QrCode, Trash2, X } from 'lucide-react';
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
  { id: 'link', label: 'Link', Icon: Copy },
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

  const flash = useCallback((message: string) => {
    setStatus(message);
    if (statusTimer.current) clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setStatus(null), 2600);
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
    };
  }, [open, onClose]);

  const handleCopyLink = useCallback(async () => {
    const ok = await copyText(link);
    flash(ok ? 'Link copied' : 'Could not copy the link');
  }, [link, flash]);

  const handleCopyHosted = useCallback(async () => {
    if (!hosted) return;
    const ok = await copyText(hosted.url);
    flash(ok ? 'Public link copied' : 'Could not copy the link');
  }, [hosted, flash]);

  const handleCopyImage = useCallback(async () => {
    setBusy('copy');
    try {
      const blob = await getBlob();
      if (!blob) {
        flash('The result is not ready yet');
        return;
      }
      const ok = await copyBlob(blob);
      flash(
        ok
          ? 'Image copied — paste it into WhatsApp, Docs or Slack'
          : 'This browser blocks image clipboard access. Download instead.'
      );
    } finally {
      setBusy(null);
    }
  }, [getBlob, flash]);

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
        className="absolute inset-0 cursor-default bg-[#090909]/80 backdrop-blur-sm"
      />
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="share-dialog-title"
        className="relative flex w-full max-w-[560px] flex-col overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] text-white shadow-[0_40px_120px_rgba(0,0,0,0.7)]"
      >
        <div className="flex items-start justify-between gap-4 px-6 pt-5">
          <div className="min-w-0">
            <h2
              id="share-dialog-title"
              className="text-[17px] font-semibold leading-tight tracking-[-0.02em]"
            >
              Share
            </h2>
            <p className="mt-1 truncate text-[12.5px] font-normal leading-snug tracking-[-0.01em] text-[#999999]">
              {title}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid h-8 w-8 shrink-0 cursor-pointer place-items-center rounded-full text-[#999999] transition-colors hover:bg-[#1c1c1c] hover:text-white"
          >
            <X size={16} />
          </button>
        </div>

        {/* Tabs — Canva's underlined switcher, in the studio palette. */}
        <div
          role="tablist"
          aria-label="Share method"
          className="mt-4 flex items-center gap-6 border-b border-[#262626] px-6"
        >
          {TABS.map(({ id, label }) => {
            const active = tab === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setTab(id)}
                className={`relative -mb-px cursor-pointer pb-3 text-[13px] font-medium tracking-[-0.13px] transition-colors ${
                  active ? 'text-white' : 'text-[#999999] hover:text-white'
                }`}
              >
                {label}
                <span
                  aria-hidden="true"
                  className={`absolute inset-x-0 -bottom-px h-[2px] rounded-full bg-[#0099ff] transition-opacity duration-150 ${
                    active ? 'opacity-100' : 'opacity-0'
                  }`}
                />
              </button>
            );
          })}
        </div>

        <div className="px-6 pb-5 pt-5">
          {tab === 'hosted' && (
            <div className="flex flex-col gap-4">
              {!hosted ? (
                <>
                  <div className="flex items-start gap-3 rounded-[14px] border border-[#262626] bg-[#0f0f0f] p-3.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-[10px] border border-[#262626] bg-[#1c1c1c] text-[#0099ff]">
                      <Globe size={15} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] font-medium tracking-[-0.13px]">
                        Create a view-only link
                      </p>
                      <p className="mt-0.5 text-[11.5px] font-normal leading-[1.5] text-[#999999]">
                        The finished image is uploaded once and served from a
                        private page. Anyone with the link can look — nobody can
                        edit, and nothing else is stored.
                      </p>
                    </div>
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium tracking-[-0.12px] text-[#999999]">
                      Notify me when it is opened (optional)
                    </span>
                    <input
                      type="email"
                      value={notifyEmail}
                      onChange={(event) => setNotifyEmail(event.target.value)}
                      placeholder="you@example.com"
                      className="h-11 rounded-[10px] border border-[#262626] bg-[#0f0f0f] px-3 text-[13px] text-white outline-none transition-colors placeholder:text-[#555555] focus:border-[#0099ff]/60"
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
                      <Globe size={14} />
                    )}
                    {busy === 'host' ? 'Uploading…' : 'Create public link'}
                  </button>
                  <p className="text-[11.5px] font-normal leading-[1.5] tracking-[-0.01em] text-[#777777]">
                    Links expire after 30 days. You can revoke one at any time
                    from this tab on the device that created it.
                  </p>
                </>
              ) : (
                <>
                  <div className="flex items-center gap-2 rounded-[12px] border border-[#22c55e]/30 bg-[#22c55e]/10 px-3 py-2 text-[12px] font-medium text-[#8ef0b0]">
                    <Check size={13} /> Public link live — view only
                  </div>

                  <label className="flex flex-col gap-1.5">
                    <span className="text-[12px] font-medium tracking-[-0.12px] text-[#999999]">
                      Anyone with this link can view
                    </span>
                    <div className="flex items-center gap-2">
                      <input
                        readOnly
                        value={hosted.url}
                        onFocus={(event) => event.currentTarget.select()}
                        className="h-11 min-w-0 flex-1 rounded-[10px] border border-[#262626] bg-[#0f0f0f] px-3 text-[12.5px] text-white outline-none transition-colors focus:border-[#0099ff]/60"
                      />
                      <button
                        type="button"
                        onClick={handleCopyHosted}
                        className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3.5 text-[12.5px] font-medium transition-colors hover:bg-[#262626]"
                      >
                        <Copy size={13} /> Copy
                      </button>
                    </div>
                  </label>

                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={refreshHostedStats}
                      disabled={Boolean(busy)}
                      className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#262626] bg-[#1c1c1c] text-[12.5px] font-medium transition-colors hover:bg-[#262626] disabled:opacity-50"
                    >
                      <Eye size={13} />
                      {hostedViews === null
                        ? 'View count'
                        : `${hostedViews} ${hostedViews === 1 ? 'view' : 'views'}`}
                    </button>
                    <a
                      href={hosted.url}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-full border border-[#262626] bg-[#1c1c1c] text-[12.5px] font-medium transition-colors hover:bg-[#262626]"
                    >
                      <Globe size={13} /> Open page
                    </a>
                  </div>

                  {hostError && (
                    <p className="rounded-[10px] border border-[#ff5577]/35 bg-[#ff5577]/10 px-3 py-2 text-[12px] leading-relaxed text-[#ffb3c3]">
                      {hostError}
                    </p>
                  )}

                  <button
                    type="button"
                    onClick={removeHostedLink}
                    disabled={Boolean(busy)}
                    className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#ff5577]/35 bg-transparent text-[12.5px] font-medium text-[#ff8aa0] transition-colors hover:bg-[#ff5577]/12 disabled:opacity-50"
                  >
                    <Trash2 size={13} /> Revoke link
                  </button>

                  <p className="text-[11.5px] font-normal leading-[1.5] text-[#777777]">
                    Keep this dialog open on the device that created the link if
                    you want to revoke it later — the owner token is not stored
                    anywhere else.
                  </p>
                </>
              )}
            </div>
          )}

          {tab === 'link' && (
            <div className="flex flex-col gap-4">
              <div className="flex items-center gap-3 rounded-[14px] border border-[#262626] bg-[#0f0f0f] p-3">
                <div className="relative grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-[10px] border border-[#262626] bg-[#1c1c1c]">
                  {hasPreview ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={previewUrl as string}
                      alt=""
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <QrCode size={18} className="text-[#999999]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium tracking-[-0.13px]">
                    {fileName}
                  </p>
                  <p className="mt-0.5 text-[11.5px] font-normal leading-snug text-[#999999]">
                    Stays in your browser. Nothing is uploaded.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyImage}
                  disabled={busy === 'copy'}
                  className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-semibold text-black transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50"
                >
                  {busy === 'copy' ? (
                    <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-black/20 border-t-black" />
                  ) : (
                    <Copy size={13} />
                  )}
                  Copy
                </button>
              </div>

              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium tracking-[-0.12px] text-[#999999]">
                  Workspace link
                </span>
                <div className="flex items-center gap-2">
                  <input
                    readOnly
                    value={link}
                    onFocus={(event) => event.currentTarget.select()}
                    className="h-11 min-w-0 flex-1 rounded-[10px] border border-[#262626] bg-[#0f0f0f] px-3 text-[12.5px] text-white outline-none transition-colors focus:border-[#0099ff]/60"
                  />
                  <button
                    type="button"
                    onClick={handleCopyLink}
                    className="inline-flex h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-[10px] border border-[#262626] bg-[#1c1c1c] px-3.5 text-[12.5px] font-medium transition-colors hover:bg-[#262626]"
                  >
                    <Copy size={13} />
                    Copy link
                  </button>
                </div>
              </label>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleCopyImage}
                  disabled={Boolean(busy)}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#262626] bg-[#1c1c1c] text-[12.5px] font-medium transition-colors hover:bg-[#262626] disabled:opacity-50"
                >
                  <Copy size={13} />
                  Copy image
                </button>
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={Boolean(busy)}
                  className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-full border border-[#262626] bg-[#1c1c1c] text-[12.5px] font-medium transition-colors hover:bg-[#262626] disabled:opacity-50"
                >
                  <Download size={13} />
                  Download
                </button>
              </div>

              <p className="text-[11.5px] font-normal leading-[1.5] tracking-[-0.01em] text-[#777777]">
                The link opens Pixelify on this tool. Copy the image first to
                paste the result straight into WhatsApp, Docs or Slack.
              </p>
            </div>
          )}

          {tab === 'qr' && (
            <div className="flex flex-col items-center gap-4">
              <div className="rounded-[16px] border border-[#262626] bg-white p-3">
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
                <p className="text-[13px] font-medium tracking-[-0.13px]">
                  Send to your phone
                </p>
                <p className="mx-auto mt-1 max-w-[320px] text-[11.5px] font-normal leading-[1.5] text-[#999999]">
                  {hosted
                    ? 'Scan to open the view-only design on your phone.'
                    : 'Scan to open this workspace on your phone. The image stays on this device; download or copy it first to move the result.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-[#262626] bg-[#1c1c1c] px-3.5 text-[12.5px] font-medium transition-colors hover:bg-[#262626]"
                >
                  <Copy size={13} />
                  Copy link
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  disabled={!qrDataUrl}
                  className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-[12.5px] font-semibold text-black disabled:opacity-40"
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
                <span className="text-[12px] font-medium tracking-[-0.12px] text-[#999999]">
                  To
                </span>
                <input
                  type="email"
                  value={emailTo}
                  onChange={(event) => setEmailTo(event.target.value)}
                  placeholder="name@example.com"
                  className="h-11 rounded-[10px] border border-[#262626] bg-[#0f0f0f] px-3 text-[13px] text-white outline-none transition-colors placeholder:text-[#555555] focus:border-[#0099ff]/60"
                />
              </label>
              <label className="flex flex-col gap-1.5">
                <span className="text-[12px] font-medium tracking-[-0.12px] text-[#999999]">
                  Message
                </span>
                <textarea
                  value={emailMessage}
                  onChange={(event) => setEmailMessage(event.target.value)}
                  rows={3}
                  placeholder="Add a note for the recipient (optional)"
                  className="resize-none rounded-[10px] border border-[#262626] bg-[#0f0f0f] px-3 py-2.5 text-[13px] leading-relaxed text-white outline-none transition-colors placeholder:text-[#555555] focus:border-[#0099ff]/60"
                />
              </label>
              <p className="text-[11.5px] font-normal leading-[1.5] text-[#777777]">
                The draft includes the workspace link. Attach the downloaded
                image so the recipient has the finished result.
              </p>
              <button
                type="button"
                onClick={handleEmail}
                className="inline-flex h-11 cursor-pointer items-center justify-center gap-2 rounded-full bg-white text-[13px] font-semibold text-black transition-transform duration-150 hover:scale-[1.01] active:scale-[0.99]"
              >
                <Mail size={14} />
                Open email draft
              </button>
            </div>
          )}
        </div>

        <div
          aria-live="polite"
          className={`flex items-center gap-1.5 border-t border-[#262626] px-6 py-3 text-[12px] font-medium transition-opacity duration-150 ${
            status ? 'opacity-100' : 'opacity-0'
          }`}
        >
          <Check size={13} className="text-[#22c55e]" />
          <span className="text-[#999999]">{status || 'Ready'}</span>
        </div>
      </div>
    </div>,
    document.body
  );
}
