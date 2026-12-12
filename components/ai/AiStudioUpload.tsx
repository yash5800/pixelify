'use client';

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
  type ReactNode,
} from 'react';
import '@/styles/ai-studio-upload.css';

export interface StudioShot {
  src: string;
  alt: string;
  label: string;
  badge: string;
  /** Dashed selection ring over the subject. */
  ring?: boolean;
  /** Success check in the corner. */
  check?: boolean;
}

export interface StudioSample {
  src: string;
  name: string;
  alt?: string;
}

interface AiStudioUploadProps {
  title: ReactNode;
  lede: string;
  leftShot: StudioShot;
  rightShot: StudioShot;
  samples?: StudioSample[];
  onFile: (file: File) => void;
  onFiles?: (files: FileList | File[]) => void;
  multiple?: boolean;
  accept?: string;
  isLoading: boolean;
  maxSizeMB?: number;
  trust?: string[];
  formatsLabel?: string;
  loadingLabel?: string;
  /** Hide the centered headline block when a dedicated hero sits above. */
  showIntro?: boolean;
}

function fileFromUrl(url: string, name: string): Promise<File> {
  return fetch(url)
    .then((response) => {
      if (!response.ok) throw new Error(`Sample request failed (${response.status})`);
      return response.blob();
    })
    .then(
      (blob) =>
        new File([blob], name, {
          type: blob.type || 'image/jpeg',
        })
    );
}

