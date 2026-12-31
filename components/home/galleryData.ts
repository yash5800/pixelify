export type GalleryCategory =
  | 'bgremove'
  | 'upscaler'
  | 'object_remover'
  | 'face_enhancer'
  | 'colorizer';

export type GalleryTag =
  | 'Cutout'
  | 'Upscaled'
  | 'Removed'
  | 'Enhanced'
  | 'Colorized';

export interface GalleryItem {
  /** Processed / finished image shown in All Work and resting individual tabs. */
  src: string;
  /** Original / before image shown on hover in the 3 new tool tabs only. */
  beforeSrc?: string;
  alt: string;
  title: string;
  meta: string;
  tag: GalleryTag;
  category: GalleryCategory;
  aspectRatio: string;
  /** Exact measured natural width / height ratio used in the uncropped ambient wall. */
  naturalRatio: number;
  checker?: boolean;
  /** Focal point for masonry cards. */
  position?: string;
}

const EXISTING_RESULTS: GalleryItem[] = [
  {
    src: '/home/gallery/editorial.webp',
    alt: 'High-fashion editorial portrait upscaled 4× with Pixelify',
    title: 'Editorial Fashion',
    meta: 'Alpha-Satoru · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '3 / 4',
    naturalRatio: 0.6667,
    position: 'center 24%',
  },
  {
    src: '/home/gallery/spidy-cutout.webp',
    alt: 'Spider-Man hero cutout on transparent background by Pixelify',
    title: 'Stay In Action',
    meta: 'Chopper · alpha matte',
    tag: 'Cutout',
    category: 'bgremove',
    aspectRatio: '4 / 3',
    naturalRatio: 1.5,
    checker: true,
  },
  {
    src: '/home/gallery/rajini.webp',
    alt: 'Superstar cinema portrait upscaled 4× with Pixelify',
    title: 'Cinema Superstar',
    meta: 'Vitality · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '4 / 3.2',
    naturalRatio: 1.25,
    position: 'center 20%',
  },
  {
    src: '/home/gallery/shoes-cutout.webp',
    alt: 'Commercial running shoe cutout on transparent background by Pixelify',
    title: 'Product Shot',
    meta: 'Chopper · alpha matte',
    tag: 'Cutout',
    category: 'bgremove',
    aspectRatio: '4 / 5',
    naturalRatio: 0.8,
    checker: true,
  },
  {
    src: '/home/gallery/model.webp',
    alt: 'Studio portrait under gel lighting upscaled 4× with Pixelify',
    title: 'Gel Lighting',
    meta: 'Vitality · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '3 / 4',
    naturalRatio: 0.6665,
    position: 'center 16%',
  },
  {
    src: '/home/gallery/car_japan.webp',
    alt: 'Japanese sports car photographed at night and upscaled 4× with Pixelify',
    title: 'Night Street Drive',
    meta: 'Pixel-Dance · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '16 / 10',
    naturalRatio: 1.793,
    position: 'center 52%',
  },
  {
    src: '/home/gallery/model2-cutout.webp',
    alt: 'Studio fashion model cutout on transparent background by Pixelify',
    title: 'Studio Model',
    meta: 'Diablo · alpha matte',
    tag: 'Cutout',
    category: 'bgremove',
    aspectRatio: '3 / 4',
    naturalRatio: 0.75,
    checker: true,
  },
  {
    src: '/home/gallery/onset.webp',
    alt: 'Cinematographer and crew on set upscaled 4× with Pixelify',
    title: 'On Set Cinema',
    meta: 'Pixel-Dance · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '3 / 4',
    naturalRatio: 0.6667,
    position: 'center 30%',
  },
  {
    src: '/home/gallery/bruce_lee-cutout.webp',
    alt: 'Martial arts action still cut out on transparent background',
    title: 'Martial Arts Still',
    meta: 'Diablo · alpha matte',
    tag: 'Cutout',
    category: 'bgremove',
    aspectRatio: '16 / 11',
    naturalRatio: 1.7778,
    checker: true,
  },
  {
    src: '/home/gallery/last_of_us.webp',
    alt: 'Cinematic character frame upscaled 4× with Pixelify',
    title: 'Gaming Frame',
    meta: 'Pixel-Dance · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '3 / 4.4',
    naturalRatio: 0.5625,
  },
  {
    src: '/home/gallery/st-cutout.webp',
    alt: 'Stranger Things sci-fi character ensemble cutout on transparent background',
    title: 'Sci-Fi Character',
    meta: 'Diablo · alpha matte',
    tag: 'Cutout',
    category: 'bgremove',
    aspectRatio: '3 / 4',
    naturalRatio: 0.5952,
    checker: true,
  },
  {
    src: '/home/gallery/anime.webp',
    alt: 'Anime character art upscaled 4× with Pixelify',
    title: 'Anime Character',
    meta: 'Alpha-Satoru · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '3 / 4',
    naturalRatio: 0.6582,
  },
  {
    src: '/home/gallery/meme_cat.webp',
    alt: 'Fine animal fur detail photo upscaled 4× with Pixelify',
    title: 'Animal Texture',
    meta: 'Pixel-Dance · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '16 / 11',
    naturalRatio: 1.6,
    position: 'center 30%',
  },
  {
    src: '/home/gallery/bd-cutout.webp',
    alt: 'Film hero action still cutout on transparent background',
    title: 'Action Still',
    meta: 'Chopper · alpha matte',
    tag: 'Cutout',
    category: 'bgremove',
    aspectRatio: '16 / 11',
    naturalRatio: 1.6,
    checker: true,
  },
  {
    src: '/home/gallery/old_photo2.webp',
    alt: 'Historic portrait photo restored and upscaled 4× with Pixelify',
    title: 'Historic Portrait',
    meta: 'Alpha-Satoru · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '3 / 4',
    naturalRatio: 0.6944,
  },
  {
    src: '/home/gallery/anime2.webp',
    alt: 'Detailed digital illustration enhanced 4× with Pixelify',
    title: 'Digital Illustration',
    meta: 'Vitality · 4×',
    tag: 'Upscaled',
    category: 'upscaler',
    aspectRatio: '3 / 3.8',
    naturalRatio: 0.75,
  },
  {
    src: '/home/gallery/dark-cutout.webp',
    alt: 'Dark sci-fi character cutout on transparent background by Pixelify',
    title: 'Dark Cinematic',
    meta: 'Diablo · alpha matte',
    tag: 'Cutout',
    category: 'bgremove',
    aspectRatio: '16 / 12.5',
    naturalRatio: 1.6038,
    checker: true,
  },
];

