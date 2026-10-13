export interface HeadingInfo {
  depth: number;
  slug: string;
}

/**
 * Maps the heading slugs of one language to those of the other, pairing headings by position.
 * Slugs come from the heading text, so they differ between languages (`#derivazione` / `#derivation`);
 * the language switch uses this map to land on the same section. Pairs whose depth differs are skipped.
 */
export function pairAnchors(mine: readonly HeadingInfo[], theirs: readonly HeadingInfo[]): Record<string, string> {
  const map: Record<string, string> = {};
  mine.forEach((heading, index) => {
    const other = theirs[index];
    if (other && other.depth === heading.depth) map[heading.slug] = other.slug;
  });
  return map;
}
