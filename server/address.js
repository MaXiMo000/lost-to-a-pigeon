import { isIP } from 'node:net';

/**
 * The visitor's address. Behind a proxy the connection comes from the proxy, which passes the address
 * on in `header`. Of a list only the last one counts: the proxy added it, the others can be made up.
 */
export function clientAddress(req, header) {
  const passedOn = String(req.headers[header] ?? '').split(',').at(-1).trim();
  return isIP(passedOn) ? passedOn : req.socket.remoteAddress ?? 'unknown';
}

/**
 * The network an address counts against for every limit. One IPv6 home, phone or server is
 * usually given a whole /64 and can use any address in it, so IPv6 addresses are grouped by
 * their first 64 bits. IPv4 addresses, written either way, are kept whole.
 */
export function networkOf(address) {
  let ip = String(address).replace(/%.*$/, '').toLowerCase(); // drop a zone, as in fe80::1%en0
  if (isIP(ip) !== 6) return address;
  // A dotted IPv4 ending (::ffff:203.0.113.7) becomes the two groups it stands for.
  ip = ip.replace(/(\d+)\.(\d+)\.(\d+)\.(\d+)$/, (_, a, b, c, d) => `${((a << 8) | b).toString(16)}:${((c << 8) | d).toString(16)}`);
  const [head, tail] = ip.split('::'), left = head ? head.split(':') : [], right = tail ? tail.split(':') : [];
  const groups = [...left, ...Array(8 - left.length - right.length).fill('0'), ...right].map((g) => parseInt(g, 16));
  if (groups.slice(0, 6).join() === '0,0,0,0,0,65535') return [groups[6] >> 8, groups[6] & 255, groups[7] >> 8, groups[7] & 255].join('.');
  return `${groups.slice(0, 4).map((n) => n.toString(16)).join(':')}::/64`;
}
