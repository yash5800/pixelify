'use client';

import RestoreGuidePage from './pages/RestoreGuidePage';
import { useApp } from './AppProvider';

export default function RestoreGuideView() {
  const { navigateTo } = useApp();
  return <RestoreGuidePage onTabChange={navigateTo} />;
}
