/**
 * 43 formula-driven Sheet templates for Pixelify Studio Editor.
 *
 * Inspired by open-source spreadsheet/database ecosystems:
 * - Baserow (CRM, Project Trackers, Content Calendar, Budget)
 * - Grist (General Ledger, Investments, Recurring Tasks)
 * - NocoDB (Inventory, Pipeline, Ops Trackers)
 * - uzair166/free-spreadsheet-templates (Invoice Tracker, Job Costs, Logs)
 * - Univer (Formula-ready enterprise sheets)
 */

import type { SheetCellFormat, SheetSpec } from '@/components/bgremove/elementSpecs';

export type SheetTemplateCategory =
  | 'all'
  | 'finance'
  | 'crm'
  | 'project'
  | 'marketing'
  | 'hr'
  | 'inventory'
  | 'saas'
  | 'personal';

export const SHEET_TEMPLATE_CATEGORIES: { id: SheetTemplateCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'finance', label: 'Finance' },
  { id: 'crm', label: 'CRM' },
  { id: 'project', label: 'Projects' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'hr', label: 'HR' },
  { id: 'inventory', label: 'Inventory' },
  { id: 'saas', label: 'SaaS' },
  { id: 'personal', label: 'Personal' },
];

export interface StudioSheetTemplate {
  id: string;
  name: string;
  category: Exclude<SheetTemplateCategory, 'all'>;
  accentColor?: string;
  source?: string;
  sheet: SheetSpec;
}

const GREEN_STATUS = new Set([
  'paid', 'done', 'active', 'closed won', 'delivered', 'yes', 'signed', 'met', 'on track', 'fixed', 'booked', 'ready', 'approved',
]);
const AMBER_STATUS = new Set([
  'pending', 'wip', 'in progress', 'discovery', 'packing', 'close', 'briefing', 'sent', 'draft', 'scripting', 'scheduled', 'proposal', 'negotiation', 'final', 'onsite', 'screen', 'remote',
]);
const RED_STATUS = new Set([
  'overdue', 'no', 'open', 'todo', 'pto', 'high', 'risk',
]);

function autoFormatSheet(
  columns: string[],
  rawRows: (string | number)[][],
  accentColor: string,
  isLight: boolean
): { rows: string[][]; cellFormats: Record<string, SheetCellFormat>; formulas: Record<string, string> } {
  const cellFormats: Record<string, SheetCellFormat> = {};
  const formulas: Record<string, string> = {};

  // Bold domain-accented header row (row 0)
  columns.forEach((col, c) => {
    const isNumericCol = /budget|actual|variance|amount|revenue|cogs|cost|price|value|mrr|churn|arr|spend|roas|fee|payout|margin|cac|ltv|subtotal|q1|q2|qty|hours|rate|score|points|target|saved|left|total|inflow|outflow|net|prob|volume/i.test(col);
    cellFormats[`0:${c}`] = {
      bold: true,
      bgColor: accentColor,
      textColor: '#ffffff',
      align: isNumericCol ? 'right' : 'left',
    };
  });

  const rows = rawRows.map((row, rIdx) => {
    const rowKey = rIdx + 1;
    const isTotalRow = /total|net profit|avg|summary/i.test(String(row[0] ?? ''));
    return row.map((cell, cIdx) => {
      const str = String(cell);
      const colName = columns[cIdx] || '';
      const isMoneyCol = /budget|actual|variance|amount|revenue|cogs|cost|price|value|mrr|churn|arr|spend|fee|payout|margin|cac|ltv|subtotal|q1|q2|inflow|outflow|net|monthly|annual|billable|target|saved|left|closed|unit/i.test(colName);
      const isPercentCol = /prob|rate/i.test(colName) && !/\$/.test(colName);
      const lower = str.trim().toLowerCase();

      if (str.startsWith('=')) {
        formulas[`${rowKey}:${cIdx}`] = str;
      }

      const fmt: SheetCellFormat = {};
      if (isTotalRow) {
        fmt.bold = true;
        fmt.bgColor = isLight ? '#e2e8f0' : '#1e293b';
      }
      if (typeof cell === 'number' || str.startsWith('=')) {
        fmt.align = 'right';
        if (isMoneyCol) {
          fmt.type = 'currency';
          fmt.currency = '$';
          fmt.decimals = 0;
        } else if (isPercentCol && typeof cell === 'number' && cell <= 1) {
          fmt.type = 'percent';
          fmt.decimals = 0;
        } else if (typeof cell === 'number') {
          fmt.type = 'number';
        }
      } else if (GREEN_STATUS.has(lower)) {
        fmt.bgColor = isLight ? '#dcfce7' : '#052e16';
        fmt.textColor = isLight ? '#166534' : '#4ade80';
        fmt.bold = true;
        fmt.align = 'center';
      } else if (AMBER_STATUS.has(lower)) {
        fmt.bgColor = isLight ? '#fef3c7' : '#451a03';
        fmt.textColor = isLight ? '#92400e' : '#fbbf24';
        fmt.bold = true;
        fmt.align = 'center';
      } else if (RED_STATUS.has(lower)) {
        fmt.bgColor = isLight ? '#fee2e2' : '#450a0a';
        fmt.textColor = isLight ? '#991b1b' : '#f87171';
        fmt.bold = true;
        fmt.align = 'center';
      }

      if (Object.keys(fmt).length > 0) {
        cellFormats[`${rowKey}:${cIdx}`] = fmt;
      }
      return str;
    });
  });

  return { rows, cellFormats, formulas };
}

