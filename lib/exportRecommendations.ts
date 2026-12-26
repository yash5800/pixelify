import type { StudioFormatPreset } from './studioFormats';
import type { StudioLayer, StudioPage } from './studioTypes';

export type RecommendedExportFormat =
  | 'png'
  | 'jpeg'
  | 'webp'
  | 'svg'
  | 'pdf'
  | 'gif'
  | 'mp4'
  | 'docx'
  | 'xlsx'
  | 'pptx';

export interface ExportRecommendation {
  format: RecommendedExportFormat;
  label: string;
  badge: string;
  reason: string;
  secondaryFormat?: RecommendedExportFormat;
}

export function hasSheetOrTableLayer(
  pages: readonly StudioPage[],
  selectedLayer?: StudioLayer | null
): boolean {
  if (selectedLayer?.kind === 'table' || selectedLayer?.elementKind === 'sheet') {
    return true;
  }
  return pages.some(
    (p) =>
      !p.hidden &&
      p.layers.some(
        (l) => l.visible !== false && (l.kind === 'table' || l.elementKind === 'sheet')
      )
  );
}

export function hasAnimatedContent(pages: readonly StudioPage[]): boolean {
  return pages.some(
    (p) =>
      !p.hidden &&
      p.layers.some(
        (l) =>
          l.visible !== false &&
          (Boolean(l.animation) || Boolean(l.animatedIcon))
      )
  );
}

export function recommendExportFormat(params: {
  pages: readonly StudioPage[];
  selectedLayer?: StudioLayer | null;
  activeFormat?: StudioFormatPreset | null;
  docMode?: 'auto' | null;
  svgFilterWarning?: boolean;
}): ExportRecommendation {
  const { pages, selectedLayer, activeFormat, docMode, svgFilterWarning } = params;
  const visiblePages = pages.filter((p) => !p.hidden);

  if (docMode === 'auto') {
    return {
      format: 'docx',
      label: 'DOCX · Word Document',
      badge: 'DOCX',
      reason: 'Best for editing your document in Word or Google Docs',
      secondaryFormat: 'pdf',
    };
  }

  if (selectedLayer?.elementKind === 'sheet' || selectedLayer?.kind === 'table') {
    return {
      format: 'xlsx',
      label: 'XLSX · Excel Workbook',
      badge: 'XLSX',
      reason: 'Exports selected spreadsheet/table data cleanly to Excel',
      secondaryFormat: 'pdf',
    };
  }

  if (activeFormat?.platform === 'presentation') {
    return {
      format: 'pptx',
      label: 'PPTX · PowerPoint Deck',
      badge: 'PPTX',
      reason: 'Editable slides in PowerPoint, LibreOffice, and Google Slides',
      secondaryFormat: 'pdf',
    };
  }

  if (hasAnimatedContent(visiblePages)) {
    return {
      format: 'mp4',
      label: 'MP4 · Video Animation',
      badge: 'MP4',
      reason: 'Your design has animated layers or icons',
      secondaryFormat: 'gif',
    };
  }

  if (hasSheetOrTableLayer(visiblePages, selectedLayer)) {
    return {
      format: 'xlsx',
      label: 'XLSX · Excel Workbook',
      badge: 'XLSX',
      reason: 'Contains a spreadsheet or table ready for Excel',
      secondaryFormat: 'pdf',
    };
  }

  if (
    visiblePages.length > 1 ||
    activeFormat?.platform === 'resume' ||
    activeFormat?.platform === 'docs'
  ) {
    return {
      format: 'pdf',
      label: 'PDF · Multi-page Document',
      badge: 'PDF',
      reason:
        visiblePages.length > 1
          ? `Bundles all ${visiblePages.length} visible pages neatly`
          : 'Crisp print-ready layout for resumes and docs',
      secondaryFormat: 'png',
    };
  }

  if (
    selectedLayer &&
    !svgFilterWarning &&
    (selectedLayer.elementKind === 'vector-shape' ||
      selectedLayer.elementKind === 'path' ||
      selectedLayer.elementKind === 'studio-icon')
  ) {
    return {
      format: 'svg',
      label: 'SVG · Crisp Vector',
      badge: 'SVG',
      reason: 'Infinite sharpness for logos, icons, and vector shapes',
      secondaryFormat: 'png',
    };
  }

  return {
    format: 'png',
    label: 'PNG · Lossless Image',
    badge: 'PNG',
    reason: 'Sharpest lossless quality for social & web graphics',
    secondaryFormat: 'webp',
  };
}
