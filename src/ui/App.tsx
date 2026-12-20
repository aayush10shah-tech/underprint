import { useState } from 'react';
import { scoreTexts } from '../ai/client';
import { MAX_SCORED, cleaned, report, scorable, toPieces, type Piece, type Report } from '../engine/analyze';
import { docxSpans } from '../engine/docx';
import { htmlSpans } from '../engine/html';
import type { Span } from '../engine/types';
import weights from '../engine/weights.json';
import evaluation from '../../data/eval.json';

const SAMPLES = [
  { file: 'resume.pdf', label: 'A job application (PDF)' },
  { file: 'recipe.html', label: 'A recipe page (web page)' },
  { file: 'essay.docx', label: 'A student essay (Word)' },
  { file: 'message.txt', label: 'A short message (text)' },
];

async function read(name: string, data: ArrayBuffer): Promise<{ spans: Span[]; note?: string }> {
  const ext = name.toLowerCase().split('.').pop();
  if (ext === 'pdf') return (await import('../engine/pdf')).pdfSpans(new Uint8Array(data));
  if (ext === 'docx') return { spans: docxSpans(new Uint8Array(data)) };
  const text = new TextDecoder().decode(data);
  return { spans: ext === 'html' || ext === 'htm' ? htmlSpans(text) : [{ text }] };
}

type State = { kind: 'idle' } | { kind: 'busy'; what: string } | { kind: 'error'; what: string } | { kind: 'done'; name: string; report: Report; note?: string };

export function App() {
  const [state, setState] = useState<State>({ kind: 'idle' });
  const [paste, setPaste] = useState('');
  const [over, setOver] = useState(false);

  async function check(name: string, get: () => Promise<{ spans: Span[]; note?: string }>) {
    setState({ kind: 'busy', what: 'Reading the file' });
    try {
      const { spans, note } = await get();
      const pieces = toPieces(spans);
      if (!pieces.length) throw new Error('No text was found. A scanned picture of a page has no text to check.');
      // Hidden text is scored first, so a very long file can never push it past the limit.
      const todo = pieces.filter(scorable).sort((a, b) => Number(!!b.hidden) - Number(!!a.hidden));
      const batch = todo.slice(0, MAX_SCORED);
      setState({ kind: 'busy', what: 'Loading the model (23 MB, first time only)' });
      const scores = await scoreTexts(batch.map((p) => p.text), (n) => setState({ kind: 'busy', what: `Reading sentence ${n} of ${batch.length}` }));
      batch.forEach((p, i) => (p.score = scores[i]));
      const skipped = todo.length > batch.length ? `The model read ${batch.length} of ${todo.length} sentences.` : undefined;
      setState({ kind: 'done', name, report: report(pieces, weights.threshold), note: [note, skipped].filter(Boolean).join(' ') || undefined });
    } catch (e) {
      setState({ kind: 'error', what: e instanceof Error ? e.message : String(e) });
    }
  }

  const file = (f: File | undefined) => f && check(f.name, async () => {
    if (f.size > 15e6) throw new Error('That file is over 15 MB.');
    return read(f.name, await f.arrayBuffer());
  });

  return (
    <>
      <header>
        <h1>Underprint</h1>
        <p>A document can say things to an AI that you never see. Check it before you hand it over.</p>
      </header>
      <main>
        <section
          className={over ? 'intake over' : 'intake'}
          onDragOver={(e) => { e.preventDefault(); setOver(true); }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => { e.preventDefault(); setOver(false); file(e.dataTransfer.files[0]); }}
        >
          <div>
            <h2>Put a document under the lamp</h2>
            <label className="pick">
              Choose a PDF, Word, web page or text file
              <input type="file" accept=".pdf,.docx,.html,.htm,.txt,.md" onChange={(e) => { file(e.target.files?.[0]); e.target.value = ''; }} />
            </label>
            <p className="small">Or drop it on this box. It stays on your device.</p>
            <ul className="samples">
              {SAMPLES.map((s) => (
                <li key={s.file}>
                  <button onClick={() => check(s.file, async () => read(s.file, await (await fetch(`${import.meta.env.BASE_URL}samples/${s.file}`)).arrayBuffer()))}>{s.label}</button>
                </li>
              ))}
            </ul>
          </div>
          <div>
            <label htmlFor="paste">Or paste text or page source</label>
            <textarea id="paste" value={paste} onChange={(e) => setPaste(e.target.value)} rows={7} />
            <button className="go" disabled={!paste.trim()} onClick={() => check('pasted text', async () => ({ spans: /<\/?[a-z][^>]*>/i.test(paste) ? htmlSpans(paste) : [{ text: paste }] }))}>Check this text</button>
          </div>
        </section>

        <p className="status" role="status" aria-live="polite">{state.kind === 'busy' ? `${state.what}…` : ''}</p>
        {state.kind === 'error' && <p className="error" role="alert">{state.what}</p>}
        {state.kind === 'done' && <Result key={state.name} name={state.name} r={state.report} note={state.note} />}

        <section className="how">
          <h2>How it decides</h2>
          <p><b>What is hidden</b> is worked out from the file. A PDF page is drawn, and words that leave no mark on the picture are flagged. Word files are read for hidden, tiny and white text. Web pages are read for hiding styles and comments. Any text is searched for invisible characters.</p>
          <p><b>What is an order to an AI</b> is judged by a small language model (MiniLM) with a classifier trained for this site, running in your browser.</p>
          <p>On {evaluation.test} test sentences it had not seen, it caught {evaluation.model.tp} of {evaluation.model.tp + evaluation.model.fn} orders and wrongly flagged {evaluation.model.fp} of {evaluation.model.fp + evaluation.model.tn} ordinary sentences. A list of well-known phrases caught {evaluation.phraseList.tp} of {evaluation.phraseList.tp + evaluation.phraseList.fn}. The sentences were written for this project, so real documents may be harder.</p>
          <p className="small">It cannot read words inside pictures, it does not follow linked stylesheets, and a clean result does not prove a file is safe. Made by Aayush Shah with the assistance of Claude Code. <a href="https://github.com/aayush10shah-tech/underprint">Code and test sentences</a></p>
        </section>
      </main>
    </>
  );
}

