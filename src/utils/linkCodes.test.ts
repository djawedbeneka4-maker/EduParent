import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LINK_CODE_LENGTH,
  buildDeterministicLinkId,
  formatLinkCodeDisplay,
  generatePlaintextLinkCode,
  hashLinkCode,
  isLinkCodeExpired,
  isValidNormalizedLinkCode,
  normalizeLinkCode,
} from './linkCodes';

test('generates readable 8-character formatted link codes', () => {
  const bytes = new Uint8Array([0, 1, 2, 3, 4, 5, 6, 7]);
  const code = generatePlaintextLinkCode(bytes);
  assert.match(code, /^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
  assert.equal(normalizeLinkCode(code).length, LINK_CODE_LENGTH);
});

test('normalizes and validates link codes across spacing and dashes', () => {
  assert.equal(normalizeLinkCode(' abcd - 2345 '), 'ABCD2345');
  assert.equal(formatLinkCodeDisplay('abcd2345'), 'ABCD-2345');
  assert.equal(isValidNormalizedLinkCode('ABCD2345'), true);
  assert.equal(isValidNormalizedLinkCode('SHORT'), false);
  assert.equal(isValidNormalizedLinkCode('ABCD234!'), false);
});

test('produces deterministic 64-char SHA-256 hex hashes regardless of formatting', async () => {
  const h1 = await hashLinkCode('K7M3-P9W4');
  const h2 = await hashLinkCode(' k7m3p9w4 ');
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);
  assert.match(h1, /^[a-f0-9]{64}$/);
  await assert.rejects(() => hashLinkCode('bad'), /صيغة رمز الربط/);
});

test('builds deterministic link IDs and checks code expiration accurately', () => {
  const id = buildDeterministicLinkId('parent1', 'student2');
  assert.equal(id, 'parent1_student2');
  assert.match(id, /^[a-zA-Z0-9_-]+$/);
  assert.equal(isLinkCodeExpired(1000, 999), false);
  assert.equal(isLinkCodeExpired(1000, 1000), true);
  assert.equal(isLinkCodeExpired(1000, 1500), true);
});
