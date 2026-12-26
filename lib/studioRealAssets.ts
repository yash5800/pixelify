import { resolveHfAssetUrl } from './studioAssetsCdn';

export interface RealAssetItem {
  id: string;
  title: string;
  category: 'ui-screen' | 'photo' | 'product' | 'lifestyle';
  src: string;
  thumb: string;
  sourceLabel: string;
  sourceUrl?: string;
  aspect?: number;
  tags: string[];
}

const encSvg = (svg: string): string =>
  `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export function makeSaasAnalyticsScreenSvg(): string {
  return encSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600">
    <defs>
      <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0a0e1a"/><stop offset="100%" stop-color="#111827"/></linearGradient>
      <linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stop-color="#38bdf8" stop-opacity="0.45"/><stop offset="100%" stop-color="#38bdf8" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="900" height="600" fill="url(#bg)"/>
    <rect x="0" y="0" width="175" height="600" fill="#0f172a"/>
    <circle cx="34" cy="36" r="10" fill="#0099ff"/>
    <text x="52" y="41" fill="#f8fafc" font-family="Inter,sans-serif" font-size="14" font-weight="700">PulseOS</text>
    <rect x="16" y="72" width="143" height="32" rx="8" fill="#1d4ed8" fill-opacity="0.35"/>
    <text x="30" y="92" fill="#93c5fd" font-family="Inter,sans-serif" font-size="12" font-weight="600">Overview</text>
    <text x="30" y="132" fill="#94a3b8" font-family="Inter,sans-serif" font-size="12">Revenue</text>
    <text x="30" y="168" fill="#94a3b8" font-family="Inter,sans-serif" font-size="12">Customers</text>
    <text x="30" y="204" fill="#94a3b8" font-family="Inter,sans-serif" font-size="12">Funnels</text>
    <text x="206" y="46" fill="#f8fafc" font-family="Inter,sans-serif" font-size="20" font-weight="700">MRR &amp; Growth Analytics</text>
    <rect x="740" y="24" width="130" height="30" rx="8" fill="#0099ff"/>
    <text x="805" y="43" text-anchor="middle" fill="#fff" font-family="Inter,sans-serif" font-size="12" font-weight="600">Export Report</text>
    <rect x="206" y="72" width="210" height="96" rx="12" fill="#1e293b" stroke="#334155"/>
    <text x="224" y="98" fill="#94a3b8" font-family="Inter,sans-serif" font-size="11">Monthly Recurring</text>
    <text x="224" y="132" fill="#f8fafc" font-family="Inter,sans-serif" font-size="26" font-weight="800">$148,920</text>
    <text x="224" y="152" fill="#22c55e" font-family="Inter,sans-serif" font-size="11" font-weight="600">+24.8% vs last month</text>
    <rect x="434" y="72" width="210" height="96" rx="12" fill="#1e293b" stroke="#334155"/>
    <text x="452" y="98" fill="#94a3b8" font-family="Inter,sans-serif" font-size="11">Active Workspaces</text>
    <text x="452" y="132" fill="#f8fafc" font-family="Inter,sans-serif" font-size="26" font-weight="800">4,812</text>
    <text x="452" y="152" fill="#38bdf8" font-family="Inter,sans-serif" font-size="11" font-weight="600">98.4% retention</text>
    <rect x="662" y="72" width="208" height="96" rx="12" fill="#1e293b" stroke="#334155"/>
    <text x="680" y="98" fill="#94a3b8" font-family="Inter,sans-serif" font-size="11">Net Conversion</text>
    <text x="680" y="132" fill="#f8fafc" font-family="Inter,sans-serif" font-size="26" font-weight="800">6.42%</text>
    <text x="680" y="152" fill="#a855f7" font-family="Inter,sans-serif" font-size="11" font-weight="600">+1.2 pts YoY</text>
    <rect x="206" y="188" width="664" height="236" rx="14" fill="#1e293b" stroke="#334155"/>
    <text x="226" y="218" fill="#e2e8f0" font-family="Inter,sans-serif" font-size="13" font-weight="600">Revenue Trajectory (Q1 - Q4)</text>
    <path d="M230,386 L230,350 L330,322 L430,334 L530,278 L630,290 L730,240 L842,216 L842,386 Z" fill="url(#area)"/>
    <path d="M230,350 L330,322 L430,334 L530,278 L630,290 L730,240 L842,216" fill="none" stroke="#38bdf8" stroke-width="4" stroke-linecap="round"/>
    <rect x="206" y="442" width="664" height="134" rx="14" fill="#1e293b" stroke="#334155"/>
    <text x="226" y="472" fill="#e2e8f0" font-family="Inter,sans-serif" font-size="13" font-weight="600">Top Acquisition Channels</text>
    <rect x="226" y="492" width="420" height="12" rx="6" fill="#0f172a"/><rect x="226" y="492" width="320" height="12" rx="6" fill="#0099ff"/>
    <rect x="226" y="520" width="420" height="12" rx="6" fill="#0f172a"/><rect x="226" y="520" width="248" height="12" rx="6" fill="#22c55e"/>
    <rect x="226" y="548" width="420" height="12" rx="6" fill="#0f172a"/><rect x="226" y="548" width="168" height="12" rx="6" fill="#a855f7"/>
  </svg>`);
}