function makeSheet(
  id: string,
  name: string,
  category: Exclude<SheetTemplateCategory, 'all'>,
  columns: string[],
  rawRows: (string | number)[][],
  opts: Partial<SheetSpec> & { accentColor?: string; source?: string } = {}
): StudioSheetTemplate {
  const { source, accentColor = '#22c55e', ...overrides } = opts;
  const isLight = overrides.theme === 'light';
  const { rows, cellFormats, formulas } = autoFormatSheet(columns, rawRows, accentColor, isLight);
  return {
    id,
    name,
    category,
    accentColor,
    source,
    sheet: {
      title: name,
      columns,
      rows,
      showGridLetters: true,
      theme: 'dark',
      cellFormats,
      formulas,
      ...overrides,
    },
  };
}

function makeSocialCalendarTemplate(): StudioSheetTemplate {
  const statusPills: Record<string, string> = {
    'In progress': '#d97706',
    Done: '#16a34a',
    Blocked: '#dc2626',
    Review: '#2563eb',
    Scheduled: '#7c3aed',
    Idea: '#64748b',
  };
  const columns = ['Date', 'Platform', 'Content', 'Status', 'Owner', 'Reach'];
  const rawRows: (string | number)[][] = [
    ['Dec 22', 'Instagram', 'Holiday carousel — 5 gifting ideas', 'Done', 'Maya', 12800],
    ['Dec 23', 'TikTok', 'Behind the scenes: studio tour', 'Done', 'Alex', 24600],
    ['Dec 24', 'YouTube', 'Year in review Short', 'In progress', 'Sam', 8400],
    ['Dec 25', 'Instagram', 'Merry Christmas Story series', 'Scheduled', 'Maya', 5200],
    ['Dec 26', 'LinkedIn', '2026 design predictions post', 'Review', 'Jordan', 6100],
    ['Dec 27', 'X / Twitter', 'Product teardown thread', 'In progress', 'Alex', 4300],
    ['Dec 28', 'Pinterest', 'New badge template pin set', 'Blocked', 'Sam', 3800],
    ['Total', '', '', '7 posts', '', '=SUM(F2:F8)'],
  ];
  const base = makeSheet(
    'sht-mkt-social-calendar',
    'Social Media Calendar',
    'marketing',
    columns,
    rawRows,
    { accentColor: '#16a34a', source: 'Pixelify originals' }
  );
  const cellFormats: Record<string, SheetCellFormat> = { ...(base.sheet.cellFormats || {}) };
  rawRows.forEach((row, rIdx) => {
    if (rIdx === rawRows.length - 1) return;
    const pill = statusPills[String(row[3] ?? '')];
    if (pill) {
      cellFormats[`${rIdx + 1}:3`] = {
        badgeColor: pill,
        textColor: '#ffffff',
        bold: true,
        align: 'center',
      };
    }
  });
  return {
    ...base,
    sheet: {
      ...base.sheet,
      title: 'Social Media Calendar',
      cellFormats,
      colWidths: [86, 100, 226, 108, 80, 78],
      showGridLetters: false,
      theme: 'dark',
    },
  };
}

