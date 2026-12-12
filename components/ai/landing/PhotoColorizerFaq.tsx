'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Plus } from 'lucide-react';

/* ============================================================
   PHOTO COLORIZER FAQ
   Reuses the shared uc-faq system from the Upscaler and
   Background Remover pages, with questions specific to
   colorization. Reveals once at 8% visibility.
   ============================================================ */

interface FaqItem {
  q: string;
  a: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'How does the photo colorizer actually work?',
    a: 'Model Mjolnir reads the luminance of your photograph: light, shadow, texture and edges. From those cues it predicts a plausible color for each region. It only adds chroma, so the original grain, contrast and detail stay exactly where they were.',
  },
  {
    q: 'Is my photo uploaded to a server?',
    a: 'Never. Model Mjolnir runs inside this browser tab through WebGPU, with a WebAssembly fallback on devices without a usable GPU. The 110 MB model downloads once, then every colorization happens on your own hardware.',
  },
  {
    q: 'What kinds of photographs work best?',
    a: 'Prints, film scans, press photos and postcards. Keep the frame edges in shot and bring as much tone as you have: faded, low-contrast scans still colorize, but flat shadows give the model less to read.',
  },
  {
    q: 'Can it get the colors wrong?',
    a: 'Sometimes. A black-and-white frame holds no color information, so every hue is a prediction. Grass, sky and skin are the usual guesses: warm haze is read as evening light, and a swan stays neutral on dark water.',
  },
  {
    q: 'Can I correct the result?',
    a: 'Yes. Strength controls how much chroma is laid over the original, and Brightness, Contrast and Saturation fine-tune the output. Faces are kept deliberately low-saturation, so warm the whole frame rather than pushing strength to the top.',
  },
  {
    q: 'What formats and sizes are supported?',
    a: 'JPG, PNG, WebP or AVIF up to 25 MB. Photographs are processed at up to 2,560 pixels on the longest side and exported as PNG, WebP or JPG with your adjustments applied. PNG keeps the grain, and JPG and WebP stay small.',
  },
  {
    q: 'Does it work on my phone?',
    a: 'Yes, in any modern browser. Devices without WebGPU fall back to WebAssembly automatically, so a phone still colorizes, just more slowly than a desktop GPU.',
  },
  {
    q: 'Why is the first colorization slower?',
    a: 'The model weights download and compile on first use, then stay cached in your browser. After that, runs start almost immediately and need no connection.',
  },
];

export default function PhotoColorizerFaq() {
  const rootRef = useRef<HTMLElement>(null);
  const [openIdx, setOpenIdx] = useState<number | null>(0);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            root.classList.add('pb-in');
            io.disconnect();
          }
        });
      },
      { threshold: 0.08 }
    );
    io.observe(root);
    return () => io.disconnect();
  }, []);

  return (
    <section
      className="uc-faq"
      ref={rootRef}
      aria-labelledby="pxc-faq-title"
    >
      <script
        type="application/ld+json"
        id="faq-jsonld-photo-colorizer"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'FAQPage',
            mainEntity: FAQ_ITEMS.map((item) => ({
              '@type': 'Question',
              name: item.q,
              acceptedAnswer: { '@type': 'Answer', text: item.a },
            })),
          }),
        }}
      />

      <div className="uc-faq-inner">
        <header className="uc-faq-head">
          <h2
            className="uc-faq-title pb-reveal"
            id="pxc-faq-title"
            style={{ '--rv-i': 1 } as CSSProperties}
          >
            <span className="text-white">Frequently</span>{' '}
            <span className="text-[#999999]">Asked</span>{' '}
            <span className="text-white">Questions</span>
          </h2>
        </header>

        <div className="uc-faq-list">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIdx === idx;
            return (
              <article
                key={item.q}
                className={`uc-faq-item pb-reveal ${isOpen ? 'is-open' : ''}`}
                style={{ '--rv-i': idx + 2 } as CSSProperties}
              >
                <button
                  type="button"
                  className="uc-faq-q"
                  aria-expanded={isOpen}
                  onClick={() => setOpenIdx(isOpen ? null : idx)}
                >
                  <span className="uc-faq-qtext">{item.q}</span>
                  <span className="uc-faq-plus" aria-hidden="true">
                    <Plus size={16} strokeWidth={2.4} />
                  </span>
                </button>
                <div className="uc-faq-a" role="region">
                  <div className="uc-faq-a-inner">
                    <p>{item.a}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
