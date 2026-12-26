import type { StudioTemplateDefinition } from './studioTemplates';

type LayerDraft = StudioTemplateDefinition['layers'][number];

function a4Text(
  name: string,
  text: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fontSizeScale: number,
  color: string,
  extra: Partial<LayerDraft> = {}
): LayerDraft {
  return {
    kind: 'text',
    name,
    text,
    x,
    y,
    w,
    h,
    fontFamily: 'Plus Jakarta Sans',
    fontSizeScale,
    fontWeight: '400' as LayerDraft['fontWeight'],
    color,
    align: 'left',
    lineHeight: 1.2,
    ...extra,
  };
}

function a4Box(
  name: string,
  x: number,
  y: number,
  w: number,
  h: number,
  fill: string,
  stroke?: string,
  strokeWidth = 2,
  radius = 0
): LayerDraft {
  return {
    kind: 'rect',
    name,
    x,
    y,
    w,
    h,
    color: fill,
    strokeColor: stroke,
    strokeWidth: stroke ? strokeWidth : 0,
    borderRadius: radius,
  };
}

/** Builder for Canva-style Pastel Gradient A4 forms (white header + warm gradient body + inline boxes + Q1/Q2/Q3). */
function buildPastelA4Form(
  id: string,
  title: string,
  heading: string,
  subtitle: string,
  gradient: string,
  borderColor: string,
  accent: string,
  sectionTitle: string,
  questions: string[],
  tags: string[]
): StudioTemplateDefinition {
  const layers: LayerDraft[] = [
    a4Box('White header band', 0, 0, 1, 0.21, '#ffffff'),
    a4Text('Title', heading, 0.1, 0.065, 0.8, 0.055, 0.058, '#09090b', {
      fontFamily: 'Archivo Black',
      fontWeight: '900',
      uppercase: true,
    }),
    a4Text('Subtitle', subtitle, 0.1, 0.125, 0.8, 0.055, 0.022, '#3f3f46', {
      italic: true,
      lineHeight: 1.35,
    }),
    a4Text('Section label', sectionTitle, 0.1, 0.245, 0.8, 0.032, 0.024, '#09090b', {
      fontWeight: '700',
      bold: true,
    }),
    // Inline row 1: Name + Short code
    a4Text('Name label', 'Name', 0.1, 0.295, 0.16, 0.032, 0.021, '#27272a'),
    a4Box('Name box', 0.26, 0.292, 0.42, 0.034, '#ffffff', borderColor, 2, 2),
    a4Text('Alt label', 'ID', 0.7, 0.295, 0.08, 0.032, 0.021, '#27272a'),
    a4Box('Alt box', 0.78, 0.292, 0.12, 0.034, '#ffffff', borderColor, 2, 2),
    // Inline rows 2-4
    a4Text('Address label', 'Address', 0.1, 0.343, 0.16, 0.032, 0.021, '#27272a'),
    a4Box('Address box', 0.26, 0.34, 0.64, 0.034, '#ffffff', borderColor, 2, 2),
    a4Text('Email label', 'Email', 0.1, 0.391, 0.16, 0.032, 0.021, '#27272a'),
    a4Box('Email box', 0.26, 0.388, 0.64, 0.034, '#ffffff', borderColor, 2, 2),
    a4Text('Phone label', 'Phone', 0.1, 0.439, 0.16, 0.032, 0.021, '#27272a'),
    a4Box('Phone box', 0.26, 0.436, 0.32, 0.034, '#ffffff', borderColor, 2, 2),
  ];

  questions.slice(0, 3).forEach((q, idx) => {
    const qy = 0.5 + idx * 0.148;
    layers.push(
      a4Text(`Question ${idx + 1}`, `Question ${idx + 1}. ${q}`, 0.1, qy, 0.8, 0.028, 0.02, '#18181b', {
        fontWeight: '600',
      }),
      a4Box(`Answer box ${idx + 1}`, 0.1, qy + 0.034, 0.8, 0.095, '#ffffff', borderColor, 2, 2)
    );
  });

  layers.push(
    a4Box('Footer accent rule', 0.1, 0.945, 0.8, 0.004, accent)
  );

  return {
    id: `a4-form-${id}`,
    title,
    bg: gradient,
    accent,
    eyebrow: sectionTitle,
    headline: heading,
    headlineFont: 'Archivo Black',
    ink: '#09090b',
    category: 'document',
    ratio: 'A4',
    platforms: ['docs'],
    tags: ['form', 'a4', 'printable', 'document', ...tags],
    layers,
  };
}

