/**
 * 105 redesigned Form templates for Pixelify Studio Editor.
 *
 * Inspired by open-source ecosystems:
 * - shadcn/ui & shadcnspace (Auth, Checkout, Onboarding, Settings, Booking)
 * - Formbricks (NPS, CSAT, PMF, in-app micro-surveys)
 * - OpnForm & HeyForm (Lead capture, conversational polls, quizzes)
 * - SurveyJS (Enterprise multi-section forms & evaluations)
 * - Preline UI & DaisyUI (Input groups, split cards, toggles, validation)
 */

import type { FormField, FormSpec } from '@/components/bgremove/elementSpecs';

export type FormTemplateCategory =
  | 'all'
  | 'auth'
  | 'onboarding'
  | 'checkout'
  | 'contact'
  | 'surveys'
  | 'booking'
  | 'hr'
  | 'healthcare'
  | 'marketing'
  | 'legal';

export const FORM_TEMPLATE_CATEGORIES: { id: FormTemplateCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'auth', label: 'Auth' },
  { id: 'onboarding', label: 'Onboarding' },
  { id: 'checkout', label: 'Checkout' },
  { id: 'contact', label: 'Contact' },
  { id: 'surveys', label: 'Surveys' },
  { id: 'booking', label: 'Booking' },
  { id: 'hr', label: 'HR' },
  { id: 'healthcare', label: 'Health' },
  { id: 'marketing', label: 'Marketing' },
  { id: 'legal', label: 'Legal' },
];

export interface StudioFormTemplate {
  id: string;
  name: string;
  category: Exclude<FormTemplateCategory, 'all'>;
  source?: string;
  form: FormSpec;
}

const f = (
  kind: FormField['kind'],
  label: string,
  extra: Partial<FormField> = {}
): FormField => ({
  kind,
  label,
  ...extra,
});

function buildForm(
  id: string,
  name: string,
  category: Exclude<FormTemplateCategory, 'all'>,
  title: string,
  description: string,
  fields: FormField[],
  opts: Partial<FormSpec> & { source?: string } = {}
): StudioFormTemplate {
  const { source, ...formOverrides } = opts;
  return {
    id,
    name,
    category,
    source,
    form: {
      title,
      description,
      variant: 'card',
      tone: 'dark',
      columns: 1,
      accentColor: '#0099ff',
      borderRadius: 16,
      spacing: 'normal',
      submitLabel: 'Submit',
      fields,
      ...formOverrides,
    },
  };
}

