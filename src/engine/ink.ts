/** Below this brightness spread (0 to 255) a patch of page is treated as one flat colour. */
export const MIN_CONTRAST_RANGE = 14;

/** Spread between the darkest and lightest pixels of an RGBA block. */
export function inkRange(rgba: Uint8ClampedArray): number {
  let lo = 255, hi = 0;
  for (let i = 0; i < rgba.length; i += 4) {
    const v = 0.299 * rgba[i] + 0.587 * rgba[i + 1] + 0.114 * rgba[i + 2];
    if (v < lo) lo = v;
    if (v > hi) hi = v;
  }
  return hi - lo;
}