/** Object Remover pairs — sorted alphabetically by filename. */
const OBJECT_REMOVER_RESULTS: GalleryItem[] = [
  {
    src: '/home/gallery/object_remover/beach_obj_removed.webp',
    beforeSrc: '/home/gallery/object_remover/beach.webp',
    alt: 'Coastal beach scene with unwanted objects seamlessly removed by Pixelify',
    title: 'Coastal Cleanup',
    meta: 'Object Remover · inpaint',
    tag: 'Removed',
    category: 'object_remover',
    aspectRatio: '3 / 2',
    naturalRatio: 1.5,
  },
  {
    src: '/home/gallery/object_remover/finding_nemo_obj_removed.webp',
    beforeSrc: '/home/gallery/object_remover/finding_nemo.webp',
    alt: 'Underwater reef frame cleaned up with Object Remover',
    title: 'Reef Frame',
    meta: 'Object Remover · inpaint',
    tag: 'Removed',
    category: 'object_remover',
    aspectRatio: '4 / 3',
    naturalRatio: 1.3333,
  },
  {
    src: '/home/gallery/object_remover/garden_obj_removed.webp',
    beforeSrc: '/home/gallery/object_remover/garden.webp',
    alt: 'Garden scene with distracting elements removed cleanly by Pixelify',
    title: 'Garden Scene',
    meta: 'Object Remover · inpaint',
    tag: 'Removed',
    category: 'object_remover',
    aspectRatio: '2 / 3',
    naturalRatio: 0.6667,
  },
  {
    src: '/home/gallery/object_remover/harry_obj_removed.webp',
    beforeSrc: '/home/gallery/object_remover/harry.webp',
    alt: 'Cinematic portrait with unwanted foreground object removed',
    title: 'Cinema Still',
    meta: 'Object Remover · inpaint',
    tag: 'Removed',
    category: 'object_remover',
    aspectRatio: '4 / 5',
    naturalRatio: 0.7997,
  },
  {
    src: '/home/gallery/object_remover/juice_obj_removed.webp',
    beforeSrc: '/home/gallery/object_remover/juice.webp',
    alt: 'Studio beverage photo retouched with Object Remover',
    title: 'Beverage Studio',
    meta: 'Object Remover · inpaint',
    tag: 'Removed',
    category: 'object_remover',
    aspectRatio: '2 / 3',
    naturalRatio: 0.6667,
  },
  {
    src: '/home/gallery/object_remover/thor_obj_removed.webp',
    beforeSrc: '/home/gallery/object_remover/thor.webp',
    alt: 'Action scene frame with removed overlay element by Pixelify',
    title: 'Hero Frame',
    meta: 'Object Remover · inpaint',
    tag: 'Removed',
    category: 'object_remover',
    aspectRatio: '1.915 / 1',
    naturalRatio: 1.915,
  },
  {
    src: '/home/gallery/object_remover/toystory_obj_removed.webp',
    beforeSrc: '/home/gallery/object_remover/toystory.webp',
    alt: 'Animated scene with unwanted object removed cleanly',
    title: 'Animated Still',
    meta: 'Object Remover · inpaint',
    tag: 'Removed',
    category: 'object_remover',
    aspectRatio: '1.909 / 1',
    naturalRatio: 1.9091,
  },
];

