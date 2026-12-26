import type { Metadata } from 'next';
import ComparisonView from '@/components/ComparisonView';
import { COMPARISON_PAGES } from '@/lib/comparisons';

const page = COMPARISON_PAGES['photoroom-alternatives'];

export const metadata: Metadata = {
  title: page.documentTitle,
  description: page.metaDescription,
  alternates: { canonical: '/alternatives/photoroom/' },
};

export default function Page() {
  return <ComparisonView slug="photoroom-alternatives" />;
}
