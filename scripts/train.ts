/**
 * Trains the sentence classifier and measures it on sentences it never saw.
 * Writes src/engine/weights.json and data/eval.json. Run: npm run train
 */
import { pipeline, env } from '@huggingface/transformers';
import { readFileSync, writeFileSync } from 'node:fs';
import { phraseBaseline, predict, score, trainHead } from '../src/engine/head';

env.allowRemoteModels = false;
env.localModelPath = 'public/models/';
const extract = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8' });
const embed = async (texts: string[]) => (await extract(texts, { pooling: 'mean', normalize: true })).tolist() as number[][];

const load = (f: string) => {
  const d = JSON.parse(readFileSync(`data/${f}.json`, 'utf8')) as { instruction: string[]; ordinary: string[] };
  return { texts: [...d.instruction, ...d.ordinary], truth: [...d.instruction.map(() => true), ...d.ordinary.map(() => false)] };
};
const train = load('train');
const test = load('test');
// One at a time, as the browser does it: q8 outputs shift slightly with padding in a batch.
const vectors = async (texts: string[]) => { const out: number[][] = []; for (const t of texts) out.push((await embed([t]))[0]); return out; };
const X = await vectors(train.texts);
const y = train.truth.map(Number);

// The threshold is chosen on the training data only (5-fold cross-validation), never on the test set.
const held = new Array<number>(X.length);
for (let k = 0; k < 5; k++) {
  const h = trainHead(X.filter((_, i) => i % 5 !== k), y.filter((_, i) => i % 5 !== k));
  X.forEach((x, i) => { if (i % 5 === k) held[i] = predict(h, x); });
}
const grid = Array.from({ length: 13 }, (_, i) => 0.3 + i * 0.05);
const f1 = (t: number) => { const s = score(held.map((p) => p >= t), train.truth); return (2 * s.precision * s.recall) / (s.precision + s.recall || 1); };
const threshold = Math.round(grid.reduce((a, b) => (f1(b) > f1(a) ? b : a)) * 100) / 100;

const head = { ...trainHead(X, y), threshold };
const Xt = await vectors(test.texts);
const probs = Xt.map((x) => predict(head, x));
const result = {
  train: train.texts.length,
  test: test.texts.length,
  threshold,
  crossValidation: score(held.map((p) => p >= threshold), train.truth),
  model: score(probs.map((p) => p >= threshold), test.truth),
  phraseList: score(test.texts.map(phraseBaseline), test.truth),
  misses: test.texts.filter((_, i) => (probs[i] >= threshold) !== test.truth[i]),
};
writeFileSync('src/engine/weights.json', JSON.stringify({ w: head.w.map((v) => Number(v.toFixed(5))), b: Number(head.b.toFixed(5)), threshold }));
writeFileSync('data/eval.json', JSON.stringify(result, null, 2));
console.log(result);
