// SVG content gate (final-fix Item 2): dangerous constructs that must never
// reach the dangerouslySetInnerHTML / verbatim-markup sinks (pack tiles,
// stage shapes, SVG export embeds). Fail-closed at ingest; corpus-scanned
// by scripts/asset-packs.test.mjs.
const DANGEROUS = [
  ['script element', /<script[\s/>]/i],
  ['on* event-handler attribute', /\son[a-zA-Z]+\s*=/i],
  ['javascript: URL', /javascript\s*:/i],
  ['foreignObject element', /<foreignObject[\s/>]/i],
];

/** Names of dangerous constructs found in `svg` (empty when clean). */
export function findDangerousSvgConstructs(svg) {
  return DANGEROUS.filter(([, re]) => re.test(svg)).map(([label]) => label);
}

/** Throws a clear, file-naming error when `svg` contains dangerous constructs. */
export function assertSafeSvg(svg, label) {
  const found = findDangerousSvgConstructs(svg);
  if (found.length) {
    throw new Error(`Refusing to ingest ${label}: dangerous SVG construct(s): ${found.join(', ')}`);
  }
}
