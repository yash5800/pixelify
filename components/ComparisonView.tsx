'use client';

import ComparisonPage from './pages/ComparisonPage';
import { useApp } from './AppProvider';
import { COMPARISON_PAGES } from '@/lib/comparisons';

export default function ComparisonView({ slug }: { slug: string }) {
  const { navigateTo } = useApp();
  return <ComparisonPage data={COMPARISON_PAGES[slug]} onTabChange={navigateTo} />;
}