export const STUDIO_SHEET_TEMPLATES: StudioSheetTemplate[] = [
  // ── 1. FINANCE & BUDGET (6) ──────────────────────────────────────────────
  makeSheet('sht-fin-monthly-budget', 'Monthly Budget Tracker', 'finance',
    ['Category', 'Budget', 'Actual', 'Variance'],
    [
      ['Housing', 2200, 2200, '=B1-C1'],
      ['Food & Dining', 650, 580, '=B2-C2'],
      ['Software & Tools', 180, 210, '=B3-C3'],
      ['Travel', 400, 320, '=B4-C4'],
      ['Total', '=SUM(B1:B4)', '=SUM(C1:C4)', '=SUM(D1:D4)'],
    ], { accentColor: '#10b981', source: 'Baserow' }),
  makeSheet('sht-fin-invoice-tracker', 'Invoice Tracker', 'finance',
    ['Invoice', 'Client', 'Amount', 'Status'],
    [
      ['INV-101', 'Acme Studio', 4800, 'Paid'],
      ['INV-102', 'Northwind Co', 3200, 'Pending'],
      ['INV-103', 'Solstice Lab', 1950, 'Overdue'],
      ['INV-104', 'Atelier Nova', 5400, 'Paid'],
      ['Total', '4 Invoices', '=SUM(C1:C4)', 'Active'],
    ], { accentColor: '#3b82f6', source: 'uzair166' }),
  makeSheet('sht-fin-pnl', 'Quarterly P&L Summary', 'finance',
    ['Line Item', 'Q1', 'Q2', 'Total'],
    [
      ['Revenue', 48000, 62500, '=B1+C1'],
      ['COGS', 12000, 14200, '=B2+C2'],
      ['Marketing', 8500, 11000, '=B3+C3'],
      ['Payroll', 18000, 19500, '=B4+C4'],
      ['Net Profit', '=B1-SUM(B2:B4)', '=C1-SUM(C2:C4)', '=B5+C5'],
    ], { accentColor: '#22c55e', theme: 'light', source: 'Grist' }),
  makeSheet('sht-fin-expense-log', 'Expense Report Log', 'finance',
    ['Date', 'Merchant', 'Category', 'Amount'],
    [
      ['Dec 02', 'Figma', 'Software', 45],
      ['Dec 08', 'Delta Air', 'Travel', 420],
      ['Dec 14', 'AWS', 'Hosting', 185],
      ['Dec 21', 'WeWork', 'Office', 350],
      ['Total', '', '', '=SUM(D1:D4)'],
    ], { accentColor: '#f59e0b', source: 'Grist' }),
  makeSheet('sht-fin-cashflow', 'Cashflow Forecast', 'finance',
    ['Month', 'Inflow', 'Outflow', 'Net'],
    [
      ['January', 24000, 16500, '=B1-C1'],
      ['February', 28500, 17200, '=B2-C2'],
      ['March', 31000, 18900, '=B3-C3'],
      ['Q1 Total', '=SUM(B1:B3)', '=SUM(C1:C3)', '=SUM(D1:D3)'],
    ], { accentColor: '#06b6d4', source: 'NocoDB' }),
  makeSheet('sht-fin-portfolio', 'Investment Portfolio', 'finance',
    ['Ticker', 'Shares', 'Price', 'Value'],
    [
      ['VTI', 40, 290, '=B1*C1'],
      ['AAPL', 25, 240, '=B2*C2'],
      ['MSFT', 12, 430, '=B3*C3'],
      ['Total', '', '', '=SUM(D1:D3)'],
    ], { accentColor: '#a855f7', source: 'Grist' }),

  // ── 2. CRM & SALES (5) ───────────────────────────────────────────────────
  makeSheet('sht-crm-pipeline', 'Sales Deal Pipeline', 'crm',
    ['Deal', 'Stage', 'Value', 'Prob %'],
    [
      ['Acme Enterprise', 'Proposal', 48000, 70],
      ['Nebula AI', 'Discovery', 22000, 35],
      ['Velour Retail', 'Closed Won', 18500, 100],
      ['Helios Labs', 'Negotiation', 36000, 85],
      ['Pipeline Total', '', '=SUM(C1:C4)', ''],
    ], { accentColor: '#6366f1', source: 'Baserow' }),
  makeSheet('sht-crm-leads', 'Lead Qualification Sheet', 'crm',
    ['Company', 'Source', 'Score', 'Owner'],
    [
      ['Lumen Design', 'Organic', 92, 'Maya'],
      ['Orbit Media', 'YouTube', 78, 'Alex'],
      ['Kite Studio', 'Referral', 95, 'Sam'],
      ['Peak Digital', 'Ad Campaign', 64, 'Maya'],
    ], { accentColor: '#0ea5e9', source: 'NocoDB' }),
  makeSheet('sht-crm-accounts', 'Key Accounts Directory', 'crm',
    ['Account', 'Tier', 'ARR', 'Renewal'],
    [
      ['Vertex Co', 'Enterprise', 64000, 'Mar 2027'],
      ['Pulse Labs', 'Growth', 24000, 'Jun 2027'],
      ['Craft Works', 'Starter', 6000, 'Jan 2027'],
      ['Total ARR', '', '=SUM(C1:C3)', ''],
    ], { accentColor: '#22c55e', theme: 'light', source: 'Grist' }),
  makeSheet('sht-crm-commission', 'Sales Commission Calc', 'crm',
    ['Rep', 'Closed $', 'Rate', 'Payout'],
    [
      ['Alex R.', 62000, 0.1, '=B1*C1'],
      ['Jordan L.', 48500, 0.1, '=B2*C2'],
      ['Maya K.', 79000, 0.12, '=B3*C3'],
      ['Total', '=SUM(B1:B3)', '', '=SUM(D1:D3)'],
    ], { accentColor: '#f59e0b', source: 'Univer' }),
  makeSheet('sht-crm-outreach', 'Outreach Tracker', 'crm',
    ['Contact', 'Channel', 'Status', 'Follow-up'],
    [
      ['Sara @ Forma', 'Email', 'Replied', 'Dec 27'],
      ['Ben @ Studio9', 'LinkedIn', 'Sent', 'Dec 29'],
      ['Nina @ Pixel', 'Call', 'Booked', 'Dec 30'],
      ['Leo @ Wave', 'Email', 'Pending', 'Jan 03'],
    ], { accentColor: '#ec4899', source: 'Baserow' }),

  // ── 3. PROJECT & KANBAN (5) ──────────────────────────────────────────────
  makeSheet('sht-prj-kanban', 'Kanban Sprint Board', 'project',
    ['Task', 'Status', 'Assignee', 'Points'],
    [
      ['DepthText v2', 'Done', 'Maya', 8],
      ['Form Catalog', 'In Progress', 'Alex', 5],
      ['Photo Mockups', 'In Progress', 'Sam', 8],
      ['SVG Export QA', 'Todo', 'Jordan', 3],
      ['Sprint Load', '', '', '=SUM(D1:D4)'],
    ], { accentColor: '#a855f7', source: 'Baserow' }),
  makeSheet('sht-prj-roadmap', 'Product Roadmap Q1', 'project',
    ['Initiative', 'Quarter', 'Owner', 'Confidence'],
    [
      ['AI Mockup Warp', 'Q1', 'Core', '90%'],
      ['Cloud Team Sync', 'Q1', 'Infra', '75%'],
      ['Plugin SDK', 'Q2', 'DX', '60%'],
      ['Mobile App', 'Q2', 'Client', '70%'],
    ], { accentColor: '#3b82f6', source: 'NocoDB' }),
  makeSheet('sht-prj-risk', 'Risk Register', 'project',
    ['Risk', 'Likelihood', 'Impact', 'Mitigation'],
    [
      ['Font CDN slow', 'Low', 'Med', 'Local cache'],
      ['GPU memory cap', 'Med', 'High', 'Tile fallback'],
      ['Scope creep', 'Med', 'Med', 'Phase gates'],
    ], { accentColor: '#ef4444', source: 'Grist' }),
  makeSheet('sht-prj-timesheet', 'Client Timesheet', 'project',
    ['Project', 'Hours', 'Rate $/h', 'Billable'],
    [
      ['Brand Refresh', 18, 120, '=B1*C1'],
      ['Web Mockups', 12, 130, '=B2*C2'],
      ['Motion Title', 8, 150, '=B3*C3'],
      ['Total', '=SUM(B1:B3)', '', '=SUM(D1:D3)'],
    ], { accentColor: '#10b981', theme: 'light', source: 'uzair166' }),
  makeSheet('sht-prj-bug-log', 'QA Bug Tracker', 'project',
    ['ID', 'Title', 'Severity', 'Status'],
    [
      ['BUG-12', 'Uploads z-index', 'High', 'Fixed'],
      ['BUG-13', 'Curved depth SVG', 'Med', 'Fixed'],
      ['BUG-14', 'Form split DOM', 'Low', 'Open'],
    ], { accentColor: '#f97316', source: 'NocoDB' }),

  // ── 4. MARKETING & CONTENT (6) ───────────────────────────────────────────
  makeSheet('sht-mkt-content-cal', 'Content Calendar', 'marketing',
    ['Date', 'Channel', 'Topic', 'Status'],
    [
      ['Jan 03', 'YouTube', 'DepthText Tutorial', 'Scripting'],
      ['Jan 05', 'Instagram', '3D Reel Teaser', 'Scheduled'],
      ['Jan 07', 'X / Twitter', '100+ Forms Launch', 'Draft'],
      ['Jan 10', 'Newsletter', 'Q1 Design Kit', 'Ready'],
    ], { accentColor: '#ec4899', source: 'Baserow' }),
  makeSocialCalendarTemplate(),
  makeSheet('sht-mkt-campaigns', 'Ad Campaign ROI', 'marketing',
    ['Campaign', 'Spend', 'Revenue', 'ROAS'],
    [
      ['Search Brand', 1200, 6800, '=C1/B1'],
      ['YouTube Pre-roll', 2400, 7900, '=C2/B2'],
      ['IG Reels Boost', 900, 4100, '=C3/B3'],
      ['Total', '=SUM(B1:B3)', '=SUM(C1:C3)', '=C4/B4'],
    ], { accentColor: '#f43f5e', source: 'NocoDB' }),
  makeSheet('sht-mkt-seo', 'SEO Keyword Plan', 'marketing',
    ['Keyword', 'Volume', 'Difficulty', 'Rank'],
    [
      ['3d depth text', 14800, 32, '#4'],
      ['free mockup tool', 22400, 58, '#9'],
      ['form templates', 19200, 47, '#7'],
      ['font pairings', 33100, 41, '#5'],
    ], { accentColor: '#0ea5e9', source: 'Grist' }),
  makeSheet('sht-mkt-influencer', 'Creator Sponsorships', 'marketing',
    ['Creator', 'Reach', 'Fee $', 'Status'],
    [
      ['DesignWithSam', '240K', 3500, 'Signed'],
      ['MotionCraft', '115K', 1800, 'Briefing'],
      ['PixelTalk', '88K', 1200, 'Pending'],
      ['Total', '', '=SUM(C1:C3)', ''],
    ], { accentColor: '#8b5cf6', source: 'Baserow' }),
  makeSheet('sht-mkt-launch', 'Product Launch Grid', 'marketing',
    ['Asset', 'Owner', 'Due', 'Ready'],
    [
      ['Hero Banner', 'Maya', 'Jan 02', 'Yes'],
      ['Demo Video', 'Alex', 'Jan 04', 'WIP'],
      ['Press Kit', 'Sam', 'Jan 05', 'Yes'],
      ['Email Blast', 'Jordan', 'Jan 06', 'No'],
    ], { accentColor: '#fbbf24', source: 'Baserow' }),
  makeSheet('sht-mkt-social-kpi', 'Social Growth Log', 'marketing',
    ['Month', 'IG', 'YouTube', 'Total'],
    [
      ['Oct', 12400, 8200, '=B1+C1'],
      ['Nov', 15800, 10400, '=B2+C2'],
      ['Dec', 21300, 14900, '=B3+C3'],
    ], { accentColor: '#22d3ee', source: 'Univer' }),

  // ── 5. HR & TEAM OPS (5) ─────────────────────────────────────────────────
  makeSheet('sht-hr-roster', 'Team Directory', 'hr',
    ['Name', 'Role', 'Location', 'Status'],
    [
      ['Maya Lin', 'Design Lead', 'NYC', 'Active'],
      ['Alex Rivera', 'Eng Lead', 'Austin', 'Active'],
      ['Sam Patel', 'Motion', 'London', 'Remote'],
      ['Jordan Lee', 'Growth', 'Toronto', 'PTO'],
    ], { accentColor: '#2563eb', source: 'Baserow' }),
  makeSheet('sht-hr-hiring', 'Hiring Tracker', 'hr',
    ['Candidate', 'Role', 'Stage', 'Score'],
    [
      ['Taylor M.', 'Sr. Designer', 'Final', 4.8],
      ['Chris K.', 'Fullstack', 'Onsite', 4.5],
      ['Priya N.', 'AI Eng', 'Screen', 4.2],
    ], { accentColor: '#7c3aed', source: 'NocoDB' }),
  makeSheet('sht-hr-pto-log', 'PTO & Leave Balance', 'hr',
    ['Employee', 'Total', 'Used', 'Left'],
    [
      ['Maya', 20, 8, '=B1-C1'],
      ['Alex', 20, 12, '=B2-C2'],
      ['Sam', 25, 10, '=B3-C3'],
      ['Jordan', 20, 6, '=B4-C4'],
    ], { accentColor: '#10b981', theme: 'light', source: 'Grist' }),
  makeSheet('sht-hr-payroll', 'Payroll Summary', 'hr',
    ['Dept', 'Headcount', 'Monthly $', 'Annual $'],
    [
      ['Engineering', 6, 68000, '=C1*12'],
      ['Design', 4, 42000, '=C2*12'],
      ['Growth', 3, 28000, '=C3*12'],
      ['Total', '=SUM(B1:B3)', '=SUM(C1:C3)', '=SUM(D1:D3)'],
    ], { accentColor: '#059669', source: 'Univer' }),
  makeSheet('sht-hr-onboarding', 'New Hire Checklist', 'hr',
    ['Step', 'Owner', 'Due', 'Done'],
    [
      ['Ship laptop', 'IT', 'Day -5', 'Yes'],
      ['SSO accounts', 'Ops', 'Day -1', 'Yes'],
      ['Buddy intro', 'Team', 'Day 1', 'No'],
      ['First PR', 'Eng', 'Day 7', 'No'],
    ], { accentColor: '#f59e0b', source: 'Baserow' }),

  // ── 6. INVENTORY & ECOMMERCE (5) ─────────────────────────────────────────
  makeSheet('sht-inv-stock', 'Stock Inventory Log', 'inventory',
    ['SKU', 'Item', 'Qty', 'Reorder'],
    [
      ['HD-BLK-L', 'Hoodie Black L', 42, 15],
      ['MG-WHT-01', 'Ceramic Mug', 18, 25],
      ['TT-NAT-02', 'Canvas Tote', 64, 20],
      ['Total Units', '', '=SUM(C1:C3)', ''],
    ], { accentColor: '#f97316', source: 'NocoDB' }),
  makeSheet('sht-inv-cogs', 'Unit Economics Sheet', 'inventory',
    ['Product', 'Cost', 'Retail', 'Margin'],
    [
      ['Heavy Hoodie', 22, 68, '=C1-B1'],
      ['Tote Bag', 6, 24, '=C2-B2'],
      ['Art Poster', 4, 29, '=C3-B3'],
      ['Avg Margin', '', '', '=AVERAGE(D1:D3)'],
    ], { accentColor: '#22c55e', source: 'Grist' }),
  makeSheet('sht-inv-vendors', 'Vendor Price Matrix', 'inventory',
    ['Vendor', 'MOQ', 'Unit $', 'Lead Time'],
    [
      ['PrintCo', 50, 14.5, '7 days'],
      ['CottonLab', 100, 11.2, '14 days'],
      ['StudioBox', 250, 3.8, '10 days'],
    ], { accentColor: '#0ea5e9', theme: 'light', source: 'uzair166' }),
  makeSheet('sht-inv-orders', 'Order Fulfillment', 'inventory',
    ['Order', 'Items', 'Carrier', 'Status'],
    [
      ['#4012', 3, 'UPS', 'Shipped'],
      ['#4013', 1, 'DHL', 'Packing'],
      ['#4014', 2, 'FedEx', 'Delivered'],
    ], { accentColor: '#6366f1', source: 'NocoDB' }),
  makeSheet('sht-inv-jobcost', 'Job Cost Estimator', 'inventory',
    ['Line', 'Qty', 'Unit $', 'Subtotal'],
    [
      ['Print run', 200, 4.5, '=B1*C1'],
      ['Die-cut box', 200, 1.8, '=B2*C2'],
      ['Shipping', 1, 140, '=B3*C3'],
      ['Total', '', '', '=SUM(D1:D3)'],
    ], { accentColor: '#a855f7', source: 'uzair166' }),

  // ── 7. SAAS METRICS (5) ──────────────────────────────────────────────────
  makeSheet('sht-saas-mrr', 'MRR Growth Dashboard', 'saas',
    ['Month', 'New MRR', 'Churn', 'Net MRR'],
    [
      ['Oct', 18400, 2100, '=B1-C1'],
      ['Nov', 22600, 1900, '=B2-C2'],
      ['Dec', 29800, 2400, '=B3-C3'],
      ['Q4 Total', '=SUM(B1:B3)', '=SUM(C1:C3)', '=SUM(D1:D3)'],
    ], { accentColor: '#22d3ee', source: 'Univer' }),
  makeSheet('sht-saas-pricing', 'Pricing Tier Matrix', 'saas',
    ['Feature', 'Free', 'Pro', 'Team'],
    [
      ['Exports / mo', '10', 'Unlimited', 'Unlimited'],
      ['HD 4K PNG', 'No', 'Yes', 'Yes'],
      ['Team Seats', '1', '1', '10'],
      ['Price / mo', '$0', '$19', '$49'],
    ], { accentColor: '#a855f7', source: 'Baserow' }),
  makeSheet('sht-saas-cohort', 'Retention Cohort %', 'saas',
    ['Cohort', 'Month 1', 'Month 2', 'Month 3'],
    [
      ['Sep', '100%', '74%', '62%'],
      ['Oct', '100%', '78%', '67%'],
      ['Nov', '100%', '81%', '—'],
    ], { accentColor: '#10b981', source: 'Grist' }),
  makeSheet('sht-saas-unit', 'LTV / CAC Sheet', 'saas',
    ['Segment', 'CAC $', 'LTV $', 'Ratio'],
    [
      ['Self-Serve', 120, 680, '=C1/B1'],
      ['Mid-Market', 850, 4900, '=C2/B2'],
      ['Enterprise', 4200, 28000, '=C3/B3'],
    ], { accentColor: '#3b82f6', source: 'Univer' }),
  makeSheet('sht-saas-okr', 'Quarterly OKRs', 'saas',
    ['Objective', 'Target', 'Current', 'Status'],
    [
      ['Active Users', '50K', '44K', 'On Track'],
      ['Export Speed', '< 0.8s', '0.6s', 'Met'],
      ['NPS Score', '65', '61', 'Close'],
    ], { accentColor: '#f59e0b', source: 'NocoDB' }),

  // ── 8. PERSONAL & PRODUCTIVITY (5) ───────────────────────────────────────
  makeSheet('sht-per-habits', 'Weekly Habit Tracker', 'personal',
    ['Habit', 'Mon–Wed', 'Thu–Sun', 'Total'],
    [
      ['Deep Work 2h', 3, 2, '=B1+C1'],
      ['Workout 45m', 2, 3, '=B2+C2'],
      ['Read 20 pages', 3, 4, '=B3+C3'],
      ['Avg Days', '=AVERAGE(B1:B3)', '=AVERAGE(C1:C3)', '=AVERAGE(D1:D3)'],
    ], { accentColor: '#22c55e', source: 'Baserow' }),
  makeSheet('sht-per-trip', 'Travel Itinerary', 'personal',
    ['Day', 'Activity', 'City', 'Cost $'],
    [
      ['Day 1', 'Arrival & Cafe', 'Tokyo', 85],
      ['Day 2', 'TeamLab & Ginza', 'Tokyo', 140],
      ['Day 3', 'Bullet Train', 'Kyoto', 110],
      ['Total', '', '', '=SUM(D1:D3)'],
    ], { accentColor: '#0ea5e9', source: 'Baserow' }),
  makeSheet('sht-per-reading', 'Reading Log 2026', 'personal',
    ['Book', 'Author', 'Pages', 'Rating'],
    [
      ['Grid Systems', 'J. Müller-Brockmann', 176, '5/5'],
      ['Designing Interfaces', 'J. Tidwell', 598, '4.5/5'],
      ['Sprint', 'J. Knapp', 288, '4/5'],
    ], { accentColor: '#f59e0b', theme: 'light', source: 'Grist' }),
  makeSheet('sht-per-study', 'Study Schedule', 'personal',
    ['Subject', 'Hours', 'Done', 'Remain'],
    [
      ['Typography', 10, 7, '=B1-C1'],
      ['Motion Design', 12, 5, '=B2-C2'],
      ['Color Theory', 8, 8, '=B3-C3'],
      ['Total', '=SUM(B1:B3)', '=SUM(C1:C3)', '=SUM(D1:D3)'],
    ], { accentColor: '#8b5cf6', source: 'Univer' }),
  makeSheet('sht-per-savings', 'Savings Goal Tracker', 'personal',
    ['Goal', 'Target', 'Saved', 'Left'],
    [
      ['Emergency Fund', 15000, 11200, '=B1-C1'],
      ['Studio Gear', 4000, 2850, '=B2-C2'],
      ['Japan Trip', 3500, 3500, '=B3-C3'],
      ['Total', '=SUM(B1:B3)', '=SUM(C1:C3)', '=SUM(D1:D3)'],
    ], { accentColor: '#10b981', source: 'uzair166' }),
];
