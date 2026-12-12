'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Plus } from 'lucide-react';

/* ============================================================
   FACE ENHANCER FAQ
   Reuses the shared uc-faq system from the Upscaler and
   Background Remover pages, with questions specific to face
   restoration. Reveals once at 8% visibility.
   ============================================================ */

interface FaqItem {
  q: string;
  a: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'How does the face enhancer work?',
    a: 'A small detector finds every face in the frame and maps five landmarks. Each face is aligned, restored by Visage, then blended back into the original image, so the crop, the framing and the background stay exactly as you shot them.',
  },
  {
    q: 'What do the three modes do?',
    a: 'Auto detects and aligns faces by itself. Manual lets you draw a padded box around each face for tiny, stylized or partly hidden faces. Full frame tiles the whole photograph for group shots and detail outside the faces.',
  },
  {
    q: 'Is my photo uploaded to a server?',
    a: 'Never. Both models run in this browser tab through WebGPU, with a WebAssembly fallback. The 162 MB Visage model downloads once and stays cached; your photograph is processed on your own device.',
  },
  {
    q: "Will it change the person's face?",
    a: 'Visage restores texture and edge detail rather than redrawing features, and the alignment step keeps eyes, nose and mouth in place. Very small or motion-blurred faces can come back smoother than a real photograph would look.',
  },
  {
    q: 'Do I need an account or credits?',
    a: 'No sign-up, no email and no credits. Open the page and restore as many photographs as you like. There is no watermark and no daily limit.',
  },
  {
    q: 'How many faces can it handle at once?',
    a: 'Every face the detector can find in the frame. Group photographs take longer because each face is aligned and restored separately, and manual mode restores exactly the boxes you drew.',
  },
  {
    q: 'What formats and sizes are supported?',
    a: 'JPG, PNG, WebP or AVIF up to 25 MB. Images are processed at up to 3,072 pixels on the longest side and exported as PNG, WebP or JPG at that resolution.',
  },
  {
    q: 'Why is the first enhancement slower?',
    a: 'The detector is ready almost immediately, while the Visage weights download and compile the first time you run it. After that they stay cached in your browser, so later runs start at once.',
  },
];

export default function FaceEnhancerFaq() {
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
      aria-labelledby="pxface-faq-title"
    >
      <script
        type="application/ld+json"
        id="faq-jsonld-face-enhancer"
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
            id="pxface-faq-title"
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
