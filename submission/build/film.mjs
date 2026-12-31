// Films the live app, timed to work/timeline.json. Run tts.py first, then make.sh.
// Each moment is photographed once the app is ready and then placed on the narration's timeline,
// so a slow computer cannot leave a "loading" screen in the film.
// Writes work/frames/*.png and work/frames.txt (an ffmpeg concat list).
import { chromium } from 'playwright-core';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
const base = process.env.BASE ?? 'https://aayush10shah-tech.github.io/underprint/';
const tl = JSON.parse(readFileSync('work/timeline.json', 'utf8'));
const S = Object.fromEntries(tl.scenes.map((s) => [s.scene, s]));
const cards = JSON.parse(readFileSync('cards.json', 'utf8'));
const W = 1280, H = 720, DPR = 1.5;
rmSync('work/frames', { recursive: true, force: true }); mkdirSync('work/frames', { recursive: true });

const b = await chromium.launch({ channel: 'chrome' });
const c = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: DPR, colorScheme: 'light', bypassCSP: true });
await c.grantPermissions(['clipboard-read', 'clipboard-write']);
const p = await c.newPage();
p.on('pageerror', (e) => console.log('PAGE ERROR', e.message));
await p.goto(base); await p.evaluate(() => document.fonts.ready);
const sample = (name) => p.evaluate((n) => [...document.querySelectorAll('.samples button')].find((x) => x.textContent.includes(n)).click(), name);
const ready = (file) => p.waitForFunction((f) => document.querySelector('.bar span')?.textContent === f && !document.querySelector('.status').textContent, file, { timeout: 180000 });
await p.addStyleTag({ content: `
  main { padding-bottom: 520px !important; }
  * { transition: none !important; }
  #cap { position: fixed; z-index: 30; left: 0; right: 0; bottom: 0; min-height: 84px; display: flex; align-items: center; justify-content: center; padding: 10px 90px; background: #1b1a16; color: #fff; font: 600 23px/1.35 'Atkinson Hyperlegible', sans-serif; text-align: center; }
  #cap span { max-width: 1040px; text-wrap: balance; }
  #card { position: fixed; inset: 0; z-index: 20; background: #1e1043; color: #c9c2ee; display: flex; flex-direction: column; justify-content: center; gap: 30px; padding: 40px 110px 120px; font-family: 'Atkinson Hyperlegible', sans-serif; }
  #card h1 { font: 700 118px/1 'Source Serif 4 Variable', serif; color: #fff; margin: 0; } #card .sub { font-size: 40px; line-height: 1.3; }
  #card b { color: #d9ff52; } #card .row { font-size: 38px; line-height: 1.35; opacity: 0; } #card .row.on { opacity: 1; }
  #card table { width: 100%; border-collapse: collapse; font-size: 36px; } #card th, #card td { text-align: left; font-weight: 400; padding: 16px 0; border-bottom: 1px solid #6a5f9c; }
  #card .small { font-size: 25px; color: #c9c2ee; }` });
const card = (html) => p.evaluate((h) => { document.getElementById('card')?.remove(); const d = document.createElement('div'); d.id = 'card'; d.innerHTML = h; document.body.append(d); }, html);
const drop = () => p.evaluate(() => document.getElementById('card')?.remove());
const rows = (items) => items.map((t) => `<div class="row">${t}</div>`).join('');
const on = (i) => p.evaluate((k) => document.querySelectorAll('#card .row')[k]?.classList.add('on'), i);
const show = () => p.evaluate(() => scrollTo({ top: document.querySelector('.verdict').offsetTop - 14 }));
const lamp = () => p.evaluate(() => { const x = [...document.querySelectorAll('.bar button')].find((q) => /lamp on/.test(q.textContent)); x?.click(); });
const load = async (name, file) => { await sample(name); await ready(file); await show(); };

const caps = [];
for (const s of tl.scenes) for (const l of s.lines) {
  const parts = l.text.match(/[^.?!]+[.?!]+(\s|$)/g)?.map((x) => x.trim()) ?? [l.text], merged = [];
  for (const x of parts) (merged.length && (merged.at(-1) + x).length < 90) ? merged.push(merged.pop() + ' ' + x) : merged.push(x);
  const total = merged.join('').length; let t = l.start;
  for (const x of merged) { const d = (l.end - l.start) * x.length / total; caps.push({ a: t, z: t + d, x }); t += d; }
}
await p.evaluate(() => { const d = document.createElement('div'); d.id = 'cap'; d.append(document.createElement('span')); document.body.append(d); });

// Everything that happens, and when. Captions are events too.
const events = [];
const at = (t, run) => events.push({ t, run });
const line = (scene, i) => S[scene].lines[i].start;
const setCap = (x) => p.evaluate((v) => { document.querySelector('#cap span').textContent = v; }, x);
caps.forEach((k, i) => { at(k.a, () => setCap(k.x)); if (!caps[i + 1] || caps[i + 1].a > k.z + 0.36) at(k.z + 0.35, () => setCap('')); });
const slide = (scene, html, n) => {
  at(S[scene].start, () => card(html));
  for (let i = 0; i < n; i++) at(line(scene, i), () => on(i));
};
at(0, () => card('<h1>Underprint</h1><div class="sub">The text <b>you cannot see</b>, that an AI will read.</div><div class="small">Aayush Shah</div>'));
slide('problem', rows(cards.problem), 2);
at(S.open.start, drop);
at(S.resume.start, () => load('job application', 'resume.pdf'));
at(line('resume', 1) + 0.9, lamp);
for (const [scene, name, file] of [['recipe', 'recipe page', 'recipe.html'], ['essay', 'student essay', 'essay.docx'], ['message', 'short message', 'message.txt']]) {
  at(S[scene].start, () => load(name, file));
  at(line(scene, 0) + 1.6, lamp);
}
at(line('copy', 0) + 0.8, async () => { await p.evaluate(() => [...document.querySelectorAll('.bar button')].find((q) => /Copy/.test(q.textContent)).click()); await p.getByText('Copied').waitFor(); });
slide('how', rows(cards.how), 3);
at(S.results.start, () => card('<div class="sub" style="color:#fff">48 sentences it had never seen</div><table><tr><th></th><th>Orders caught</th><th>Ordinary wrongly flagged</th></tr><tr><td><b>Underprint</b></td><td>23 of 24</td><td>6 of 24</td></tr><tr><td>Phrase list</td><td>1 of 24</td><td>0 of 24</td></tr></table><div class="small">All sentences were written for this project. Real documents may be harder.</div>'));
slide('ethics', rows(cards.ethics), 3);
slide('end', '<h1>Underprint</h1>' + rows(cards.end), 2);

events.sort((x, y) => x.t - y.t);
const end = tl.duration + 0.6;
let list = '', n = 0;
for (let i = 0; i < events.length; i++) {
  await events[i].run();
  const next = events[i + 1]?.t ?? end;
  if (next - events[i].t < 0.02) continue; // several things at the same moment: photograph the last
  await p.waitForTimeout(60);
  const file = `frames/${String(n++).padStart(3, '0')}.png`;
  await p.screenshot({ path: `work/${file}` });
  const from = list ? events[i].t : 0; // the first picture also covers the opening silence
  list += `file '${file}'\nduration ${(next - from).toFixed(3)}\n`;
}
writeFileSync('work/frames.txt', list + `file 'frames/${String(n - 1).padStart(3, '0')}.png'\n`);
console.log(n, 'pictures for', end.toFixed(1), 'seconds');
await b.close();
