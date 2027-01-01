export const PROFILE_LIMITS = {
  UID_MAX: 128,
  EMAIL_MIN: 3,
  EMAIL_MAX: 254,
  DISPLAY_NAME_MIN: 2,
  DISPLAY_NAME_MAX: 100,
  PASSWORD_MIN: 8,
  PASSWORD_MAX: 128,
  NICKNAME_MAX: 60,
  BIO_MAX: 280,
  PHOTO_URL_MAX: 500,
  DEVICE_LABEL_MAX: 120,
} as const;

export type SupportedAuthProvider = 'google.com' | 'password';
export type AuthFormMode = 'login' | 'register' | 'reset';

export const VALID_ID_REGEX = /^[a-zA-Z0-9_-]+$/;
export const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ProfilePreferencesInput {
  nickname: string;
  bio: string;
}

export interface ProfileValidationResult {
  valid: boolean;
  errors: {
    nickname?: string;
    bio?: string;
  };
  data: {
    nickname: string;
    bio: string;
  };
}

export interface AuthFormInput {
  mode: AuthFormMode;
  displayName?: string;
  email: string;
  password?: string;
  confirmPassword?: string;
}

export interface AuthFormValidationResult {
  valid: boolean;
  error: string | null;
  sanitized: {
    displayName: string;
    email: string;
    password: string;
  };
}

export interface AuthUserSeed {
  uid: string;
  email: string | null;
  displayName: string | null;
  photoURL: string | null;
  emailVerified: boolean;
  providerIds: string[];
}

export interface SessionRecordLike {
  sessionId: string;
  createdAtMs: number;
}

export function isValidDocumentId(id: string): boolean {
  return (
    typeof id === 'string' &&
    id.length >= 1 &&
    id.length <= PROFILE_LIMITS.UID_MAX &&
    VALID_ID_REGEX.test(id)
  );
}

export function normalizeProviderName(provider: string): string {
  const lower = provider.trim().toLowerCase();
  if (lower === 'google' || lower === 'google.com') {
    return 'google.com';
  }
  if (lower === 'email' || lower === 'password') {
    return 'password';
  }
  return lower;
}

export function getSupportedAuthProvider(providerIds: string[]): SupportedAuthProvider | null {
  const normalized = providerIds.map(normalizeProviderName);
  if (normalized.includes('google.com')) {
    return 'google.com';
  }
  if (normalized.includes('password')) {
    return 'password';
  }
  return null;
}

export function isAllowedAuthUser(providerIds: string[], emailVerified: boolean): boolean {
  const provider = getSupportedAuthProvider(providerIds);
  if (!provider) {
    return false;
  }
  if (provider === 'password') {
    return true;
  }
  return emailVerified;
}

export function validateEmailPasswordForm(input: AuthFormInput): AuthFormValidationResult {
  const email = input.email.trim();
  const displayName = (input.displayName ?? '').trim();
  const password = input.password ?? '';
  const confirmPassword = input.confirmPassword ?? '';

  if (
    email.length < PROFILE_LIMITS.EMAIL_MIN ||
    email.length > PROFILE_LIMITS.EMAIL_MAX ||
    !SIMPLE_EMAIL_REGEX.test(email)
  ) {
    return {
      valid: false,
      error: 'يرجى إدخال بريد إلكتروني صحيح.',
      sanitized: { displayName, email, password },
    };
  }

  if (input.mode === 'reset') {
    return {
      valid: true,
      error: null,
      sanitized: { displayName: '', email, password: '' },
    };
  }

  if (input.mode === 'register') {
    if (
      displayName.length < PROFILE_LIMITS.DISPLAY_NAME_MIN ||
      displayName.length > PROFILE_LIMITS.DISPLAY_NAME_MAX
    ) {
      return {
        valid: false,
        error: `يرجى إدخال الاسم الكامل (${PROFILE_LIMITS.DISPLAY_NAME_MIN} إلى ${PROFILE_LIMITS.DISPLAY_NAME_MAX} حرفاً).`,
        sanitized: { displayName, email, password },
      };
    }

    if (
      password.length < PROFILE_LIMITS.PASSWORD_MIN ||
      password.length > PROFILE_LIMITS.PASSWORD_MAX
    ) {
      return {
        valid: false,
        error: `يجب أن تتكون كلمة المرور من ${PROFILE_LIMITS.PASSWORD_MIN} أحرف على الأقل.`,
        sanitized: { displayName, email, password },
      };
    }

    if (password !== confirmPassword) {
      return {
        valid: false,
        error: 'كلمتا المرور غير متطابقتين.',
        sanitized: { displayName, email, password },
      };
    }

    return {
      valid: true,
      error: null,
      sanitized: { displayName, email, password },
    };
  }

  if (!password || password.length > PROFILE_LIMITS.PASSWORD_MAX) {
    return {
      valid: false,
      error: 'يرجى إدخال كلمة المرور.',
      sanitized: { displayName: '', email, password },
    };
  }

  return {
    valid: true,
    error: null,
    sanitized: { displayName: '', email, password },
  };
}

