import test from 'node:test';
import assert from 'node:assert/strict';
import { Timestamp } from 'firebase/firestore';
import {
  MAX_SYNC_RETRIES,
  formatLessonSyncErrorArabic,
  getSyncRetryDelayMs,
  isValidFirestoreTimestamp,
  resolvePreferredGradeLevelWithProgress,
  sanitizeLessonProgressTextFields,
  shouldRetryProgressListener,
} from './lessonSync';
import { resolveLinkedStudentGradeLevel } from './parentCurriculum';
import type { ParentStudentLink } from '../services/linkService';
import type { LessonProgressRecord } from './curriculum';

test('retry backoff scales exponentially and caps cleanly', () => {
  assert.equal(getSyncRetryDelayMs(0), 1000);
  assert.equal(getSyncRetryDelayMs(1), 2000);
  assert.equal(getSyncRetryDelayMs(2), 4000);
  assert.equal(getSyncRetryDelayMs(3), 8000);
  assert.equal(getSyncRetryDelayMs(10), 10000);
  assert.equal(shouldRetryProgressListener(0), true);
  assert.equal(shouldRetryProgressListener(MAX_SYNC_RETRIES - 1), true);
  assert.equal(shouldRetryProgressListener(MAX_SYNC_RETRIES), false);
});

test('isValidFirestoreTimestamp rejects null and pending placeholders while accepting Timestamp', () => {
  assert.equal(isValidFirestoreTimestamp(null), false);
  assert.equal(isValidFirestoreTimestamp(undefined), false);
  assert.equal(isValidFirestoreTimestamp('2026-01-01'), false);
  assert.equal(isValidFirestoreTimestamp({}), false);
  assert.equal(isValidFirestoreTimestamp(Timestamp.fromMillis(1700000000000)), true);
  assert.equal(isValidFirestoreTimestamp({ toMillis: () => 1700000000000 }), true);
});

test('sanitizeLessonProgressTextFields enforces non-empty Firestore rule bounds', () => {
  const empty = sanitizeLessonProgressTextFields({
    subjectTitle: '   ',
    unitTitle: '   ',
    lessonNumberLabel: '',
    lessonTitle: '',
  });
  assert.equal(empty.subjectTitle, 'المادة');
  assert.equal(empty.unitTitle, '');
  assert.equal(empty.lessonTitle, 'الدرس');

  const long = sanitizeLessonProgressTextFields({
    subjectTitle: 'س'.repeat(120),
    unitTitle: 'و'.repeat(200),
    lessonNumberLabel: 'الدرس 1',
    lessonTitle: 'د'.repeat(200),
  });
  assert.equal(long.subjectTitle.length, 80);
  assert.equal(long.unitTitle.length, 140);
  assert.equal(long.lessonTitle.length, 140);
});

test('formatLessonSyncErrorArabic converts JSON-wrapped Firestore errors cleanly', () => {
  const permError = new Error(
    JSON.stringify({
      error: 'Missing or insufficient permissions.',
      operationType: 'list',
      path: 'users/s1/lessonProgress',
    }),
  );
  assert.match(formatLessonSyncErrorArabic(permError, 'parent'), /الربط مع التلميذ مفعّل/);
  assert.match(formatLessonSyncErrorArabic(permError, 'student'), /الصلاحيات/);

  const offlineError = new Error('Failed to get document because the client is offline.');
  assert.match(formatLessonSyncErrorArabic(offlineError, 'parent'), /انقطع الاتصال/);
  assert.match(formatLessonSyncErrorArabic(offlineError, 'student'), /الاتصال بالإنترنت/);

  const quotaError = new Error('Quota exceeded.');
  assert.match(formatLessonSyncErrorArabic(quotaError, 'parent'), /الحد اليومي/);
});

test('resolvePreferredGradeLevelWithProgress heals stale link grade when newer progress exists', () => {
  // Newer progress in 1AM overrides older cached 2AM on link
  assert.equal(
    resolvePreferredGradeLevelWithProgress({
      linkGradeLevel: 'السنة الثانية متوسط',
      linkUpdatedAtMs: 1000,
      inferredGradeLevel: 'السنة الأولى متوسط',
      latestProgressUpdatedAtMs: 5000,
      fallbackGradeLevel: 'السنة الثانية متوسط',
    }),
    'السنة الأولى متوسط',
  );

  // If link was updated AFTER old progress (student just switched to 3AM), keep 3AM
  assert.equal(
    resolvePreferredGradeLevelWithProgress({
      linkGradeLevel: 'السنة الثالثة متوسط',
      linkUpdatedAtMs: 9000,
      inferredGradeLevel: 'السنة الثانية متوسط',
      latestProgressUpdatedAtMs: 5000,
      fallbackGradeLevel: 'السنة الثانية متوسط',
    }),
    'السنة الثالثة متوسط',
  );
});

test('resolveLinkedStudentGradeLevel integrates stale-link detection end-to-end', () => {
  const staleApprovedLink: ParentStudentLink = {
    linkId: 'p1_s1',
    parentUid: 'p1',
    parentName: 'الأب',
    studentUid: 's1',
    studentName: 'التلميذ',
    studentEmail: 's1@example.com',
    studentGradeLevel: 'السنة الثانية متوسط',
    codeHashUsed: 'a'.repeat(64),
    status: 'approved',
    createdAtMs: 1000,
    updatedAtMs: 2000,
  };

  const newer3amProgress: LessonProgressRecord = {
    progressId: '3am_math_3am_math_l1',
    studentUid: 's1',
    subjectId: '3am_math',
    subjectTitle: 'الرياضيات',
    lessonId: '3am_math_l1',
    lessonTitle: 'الدرس 1: العمليات على الكسور',
    reviewed: true,
    status: 'understood',
    updatedAtMs: 8000,
  };

  assert.equal(
    resolveLinkedStudentGradeLevel({
      activeStudent: staleApprovedLink,
      progressRecords: [newer3amProgress],
    }),
    'السنة الثالثة متوسط',
  );

  const freshlySwitchedLink: ParentStudentLink = {
    ...staleApprovedLink,
    studentGradeLevel: 'السنة الرابعة متوسط',
    updatedAtMs: 12000,
  };

  assert.equal(
    resolveLinkedStudentGradeLevel({
      activeStudent: freshlySwitchedLink,
      progressRecords: [newer3amProgress],
    }),
    'السنة الرابعة متوسط',
  );
});