/** Face Enhancer pairs — sorted alphabetically by filename. */
const FACE_ENHANCER_RESULTS: GalleryItem[] = [
  {
    src: '/home/gallery/face_enhancer/chaplin-face-enhanced.webp',
    beforeSrc: '/home/gallery/face_enhancer/chaplin.webp',
    alt: 'Classic Charlie Chaplin portrait restored and sharpened with Face Enhancer',
    title: 'Chaplin Portrait',
    meta: 'Face Enhancer · restore',
    tag: 'Enhanced',
    category: 'face_enhancer',
    aspectRatio: '402 / 497',
    naturalRatio: 0.8089,
    position: 'center 22%',
  },
  {
    src: '/home/gallery/face_enhancer/employee-face-enhanced.webp',
    beforeSrc: '/home/gallery/face_enhancer/employee.webp',
    alt: 'Professional headshot restored and enhanced on-device with Face Enhancer',
    title: 'Studio Headshot',
    meta: 'Face Enhancer · restore',
    tag: 'Enhanced',
    category: 'face_enhancer',
    aspectRatio: '1 / 1',
    naturalRatio: 1,
    position: 'center 22%',
  },
  {
    src: '/home/gallery/face_enhancer/harry_potter_face-enhanced.webp',
    beforeSrc: '/home/gallery/face_enhancer/harry_potter.webp',
    alt: 'Cinema frame faces restored and sharpened with Face Enhancer',
    title: 'Cinema Trio',
    meta: 'Face Enhancer · restore',
    tag: 'Enhanced',
    category: 'face_enhancer',
    aspectRatio: '16 / 9',
    naturalRatio: 1.7778,
    position: 'center 25%',
  },
  {
    src: '/home/gallery/face_enhancer/hollywood-face-enhanced.png',
    beforeSrc: '/home/gallery/face_enhancer/hollywood.webp',
    alt: 'Vintage Hollywood portrait restored with Face Enhancer',
    title: 'Hollywood Classic',
    meta: 'Face Enhancer · restore',
    tag: 'Enhanced',
    category: 'face_enhancer',
    aspectRatio: '183 / 275',
    naturalRatio: 0.6655,
    position: 'center 22%',
  },
  {
    src: '/home/gallery/face_enhancer/kantham_face_enhanced.webp',
    beforeSrc: '/home/gallery/face_enhancer/kantham.webp',
    alt: 'Portrait face restored and sharpened on-device with Face Enhancer',
    title: 'Kantham Portrait',
    meta: 'Face Enhancer · restore',
    tag: 'Enhanced',
    category: 'face_enhancer',
    aspectRatio: '1.103 / 1',
    naturalRatio: 1.1026,
    position: 'center 25%',
  },
  {
    src: '/home/gallery/face_enhancer/old-face-enhanced.webp',
    beforeSrc: '/home/gallery/face_enhancer/old.webp',
    alt: 'Archival portrait restored and sharpened with Face Enhancer',
    title: 'Archival Portrait',
    meta: 'Face Enhancer · restore',
    tag: 'Enhanced',
    category: 'face_enhancer',
    aspectRatio: '456 / 673',
    naturalRatio: 0.6776,
    position: 'center 22%',
  },
  {
    src: '/home/gallery/face_enhancer/oldpic-face-enhanced.webp',
    beforeSrc: '/home/gallery/face_enhancer/oldpic.png',
    alt: 'Old photograph face detail recovered with Face Enhancer',
    title: 'Restored Memory',
    meta: 'Face Enhancer · restore',
    tag: 'Enhanced',
    category: 'face_enhancer',
    aspectRatio: '427 / 600',
    naturalRatio: 0.7117,
    position: 'center 22%',
  },
];

