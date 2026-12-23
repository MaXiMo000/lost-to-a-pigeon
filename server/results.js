import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Signs shared results, such as pigeon/7, so a score cannot be made up. The score is in the address itself,
 * so links outlive restarts and nothing about players is stored.
 */
export function createResults(secret) {
  const sign = (result) => createHmac('sha256', secret).update(result).digest('base64url').slice(0, 22); // 132 bits

  return {
    /** The address of a result, with its signature. */
    write: (result) => `${result}/?signed=${sign(result)}`,

    /** True when `signature` was made here, for this result. */
    isReal(result, signature) {
      const real = Buffer.from(sign(result)), given = Buffer.from(signature);
      return given.length === real.length && timingSafeEqual(given, real);
    },
  };
}