export function makeMobileAppScreenSvg(): string {
  return encSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="460" height="920" viewBox="0 0 460 920">
    <defs>
      <linearGradient id="card1" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0099ff"/><stop offset="100%" stop-color="#6366f1"/></linearGradient>
    </defs>
    <rect width="460" height="920" fill="#09090b"/>
    <text x="28" y="64" fill="#a1a1aa" font-family="Inter,sans-serif" font-size="13">Good evening</text>
    <text x="28" y="96" fill="#ffffff" font-family="Inter,sans-serif" font-size="24" font-weight="800">Studio Balance</text>
    <rect x="28" y="124" width="404" height="196" rx="24" fill="url(#card1)"/>
    <text x="52" y="164" fill="rgba(255,255,255,0.8)" font-family="Inter,sans-serif" font-size="13" font-weight="600">Total Revenue</text>
    <text x="52" y="218" fill="#ffffff" font-family="Inter,sans-serif" font-size="40" font-weight="800">$24,680.50</text>
    <rect x="52" y="252" width="118" height="36" rx="18" fill="rgba(255,255,255,0.22)"/>
    <text x="111" y="275" text-anchor="middle" fill="#ffffff" font-family="Inter,sans-serif" font-size="13" font-weight="700">+18.4% ↑</text>
    <text x="28" y="366" fill="#ffffff" font-family="Inter,sans-serif" font-size="16" font-weight="700">Quick Actions</text>
    <rect x="28" y="388" width="124" height="84" rx="16" fill="#18181b" stroke="#27272a"/>
    <circle cx="90" cy="418" r="14" fill="#0099ff" fill-opacity="0.25"/><text x="90" y="454" text-anchor="middle" fill="#e4e4e7" font-family="Inter,sans-serif" font-size="12">Transfer</text>
    <rect x="168" y="388" width="124" height="84" rx="16" fill="#18181b" stroke="#27272a"/>
    <circle cx="230" cy="418" r="14" fill="#22c55e" fill-opacity="0.25"/><text x="230" y="454" text-anchor="middle" fill="#e4e4e7" font-family="Inter,sans-serif" font-size="12">Request</text>
    <rect x="308" y="388" width="124" height="84" rx="16" fill="#18181b" stroke="#27272a"/>
    <circle cx="370" cy="418" r="14" fill="#a855f7" fill-opacity="0.25"/><text x="370" y="454" text-anchor="middle" fill="#e4e4e7" font-family="Inter,sans-serif" font-size="12">Insights</text>
    <text x="28" y="518" fill="#ffffff" font-family="Inter,sans-serif" font-size="16" font-weight="700">Recent Payouts</text>
    <rect x="28" y="540" width="404" height="72" rx="16" fill="#18181b"/>
    <circle cx="64" cy="576" r="18" fill="#22c55e" fill-opacity="0.2"/><text x="96" y="571" fill="#fff" font-family="Inter,sans-serif" font-size="14" font-weight="600">Design Subscription</text><text x="96" y="592" fill="#71717a" font-family="Inter,sans-serif" font-size="12">Today, 14:20</text><text x="412" y="581" text-anchor="end" fill="#22c55e" font-family="Inter,sans-serif" font-size="14" font-weight="700">+$1,290</text>
    <rect x="28" y="626" width="404" height="72" rx="16" fill="#18181b"/>
    <circle cx="64" cy="662" r="18" fill="#38bdf8" fill-opacity="0.2"/><text x="96" y="657" fill="#fff" font-family="Inter,sans-serif" font-size="14" font-weight="600">Template Marketplace</text><text x="96" y="678" fill="#71717a" font-family="Inter,sans-serif" font-size="12">Yesterday</text><text x="412" y="667" text-anchor="end" fill="#22c55e" font-family="Inter,sans-serif" font-size="14" font-weight="700">+$640</text>
    <rect x="28" y="712" width="404" height="72" rx="16" fill="#18181b"/>
    <circle cx="64" cy="748" r="18" fill="#f59e0b" fill-opacity="0.2"/><text x="96" y="743" fill="#fff" font-family="Inter,sans-serif" font-size="14" font-weight="600">Cloud Hosting</text><text x="96" y="764" fill="#71717a" font-family="Inter,sans-serif" font-size="12">Jun 14</text><text x="412" y="753" text-anchor="end" fill="#f4f4f5" font-family="Inter,sans-serif" font-size="14" font-weight="700">-$48</text>
    <rect x="28" y="832" width="404" height="60" rx="30" fill="#18181b" stroke="#27272a"/>
    <circle cx="110" cy="862" r="8" fill="#0099ff"/><circle cx="230" cy="862" r="8" fill="#52525b"/><circle cx="350" cy="862" r="8" fill="#52525b"/>
  </svg>`);
}

export function makeStorefrontScreenSvg(): string {
  return encSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600">
    <rect width="900" height="600" fill="#f8fafc"/>
    <rect width="900" height="64" fill="#ffffff"/><line x1="0" y1="64" x2="900" y2="64" stroke="#e2e8f0"/>
    <text x="44" y="40" fill="#0f172a" font-family="Inter,sans-serif" font-size="18" font-weight="800">ATELIER</text>
    <text x="340" y="38" fill="#475569" font-family="Inter,sans-serif" font-size="13">New Arrivals</text>
    <text x="448" y="38" fill="#475569" font-family="Inter,sans-serif" font-size="13">Collections</text>
    <text x="546" y="38" fill="#475569" font-family="Inter,sans-serif" font-size="13">Editorial</text>
    <rect x="760" y="18" width="96" height="30" rx="15" fill="#0f172a"/><text x="808" y="37" text-anchor="middle" fill="#fff" font-family="Inter,sans-serif" font-size="12" font-weight="600">Cart (2)</text>
    <rect x="44" y="96" width="812" height="248" rx="20" fill="#0f172a"/>
    <text x="84" y="160" fill="#38bdf8" font-family="Inter,sans-serif" font-size="12" font-weight="700" letter-spacing="2">AUTUMN CAPSULE</text>
    <text x="84" y="216" fill="#ffffff" font-family="Inter,sans-serif" font-size="38" font-weight="800">Minimal Objects for Daily Rituals</text>
    <rect x="84" y="252" width="150" height="44" rx="22" fill="#ffffff"/><text x="159" y="279" text-anchor="middle" fill="#0f172a" font-family="Inter,sans-serif" font-size="13" font-weight="700">Shop Collection</text>
    <rect x="44" y="372" width="256" height="196" rx="16" fill="#ffffff" stroke="#e2e8f0"/><rect x="60" y="388" width="224" height="114" rx="10" fill="#dbeafe"/><text x="60" y="528" fill="#0f172a" font-family="Inter,sans-serif" font-size="14" font-weight="700">Ceramic Pour-Over</text><text x="60" y="550" fill="#64748b" font-family="Inter,sans-serif" font-size="13">$68.00</text>
    <rect x="322" y="372" width="256" height="196" rx="16" fill="#ffffff" stroke="#e2e8f0"/><rect x="338" y="388" width="224" height="114" rx="10" fill="#fce7f3"/><text x="338" y="528" fill="#0f172a" font-family="Inter,sans-serif" font-size="14" font-weight="700">Linen Desk Folio</text><text x="338" y="550" fill="#64748b" font-family="Inter,sans-serif" font-size="13">$94.00</text>
    <rect x="600" y="372" width="256" height="196" rx="16" fill="#ffffff" stroke="#e2e8f0"/><rect x="616" y="388" width="224" height="114" rx="10" fill="#dcfce7"/><text x="616" y="528" fill="#0f172a" font-family="Inter,sans-serif" font-size="14" font-weight="700">Botanical Diffuser</text><text x="616" y="550" fill="#64748b" font-family="Inter,sans-serif" font-size="13">$52.00</text>
  </svg>`);
}

