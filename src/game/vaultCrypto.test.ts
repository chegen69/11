import assert from 'node:assert/strict';
import test from 'node:test';
import { createShieldedInt, readShieldedInt, verifyShieldedInt } from './memoryShield';
import { sealBinaryJson, sealJson, unsealBinaryJson, unsealJson } from './vaultCrypto';

test('vaultCrypto seals and unseals Persian UTF-8 payloads cleanly', () => {
  const sample = {
    id: 1,
    letters: ['گ', 'ل', 'د'],
    answers: ['گل', 'دل'],
    title: 'سرزمین واژه‌ها',
  };

  const token = sealJson(sample, 'test-domain-v2');
  assert.ok(token.startsWith('AMZV2.'));
  assert.equal(token.includes('گل'), false);
  assert.equal(token.includes('سرزمین'), false);

  const decoded = unsealJson<typeof sample>(token, 'test-domain-v2');
  assert.deepEqual(decoded, sample);

  // Wrong domain must fail integrity check
  assert.equal(unsealJson(token, 'wrong-domain'), null);
});

test('vaultCrypto rejects any single-byte tampering in token or binary vault', () => {
  const payload = { coins: 120, unlockedLevel: 3 };
  const bin = sealBinaryJson(payload, 'bin-domain');
  assert.deepEqual(unsealBinaryJson<typeof payload>(bin, 'bin-domain'), payload);

  const tampered = new Uint8Array(bin);
  tampered[tampered.length - 10] ^= 0x01;
  assert.throws(() => unsealBinaryJson(tampered, 'bin-domain'));

  const token = sealJson(payload, 'str-domain');
  const chars = token.split('');
  const mid = Math.floor(chars.length / 2);
  chars[mid] = chars[mid] === 'A' ? 'B' : 'A';
  assert.equal(unsealJson(chars.join(''), 'str-domain'), null);
});

test('memoryShield conceals integer value in RAM and detects memory modification', () => {
  const box = createShieldedInt(120);
  assert.notEqual(box.masked, 120);
  assert.notEqual(box.mirror, 120);
  assert.equal(readShieldedInt(box), 120);
  assert.equal(verifyShieldedInt(box, 120), true);
  assert.equal(verifyShieldedInt(box, 9999), false);

  // Simulate GameGuardian overwriting masked value directly in memory
  const hacked = { ...box, masked: (999999 ^ box.salt) >>> 0 };
  assert.equal(readShieldedInt(hacked), null);
  assert.equal(verifyShieldedInt(hacked, 999999), false);
});