export const STUDIO_FORM_TEMPLATES: StudioFormTemplate[] = [
  // ── 1. AUTH & IDENTITY (12) ──────────────────────────────────────────────
  buildForm('form-auth-signin', 'Sign In Card', 'auth', 'Welcome back', 'Sign in to continue to your workspace.', [
    f('email', 'Email address', { placeholder: 'you@company.com', required: true, validation: 'email' }),
    f('text', 'Password', { placeholder: '••••••••', required: true }),
    f('checkbox', 'Remember me on this device'),
  ], { submitLabel: 'Sign In', accentColor: '#6366f1', source: 'shadcn/ui' }),
  buildForm('form-auth-split', 'Split Cover Login', 'auth', 'Studio Access', 'Manage designs, exports, and brand kits.', [
    f('email', 'Work email', { placeholder: 'name@studio.co', required: true, validation: 'email' }),
    f('text', 'Password', { placeholder: 'Enter password', required: true }),
    f('toggle', 'Keep session active'),
  ], { variant: 'split', accentColor: '#a855f7', submitLabel: 'Continue', source: 'shadcn/ui' }),
  buildForm('form-auth-signup', 'Create Account', 'auth', 'Get started free', 'No credit card required.', [
    f('text', 'First name', { placeholder: 'Alex', colSpan: 1, required: true }),
    f('text', 'Last name', { placeholder: 'Rivera', colSpan: 1, required: true }),
    f('email', 'Email', { placeholder: 'alex@company.com', colSpan: 2, required: true, validation: 'email' }),
    f('text', 'Password', { placeholder: 'Min. 8 characters', colSpan: 2, required: true, validation: 'minLength' }),
    f('checkbox', 'I agree to Terms & Privacy Policy', { colSpan: 2, required: true }),
  ], { columns: 2, submitLabel: 'Create Account', tone: 'light', accentColor: '#09090b', source: 'shadcn/ui' }),
  buildForm('form-auth-magic-link', 'Magic Link', 'auth', 'Sign in with email', 'We will email you a one-click login link.', [
    f('email', 'Email address', { placeholder: 'hello@domain.com', required: true, validation: 'email', helperText: 'Link expires in 15 minutes.' }),
  ], { submitLabel: 'Send Magic Link', variant: 'minimal', accentColor: '#22d3ee', source: 'Preline' }),
  buildForm('form-auth-otp', 'OTP Verification', 'auth', 'Verify your code', 'Enter the 6-digit code sent to your inbox.', [
    f('number', 'Verification code', { placeholder: '123456', required: true, validation: 'numeric', helperText: 'Check spam if not received.' }),
    f('toggle', 'Trust this browser for 30 days'),
  ], { submitLabel: 'Verify Code', accentColor: '#10b981', source: 'shadcn/ui' }),
  buildForm('form-auth-reset', 'Password Reset', 'auth', 'Forgot password?', 'Enter your email to reset your password.', [
    f('email', 'Account email', { placeholder: 'you@domain.com', required: true, validation: 'email' }),
  ], { submitLabel: 'Send Reset Link', tone: 'light', accentColor: '#2563eb', source: 'Preline' }),
  buildForm('form-auth-sso', 'Enterprise SSO', 'auth', 'Single Sign-On', 'Log in with your company identity provider.', [
    f('text', 'Workspace domain', { placeholder: 'acme.okta.com', required: true }),
    f('select', 'Identity provider', { options: ['Okta', 'Azure AD', 'Google Workspace', 'OneLogin'], required: true }),
  ], { submitLabel: 'Continue with SSO', variant: 'split', accentColor: '#3b82f6', source: 'shadcnspace' }),
  buildForm('form-auth-oauth', 'OAuth Social Login', 'auth', 'Quick Sign In', 'Pick your preferred provider or use email.', [
    f('select', 'Social provider', { options: ['GitHub', 'Google', 'Apple', 'Discord'] }),
    f('divider', 'Or continue with email'),
    f('email', 'Email', { placeholder: 'dev@github.com', validation: 'email' }),
  ], { submitLabel: 'Continue', accentColor: '#e4e4e7', source: 'shadcn/ui' }),
  buildForm('form-auth-invite', 'Invite Member', 'auth', 'Join the team', 'Accept your invitation and set up your account.', [
    f('text', 'Full name', { placeholder: 'Jordan Lee', required: true }),
    f('text', 'Set password', { placeholder: 'Create strong password', required: true }),
    f('select', 'Preferred role', { options: ['Designer', 'Editor', 'Reviewer', 'Admin'] }),
  ], { submitLabel: 'Accept Invite', tone: 'light', accentColor: '#7c3aed', source: 'OpnForm' }),
  buildForm('form-auth-verify-email', 'Verify Email', 'auth', 'Confirm email', 'Update or resend verification email.', [
    f('email', 'Registered email', { placeholder: 'user@example.com', required: true, validation: 'email' }),
    f('checkbox', 'Subscribe to release updates'),
  ], { submitLabel: 'Resend Verification', variant: 'card', accentColor: '#f59e0b', source: 'DaisyUI' }),
  buildForm('form-auth-recovery', 'Account Recovery', 'auth', 'Recover access', 'Provide details to verify ownership.', [
    f('email', 'Primary email', { placeholder: 'you@domain.com', required: true }),
    f('phone', 'Recovery phone', { placeholder: '+1 555 0100', validation: 'phone' }),
    f('text', 'Backup code', { placeholder: 'XXXX-XXXX' }),
  ], { submitLabel: 'Verify Identity', accentColor: '#ef4444', source: 'Preline' }),
  buildForm('form-auth-passkey', 'Passkey Setup', 'auth', 'Enable Passkey', 'Sign in faster with Face ID or Touch ID.', [
    f('text', 'Device nickname', { placeholder: 'MacBook Pro M4', required: true }),
    f('toggle', 'Require passkey for sensitive actions'),
    f('checkbox', 'Notify me of new sign-ins'),
  ], { submitLabel: 'Register Passkey', tone: 'light', accentColor: '#059669', source: 'shadcn/ui' }),

  // ── 2. ONBOARDING & WIZARDS (12) ─────────────────────────────────────────
  buildForm('form-onb-workspace', 'Workspace Setup', 'onboarding', 'Create your workspace', 'Step 1 of 3 — Basic workspace info.', [
    f('text', 'Workspace name', { placeholder: 'Acme Design Lab', required: true }),
    f('text', 'Workspace URL', { placeholder: 'acme-lab', helperText: 'pixelify.app/acme-lab' }),
    f('select', 'Team size', { options: ['Just me', '2–10', '11–50', '50+'] }),
  ], { submitLabel: 'Next Step →', accentColor: '#6366f1', source: 'shadcnspace' }),
  buildForm('form-onb-creator', 'Creator Profile', 'onboarding', 'Build your profile', 'Tell your audience who you are.', [
    f('text', 'Display name', { placeholder: 'Maya Studio', required: true }),
    f('text', 'Handle', { placeholder: '@mayastudio' }),
    f('textarea', 'Short bio', { placeholder: 'Motion designer & educator.' }),
    f('file', 'Avatar image', { helperText: 'PNG or JPG up to 5 MB.' }),
  ], { submitLabel: 'Save Profile', variant: 'split', accentColor: '#ec4899', source: 'OpnForm' }),
  buildForm('form-onb-role', 'Role Picker', 'onboarding', 'How will you use this?', 'We will customize your templates.', [
    f('radio', 'Primary role', { options: ['Designer', 'Developer', 'Marketer', 'Founder', 'Student'], required: true }),
    f('select', 'Experience level', { options: ['Beginner', 'Intermediate', 'Pro'] }),
  ], { submitLabel: 'Personalize', tone: 'light', accentColor: '#2563eb', source: 'Formbricks' }),
  buildForm('form-onb-goals', 'Goals Survey', 'onboarding', 'What are your goals?', 'Select all that apply.', [
    f('checkbox', 'Create social graphics'),
    f('checkbox', 'Design thumbnails & banners'),
    f('checkbox', 'Build forms & surveys'),
    f('checkbox', 'Generate product mockups'),
  ], { submitLabel: 'Continue', accentColor: '#22c55e', source: 'HeyForm' }),
  buildForm('form-onb-team', 'Invite Teammates', 'onboarding', 'Bring your team', 'Collaborate in real time.', [
    f('email', 'Teammate #1', { placeholder: 'sam@company.com', colSpan: 1 }),
    f('select', 'Role #1', { options: ['Editor', 'Viewer', 'Admin'], colSpan: 1 }),
    f('email', 'Teammate #2', { placeholder: 'pat@company.com', colSpan: 1 }),
    f('select', 'Role #2', { options: ['Editor', 'Viewer', 'Admin'], colSpan: 1 }),
  ], { columns: 2, submitLabel: 'Send Invites', accentColor: '#8b5cf6', source: 'shadcn/ui' }),
  buildForm('form-onb-plan', 'Plan Selection', 'onboarding', 'Choose your plan', 'Switch or cancel anytime.', [
    f('radio', 'Tier', { options: ['Starter (Free)', 'Pro ($19/mo)', 'Team ($49/mo)', 'Enterprise'], required: true }),
    f('toggle', 'Annual billing (save 20%)'),
  ], { submitLabel: 'Continue to Setup', tone: 'light', accentColor: '#09090b', source: 'shadcnspace' }),
  buildForm('form-onb-domain', 'Custom Domain', 'onboarding', 'Connect domain', 'Point your DNS record to go live.', [
    f('text', 'Domain name', { placeholder: 'forms.yourbrand.com', required: true }),
    f('select', 'DNS provider', { options: ['Cloudflare', 'Namecheap', 'GoDaddy', 'Route53'] }),
    f('checkbox', 'Enable automatic HTTPS / SSL'),
  ], { submitLabel: 'Verify DNS', accentColor: '#f97316', source: 'Preline' }),
  buildForm('form-onb-import', 'Import Data', 'onboarding', 'Import existing assets', 'Upload CSV, JSON, or ZIP archive.', [
    f('select', 'Source platform', { options: ['Canva', 'Figma', 'Notion', 'Google Forms', 'Typeform'] }),
    f('file', 'Upload export file', { required: true }),
    f('toggle', 'Preserve original color palette'),
  ], { submitLabel: 'Start Import', accentColor: '#0ea5e9', source: 'OpnForm' }),
  buildForm('form-onb-brand-quiz', 'Brand Style Quiz', 'onboarding', 'Define your aesthetic', 'We will match fonts and colors.', [
    f('radio', 'Visual vibe', { options: ['Minimal & Swiss', 'Bold & Brutalist', 'Luxury & Editorial', 'Neon & Cyber'] }),
    f('text', 'Primary brand color', { placeholder: '#0099FF' }),
  ], { submitLabel: 'Generate Kit', variant: 'split', accentColor: '#f43f5e', source: 'HeyForm' }),
  buildForm('form-onb-prefs', 'Notification Setup', 'onboarding', 'Stay in the loop', 'Choose what emails you receive.', [
    f('toggle', 'Product updates & new templates'),
    f('toggle', 'Form submission alerts'),
    f('toggle', 'Weekly digest summary'),
    f('select', 'Digest day', { options: ['Monday', 'Wednesday', 'Friday'] }),
  ], { submitLabel: 'Save Preferences', tone: 'light', accentColor: '#14b8a6', source: 'shadcn/ui' }),
  buildForm('form-onb-api', 'API Key Setup', 'onboarding', 'Generate API Key', 'Integrate with your CI/CD or app.', [
    f('text', 'Key label', { placeholder: 'Production Key', required: true }),
    f('select', 'Permissions', { options: ['Read only', 'Read & Write', 'Full Admin'] }),
    f('date', 'Expiration date'),
  ], { submitLabel: 'Create Key', accentColor: '#a3e635', source: 'shadcnspace' }),
  buildForm('form-onb-checklist', 'Launch Checklist', 'onboarding', 'Ready to launch?', 'Complete final items before publishing.', [
    f('checkbox', 'Add logo & favicon', { required: true }),
    f('checkbox', 'Configure SEO title & meta'),
    f('checkbox', 'Test mobile responsiveness'),
    f('checkbox', 'Connect analytics tag'),
  ], { submitLabel: 'Launch Project', accentColor: '#22c55e', source: 'Formbricks' }),

  // ── 3. CHECKOUT & BILLING (12) ───────────────────────────────────────────
  buildForm('form-chk-card', 'Card Checkout', 'checkout', 'Complete payment', 'Encrypted 256-bit SSL checkout.', [
    f('text', 'Name on card', { placeholder: 'Alex Rivera', colSpan: 2, required: true }),
    f('text', 'Card number', { placeholder: '4242 •••• •••• 4242', colSpan: 2, required: true }),
    f('text', 'Expiry', { placeholder: 'MM / YY', colSpan: 1, required: true }),
    f('number', 'CVC', { placeholder: '123', colSpan: 1, required: true, validation: 'numeric' }),
  ], { columns: 2, submitLabel: 'Pay Now', accentColor: '#22c55e', source: 'shadcn/ui' }),
  buildForm('form-chk-shipping', 'Shipping Address', 'checkout', 'Delivery details', 'Where should we ship your order?', [
    f('text', 'Full name', { placeholder: 'Jordan Lee', colSpan: 2, required: true }),
    f('text', 'Street address', { placeholder: '742 Evergreen Terrace', colSpan: 2, required: true }),
    f('text', 'City', { placeholder: 'Austin', colSpan: 1, required: true }),
    f('text', 'Postal code', { placeholder: '78701', colSpan: 1, required: true }),
    f('select', 'Country', { options: ['United States', 'Canada', 'United Kingdom', 'India', 'Germany'], colSpan: 2 }),
  ], { columns: 2, tone: 'light', submitLabel: 'Continue to Payment', accentColor: '#09090b', source: 'Preline' }),
  buildForm('form-chk-billing', 'Billing Details', 'checkout', 'Invoice billing info', 'Used on monthly PDF invoices.', [
    f('text', 'Company name', { placeholder: 'Studio Corp LLC', required: true }),
    f('email', 'Billing email', { placeholder: 'ap@studiocorp.com', validation: 'email', required: true }),
    f('text', 'Tax / VAT ID', { placeholder: 'US-123456789' }),
  ], { submitLabel: 'Save Billing Info', accentColor: '#3b82f6', source: 'shadcn/ui' }),
  buildForm('form-chk-upgrade', 'Upgrade Plan', 'checkout', 'Go Pro today', 'Unlock unlimited HD exports & templates.', [
    f('radio', 'Billing cycle', { options: ['Monthly — $19/mo', 'Yearly — $15/mo (Save 20%)'] }),
    f('text', 'Promo code', { placeholder: 'LAUNCH20' }),
    f('checkbox', 'Enable auto-renewal'),
  ], { submitLabel: 'Upgrade Now', variant: 'split', accentColor: '#a855f7', source: 'shadcnspace' }),
  buildForm('form-chk-coupon', 'Promo & Order', 'checkout', 'Apply discount', 'Review and confirm your purchase.', [
    f('text', 'Order reference', { placeholder: '#ORD-8824' }),
    f('text', 'Discount code', { placeholder: 'SAVE25' }),
    f('textarea', 'Gift note (optional)', { placeholder: 'Write a personal message...' }),
  ], { submitLabel: 'Apply & Checkout', tone: 'light', accentColor: '#e11d48', source: 'DaisyUI' }),
  buildForm('form-chk-invoice', 'Invoice Request', 'checkout', 'Request custom invoice', 'For PO or bank transfer orders.', [
    f('text', 'Organization', { required: true }),
    f('email', 'Accounts payable email', { required: true, validation: 'email' }),
    f('number', 'Seats needed', { placeholder: '25', validation: 'numeric' }),
    f('date', 'Preferred start date'),
  ], { submitLabel: 'Request Invoice', accentColor: '#0ea5e9', source: 'OpnForm' }),
  buildForm('form-chk-refund', 'Refund Request', 'checkout', 'Request a refund', 'Our billing team responds within 24h.', [
    f('text', 'Order ID', { placeholder: '#INV-2026-041', required: true }),
    f('email', 'Purchase email', { required: true, validation: 'email' }),
    f('select', 'Reason', { options: ['Accidental charge', 'Missing feature', 'Technical issue', 'Other'] }),
    f('textarea', 'Details', { placeholder: 'Briefly explain...' }),
  ], { submitLabel: 'Submit Request', accentColor: '#f59e0b', source: 'Formbricks' }),
  buildForm('form-chk-donation', 'Donation Tiers', 'checkout', 'Support our work', 'Every contribution funds open-source tools.', [
    f('radio', 'Amount', { options: ['$5 Coffee', '$15 Supporter', '$50 Sponsor', 'Custom'] }),
    f('text', 'Your name', { placeholder: 'Optional' }),
    f('toggle', 'Make this monthly'),
  ], { submitLabel: 'Donate Now', variant: 'card', accentColor: '#ec4899', source: 'HeyForm' }),
  buildForm('form-chk-preorder', 'Pre-Order Form', 'checkout', 'Reserve Batch 01', 'Ships worldwide in 4 weeks.', [
    f('text', 'Full name', { required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('select', 'Edition', { options: ['Standard — $49', 'Creator — $89', 'Founder — $149'] }),
    f('number', 'Quantity', { placeholder: '1', validation: 'numeric' }),
  ], { submitLabel: 'Reserve Unit', accentColor: '#f97316', source: 'OpnForm' }),
  buildForm('form-chk-wire', 'Wire Transfer', 'checkout', 'Bank transfer notice', 'Submit proof for faster activation.', [
    f('text', 'Sender name', { required: true }),
    f('text', 'Reference code', { required: true }),
    f('date', 'Transfer date', { required: true }),
    f('file', 'Upload receipt PDF'),
  ], { submitLabel: 'Confirm Transfer', tone: 'light', accentColor: '#059669', source: 'Preline' }),
  buildForm('form-chk-vat', 'Tax / VAT ID', 'checkout', 'Tax exemption setup', 'Submit your business registration.', [
    f('text', 'Legal entity name', { required: true }),
    f('text', 'VAT / GST number', { required: true }),
    f('file', 'Exemption certificate'),
  ], { submitLabel: 'Submit Tax Info', accentColor: '#64748b', source: 'shadcn/ui' }),
  buildForm('form-chk-quote', 'Enterprise Quote', 'checkout', 'Custom pricing', 'Tailored SLAs & dedicated support.', [
    f('text', 'Name', { colSpan: 1, required: true }),
    f('email', 'Work email', { colSpan: 1, required: true, validation: 'email' }),
    f('select', 'Annual volume', { options: ['10K–50K', '50K–250K', '250K+'], colSpan: 2 }),
    f('textarea', 'Requirements', { colSpan: 2, placeholder: 'SSO, custom templates, SLA...' }),
  ], { columns: 2, variant: 'split', submitLabel: 'Get Quote', accentColor: '#4f46e5', source: 'shadcnspace' }),

  // ── 4. CONTACT & SUPPORT (12) ────────────────────────────────────────────
  buildForm('form-cnt-simple', 'Modern Contact', 'contact', 'Get in touch', 'We typically reply within 2 hours.', [
    f('text', 'Full name', { colSpan: 1, required: true }),
    f('email', 'Email', { colSpan: 1, required: true, validation: 'email' }),
    f('text', 'Subject', { colSpan: 2, placeholder: 'How can we help?' }),
    f('textarea', 'Message', { colSpan: 2, placeholder: 'Tell us more...', required: true }),
  ], { columns: 2, submitLabel: 'Send Message', accentColor: '#0099ff', source: 'shadcn/ui' }),
  buildForm('form-cnt-sales', 'Sales Inquiry', 'contact', 'Talk to Sales', 'Discover plans built for growing teams.', [
    f('text', 'Name', { required: true }),
    f('email', 'Work email', { required: true, validation: 'email' }),
    f('phone', 'Phone', { placeholder: '+1 555 0199', validation: 'phone' }),
    f('select', 'Company size', { options: ['1–10', '11–50', '51–200', '200+'] }),
  ], { variant: 'split', submitLabel: 'Request Demo', accentColor: '#7c3aed', source: 'shadcnspace' }),
  buildForm('form-cnt-bug', 'Bug Report', 'contact', 'Report an issue', 'Help us squash bugs faster.', [
    f('text', 'Summary', { placeholder: 'Export fails on Safari', required: true }),
    f('select', 'Severity', { options: ['Low', 'Medium', 'High', 'Critical'] }),
    f('textarea', 'Steps to reproduce', { required: true }),
    f('file', 'Attach screenshot'),
  ], { submitLabel: 'Submit Bug', accentColor: '#ef4444', source: 'OpnForm' }),
  buildForm('form-cnt-feature', 'Feature Request', 'contact', 'Suggest a feature', 'Shape the Pixelify roadmap.', [
    f('text', 'Feature title', { required: true }),
    f('select', 'Category', { options: ['Templates', 'Typography', 'Mockups', 'Export', 'AI Tools'] }),
    f('textarea', 'Why is this valuable?', { required: true }),
  ], { tone: 'light', submitLabel: 'Submit Idea', accentColor: '#8b5cf6', source: 'Formbricks' }),
  buildForm('form-cnt-helpdesk', 'IT Helpdesk', 'contact', 'Submit a ticket', 'Internal tech support request.', [
    f('email', 'Employee email', { required: true, validation: 'email' }),
    f('select', 'Issue type', { options: ['Hardware', 'VPN / Network', 'Access / SSO', 'Software'] }),
    f('textarea', 'Describe issue', { required: true }),
  ], { submitLabel: 'Open Ticket', accentColor: '#0ea5e9', source: 'Preline' }),
  buildForm('form-cnt-press', 'Press Inquiry', 'contact', 'Media & Press', 'Request interviews, logos, or quotes.', [
    f('text', 'Journalist name', { required: true }),
    f('text', 'Publication', { required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('date', 'Deadline'),
  ], { variant: 'minimal', submitLabel: 'Contact Press Team', accentColor: '#fafafa', source: 'shadcn/ui' }),
  buildForm('form-cnt-partner', 'Partnership Pitch', 'contact', 'Partner with us', 'Co-marketing, integrations & creators.', [
    f('text', 'Name', { required: true }),
    f('text', 'Brand / Channel', { required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('textarea', 'Proposal summary'),
  ], { submitLabel: 'Send Proposal', accentColor: '#10b981', source: 'OpnForm' }),
  buildForm('form-cnt-callback', 'Callback Request', 'contact', 'Request a call', 'Pick a time and we will ring you.', [
    f('text', 'Name', { required: true }),
    f('phone', 'Phone number', { required: true, validation: 'phone' }),
    f('select', 'Preferred window', { options: ['Morning (9–12)', 'Afternoon (12–4)', 'Evening (4–7)'] }),
  ], { tone: 'light', submitLabel: 'Call Me Back', accentColor: '#2563eb', source: 'DaisyUI' }),
  buildForm('form-cnt-concierge', 'VIP Concierge', 'contact', 'Private assistance', 'Dedicated specialist support.', [
    f('text', 'Client name', { required: true }),
    f('text', 'Account ID', { placeholder: 'VIP-0042' }),
    f('textarea', 'How may we assist you?'),
  ], { variant: 'split', submitLabel: 'Notify Concierge', accentColor: '#d97706', source: 'shadcnspace' }),
  buildForm('form-cnt-rma', 'Return / RMA', 'contact', 'Start a return', '30-day hassle-free return policy.', [
    f('text', 'Order number', { required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('select', 'Return reason', { options: ['Damaged item', 'Wrong size', 'Changed mind', 'Defective'] }),
    f('file', 'Photo of item'),
  ], { submitLabel: 'Generate Label', accentColor: '#f97316', source: 'Preline' }),
  buildForm('form-cnt-abuse', 'Safety Report', 'contact', 'Report abuse', 'Confidential trust & safety review.', [
    f('text', 'Link / URL', { placeholder: 'https://...', required: true }),
    f('select', 'Violation type', { options: ['Spam', 'Copyright', 'Harassment', 'Phishing'] }),
    f('textarea', 'Additional context'),
  ], { submitLabel: 'File Report', accentColor: '#be123c', source: 'SurveyJS' }),
  buildForm('form-cnt-store', 'Store Inquiry', 'contact', 'Ask our boutique', 'Stock, sizing, or pickup questions.', [
    f('select', 'Location', { options: ['New York — SoHo', 'London — Shoreditch', 'Tokyo — Shibuya'] }),
    f('text', 'Product name'),
    f('email', 'Email', { required: true }),
  ], { tone: 'light', submitLabel: 'Ask Store', accentColor: '#18181b', source: 'DaisyUI' }),

  // ── 5. SURVEYS & FEEDBACK (12) ───────────────────────────────────────────
  buildForm('form-srv-nps', 'NPS Micro-Survey', 'surveys', 'Quick question', 'How likely are you to recommend us?', [
    f('rating', 'Score (0–10)', { required: true }),
    f('textarea', 'What is the main reason for your score?', { placeholder: 'Your honest take...' }),
  ], { submitLabel: 'Send Feedback', accentColor: '#a855f7', source: 'Formbricks' }),
  buildForm('form-srv-csat', 'CSAT Rating', 'surveys', 'How did we do?', 'Rate your recent support chat.', [
    f('rating', 'Satisfaction rating', { required: true }),
    f('radio', 'Was your issue resolved?', { options: ['Yes completely', 'Partially', 'Not yet'] }),
  ], { tone: 'light', submitLabel: 'Submit Rating', accentColor: '#22c55e', source: 'Formbricks' }),
  buildForm('form-srv-review', 'Product Review', 'surveys', 'Write a review', 'Help other creators decide.', [
    f('rating', 'Overall rating', { required: true }),
    f('text', 'Headline', { placeholder: 'Best editor I have used!' }),
    f('textarea', 'Review details', { required: true }),
    f('file', 'Add photos'),
  ], { submitLabel: 'Post Review', accentColor: '#f59e0b', source: 'OpnForm' }),
  buildForm('form-srv-post-purchase', 'Post-Purchase', 'surveys', 'Thanks for ordering!', 'How did you hear about us?', [
    f('radio', 'Discovery channel', { options: ['Instagram / TikTok', 'YouTube', 'Google Search', 'Friend referral'] }),
    f('rating', 'Checkout ease'),
  ], { variant: 'minimal', submitLabel: 'Submit', accentColor: '#ec4899', source: 'Formbricks' }),
  buildForm('form-srv-exit', 'Exit / Churn Survey', 'surveys', 'Sorry to see you go', 'Tell us how we can improve.', [
    f('select', 'Primary reason', { options: ['Too expensive', 'Switched tools', 'Missing features', 'Temporary pause'], required: true }),
    f('textarea', 'Anything we could have done better?'),
  ], { submitLabel: 'Confirm Feedback', accentColor: '#64748b', source: 'Formbricks' }),
  buildForm('form-srv-pulse', 'Employee Pulse', 'surveys', 'Weekly check-in', 'Anonymous 30-second team pulse.', [
    f('rating', 'Energy this week', { required: true }),
    f('toggle', 'Blockers need manager help?'),
    f('textarea', 'One win from this week'),
  ], { tone: 'light', submitLabel: 'Share Anonymously', accentColor: '#3b82f6', source: 'SurveyJS' }),
  buildForm('form-srv-beta', 'Beta Feedback', 'surveys', 'Try something new?', 'Share impressions of DepthText v2.', [
    f('rating', 'Ease of use'),
    f('checkbox', 'Prettier exports'),
    f('checkbox', 'Faster performance'),
    f('textarea', 'What should we polish next?'),
  ], { submitLabel: 'Send Beta Notes', accentColor: '#8b5cf6', source: 'HeyForm' }),
  buildForm('form-srv-course', 'Course Evaluation', 'surveys', 'Rate this workshop', 'Your feedback shapes future cohorts.', [
    f('rating', 'Content quality', { required: true }),
    f('rating', 'Instructor clarity', { required: true }),
    f('textarea', 'Favorite module'),
  ], { submitLabel: 'Submit Eval', accentColor: '#14b8a6', source: 'SurveyJS' }),
  buildForm('form-srv-ux', 'UX Usability Check', 'surveys', 'Quick task test', 'Was it easy to find what you needed?', [
    f('radio', 'Task difficulty', { options: ['Very easy', 'Easy', 'Neutral', 'Hard'] }),
    f('textarea', 'Any confusing moment?'),
  ], { variant: 'card', accentColor: '#0ea5e9', source: 'Formbricks' }),
  buildForm('form-srv-vote', 'Roadmap Vote', 'surveys', 'Vote next feature', 'Help prioritize Q1 launches.', [
    f('radio', 'Top priority', { options: ['Text Behind Subject', 'Live Photo Mockups', 'Team Cloud Sync', 'Video Timeline'] }),
    f('email', 'Notify me when shipped', { validation: 'email' }),
  ], { submitLabel: 'Cast Vote', accentColor: '#f43f5e', source: 'HeyForm' }),
  buildForm('form-srv-poll', 'Quick Poll', 'surveys', 'Community poll', 'One tap — instant results.', [
    f('radio', 'Best design style for 2026?', { options: ['Neo-Brutalist', 'Liquid Glass', 'Editorial Serif', 'Retro Y2K'], required: true }),
  ], { variant: 'minimal', submitLabel: 'Vote', accentColor: '#a3e635', source: 'HeyForm' }),
  buildForm('form-srv-testimonial', 'Testimonial Drop', 'surveys', 'Share your story', 'Featured on our homepage wall.', [
    f('text', 'Your name', { required: true }),
    f('text', 'Role & company', { placeholder: 'Founder, Acme' }),
    f('textarea', 'How did Pixelify help?', { required: true }),
    f('checkbox', 'OK to publish publicly'),
  ], { tone: 'light', submitLabel: 'Send Story', accentColor: '#7c3aed', source: 'OpnForm' }),

  // ── 6. BOOKING & EVENTS (10) ─────────────────────────────────────────────
  buildForm('form-bk-appt', 'Book Appointment', 'booking', 'Schedule a visit', 'Choose your date and preferred time.', [
    f('text', 'Full name', { colSpan: 1, required: true }),
    f('phone', 'Phone', { colSpan: 1, required: true, validation: 'phone' }),
    f('date', 'Preferred date', { colSpan: 1, required: true }),
    f('select', 'Time slot', { options: ['09:00 AM', '11:00 AM', '02:00 PM', '04:30 PM'], colSpan: 1 }),
  ], { columns: 2, submitLabel: 'Confirm Booking', accentColor: '#2563eb', source: 'shadcnspace' }),
  buildForm('form-bk-table', 'Table Reservation', 'booking', 'Reserve a table', 'Instant confirmation via SMS.', [
    f('date', 'Date', { colSpan: 1, required: true }),
    f('select', 'Guests', { options: ['2 Guests', '4 Guests', '6 Guests', '8+ Party'], colSpan: 1 }),
    f('select', 'Seating', { options: ['Indoor', 'Patio', 'Chef Counter'], colSpan: 2 }),
    f('text', 'Special occasion', { placeholder: 'Birthday, anniversary...', colSpan: 2 }),
  ], { columns: 2, tone: 'light', submitLabel: 'Book Table', accentColor: '#b45309', source: 'OpnForm' }),
  buildForm('form-bk-webinar', 'Webinar Signup', 'booking', 'Save your seat', 'Live Q&A included — free to join.', [
    f('text', 'First name', { required: true }),
    f('email', 'Work email', { required: true, validation: 'email' }),
    f('select', 'Time zone', { options: ['EST', 'PST', 'GMT', 'IST', 'CET'] }),
    f('checkbox', 'Send calendar invite (.ics)'),
  ], { variant: 'split', submitLabel: 'Register Free', accentColor: '#6366f1', source: 'HeyForm' }),
  buildForm('form-bk-workshop', 'Workshop RSVP', 'booking', 'Join live workshop', 'Limited to 30 creators per session.', [
    f('text', 'Full name', { required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('select', 'Skill track', { options: ['Beginner', 'Intermediate', 'Advanced'] }),
  ], { submitLabel: 'Reserve Spot', accentColor: '#ec4899', source: 'OpnForm' }),
  buildForm('form-bk-hotel', 'Hotel Check-In', 'booking', 'Express check-in', 'Skip the front desk queue.', [
    f('text', 'Confirmation #', { required: true }),
    f('date', 'Arrival date', { required: true }),
    f('select', 'Bed preference', { options: ['King', 'Twin', 'Suite'] }),
    f('toggle', 'Request early check-in'),
  ], { tone: 'light', submitLabel: 'Complete Check-In', accentColor: '#0f172a', source: 'Preline' }),
  buildForm('form-bk-consult', '1-on-1 Consultation', 'booking', 'Book discovery call', '30-minute strategy session.', [
    f('text', 'Your name', { required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('date', 'Date', { required: true }),
    f('textarea', 'Topics to cover'),
  ], { submitLabel: 'Schedule Call', accentColor: '#10b981', source: 'shadcn/ui' }),
  buildForm('form-bk-ticket', 'Event Registration', 'booking', 'Get your pass', 'Summit 2026 — Oct 18.', [
    f('radio', 'Pass tier', { options: ['Virtual — Free', 'General — $99', 'VIP — $249'] }),
    f('text', 'Attendee name', { required: true }),
    f('email', 'Ticket email', { required: true, validation: 'email' }),
  ], { submitLabel: 'Claim Pass', accentColor: '#f59e0b', source: 'OpnForm' }),
  buildForm('form-bk-studio', 'Studio Session', 'booking', 'Book photo studio', 'Lighting & backdrop included.', [
    f('date', 'Shoot date', { required: true }),
    f('select', 'Duration', { options: ['2 Hours', 'Half Day (4h)', 'Full Day (8h)'] }),
    f('checkbox', 'Add cyclorama backdrop'),
    f('checkbox', 'Include grip assistant'),
  ], { submitLabel: 'Book Studio', accentColor: '#a855f7', source: 'Preline' }),
  buildForm('form-bk-volunteer', 'Volunteer Signup', 'booking', 'Join our crew', 'Help make the event unforgettable.', [
    f('text', 'Name', { required: true }),
    f('email', 'Email', { required: true }),
    f('select', 'Preferred shift', { options: ['Morning', 'Afternoon', 'Evening'] }),
  ], { tone: 'light', submitLabel: 'Sign Up', accentColor: '#059669', source: 'DaisyUI' }),
  buildForm('form-bk-speaker', 'Speaker Submission', 'booking', 'Call for speakers', 'Submit your talk proposal.', [
    f('text', 'Speaker name', { required: true }),
    f('text', 'Talk title', { required: true }),
    f('select', 'Format', { options: ['Keynote (30m)', 'Workshop (60m)', 'Lightning (10m)'] }),
    f('textarea', 'Abstract', { required: true }),
  ], { variant: 'split', submitLabel: 'Submit Talk', accentColor: '#e11d48', source: 'SurveyJS' }),

  // ── 7. HR & RECRUITING (10) ──────────────────────────────────────────────
  buildForm('form-hr-apply', 'Job Application', 'hr', 'Apply for role', 'Join a fast-moving product team.', [
    f('text', 'Full name', { colSpan: 1, required: true }),
    f('email', 'Email', { colSpan: 1, required: true, validation: 'email' }),
    f('text', 'Portfolio / LinkedIn', { colSpan: 2, placeholder: 'https://...' }),
    f('file', 'Resume / CV (PDF)', { colSpan: 2, required: true }),
  ], { columns: 2, submitLabel: 'Submit Application', accentColor: '#2563eb', source: 'OpnForm' }),
  buildForm('form-hr-referral', 'Employee Referral', 'hr', 'Refer a friend', 'Earn $2,500 on successful hire.', [
    f('text', 'Candidate name', { required: true }),
    f('email', 'Candidate email', { required: true, validation: 'email' }),
    f('select', 'Open role', { options: ['Senior Designer', 'Frontend Engineer', 'AI Researcher', 'Growth Lead'] }),
  ], { tone: 'light', submitLabel: 'Submit Referral', accentColor: '#10b981', source: 'shadcnspace' }),
  buildForm('form-hr-screen', 'Candidate Screen', 'hr', 'Quick screening', 'Takes 2 minutes before our call.', [
    f('select', 'Work authorization', { options: ['Authorized', 'Requires sponsorship'] }),
    f('date', 'Earliest start date'),
    f('text', 'Salary expectations', { placeholder: '$120k–$140k' }),
  ], { submitLabel: 'Send Details', accentColor: '#6366f1', source: 'SurveyJS' }),
  buildForm('form-hr-pto', 'Time-Off Request', 'hr', 'Request PTO', 'Manager gets notified immediately.', [
    f('select', 'Leave type', { options: ['Vacation', 'Sick Day', 'Personal', 'Parental'] }),
    f('date', 'Start date', { colSpan: 1, required: true }),
    f('date', 'End date', { colSpan: 1, required: true }),
    f('textarea', 'Coverage notes', { colSpan: 2 }),
  ], { columns: 2, submitLabel: 'Submit PTO', accentColor: '#0ea5e9', source: 'Preline' }),
  buildForm('form-hr-expense', 'Expense Claim', 'hr', 'Submit expense', 'Reimbursed in next payroll cycle.', [
    f('text', 'Merchant', { required: true }),
    f('number', 'Amount ($)', { required: true, validation: 'numeric' }),
    f('date', 'Date', { required: true }),
    f('file', 'Upload receipt', { required: true }),
  ], { tone: 'light', submitLabel: 'Submit Claim', accentColor: '#f59e0b', source: 'shadcn/ui' }),
  buildForm('form-hr-perf', 'Self-Review', 'hr', 'Quarterly review', 'Reflect on impact and growth.', [
    f('rating', 'Goal achievement', { required: true }),
    f('textarea', 'Key wins', { required: true }),
    f('textarea', 'Focus for next quarter'),
  ], { submitLabel: 'Submit Review', accentColor: '#8b5cf6', source: 'SurveyJS' }),
  buildForm('form-hr-newhire', 'New Hire Intake', 'hr', 'Welcome aboard!', 'Setup laptop & benefits.', [
    f('text', 'Preferred name', { required: true }),
    f('radio', 'Laptop', { options: ['MacBook Pro', 'ThinkPad Linux'] }),
    f('select', 'T-shirt size', { options: ['S', 'M', 'L', 'XL'] }),
  ], { submitLabel: 'Finish Intake', accentColor: '#22c55e', source: 'OpnForm' }),
  buildForm('form-hr-exit', 'Exit Interview', 'hr', 'Departure feedback', 'Confidential HR review.', [
    f('rating', 'Overall experience'),
    f('textarea', 'What we did well'),
    f('textarea', 'Areas to improve'),
  ], { submitLabel: 'Submit Feedback', accentColor: '#64748b', source: 'Formbricks' }),
  buildForm('form-hr-intern', 'Internship Apply', 'hr', 'Summer 2026 Interns', 'Design & engineering cohorts.', [
    f('text', 'Name', { required: true }),
    f('text', 'University & major', { required: true }),
    f('file', 'Upload resume'),
  ], { tone: 'light', submitLabel: 'Apply Now', accentColor: '#ec4899', source: 'HeyForm' }),
  buildForm('form-hr-shift', 'Shift Swap', 'hr', 'Swap shift request', 'Coordinate team schedules cleanly.', [
    f('date', 'Original shift date', { required: true }),
    f('text', 'Covering teammate', { required: true }),
    f('checkbox', 'Teammate already confirmed'),
  ], { submitLabel: 'Request Swap', accentColor: '#f97316', source: 'DaisyUI' }),

  // ── 8. HEALTHCARE & INTAKE (8) ───────────────────────────────────────────
  buildForm('form-hlth-patient', 'Patient Intake', 'healthcare', 'New patient form', 'Complete prior to arrival.', [
    f('text', 'Full name', { colSpan: 1, required: true }),
    f('date', 'Date of birth', { colSpan: 1, required: true }),
    f('phone', 'Emergency phone', { colSpan: 2, validation: 'phone', required: true }),
    f('textarea', 'Current medications', { colSpan: 2 }),
  ], { columns: 2, tone: 'light', submitLabel: 'Submit Intake', accentColor: '#0284c7', source: 'SurveyJS' }),
  buildForm('form-hlth-dental', 'Dental Booking', 'healthcare', 'Book dental visit', 'Cleaning, checkup, or emergency.', [
    f('select', 'Service', { options: ['Routine Cleaning', 'Whitening', 'Checkup', 'Emergency'] }),
    f('date', 'Preferred date', { required: true }),
    f('phone', 'Contact number', { required: true, validation: 'phone' }),
  ], { tone: 'light', submitLabel: 'Request Slot', accentColor: '#14b8a6', source: 'OpnForm' }),
  buildForm('form-hlth-consent', 'Consent Waiver', 'healthcare', 'Informed consent', 'Read and sign electronically.', [
    f('checkbox', 'I confirm all medical info is accurate', { required: true }),
    f('signature', 'Patient signature', { required: true }),
  ], { submitLabel: 'Sign & Confirm', tone: 'light', accentColor: '#0f172a', source: 'OpnForm' }),
  buildForm('form-hlth-symptom', 'Symptom Check', 'healthcare', 'Pre-visit check', 'Help your clinician prepare.', [
    f('checkbox', 'Fever or chills'),
    f('checkbox', 'Cough or congestion'),
    f('rating', 'Pain level (1–5)'),
    f('textarea', 'Notes'),
  ], { submitLabel: 'Send Summary', accentColor: '#0ea5e9', source: 'SurveyJS' }),
  buildForm('form-hlth-telehealth', 'Telehealth Triage', 'healthcare', 'Video visit setup', 'Receive a secure room link.', [
    f('text', 'Patient name', { required: true }),
    f('email', 'Email for link', { required: true, validation: 'email' }),
    f('select', 'Concern', { options: ['General consult', 'Prescription refill', 'Lab review'] }),
  ], { submitLabel: 'Start Triage', accentColor: '#22c55e', source: 'Formbricks' }),
  buildForm('form-hlth-fitness', 'Gym Assessment', 'healthcare', 'Fitness profile', 'Personalized training plan.', [
    f('select', 'Primary goal', { options: ['Strength', 'Endurance', 'Mobility', 'Weight loss'] }),
    f('number', 'Days per week', { placeholder: '4', validation: 'numeric' }),
    f('textarea', 'Past injuries'),
  ], { submitLabel: 'Save Profile', accentColor: '#f97316', source: 'HeyForm' }),
  buildForm('form-hlth-allergy', 'Allergy Profile', 'healthcare', 'Allergy disclosure', 'Keep records up to date.', [
    f('checkbox', 'Penicillin / Antibiotics'),
    f('checkbox', 'Shellfish / Nuts'),
    f('textarea', 'Other allergies'),
  ], { tone: 'light', submitLabel: 'Update Record', accentColor: '#e11d48', source: 'Preline' }),
  buildForm('form-hlth-insurance', 'Insurance Info', 'healthcare', 'Verify coverage', 'Enter policy details securely.', [
    f('text', 'Provider name', { required: true }),
    f('text', 'Member ID', { required: true }),
    f('file', 'Upload card photo'),
  ], { submitLabel: 'Verify Policy', accentColor: '#2563eb', source: 'Preline' }),

  // ── 9. CREATOR & MARKETING (10) ──────────────────────────────────────────
  buildForm('form-mkt-newsletter', 'Newsletter Drop', 'marketing', 'Join 50K+ readers', 'Weekly design & AI digest.', [
    f('email', 'Your email', { placeholder: 'you@domain.com', required: true, validation: 'email' }),
  ], { variant: 'minimal', submitLabel: 'Subscribe Free', accentColor: '#a855f7', source: 'shadcn/ui' }),
  buildForm('form-mkt-waitlist', 'VIP Waitlist', 'marketing', 'Early access', 'Be first when v2 launches.', [
    f('text', 'First name', { required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('select', 'Team type', { options: ['Solo creator', 'Agency', 'Startup', 'Enterprise'] }),
  ], { submitLabel: 'Join Waitlist', accentColor: '#f43f5e', source: 'OpnForm' }),
  buildForm('form-mkt-lead-magnet', 'Lead Magnet', 'marketing', 'Free Template Pack', 'Get 50+ studio assets instantly.', [
    f('email', 'Send pack to', { required: true, validation: 'email' }),
    f('checkbox', 'Send future freebies'),
  ], { tone: 'light', submitLabel: 'Download Free Pack', accentColor: '#09090b', source: 'OpnForm' }),
  buildForm('form-mkt-giveaway', 'Giveaway Entry', 'marketing', 'Win a Creator Bundle', 'Closes Friday at midnight.', [
    f('text', 'Social handle', { placeholder: '@handle', required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('checkbox', 'I follow @pixelify', { required: true }),
  ], { submitLabel: 'Enter Giveaway', accentColor: '#fbbf24', source: 'HeyForm' }),
  buildForm('form-mkt-sponsor', 'Sponsor Pitch', 'marketing', 'Sponsor our channel', 'Q1/Q2 integration slots open.', [
    f('text', 'Brand name', { required: true }),
    f('email', 'Email', { required: true, validation: 'email' }),
    f('select', 'Budget range', { options: ['$1k–$5k', '$5k–$15k', '$15k+'] }),
  ], { variant: 'split', submitLabel: 'Request Media Kit', accentColor: '#3b82f6', source: 'OpnForm' }),
  buildForm('form-mkt-ugc', 'UGC Submission', 'marketing', 'Creator campaign', 'Upload your short-form clip.', [
    f('text', 'Creator handle', { required: true }),
    f('text', 'Post URL', { placeholder: 'https://tiktok.com/...' }),
    f('file', 'Upload raw video'),
  ], { submitLabel: 'Submit Entry', accentColor: '#ec4899', source: 'HeyForm' }),
  buildForm('form-mkt-podcast', 'Podcast Guest', 'marketing', 'Pitch an episode', 'Share your story with listeners.', [
    f('text', 'Your name', { required: true }),
    f('text', 'Proposed topic', { required: true }),
    f('textarea', 'Why our audience will love it'),
  ], { submitLabel: 'Send Pitch', accentColor: '#8b5cf6', source: 'OpnForm' }),
  buildForm('form-mkt-affiliate', 'Affiliate Signup', 'marketing', 'Earn 30% recurring', 'Share your link and get paid.', [
    f('text', 'Name', { required: true }),
    f('email', 'PayPal / Stripe email', { required: true, validation: 'email' }),
    f('text', 'Website / Audience'),
  ], { tone: 'light', submitLabel: 'Join Program', accentColor: '#10b981', source: 'shadcnspace' }),
  buildForm('form-mkt-mediakit', 'Media Kit Request', 'marketing', 'Download stats', 'Audience demographics & rates.', [
    f('text', 'Agency / Brand', { required: true }),
    f('email', 'Work email', { required: true, validation: 'email' }),
  ], { submitLabel: 'Send Media Kit', accentColor: '#0ea5e9', source: 'Preline' }),
  buildForm('form-mkt-commission', 'Commission Brief', 'marketing', 'Custom artwork brief', 'Tell me about your vision.', [
    f('select', 'Project type', { options: ['Poster', 'Album Cover', 'Brand Kit', 'Motion Title'] }),
    f('date', 'Target deadline'),
    f('textarea', 'Mood, refs & notes', { required: true }),
  ], { submitLabel: 'Request Quote', accentColor: '#f97316', source: 'OpnForm' }),

  // ── 10. LEGAL & SIGNATURES (7) ───────────────────────────────────────────
  buildForm('form-lgl-nda', 'Mutual NDA Sign-Off', 'legal', 'Non-Disclosure Agreement', 'Standard 2-year confidentiality.', [
    f('text', 'Full legal name', { required: true }),
    f('text', 'Company', { required: true }),
    f('date', 'Effective date', { required: true }),
    f('signature', 'Authorized signature', { required: true }),
  ], { tone: 'light', submitLabel: 'Execute NDA', accentColor: '#09090b', source: 'OpnForm' }),
  buildForm('form-lgl-contract', 'Freelance Agreement', 'legal', 'Project sign-off', 'Approve scope and milestones.', [
    f('text', 'Client name', { required: true }),
    f('text', 'Project title', { required: true }),
    f('checkbox', 'Approved scope & deposit terms', { required: true }),
    f('signature', 'Client signature', { required: true }),
  ], { tone: 'light', submitLabel: 'Sign Contract', accentColor: '#1d4ed8', source: 'SurveyJS' }),
  buildForm('form-lgl-waiver', 'Liability Waiver', 'legal', 'Event release', 'Sign before participating.', [
    f('text', 'Participant name', { required: true }),
    f('phone', 'Emergency contact', { validation: 'phone', required: true }),
    f('checkbox', 'I accept terms & risks', { required: true }),
    f('signature', 'Signature', { required: true }),
  ], { submitLabel: 'Submit Waiver', accentColor: '#ef4444', source: 'OpnForm' }),
  buildForm('form-lgl-model', 'Model Release', 'legal', 'Photo/video release', 'Commercial licensing permission.', [
    f('text', 'Model name', { required: true }),
    f('date', 'Shoot date', { required: true }),
    f('signature', 'Model signature', { required: true }),
  ], { tone: 'light', submitLabel: 'Sign Release', accentColor: '#7c3aed', source: 'OpnForm' }),
  buildForm('form-lgl-consent', 'Terms Consent', 'legal', 'Policy acceptance', 'Confirm updated privacy terms.', [
    f('email', 'Account email', { required: true, validation: 'email' }),
    f('checkbox', 'I accept updated Terms of Service', { required: true }),
    f('checkbox', 'I acknowledge Privacy Policy', { required: true }),
  ], { submitLabel: 'Confirm', accentColor: '#22c55e', source: 'DaisyUI' }),
  buildForm('form-lgl-approval', 'Design Approval', 'legal', 'Final proof sign-off', 'Approve artwork for print.', [
    f('text', 'Approver name', { required: true }),
    f('radio', 'Status', { options: ['Approved for print', 'Approved with notes', 'Needs revision'] }),
    f('signature', 'Approval signature', { required: true }),
  ], { tone: 'light', submitLabel: 'Submit Sign-Off', accentColor: '#059669', source: 'OpnForm' }),
  buildForm('form-lgl-pod', 'Delivery Confirmation', 'legal', 'Proof of delivery', 'Confirm shipment received intact.', [
    f('text', 'Tracking #', { required: true }),
    f('date', 'Received date', { required: true }),
    f('signature', 'Recipient signature', { required: true }),
  ], { submitLabel: 'Confirm Delivery', accentColor: '#f59e0b', source: 'Preline' }),
];
