const MOST_NETWORKS = 50_000;

/**
 * Counts requests per network in fixed windows. hit(network) is false once a network has used its
 * share of the current window, or when more networks than fit in memory turn up in one window.
 */
export function createLimiter({ limit, windowMs = 60_000, now = Date.now }) {
  let counts = new Map(), started = -Infinity;

  return function hit(network) {
    if (now() - started >= windowMs) {
      counts = new Map();
      started = now();
    }
    const n = (counts.get(network) ?? 0) + 1;
    if (n === 1 && counts.size >= MOST_NETWORKS) return false;
    counts.set(network, n);
    return n <= limit;
  };
}
