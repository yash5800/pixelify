import type { Metadata } from 'next';
import ObjectRemoverView from '@/components/views/ObjectRemoverView';
import { PREFIXED_LANGUAGES } from '@/lib/i18n';

export function generateStaticParams() {
  return PREFIXED_LANGUAGES.map((lang) => ({ lang: lang.code }));
}

export async function generateMetadata({
  params,
}: {
  params: { lang: string };
}): Promise<Metadata> {
  return {
    title: 'Object Remover: AI Object Removal, On-Device | Pixelify.me',
    description:
      'Paint over an object and Eren Model rebuilds the background with coherent texture. Remove people, logos and clutter in your browser. No uploads, no cloud.',
    alternates: { canonical: `/${params.lang}/object-remover/` },
  };
}

export default function LocalizedObjectRemoverPage() {
  return <ObjectRemoverView />;
}
