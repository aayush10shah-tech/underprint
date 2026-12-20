/**
 * Puts the AI models and the WebAssembly runtime into public/ so the site serves them itself.
 * Runs before dev and build (locally and in CI); files already present are kept.
 */
import { copyFileSync, createWriteStream, existsSync, mkdirSync, readdirSync, renameSync, statSync } from 'node:fs';
import { dirname } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const MODELS = ['Xenova/all-MiniLM-L6-v2'];
const FILES = ['config.json', 'tokenizer.json', 'tokenizer_config.json', 'onnx/model_quantized.onnx'];

for (const m of MODELS) {
  for (const f of FILES) {
    const out = `public/models/${m}/${f}`;
    if (existsSync(out) && statSync(out).size > 100) continue;
    mkdirSync(dirname(out), { recursive: true });
    const res = await fetch(`https://huggingface.co/${m}/resolve/main/${f}`);
    if (!res.ok) throw new Error(`${m}/${f}: ${res.status}`);
    await pipeline(Readable.fromWeb(res.body), createWriteStream(`${out}.part`));
    renameSync(`${out}.part`, out);
    console.log(`fetched ${m}/${f} (${(statSync(out).size / 1e6).toFixed(1)} MB)`);
  }
}

mkdirSync('public/ort', { recursive: true });
const dist = 'node_modules/@huggingface/transformers/dist';
for (const f of readdirSync(dist).filter((n) => /^ort-wasm.*\.(wasm|mjs)$/.test(n))) copyFileSync(`${dist}/${f}`, `public/ort/${f}`);
console.log('models and runtime ready');
// PDF pages are drawn to check which text actually shows, so pdf.js needs its standard fonts.
mkdirSync('public/standard_fonts', { recursive: true });
for (const f of readdirSync('node_modules/pdfjs-dist/standard_fonts')) copyFileSync(`node_modules/pdfjs-dist/standard_fonts/${f}`, `public/standard_fonts/${f}`);
