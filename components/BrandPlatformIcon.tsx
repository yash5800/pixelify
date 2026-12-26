'use client';

import { useId } from 'react';
import { FileImage, FileText, MonitorPlay, Printer } from 'lucide-react';
import type { StudioFormatPlatform } from '@/lib/studioFormats';

const BRAND_LOGOS: Partial<Record<StudioFormatPlatform, { viewBox: string; body: string }>> = {
  youtube: {
    viewBox: '0 0 256 180',
    body: '<path fill="red" d="M250.346 28.075A32.18 32.18 0 0 0 227.69 5.418C207.824 0 127.87 0 127.87 0S47.912.164 28.046 5.582A32.18 32.18 0 0 0 5.39 28.24c-6.009 35.298-8.34 89.084.165 122.97a32.18 32.18 0 0 0 22.656 22.657c19.866 5.418 99.822 5.418 99.822 5.418s79.955 0 99.82-5.418a32.18 32.18 0 0 0 22.657-22.657c6.338-35.348 8.291-89.1-.164-123.134"/><path fill="#fff" d="m102.421 128.06l66.328-38.418l-66.328-38.418z"/>',
  },
  facebook: {
    viewBox: '0 0 256 256',
    body: '<path fill="#1877f2" d="M256 128C256 57.308 198.692 0 128 0S0 57.308 0 128c0 63.888 46.808 116.843 108 126.445V165H75.5v-37H108V99.8c0-32.08 19.11-49.8 48.348-49.8C170.352 50 185 52.5 185 52.5V84h-16.14C152.959 84 148 93.867 148 103.99V128h35.5l-5.675 37H148v89.445c61.192-9.602 108-62.556 108-126.445"/><path fill="#fff" d="m177.825 165l5.675-37H148v-24.01C148 93.866 152.959 84 168.86 84H185V52.5S170.352 50 156.347 50C127.11 50 108 67.72 108 99.8V128H75.5v37H108v89.445A129 129 0 0 0 128 256a129 129 0 0 0 20-1.555V165z"/>',
  },
  whatsapp: {
    viewBox: '0 0 256 258',
    body: '<defs><linearGradient id="__WA_G1__" x1="50%" x2="50%" y1="100%" y2="0%"><stop offset="0%" stop-color="#1faf38"/><stop offset="100%" stop-color="#60d669"/></linearGradient><linearGradient id="__WA_G2__" x1="50%" x2="50%" y1="100%" y2="0%"><stop offset="0%" stop-color="#f9f9f9"/><stop offset="100%" stop-color="#fff"/></linearGradient></defs><path fill="url(#__WA_G1__)" d="M5.463 127.456c-.006 21.677 5.658 42.843 16.428 61.499L4.433 252.697l65.232-17.104a123 123 0 0 0 58.8 14.97h.054c67.815 0 123.018-55.183 123.047-123.01c.013-32.867-12.775-63.773-36.009-87.025c-23.23-23.25-54.125-36.061-87.043-36.076c-67.823 0-123.022 55.18-123.05 123.004"/><path fill="url(#__WA_G2__)" d="M1.07 127.416c-.007 22.457 5.86 44.38 17.014 63.704L0 257.147l67.571-17.717c18.618 10.151 39.58 15.503 60.91 15.511h.055c70.248 0 127.434-57.168 127.464-127.423c.012-34.048-13.236-66.065-37.3-90.15C194.633 13.286 162.633.014 128.536 0C58.276 0 1.099 57.16 1.071 127.416m40.24 60.376l-2.523-4.005c-10.606-16.864-16.204-36.352-16.196-56.363C22.614 69.029 70.138 21.52 128.576 21.52c28.3.012 54.896 11.044 74.9 31.06c20.003 20.018 31.01 46.628 31.003 74.93c-.026 58.395-47.551 105.91-105.943 105.91h-.042c-19.013-.01-37.66-5.116-53.922-14.765l-3.87-2.295l-40.098 10.513z"/><path fill="#fff" d="M96.678 74.148c-2.386-5.303-4.897-5.41-7.166-5.503c-1.858-.08-3.982-.074-6.104-.074c-2.124 0-5.575.799-8.492 3.984c-2.92 3.188-11.148 10.892-11.148 26.561s11.413 30.813 13.004 32.94c1.593 2.123 22.033 35.307 54.405 48.073c26.904 10.609 32.379 8.499 38.218 7.967c5.84-.53 18.844-7.702 21.497-15.139c2.655-7.436 2.655-13.81 1.859-15.142c-.796-1.327-2.92-2.124-6.105-3.716s-18.844-9.298-21.763-10.361c-2.92-1.062-5.043-1.592-7.167 1.597c-2.124 3.184-8.223 10.356-10.082 12.48c-1.857 2.129-3.716 2.394-6.9.801c-3.187-1.598-13.444-4.957-25.613-15.806c-9.468-8.442-15.86-18.867-17.718-22.056c-1.858-3.184-.199-4.91 1.398-6.497c1.431-1.427 3.186-3.719 4.78-5.578c1.588-1.86 2.118-3.187 3.18-5.311c1.063-2.126.531-3.986-.264-5.579c-.798-1.593-6.987-17.343-9.819-23.64"/>',
  },
  x: {
    viewBox: '0 0 251 256',
    body: '<path fill="currentColor" d="M149.079 108.399L242.33 0h-22.098l-80.97 94.12L74.59 0H0l97.796 142.328L0 256h22.1l85.507-99.395L175.905 256h74.59L149.073 108.399zM118.81 143.58l-9.909-14.172l-78.84-112.773h33.943l63.625 91.011l9.909 14.173l82.705 118.3H186.3l-67.49-96.533z"/>',
  },
  pinterest: {
    viewBox: '0 0 256 256',
    body: '<path fill="#cb1f27" d="M0 128.002c0 52.414 31.518 97.442 76.619 117.239c-.36-8.938-.064-19.668 2.228-29.393c2.461-10.391 16.47-69.748 16.47-69.748s-4.089-8.173-4.089-20.252c0-18.969 10.994-33.136 24.686-33.136c11.643 0 17.268 8.745 17.268 19.217c0 11.704-7.465 29.211-11.304 45.426c-3.207 13.578 6.808 24.653 20.203 24.653c24.252 0 40.586-31.149 40.586-68.055c0-28.054-18.895-49.052-53.262-49.052c-38.828 0-63.017 28.956-63.017 61.3c0 11.152 3.288 19.016 8.438 25.106c2.368 2.797 2.697 3.922 1.84 7.134c-.614 2.355-2.024 8.025-2.608 10.272c-.852 3.242-3.479 4.401-6.409 3.204c-17.884-7.301-26.213-26.886-26.213-48.902c0-36.361 30.666-79.961 91.482-79.961c48.87 0 81.035 35.364 81.035 73.325c0 50.213-27.916 87.726-69.066 87.726c-13.819 0-26.818-7.47-31.271-15.955c0 0-7.431 29.492-9.005 35.187c-2.714 9.869-8.026 19.733-12.883 27.421a127.9 127.9 0 0 0 36.277 5.249c70.684 0 127.996-57.309 127.996-128.005C256.001 57.309 198.689 0 128.005 0C57.314 0 0 57.309 0 128.002"/>',
  },
  linkedin: {
    viewBox: '0 0 256 256',
    body: '<path fill="#0a66c2" d="M218.123 218.127h-37.931v-59.403c0-14.165-.253-32.4-19.728-32.4c-19.756 0-22.779 15.434-22.779 31.369v60.43h-37.93V95.967h36.413v16.694h.51a39.91 39.91 0 0 1 35.928-19.733c38.445 0 45.533 25.288 45.533 58.186zM56.955 79.27c-12.157.002-22.014-9.852-22.016-22.009s9.851-22.014 22.008-22.016c12.157-.003 22.014 9.851 22.016 22.008A22.013 22.013 0 0 1 56.955 79.27m18.966 138.858H37.95V95.967h37.97zM237.033.018H18.89C8.58-.098.125 8.161-.001 18.471v219.053c.122 10.315 8.576 18.582 18.89 18.474h218.144c10.336.128 18.823-8.139 18.966-18.474V18.454c-.147-10.33-8.635-18.588-18.966-18.453"/>',
  },
};

