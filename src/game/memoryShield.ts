// Anti-memory-scan numeric shield (defends against GameGuardian / Cheat Engine integer scans).
// Keeps runtime integers XOR-masked with per-write random 32-bit salts + dual inverted shadow checks.

export interface ShieldedInt {
  masked: number;
  mirror: number;
  salt: number;
  tag: number;
}

function randomSalt32(): number {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    globalThis.crypto.getRandomValues(buf);
    return (buf[0] ^ 0x5a3c9e17) >>> 0;
  }
  return ((Math.random() * 0xffffffff) >>> 0) ^ 0x5a3c9e17;
}

function computeTag(value: number, salt: number): number {
  let h = (value ^ salt ^ 0x9e3779b9) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function createShieldedInt(value: number): ShieldedInt {
  const clean = Number.isFinite(value) ? Math.floor(value) | 0 : 0;
  const salt = randomSalt32() || 0x13579bdf;
  return {
    masked: (clean ^ salt) >>> 0,
    mirror: ((~clean) ^ (salt >>> 1)) >>> 0,
    salt,
    tag: computeTag(clean, salt),
  };
}

export function readShieldedInt(box: ShieldedInt): number | null {
  const fromMasked = (box.masked ^ box.salt) | 0;
  const fromMirror = (~(box.mirror ^ (box.salt >>> 1))) | 0;
  if (fromMasked !== fromMirror) return null;
  if (computeTag(fromMasked, box.salt) !== box.tag) return null;
  return fromMasked;
}

export function verifyShieldedInt(box: ShieldedInt, candidate: number): boolean {
  const real = readShieldedInt(box);
  if (real === null) return false;
  return real === (candidate | 0);
}
