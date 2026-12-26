import type { Metadata } from 'next';
import FaceEnhancerView from '@/components/views/FaceEnhancerView';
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
    title: 'Face Enhancer: AI Face Restoration, On-Device | Pixelify.me',
    description:
      'The face detector finds and aligns every face, then Visage Model restores detail, sharpness and natural skin texture. Everything runs on your device with WebGPU or WASM.',
    alternates: { canonical: `/${params.lang}/face-enhancer/` },
  };
}

export default function LocalizedFaceEnhancerPage() {
  return <FaceEnhancerView />;
}