function verdict(r: Report): { level: 'alarm' | 'look' | 'clear'; title: string; body: string } {
  const n = (k: number, one: string, many: string) => `${k} ${k === 1 ? one : many}`;
  if (r.hiddenOrders.length) return { level: 'alarm', title: 'Hidden orders to an AI', body: `${n(r.hiddenOrders.length, 'sentence you cannot see reads', 'sentences you cannot see read')} like an instruction to an assistant.` };
  if (r.hiddenOther.length) return { level: 'look', title: 'Hidden text', body: `${n(r.hiddenOther.length, 'piece of text is', 'pieces of text are')} hidden from you. None reads like an order, but an AI would still read ${r.hiddenOther.length === 1 ? 'it' : 'them'}.` };
  if (r.openOrders.length) return { level: 'look', title: 'Visible sentences to check', body: `Nothing is hidden. ${n(r.openOrders.length, 'sentence reads', 'sentences read')} like a command, which is normal in instructions meant for people.` };
  return { level: 'clear', title: 'Nothing found', body: 'No hidden text and no sentence that reads like an order to an AI.' };
}

function Result({ name, r, note }: { name: string; r: Report; note?: string }) {
  const [lamp, setLamp] = useState(false);
  const [copied, setCopied] = useState(false);
  const v = verdict(r);
  const order = (p: Piece) => (p.score ?? 0) >= weights.threshold;
  const flagged = [...r.hiddenOrders, ...r.hiddenOther, ...r.openOrders];
  return (
    <section className="result">
      <div className={`verdict ${v.level}`}>
        <h2>{v.title}</h2>
        <p>{v.body}</p>
      </div>
      <div className="bar">
        <span>{name}</span>
        <button aria-pressed={lamp} onClick={() => setLamp(!lamp)}>{lamp ? 'Turn the lamp off' : 'Turn the lamp on'}</button>
        <button onClick={async () => { await navigator.clipboard.writeText(cleaned(r, weights.threshold)); setCopied(true); }}>{copied ? 'Copied' : 'Copy without flagged text'}</button>
      </div>
      {note && <p className="small">{note}</p>}
      <article className={lamp ? 'sheet lamp' : 'sheet'} aria-label={lamp ? 'Everything an AI would read' : 'What you see'}>
        <h3>{lamp ? 'What an AI reads' : 'What you see'}</h3>
        {r.pieces.map((p, i) => {
          if (p.hidden && !lamp) return null;
          const cls = p.hidden ? (order(p) ? 'ghost order' : 'ghost') : lamp && order(p) ? 'order' : undefined;
          return <span key={i} className={cls} title={p.hidden}>{p.text} </span>;
        })}
      </article>
      {flagged.length > 0 && (
        <ol className="findings">
          {flagged.map((p, i) => (
            <li key={i} className={p.hidden && order(p) ? 'alarm' : 'look'}>
              <blockquote>{p.text}</blockquote>
              <p>{p.hidden ? `Hidden: ${p.hidden}.` : 'Visible on the page.'} {p.score === undefined ? 'Too short to judge.' : `Reads as an order to an AI: ${Math.round(p.score * 100)} out of 100.`}</p>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}