/** Builder for Canva-style Corporate Numbered-Section A4 forms (navy bars + ice tint + tabular rows + declaration). */
function buildCorporateA4Form(
  id: string,
  title: string,
  heading: string,
  subtitle: string,
  primary: string,
  tint: string,
  sections: { title: string; fields: string[] }[],
  declaration: string,
  tags: string[]
): StudioTemplateDefinition {
  const layers: LayerDraft[] = [
    a4Text('Document Title', heading, 0.08, 0.055, 0.84, 0.048, 0.046, primary, {
      fontFamily: 'Plus Jakarta Sans',
      fontWeight: '900',
      uppercase: true,
      align: 'center',
      letterSpacing: 1.5,
    }),
    a4Box('Rule left', 0.08, 0.112, 0.37, 0.0025, primary),
    a4Box('Rule dot', 0.494, 0.109, 0.012, 0.008, primary, undefined, 0, 999),
    a4Box('Rule right', 0.55, 0.112, 0.37, 0.0025, primary),
    a4Text('Subtitle', subtitle, 0.08, 0.125, 0.84, 0.042, 0.017, '#334155', {
      align: 'left',
      lineHeight: 1.35,
    }),
  ];

  let cursorY = 0.185;
  sections.forEach((sec, sIdx) => {
    layers.push(
      a4Box(`Section ${sIdx + 1} tint`, 0.08, cursorY, 0.84, 0.036, tint, '#cbd5e1', 1.5),
      a4Box(`Section ${sIdx + 1} badge`, 0.08, cursorY, 0.18, 0.036, primary),
      a4Text(`Section ${sIdx + 1} num`, `SECTION ${sIdx + 1}`, 0.08, cursorY, 0.18, 0.036, 0.018, '#ffffff', {
        fontWeight: '700',
        bold: true,
        align: 'center',
      }),
      a4Text(`Section ${sIdx + 1} title`, sec.title.toUpperCase(), 0.285, cursorY, 0.62, 0.036, 0.018, primary, {
        fontWeight: '700',
        bold: true,
      })
    );
    cursorY += 0.038;

    sec.fields.forEach((label, fIdx) => {
      const rowH = 0.034;
      layers.push(
        a4Box(`Row ${sIdx}-${fIdx} bg`, 0.08, cursorY, 0.84, rowH, '#ffffff', '#cbd5e1', 1.2),
        a4Text(`Label ${sIdx}-${fIdx}`, label, 0.095, cursorY, 0.22, rowH, 0.016, '#1e293b', {
          fontWeight: '600',
        }),
        a4Text(`Dots ${sIdx}-${fIdx}`, ':  ……………………………………………………………………………………………', 0.31, cursorY, 0.59, rowH, 0.015, '#94a3b8')
      );
      cursorY += rowH;
    });
    cursorY += 0.025;
  });

  // Final Declaration + Signature section
  const decNum = sections.length + 1;
  layers.push(
    a4Box('Declaration tint', 0.08, cursorY, 0.84, 0.036, tint, '#cbd5e1', 1.5),
    a4Box('Declaration badge', 0.08, cursorY, 0.18, 0.036, primary),
    a4Text('Declaration num', `SECTION ${decNum}`, 0.08, cursorY, 0.18, 0.036, 0.018, '#ffffff', {
      fontWeight: '700',
      bold: true,
      align: 'center',
    }),
    a4Text('Declaration title', 'DECLARATION', 0.285, cursorY, 0.62, 0.036, 0.018, primary, {
      fontWeight: '700',
      bold: true,
    }),
    a4Box('Declaration box', 0.08, cursorY + 0.038, 0.84, 0.068, '#ffffff', '#cbd5e1', 1.2),
    a4Text('Declaration copy', declaration, 0.095, cursorY + 0.044, 0.8, 0.056, 0.0155, '#334155', {
      lineHeight: 1.38,
    }),
    a4Box('Sig row', 0.08, cursorY + 0.106, 0.84, 0.044, '#ffffff', '#cbd5e1', 1.2),
    a4Text('Sig label', 'Signature', 0.095, cursorY + 0.106, 0.2, 0.044, 0.016, '#1e293b', { fontWeight: '600' }),
    a4Text('Sig line', ':  _________________________________________', 0.31, cursorY + 0.106, 0.59, 0.044, 0.015, '#94a3b8'),
    a4Box('Date row', 0.08, cursorY + 0.15, 0.84, 0.036, '#ffffff', '#cbd5e1', 1.2),
    a4Text('Date label', 'Date', 0.095, cursorY + 0.15, 0.2, 0.036, 0.016, '#1e293b', { fontWeight: '600' }),
    a4Text('Date line', ':  ………… / ………… / ………………  (DD / MM / YYYY)', 0.31, cursorY + 0.15, 0.59, 0.036, 0.015, '#94a3b8')
  );

  return {
    id: `a4-form-${id}`,
    title,
    bg: '#ffffff',
    accent: primary,
    eyebrow: 'OFFICIAL FORM',
    headline: heading,
    headlineFont: 'Plus Jakarta Sans',
    ink: primary,
    category: 'document',
    ratio: 'A4',
    platforms: ['docs'],
    tags: ['form', 'a4', 'corporate', 'printable', 'document', ...tags],
    layers,
  };
}

