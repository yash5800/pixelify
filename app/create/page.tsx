import type { Metadata } from 'next';
import CreateHub from '@/components/CreateHub';

export const metadata: Metadata = {
  title: 'Create with Pixelify | On Device Image Studio',
  description: 'Choose an image tool or start a still image design with Pixelify.',
  alternates: { canonical: '/create/' },
};

export default function CreatePage() {
  return <CreateHub />;
}
