import test from 'node:test';
import assert from 'node:assert/strict';
import {
  PROFILE_LIMITS,
  buildUserProfileBase,
  formatAuthErrorArabic,
  formatDeviceLabel,
  generateSessionId,
  getSupportedAuthProvider,
  isAllowedAuthUser,
  isHostnameInAuthorizedDomains,
  isValidDocumentId,
  normalizeProviderName,
  sanitizeProfilePreferences,
  sortSessionsDesc,
  validateEmailPasswordForm,
} from './authRules';

test('allows Email/Password users immediately and verified Google users', () => {
  assert.equal(normalizeProviderName('google'), 'google.com');
  assert.equal(normalizeProviderName('email'), 'password');
  assert.equal(isAllowedAuthUser(['google.com'], true), true);
  assert.equal(isAllowedAuthUser(['password'], true), true);
  assert.equal(isAllowedAuthUser(['password'], false), true);
  assert.equal(isAllowedAuthUser(['google.com'], false), false);
  assert.equal(isAllowedAuthUser(['anonymous'], true), false);
  assert.equal(getSupportedAuthProvider(['password']), 'password');
  assert.equal(getSupportedAuthProvider(['google.com', 'password']), 'google.com');
  assert.equal(getSupportedAuthProvider(['apple.com']), null);
});

test('validates email, password, registration, and password-reset forms', () => {
  const badEmail = validateEmailPasswordForm({
    mode: 'login',
    email: 'invalid-email',
    password: 'password123',
  });
  assert.equal(badEmail.valid, false);

  const okLogin = validateEmailPasswordForm({
    mode: 'login',
    email: ' user@example.com ',
    password: 'password123',
  });
  assert.equal(okLogin.valid, true);
  assert.equal(okLogin.sanitized.email, 'user@example.com');

  const mismatchRegister = validateEmailPasswordForm({
    mode: 'register',
    displayName: 'أحمد بن علي',
    email: 'ahmed@example.com',
    password: 'password123',
    confirmPassword: 'different123',
  });
  assert.equal(mismatchRegister.valid, false);
  assert.match(mismatchRegister.error ?? '', /غير متطابقتين/);

  const shortPass = validateEmailPasswordForm({
    mode: 'register',
    displayName: 'أحمد بن علي',
    email: 'ahmed@example.com',
    password: '123',
    confirmPassword: '123',
  });
  assert.equal(shortPass.valid, false);

  const okRegister = validateEmailPasswordForm({
    mode: 'register',
    displayName: '  أحمد بن علي  ',
    email: 'ahmed@example.com',
    password: 'password123',
    confirmPassword: 'password123',
  });
  assert.equal(okRegister.valid, true);
  assert.equal(okRegister.sanitized.displayName, 'أحمد بن علي');

  const okReset = validateEmailPasswordForm({
    mode: 'reset',
    email: 'ahmed@example.com',
  });
  assert.equal(okReset.valid, true);
});

test('validates UID and document IDs strictly', () => {
  assert.equal(isValidDocumentId('11111111-2222-4333-8444-555555555555'), true);
  assert.equal(isValidDocumentId('abc_123-XYZ'), true);
  assert.equal(isValidDocumentId(''), false);
  assert.equal(isValidDocumentId('bad/id'), false);
  assert.equal(isValidDocumentId('a'.repeat(PROFILE_LIMITS.UID_MAX + 1)), false);
});

test('sanitizes and validates profile preference lengths', () => {
  const ok = sanitizeProfilePreferences({ nickname: '  جواد  ', bio: '  مطور برمجيات  ' });
  assert.equal(ok.valid, true);
  assert.equal(ok.data.nickname, 'جواد');
  assert.equal(ok.data.bio, 'مطور برمجيات');

  const tooLong = sanitizeProfilePreferences({
    nickname: 'ن'.repeat(PROFILE_LIMITS.NICKNAME_MAX + 1),
    bio: 'و'.repeat(PROFILE_LIMITS.BIO_MAX + 1),
  });
  assert.equal(tooLong.valid, false);
  assert.ok(tooLong.errors.nickname);
  assert.ok(tooLong.errors.bio);
});

test('builds profile payloads for Google and Email/Password users', () => {
  const passwordUser = buildUserProfileBase({
    uid: '11111111-2222-4333-8444-555555555555',
    email: 'student@example.com',
    displayName: 'سارة محمد',
    photoURL: null,
    emailVerified: false,
    providerIds: ['password'],
  });
  assert.equal(passwordUser.providerId, 'password');
  assert.equal(passwordUser.displayName, 'سارة محمد');

  assert.throws(() =>
    buildUserProfileBase({
      uid: 'u1',
      email: 'user@gmail.com',
      displayName: 'User',
      photoURL: null,
      emailVerified: false,
      providerIds: ['google.com'],
    }),
  );
});

test('maps Firebase auth error codes to localized Arabic guidance', () => {
  assert.match(formatAuthErrorArabic('auth/invalid-credential'), /غير صحيحة/);
  assert.match(formatAuthErrorArabic('auth/popup-closed-by-user'), /Google/);
  assert.match(formatAuthErrorArabic('auth/popup-blocked'), /المنبثقة/);
  assert.match(formatAuthErrorArabic('auth/email-already-in-use'), /مسجّل بالفعل/);
  assert.match(formatAuthErrorArabic('auth/weak-password'), /ضعيفة/);
  assert.match(formatAuthErrorArabic('auth/operation-not-allowed'), /Firebase Authentication/);
  assert.match(formatAuthErrorArabic('auth/network-request-failed'), /الشبكة/);
});

test('formats device labels and sorts sessions newest-first', () => {
  assert.equal(
    formatDeviceLabel('Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/126.0.0.0 Safari/537.36'),
    'Google Chrome · Windows',
  );
  assert.equal(formatDeviceLabel(''), 'متصفح ويب');

  const sid = generateSessionId(1700000000000, 'x9a!');
  assert.equal(isValidDocumentId(sid), true);

  const sorted = sortSessionsDesc([
    { sessionId: 's1', createdAtMs: 100 },
    { sessionId: 's3', createdAtMs: 300 },
    { sessionId: 's2', createdAtMs: 200 },
  ]);
  assert.deepEqual(
    sorted.map((s) => s.sessionId),
    ['s3', 's2', 's1'],
  );
});

test('checks whether hostname is covered by Firebase authorized domains', () => {
  const domains = [
    'gen-lang-client-0062822237.firebaseapp.com',
    'ais-dev-o76kmnj5mxot36uf2c4vqg-1047541627089.europe-west2.run.app',
  ];
  assert.equal(isHostnameInAuthorizedDomains('localhost', domains), true);
  assert.equal(isHostnameInAuthorizedDomains('127.0.0.1', domains), true);
  assert.equal(
    isHostnameInAuthorizedDomains('gen-lang-client-0062822237.firebaseapp.com', domains),
    true,
  );
  assert.equal(
    isHostnameInAuthorizedDomains(
      'ais-dev-o76kmnj5mxot36uf2c4vqg-1047541627089.europe-west2.run.app',
      domains,
    ),
    true,
  );
  assert.equal(isHostnameInAuthorizedDomains('eduparent-dz.vercel.app', domains), false);
});

