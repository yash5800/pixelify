import type { Metadata } from 'next';
import ProductsView from '@/components/ProductsView';

export const metadata: Metadata = {
  title: 'Pixelify Products: AI Upscaler, Background Remover, Colorizer, Object Remover & Face Enhancer',
  description:
    'Explore the Pixelify product suite: five free on-device AI photo tools — 8× upscaler, background remover, photo colorizer, object remover and face enhancer. Full specifications, limits and pricing.',
  alternates: { canonical: '/products/' },
};

export default function ProductsPage() {
  return <ProductsView />;
}
