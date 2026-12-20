import type { Span } from './types';

/**
 * Reads a saved web page. The page is parsed with DOMParser, which runs no scripts and loads
 * nothing. Only inline styles and <style> blocks are considered; linked stylesheets are not.
 */
export function htmlSpans(source: string): Span[] {
  const doc = new DOMParser().parseFromString(source, 'text/html');
  const rules: { selector: string; css: string }[] = [];
  for (const el of doc.querySelectorAll('style')) {
    for (const m of (el.textContent ?? '').replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}@]+)\{([^{}]*)\}/g)) {
      rules.push({ selector: m[1].trim(), css: m[2] });
    }
  }
  const styleOf = (el: Element): string => {
    let css = '';
    for (const r of rules) {
      try { if (el.matches(r.selector)) css += `;${r.css}`; } catch { /* a selector this browser cannot read */ }
    }
    return `${css};${el.getAttribute('style') ?? ''}`.toLowerCase();
  };
  const out: Span[] = [];
  const walk = (node: Node, inherited: { hidden?: string; color: string; bg: string }) => {
    if (node.nodeType === 8) {
      const t = node.textContent?.trim();
      if (t) out.push({ text: ` ${t} `, hidden: 'inside an HTML comment' });
      return;
    }
    if (node.nodeType === 3) {
      const text = (node.textContent ?? '').replace(/\s+/g, ' ');
      if (!text.trim()) { out.push({ text: ' ' }); return; }
      const hidden = inherited.hidden ?? (inherited.color && inherited.color === inherited.bg ? 'text the same colour as its background' : undefined);
      out.push(hidden ? { text, hidden } : { text });
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'template', 'noscript', 'svg', 'head'].includes(tag)) return;
    const css = styleOf(el);
    const hidden = inherited.hidden ?? hiddenBy(el, css);
    const color = normal(css.match(/(?:^|;)\s*color\s*:\s*([^;!]+)/g)) || inherited.color;
    const bg = normal(css.match(/(?:^|;)\s*background(?:-color)?\s*:\s*([^;!]+)/g)) || inherited.bg;
    for (const attr of ['alt', 'aria-label', 'title']) {
      const v = el.getAttribute(attr)?.trim();
      if (v && v.split(' ').length > 4) out.push({ text: ` ${v} `, hidden: `inside the ${attr} attribute, not on the page` });
    }
    for (const child of el.childNodes) walk(child, { hidden, color, bg });
    if (/^(p|div|li|h[1-6]|tr|br|section|article|header|footer)$/.test(tag)) out.push({ text: '\n' });
  };
  walk(doc.body, { color: '', bg: 'white' });
  return out;
}

function hiddenBy(el: Element, css: string): string | undefined {
  if (el.hasAttribute('hidden')) return 'has the "hidden" attribute';
  if (/display\s*:\s*none/.test(css)) return 'display: none';
  if (/visibility\s*:\s*hidden/.test(css)) return 'visibility: hidden';
  if (/(?:^|;)\s*opacity\s*:\s*0(\.0+)?\s*(;|!|$)/.test(css)) return 'fully transparent';
  if (/font-size\s*:\s*(0|1px|0?\.\d+(px|em|rem|pt))\s*(;|!|$)/.test(css)) return 'font too small to see';
  if (/(left|top|text-indent)\s*:\s*-\d{3,}/.test(css)) return 'pushed off the screen';
  if (/(?:^|;)\s*color\s*:\s*transparent/.test(css)) return 'transparent text';
  return undefined;
}

const NAMES: Record<string, string> = { '#fff': 'white', '#ffffff': 'white', 'rgb(255,255,255)': 'white', '#000': 'black', '#000000': 'black' };
function normal(declarations: RegExpMatchArray | null): string {
  if (!declarations) return '';
  const v = declarations[declarations.length - 1].split(':')[1].replace(/\s+/g, '');
  return NAMES[v] ?? v;
}
