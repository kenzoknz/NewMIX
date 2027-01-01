import type { RandomSource } from './model';

function rotl(x: number, k: number): number {
  return ((x << k) | (x >>> (32 - k))) >>> 0;
}

function splitmix32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x9e3779b9) >>> 0;
    let t = Math.imul(a ^ (a >>> 16), 0x85ebca6b) >>> 0;
    t = Math.imul(t ^ (t >>> 13), 0xc2b2ae35) >>> 0;
    return (t ^ (t >>> 16)) >>> 0;
  };
}

/**
 * Creates a deterministic, unbiased PRNG (xoshiro128**) from a seed array.
 */
export function createSeededRandom(seed: readonly number[]): RandomSource {
  let mix = 0x12345678;
  for (let i = 0; i < seed.length; i++) {
    const val = (seed[i] ?? 0) >>> 0;
    mix = Math.imul(mix ^ val, 0x9e3779b1) >>> 0;
  }
  const nextInit = splitmix32(mix);
  let s0 = (seed[0] !== undefined ? seed[0] >>> 0 : nextInit()) ^ nextInit();
  let s1 = (seed[1] !== undefined ? seed[1] >>> 0 : nextInit()) ^ nextInit();
  let s2 = (seed[2] !== undefined ? seed[2] >>> 0 : nextInit()) ^ nextInit();
  let s3 = (seed[3] !== undefined ? seed[3] >>> 0 : nextInit()) ^ nextInit();

  if ((s0 | s1 | s2 | s3) === 0) {
    s0 = 0x9e3779b9;
  }

  function nextUint32(): number {
    const result = Math.imul(rotl(Math.imul(s1, 5) >>> 0, 7), 9) >>> 0;
    const t = (s1 << 9) >>> 0;
    s2 = (s2 ^ s0) >>> 0;
    s3 = (s3 ^ s1) >>> 0;
    s1 = (s1 ^ s2) >>> 0;
    s0 = (s0 ^ s3) >>> 0;
    s2 = (s2 ^ t) >>> 0;
    s3 = rotl(s3, 11);
    return result;
  }

  return {
    int(maxExclusive: number): number {
      if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) {
        throw new RangeError(`maxExclusive phải là số nguyên dương, nhận: ${maxExclusive}`);
      }
      if (maxExclusive === 1) return 0;
      const limit = Math.floor(0x1_0000_0000 / maxExclusive) * maxExclusive;
      let r = nextUint32();
      while (r >= limit) {
        r = nextUint32();
      }
      return r % maxExclusive;
    },
  };
}
