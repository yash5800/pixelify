'use client';

import FormsGuidePage from './pages/FormsGuidePage';
import { useApp } from './AppProvider';

export default function FormsGuideView() {
  const { navigateTo } = useApp();
  return <FormsGuidePage onTabChange={navigateTo} />;
}