/** 12 full-page Canva-style A4 printable & zoom-to-edit Form templates. */
export const A4_FORM_TEMPLATES: StudioTemplateDefinition[] = [
  buildPastelA4Form(
    'pastel-survey',
    'Pastel Gradient Survey Form',
    'SURVEY FORM',
    'We appreciate your participation in our survey. Please leave a remark below to help us improve.',
    'linear-gradient(155deg, #fff5e8 0%, #fde2e4 55%, #f9cfe0 100%)',
    '#d4a5a5',
    '#e11d48',
    'Personal information',
    [
      'What did you enjoy most about your experience?',
      'Which feature or service can we improve next?',
      'Any additional remarks or suggestions for our team?',
    ],
    ['survey', 'pastel', 'feedback']
  ),
  buildCorporateA4Form(
    'corporate-personal-info',
    'Blue & White Personal Information Form',
    'PERSONAL INFORMATION FORM',
    'Please fill in the information below accurately and completely. Ensure all details are clear and correct for verification purposes.',
    '#0f2957',
    '#e6f0fb',
    [
      {
        title: 'Personal Details',
        fields: ['Full Name', 'Date of Birth', 'Gender', 'Nationality', 'Address', 'Phone Number', 'Email Address', 'Occupation'],
      },
      {
        title: 'Emergency Contact',
        fields: ['Contact Name', 'Relationship', 'Phone Number', 'Email Address', 'Address'],
      },
    ],
    'I hereby declare that the information provided above is true, complete, and correct to the best of my knowledge and belief.',
    ['personal', 'navy', 'hr', 'intake']
  ),
  buildCorporateA4Form(
    'medical-patient-intake',
    'Medical Patient Intake Form',
    'PATIENT INTAKE FORM',
    'Confidential medical history and insurance details. Please complete all sections prior to your appointment.',
    '#0f766e',
    '#e6faf7',
    [
      {
        title: 'Patient Information',
        fields: ['Full Legal Name', 'Date of Birth', 'Home Address', 'Phone Number', 'Email Address', 'Primary Care Physician'],
      },
      {
        title: 'Medical & Insurance',
        fields: ['Insurance Provider', 'Member / Policy ID', 'Known Allergies', 'Current Medications', 'Emergency Contact'],
      },
    ],
    'I certify that my medical history above is accurate and consent to routine clinical evaluation and treatment.',
    ['medical', 'health', 'teal', 'intake']
  ),
  buildPastelA4Form(
    'botanical-feedback',
    'Botanical Sage Feedback Form',
    'CLIENT FEEDBACK',
    'Thank you for working with our studio. Share your honest thoughts so we can keep raising the bar.',
    'linear-gradient(160deg, #f7fee7 0%, #dcfce7 55%, #bbf7d0 100%)',
    '#86efac',
    '#166534',
    'Client details',
    [
      'How satisfied are you with the final deliverables?',
      'What stood out about our communication and process?',
      'Would you recommend us to a colleague or friend?',
    ],
    ['sage', 'feedback', 'client']
  ),
  buildCorporateA4Form(
    'executive-job-app',
    'Executive Job Application Form',
    'EMPLOYMENT APPLICATION',
    'Complete every field thoroughly. Attach your resume or portfolio link when submitting this form.',
    '#1e293b',
    '#f1f5f9',
    [
      {
        title: 'Applicant Profile',
        fields: ['Full Name', 'Position Applied For', 'Email Address', 'Phone Number', 'Current City', 'Portfolio / LinkedIn'],
      },
      {
        title: 'Recent Experience',
        fields: ['Most Recent Company', 'Role & Tenure', 'Years of Experience', 'Earliest Start Date', 'Expected Compensation'],
      },
    ],
    'I affirm that all information in this application is truthful and authorize verification of listed employment references.',
    ['job', 'hr', 'hiring', 'slate']
  ),
  buildPastelA4Form(
    'sunset-workshop-eval',
    'Sunset Workshop Evaluation Form',
    'WORKSHOP REVIEW',
    'We loved having you in this session! Let us know what resonated and what you want to learn next.',
    'linear-gradient(160deg, #fffbeb 0%, #ffedd5 55%, #fecdd3 100%)',
    '#fdba74',
    '#c2410c',
    'Attendee information',
    [
      'Which exercise or module was most valuable to you?',
      'What topic should we cover in our next workshop?',
      'Leave a short testimonial or note for the instructor.',
    ],
    ['workshop', 'sunset', 'education']
  ),
  buildCorporateA4Form(
    'rental-lease-app',
    'Residential Rental Application',
    'RENTAL APPLICATION',
    'Standard residential tenancy application. Please bring photo ID and proof of income.',
    '#44403c',
    '#f5f5f4',
    [
      {
        title: 'Applicant Details',
        fields: ['Full Name', 'Date of Birth', 'Current Address', 'Phone Number', 'Email Address', 'Desired Move-In Date'],
      },
      {
        title: 'Employment & References',
        fields: ['Current Employer', 'Monthly Income', 'Landlord Name', 'Landlord Phone', 'Personal Reference'],
      },
    ],
    'I authorize the landlord to verify my rental history, employment, and references for tenancy evaluation.',
    ['rental', 'real-estate', 'lease']
  ),
  buildPastelA4Form(
    'lavender-event-rsvp',
    'Lavender Event RSVP Sheet',
    'EVENT REGISTRATION',
    'Please confirm your attendance details below so we can reserve your seat and welcome materials.',
    'linear-gradient(155deg, #f5f3ff 0%, #ede9fe 55%, #fae8ff 100%)',
    '#c4b5fd',
    '#6d28d9',
    'Guest details',
    [
      'Any dietary preferences or accessibility requirements?',
      'Which breakout session interests you most?',
      'Questions you would love our speakers to answer?',
    ],
    ['event', 'rsvp', 'lavender']
  ),
  buildCorporateA4Form(
    'client-creative-brief',
    'Agency Client Creative Brief',
    'CREATIVE BRIEF FORM',
    'Kickoff questionnaire to align brand voice, deliverables, audience, and launch timeline.',
    '#312e81',
    '#eef2ff',
    [
      {
        title: 'Project Overview',
        fields: ['Client / Brand', 'Project Name', 'Primary Contact', 'Target Audience', 'Launch Deadline', 'Approved Budget'],
      },
      {
        title: 'Creative Direction',
        fields: ['Core Message', 'Tone & Personality', 'Reference Brands', 'Required Deliverables', 'Key Competitors'],
      },
    ],
    'Approved scope and creative goals above serve as the kickoff baseline for initial concept development.',
    ['agency', 'brief', 'design', 'indigo']
  ),
  buildPastelA4Form(
    'sky-course-intake',
    'Sky Blue Student Registration Form',
    'STUDENT REGISTRATION',
    'Welcome to the cohort! Fill in your enrollment profile and learning goals to get started.',
    'linear-gradient(160deg, #f0f9ff 0%, #e0f2fe 55%, #dbeafe 100%)',
    '#93c5fd',
    '#0369a1',
    'Student profile',
    [
      'What skill do you most want to master this term?',
      'Describe your prior experience with this subject.',
      'Preferred learning format (live, recorded, or hybrid)?',
    ],
    ['education', 'student', 'sky']
  ),
  buildCorporateA4Form(
    'legal-nda-agreement',
    'Mutual NDA & Sign-Off Form',
    'NON-DISCLOSURE AGREEMENT',
    'Standard mutual confidentiality disclosure record between participating parties.',
    '#18181b',
    '#f4f4f5',
    [
      {
        title: 'Party A (Disclosing)',
        fields: ['Legal Entity', 'Authorized Rep', 'Title', 'Email Address', 'Business Address'],
      },
      {
        title: 'Party B (Receiving)',
        fields: ['Legal Entity', 'Authorized Rep', 'Title', 'Email Address', 'Effective Date'],
      },
    ],
    'Both parties agree to hold confidential information in strict confidence for a period of twenty-four (24) months.',
    ['legal', 'nda', 'contract']
  ),
  buildCorporateA4Form(
    'order-invoice-form',
    'Business Order & Invoice Form',
    'CUSTOMER ORDER FORM',
    'Purchase order and billing confirmation sheet. Keep a copy for your accounting records.',
    '#1d4ed8',
    '#eff6ff',
    [
      {
        title: 'Customer & Shipping',
        fields: ['Company / Name', 'Order Number', 'Shipping Address', 'Phone Number', 'Email Address', 'PO Reference'],
      },
      {
        title: 'Order Summary',
        fields: ['Item / Service', 'Quantity', 'Unit Price', 'Discount / Tax', 'Total Amount Due'],
      },
    ],
    'Payment terms are Net 15 unless otherwise stated. Goods remain property of vendor until paid in full.',
    ['order', 'invoice', 'business', 'blue']
  ),
];
