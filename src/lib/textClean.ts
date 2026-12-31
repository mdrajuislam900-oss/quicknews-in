/**
 * Cleanly decodes HTML/XML entities (including double-encoded sequences like
 * `&amp;nbsp;` or `&amp;quot;`), strips stray HTML tags, and normalizes
 * whitespace so headlines and summaries render as crisp plain text.
 */

const NAMED_ENTITIES: Record<string, string> = {
  nbsp: ' ',
  ensp: ' ',
  emsp: ' ',
  thinsp: ' ',
  zwnj: '',
  zwj: '',
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  rsquo: "'",
  lsquo: "'",
  sbquo: "'",
  rdquo: '"',
  ldquo: '"',
  bdquo: '"',
  ndash: '–',
  mdash: '—',
  minus: '−',
  hellip: '…',
  bull: '•',
  middot: '·',
  copy: '©',
  reg: '®',
  trade: '™',
  rupee: '₹',
  euro: '€',
  pound: '£',
  deg: '°',
  times: '×',
  divide: '÷',
  frac12: '½',
  frac14: '¼',
  frac34: '¾',
  prime: '′',
  Prime: '″',
};

function decodeEntityPass(input: string): string {
  return input
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&([a-zA-Z][a-zA-Z0-9]*);/g, (full, name: string) => {
      const mapped = NAMED_ENTITIES[name.toLowerCase()];
      return mapped !== undefined ? mapped : full;
    })
    .replace(/&#(\d+);/g, (full, codeStr: string) => {
      const code = Number.parseInt(codeStr, 10);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return full;
      try {
        return String.fromCodePoint(code);
      } catch {
        return full;
      }
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (full, hexStr: string) => {
      const code = Number.parseInt(hexStr, 16);
      if (!Number.isFinite(code) || code <= 0 || code > 0x10ffff) return full;
      try {
        return String.fromCodePoint(code);
      } catch {
        return full;
      }
    });
}

export function decodeHtmlEntities(raw?: unknown): string {
  if (typeof raw !== 'string' || !raw) return '';
  let current = raw;
  for (let pass = 0; pass < 3; pass += 1) {
    const next = decodeEntityPass(current);
    if (next === current) break;
    current = next;
  }
  return current;
}

export function cleanNewsText(raw?: unknown): string {
  if (typeof raw !== 'string' || !raw) return '';
  return decodeHtmlEntities(raw)
    .replace(/<[^>]+>/g, ' ')
    .replace(/[\u00A0\u2000-\u200B\u202F\u205F\u3000\uFEFF]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Strips redundant Google News publisher suffix echoes from a summary when it
 * merely repeats the headline followed by the publisher name.
 */
export function cleanNewsSummary(rawSummary: unknown, cleanHeadline: string): string {
  let summary = cleanNewsText(rawSummary);
  if (!summary) return '';

  // Remove orphaned trailing entity fragments or dashes left by truncated RSS feeds.
  summary = summary.replace(/\s*[-–—|·]\s*$/, '').trim();

  if (cleanHeadline) {
    const normHeadline = cleanHeadline.toLowerCase().replace(/\s+/g, ' ').trim();
    const normSummary = summary.toLowerCase().replace(/\s+/g, ' ').trim();

    if (normSummary === normHeadline) {
      return '';
    }

    // Google News RSS descriptions frequently contain "<Headline>   <Publisher Name>".
    if (normSummary.startsWith(normHeadline)) {
      const remainder = summary.slice(cleanHeadline.length).trim();
      const strippedRemainder = remainder.replace(/^[-–—|·:,]+\s*/, '').trim();
      if (!strippedRemainder || strippedRemainder.length <= 42) {
        return '';
      }
      if (strippedRemainder.length > 50) {
        return strippedRemainder;
      }
    }
  }

  return summary;
}
