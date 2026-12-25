export const LINK_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ';
export const LINK_CODE_LENGTH = 8;
export const LINK_CODE_TTL_MS = 24 * 60 * 60 * 1000;

export type AccountRole = 'parent' | 'student';
export type LinkStatus = 'pending' | 'approved' | 'rejected' | 'revoked';

export function formatLinkCodeDisplay(rawCode: string): string {
  const clean = normalizeLinkCode(rawCode);
  if (clean.length !== LINK_CODE_LENGTH) {
    return rawCode.trim().toUpperCase();
  }
  return `${clean.slice(0, 4)}-${clean.slice(4)}`;
}

export function normalizeLinkCode(input: string): string {
  return input.trim().toUpperCase().replace(/[\s-]+/g, '');
}

export function isValidNormalizedLinkCode(normalized: string): boolean {
  return /^[A-Z0-9]{8}$/.test(normalized);
}

export function generatePlaintextLinkCode(randomBytes?: Uint8Array): string {
  let bytes: Uint8Array;
  if (randomBytes) {
    bytes = randomBytes;
  } else {
    const generated = new Uint8Array(new ArrayBuffer(LINK_CODE_LENGTH));
    if (typeof globalThis.crypto !== 'undefined') {
      globalThis.crypto.getRandomValues(generated);
    }
    bytes = generated;
  }

  let code = '';
  for (let i = 0; i < LINK_CODE_LENGTH; i += 1) {
    const idx = bytes[i] % LINK_CODE_ALPHABET.length;
    code += LINK_CODE_ALPHABET[idx];
  }
  return formatLinkCodeDisplay(code);
}

export async function hashLinkCode(rawCode: string): Promise<string> {
  const normalized = normalizeLinkCode(rawCode);
  if (!isValidNormalizedLinkCode(normalized)) {
    throw new Error('صيغة رمز الربط غير صحيحة. يجب أن يتكون من 8 أحرف أو أرقام.');
  }

  const encoder = new TextEncoder();
  const data = encoder.encode(normalized);
  const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('');
}

export function buildDeterministicLinkId(parentUid: string, studentUid: string): string {
  return `${parentUid}_${studentUid}`.slice(0, 128);
}

export function isLinkCodeExpired(expiresAtMs: number, nowMs: number = Date.now()): boolean {
  return nowMs >= expiresAtMs;
}