export function makeAiWorkspaceScreenSvg(): string {
  return encSvg(`<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600" viewBox="0 0 900 600">
    <defs><linearGradient id="orb" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stop-color="#0099ff"/><stop offset="100%" stop-color="#a855f7"/></linearGradient></defs>
    <rect width="900" height="600" fill="#0b0c10"/>
    <circle cx="450" cy="180" r="52" fill="url(#orb)" fill-opacity="0.9"/>
    <text x="450" y="274" text-anchor="middle" fill="#ffffff" font-family="Inter,sans-serif" font-size="28" font-weight="700">What would you like to design today?</text>
    <rect x="150" y="314" width="600" height="104" rx="18" fill="#161822" stroke="#2d3244"/>
    <text x="180" y="352" fill="#9ca3af" font-family="Inter,sans-serif" font-size="14">Create a SaaS launch carousel with dark glassmorphic product mockups...</text>
    <rect x="628" y="366" width="102" height="36" rx="10" fill="url(#orb)"/>
    <text x="679" y="389" text-anchor="middle" fill="#fff" font-family="Inter,sans-serif" font-size="13" font-weight="700">Generate</text>
    <rect x="150" y="446" width="186" height="84" rx="14" fill="#161822" stroke="#252836"/><text x="170" y="484" fill="#e5e7eb" font-family="Inter,sans-serif" font-size="13" font-weight="600">Product Launch Deck</text><text x="170" y="508" fill="#6b7280" font-family="Inter,sans-serif" font-size="11">16:9 • 8 slides</text>
    <rect x="357" y="446" width="186" height="84" rx="14" fill="#161822" stroke="#252836"/><text x="377" y="484" fill="#e5e7eb" font-family="Inter,sans-serif" font-size="13" font-weight="600">Mobile App Promo</text><text x="377" y="508" fill="#6b7280" font-family="Inter,sans-serif" font-size="11">9:16 • Mockup</text>
    <rect x="564" y="446" width="186" height="84" rx="14" fill="#161822" stroke="#252836"/><text x="584" y="484" fill="#e5e7eb" font-family="Inter,sans-serif" font-size="13" font-weight="600">KPI Quarterly Report</text><text x="584" y="508" fill="#6b7280" font-family="Inter,sans-serif" font-size="11">Chart + Table</text>
  </svg>`);
}

