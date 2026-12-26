import React from 'react';
import type { ReactNode } from 'react';
import type { ViewTab } from '../../types';
import PageShell, { Section, P, UL, Callout } from './PageShell';
import type { ComparisonPageData } from '../../lib/comparisons';

interface Props {
  data: ComparisonPageData;
  onTabChange: (tab: ViewTab) => void;
}

/** Render [[label|href]] tokens in copy strings as links. */
function rich(text: string): ReactNode {
  const parts: ReactNode[] = [];
  const re = /\[\[([^\]|]+)\|([^\]]+)\]\]/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let key = 0;
  while ((m = re.exec(text)) !== null) {
    if (m.index > last) parts.push(text.slice(last, m.index));
    parts.push(
      <a key={key++} href={m[2]}>
        {m[1]}
      </a>
    );
    last = m.index + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export default function ComparisonPage({ data, onTabChange }: Props) {
  const toc = [
    { id: 'answer', label: 'Short answer' },
    ...(data.table ? [{ id: 'compare', label: 'Comparison' }] : []),
    { id: 'who', label: `Who should pick what` },
    { id: 'faq', label: 'FAQ' },
  ];

  return (
    <PageShell
      eyebrow={data.eyebrow}
      title={data.title}
      description={data.description}
      updated="Last updated: December 24, 2026"
      toc={toc}
      documentTitle={data.documentTitle}
      metaDescription={data.metaDescription}
      onTabChange={onTabChange}
    >
      <Section id="answer" num={1} title="Short answer">
        {data.intro.map((para, i) => (
          <P key={i}>{rich(para)}</P>
        ))}
        {data.sourceNote && (
          <P>
            <em>{data.sourceNote}</em>
          </P>
        )}
      </Section>

      {data.table && (
        <Section id="compare" num={2} title="Side by side">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-white/10 font-mono text-[11px] uppercase tracking-wider text-white/40">
                  {data.table.headers.map((h) => (
                    <th key={h} className="py-3 pr-4 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.table.rows.map((row) => (
                  <tr key={row[0]} className="border-b border-white/5 align-top">
                    {row.map((cell, i) => (
                      <td
                        key={i}
                        className={
                          i === 0
                            ? 'py-3.5 pr-4 font-semibold text-white'
                            : 'py-3.5 pr-4 text-[14px] text-muted'
                        }
                      >
                        {rich(cell)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Section>
      )}

      <Section id="who" num={data.table ? 3 : 2} title="Who should pick what">
        <UL items={data.whoPicks.map((w) => (
          <>
            <strong>{w.heading}:</strong> {rich(w.text)}
          </>
        ))} />
      </Section>

      <Section id="faq" num={data.table ? 4 : 3} title="FAQ">
        <UL items={data.faq.map((f) => (
          <>
            <strong>{f.q}</strong> {rich(f.a)}
          </>
        ))} />
        <Callout title="Keep reading">
          <ul className="list-none space-y-1">
            {data.related.map((r) => (
              <li key={r.href}>
                <a href={r.href}>{r.label}</a>
              </li>
            ))}
          </ul>
        </Callout>
      </Section>
    </PageShell>
  );
}
