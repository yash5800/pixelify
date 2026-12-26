import type { Metadata } from 'next';
import PricingView from '@/components/PricingView';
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
    title: 'Pixelify pricing: free, unlimited, no account | Pixelify.me',
    description:
      'Pixelify is free with unlimited use: no subscription, no credits, no watermark, no account. All five AI photo tools run on your device in the browser. See what is included and the limits for each tool.',
    alternates: { canonical: localizedHref(lang, '/pricing/') },
  };
}

export default function LocalizedPricingPage() {
  return <PricingView />;
}