export interface BrandPlatformIconProps {
  platform: StudioFormatPlatform | string;
  size?: number;
  className?: string;
}

/**
 * Full-color offline platform icon sourced from @iconify-json/logos
 * (plus full-color gradient Instagram badge and crisp doc/media icons).
 * Zero network fetches; gradient IDs are scoped per instance via useId().
 */
export default function BrandPlatformIcon({
  platform,
  size = 20,
  className = '',
}: BrandPlatformIconProps) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  if (platform === 'instagram') {
    const gradId = `ig-grad-${uid}`;
    const glowId = `ig-glow-${uid}`;
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden="true"
        className={`shrink-0 ${className}`}
      >
        <defs>
          <radialGradient id={gradId} cx="30%" cy="107%" r="150%">
            <stop offset="0%" stopColor="#fdf497" />
            <stop offset="5%" stopColor="#fdf497" />
            <stop offset="45%" stopColor="#fd5949" />
            <stop offset="60%" stopColor="#d6249f" />
            <stop offset="90%" stopColor="#285AEB" />
          </radialGradient>
          <radialGradient id={glowId} cx="0%" cy="100%" r="95%">
            <stop offset="0%" stopColor="#ffdd55" stopOpacity="0.65" />
            <stop offset="55%" stopColor="#ff543e" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="24" height="24" rx="6.5" fill={`url(#${gradId})`} />
        <rect width="24" height="24" rx="6.5" fill={`url(#${glowId})`} />
        <rect x="4.6" y="4.6" width="14.8" height="14.8" rx="4.2" stroke="#ffffff" strokeWidth="1.7" />
        <circle cx="12" cy="12" r="3.5" stroke="#ffffff" strokeWidth="1.7" />
        <circle cx="16.4" cy="7.6" r="1.05" fill="#ffffff" />
      </svg>
    );
  }

  const brand = BRAND_LOGOS[platform as StudioFormatPlatform];
  if (brand) {
    const scopedBody =
      platform === 'whatsapp'
        ? brand.body
            .replace(/__WA_G1__/g, `wa-g1-${uid}`)
            .replace(/__WA_G2__/g, `wa-g2-${uid}`)
        : brand.body;

    return (
      <svg
        width={size}
        height={size}
        viewBox={brand.viewBox}
        aria-hidden="true"
        className={`shrink-0 ${platform === 'x' ? 'text-white' : ''} ${className}`}
        dangerouslySetInnerHTML={{ __html: scopedBody }}
      />
    );
  }

  const iconSize = Math.max(11, Math.round(size * 0.68));
  if (platform === 'presentation') {
    return (
      <span
        className={`inline-grid shrink-0 place-items-center rounded-[6px] bg-gradient-to-br from-[#f97316] to-[#ec4899] text-white ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <MonitorPlay size={iconSize} strokeWidth={2} />
      </span>
    );
  }
  if (platform === 'docs') {
    return (
      <span
        className={`inline-grid shrink-0 place-items-center rounded-[6px] bg-gradient-to-br from-[#5b4bff] to-[#06b6d4] text-white ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <FileText size={iconSize} strokeWidth={2} />
      </span>
    );
  }
  if (platform === 'resume') {
    return (
      <span
        className={`inline-grid shrink-0 place-items-center rounded-[6px] bg-gradient-to-br from-[#0ea5e9] to-[#2563eb] text-white ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <FileText size={iconSize} strokeWidth={2} />
      </span>
    );
  }
  if (platform === 'print') {
    return (
      <span
        className={`inline-grid shrink-0 place-items-center rounded-[6px] bg-gradient-to-br from-[#d946ef] to-[#f43f5e] text-white ${className}`}
        style={{ width: size, height: size }}
        aria-hidden="true"
      >
        <Printer size={iconSize} strokeWidth={2} />
      </span>
    );
  }
  return (
    <span
      className={`inline-grid shrink-0 place-items-center rounded-[6px] bg-gradient-to-br from-[#0099ff] to-[#6a4cf5] text-white ${className}`}
      style={{ width: size, height: size }}
      aria-hidden="true"
    >
      <FileImage size={iconSize} strokeWidth={2} />
    </span>
  );
}

/**
 * Clean blue-to-cyan gradient A4 Document tile matching the reference design.
 */
export function DocumentA4Tile({ className = '' }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `doc-a4-grad-${uid}`;
  return (
    <svg
      width="68"
      height="86"
      viewBox="0 0 64 82"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#5b2eff" />
          <stop offset="55%" stopColor="#1d78ff" />
          <stop offset="100%" stopColor="#00d4ff" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="78" rx="10" fill={`url(#${gradId})`} stroke="#ffffff" strokeWidth="3" />
      <text
        x="52"
        y="68"
        textAnchor="end"
        fill="#ffffff"
        fontSize="19"
        fontWeight="700"
        fontFamily="ui-sans-serif, system-ui, -apple-system, sans-serif"
        letterSpacing="-0.5"
      >
        A4
      </text>
    </svg>
  );
}

/**
 * Clean white-card Resume (A4 Portrait) tile with purple-to-cyan profile
 * skeleton lines matching the reference design.
 */
export function ResumeA4Tile({ className = '' }: { className?: string }) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const gradId = `res-a4-grad-${uid}`;
  return (
    <svg
      width="68"
      height="86"
      viewBox="0 0 64 82"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="64" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#6d28ff" />
          <stop offset="55%" stopColor="#2563eb" />
          <stop offset="100%" stopColor="#06d6f5" />
        </linearGradient>
      </defs>
      <rect x="2" y="2" width="60" height="78" rx="10" fill="#ffffff" stroke="#e5e7eb" strokeWidth="2" />
      <circle cx="19" cy="19" r="7" fill={`url(#${gradId})`} />
      <circle cx="19" cy="17" r="2.3" fill="#ffffff" />
      <path d="M14.2 24c.9-2.2 2.7-3.4 4.8-3.4s3.9 1.2 4.8 3.4" stroke="#ffffff" strokeWidth="1.5" strokeLinecap="round" />
      <rect x="30" y="16.5" width="23" height="5" rx="2.5" fill={`url(#${gradId})`} />
      <line x1="16" y1="34" x2="16" y2="66" stroke={`url(#${gradId})`} strokeWidth="2" strokeLinecap="round" />
      {[34, 44, 54, 64].map((y) => (
        <g key={y}>
          <circle cx="16" cy={y} r="3" fill={`url(#${gradId})`} />
          <rect x="24" y={y - 2.2} width="28" height="4.4" rx="2.2" fill={`url(#${gradId})`} />
        </g>
      ))}
    </svg>
  );
}
