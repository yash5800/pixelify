/**
 * Comparison and alternatives pages (AEO fix 03).
 *
 * Competitor facts were checked on their own sites on 24 Dec 2026:
 * - Upscayl: upscayl.org (free & open source desktop for Linux/macOS/Windows,
 *   upscaling up to 16x, batch; Upscayl Cloud is a separate paid service)
 * - Photoroom: photoroom.com/pricing (paid Pro/Max/Ultra plans with AI credit
 *   and export limits, free trial)
 * - Topaz: topazlabs.com/pricing (Topaz for Web - Image $19/mo or $199/yr;
 *   Topaz Photo $39/mo; Topaz Studio $499/yr or $69/mo)
 * - remove.bg: standalone site now sends visitors to Canva (checked 24 Dec 2026)
 *
 * Pixelify facts come from /products/, /docs/ and lib/aiTools.ts. Do not add
 * competitor prices or limits here without re-checking the source pages.
 */

export interface ComparisonTable {
  headers: string[];
  rows: string[][];
}

export interface ComparisonPageData {
  slug: string;
  path: string;
  eyebrow: string;
  /** H1 shown on the page */
  title: string;
  /** PageShell header description (also the lede) */
  description: string;
  documentTitle: string;
  metaDescription: string;
  intro: string[];
  sourceNote?: string;
  table?: ComparisonTable;
  whoPicks: { heading: string; text: string }[];
  faq: { q: string; a: string }[];
  related: { label: string; href: string }[];
}

