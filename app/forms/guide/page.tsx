import type { Metadata } from 'next';
import FormsGuideView from '@/components/FormsGuideView';

export const metadata: Metadata = {
  title: '24-Hour Hosted Form Guide & Acceptable Use | Pixelify',
  description:
    'How Pixelify Studio 24-hour hosted forms work: automatic deletion, acceptable-use rules, prohibited data, file upload limits, and CSV response export steps.',
  alternates: { canonical: '/forms/guide/' },
};

export default function FormsGuideRoute() {
  return <FormsGuideView />;
}
