import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import BlogPostView from '@/components/BlogPostView';
import { getAllPosts, getPostBySlug, postPath, LANGUAGES } from '@/data/posts';
import { PREFIXED_LANGUAGES } from '@/lib/i18n';

// This is the legacy /<lang>/blog/<slug>/ alias family. Valid combinations are
// enumerated below; anything else must 404 instead of soft-rendering a 200.
export const dynamicParams = false;

export function generateStaticParams() {
  return PREFIXED_LANGUAGES.flatMap((l) =>
    getAllPosts(l.code).map((p) => ({
      lang: l.code,
      slug: p.slug,
    }))
  );
}

export async function generateMetadata({
  params,
}: {
  params: { lang: string; slug: string };
}): Promise<Metadata> {
  const { lang, slug } = params;
  const post = getPostBySlug(slug, lang);

  if (!post) {
    return { title: 'Article not found | Pixelify' };
  }

  const siblings = LANGUAGES.flatMap((l) => getAllPosts(l.code)).filter((p) => p.slug === slug);

  return {
    title: `${post.title} | Pixelify`,
    description: post.description,
    alternates: {
      // The canonical article family is /blog/<lang>/<slug>/ (English unprefixed).
      canonical: postPath(post),
      languages: Object.fromEntries(siblings.map((p) => [p.lang, postPath(p)])),
    },
    openGraph: {
      type: 'article',
      title: post.title,
      description: post.description,
      locale: lang,
      images: [{ url: post.cover, alt: post.coverAlt }],
    },
  };
}

export default function LocalizedBlogPostPage({
  params,
}: {
  params: { lang: string; slug: string };
}) {
  const { lang, slug } = params;
  const post = getPostBySlug(slug, lang);

  if (!post) {
    notFound();
  }

  return <BlogPostView slug={slug} lang={lang} />;
}