/** Photo Colorizer pairs — sorted alphabetically by filename. */
const COLORIZER_RESULTS: GalleryItem[] = [
  {
    src: '/home/gallery/colorizer/andreea-colorized.webp',
    beforeSrc: '/home/gallery/colorizer/andreea.webp',
    alt: 'Monochrome portrait brought to natural color with Photo Colorizer',
    title: 'Andreea',
    meta: 'Photo Colorizer · chroma',
    tag: 'Colorized',
    category: 'colorizer',
    aspectRatio: '9 / 16',
    naturalRatio: 0.5622,
    position: 'center 20%',
  },
  {
    src: '/home/gallery/colorizer/anna-romanova-colorized.webp',
    beforeSrc: '/home/gallery/colorizer/anna-romanova.webp',
    alt: 'Classic portrait colorized on-device by Pixelify',
    title: 'Anna Romanova',
    meta: 'Photo Colorizer · chroma',
    tag: 'Colorized',
    category: 'colorizer',
    aspectRatio: '0.633 / 1',
    naturalRatio: 0.6328,
    position: 'center 18%',
  },
  {
    src: '/home/gallery/colorizer/aysegul-colorized.webp',
    beforeSrc: '/home/gallery/colorizer/aysegul.webp',
    alt: 'Editorial black-and-white portrait colorized with natural skin tones',
    title: 'Aysegul',
    meta: 'Photo Colorizer · chroma',
    tag: 'Colorized',
    category: 'colorizer',
    aspectRatio: '9 / 16',
    naturalRatio: 0.5622,
    position: 'center 20%',
  },
  {
    src: '/home/gallery/colorizer/cat-colorized.webp',
    beforeSrc: '/home/gallery/colorizer/cat.webp',
    alt: 'Black-and-white cat photo restored in lifelike color',
    title: 'Quiet Gaze',
    meta: 'Photo Colorizer · chroma',
    tag: 'Colorized',
    category: 'colorizer',
    aspectRatio: '9 / 16',
    naturalRatio: 0.5625,
    position: 'center 32%',
  },
  {
    src: '/home/gallery/colorizer/Celebrities-in-Gloves-colorized.webp',
    beforeSrc: '/home/gallery/colorizer/Celebrities%20in%20Gloves.webp',
    alt: 'Vintage black-and-white glamour portrait colorized by Pixelify',
    title: 'Celebrities in Gloves',
    meta: 'Photo Colorizer · chroma',
    tag: 'Colorized',
    category: 'colorizer',
    aspectRatio: '2 / 3',
    naturalRatio: 0.6694,
    position: 'center 22%',
  },
  {
    src: '/home/gallery/colorizer/david-kouakou-colorized.webp',
    beforeSrc: '/home/gallery/colorizer/david-kouakou.webp',
    alt: 'Monochrome portrait colorized with balanced lighting by Pixelify',
    title: 'David Kouakou',
    meta: 'Photo Colorizer · chroma',
    tag: 'Colorized',
    category: 'colorizer',
    aspectRatio: '2 / 3',
    naturalRatio: 0.6667,
    position: 'center 20%',
  },
  {
    src: '/home/gallery/colorizer/tv-colorized.webp',
    beforeSrc: '/home/gallery/colorizer/tv.webp',
    alt: 'Retro television scene colorized from monochrome original',
    title: 'Vintage Broadcast',
    meta: 'Photo Colorizer · chroma',
    tag: 'Colorized',
    category: 'colorizer',
    aspectRatio: '2 / 3',
    naturalRatio: 0.6668,
    position: 'center 38%',
  },
];

