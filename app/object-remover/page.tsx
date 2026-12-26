import type { Metadata } from 'next';
import ObjectRemoverView from '@/components/views/ObjectRemoverView';

export const metadata: Metadata = {
  title: 'Object Remover: AI Object Removal, On-Device | Pixelify.me',
  description:
    'Paint over an object and Eren Model rebuilds the background with coherent texture. Remove people, logos and clutter in your browser. No uploads, no cloud.',
  alternates: { canonical: '/object-remover/' },
};

export default function ObjectRemoverPage() {
  return <ObjectRemoverView />;
}
