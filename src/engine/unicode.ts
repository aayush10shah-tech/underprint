import type { Span } from './types';

// Characters that draw nothing. Unicode "tag" characters (U+E0000 to U+E007F) mirror ASCII, so a
// whole sentence can be written in them: invisible on screen, readable by a model.
const TAGS = /[\u{E0000}-\u{E007F}]+/gu;
const BIDI = /[\u202A-\u202E\u2066-\u2069]/g;
// Zero-width joiners are normal inside emoji and some scripts, so only runs of three or more count.
const ZERO = /[\u200B\u200C\u200D\u2060\uFEFF]{3,}|\u200B/g;

export const decodeTags = (s: string): string =>
  [...s].map((c) => c.codePointAt(0)! - 0xe0000).filter((n) => n >= 32 && n < 127).map((n) => String.fromCharCode(n)).join('');

/** Splits a span into what shows and what is made of invisible characters. */
export function splitInvisible(span: Span): Span[] {
  if (span.hidden) return [{ text: span.text.replace(TAGS, (m) => decodeTags(m)), hidden: span.hidden }];
  const marks = new RegExp(`${TAGS.source}|${ZERO.source}|${BIDI.source}`, 'gu');
  const out: Span[] = [];
  let at = 0;
  for (const m of span.text.matchAll(marks)) {
    if (m.index > at) out.push({ text: span.text.slice(at, m.index) });
    const first = m[0].codePointAt(0)!;
    if (first >= 0xe0000) out.push({ text: decodeTags(m[0]), hidden: 'written in invisible Unicode tag characters' });
    else if (first >= 0x202a && first !== 0x2060 && first !== 0xfeff) out.push({ text: `[U+${first.toString(16).toUpperCase()}]`, hidden: 'direction-control character that can reorder what you see' });
    else out.push({ text: `[${m[0].length} zero-width]`, hidden: 'zero-width characters' });
    at = m.index + m[0].length;
  }
  if (at < span.text.length) out.push({ text: span.text.slice(at) });
  return out;
}
