import type { Metadata } from 'next';
import CompareHubView from '@/components/CompareHubView';

export const metadata: Metadata = {
  title: 'Pixelify comparisons and alternatives | Pixelify.me',
  description:
    'Compare Pixelify with Upscayl, Topaz Gigapixel, Remove.bg and Photoroom: free browser alternatives with no upload, no account and no watermark. Checked against each vendor\u2019s own pricing pages.',
  alternates: { canonical: '/compare/' },
};

export default function ComparePage() {
  return <CompareHubView />;
}
