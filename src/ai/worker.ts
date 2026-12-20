/// <reference lib="webworker" />
/** MiniLM plus our small classifier, on the reader's own device. Nothing is sent anywhere. */
import { env, pipeline } from '@huggingface/transformers';
import { predict, type Head } from '../engine/head';
import weights from '../engine/weights.json';

let model: Promise<(text: string) => Promise<number[]>> | null = null;

async function load(base: string) {
  env.allowRemoteModels = false;
  env.allowLocalModels = true;
  env.localModelPath = `${base}models/`;
  const wasm = env.backends.onnx.wasm!;
  wasm.wasmPaths = `${base}ort/`;
  wasm.numThreads = 1; // GitHub Pages is not cross-origin isolated
  wasm.proxy = false;
  const extract = await pipeline('feature-extraction', 'Xenova/all-MiniLM-L6-v2', { dtype: 'q8', device: 'wasm' });
  return async (text: string) => (await extract(text, { pooling: 'mean', normalize: true })).tolist()[0] as number[];
}

self.onmessage = async (e: MessageEvent<{ id: number; base: string; texts: string[] }>) => {
  const { id, base, texts } = e.data;
  try {
    model ??= load(base);
    const embed = await model;
    const scores: number[] = [];
    for (const [i, t] of texts.entries()) {
      scores.push(predict(weights as Head, await embed(t)));
      if (i % 5 === 4) postMessage({ id, done: i + 1 });
    }
    postMessage({ id, scores });
  } catch (err) {
    model = null;
    postMessage({ id, error: String(err) });
  }
};