export const PROCEDURAL_UI_SCREENS: RealAssetItem[] = [
  {
    id: 'ui-saas-analytics',
    title: 'SaaS Revenue Dashboard',
    category: 'ui-screen',
    src: makeSaasAnalyticsScreenSvg(),
    thumb: makeSaasAnalyticsScreenSvg(),
    sourceLabel: 'Procedural UI',
    aspect: 1.5,
    tags: ['saas', 'dashboard', 'analytics', 'dark', 'charts', 'laptop', 'desktop'],
  },
  {
    id: 'ui-mobile-fintech',
    title: 'Mobile Wallet App',
    category: 'ui-screen',
    src: makeMobileAppScreenSvg(),
    thumb: makeMobileAppScreenSvg(),
    sourceLabel: 'Procedural UI',
    aspect: 0.5,
    tags: ['mobile', 'phone', 'app', 'fintech', 'ios', 'android'],
  },
  {
    id: 'ui-storefront-web',
    title: 'Modern Commerce Storefront',
    category: 'ui-screen',
    src: makeStorefrontScreenSvg(),
    thumb: makeStorefrontScreenSvg(),
    sourceLabel: 'Procedural UI',
    aspect: 1.5,
    tags: ['shop', 'ecommerce', 'store', 'browser', 'web', 'light'],
  },
  {
    id: 'ui-ai-workspace',
    title: 'AI Copilot Workspace',
    category: 'ui-screen',
    src: makeAiWorkspaceScreenSvg(),
    thumb: makeAiWorkspaceScreenSvg(),
    sourceLabel: 'Procedural UI',
    aspect: 1.5,
    tags: ['ai', 'workspace', 'copilot', 'prompt', 'dark', 'browser'],
  },
];

