'use client';

import PricingPage from './pages/PricingPage';
import { useApp } from './AppProvider';

export default function PricingView() {
  const { navigateTo } = useApp();
  return <PricingPage onTabChange={navigateTo} />;
}