export function sanitizeProfilePreferences(
  input: ProfilePreferencesInput,
): ProfileValidationResult {
  const nickname = input.nickname.trim();
  const bio = input.bio.trim();
  const errors: ProfileValidationResult['errors'] = {};

  if (nickname.length > PROFILE_LIMITS.NICKNAME_MAX) {
    errors.nickname = `الاسم المختصر يجب ألا يتجاوز ${PROFILE_LIMITS.NICKNAME_MAX} حرفاً.`;
  }

  if (bio.length > PROFILE_LIMITS.BIO_MAX) {
    errors.bio = `النبذة الشخصية يجب ألا تتجاوز ${PROFILE_LIMITS.BIO_MAX} حرفاً.`;
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    data: {
      nickname,
      bio,
    },
  };
}

export function buildUserProfileBase(user: AuthUserSeed): {
  uid: string;
  email: string;
  displayName: string;
  providerId: SupportedAuthProvider;
  photoURL?: string;
} {
  if (!isValidDocumentId(user.uid)) {
    throw new Error('معرّف المستخدم غير صالح.');
  }

  const providerId = getSupportedAuthProvider(user.providerIds);
  if (!providerId || (providerId === 'google.com' && !user.emailVerified)) {
    throw new Error('طريقة المصادقة غير صالحة أو البريد غير موثّق.');
  }

  const email = (user.email ?? '').trim();
  if (email.length < PROFILE_LIMITS.EMAIL_MIN || email.length > PROFILE_LIMITS.EMAIL_MAX) {
    throw new Error('البريد الإلكتروني للحساب غير متاح أو غير صالح.');
  }

  const rawName = (user.displayName ?? '').trim();
  const fallbackName = email.split('@')[0] || 'مستخدم';
  const displayName = (rawName || fallbackName).slice(0, PROFILE_LIMITS.DISPLAY_NAME_MAX);

  const photo = (user.photoURL ?? '').trim();
  const base: {
    uid: string;
    email: string;
    displayName: string;
    providerId: SupportedAuthProvider;
    photoURL?: string;
  } = {
    uid: user.uid,
    email,
    displayName,
    providerId,
  };

  if (
    photo.length > 0 &&
    photo.length <= PROFILE_LIMITS.PHOTO_URL_MAX &&
    photo.startsWith('https://')
  ) {
    base.photoURL = photo;
  }

  return base;
}

