import type { AiToolKey } from '../../lib/aiTools';

export type ShowcaseTool = Extract<AiToolKey, 'faceEnhancer' | 'photoColorizer' | 'objectRemover'>;

/** Tool order used by the showcase navigation chips. */
export const SHOWCASE_TOOLS: ShowcaseTool[] = ['objectRemover', 'faceEnhancer', 'photoColorizer'];

/** Duration of every generated showcase loop, in seconds. */
export const SHOWCASE_VIDEO_SECONDS = 6;

export interface ShowcaseResult {
  id: string;
  tool: ShowcaseTool;
  title: string;
  before: string;
  after: string;
  video: string;
  beforeAlt: string;
  afterAlt: string;
  /** optional object-position for the 4:5 card crop */
  position?: string;
}

/**
 * Twelve verified before/after pairs produced by the site's own tool
 * pipelines, interleaved by tool (object -> face -> colorizer) so the full
 * orbit reads as a varied ring in Erase. Enhancer. Colorize. order.
 */
export const SHOWCASE_RESULTS: ShowcaseResult[] = [
  {
    id: 'red-cup',
    tool: 'objectRemover',
    title: 'Red cup',
    before: '/showcase/object-cup-before.webp',
    after: '/showcase/object-cup-after.webp',
    video: '/showcase/videos/red-cup.mp4',
    beforeAlt: 'White cup of coffee on a red background',
    afterAlt: 'Red background with the coffee cup removed and the surface rebuilt',
  },
  {
    id: 'bright-portrait',
    tool: 'faceEnhancer',
    title: 'Bright portrait',
    before: '/showcase/face-woman-before.webp',
    after: '/showcase/face-woman-after.webp',
    video: '/showcase/videos/bright-portrait.mp4',
    beforeAlt: 'Soft low-resolution portrait of a smiling woman in a red top',
    afterAlt: 'Enhanced portrait of a smiling woman with crisp eyes and natural skin detail',
  },
  {
    id: 'forest-path',
    tool: 'photoColorizer',
    title: 'Forest path',
    before: '/showcase/color-forest-before.webp',
    after: '/showcase/color-forest-after.webp',
    video: '/showcase/videos/forest-path.mp4',
    beforeAlt: 'Black-and-white photograph of a sunlit forest path',
    afterAlt: 'Colorized photograph of a sunlit forest path in shades of green and gold',
  },
  {
    id: 'green-bicycle',
    tool: 'objectRemover',
    title: 'Green bicycle',
    before: '/showcase/object-bike-before.webp',
    after: '/showcase/object-bike-after.webp',
    video: '/showcase/videos/green-bicycle.mp4',
    beforeAlt: 'Green bicycle leaning against a weathered wooden shed',
    afterAlt: 'Weathered wooden shed with the green bicycle removed',
  },
  {
    id: 'studio-headshot',
    tool: 'faceEnhancer',
    title: 'Studio headshot',
    before: '/showcase/face-man-before.webp',
    after: '/showcase/face-man-after.webp',
    video: '/showcase/videos/studio-headshot.mp4',
    beforeAlt: 'Soft low-resolution headshot of a smiling man in a light shirt',
    afterAlt: 'Enhanced headshot of a smiling man with sharper facial detail',
  },
  {
    id: 'city-street',
    tool: 'photoColorizer',
    title: 'City street',
    before: '/showcase/color-street-before.webp',
    after: '/showcase/color-street-after.webp',
    video: '/showcase/videos/city-street.mp4',
    beforeAlt: 'Black-and-white photograph looking down a narrow city street',
    afterAlt: 'Colorized photograph of a narrow city street with warm building facades',
  },
  {
    id: 'red-tricycle',
    tool: 'objectRemover',
    title: 'Red tricycle',
    before: '/showcase/object-trike-before.webp',
    after: '/showcase/object-trike-after.webp',
    video: '/showcase/videos/red-tricycle.mp4',
    beforeAlt: 'Red tricycle parked beside a doorway and stone curb',
    afterAlt: 'Doorway and stone curb with the red tricycle removed',
  },
  {
    id: 'golden-field',
    tool: 'photoColorizer',
    title: 'Golden field',
    before: '/showcase/color-sunset-before.webp',
    after: '/showcase/color-sunset-after.webp',
    video: '/showcase/videos/golden-field.mp4',
    beforeAlt: 'Black-and-white photograph of a field beneath a dramatic sunset',
    afterAlt: 'Colorized photograph of a golden field beneath an orange sunset',
  },
  {
    id: 'crosswalk',
    tool: 'objectRemover',
    title: 'Crosswalk',
    before: '/showcase/object-walker-before.webp',
    after: '/showcase/object-walker-after.webp',
    video: '/showcase/videos/crosswalk.mp4',
    beforeAlt: 'Pedestrian crossing a painted street with white road markings',
    afterAlt: 'Painted street with the pedestrian removed and asphalt texture repaired',
  },
  {
    id: 'lake-pavilion',
    tool: 'photoColorizer',
    title: 'Lake pavilion',
    before: '/showcase/color-pier-before.webp',
    after: '/showcase/color-pier-after.webp',
    video: '/showcase/videos/lake-pavilion.mp4',
    beforeAlt: 'Black-and-white photograph of a pavilion on a pier over water',
    afterAlt: 'Colorized photograph of a pavilion on a pier with blue water and warm clouds',
  },
  {
    id: 'park-bench',
    tool: 'objectRemover',
    title: 'Park bench',
    before: '/showcase/object-bench-before.webp',
    after: '/showcase/object-bench-after.webp',
    video: '/showcase/videos/park-bench.mp4',
    beforeAlt: 'Park bench against a weathered whitewashed wall',
    afterAlt: 'Weathered wall and pavement with the park bench removed',
  },
  {
    id: 'coastal-lighthouse',
    tool: 'photoColorizer',
    title: 'Coastal lighthouse',
    before: '/showcase/color-lighthouse-before.webp',
    after: '/showcase/color-lighthouse-after.webp',
    video: '/showcase/videos/coastal-lighthouse.mp4',
    beforeAlt: 'Black-and-white photograph of a lighthouse on a rocky coast',
    afterAlt: 'Colorized photograph of a white lighthouse under a blue and violet sky',
  },
];