export const BUNDLED_PEXELS_AND_CC0_PHOTOS: RealAssetItem[] = [
  { id: 'px-arch-white', title: 'White Geometric Architecture', category: 'photo', src: resolveHfAssetUrl('template-assets/pexels/architecture-white.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/architecture-white.jpg'), sourceLabel: 'Pexels (HF)', sourceUrl: 'https://www.pexels.com/photo/modern-architecture-with-white-geometric-facade-29585706/', aspect: 1.5, tags: ['architecture', 'minimal', 'building', 'white', 'modern'] },
  { id: 'px-arch-mono', title: 'Monochrome Facade', category: 'photo', src: resolveHfAssetUrl('template-assets/pexels/architecture-monochrome.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/architecture-monochrome.jpg'), sourceLabel: 'Pexels (HF)', sourceUrl: 'https://www.pexels.com/photo/modern-architectural-facade-in-black-and-white-31024672/', aspect: 0.75, tags: ['architecture', 'monochrome', 'black', 'editorial'] },
  { id: 'px-coffee-sun', title: 'Morning Coffee in Sunlight', category: 'lifestyle', src: resolveHfAssetUrl('template-assets/pexels/coffee-sunlight.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/coffee-sunlight.jpg'), sourceLabel: 'Pexels (HF)', sourceUrl: 'https://www.pexels.com/photo/coffee-cup-on-tray-in-sunlight-11325318/', aspect: 0.75, tags: ['coffee', 'cafe', 'lifestyle', 'warm'] },
  { id: 'px-french-press', title: 'French Press & Mug', category: 'lifestyle', src: resolveHfAssetUrl('template-assets/pexels/french-press-coffee.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/french-press-coffee.jpg'), sourceLabel: 'Pexels (HF)', sourceUrl: 'https://www.pexels.com/photo/a-french-press-and-a-mug-on-the-table-18090557/', aspect: 1.29, tags: ['coffee', 'table', 'morning'] },
  { id: 'px-cosmetics', title: 'Minimal Cosmetics Still Life', category: 'product', src: resolveHfAssetUrl('template-assets/pexels/cosmetic-tubes.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/cosmetic-tubes.jpg'), sourceLabel: 'Pexels (HF)', sourceUrl: 'https://www.pexels.com/photo/tubes-of-cosmetics-to-makeup-and-a-makeup-brush-12969358/', aspect: 1.5, tags: ['product', 'cosmetics', 'beauty', 'brand'] },
  { id: 'px-nail-polish', title: 'Botanical Tray Bottles', category: 'product', src: resolveHfAssetUrl('template-assets/pexels/nail-polish.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/nail-polish.jpg'), sourceLabel: 'Pexels (HF)', sourceUrl: 'https://www.pexels.com/photo/two-small-bottle-on-a-wooden-tray-20849460/', aspect: 0.67, tags: ['product', 'beauty', 'minimal'] },
  { id: 'px-flower-daisies', title: 'Pink African Daisies', category: 'lifestyle', src: resolveHfAssetUrl('template-assets/pexels/flower-daisies-pink.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/flower-daisies-pink.jpg'), sourceLabel: 'Pexels (HF)', aspect: 0.75, tags: ['flowers', 'pink', 'nature', 'spring'] },
  { id: 'px-chrysanthemum', title: 'Indoor Chrysanthemums', category: 'lifestyle', src: resolveHfAssetUrl('template-assets/pexels/chrysanthemum-bouquet.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/chrysanthemum-bouquet.jpg'), sourceLabel: 'Pexels (HF)', aspect: 0.67, tags: ['flowers', 'bouquet', 'nature'] },
  { id: 'px-autumn', title: 'Autumn Still Life', category: 'lifestyle', src: resolveHfAssetUrl('template-assets/pexels/autumn-still-life.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/autumn-still-life.jpg'), sourceLabel: 'Pexels (HF)', aspect: 1.5, tags: ['autumn', 'still life', 'editorial'] },
  { id: 'px-rustic', title: 'Artisan Bakery Table', category: 'lifestyle', src: resolveHfAssetUrl('template-assets/pexels/rustic-still-life.jpg'), thumb: resolveHfAssetUrl('template-assets/pexels/rustic-still-life.jpg'), sourceLabel: 'Pexels (HF)', aspect: 1.49, tags: ['food', 'bakery', 'rustic'] },
  { id: 'cc0-loft', title: 'Modern Loft Interior', category: 'photo', src: resolveHfAssetUrl('template-assets/open-licensed/loft-interior.jpg'), thumb: resolveHfAssetUrl('template-assets/open-licensed/loft-interior.jpg'), sourceLabel: 'CC0 Open Photo', aspect: 1.5, tags: ['interior', 'loft', 'architecture', 'home'] },
  { id: 'cc0-coffee', title: 'Film & Cafe Story', category: 'lifestyle', src: resolveHfAssetUrl('template-assets/open-licensed/coffee-cafe.jpg'), thumb: resolveHfAssetUrl('template-assets/open-licensed/coffee-cafe.jpg'), sourceLabel: 'CC0 Open Photo', aspect: 0.78, tags: ['coffee', 'film', 'polaroid', 'cafe'] },
  { id: 'cc0-barcelona', title: 'Barcelona Editorial Facade', category: 'photo', src: resolveHfAssetUrl('template-assets/open-licensed/barcelona-building.jpg'), thumb: resolveHfAssetUrl('template-assets/open-licensed/barcelona-building.jpg'), sourceLabel: 'CC0 Open Photo', aspect: 1.78, tags: ['city', 'travel', 'architecture'] },
  { id: 'cc0-floral', title: 'Florist Bouquet', category: 'lifestyle', src: resolveHfAssetUrl('template-assets/open-licensed/floral-bouquet.jpg'), thumb: resolveHfAssetUrl('template-assets/open-licensed/floral-bouquet.jpg'), sourceLabel: 'CC0 Open Photo', aspect: 1.5, tags: ['floral', 'shop', 'flowers'] },
  { id: 'pack-deck-arch', title: 'Deck Architecture', category: 'photo', src: resolveHfAssetUrl('packs/doory-photos/deck-architecture.webp'), thumb: resolveHfAssetUrl('packs/doory-photos/deck-architecture.webp'), sourceLabel: 'Studio Pack', aspect: 1.5, tags: ['architecture', 'business', 'deck'] },
  { id: 'pack-portrait', title: 'Founder Studio Portrait', category: 'photo', src: resolveHfAssetUrl('packs/doory-photos/resume-portrait.webp'), thumb: resolveHfAssetUrl('packs/doory-photos/resume-portrait.webp'), sourceLabel: 'Studio Pack', aspect: 0.8, tags: ['portrait', 'creator', 'headshot'] },
  { id: 'pack-rooftop', title: 'Team Rooftop Gathering', category: 'lifestyle', src: resolveHfAssetUrl('packs/doory-photos/rooftop-friends.webp'), thumb: resolveHfAssetUrl('packs/doory-photos/rooftop-friends.webp'), sourceLabel: 'Studio Pack', aspect: 1.5, tags: ['team', 'lifestyle', 'social'] },
  { id: 'pack-sale', title: 'Retail Commerce Bags', category: 'product', src: resolveHfAssetUrl('packs/doory-photos/sale-bags.webp'), thumb: resolveHfAssetUrl('packs/doory-photos/sale-bags.webp'), sourceLabel: 'Studio Pack', aspect: 1.33, tags: ['retail', 'sale', 'commerce', 'product'] },
  { id: 'shot-products', title: 'Studio Product Lighting', category: 'product', src: '/home/shots/products.webp', thumb: '/home/shots/products.webp', sourceLabel: 'Studio Showcase', aspect: 1.33, tags: ['product', 'studio', 'bottle', 'commerce'] },
  { id: 'shot-jewellery', title: 'Luxury Jewellery Close-Up', category: 'product', src: '/home/shots/jewellery.webp', thumb: '/home/shots/jewellery.webp', sourceLabel: 'Studio Showcase', aspect: 1.33, tags: ['jewellery', 'luxury', 'product'] },
  { id: 'shot-food', title: 'Editorial Food Plate', category: 'lifestyle', src: '/home/shots/food.webp', thumb: '/home/shots/food.webp', sourceLabel: 'Studio Showcase', aspect: 1.33, tags: ['food', 'restaurant', 'menu'] },
  { id: 'shot-automotive', title: 'Automotive Studio Shot', category: 'product', src: '/home/shots/automotive.webp', thumb: '/home/shots/automotive.webp', sourceLabel: 'Studio Showcase', aspect: 1.33, tags: ['car', 'automotive', 'dark'] },
];

export const ALL_REAL_ASSETS: RealAssetItem[] = [
  ...PROCEDURAL_UI_SCREENS,
  ...BUNDLED_PEXELS_AND_CC0_PHOTOS,
];

export function filterLocalRealAssets(query: string, category?: RealAssetItem['category'] | 'all'): RealAssetItem[] {
  const q = query.trim().toLowerCase();
  return ALL_REAL_ASSETS.filter((item) => {
    if (category && category !== 'all' && item.category !== category) return false;
    if (!q) return true;
    return (
      item.title.toLowerCase().includes(q) ||
      item.tags.some((t) => t.includes(q)) ||
      item.sourceLabel.toLowerCase().includes(q)
    );
  });
}
