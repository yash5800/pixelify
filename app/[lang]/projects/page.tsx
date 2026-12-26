import { notFound } from 'next/navigation';
import ProjectsHub from '@/components/ProjectsHub';
import { PREFIXED_LANGUAGES } from '@/lib/i18n';

export const dynamicParams = false;

export function generateStaticParams() {
  return PREFIXED_LANGUAGES.map((lang) => ({ lang: lang.code }));
}

export default function LocalizedProjectsPage({ params }: { params: { lang: string } }) {
  if (!PREFIXED_LANGUAGES.some((language) => language.code === params.lang)) notFound();
  return <ProjectsHub />;
}
