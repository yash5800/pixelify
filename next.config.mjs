/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  async redirects() {
    // Keep in sync with `PREFIXED_LANGUAGES` in lib/i18n.ts. English is served
    // from the unprefixed routes, so it is deliberately not in this list.
    const prefixedLanguages = 'es|fr|pt|zh|ja|ko|hi|ru';
    // `en` is deliberately absent: `/blog?lang=en` would redirect to `/blog/`
    // while Next preserves the unmatched `lang` query, producing a self-loop.
    // The canonical on `/blog/` already consolidates that variant.
    const blogLanguages = ['es', 'fr', 'pt', 'zh', 'ja', 'ko', 'hi', 'ru'];

    return [
      // Static exports and Vercel commonly surface index.html URLs.
      { source: '/index.html', destination: '/', permanent: true },
      { source: '/en/index.html', destination: '/', permanent: true },
      {
        source: `/:lang(${prefixedLanguages})/index.html`,
        destination: '/:lang/',
        permanent: true,
      },

      // English must never be served from /en/...: those URLs were 404ing
      // because the localized layout does not generate an "en" segment.
      { source: '/en', destination: '/', permanent: true },
      { source: '/en/overview', destination: '/docs/', permanent: true },
      { source: '/en/docs', destination: '/docs/', permanent: true },
      { source: '/en/docs/:path*', destination: '/docs/:path*/', permanent: true },
      { source: '/en/blog', destination: '/blog/', permanent: true },
      { source: '/en/blog/:path*', destination: '/blog/:path*/', permanent: true },
      { source: '/en/:path*', destination: '/:path*/', permanent: true },

      // /blog/en/... is another English alias for the unprefixed blog.
      { source: '/blog/en', destination: '/blog/', permanent: true },
      { source: '/blog/en/:path*', destination: '/blog/:path*/', permanent: true },

      // Docs are authored in English only. Redirect the old aliases instead of
      // leaving them as indexable duplicates that canonicalize elsewhere.
      { source: '/overview', destination: '/docs/', permanent: true },
      {
        source: `/:lang(${prefixedLanguages})/overview`,
        destination: '/docs/',
        permanent: true,
      },
      {
        source: `/:lang(${prefixedLanguages})/docs`,
        destination: '/docs/',
        permanent: true,
      },
      {
        source: `/:lang(${prefixedLanguages})/docs/:path*`,
        destination: '/docs/:path*/',
        permanent: true,
      },

      // The canonical blog family is /blog/<lang>/, not /<lang>/blog/.
      {
        source: `/:lang(${prefixedLanguages})/blog`,
        destination: '/blog/:lang/',
        permanent: true,
      },
      {
        source: `/:lang(${prefixedLanguages})/blog/:path*`,
        destination: '/blog/:lang/:path*/',
        permanent: true,
      },

      // The blog index used to encode the language in a query string.
      ...blogLanguages.map((code) => ({
        source: '/blog',
        has: [{ type: 'query', key: 'lang', value: code }],
        destination: `/blog/${code}/`,
        permanent: true,
      })),

      // Renamed features: keep bookmarks and search results working.
      { source: '/colorize', destination: '/photo-colorizer/', permanent: true },
      { source: '/colorize/:path*', destination: '/photo-colorizer/:path*', permanent: true },
      { source: '/inpaint', destination: '/object-remover/', permanent: true },
      { source: '/inpaint/:path*', destination: '/object-remover/:path*', permanent: true },
      { source: '/enhance', destination: '/face-enhancer/', permanent: true },
      { source: '/enhance/:path*', destination: '/face-enhancer/:path*', permanent: true },
      // Localized variants, e.g. /es/colorize/ -> /es/photo-colorizer/.
      { source: '/:lang/colorize', destination: '/:lang/photo-colorizer/', permanent: true },
      { source: '/:lang/colorize/:path*', destination: '/:lang/photo-colorizer/:path*', permanent: true },
      { source: '/:lang/inpaint', destination: '/:lang/object-remover/', permanent: true },
      { source: '/:lang/inpaint/:path*', destination: '/:lang/object-remover/:path*', permanent: true },
      { source: '/:lang/enhance', destination: '/:lang/face-enhancer/', permanent: true },
      { source: '/:lang/enhance/:path*', destination: '/:lang/face-enhancer/:path*', permanent: true },
      // Previous tool names, renamed to Object Remover, Face Enhancer and Photo Colorizer.
      { source: '/vanisher', destination: '/object-remover/', permanent: true },
      { source: '/vanisher/:path*', destination: '/object-remover/:path*', permanent: true },
      { source: '/trueface', destination: '/face-enhancer/', permanent: true },
      { source: '/trueface/:path*', destination: '/face-enhancer/:path*', permanent: true },
      { source: '/colorizer', destination: '/photo-colorizer/', permanent: true },
      { source: '/colorizer/:path*', destination: '/photo-colorizer/:path*', permanent: true },
      { source: '/:lang/vanisher', destination: '/:lang/object-remover/', permanent: true },
      { source: '/:lang/vanisher/:path*', destination: '/:lang/object-remover/:path*', permanent: true },
      { source: '/:lang/trueface', destination: '/:lang/face-enhancer/', permanent: true },
      { source: '/:lang/trueface/:path*', destination: '/:lang/face-enhancer/:path*', permanent: true },
      { source: '/:lang/colorizer', destination: '/:lang/photo-colorizer/', permanent: true },
      { source: '/:lang/colorizer/:path*', destination: '/:lang/photo-colorizer/:path*', permanent: true },
    ];
  },
  images: {
    unoptimized: true,
  },
  webpack: (config, { isServer, webpack }) => {
    if (!isServer) {
      config.plugins.push(
        new webpack.NormalModuleReplacementPlugin(/^node:/, (resource) => {
          resource.request = resource.request.replace(/^node:/, '');
        })
      );
      config.resolve.fallback = {
        ...config.resolve.fallback,
        fs: false,
        https: false,
        http: false,
        stream: false,
        zlib: false,
      };
    }
    return config;
  },
  env: {
    EMAILJS_PUBLIC_KEY: process.env.EMAILJS_PUBLIC_KEY || process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
    EMAILJS_SERVICE_ID: process.env.EMAILJS_SERVICE_ID || process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
    EMAILJS_TEMPLATE_ID: process.env.EMAILJS_TEMPLATE_ID || process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
    FEEDBACK_TO_EMAIL: process.env.FEEDBACK_TO_EMAIL || process.env.NEXT_PUBLIC_FEEDBACK_TO_EMAIL,
    HF_VITALITY_MODEL: process.env.HF_VITALITY_MODEL || process.env.NEXT_PUBLIC_HF_VITALITY_MODEL,
    HF_PIXEL_DANCE_MODEL: process.env.HF_PIXEL_DANCE_MODEL || process.env.NEXT_PUBLIC_HF_PIXEL_DANCE_MODEL,
    HF_ALPHA_SATORU_MODEL: process.env.HF_ALPHA_SATORU_MODEL || process.env.NEXT_PUBLIC_HF_ALPHA_SATORU_MODEL,
    HF_CHAMELEON_MODEL: process.env.HF_CHAMELEON_MODEL || process.env.NEXT_PUBLIC_HF_CHAMELEON_MODEL,
    HF_CHAMELEON_ULTRA_MODEL: process.env.HF_CHAMELEON_ULTRA_MODEL || process.env.NEXT_PUBLIC_HF_CHAMELEON_ULTRA_MODEL,
    HF_SAMO_NEO_MODEL: process.env.HF_SAMO_NEO_MODEL || process.env.NEXT_PUBLIC_HF_SAMO_NEO_MODEL,
    HF_ALPHA_EMINA_MODEL: process.env.HF_ALPHA_EMINA_MODEL || process.env.NEXT_PUBLIC_HF_ALPHA_EMINA_MODEL,
    HF_SYLVIE_MODERN_MODEL: process.env.HF_SYLVIE_MODERN_MODEL || process.env.NEXT_PUBLIC_HF_SYLVIE_MODERN_MODEL,
    HF_CHOPPER_MODEL: process.env.HF_CHOPPER_MODEL || process.env.NEXT_PUBLIC_HF_CHOPPER_MODEL,
    HF_DIABLO_MODEL: process.env.HF_DIABLO_MODEL || process.env.NEXT_PUBLIC_HF_DIABLO_MODEL,
    HF_COMPACT_INTERNAL: process.env.HF_COMPACT_INTERNAL || process.env.NEXT_PUBLIC_HF_COMPACT_INTERNAL,
    HF_COMPAT_INTERNAL: process.env.HF_COMPAT_INTERNAL || process.env.NEXT_PUBLIC_HF_COMPAT_INTERNAL || process.env.HF_COMPACT_INTERNAL || process.env.NEXT_PUBLIC_HF_COMPACT_INTERNAL,
    HF_INTERNAL: process.env.HF_INTERNAL || process.env.NEXT_PUBLIC_HF_INTERNAL,
    HF_JSPI_INTERNAL: process.env.HF_JSPI_INTERNAL || process.env.NEXT_PUBLIC_HF_JSPI_INTERNAL,
    HF_THREADED_INTERNAL: process.env.HF_THREADED_INTERNAL || process.env.NEXT_PUBLIC_HF_THREADED_INTERNAL,
    MODEL_BASE_URL: process.env.MODEL_BASE_URL || process.env.NEXT_PUBLIC_MODEL_BASE_URL,
  },
};

export default nextConfig;
