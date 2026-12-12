import { notFound } from 'next/navigation';
import { Suspense } from 'react';
import StudioEditor from '@/components/StudioEditor';
import { PREFIXED_LANGUAGES } from '@/lib/i18n';

export const metadata = {
  title: 'Pixelify Studio | Create and edit designs',
  robots: { index: false, follow: false },
};

export const dynamicParams = false;

export function generateStaticParams() {
  return PREFIXED_LANGUAGES.map((lang) => ({ lang: lang.code }));
}

export default function LocalizedEditorPage({ params }: { params: { lang: string } }) {
  if (!PREFIXED_LANGUAGES.some((language) => language.code === params.lang)) notFound();
  return <Suspense fallback={<div className="min-h-screen bg-[#090909]" />}><StudioEditor /></Suspense>;
}
