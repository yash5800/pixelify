import type { Metadata } from 'next';
import ProductsView from '@/components/ProductsView';
import { PREFIXED_LANGUAGES } from '@/lib/i18n';
import { localizedHref } from '@/lib/seo';

export function generateStaticParams() {
  return PREFIXED_LANGUAGES.map((lang) => ({ lang: lang.code }));
}

export async function generateMetadata({
  params,
}: {
  params: { lang: string };
}): Promise<Metadata> {
  const lang = params.lang;
  return {
    title: 'Pixelify Products: AI Upscaler, Background Remover, Colorizer, Object Remover & Face Enhancer',
    description:
      'Explore the Pixelify product suite: five free on-device AI photo tools — 8× upscaler, background remover, photo colorizer, object remover and face enhancer. Full specifications, limits and pricing.',
    alternates: { canonical: localizedHref(lang, '/products/') },
  };
}

export default function LocalizedProductsPage() {
  return <ProductsView />;
}

