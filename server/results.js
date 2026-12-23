import { createHmac, timingSafeEqual } from 'node:crypto';

const SIGNATURE = 16; // bytes

/**
 * Signs the addresses of shared results, such as pigeon/7, so a score cannot be made up. The score is in
 * the address itself, so links outlive restarts and nothing about players is stored.
 */
export function createResults(secret) {
  const sign = (result) => createHmac('sha256', secret).update(result).digest().subarray(0, SIGNATURE);

  return {
    /** The address of a result with its signature after it. */
    write: (result) => `${result}/${sign(result).toString('base64url')}`,

    /** True for an address that was written here. */
    isReal(address) {
      const cut = address.lastIndexOf('/'), given = Buffer.from(address.slice(cut + 1), 'base64url');
      return given.length === SIGNATURE && timingSafeEqual(sign(address.slice(0, Math.max(cut, 0))), given);
    },
  };
}
