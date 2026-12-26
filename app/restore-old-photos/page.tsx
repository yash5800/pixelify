import type { Metadata } from 'next';
import RestoreGuideView from '@/components/RestoreGuideView';

export const metadata: Metadata = {
  title: 'Restore a faded scanned photo without uploading it | Pixelify.me',
  description:
    'Restore old scanned family photos at home without uploading them: scan at high quality, clean up faded scans, sharpen faces, add colour and print. Free on-device steps in your browser.',
  alternates: { canonical: '/restore-old-photos/' },
};

export default function RestoreGuidePageRoute() {
  return <RestoreGuideView />;
}
