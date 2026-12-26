import type { ChartKind, SheetSpec } from '@/components/bgremove/elementSpecs';
import { STUDIO_SHEET_TEMPLATES } from '../../lib/studioSheetCatalog';
import type { StudioTemplateDefinition } from './studioTemplates';

type LayerDraft = StudioTemplateDefinition['layers'][number];

interface DomainSheetConfig {
  id: string;
  title: string;
  eyebrow: string;
  subtitle: string;
  bg: string;
  cardBg: string;
  accent: string;
  ink: string;
  muted: string;
  photoSrc: string;
  ratio: '16:9' | 'A4';
  sheetId: string;
  chartKind: ChartKind;
  chartTitle: string;
  chartLabels: string[];
  chartValues: number[];
  kpis: { label: string; value: string; delta: string }[];
  referralNote: string;
  tags: string[];
}

function getSheetSpec(id: string): SheetSpec {
  const found = STUDIO_SHEET_TEMPLATES.find((s) => s.id === id);
  return found
    ? found.sheet
    : STUDIO_SHEET_TEMPLATES[0].sheet;
}

function buildDomainDashboard(cfg: DomainSheetConfig): StudioTemplateDefinition {
  const sheet = getSheetSpec(cfg.sheetId);
  const isLight = cfg.bg.startsWith('#f') || cfg.bg.startsWith('#e') || cfg.bg.startsWith('#w');
  const cardBorder = isLight ? 'rgba(15,23,42,0.12)' : 'rgba(255,255,255,0.12)';
  const layers: LayerDraft[] =
    cfg.ratio === '16:9'
      ? [
          // Top hero banner with real domain photograph + dark scrim
          { kind: 'image', name: 'Hero photo', x: 0, y: 0, w: 1, h: 0.25, src: cfg.photoSrc, objectFit: 'cover', color: '#000000', opacity: 0.42 },
          { kind: 'rect', name: 'Hero accent bar', x: 0, y: 0.245, w: 1, h: 0.01, color: cfg.accent },
          {
            kind: 'text', name: 'Eyebrow', x: 0.04, y: 0.04, w: 0.55, h: 0.045,
            text: cfg.eyebrow, fontFamily: 'IBM Plex Mono', fontSizeScale: 0.016,
            fontWeight: '700', letterSpacing: 4, color: cfg.accent, align: 'left',
          },
          {
            kind: 'text', name: 'Dashboard Title', x: 0.04, y: 0.09, w: 0.72, h: 0.09,
            text: cfg.title, fontFamily: 'Plus Jakarta Sans', fontSizeScale: 0.042,
            fontWeight: '900', color: '#ffffff', align: 'left',
          },
          {
            kind: 'text', name: 'Subtitle', x: 0.04, y: 0.175, w: 0.72, h: 0.05,
            text: cfg.subtitle, fontFamily: 'Inter', fontSizeScale: 0.018,
            fontWeight: '500', color: '#e2e8f0', align: 'left',
          },
          // 3 KPI Summary Cards
          ...cfg.kpis.slice(0, 3).flatMap((kpi, i): LayerDraft[] => {
            const kx = 0.04 + i * 0.313;
            return [
              { kind: 'rect', name: `KPI card ${i + 1}`, x: kx, y: 0.285, w: 0.293, h: 0.145, color: cfg.cardBg, strokeColor: cardBorder, strokeWidth: 1.5, borderRadius: 14 },
              { kind: 'rect', name: `KPI top accent ${i + 1}`, x: kx, y: 0.285, w: 0.293, h: 0.008, color: cfg.accent, borderRadius: 4 },
              { kind: 'text', name: `KPI label ${i + 1}`, x: kx + 0.02, y: 0.305, w: 0.25, h: 0.035, text: kpi.label, fontFamily: 'Inter', fontSizeScale: 0.014, fontWeight: '700', letterSpacing: 1.5, color: cfg.muted, align: 'left', uppercase: true },
              { kind: 'text', name: `KPI val ${i + 1}`, x: kx + 0.02, y: 0.34, w: 0.25, h: 0.055, text: kpi.value, fontFamily: 'Plus Jakarta Sans', fontSizeScale: 0.034, fontWeight: '900', color: cfg.ink, align: 'left' },
              { kind: 'text', name: `KPI delta ${i + 1}`, x: kx + 0.02, y: 0.393, w: 0.25, h: 0.03, text: kpi.delta, fontFamily: 'IBM Plex Mono', fontSizeScale: 0.013, fontWeight: '700', color: cfg.accent, align: 'left' },
            ];
          }),
          // Styled Sheet (left 58%)
          {
            kind: 'element', name: 'Data Sheet', elementType: 'shape', elementKind: 'sheet',
            x: 0.04, y: 0.46, w: 0.57, h: 0.43, color: cfg.accent, sheet,
          },
          // Live ECharts Visualization (right 33%)
          {
            kind: 'element', name: 'Chart', elementType: 'shape', elementKind: 'chart',
            x: 0.63, y: 0.46, w: 0.33, h: 0.43, color: cfg.accent,
            chart: {
              kind: cfg.chartKind,
              title: cfg.chartTitle,
              labels: cfg.chartLabels,
              values: cfg.chartValues,
              palette: [cfg.accent, '#38bdf8', '#a855f7', '#fbbf24', '#fb7185'],
            },
          },
          // Bottom referral / contact footer strip
          {
            kind: 'text', name: 'Referral note', x: 0.04, y: 0.92, w: 0.92, h: 0.045,
            text: cfg.referralNote, fontFamily: 'IBM Plex Mono', fontSizeScale: 0.014,
            fontWeight: '600', color: cfg.muted, align: 'left',
          },
        ]
      : [
          // A4 Vertical Visual Business Report + Sheet
          { kind: 'image', name: 'Cover banner', x: 0, y: 0, w: 1, h: 0.2, src: cfg.photoSrc, objectFit: 'cover', color: '#000000', opacity: 0.88 },
          { kind: 'rect', name: 'Banner scrim', x: 0, y: 0, w: 1, h: 0.2, color: '#09090b', opacity: 0.52 },
          { kind: 'rect', name: 'Accent rule', x: 0, y: 0.197, w: 1, h: 0.008, color: cfg.accent },
          {
            kind: 'text', name: 'Eyebrow', x: 0.07, y: 0.045, w: 0.86, h: 0.03,
            text: cfg.eyebrow, fontFamily: 'IBM Plex Mono', fontSizeScale: 0.02,
            fontWeight: '700', letterSpacing: 4, color: cfg.accent, align: 'left',
          },
          {
            kind: 'text', name: 'Report Title', x: 0.07, y: 0.085, w: 0.86, h: 0.055,
            text: cfg.title, fontFamily: 'Plus Jakarta Sans', fontSizeScale: 0.048,
            fontWeight: '900', color: '#ffffff', align: 'left',
          },
          {
            kind: 'text', name: 'Subtitle', x: 0.07, y: 0.145, w: 0.86, h: 0.035,
            text: cfg.subtitle, fontFamily: 'Inter', fontSizeScale: 0.02,
            fontWeight: '500', color: '#e2e8f0', align: 'left',
          },
          ...cfg.kpis.slice(0, 3).flatMap((kpi, i): LayerDraft[] => {
            const kx = 0.07 + i * 0.295;
            return [
              { kind: 'rect', name: `KPI card ${i + 1}`, x: kx, y: 0.23, w: 0.27, h: 0.095, color: cfg.cardBg, strokeColor: cardBorder, strokeWidth: 1.5, borderRadius: 12 },
              { kind: 'text', name: `KPI label ${i + 1}`, x: kx + 0.02, y: 0.244, w: 0.23, h: 0.024, text: kpi.label, fontFamily: 'Inter', fontSizeScale: 0.015, fontWeight: '700', color: cfg.muted, align: 'left', uppercase: true },
              { kind: 'text', name: `KPI val ${i + 1}`, x: kx + 0.02, y: 0.268, w: 0.23, h: 0.032, text: kpi.value, fontFamily: 'Plus Jakarta Sans', fontSizeScale: 0.034, fontWeight: '900', color: cfg.ink, align: 'left' },
              { kind: 'text', name: `KPI delta ${i + 1}`, x: kx + 0.02, y: 0.301, w: 0.23, h: 0.02, text: kpi.delta, fontFamily: 'IBM Plex Mono', fontSizeScale: 0.014, fontWeight: '700', color: cfg.accent, align: 'left' },
            ];
          }),
          {
            kind: 'element', name: 'Styled Sheet', elementType: 'shape', elementKind: 'sheet',
            x: 0.07, y: 0.355, w: 0.86, h: 0.3, color: cfg.accent, sheet,
          },
          {
            kind: 'element', name: 'Visual Chart', elementType: 'shape', elementKind: 'chart',
            x: 0.07, y: 0.68, w: 0.86, h: 0.21, color: cfg.accent,
            chart: {
              kind: cfg.chartKind,
              title: cfg.chartTitle,
              labels: cfg.chartLabels,
              values: cfg.chartValues,
              palette: [cfg.accent, '#38bdf8', '#a855f7', '#fbbf24', '#fb7185'],
            },
          },
          { kind: 'rect', name: 'Footer line', x: 0.07, y: 0.915, w: 0.86, h: 0.0025, color: cfg.accent, opacity: 0.5 },
          {
            kind: 'text', name: 'Referral footer', x: 0.07, y: 0.93, w: 0.86, h: 0.04,
            text: cfg.referralNote, fontFamily: 'IBM Plex Mono', fontSizeScale: 0.015,
            fontWeight: '600', color: cfg.muted, align: 'left',
          },
        ];

  return {
    id: `sheet-dash-${cfg.id}`,
    title: cfg.title,
    bg: cfg.bg,
    accent: cfg.accent,
    eyebrow: cfg.eyebrow,
    headline: cfg.title,
    headlineFont: 'Plus Jakarta Sans',
    ink: cfg.ink,
    category: cfg.ratio === 'A4' ? 'document' : 'presentation',
    ratio: cfg.ratio,
    platforms: cfg.ratio === 'A4' ? ['docs'] : ['presentation'],
    tags: ['sheet', 'spreadsheet', 'dashboard', 'business', 'chart', ...cfg.tags],
    layers,
  };
}

