import type { Metadata } from 'next';
import PricingView from '@/components/PricingView';

export const metadata: Metadata = {
  title: 'Pixelify pricing: free, unlimited, no account | Pixelify.me',
  description:
    'Pixelify is free with unlimited use: no subscription, no credits, no watermark, no account. All five AI photo tools run on your device in the browser. See what is included and the limits for each tool.',
  alternates: { canonical: '/pricing/' },
};

export default function PricingPageRoute() {
  return <PricingView />;
}
