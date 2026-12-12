/**
 * Intrinsic dimensions for the finite set of static blog images in
 * /public/blog. Supplying width/height to every <img> avoids layout
 * shift before the CSS aspect boxes paint and lets the browser reserve
 * the final aspect ratio from the HTML alone.
 */
const BLOG_IMAGE_DIMS: Record<string, readonly [number, number]> = {
  '/blog/bgremove-page.webp': [1600, 1000],
  '/blog/bgremove-showcase.webp': [1600, 1000],
  '/blog/home-hero.webp': [1600, 1000],
  '/blog/home-mobile.webp': [1080, 1920],
  '/blog/home-samples.webp': [1600, 1000],
  '/blog/settings-engine.webp': [1600, 1000],
  '/blog/story-page.webp': [1600, 1000],
  '/blog/upscaler-page.webp': [1600, 1000],
  '/blog/upscaler-sections.webp': [1600, 1000],
  '/blog/how-to-webgpu-chrome.webp': [1110, 675],
  '/blog/chrome.webp': [256, 256],
  '/blog/microsoft-edge.webp': [512, 512],
  '/blog/firefox.webp': [256, 256],
  '/blog/brave-browser-icon.webp': [256, 256],
  '/blog/safari.webp': [512, 512],
};

export function getBlogImageDims(src: string): { width: number; height: number } | undefined {
  const dims = BLOG_IMAGE_DIMS[src];
  if (!dims) return undefined;
  return { width: dims[0], height: dims[1] };
}
