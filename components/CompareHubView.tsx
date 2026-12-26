'use client';

import CompareHubPage from './pages/CompareHubPage';
import { useApp } from './AppProvider';

export default function CompareHubView() {
  const { navigateTo } = useApp();
  return <CompareHubPage onTabChange={navigateTo} />;
}
