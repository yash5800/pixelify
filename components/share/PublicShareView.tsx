'use client';

import { useEffect, useState } from 'react';
import { Eye, Link2, Check, ExternalLink } from 'lucide-react';

interface PublicShareViewProps {
  slug: string;
  title: string;
  fileName: string;
  viewCount: number;
  expiresAt: string;
  createdAt: string;
}

function formatDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(date);
}

/**
 * The public, view-only page for a shared design.
 *
 * The image is served by /api/share/[slug]/image; this component only adds the
 * chrome, records the access once on mount and offers a copy-link action.
 */
export default function PublicShareView({
  slug,
  title,
  fileName,
  viewCount,
  expiresAt,
  createdAt,
}: PublicShareViewProps) {
  const [views, setViews] = useState(viewCount);
  const [copied, setCopied] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const timer = setTimeout(() => {
      fetch(`/api/share/${slug}/view`, { method: 'POST' })
        .then((response) => (response.ok ? response.json() : null))
        .then((data: { viewCount?: number } | null) => {
          if (!cancelled && data && typeof data.viewCount === 'number') {
            setViews(data.viewCount);
          }
        })
        .catch(() => {});
    }, 600);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [slug]);

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#090909] px-4 py-8 text-white sm:py-12">
      <div className="mx-auto flex w-full max-w-[980px] flex-col gap-5">
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div className="min-w-0">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#666666] transition-colors hover:text-[#0099ff]"
            >
              <span className="grid h-4 w-4 place-items-center rounded-[4px] bg-[#0099ff] text-[9px] font-black text-white">
                P
              </span>
              Pixelify
            </a>
            <h1 className="mt-2 truncate text-[22px] font-semibold tracking-[-0.02em] sm:text-[26px]">
              {title}
            </h1>
            <p className="mt-1 text-[12.5px] text-[#999999]">
              Shared {formatDate(createdAt)} · Available until {formatDate(expiresAt)}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex h-9 items-center gap-1.5 rounded-full border border-[#262626] bg-[#141414] px-3 text-[12px] font-medium text-[#999999]">
              <Eye size={13} /> {views} {views === 1 ? 'view' : 'views'}
            </span>
            <button
              type="button"
              onClick={copyLink}
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full bg-white px-3.5 text-[12px] font-semibold text-black transition-transform duration-150 hover:scale-[1.02] active:scale-[0.98]"
            >
              {copied ? <Check size={13} /> : <Link2 size={13} />}
              {copied ? 'Copied' : 'Copy link'}
            </button>
          </div>
        </header>

        <div className="overflow-hidden rounded-[20px] border border-[#262626] bg-[#141414] p-2 sm:p-3">
          {failed ? (
            <div className="grid min-h-[280px] place-items-center px-6 text-center">
              <div>
                <p className="text-[14px] font-medium">This design could not be loaded.</p>
                <p className="mt-1 text-[12.5px] text-[#999999]">
                  The link may have expired. Ask the sender for a fresh one.
                </p>
              </div>
            </div>
          ) : (
            // The image is the point of the page; Next/Image would need a
            // configured loader for the API route.
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={`/api/share/${slug}/image`}
              alt={title}
              onError={() => setFailed(true)}
              className="mx-auto block max-h-[75vh] w-auto max-w-full rounded-[14px] object-contain"
            />
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-3 text-[12px] text-[#777777]">
          <span className="truncate">{fileName}</span>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 text-[12px] font-medium text-[#999999] transition-colors hover:text-white"
          >
            Make your own with Pixelify <ExternalLink size={12} />
          </a>
        </footer>
      </div>
    </main>
  );
}