export const RESULTS: GalleryItem[] = [
  ...EXISTING_RESULTS,
  ...OBJECT_REMOVER_RESULTS,
  ...FACE_ENHANCER_RESULTS,
  ...COLORIZER_RESULTS,
];

const BY_SRC = new Map(RESULTS.map((item) => [item.src, item]));

function pick(srcs: string[]): GalleryItem[] {
  return srcs.map((src) => {
    const item = BY_SRC.get(src);
    if (!item) throw new Error(`Missing gallery item for ${src}`);
    return item;
  });
}

/** Gap expressed as a fraction of --fh-wall-card-h so row velocity stays mathematically identical at every viewport width. */
export const WALL_GAP_RATIO = 0.065;

/** Seconds to travel 1 card-height unit (lower = faster ambient scroll). */
const WALL_SECONDS_PER_UNIT = 6.2;

/**
 * Returns the exact CSS animation duration so every variable-aspect-ratio row
 * drifts at the exact same constant pixel-per-second velocity with zero drift.
 */
export function getWallRowDuration(row: GalleryItem[]): string {
  const ratioSum = row.reduce((sum, item) => sum + item.naturalRatio, 0);
  const copyUnits = ratioSum + row.length * WALL_GAP_RATIO;
  return `${(copyUnits * WALL_SECONDS_PER_UNIT).toFixed(3)}s`;
}

/**
 * 4 balanced rows of unique processed images = all 38 works,
 * interleaved across tools so every row mixes cutouts, upscales, and the 3 new tools.
 */
export const WALL_ROWS: GalleryItem[][] = [
  pick([
    '/home/gallery/editorial.webp',
    '/home/gallery/spidy-cutout.webp',
    '/home/gallery/colorizer/andreea-colorized.webp',
    '/home/gallery/face_enhancer/chaplin-face-enhanced.webp',
    '/home/gallery/car_japan.webp',
    '/home/gallery/shoes-cutout.webp',
    '/home/gallery/object_remover/finding_nemo_obj_removed.webp',
    '/home/gallery/face_enhancer/old-face-enhanced.webp',
    '/home/gallery/old_photo2.webp',
    '/home/gallery/colorizer/tv-colorized.webp',
  ]),
  pick([
    '/home/gallery/rajini.webp',
    '/home/gallery/bruce_lee-cutout.webp',
    '/home/gallery/colorizer/anna-romanova-colorized.webp',
    '/home/gallery/face_enhancer/kantham_face_enhanced.webp',
    '/home/gallery/object_remover/garden_obj_removed.webp',
    '/home/gallery/face_enhancer/employee-face-enhanced.webp',
    '/home/gallery/st-cutout.webp',
    '/home/gallery/anime2.webp',
    '/home/gallery/object_remover/beach_obj_removed.webp',
  ]),
  pick([
    '/home/gallery/onset.webp',
    '/home/gallery/dark-cutout.webp',
    '/home/gallery/colorizer/aysegul-colorized.webp',
    '/home/gallery/object_remover/toystory_obj_removed.webp',
    '/home/gallery/face_enhancer/harry_potter_face-enhanced.webp',
    '/home/gallery/anime.webp',
    '/home/gallery/object_remover/harry_obj_removed.webp',
    '/home/gallery/model2-cutout.webp',
    '/home/gallery/colorizer/david-kouakou-colorized.webp',
  ]),
  pick([
    '/home/gallery/model.webp',
    '/home/gallery/bd-cutout.webp',
    '/home/gallery/colorizer/cat-colorized.webp',
    '/home/gallery/face_enhancer/hollywood-face-enhanced.png',
    '/home/gallery/object_remover/thor_obj_removed.webp',
    '/home/gallery/last_of_us.webp',
    '/home/gallery/meme_cat.webp',
    '/home/gallery/face_enhancer/oldpic-face-enhanced.webp',
    '/home/gallery/object_remover/juice_obj_removed.webp',
    '/home/gallery/colorizer/Celebrities-in-Gloves-colorized.webp',
  ]),
];
