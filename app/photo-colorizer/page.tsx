import type { Metadata } from 'next';
import PhotoColorizerView from '@/components/views/PhotoColorizerView';

export const metadata: Metadata = {
  title: 'Photo Colorizer: AI Photo Colorization, On-Device | Pixelify.me',
  description:
    'Mjolnir Model predicts natural color for black-and-white and faded photographs while preserving the original detail. Runs privately in your browser.',
  alternates: { canonical: '/photo-colorizer/' },
};

export default function PhotoColorizerPage() {
  return <PhotoColorizerView />;
}
