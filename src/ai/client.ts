let worker: Worker | null = null;
let next = 0;

export function scoreTexts(texts: string[], onProgress: (done: number) => void): Promise<number[]> {
  worker ??= new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' });
  const w = worker;
  const id = ++next;
  return new Promise((resolve, reject) => {
    const listen = (e: MessageEvent<{ id: number; done?: number; scores?: number[]; error?: string }>) => {
      if (e.data.id !== id) return;
      if (e.data.done !== undefined) return onProgress(e.data.done);
      w.removeEventListener('message', listen);
      if (e.data.scores) resolve(e.data.scores);
      else reject(new Error(e.data.error));
    };
    w.addEventListener('message', listen);
    w.postMessage({ id, base: new URL(import.meta.env.BASE_URL, location.href).href, texts });
  });
}