export function formatAuthErrorArabic(errorCodeOrMessage: string): string {
  const code = errorCodeOrMessage.toLowerCase();

  if (code.includes('auth/popup-closed-by-user') || code.includes('auth/cancelled-popup-request')) {
    return 'تم إغلاق نافذة تسجيل الدخول عبر Google قبل إكمال العملية.';
  }
  if (code.includes('auth/popup-blocked')) {
    return 'حظر المتصفح نافذة تسجيل الدخول المنبثقة. يرجى السماح بالنوافذ المنبثقة ثم المحاولة مرة أخرى.';
  }
  if (code.includes('auth/unauthorized-domain')) {
    return 'هذا النطاق غير مصرّح له في إعدادات المصادقة (Authorized Domains).';
  }
  if (code.includes('auth/operation-not-allowed')) {
    return 'مزود تسجيل الدخول هذا غير مفعّل في إعدادات Firebase Authentication.';
  }
  if (
    code.includes('auth/invalid-credential') ||
    code.includes('auth/wrong-password') ||
    code.includes('auth/user-not-found') ||
    code.includes('auth/invalid-login-credentials')
  ) {
    return 'البريد الإلكتروني أو كلمة المرور غير صحيحة.';
  }
  if (code.includes('auth/email-already-in-use')) {
    return 'هذا البريد الإلكتروني مسجّل بالفعل. يمكنك تسجيل الدخول أو استعادة كلمة المرور.';
  }
  if (code.includes('auth/weak-password')) {
    return 'كلمة المرور ضعيفة. يرجى استخدام 8 أحرف على الأقل تتضمن أحرفاً وأرقاماً.';
  }
  if (code.includes('auth/invalid-email')) {
    return 'صيغة البريد الإلكتروني غير صحيحة.';
  }
  if (code.includes('auth/too-many-requests')) {
    return 'تم تنفيذ محاولات كثيرة متتالية. يرجى الانتظار قليلاً ثم المحاولة مرة أخرى.';
  }
  if (code.includes('auth/network-request-failed') || code.includes('network')) {
    return 'تعذّر الاتصال بالشبكة أثناء التحقق من الحساب. تحقق من اتصالك بالإنترنت.';
  }
  if (code.includes('auth/user-disabled')) {
    return 'تم تعطيل هذا الحساب. يرجى التواصل مع الدعم.';
  }
  if (code.includes('auth/account-exists-with-different-credential')) {
    return 'هذا البريد مرتبط بطريقة تسجيل دخول أخرى. جرّب تسجيل الدخول بالطريقة السابقة.';
  }
  if (code.includes('auth/requires-recent-login')) {
    return 'لأسباب أمنية، يرجى إعادة تسجيل الدخول ثم المحاولة مرة أخرى.';
  }
  if (code.includes('auth/email-not-verified')) {
    return 'يرجى تأكيد بريدك الإلكتروني أولاً قبل المتابعة.';
  }
  if (code.includes('unsupported-provider')) {
    return 'طريقة تسجيل الدخول هذه غير مدعومة.';
  }

  return 'حدث خطأ أثناء المصادقة. يرجى التحقق من البيانات والمحاولة مرة أخرى.';
}

export function formatDeviceLabel(userAgent: string): string {
  const ua = userAgent.trim();
  if (!ua) {
    return 'متصفح ويب';
  }

  let browser = 'متصفح غير معروف';
  if (ua.includes('Edg/')) {
    browser = 'Microsoft Edge';
  } else if (ua.includes('Chrome/') && !ua.includes('Chromium/')) {
    browser = 'Google Chrome';
  } else if (ua.includes('Firefox/')) {
    browser = 'Mozilla Firefox';
  } else if (ua.includes('Safari/') && !ua.includes('Chrome/')) {
    browser = 'Safari';
  } else if (ua.includes('HeadlessChrome')) {
    browser = 'Chromium';
  }

  let os = 'الويب';
  if (ua.includes('Windows')) {
    os = 'Windows';
  } else if (ua.includes('Mac OS X') || ua.includes('Macintosh')) {
    os = 'macOS';
  } else if (ua.includes('Android')) {
    os = 'Android';
  } else if (ua.includes('iPhone') || ua.includes('iPad')) {
    os = 'iOS';
  } else if (ua.includes('Linux')) {
    os = 'Linux';
  }

  return `${browser} · ${os}`.slice(0, PROFILE_LIMITS.DEVICE_LABEL_MAX);
}

export function generateSessionId(nowMs: number = Date.now(), randomPart?: string): string {
  const suffix = (randomPart ?? Math.random().toString(36).slice(2, 10)).replace(
    /[^a-zA-Z0-9_-]/g,
    '',
  );
  return `sess_${nowMs}_${suffix || '0'}`.slice(0, PROFILE_LIMITS.UID_MAX);
}

export function sortSessionsDesc<T extends SessionRecordLike>(sessions: T[]): T[] {
  return [...sessions].sort((a, b) => b.createdAtMs - a.createdAtMs);
}

export function isHostnameInAuthorizedDomains(
  hostname: string,
  authorizedDomains: string[],
): boolean {
  const normalizedHost = hostname.trim().toLowerCase();
  if (!normalizedHost) return false;
  if (normalizedHost === 'localhost' || normalizedHost === '127.0.0.1') {
    return true;
  }
  return authorizedDomains.some((domain) => {
    const clean = domain.trim().toLowerCase();
    if (!clean) return false;
    return normalizedHost === clean || normalizedHost.endsWith(`.${clean}`);
  });
}

