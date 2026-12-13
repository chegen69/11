// Portable authenticated stream cipher + integrity MAC for offline asset & save sealing.
// Operates synchronously in browser (HTTP/HTTPS/WebView) and Node without external deps.

const MAGIC = [0x41, 0x4d, 0x5a, 0x56] as const; // "AMZV"
const VERSION = 0x02;
const SALT_LEN = 16;
const MAC_LEN = 8;
const HEADER_LEN = MAGIC.length + 1 + SALT_LEN; // 21 bytes
const TOKEN_PREFIX = 'AMZV2.';

// Split domain-mixed key material so raw key string never sits contiguously in bundle
const K_PART_A = [0x6a, 0x19, 0x4f, 0xd2, 0x83, 0x51, 0xbe, 0x07] as const;
const K_PART_B = [0x9c, 0x34, 0x77, 0x2e, 0xe1, 0xa5, 0x48, 0x63] as const;
const K_PART_C = [0x55, 0xc8, 0x12, 0x9a, 0x0f, 0x76, 0x3b, 0xe4] as const;

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function fillRandomBytes(out: Uint8Array<ArrayBuffer>): void {
  if (typeof globalThis.crypto !== 'undefined' && typeof globalThis.crypto.getRandomValues === 'function') {
    globalThis.crypto.getRandomValues(out);
    return;
  }
  for (let i = 0; i < out.length; i += 1) {
    out[i] = Math.floor(Math.random() * 256) & 0xff;
  }
}

function rotl8(byte: number, bits: number): number {
  const b = byte & 0xff;
  return ((b << bits) | (b >>> (8 - bits))) & 0xff;
}

function rotr8(byte: number, bits: number): number {
  const b = byte & 0xff;
  return ((b >>> bits) | (b << (8 - bits))) & 0xff;
}

function mix32(x: number): number {
  let h = x >>> 0;
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  h ^= h >>> 16;
  return h >>> 0;
}

function deriveState(domain: string, salt: Uint8Array): [number, number, number, number] {
  const domBytes = encoder.encode(domain);
  let s0 = 0x243f6a88;
  let s1 = 0x85a308d3;
  let s2 = 0x13198a2e;
  let s3 = 0x03707344;

  for (let i = 0; i < 8; i += 1) {
    s0 = mix32(s0 ^ (K_PART_A[i] << ((i % 4) * 8)));
    s1 = mix32(s1 ^ (K_PART_B[i] << (((i + 1) % 4) * 8)));
    s2 = mix32(s2 ^ (K_PART_C[i] << (((i + 2) % 4) * 8)));
    s3 = mix32(s3 ^ s0 ^ s1 ^ s2);
  }

  for (let i = 0; i < domBytes.length; i += 1) {
    s0 = mix32(s0 + domBytes[i] + i * 17);
    s2 = mix32(s2 ^ (domBytes[i] << ((i % 4) * 8)));
  }

  for (let i = 0; i < salt.length; i += 1) {
    const v = salt[i];
    if (i % 4 === 0) s0 = mix32(s0 ^ (v + 0x9e37));
    else if (i % 4 === 1) s1 = mix32(s1 + (v << 8) + 0x7f4a);
    else if (i % 4 === 2) s2 = mix32(s2 ^ (v << 16) ^ 0x4b5c);
    else s3 = mix32(s3 + (v << 24) + 0x1a2b);
  }

  return [s0 | 1, s1 | 1, s2 | 1, s3 | 1];
}

function nextKeystreamByte(state: [number, number, number, number]): { byte: number; rot: number; sub: number } {
  // xorshift128-style step with non-linear mix
  let t = state[3];
  const s = state[0];
  state[3] = state[2];
  state[2] = state[1];
  state[1] = s;
  t ^= t << 11;
  t ^= t >>> 8;
  state[0] = (t ^ s ^ (s >>> 19)) >>> 0;

  const mixed = mix32(state[0] + state[2]);
  return {
    byte: mixed & 0xff,
    rot: ((mixed >>> 9) % 7) + 1,
    sub: (mixed >>> 16) & 0xff,
  };
}

