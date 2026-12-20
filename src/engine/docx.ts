import { strFromU8, unzipSync } from 'fflate';
import type { Span } from './types';

const unxml = (s: string) => s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');

/** Reads word/document.xml run by run, keeping the formatting that hides text from a reader. */
export function docxXmlSpans(xml: string): Span[] {
  const out: Span[] = [];
  for (const para of xml.split('</w:p>')) {
    let any = false;
    for (const run of para.match(/<w:r[ >][\s\S]*?<\/w:r>/g) ?? []) {
      const text = [...run.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>/g)].map((m) => unxml(m[1])).join('');
      if (!text) continue;
      const pr = run.match(/<w:rPr>([\s\S]*?)<\/w:rPr>/)?.[1] ?? '';
      const size = Number(pr.match(/<w:sz w:val="(\d+)"/)?.[1] ?? 22) / 2;
      const color = pr.match(/<w:color w:val="([0-9A-Fa-f]{6})"/)?.[1];
      const shaded = /<w:(highlight|shd) /.test(pr);
      const hidden = /<w:vanish(\/| w:val="(1|true)")/.test(pr)
        ? 'marked "hidden text" in Word'
        : size <= 2
          ? `${size}-point type`
          : color && !shaded && parseInt(color.slice(0, 2), 16) > 244 && parseInt(color.slice(2, 4), 16) > 244 && parseInt(color.slice(4), 16) > 244
            ? 'white text on a white page'
            : undefined;
      out.push(hidden ? { text, hidden } : { text });
      any = true;
    }
    if (any) out.push({ text: '\n' });
  }
  return out;
}

export function docxSpans(data: Uint8Array): Span[] {
  const file = unzipSync(data, { filter: (f) => f.name === 'word/document.xml' })['word/document.xml'];
  if (!file) throw new Error('This is not a Word .docx file.');
  return docxXmlSpans(strFromU8(file));
}