function scrollToTry() {
  const target = document.getElementById('try');
  if (!target) return;
  target.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const UploadIcon = () => (
  <svg viewBox="0 0 256 256" aria-hidden="true">
    <path d="M224,144v64a8,8,0,0,1-8,8H40a8,8,0,0,1-8-8V144a8,8,0,0,1,16,0v56H208V144a8,8,0,0,1,16,0ZM93.66,77.66,120,51.31V144a8,8,0,0,0,16,0V51.31l26.34,26.35a8,8,0,0,0,11.32-11.32l-40-40a8,8,0,0,0-11.32,0l-40,40A8,8,0,0,0,93.66,77.66Z" />
  </svg>
);

const ImageIcon = () => (
  <svg viewBox="0 0 256 256" aria-hidden="true">
    <path d="M208,32H48A16,16,0,0,0,32,48V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V48A16,16,0,0,0,208,32ZM48,48H208v77.38l-24.69-24.7a16,16,0,0,0-22.62,0L53.37,208H48ZM208,208H76l96-96,36,36v60ZM96,120A24,24,0,1,0,72,96,24,24,0,0,0,96,120Zm0-32a8,8,0,1,1-8,8A8,8,0,0,1,96,88Z" />
  </svg>
);

const CheckIcon = () => (
  <svg viewBox="0 0 256 256" aria-hidden="true">
    <path d="M229.66,77.66l-128,128a8,8,0,0,1-11.32,0l-56-56a8,8,0,0,1,11.32-11.32L96,188.69,218.34,66.34a8,8,0,0,1,11.32,11.32Z" />
  </svg>
);

const LockIcon = () => (
  <svg viewBox="0 0 256 256" aria-hidden="true">
    <path d="M208,80H176V56a48,48,0,0,0-96,0V80H48A16,16,0,0,0,32,96V208a16,16,0,0,0,16,16H208a16,16,0,0,0,16-16V96A16,16,0,0,0,208,80ZM96,56a32,32,0,0,1,64,0V80H96ZM208,208H48V96H208V208Z" />
  </svg>
);

const ArrowUpRight = () => (
  <svg viewBox="0 0 256 256" aria-hidden="true">
    <path d="M200,64V168a8,8,0,0,1-16,0V83.31L69.66,197.66a8,8,0,0,1-11.32-11.32L172.69,72H88a8,8,0,0,1,0-16H192A8,8,0,0,1,200,64Z" />
  </svg>
);

/* ============================================================
   AI STUDIO UPLOAD
   Scoped upload hero for Object Remover, Face Enhancer and
   Photo Colorizer. Mirrors the object-remover concept: centered
   display headline, tilted proof cards, dark drop panel, sample
   thumbnails and a local-processing trust row.

   The shared components/UploadArea.tsx is intentionally left
   untouched. This is a separate surface for the three AI pages.
   ============================================================ */
export default function AiStudioUpload({
  title,
  lede,
  leftShot,
  rightShot,
  samples = [],
  onFile,
  onFiles,
  multiple = false,
  accept = 'image/png,image/jpeg,image/webp,image/avif',
  isLoading,
  maxSizeMB = 25,
  trust = ['Runs locally', 'Full resolution', 'Free to try'],
  formatsLabel = 'JPG, PNG, WebP or AVIF',
  loadingLabel = 'Preparing your photo',
  showIntro = true,
}: AiStudioUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [sampleBusy, setSampleBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const deliver = useCallback(
    (files: FileList | File[]) => {
      if (onFiles) onFiles(files);
      else {
        const first = Array.from(files)[0];
        if (first) onFile(first);
      }
    },
    [onFile, onFiles]
  );

  /* Clipboard paste: same contract as the shared UploadArea. */
  useEffect(() => {
    const handlePaste = (event: ClipboardEvent) => {
      const files = event.clipboardData?.files;
      if (!files || files.length === 0 || isLoading) return;
      const images = Array.from(files).filter((file) => file.type.startsWith('image/'));
      if (images.length === 0) return;
      deliver(images.slice(0, multiple ? images.length : 1));
    };

    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [deliver, isLoading, multiple]);

  const openPicker = () => {
    if (!isLoading) inputRef.current?.click();
  };

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const files = event.target.files;
    if (files && files.length > 0) deliver(files);
    event.target.value = '';
  };

  const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    if (!isLoading) setDragging(true);
  };

  const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
  };

  const handleDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    event.stopPropagation();
    setDragging(false);
    if (isLoading) return;
    const files = event.dataTransfer.files;
    if (!files || files.length === 0) return;
    const images = Array.from(files).filter((file) => file.type.startsWith('image/'));
    if (images.length === 0) return;
    deliver(multiple ? images : images.slice(0, 1));
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      openPicker();
    }
  };

  const handleSample = async (sample: StudioSample) => {
    if (isLoading || sampleBusy) return;
    setError(null);
    setSampleBusy(sample.src);
    try {
      const fileName = sample.src.split('/').pop() || 'sample.jpg';
      const file = await fileFromUrl(sample.src, fileName);
      deliver([file]);
    } catch {
      setError('That sample could not be loaded. Choose a photo from your device instead.');
    } finally {
      setSampleBusy(null);
    }
  };

  return (
    <section
      className={`pxup${showIntro ? '' : ' pxup--no-intro'}`}
      aria-labelledby={showIntro ? 'pxup-title' : undefined}
      aria-label={showIntro ? undefined : 'Upload a portrait'}
    >
      <div className="pxup-frame">
        {showIntro && (
          <header className="pxup-intro">
            <h1 className="pxup-title" id="pxup-title">
              {title}
              {!isLoading && <i className="pxup-cursor" aria-hidden="true" />}
            </h1>
            <p className="pxup-sub">{lede}</p>
          </header>
        )}

        <div className="pxup-stage">
          <figure className="pxup-shot pxup-shot--left">
            <div className="pxup-shot-media">
              <img src={leftShot.src} alt={leftShot.alt} draggable={false} />
              {leftShot.ring && <span className="pxup-ring" aria-hidden="true" />}
              {leftShot.check && (
                <span className="pxup-check" aria-hidden="true">
                  <CheckIcon />
                </span>
              )}
            </div>
            <figcaption>
              <span>{leftShot.label}</span>
              <span className="pxup-badge pxup-badge--dot">{leftShot.badge}</span>
            </figcaption>
          </figure>

          <div className="pxup-panel" id="try">
            <div
              className={`pxup-drop${dragging ? ' is-over' : ''}${isLoading ? ' is-loading' : ''}`}
              role="button"
              tabIndex={isLoading ? -1 : 0}
              aria-label="Upload an image"
              aria-disabled={isLoading}
              aria-busy={isLoading}
              onClick={openPicker}
              onKeyDown={handleKeyDown}
              onDrop={handleDrop}
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
            >
              <input
                ref={inputRef}
                type="file"
                accept={accept}
                multiple={multiple}
                onChange={handleChange}
                className="pxup-file"
                aria-hidden="true"
                tabIndex={-1}
              />
              <div className="pxup-drop-content">
                <div className="pxup-drop-icon">
                  {isLoading ? <span className="pxup-spinner" aria-hidden="true" /> : <ImageIcon />}
                </div>
                <h2 className="pxup-drop-title">
                  {isLoading ? loadingLabel : 'Drop a photo to start'}
                </h2>
                <p className="pxup-drop-sub">
                  {isLoading ? 'Keeping everything on this device.' : `${formatsLabel} · up to ${maxSizeMB} MB`}
                </p>
                <button
                  className="pxup-btn pxup-btn--primary"
                  type="button"
                  disabled={isLoading}
                  onClick={(event) => {
                    event.stopPropagation();
                    openPicker();
                  }}
                >
                  {isLoading ? 'Working…' : 'Choose photo'}
                  <UploadIcon />
                </button>
                <button className="pxup-paste-link" type="button" disabled={isLoading} onClick={scrollToTry}>
                  or press <kbd>Ctrl</kbd> + <kbd>V</kbd> to paste
                </button>
              </div>
            </div>

            {samples.length > 0 && (
              <div className="pxup-sample-row">
                <span className="pxup-sample-label">Or try a sample</span>
                <div className="pxup-thumbs" role="list" aria-label="Sample photos">
                  {samples.map((sample) => (
                    <button
                      key={sample.src}
                      className={`pxup-thumb${sampleBusy === sample.src ? ' is-busy' : ''}`}
                      type="button"
                      role="listitem"
                      aria-label={`Try the ${sample.name} sample`}
                      aria-busy={sampleBusy === sample.src}
                      disabled={isLoading || Boolean(sampleBusy)}
                      onClick={() => void handleSample(sample)}
                    >
                      <img src={sample.src} alt="" loading="lazy" draggable={false} />
                    </button>
                  ))}
                </div>
                <span className="pxup-sample-note">
                  <LockIcon /> No cloud upload. Ever.
                </span>
              </div>
            )}

            {error && (
              <p className="pxup-error" role="alert">
                {error}
              </p>
            )}
          </div>

          <figure className="pxup-shot pxup-shot--right">
            <div className="pxup-shot-media">
              <img src={rightShot.src} alt={rightShot.alt} draggable={false} />
              {rightShot.ring && <span className="pxup-ring" aria-hidden="true" />}
              {rightShot.check && (
                <span className="pxup-check" aria-hidden="true">
                  <CheckIcon />
                </span>
              )}
            </div>
            <figcaption>
              <span>{rightShot.label}</span>
              <span className="pxup-badge">
                <CheckIcon /> {rightShot.badge}
              </span>
            </figcaption>
          </figure>
        </div>

        <ul className="pxup-trust">
          {trust.map((item) => (
            <li key={item}>
              <CheckIcon /> {item}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/** Small shared helper for landing CTAs that return to the uploader. */
export function TryCta({
  children,
  className = '',
}: {
  children?: ReactNode;
  className?: string;
}) {
  return (
    <button
      type="button"
      className={`pxup-btn pxup-btn--primary ${className}`.trim()}
      onClick={scrollToTry}
    >
      {children ?? 'Try it free'}
      <ArrowUpRight />
    </button>
  );
}