/** 16 domain-authentic Visual Sheet & Business Dashboard templates (photos + KPIs + charts + formatted Sheets). */
export const DOMAIN_SHEET_TEMPLATES: StudioTemplateDefinition[] = [
  buildDomainDashboard({
    id: 'saas-mrr', title: 'SaaS MRR & Growth Sheet', eyebrow: 'FINANCE · EXECUTIVE DECK',
    subtitle: 'Monthly recurring revenue, churn breakdown & net growth forecast.',
    bg: '#090d1a', cardBg: '#12182b', accent: '#22d3ee', ink: '#f8fafc', muted: '#94a3b8',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/packs/doory-photos/deck-architecture.webp', ratio: '16:9', sheetId: 'sht-saas-mrr',
    chartKind: 'area', chartTitle: 'Net MRR Trend ($K)', chartLabels: ['Oct', 'Nov', 'Dec'], chartValues: [16.3, 20.7, 27.4],
    kpis: [{ label: 'Net MRR', value: '$27,400', delta: '+32.4% MoM' }, { label: 'New ARR', value: '$849K', delta: '148 teams' }, { label: 'Net Retention', value: '118%', delta: '▲ +4.2 pts' }],
    referralNote: 'Owner: Finance Ops · finance@pixelify.app · Referral source: Product-Led Inbound',
    tags: ['saas', 'finance', 'mrr'],
  }),
  buildDomainDashboard({
    id: 'realestate-pnl', title: 'Property P&L & Referrals', eyebrow: 'REAL ESTATE · PORTFOLIO',
    subtitle: 'Quarterly rental income, operating cost & broker referral summary.',
    bg: '#f8fafc', cardBg: '#ffffff', accent: '#0f2957', ink: '#0f172a', muted: '#64748b',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/architecture-white.jpg', ratio: 'A4', sheetId: 'sht-fin-pnl',
    chartKind: 'column', chartTitle: 'Q1 vs Q2 Revenue ($)', chartLabels: ['Q1 Rev', 'Q1 Net', 'Q2 Rev', 'Q2 Net'], chartValues: [48000, 9500, 62500, 17800],
    kpis: [{ label: 'Q2 Revenue', value: '$62,500', delta: '+30.2% QoQ' }, { label: 'Net Profit', value: '$17,800', delta: '28.5% margin' }, { label: 'Referrals', value: '14 Leads', delta: '3 closed' }],
    referralNote: 'Broker Referral: Northstar Realty · referrals@northstar.co · Updated Q2 2026',
    tags: ['real-estate', 'finance', 'pnl'],
  }),
  buildDomainDashboard({
    id: 'cafe-budget', title: 'Cafe Weekly Cost Sheet', eyebrow: 'HOSPITALITY · OPERATIONS',
    subtitle: 'Track ingredients, staffing variance, and retail cafe margins.',
    bg: '#fffaf5', cardBg: '#ffffff', accent: '#c2410c', ink: '#292524', muted: '#78716c',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/coffee-sunlight.jpg', ratio: 'A4', sheetId: 'sht-fin-monthly-budget',
    chartKind: 'bar', chartTitle: 'Budget vs Actual ($)', chartLabels: ['Housing', 'Food', 'Tools', 'Travel'], chartValues: [2200, 580, 210, 320],
    kpis: [{ label: 'Total Spend', value: '$3,310', delta: '$120 under' }, { label: 'Food Cost', value: '27.4%', delta: 'Target < 30%' }, { label: 'Daily Avg', value: '$1,420', delta: '+11% vs LW' }],
    referralNote: 'Supplier Referral: Hearth Roasters · orders@hearth.coffee · Wholesale Tier B',
    tags: ['cafe', 'food', 'budget'],
  }),
  buildDomainDashboard({
    id: 'skincare-inventory', title: 'Retail Inventory & Margins', eyebrow: 'E-COMMERCE · MERCH OPS',
    subtitle: 'Live SKU stock thresholds, reorder triggers & gross margin report.',
    bg: '#faf9f7', cardBg: '#ffffff', accent: '#059669', ink: '#064e3b', muted: '#6b7280',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/cosmetic-vessel.jpg', ratio: '16:9', sheetId: 'sht-inv-stock',
    chartKind: 'column', chartTitle: 'Units In Stock', chartLabels: ['Hoodie L', 'Ceramic Mug', 'Canvas Tote'], chartValues: [42, 18, 64],
    kpis: [{ label: 'Total Units', value: '124', delta: '3 active SKUs' }, { label: 'Avg Margin', value: '63%', delta: '▲ +2.1%' }, { label: 'Low Stock', value: '1 SKU', delta: 'Reorder Mug' }],
    referralNote: 'Warehouse: StudioBox Fulfillment · ops@studiobox.io · Next PO due Jan 05',
    tags: ['retail', 'inventory', 'ecommerce'],
  }),
  buildDomainDashboard({
    id: 'creator-sponsors', title: 'Creator Sponsorship Tracker', eyebrow: 'CREATOR · MEDIA KIT',
    subtitle: 'Signed brand deals, reach estimates, payout status & referral contacts.',
    bg: '#0f0a1a', cardBg: '#191229', accent: '#a855f7', ink: '#faf5ff', muted: '#a78bfa',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/packs/doory-photos/youtube-face.webp', ratio: '16:9', sheetId: 'sht-mkt-influencer',
    chartKind: 'bar', chartTitle: 'Sponsor Fee ($)', chartLabels: ['DesignWithSam', 'MotionCraft', 'PixelTalk'], chartValues: [3500, 1800, 1200],
    kpis: [{ label: 'Booked Fees', value: '$6,500', delta: '3 active brands' }, { label: 'Total Reach', value: '443K', delta: '4.9% CTR' }, { label: 'Referrals', value: '2 Intros', delta: 'Q1 pipeline' }],
    referralNote: 'Talent Agent: Maya Lin · partnerships@studio.co · Rate Card v2026',
    tags: ['creator', 'sponsorship', 'marketing'],
  }),
  buildDomainDashboard({
    id: 'sales-crm-pipeline', title: 'Sales CRM & Deal Pipeline', eyebrow: 'REVENUE · SALES OPS',
    subtitle: 'Active enterprise pipeline, win probability & partner referral tracking.',
    bg: '#0a0f1c', cardBg: '#121a2f', accent: '#6366f1', ink: '#f8fafc', muted: '#94a3b8',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/loft-interior.jpg', ratio: '16:9', sheetId: 'sht-crm-pipeline',
    chartKind: 'funnel', chartTitle: 'Pipeline by Deal ($)', chartLabels: ['Acme', 'Helios', 'Nebula', 'Velour'], chartValues: [48000, 36000, 22000, 18500],
    kpis: [{ label: 'Pipeline Value', value: '$124.5K', delta: '4 open deals' }, { label: 'Weighted ARR', value: '$89.9K', delta: '72% avg prob' }, { label: 'Win Rate', value: '38%', delta: '+6% YoY' }],
    referralNote: 'CRM Sync: Active Partner Referrals · sales@pixelify.app · Weekly forecast',
    tags: ['crm', 'sales', 'pipeline'],
  }),
  buildDomainDashboard({
    id: 'marketing-roas', title: 'Ad Campaign ROAS Report', eyebrow: 'GROWTH · PAID MEDIA',
    subtitle: 'Cross-channel ad spend, attributed revenue & ROAS efficiency.',
    bg: '#160814', cardBg: '#230e20', accent: '#f43f5e', ink: '#fff1f2', muted: '#fda4af',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/packs/doory-photos/rooftop-friends.webp', ratio: '16:9', sheetId: 'sht-mkt-campaigns',
    chartKind: 'column', chartTitle: 'Revenue by Channel ($)', chartLabels: ['Search', 'YouTube', 'IG Reels'], chartValues: [6800, 7900, 4100],
    kpis: [{ label: 'Total Spend', value: '$4,500', delta: 'Q4 budget' }, { label: 'Revenue', value: '$18,800', delta: '4.18× ROAS' }, { label: 'Top Channel', value: 'Search', delta: '5.67× ROAS' }],
    referralNote: 'Media Buyer: Growth Team · ads@pixelify.app · Attribution window: 30d click',
    tags: ['marketing', 'ads', 'roas'],
  }),
  buildDomainDashboard({
    id: 'agency-invoice-sheet', title: 'Freelancer Invoice & Job Cost', eyebrow: 'BILLING · STATEMENT',
    subtitle: 'Billable hours, invoice status pills, and client referral credits.',
    bg: '#ffffff', cardBg: '#f8fafc', accent: '#1d4ed8', ink: '#0f172a', muted: '#64748b',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/french-press-coffee.jpg', ratio: 'A4', sheetId: 'sht-fin-invoice-tracker',
    chartKind: 'column', chartTitle: 'Invoice Amounts ($)', chartLabels: ['Acme', 'Northwind', 'Solstice', 'Atelier'], chartValues: [4800, 3200, 1950, 5400],
    kpis: [{ label: 'Total Billed', value: '$15,350', delta: '4 invoices' }, { label: 'Collected', value: '$10,200', delta: '2 paid' }, { label: 'Action Needed', value: '$1,950', delta: '1 overdue' }],
    referralNote: 'Client Referral Credit: 10% off next sprint for referred studios · billing@studio.co',
    tags: ['invoice', 'freelance', 'billing'],
  }),
  buildDomainDashboard({
    id: 'hr-team-directory', title: 'HR Hiring & Team Directory', eyebrow: 'PEOPLE OPS · Q1',
    subtitle: 'Open roles, candidate scoring, and internal referral rewards.',
    bg: '#f8fafc', cardBg: '#ffffff', accent: '#7c3aed', ink: '#1e1b4b', muted: '#64748b',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/packs/doory-photos/resume-portrait.webp', ratio: 'A4', sheetId: 'sht-hr-roster',
    chartKind: 'donut', chartTitle: 'Headcount by Dept', chartLabels: ['Engineering', 'Design', 'Growth'], chartValues: [6, 4, 3],
    kpis: [{ label: 'Team Size', value: '13', delta: '4 active shown' }, { label: 'Open Roles', value: '3', delta: 'Final interviews' }, { label: 'Referral Bonus', value: '$2,500', delta: 'Per hire' }],
    referralNote: 'Internal Referral Desk: people@company.co · Priority review within 48h',
    tags: ['hr', 'team', 'hiring'],
  }),
  buildDomainDashboard({
    id: 'personal-budget-a4', title: 'Monthly Budget Planner', eyebrow: 'PERSONAL FINANCE',
    subtitle: 'Track budgeted vs actual spending across housing, food, and travel.',
    bg: '#f0fdf4', cardBg: '#ffffff', accent: '#10b981', ink: '#064e3b', muted: '#4b5563',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/produce-market.jpg', ratio: 'A4', sheetId: 'sht-fin-monthly-budget',
    chartKind: 'donut', chartTitle: 'Actual Spend Mix', chartLabels: ['Housing', 'Food', 'Tools', 'Travel'], chartValues: [2200, 580, 210, 320],
    kpis: [{ label: 'Budgeted', value: '$3,430', delta: 'Monthly plan' }, { label: 'Actual', value: '$3,310', delta: 'Under budget' }, { label: 'Saved', value: '$120', delta: '▲ +3.5%' }],
    referralNote: 'Tip: Pair with Savings Goal Tracker · Reviewed last Sunday of each month',
    tags: ['budget', 'personal', 'finance'],
  }),
  buildDomainDashboard({
    id: 'kanban-sprint', title: 'Product Launch Kanban Sheet', eyebrow: 'ENGINEERING · SPRINT',
    subtitle: 'Sprint tasks, story points, status badges & release readiness.',
    bg: '#0b0e14', cardBg: '#141923', accent: '#a855f7', ink: '#f8fafc', muted: '#94a3b8',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/architecture-monochrome.jpg', ratio: '16:9', sheetId: 'sht-prj-kanban',
    chartKind: 'bar', chartTitle: 'Story Points by Task', chartLabels: ['DepthText', 'Forms', 'Mockups', 'SVG QA'], chartValues: [8, 5, 8, 3],
    kpis: [{ label: 'Sprint Points', value: '24 pts', delta: '4 active items' }, { label: 'Completed', value: '8 pts', delta: '33% velocity' }, { label: 'Release', value: 'Jan 05', delta: 'On track' }],
    referralNote: 'Engineering Lead: Alex Rivera · sprint@pixelify.app · Standup daily 10:00 AM',
    tags: ['kanban', 'project', 'sprint'],
  }),
  buildDomainDashboard({
    id: 'ecom-orders', title: 'E-Commerce Fulfillment Sheet', eyebrow: 'LOGISTICS · ORDERS',
    subtitle: 'Carrier tracking, packing queue & daily fulfillment KPIs.',
    bg: '#fff7ed', cardBg: '#ffffff', accent: '#ea580c', ink: '#431407', muted: '#78716c',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/packs/doory-photos/sale-bags.webp', ratio: '16:9', sheetId: 'sht-inv-orders',
    chartKind: 'column', chartTitle: 'Orders by Status', chartLabels: ['Shipped', 'Packing', 'Delivered'], chartValues: [14, 6, 28],
    kpis: [{ label: 'Total Orders', value: '48', delta: 'Today batch' }, { label: 'On-Time Rate', value: '98.4%', delta: 'UPS / DHL' }, { label: 'Pending', value: '6', delta: 'Cutoff 4PM' }],
    referralNote: 'Fulfillment Partner: ShipFast 3PL · Refer a brand for $200 credit',
    tags: ['ecommerce', 'orders', 'logistics'],
  }),
  buildDomainDashboard({
    id: 'job-cost-estimator', title: 'Production Job Cost Sheet', eyebrow: 'PRINT & PACKAGING',
    subtitle: 'Line-item quote estimator, unit economics & vendor referral log.',
    bg: '#141417', cardBg: '#1d1d22', accent: '#f59e0b', ink: '#fef3c7', muted: '#a1a1aa',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/cosmetic-tubes.jpg', ratio: 'A4', sheetId: 'sht-inv-jobcost',
    chartKind: 'pie', chartTitle: 'Cost Share ($)', chartLabels: ['Print Run', 'Die-cut Box', 'Shipping'], chartValues: [900, 360, 140],
    kpis: [{ label: 'Est. Total', value: '$1,400', delta: '200 units' }, { label: 'Unit Cost', value: '$7.00', delta: 'Incl. freight' }, { label: 'Lead Time', value: '10 Days', delta: 'PrintCo' }],
    referralNote: 'Vendor Referral: PrintCo Studio · quotes@printco.io · Net 30 approved',
    tags: ['estimator', 'print', 'cost'],
  }),
  buildDomainDashboard({
    id: 'seo-rank-report', title: 'SEO Keyword & Traffic Sheet', eyebrow: 'CONTENT · ORGANIC',
    subtitle: 'Target keywords, search volume, ranking progress & priority matrix.',
    bg: '#061224', cardBg: '#0d1f3a', accent: '#38bdf8', ink: '#f0f9ff', muted: '#93c5fd',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/barcelona-building.jpg', ratio: '16:9', sheetId: 'sht-mkt-seo',
    chartKind: 'bar', chartTitle: 'Monthly Search Volume', chartLabels: ['3D Text', 'Mockup Tool', 'Forms', 'Fonts'], chartValues: [14800, 22400, 19200, 33100],
    kpis: [{ label: 'Total Volume', value: '89.5K', delta: '4 core terms' }, { label: 'Avg Rank', value: '#6.2', delta: '▲ +3 places' }, { label: 'Organic CTR', value: '6.8%', delta: '+1.4% MoM' }],
    referralNote: 'SEO Partner: Organic Labs · Backlink referrals tracked weekly',
    tags: ['seo', 'marketing', 'analytics'],
  }),
  buildDomainDashboard({
    id: 'investment-portfolio', title: 'Investment Portfolio Sheet', eyebrow: 'WEALTH · ALLOCATION',
    subtitle: 'Holdings value, share counts & diversified asset mix.',
    bg: '#09090b', cardBg: '#16161a', accent: '#f59e0b', ink: '#fef3c7', muted: '#a1a1aa',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/pexels/rustic-still-life.jpg', ratio: '16:9', sheetId: 'sht-fin-portfolio',
    chartKind: 'donut', chartTitle: 'Portfolio Mix ($)', chartLabels: ['VTI', 'AAPL', 'MSFT'], chartValues: [11600, 6000, 5160],
    kpis: [{ label: 'Total Value', value: '$22,760', delta: '+14.2% YTD' }, { label: 'Top Holding', value: 'VTI', delta: '51% weight' }, { label: 'Dividends', value: '$412/yr', delta: 'Est. yield' }],
    referralNote: 'Advisor Referral: Meridian Wealth · For illustrative planning only',
    tags: ['investment', 'portfolio', 'finance'],
  }),
  buildDomainDashboard({
    id: 'wedding-event-budget', title: 'Wedding & Event Budget Sheet', eyebrow: 'EVENTS · PLANNING',
    subtitle: 'Vendor deposits, category allocation & trusted referral directory.',
    bg: '#fffaf8', cardBg: '#ffffff', accent: '#be185d', ink: '#500724', muted: '#9f1239',
    photoSrc: 'https://huggingface.co/datasets/Pixelify/assets/resolve/main/template-assets/open-licensed/floral-bouquet.jpg', ratio: 'A4', sheetId: 'sht-fin-expense-log',
    chartKind: 'donut', chartTitle: 'Expense Split ($)', chartLabels: ['Venue/Office', 'Travel', 'Software', 'Other'], chartValues: [350, 420, 45, 185],
    kpis: [{ label: 'Total Logged', value: '$1,000', delta: '4 line items' }, { label: 'Remaining', value: '$4,000', delta: '80% open' }, { label: 'Vendors', value: '6', delta: 'Confirmed' }],
    referralNote: 'Preferred Florist Referral: Atelier Flora · hello@atelierflora.co',
    tags: ['wedding', 'event', 'budget'],
  }),
];
