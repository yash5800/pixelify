'use client';

import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { Plus } from 'lucide-react';

/* ============================================================
   OBJECT REMOVER FAQ
   Reuses the shared uc-faq system from the Upscaler and
   Background Remover pages, with questions specific to object
   removal. Reveals once at 8% visibility.
   ============================================================ */

interface FaqItem {
  q: string;
  a: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    q: 'How do I remove an object from a photo?',
    a: 'Drop a photo into the uploader, then brush over the object you want gone. Cover a little of the surrounding area so the repair blends cleanly, then press Remove object. Eren Model rebuilds the surface underneath in one pass.',
  },
  {
    q: 'Is my photo uploaded to a server?',
    a: 'No. Eren Model runs inside your browser using WebGPU, with a WebAssembly fallback. Your image is processed on your own device and never sent to a cloud server.',
  },
  {
    q: 'What kinds of objects can I remove?',
    a: 'Anything you can paint over: people, photobombers, cars, furniture, signs, logos, cables, or clutter. The model reconstructs the texture, lighting and geometry around the painted area.',
  },
  {
    q: 'Will the repaired area look real?',
    a: 'Eren is built to rebuild the surface behind an object rather than blur it away. Walls, skies, grass, asphalt and fabric usually come back cleanly; very busy backgrounds or partially hidden subjects may need a second pass with a tighter brush.',
  },
  {
    q: 'Do I need an account or credits?',
    a: 'No sign-up, no credits and no watermark. Open the page and remove as many objects as you like, free of charge.',
  },
  {
    q: 'What formats and resolution are supported?',
    a: 'Upload JPG, PNG, WebP or AVIF up to 25 MB. The page processes images at up to 3,072 pixels on the longest side and exports PNG, WebP or JPG at that resolution.',
  },
  {
    q: 'Does it work on my phone?',
    a: 'Yes. Any modern browser with WebGPU gets hardware acceleration, and other devices fall back to WebAssembly automatically. Large photos will take longer on a phone than on a desktop GPU.',
  },
  {
    q: 'Why is the first removal slower?',
    a: 'The Eren model weights download and compile on first use, then stay cached in your browser. After that, removals start almost immediately and run without another download.',
  },
];

export default function ObjectRemoverFaq() {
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
    <section className="uc-faq" ref={rootRef} aria-labelledby="pxobj-faq-title">
      <script
        type="application/ld+json"
        id="faq-jsonld-object-remover"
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
            id="pxobj-faq-title"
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
