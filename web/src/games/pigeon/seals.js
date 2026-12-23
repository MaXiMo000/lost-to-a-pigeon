const bytes = new TextEncoder();

/** True when this browser can check seals, which it only can on a secure page. */
export const canCheck = () => Boolean(globalThis.crypto?.subtle);

/**
 * Checks one round against the seal that came before it: the dealer's note must have that hash, and he
 * must have hidden the fry and knocked over the cup exactly as the note says.
 */
export async function isSealed(seal, { round, first, lifted, fry, note }) {
  const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes.encode(note)));
  if (Array.from(hash, (b) => b.toString(16).padStart(2, '0')).join('') !== seal) return false;
  const [noted, hidden, either] = note.split(':').map(Number);
  const empty = [0, 1, 2].filter((cup) => cup !== first && cup !== hidden);
  return noted === round && hidden === fry && empty[empty.length === 1 ? 0 : either] === lifted;
}
