import type { Metadata } from 'next';
import { Suspense } from 'react';
import StudioEditor from '@/components/StudioEditor';

export const metadata: Metadata = {
  title: 'Pixelify Studio | Create and edit designs',
  description: 'Create still-image designs on Pixelify’s on-device editor canvas.',
  robots: { index: false, follow: false },
};

export default function EditorPage() {
  return <Suspense fallback={<div className="min-h-screen bg-[#090909]" />}><StudioEditor /></Suspense>;
}