function computeMac64(headerAndCipher: Uint8Array, domain: string): Uint8Array {
  const saltSlice = headerAndCipher.subarray(MAGIC.length + 1, HEADER_LEN);
  const [d0, d1, d2, d3] = deriveState(`${domain}::mac`, saltSlice);

  let h1 = (0x9e3779b9 ^ d0 ^ d2) >>> 0;
  let h2 = (0x85ebca6b ^ d1 ^ d3) >>> 0;

  for (let i = 0; i < headerAndCipher.length; i += 1) {
    const b = headerAndCipher[i];
    h1 = Math.imul(h1 ^ b, 0x01000193) >>> 0;
    h2 = Math.imul(h2 + b + (i & 0xff), 0x85ebca6b) >>> 0;
    if ((i & 15) === 15) {
      h1 = mix32(h1 ^ h2);
      h2 = mix32(h2 + h1);
    }
  }

  h1 = mix32(h1 ^ d3);
  h2 = mix32(h2 ^ d0);

  const mac = new Uint8Array(MAC_LEN);
  mac[0] = (h1 >>> 24) & 0xff;
  mac[1] = (h1 >>> 16) & 0xff;
  mac[2] = (h1 >>> 8) & 0xff;
  mac[3] = h1 & 0xff;
  mac[4] = (h2 >>> 24) & 0xff;
  mac[5] = (h2 >>> 16) & 0xff;
  mac[6] = (h2 >>> 8) & 0xff;
  mac[7] = h2 & 0xff;
  return mac;
}

export function sealBytes(plain: Uint8Array, domain: string): Uint8Array {
  const salt = new Uint8Array(SALT_LEN);
  fillRandomBytes(salt);

  const out = new Uint8Array(HEADER_LEN + plain.length + MAC_LEN);
  out.set(MAGIC, 0);
  out[MAGIC.length] = VERSION;
  out.set(salt, MAGIC.length + 1);

  const state = deriveState(domain, salt);
  for (let i = 0; i < plain.length; i += 1) {
    const ks = nextKeystreamByte(state);
    const xored = plain[i] ^ ks.byte;
    const substituted = (rotl8(xored, ks.rot) + ks.sub) & 0xff;
    out[HEADER_LEN + i] = substituted;
  }

  const mac = computeMac64(out.subarray(0, HEADER_LEN + plain.length), domain);
  out.set(mac, HEADER_LEN + plain.length);
  return out;
}

export function unsealBytes(blob: Uint8Array, domain: string): Uint8Array {
  if (blob.length < HEADER_LEN + MAC_LEN) {
    throw new Error('Invalid vault payload length');
  }
  for (let i = 0; i < MAGIC.length; i += 1) {
    if (blob[i] !== MAGIC[i]) {
      throw new Error('Invalid vault magic header');
    }
  }
  if (blob[MAGIC.length] !== VERSION) {
    throw new Error('Unsupported vault version');
  }

  const bodyEnd = blob.length - MAC_LEN;
  const expectedMac = computeMac64(blob.subarray(0, bodyEnd), domain);
  let diff = 0;
  for (let i = 0; i < MAC_LEN; i += 1) {
    diff |= blob[bodyEnd + i] ^ expectedMac[i];
  }
  if (diff !== 0) {
    throw new Error('Vault integrity check failed');
  }

  const salt = blob.subarray(MAGIC.length + 1, HEADER_LEN);
  const state = deriveState(domain, salt);
  const plainLen = bodyEnd - HEADER_LEN;
  const plain = new Uint8Array(plainLen);

  for (let i = 0; i < plainLen; i += 1) {
    const ks = nextKeystreamByte(state);
    const shifted = (blob[HEADER_LEN + i] - ks.sub + 256) & 0xff;
    plain[i] = rotr8(shifted, ks.rot) ^ ks.byte;
  }

  return plain;
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary);
}

function base64ToBytes(b64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(b64, 'base64'));
  }
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

export function sealBinaryJson(data: unknown, domain: string): Uint8Array {
  const jsonBytes = encoder.encode(JSON.stringify(data));
  return sealBytes(jsonBytes, domain);
}

export function unsealBinaryJson<T>(bytes: Uint8Array, domain: string): T {
  const plain = unsealBytes(bytes, domain);
  return JSON.parse(decoder.decode(plain)) as T;
}

export function sealJson(data: unknown, domain: string): string {
  const sealed = sealBinaryJson(data, domain);
  return `${TOKEN_PREFIX}${bytesToBase64(sealed)}`;
}

export function unsealJson<T>(token: string, domain: string): T | null {
  if (typeof token !== 'string' || !token.startsWith(TOKEN_PREFIX)) {
    return null;
  }
  try {
    const raw = base64ToBytes(token.slice(TOKEN_PREFIX.length));
    return unsealBinaryJson<T>(raw, domain);
  } catch {
    return null;
  }
}
