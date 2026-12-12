import { notFound } from 'next/navigation';
import CreateHub from '@/components/CreateHub';
import { PREFIXED_LANGUAGES } from '@/lib/i18n';

export const dynamicParams = false;

export function generateStaticParams() {
  return PREFIXED_LANGUAGES.map((lang) => ({ lang: lang.code }));
}

export default function LocalizedCreatePage({ params }: { params: { lang: string } }) {
  if (!PREFIXED_LANGUAGES.some((language) => language.code === params.lang)) notFound();
  return <CreateHub />;
}
