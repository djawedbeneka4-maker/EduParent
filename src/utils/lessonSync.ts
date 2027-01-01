import { Timestamp } from 'firebase/firestore';

export const MAX_SYNC_RETRIES = 4;

export function getSyncRetryDelayMs(attempt: number): number {
  const safeAttempt = Math.max(0, Math.min(Math.floor(attempt), MAX_SYNC_RETRIES));
  return Math.min(1000 * 2 ** safeAttempt, 10000);
}

export function shouldRetryProgressListener(attempt: number): boolean {
  return attempt < MAX_SYNC_RETRIES;
}

export function isValidFirestoreTimestamp(value: unknown): value is Timestamp {
  if (value instanceof Timestamp) {
    return true;
  }
  return Boolean(
    value &&
      typeof value === 'object' &&
      'toMillis' in value &&
      typeof (value as { toMillis: unknown }).toMillis === 'function',
  );
}

export function sanitizeLessonProgressTextFields(input: {
  subjectTitle: string;
  unitTitle?: string;
  lessonNumberLabel: string;
  lessonTitle: string;
}): {
  subjectTitle: string;
  unitTitle: string;
  lessonTitle: string;
} {
  const rawSubject = (input.subjectTitle || '').trim();
  const subjectTitle = (rawSubject || 'المادة').slice(0, 80);

  const rawUnit = (input.unitTitle || '').trim();
  const unitTitle = rawUnit.slice(0, 140);

  const numberPart = (input.lessonNumberLabel || '').trim();
  const titlePart = (input.lessonTitle || '').trim();
  const combined =
    numberPart && titlePart ? `${numberPart}: ${titlePart}` : titlePart || numberPart || 'الدرس';
  const lessonTitle = combined.slice(0, 140);

  return {
    subjectTitle,
    unitTitle,
    lessonTitle,
  };
}

function extractRawErrorText(error: unknown): string {
  if (!error) return '';
  if (error instanceof Error) return error.message;
  if (typeof error === 'string') return error;
  try {
    return JSON.stringify(error);
  } catch {
    return String(error);
  }
}

export function formatLessonSyncErrorArabic(
  error: unknown,
  role: 'parent' | 'student',
): string {
  const raw = extractRawErrorText(error);
  let innerError = raw;
  try {
    const parsed = JSON.parse(raw) as { error?: unknown };
    if (typeof parsed?.error === 'string') {
      innerError = parsed.error;
    }
  } catch {
    // Not JSON-wrapped
  }

  const normalized = innerError.toLowerCase();
  if (normalized.includes('permission') || normalized.includes('insufficient')) {
    return role === 'parent'
      ? 'تعذّر قراءة تحديثات فهم الدروس بسبب الصلاحيات. تأكد من أن الربط مع التلميذ مفعّل (مقبول) ثم أعد المحاولة.'
      : 'تعذّر حفظ حالة فهم الدرس بسبب الصلاحيات. يرجى تسجيل الدخول مجدداً والمحاولة مرة أخرى.';
  }
  if (
    normalized.includes('offline') ||
    normalized.includes('unavailable') ||
    normalized.includes('network')
  ) {
    return role === 'parent'
      ? 'انقطع الاتصال مؤقتاً أثناء مزامنة تحديثات التلميذ. سيتم إعادة المحاولة تلقائياً أو اضغط «تحديث».'
      : 'تعذّر الاتصال بقاعدة البيانات لحفظ حالة الفهم. تحقّق من الاتصال بالإنترنت ثم أعد المحاولة.';
  }
  if (normalized.includes('quota')) {
    return 'تم تجاوز الحد اليومي مؤقتاً لقاعدة البيانات. يرجى المحاولة لاحقاً.';
  }

  return role === 'parent'
    ? 'تعذّرت مزامنة تحديثات فهم الدروس في الوقت الفعلي. اضغط «إعادة المحاولة» للتحديث.'
    : 'تعذّر حفظ حالة فهم الدرس في قاعدة البيانات. يرجى المحاولة مرة أخرى.';
}

export function resolvePreferredGradeLevelWithProgress(params: {
  linkGradeLevel?: string;
  linkUpdatedAtMs?: number;
  inferredGradeLevel: string | null;
  latestProgressUpdatedAtMs: number;
  fallbackGradeLevel: string;
}): string {
  const {
    linkGradeLevel,
    linkUpdatedAtMs = 0,
    inferredGradeLevel,
    latestProgressUpdatedAtMs,
    fallbackGradeLevel,
  } = params;

  const trimmedLinkGrade = linkGradeLevel?.trim() ?? '';
  if (!trimmedLinkGrade) {
    return inferredGradeLevel || fallbackGradeLevel;
  }

  // If the student recorded lesson progress in a different grade MORE RECENTLY than
  // the link document was updated, the link's cached studentGradeLevel is stale.
  if (
    inferredGradeLevel &&
    inferredGradeLevel !== trimmedLinkGrade &&
    latestProgressUpdatedAtMs > linkUpdatedAtMs
  ) {
    return inferredGradeLevel;
  }

  return trimmedLinkGrade;
}
