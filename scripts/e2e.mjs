// Runs every sample through the built site in Chrome and prints what it says. BASE overrides the address.
import { chromium } from '../../twenty-minutes/node_modules/playwright-core/index.mjs';
import { mkdirSync } from 'node:fs';
import { serve } from './serve.mjs';
const server = process.env.BASE ? null : await serve();
const base = process.env.BASE ?? server.url;
mkdirSync('submission/screenshots', { recursive: true });
const b = await chromium.launch({ channel: 'chrome' });
const p = await b.newPage({ viewport: { width: 1200, height: 800 }, deviceScaleFactor: 1.5 });
const errors = [], outside = [];
p.on('pageerror', (e) => errors.push(e.message));
p.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
p.on('request', (r) => { if (!r.url().startsWith(base) && !/^(blob|data):/.test(r.url())) outside.push(r.url()); });
await p.goto(base);
await p.screenshot({ path: 'submission/screenshots/01-start.png' });
let n = 2;
for (const name of ['A job application', 'A recipe page', 'A student essay', 'A short message']) {
  await p.getByRole('button', { name: new RegExp(name) }).click();
  await p.locator('.result, .error').first().waitFor({ timeout: 120000 });
  await p.waitForFunction(() => !document.querySelector('.status').textContent);
  console.log(`\n== ${name}\n${await p.locator('.result, .error').first().innerText()}`);
  await p.locator('.verdict').evaluate((e) => window.scrollTo(0, e.offsetTop - 12));
  if (n === 2) { await p.screenshot({ path: 'submission/screenshots/02-what-you-see.png' }); n++; }
  await p.getByRole('button', { name: 'Turn the lamp on' }).click();
  await p.waitForTimeout(700);
  await p.locator('.verdict').evaluate((e) => window.scrollTo(0, e.offsetTop - 12));
  await p.screenshot({ path: `submission/screenshots/0${n++}-${name.split(' ').pop()}-under-the-lamp.png` });
}
await p.locator('.how').screenshot({ path: 'submission/screenshots/07-how-it-decides.png' });
await p.setViewportSize({ width: 375, height: 800 });
console.log('\nphone width overflow:', await p.evaluate(() => document.documentElement.scrollWidth - innerWidth));
console.log('errors:', errors, '\nrequests off site:', outside);
await b.close();
server?.close();
