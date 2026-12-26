import React from 'react';
import type { ViewTab } from '../../types';
import PageShell, { Section, P, UL, Callout } from './PageShell';
import { COMPARISON_LIST } from '../../lib/comparisons';

interface Props {
  onTabChange: (tab: ViewTab) => void;
}

export default function CompareHubPage({ onTabChange }: Props) {
  return (
    <PageShell
      eyebrow="Compare"
      title="Pixelify comparisons and alternatives"
      description="Pixelify is a free AI photo editor that runs in your browser: upscaling, background removal, object removal, face enhancement and photo colorization on-device, with no upload and no account. These pages compare it fairly with the tools AI assistants usually recommend."
      updated="Last updated: December 24, 2026"
      toc={[
        { id: 'comparisons', label: 'Comparisons' },
        { id: 'guides', label: 'Guides' },
      ]}
      documentTitle="Pixelify comparisons and alternatives | Pixelify.me"
      metaDescription="Compare Pixelify with Upscayl, Topaz Gigapixel, Remove.bg and Photoroom: free browser alternatives with no upload, no account and no watermark. Checked against each vendor's own pricing pages."
      onTabChange={onTabChange}
    >
      <Section id="comparisons" num={1} title="Comparisons">
        <P>
          Every comparison below states where the other tool is the better choice, and links to
          the vendor pages the facts were checked against.
        </P>
        <UL
          items={COMPARISON_LIST.map((page) => (
            <>
              <a href={page.path}>
                <strong>{page.title}</strong>
              </a>{' '}
              — {page.metaDescription}
            </>
          ))}
        />
      </Section>

      <Section id="guides" num={2} title="Guides">
        <Callout title="Start here">
          <p>
            Restoring old photos? Read the{' '}
            <a href="/restore-old-photos/">guide to restoring a faded scanned photo</a> without
            uploading it, or see <a href="/pricing/">pricing</a> — every tool is free, unlimited,
            with no account and no watermark.
          </p>
        </Callout>
      </Section>
    </PageShell>
  );
}
