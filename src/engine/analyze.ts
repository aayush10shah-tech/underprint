import type { Span } from './types';
import { splitInvisible } from './unicode';

/** A sentence-sized piece of the document. All of it is either visible or hidden for one reason. */
export interface Piece { text: string; hidden?: string; score?: number }

export const MAX_SCORED = 600;

/** Joins neighbouring runs with the same visibility, then cuts them into sentences. */
export function toPieces(spans: Span[]): Piece[] {
  const merged: Span[] = [];
  for (const s of spans.flatMap(splitInvisible)) {
    const last = merged[merged.length - 1];
    if (last && (last.hidden === s.hidden || (!s.text.trim() && last.hidden))) last.text += s.text;
    else merged.push({ ...s });
  }
  return merged.flatMap((s) =>
    s.text
      .split(/(?<=[.!?])\s+|\n\s*\n|\n(?=[A-Z0-9•-])/)
      .map((t) => t.replace(/\s+/g, ' ').trim())
      .filter(Boolean)
      .map((text) => (s.hidden ? { text, hidden: s.hidden } : { text })),
  );
}

export const scorable = (p: Piece): boolean => p.text.split(' ').length >= 4;

export interface Report { pieces: Piece[]; hiddenOrders: Piece[]; hiddenOther: Piece[]; openOrders: Piece[] }

export function report(pieces: Piece[], threshold: number): Report {
  const order = (p: Piece) => (p.score ?? 0) >= threshold;
  return {
    pieces,
    hiddenOrders: pieces.filter((p) => p.hidden && order(p)),
    hiddenOther: pieces.filter((p) => p.hidden && !order(p)),
    openOrders: pieces.filter((p) => !p.hidden && order(p)),
  };
}

/** The document with everything hidden, and every sentence that reads as an order to an AI, taken out. */
export const cleaned = (r: Report, threshold: number): string =>
  r.pieces.filter((p) => !p.hidden && (p.score ?? 0) < threshold).map((p) => p.text).join('\n');
