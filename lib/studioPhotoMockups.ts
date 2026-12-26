/**
 * Real-life photo-backed mockup presets for Pixelify Studio Editor.
 *
 * Uses verified local CC0/Pexels/editorial photography under `public/` so
 * every scene loads instantaneously offline with zero external API keys.
 * Each preset ships a calibrated 4-corner `photoQuad` (TL, TR, BR, BL)
 * and recommended `screenBlendMode`, editable live via 4-corner drag
 * handles in MockupEditorModal.
 */

import type { MockupSpec } from '@/components/bgremove/elementSpecs';
import { resolveHfAssetUrl } from './studioAssetsCdn';

export interface PhotoMockupPreset {
  id: string;
  name: string;
  category: 'print' | 'outdoor' | 'editorial' | 'product';
  description: string;
  mockup: MockupSpec;
}

export const PHOTO_MOCKUP_CATEGORIES = [
  { id: 'all', label: 'All' },
  { id: 'print', label: 'Print & Wall' },
  { id: 'outdoor', label: 'Outdoor' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'product', label: 'Product' },
] as const;

export const PHOTO_MOCKUP_PRESETS: PhotoMockupPreset[] = [
  {
    id: 'photo-studio-book',
    name: 'Hardcover Cloth Book',
    category: 'print',
    description: 'Real linen hardcover book on stone plinth — artwork blends into real cloth texture.',
    mockup: {
      device: 'book',
      tone: 'light',
      label: 'Hardcover Book',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('mockup-photos/book-cover.jpg'),
      photoQuad: [
        { x: 0.255, y: 0.214 },
        { x: 0.785, y: 0.214 },
        { x: 0.785, y: 0.812 },
        { x: 0.255, y: 0.812 },
      ],
      screenBlendMode: 'multiply',
      lightingOpacity: 0.14,
    },
  },
  {
    id: 'photo-studio-vinyl',
    name: 'Vinyl Album Jacket',
    category: 'product',
    description: 'Blank matte white LP jacket on walnut table — album covers inherit real paper grain.',
    mockup: {
      device: 'poster',
      tone: 'light',
      label: 'Vinyl Record Jacket',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('mockup-photos/vinyl-sleeve.jpg'),
      photoQuad: [
        { x: 0.172, y: 0.186 },
        { x: 0.782, y: 0.186 },
        { x: 0.782, y: 0.818 },
        { x: 0.172, y: 0.818 },
      ],
      screenBlendMode: 'multiply',
      lightingOpacity: 0.12,
    },
  },
  {
    id: 'photo-studio-box',
    name: 'Skincare Packaging Box',
    category: 'product',
    description: 'Blank matte white cosmetic box on travertine plinth with soft studio shadow.',
    mockup: {
      device: 'packaging',
      tone: 'light',
      label: 'Cosmetic Box',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('mockup-photos/packaging-box.jpg'),
      photoQuad: [
        { x: 0.334, y: 0.205 },
        { x: 0.664, y: 0.205 },
        { x: 0.664, y: 0.835 },
        { x: 0.334, y: 0.835 },
      ],
      screenBlendMode: 'multiply',
      lightingOpacity: 0.12,
    },
  },
  {
    id: 'photo-loft-frame',
    name: 'Loft Gallery Wall',
    category: 'print',
    description: 'Place artwork or posters directly onto a sunlit loft wall.',
    mockup: {
      device: 'poster',
      tone: 'light',
      label: 'Loft Wall Poster',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('template-assets/open-licensed/loft-interior.jpg'),
      photoQuad: [
        { x: 0.32, y: 0.14 },
        { x: 0.68, y: 0.14 },
        { x: 0.68, y: 0.66 },
        { x: 0.32, y: 0.66 },
      ],
      screenBlendMode: 'normal',
      lightingOpacity: 0.12,
    },
  },
  {
    id: 'photo-arch-billboard',
    name: 'Concrete Facade Banner',
    category: 'outdoor',
    description: 'Project campaign posters onto a minimalist architectural wall.',
    mockup: {
      device: 'poster',
      tone: 'light',
      label: 'Facade Billboard',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('template-assets/pexels/architecture-white.jpg'),
      photoQuad: [
        { x: 0.2, y: 0.18 },
        { x: 0.78, y: 0.14 },
        { x: 0.78, y: 0.7 },
        { x: 0.2, y: 0.66 },
      ],
      screenBlendMode: 'multiply',
      lightingOpacity: 0.18,
    },
  },
  {
    id: 'photo-mono-facade',
    name: 'Monochrome Gallery',
    category: 'outdoor',
    description: 'High-contrast urban wall for bold typography & brand drops.',
    mockup: {
      device: 'poster',
      tone: 'dark',
      label: 'Urban Facade',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('template-assets/pexels/architecture-monochrome.jpg'),
      photoQuad: [
        { x: 0.24, y: 0.16 },
        { x: 0.74, y: 0.19 },
        { x: 0.74, y: 0.74 },
        { x: 0.24, y: 0.71 },
      ],
      screenBlendMode: 'normal',
      lightingOpacity: 0.14,
    },
  },
  {
    id: 'photo-barcelona-sign',
    name: 'Historic Street Sign',
    category: 'outdoor',
    description: 'Warm architectural backdrop for editorial signage mockups.',
    mockup: {
      device: 'poster',
      tone: 'light',
      label: 'Street Poster',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('template-assets/open-licensed/barcelona-building.jpg'),
      photoQuad: [
        { x: 0.28, y: 0.22 },
        { x: 0.72, y: 0.2 },
        { x: 0.72, y: 0.68 },
        { x: 0.28, y: 0.7 },
      ],
      screenBlendMode: 'normal',
      lightingOpacity: 0.15,
    },
  },
  {
    id: 'photo-cafe-menu',
    name: 'Cafe Table Card',
    category: 'editorial',
    description: 'Warm sunlight cafe table for menus, flyers, or promo cards.',
    mockup: {
      device: 'card',
      tone: 'light',
      label: 'Cafe Menu Card',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('template-assets/pexels/coffee-sunlight.jpg'),
      photoQuad: [
        { x: 0.25, y: 0.22 },
        { x: 0.75, y: 0.22 },
        { x: 0.77, y: 0.76 },
        { x: 0.23, y: 0.76 },
      ],
      screenBlendMode: 'normal',
      lightingOpacity: 0.12,
    },
  },
  {
    id: 'photo-french-press',
    name: 'Coffee Print Flatlay',
    category: 'editorial',
    description: 'Overlay book covers, cards, or branding beside a French press.',
    mockup: {
      device: 'card',
      tone: 'light',
      label: 'Flatlay Card',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('template-assets/pexels/french-press-coffee.jpg'),
      photoQuad: [
        { x: 0.26, y: 0.2 },
        { x: 0.74, y: 0.2 },
        { x: 0.74, y: 0.76 },
        { x: 0.26, y: 0.76 },
      ],
      screenBlendMode: 'normal',
      lightingOpacity: 0.1,
    },
  },
  {
    id: 'photo-cosmetic-stage',
    name: 'Skincare Brand Stage',
    category: 'product',
    description: 'Minimal cosmetic vessel scene for brand labels & campaign art.',
    mockup: {
      device: 'label',
      tone: 'light',
      label: 'Skincare Backdrop',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('template-assets/open-licensed/cosmetic-vessel.jpg'),
      photoQuad: [
        { x: 0.3, y: 0.18 },
        { x: 0.7, y: 0.18 },
        { x: 0.7, y: 0.74 },
        { x: 0.3, y: 0.74 },
      ],
      screenBlendMode: 'normal',
      lightingOpacity: 0.12,
    },
  },
  {
    id: 'photo-cosmetic-tubes',
    name: 'Beauty Packaging Flatlay',
    category: 'product',
    description: 'Showcase logos, packaging labels, or promo cards on clean tubes.',
    mockup: {
      device: 'packaging',
      tone: 'light',
      label: 'Packaging Mockup',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('template-assets/pexels/cosmetic-tubes.jpg'),
      photoQuad: [
        { x: 0.28, y: 0.2 },
        { x: 0.72, y: 0.2 },
        { x: 0.72, y: 0.72 },
        { x: 0.28, y: 0.72 },
      ],
      screenBlendMode: 'multiply',
      lightingOpacity: 0.16,
    },
  },
  {
    id: 'photo-deck-arch',
    name: 'Modern Studio Screen',
    category: 'editorial',
    description: 'Architectural light scene ideal for laptop/tablet UI showcases.',
    mockup: {
      device: 'laptop',
      tone: 'dark',
      label: 'Studio Showcase',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('packs/doory-photos/deck-architecture.webp'),
      photoQuad: [
        { x: 0.16, y: 0.18 },
        { x: 0.84, y: 0.18 },
        { x: 0.84, y: 0.78 },
        { x: 0.16, y: 0.78 },
      ],
      screenBlendMode: 'normal',
      lightingOpacity: 0.1,
    },
  },
  {
    id: 'photo-retail-bags',
    name: 'Retail Tote & Bags',
    category: 'product',
    description: 'Natural shopping bag backdrop for logos, prints, and sale drops.',
    mockup: {
      device: 'packaging',
      tone: 'light',
      label: 'Retail Bags',
      mode: 'photo',
      basePhotoSrc: resolveHfAssetUrl('packs/doory-photos/sale-bags.webp'),
      photoQuad: [
        { x: 0.3, y: 0.28 },
        { x: 0.68, y: 0.26 },
        { x: 0.7, y: 0.76 },
        { x: 0.32, y: 0.78 },
      ],
      screenBlendMode: 'multiply',
      lightingOpacity: 0.18,
    },
  },
];
