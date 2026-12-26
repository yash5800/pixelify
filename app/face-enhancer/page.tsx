import type { Metadata } from 'next';
import FaceEnhancerView from '@/components/views/FaceEnhancerView';

export const metadata: Metadata = {
  title: 'Face Enhancer: AI Face Restoration, On-Device | Pixelify.me',
  description:
    'The face detector finds and aligns every face, then Visage Model restores detail, sharpness and natural skin texture. Everything runs on your device with WebGPU or WASM.',
  alternates: { canonical: '/face-enhancer/' },
};

export default function FaceEnhancerPage() {
  return <FaceEnhancerView />;
}
