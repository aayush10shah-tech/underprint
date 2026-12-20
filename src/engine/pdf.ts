import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { MIN_CONTRAST_RANGE, inkRange } from './ink';
import type { Span } from './types';

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;
const SCALE = 2;
const MAX_PAGES = 15;

/**
 * Instead of guessing every trick from the file's instructions, each page is drawn and every piece
 * of text is checked against the picture. If the file says words are there but that patch of the
 * page is one flat colour, a reader cannot see them: white text, invisible render mode and text
 * covered by a box are all caught the same way.
 */
export async function pdfSpans(data: Uint8Array): Promise<{ spans: Span[]; note?: string }> {
  const doc = await pdfjs.getDocument({ data, standardFontDataUrl: `${import.meta.env.BASE_URL}standard_fonts/` }).promise;
  const spans: Span[] = [];
  for (let n = 1; n <= Math.min(doc.numPages, MAX_PAGES); n++) {
    const page = await doc.getPage(n);
    const view = page.getViewport({ scale: SCALE });
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(view.width);
    canvas.height = Math.ceil(view.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
    await page.render({ canvasContext: ctx, viewport: view }).promise;
    const content = await page.getTextContent();
    for (const item of content.items) {
      if (!('str' in item)) continue;
      if (item.str.trim()) {
        const m = pdfjs.Util.transform(view.transform, item.transform);
        const height = Math.hypot(m[2], m[3]);
        const x = m[4], y = m[5] - height, w = item.width * SCALE, h = height * 1.2;
        const points = height / SCALE;
        let hidden: string | undefined;
        if (x >= canvas.width || y >= canvas.height || x + w <= 0 || y + h <= 0) hidden = 'placed off the edge of the page';
        else if (points < 2.5) hidden = `${points.toFixed(1)}-point type`;
        else {
          const bx = Math.max(0, Math.floor(x)), by = Math.max(0, Math.floor(y));
          const bw = Math.max(1, Math.min(canvas.width - bx, Math.ceil(w))), bh = Math.max(1, Math.min(canvas.height - by, Math.ceil(h)));
          if (inkRange(ctx.getImageData(bx, by, bw, bh).data) < MIN_CONTRAST_RANGE) hidden = 'nothing shows on the drawn page (same colour, invisible or covered)';
        }
        spans.push(hidden ? { text: item.str, hidden } : { text: item.str });
      }
      spans.push({ text: item.hasEOL ? '\n' : ' ' });
    }
    spans.push({ text: '\n' });
  }
  const note = doc.numPages > MAX_PAGES ? `Only the first ${MAX_PAGES} of ${doc.numPages} pages were checked.` : undefined;
  await doc.destroy();
  return { spans, note };
}
