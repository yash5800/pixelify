/** @type {import('next').NextConfig} */
const nextConfig = {
  trailingSlash: true,
  async redirects() {
    return [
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
  env: {
    EMAILJS_PUBLIC_KEY: process.env.EMAILJS_PUBLIC_KEY || process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY,
    EMAILJS_SERVICE_ID: process.env.EMAILJS_SERVICE_ID || process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID,
    EMAILJS_TEMPLATE_ID: process.env.EMAILJS_TEMPLATE_ID || process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID,
    FEEDBACK_TO_EMAIL: process.env.FEEDBACK_TO_EMAIL || process.env.NEXT_PUBLIC_FEEDBACK_TO_EMAIL,
    HF_VITALITY_MODEL: process.env.HF_VITALITY_MODEL || process.env.NEXT_PUBLIC_HF_VITALITY_MODEL,
    HF_PIXEL_DANCE_MODEL: process.env.HF_PIXEL_DANCE_MODEL || process.env.NEXT_PUBLIC_HF_PIXEL_DANCE_MODEL,
    HF_ALPHA_SATORU_MODEL: process.env.HF_ALPHA_SATORU_MODEL || process.env.NEXT_PUBLIC_HF_ALPHA_SATORU_MODEL,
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
