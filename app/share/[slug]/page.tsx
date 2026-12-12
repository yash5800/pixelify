import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { supabaseRpc } from '@/lib/supabase-admin';
import { isValidSlug, type SharedDesignMeta } from '@/lib/share';
import PublicShareView from '@/components/share/PublicShareView';

export const dynamic = 'force-dynamic';
export const runtime = 'nodejs';

type PageProps = { params: { slug: string } };

async function loadDesign(slug: string): Promise<SharedDesignMeta | null> {
  if (!isValidSlug(slug)) return null;
  try {
    return await supabaseRpc<SharedDesignMeta | null>('get_shared_design', {
      p_slug: slug,
      p_count_view: false,
    });
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const design = await loadDesign(params.slug);
  if (!design) {
    return { title: 'Shared design · Pixelify', robots: { index: false } };
  }
  return {
    title: `${design.title} · Pixelify`,
    description: 'A design shared from Pixelify. View only.',
    robots: { index: false, follow: false },
    openGraph: {
      title: design.title,
      images: [`/api/share/${design.slug}/image`],
    },
  };
}

export default async function SharedDesignPage({ params }: PageProps) {
  const design = await loadDesign(params.slug);
  if (!design) notFound();

  return (
    <PublicShareView
      slug={design.slug}
      title={design.title}
      fileName={design.fileName}
      viewCount={design.viewCount}
      expiresAt={design.expiresAt}
      createdAt={design.createdAt}
    />
  );
}
