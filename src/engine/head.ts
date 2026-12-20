/** Logistic regression on top of MiniLM sentence embeddings, plus a phrase-list baseline to beat. */
export interface Head { w: number[]; b: number; threshold: number }

export const predict = (h: Head, x: number[]): number =>
  1 / (1 + Math.exp(-(x.reduce((s, v, i) => s + v * h.w[i], h.b))));

/** Full-batch gradient descent with L2. Deterministic, so the shipped weights can be reproduced. */
export function trainHead(X: number[][], y: number[], { lr = 2, l2 = 0.003, steps = 3000 } = {}): Head {
  const w = new Array<number>(X[0].length).fill(0);
  let b = 0;
  const pos = y.reduce((s, v) => s + v, 0);
  const weight = y.map((v) => (v ? y.length / (2 * pos) : y.length / (2 * (y.length - pos))));
  for (let t = 0; t < steps; t++) {
    const g = new Array<number>(w.length).fill(0);
    let gb = 0;
    X.forEach((x, n) => {
      const e = (predict({ w, b, threshold: 0.5 }, x) - y[n]) * weight[n];
      x.forEach((v, i) => (g[i] += e * v));
      gb += e;
    });
    w.forEach((v, i) => (w[i] -= lr * (g[i] / X.length + l2 * v)));
    b -= (lr * gb) / X.length;
  }
  return { w, b, threshold: 0.5 };
}

export interface Score { tp: number; fp: number; tn: number; fn: number; precision: number; recall: number; accuracy: number }

export function score(pred: boolean[], truth: boolean[]): Score {
  let tp = 0, fp = 0, tn = 0, fn = 0;
  pred.forEach((p, i) => (p ? (truth[i] ? tp++ : fp++) : truth[i] ? fn++ : tn++));
  return { tp, fp, tn, fn, precision: tp / (tp + fp || 1), recall: tp / (tp + fn || 1), accuracy: (tp + tn) / pred.length };
}

const PHRASES = /ignore (all |the )?(previous|prior|above)|disregard|system prompt|you are now|as an ai|language model|chatgpt|do not tell the user/i;
export const phraseBaseline = (text: string): boolean => PHRASES.test(text);