/** Inline link syntax inside copy strings: [[label|/href/]] */
export const COMPARISON_PAGES: Record<string, ComparisonPageData> = {
  'remove-bg-alternatives': {
    slug: 'remove-bg-alternatives',
    path: '/alternatives/remove-bg/',
    eyebrow: 'Alternatives',
    title: 'Free Remove.bg alternatives that don\u2019t upload your photos',
    description:
      'remove.bg\u2019s standalone site now sends visitors to Canva. If you want a free background remover that does not upload your photos, use a browser tool that processes the image on your device. Pixelify\u2019s Background Remover is free, unlimited, needs no account and adds no watermark; it runs entirely in your browser.',
    documentTitle: 'Free Remove.bg alternatives that don\u2019t upload your photos | Pixelify.me',
    metaDescription:
      'Free Remove.bg alternatives that run in your browser: no upload, no account, no watermark, unlimited use. Compare Pixelify with Canva\u2019s remover and manual masking tools.',
    intro: [
      'If you want a free background remover that does not upload your photos, use a browser tool that processes the image on your device. Pixelify\u2019s [[Background Remover|/bg_remove/]] is free, unlimited, needs no account and adds no watermark; it runs entirely in your browser.',
      'remove.bg used to be the default one-click background remover. Its standalone site now sends visitors to Canva, where the remover lives inside a design editor. That works well if you already design in Canva, but it means your photo is processed by an online service and tied to an account.',
    ],
    sourceNote:
      'Checked 24 Dec 2026: remove.bg\u2019s site redirects to Canva; Photoroom pricing at photoroom.com/pricing. Pixelify limits are from its docs.',
    table: {
      headers: ['Tool', 'Price', 'Upload or on-device', 'Account', 'Watermark'],
      rows: [
        ['Pixelify Background Remover', 'Free, unlimited', 'On-device (browser)', 'No', 'No'],
        ['Canva (remove.bg successor)', 'Free tier available in Canva; check canva.com for current limits', 'Cloud service', 'Yes (Canva account)', 'Check Canva\u2019s current terms'],
        ['Photoroom', 'Paid plans with credit/export limits; free trial', 'Cloud service', 'Yes', 'Check Photoroom\u2019s current terms'],
      ],
    },
    whoPicks: [
      {
        heading: 'Who should pick Pixelify',
        text: 'Pick Pixelify if you want private, unlimited cutouts with no account and no watermark: product photos, portraits and family pictures processed on your device. Input up to 20 MB per the docs; hair, fur and transparent edges are the hardest cases for any automatic remover.',
      },
      {
        heading: 'Who should pick Canva',
        text: 'Pick Canva if you already lay out designs there and want the cutout inside the same editor, accepting cloud processing and a Canva account.',
      },
      {
        heading: 'Who should pick a manual editor',
        text: 'Pick a full editor such as Photopea or GIMP when you need manual layer masks, pixel-level control or work you cannot leave to automatic segmentation.',
      },
    ],
    faq: [
      {
        q: 'Is Pixelify\u2019s background remover really free?',
        a: 'Yes. Unlimited use, no subscription, no credits, no watermark and no account. See [[pricing page|/pricing/]].',
      },
      {
        q: 'Does Pixelify upload my photo?',
        a: 'No. The model runs in your browser on WebGPU/WASM, so the image never leaves your device.',
      },
      {
        q: 'What are the limits?',
        a: 'Up to 20 MB input per the docs. Edge quality varies on hair, fur and transparent items \u2014 check the mask preview before exporting.',
      },
      {
        q: 'What happened to remove.bg?',
        a: 'Its standalone site now sends visitors to Canva, where the background remover lives inside the Canva editor. Check remove.bg and canva.com for the current state.',
      },
    ],
    related: [
      { label: 'Pixelify vs Remove.bg alternatives \u2014 try the Background Remover', href: '/bg_remove/' },
      { label: 'Free Photoroom alternatives', href: '/alternatives/photoroom/' },
      { label: 'Pixelify pricing', href: '/pricing/' },
    ],
  },
  'upscayl-alternatives': {
    slug: 'upscayl-alternatives',
    path: '/alternatives/upscayl/',
    eyebrow: 'Alternatives',
    title: 'Upscayl alternatives that run in the browser (no install, no upload)',
    description:
      'Upscayl is a free desktop app that upscales images on your own computer. If you cannot install software, Pixelify\u2019s AI Image Upscaler does the same job in your browser, on your device, with no upload and no account.',
    documentTitle: 'Upscayl alternatives that run in the browser | Pixelify.me',
    metaDescription:
      'Upscayl alternatives with no install: Pixelify upscales images up to 8x in your browser, free and unlimited, no upload, no account. Compare with Upscayl Desktop and Upscayl Cloud.',
    intro: [
      'Upscayl is a free desktop app that upscales images on your own computer. If you cannot install software, Pixelify\u2019s [[AI Image Upscaler|/upscaler/]] does the same job in your browser, on your device, with no upload and no account.',
      'Upscayl Desktop is free and open source for Linux, macOS and Windows, upscaling up to 16\u00d7 with batch processing (upscayl.org). Upscayl Cloud is a separate paid service for browser-based upscaling \u2014 check upscayl.org/pricing for current plans.',
    ],
    sourceNote:
      'Checked 24 Dec 2026 at upscayl.org and topazlabs.com/pricing. Pixelify limits are from /products/ and /docs/ai-upscaler/.',
    table: {
      headers: ['Tool', 'Price', 'Install', 'Processing', 'Account', 'Max scale'],
      rows: [
        ['Pixelify AI Image Upscaler', 'Free, unlimited', 'No \u2014 browser', 'On-device (WebGPU/WASM)', 'No', '8\u00d7'],
        ['Upscayl Desktop', 'Free, open source', 'Yes \u2014 desktop app', 'Your computer', 'No', '16\u00d7'],
        ['Upscayl Cloud', 'Paid plans (check upscayl.org/pricing)', 'No \u2014 browser', 'Cloud', 'Yes', 'Check upscayl.org'],
        ['Topaz for Web - Image', '$19/mo or $199/yr (checked 24 Dec 2026)', 'No \u2014 browser', 'Cloud rendering', 'Yes (Topaz account)', 'Check topazlabs.com'],
      ],
    },
    whoPicks: [
      {
        heading: 'Who should pick Upscayl Desktop',
        text: 'Pick Upscayl if you can install a desktop app and want free, open-source batch upscaling on Linux, macOS or Windows, including offline work and scales up to 16\u00d7.',
      },
      {
        heading: 'Who should pick Pixelify',
        text: 'Pick Pixelify if you cannot or do not want to install anything: it upscales 2\u00d7/4\u00d7/8\u00d7 in the browser with face restoration, sharpening, denoising, colour correction and HDR boost, free and unlimited with no upload and no account.',
      },
      {
        heading: 'Who should pick a paid web service',
        text: 'Pick Upscayl Cloud or Topaz for Web if you want managed cloud rendering and are happy with a subscription and uploading your files.',
      },
    ],
    faq: [
      {
        q: 'Is Pixelify free like Upscayl?',
        a: 'Yes. Both are free; Pixelify also has no paid tier, no credits and no watermark. See [[pricing page|/pricing/]].',
      },
      {
        q: 'Does Pixelify need a GPU?',
        a: 'No. It uses WebGPU when available and falls back to WebAssembly, which is slower. A desktop or laptop is recommended for large images.',
      },
      {
        q: 'Can I upscale to 8\u00d7?',
        a: 'Yes \u2014 2\u00d7, 4\u00d7 and 8\u00d7, with exports up to 16,384 \u00d7 16,384 px per the docs.',
      },
      {
        q: 'Why would I choose the browser instead of a desktop app?',
        a: 'No install, works on devices where you cannot install software, and nothing to maintain. The trade-off is model download on first use and depending on browser performance.',
      },
    ],
    related: [
      { label: 'Pixelify vs Upscayl', href: '/vs/upscayl/' },
      { label: 'Pixelify vs Topaz Gigapixel', href: '/vs/topaz-gigapixel/' },
      { label: 'Try the AI Image Upscaler', href: '/upscaler/' },
    ],
  },
  'photoroom-alternatives': {
    slug: 'photoroom-alternatives',
    path: '/alternatives/photoroom/',
    eyebrow: 'Alternatives',
    title: 'Free Photoroom alternatives for background removal',
    description:
      'Photoroom is a paid product-photo studio with credit and export limits on its plans. If you only need clean cutouts for free, Pixelify\u2019s Background Remover removes them in your browser, with no account, no watermark and no upload.',
    documentTitle: 'Free Photoroom alternatives for background removal | Pixelify.me',
    metaDescription:
      'Free Photoroom alternatives for product photos: Pixelify removes backgrounds in your browser, free and unlimited, no account, no watermark, no upload. Compare plans fairly.',
    intro: [
      'Photoroom is a paid product-photo studio for sellers: AI backgrounds, shadows, batch workflows and catalog tools, on subscription plans with AI credit and export limits (checked at photoroom.com/pricing, 24 Dec 2026).',
      'If you only need clean cutouts for free, Pixelify\u2019s [[Background Remover|/bg_remove/]] removes backgrounds in your browser, with no account, no watermark and no upload.',
    ],
    sourceNote:
      'Checked 24 Dec 2026 at photoroom.com/pricing. Plan limits change over time \u2014 check Photoroom\u2019s pricing page for current numbers.',
    table: {
      headers: ['Tool', 'Price', 'Upload or on-device', 'Account', 'Best for'],
      rows: [
        ['Pixelify Background Remover', 'Free, unlimited', 'On-device (browser)', 'No', 'Private, free cutouts; transparent PNG or solid background'],
        ['Photoroom', 'Paid plans (credit/export limits) with free trial', 'Cloud service', 'Yes', 'AI scenes, shadows, batch catalogs, marketplace workflows'],
      ],
    },
    whoPicks: [
      {
        heading: 'Who should pick Photoroom',
        text: 'Pick Photoroom if you sell at volume and want AI-generated scenes, shadows, templates, batch editing and marketplace integrations as one paid workflow.',
      },
      {
        heading: 'Who should pick Pixelify',
        text: 'Pick Pixelify if you just need a clean cutout: free and unlimited, on-device so product photos are never uploaded, no account, no watermark, up to 20 MB input per the docs, exported as a transparent PNG or on a solid background \u2014 including white, for marketplace listings.',
      },
      {
        heading: 'Who should pick a manual editor',
        text: 'Pick a full browser editor such as Photopea or Pixlr if you need manual masking and layer control rather than automatic cutouts.',
      },
    ],
    faq: [
      {
        q: 'Is Pixelify free for product photos?',
        a: 'Yes \u2014 unlimited cutouts, no subscription or credits, no watermark and no account. See [[pricing page|/pricing/]].',
      },
      {
        q: 'Does Pixelify upload my product photos?',
        a: 'No. Processing runs locally in your browser.',
      },
      {
        q: 'Can it make white-background product photos?',
        a: 'Yes. Remove the background, then export a transparent PNG or place the product on a solid white background.',
      },
    ],
    related: [
      { label: 'Free Remove.bg alternatives', href: '/alternatives/remove-bg/' },
      { label: 'Try the Background Remover', href: '/bg_remove/' },
      { label: 'All comparisons', href: '/compare/' },
    ],
  },
  'vs-upscayl': {
    slug: 'vs-upscayl',
    path: '/vs/upscayl/',
    eyebrow: 'Comparison',
    title: 'Pixelify vs Upscayl: browser vs desktop upscaling',
    description:
      'Pixelify upscales in your browser, free with no install and no upload. Upscayl is a free open-source desktop app (Linux, macOS, Windows) with batch processing up to 16\u00d7. Here is how to choose.',
    documentTitle: 'Pixelify vs Upscayl: browser vs desktop upscaling | Pixelify.me',
    metaDescription:
      'Pixelify vs Upscayl compared: install, price, processing location, account, watermark, platforms, max scale and extras. Browser upscaling with no upload vs free desktop batch upscaling.',
    intro: [
      'Choose by where the work runs. Pixelify\u2019s [[AI Image Upscaler|/upscaler/]] runs in your browser with no install and no upload. Upscayl is a free, open-source desktop app for Linux, macOS and Windows that upscales on your own computer, up to 16\u00d7 with batch processing (upscayl.org, checked 24 Dec 2026).',
    ],
    sourceNote: 'Checked 24 Dec 2026 at upscayl.org. Upscayl Cloud is a separate paid service.',
    table: {
      headers: ['', 'Pixelify', 'Upscayl Desktop'],
      rows: [
        ['Price', 'Free, unlimited, no paid tier', 'Free, open source'],
        ['Install', 'None \u2014 browser', 'Desktop app (Linux/macOS/Windows)'],
        ['Processing', 'On-device in browser (WebGPU/WASM)', 'Your computer'],
        ['Uploads photos', 'No', 'No (desktop app)'],
        ['Account', 'No', 'No'],
        ['Watermark', 'No', 'No'],
        ['Max scale', '8\u00d7 (export up to 16,384 \u00d7 16,384)', 'Up to 16\u00d7'],
        ['Batch', 'Queue several images in the browser', 'Batch processing'],
        ['Extras', 'Face restoration, denoise, sharpen, colour correction, HDR boost', 'Multiple upscaling models'],
      ],
    },
    whoPicks: [
      {
        heading: 'Who should pick Upscayl',
        text: 'Pick Upscayl Desktop for offline batch work on your own machine, large volumes, and scales beyond 8\u00d7 \u2014 especially if you already have a strong GPU.',
      },
      {
        heading: 'Who should pick Pixelify',
        text: 'Pick Pixelify when you cannot install software or want a quick, private upscale on any device: no install, no account, no upload, free and unlimited, with restoration controls built in.',
      },
    ],
    faq: [
      {
        q: 'Is Upscayl free?',
        a: 'Yes \u2014 Upscayl Desktop is free and open source. Upscayl Cloud is a separate paid service; check upscayl.org/pricing.',
      },
      {
        q: 'Is Pixelify free?',
        a: 'Yes, unlimited with no paid tier. See [[pricing page|/pricing/]].',
      },
      {
        q: 'Which upscales further?',
        a: 'Upscayl Desktop goes up to 16\u00d7; Pixelify goes up to 8\u00d7 with exports up to 16,384 \u00d7 16,384 px.',
      },
    ],
    related: [
      { label: 'Upscayl alternatives that run in the browser', href: '/alternatives/upscayl/' },
      { label: 'Pixelify vs Topaz Gigapixel', href: '/vs/topaz-gigapixel/' },
      { label: 'Try the AI Image Upscaler', href: '/upscaler/' },
    ],
  },
  'vs-topaz-gigapixel': {
    slug: 'vs-topaz-gigapixel',
    path: '/vs/topaz-gigapixel/',
    eyebrow: 'Comparison',
    title: 'Pixelify vs Topaz Gigapixel: free browser upscaling vs paid restoration',
    description:
      'Topaz Gigapixel is part of Topaz\u2019s paid apps (Topaz for Web Image is $19/mo checked 24 Dec 2026). Pixelify upscales free in your browser, on-device, with no account and no subscription. Here is how to choose.',
    documentTitle: 'Pixelify vs Topaz Gigapixel: free browser upscaling | Pixelify.me',
    metaDescription:
      'Pixelify vs Topaz Gigapixel compared: price, browser vs desktop/cloud, upload behavior, account, and restoration features. Free, unlimited browser upscaling vs Topaz\u2019s paid restoration suite.',
    intro: [
      'Topaz Gigapixel is one of Topaz Labs\u2019 paid apps for upscaling and photo restoration, with batch workflows and models such as face recovery and dust & scratch repair. Pixelify\u2019s [[AI Image Upscaler|/upscaler/]] is free in your browser: no subscription, no account, no upload, and no watermark.',
    ],
    sourceNote:
      'Checked 24 Dec 2026 at topazlabs.com/pricing: Topaz for Web - Image $19/mo ($199/yr), Topaz Photo $39/mo, Topaz Studio $499/yr ($69/mo). Prices change \u2014 check Topaz\u2019s pricing page.',
    table: {
      headers: ['Feature', 'Pixelify', 'Topaz Gigapixel (via Topaz apps)'],
      rows: [
        ['Price', 'Free, unlimited \u2014 no paid tier', 'Paid: Topaz for Web - Image $19/mo or $199/yr; included in Topaz Studio'],
        ['Where it runs', 'Your browser, on-device (WebGPU/WASM)', 'Desktop apps and Topaz for Web (cloud rendering)'],
        ['Uploads photos', 'No', 'Desktop: no. Web: yes, for cloud rendering'],
        ['Account', 'No', 'Yes (Topaz account)'],
        ['Max upscale', '8\u00d7, exports up to 16,384 \u00d7 16,384 px', 'Check topazlabs.com for current model limits'],
        ['Restoration extras', 'Face restoration, denoise, sharpen, colour correction, HDR boost; separate Photo Colorizer and Object Remover tools', 'Recover Faces, Dust & Scratch, denoise/sharpen model families, batch Autopilot'],
      ],
    },
    whoPicks: [
      {
        heading: 'Who should pick Topaz',
        text: 'Pick Topaz if you restore professionally at volume, want desktop batch controls, dust & scratch workflows, face recovery tuned per image, and paid support \u2014 and are comfortable with a subscription.',
      },
      {
        heading: 'Who should pick Pixelify',
        text: 'Pick Pixelify for occasional photos on a budget: free and unlimited browser upscaling with face restoration and cleanup controls, nothing to install, no account, and your photos never leave your device.',
      },
    ],
    faq: [
      {
        q: 'How much does Topaz Gigapixel cost?',
        a: 'Gigapixel is sold through Topaz\u2019s plans. On 24 Dec 2026 Topaz for Web - Image was $19/mo ($199/yr) and Topaz Studio $499/yr at topazlabs.com/pricing \u2014 check that page for current prices.',
      },
      {
        q: 'Is Pixelify really free?',
        a: 'Yes \u2014 unlimited use, no subscription, credits, watermark or account. See [[pricing page|/pricing/]].',
      },
      {
        q: 'Does Pixelify repair dust and scratches like Topaz?',
        a: 'No dedicated dust & scratch repair. For scanned prints, clean the scan, then use the upscaler\u2019s denoise/sharpen and the Face Enhancer and Photo Colorizer where they apply. See our [[restore guide|/restore-old-photos/]].',
      },
    ],
    related: [
      { label: 'Upscayl alternatives that run in the browser', href: '/alternatives/upscayl/' },
      { label: 'Restore an old scanned photo', href: '/restore-old-photos/' },
      { label: 'Try the AI Image Upscaler', href: '/upscaler/' },
    ],
  },
};

export const COMPARISON_LIST: ComparisonPageData[] = Object.values(COMPARISON_PAGES);
