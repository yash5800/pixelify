import type { Metadata } from 'next';
import PhotoColorizerView from '@/components/views/PhotoColorizerView';
import { SITE_LANGUAGES } from '@/lib/i18n';

export function generateStaticParams() {
  return SITE_LANGUAGES.map((lang) => ({ lang: lang.code }));
}

export async function generateMetadata({
  params,
}: {
  params: { lang: string };
}): Promise<Metadata> {
  return {
    title: 'Photo Colorizer: AI Photo Colorization, On-Device | Pixelify',
    description:
      'Mjolnir Model predicts natural color for black-and-white and faded photographs while preserving the original detail. Runs privately in your browser.',
    alternates: { canonical: `/${params.lang}/photo-colorizer/` },
  };
}

export default function LocalizedPhotoColorizerPage() {
  return <PhotoColorizerView />;
}
