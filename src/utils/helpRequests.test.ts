import assert from 'node:assert/strict';
import test from 'node:test';
import type { HelpRequestRecord } from '../services/communicationService';
import {
  applyHelpRequestCompleted,
  canUserCompleteHelpRequest,
  filterActiveHelpRequests,
  isHelpRequestActive,
  sortHelpRequestsDesc,
} from './helpRequests';

function makeRequest(overrides: Partial<HelpRequestRecord> = {}): HelpRequestRecord {
  return {
    id: 'help_1',
    linkId: 'parent_1_student_1',
    studentUid: 'student_1',
    parentUid: 'parent_1',
    stageId: 'middle',
    stageLabel: 'الطور المتوسط',
    gradeLevel: 'السنة الثانية متوسط',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'أنشطة عددية',
    lessonId: 'math_l3',
    lessonTitle: 'المقطع 3: الأعداد النسبية',
    issueScope: 'lesson',
    exerciseTitle: '',
    exerciseNumber: '',
    question: 'لم أفهم درس الأعداد النسبية.',
    status: 'open',
    parentReply: '',
    repliedAtMs: null,
    resolvedAtMs: null,
    createdAtMs: 1_700_000_000_000,
    updatedAtMs: 1_700_000_000_000,
    ...overrides,
  };
}

test('help requests remain active indefinitely (>10 minutes, hours, and days)', () => {
  const now = 1_700_500_000_000;
  const tenMinutesOld = makeRequest({
    id: 'help_10m',
    createdAtMs: now - 10 * 60 * 1000 - 1,
    updatedAtMs: now - 10 * 60 * 1000 - 1,
  });
  const sixHoursOldAnswered = makeRequest({
    id: 'help_6h',
    status: 'answered',
    parentReply: 'راجع القاعدة صفحة 32',
    createdAtMs: now - 6 * 60 * 60 * 1000,
    updatedAtMs: now - 5 * 60 * 60 * 1000,
  });
  const thirtyDaysOld = makeRequest({
    id: 'help_30d',
    createdAtMs: now - 30 * 24 * 60 * 60 * 1000,
    updatedAtMs: now - 30 * 24 * 60 * 60 * 1000,
  });

  for (const filter of ['all', 'open', 'answered'] as const) {
    const visible = filterActiveHelpRequests(
      [thirtyDaysOld, tenMinutesOld, sixHoursOldAnswered],
      filter,
    );
    if (filter === 'all') {
      assert.deepEqual(
        visible.map((r) => r.id),
        ['help_10m', 'help_6h', 'help_30d'],
      );
    } else if (filter === 'open') {
      assert.deepEqual(
        visible.map((r) => r.id),
        ['help_10m', 'help_30d'],
      );
    } else {
      assert.deepEqual(
        visible.map((r) => r.id),
        ['help_6h'],
      );
    }
  }
});

test('both parent and student can complete open or answered requests, and completion hides them from all active filters', () => {
  const openReq = makeRequest({ id: 'help_open', status: 'open' });
  const answeredReq = makeRequest({ id: 'help_ans', status: 'answered' });

  assert.equal(canUserCompleteHelpRequest(openReq, 'parent', 'parent_1'), true);
  assert.equal(canUserCompleteHelpRequest(openReq, 'student', 'student_1'), true);
  assert.equal(canUserCompleteHelpRequest(answeredReq, 'parent', 'parent_1'), true);
  assert.equal(canUserCompleteHelpRequest(answeredReq, 'student', 'student_1'), true);
  assert.equal(canUserCompleteHelpRequest(openReq, 'parent', 'other_parent'), false);

  const afterParentCompleted = applyHelpRequestCompleted([openReq, answeredReq], {
    requestId: 'help_open',
    completedByUid: 'parent_1',
    completedByRole: 'parent',
    nowMs: 1_700_000_999_000,
  });

  const resolvedItem = afterParentCompleted.find((r) => r.id === 'help_open');
  assert.ok(resolvedItem);
  assert.equal(resolvedItem.status, 'resolved');
  assert.equal(resolvedItem.resolvedByUid, 'parent_1');
  assert.equal(resolvedItem.resolvedByRole, 'parent');
  assert.equal(isHelpRequestActive(resolvedItem), false);
  assert.equal(canUserCompleteHelpRequest(resolvedItem, 'student', 'student_1'), false);

  for (const filter of ['all', 'open', 'answered'] as const) {
    const active = filterActiveHelpRequests(afterParentCompleted, filter);
    assert.equal(
      active.some((r) => r.id === 'help_open'),
      false,
    );
  }

  const afterStudentCompleted = applyHelpRequestCompleted(afterParentCompleted, {
    requestId: 'help_ans',
    completedByUid: 'student_1',
    completedByRole: 'student',
    nowMs: 1_700_001_000_000,
  });

  assert.deepEqual(filterActiveHelpRequests(afterStudentCompleted, 'all'), []);
  assert.deepEqual(filterActiveHelpRequests(afterStudentCompleted, 'open'), []);
  assert.deepEqual(filterActiveHelpRequests(afterStudentCompleted, 'answered'), []);
});

test('sortHelpRequestsDesc orders newest created requests first with deterministic tie-breakers', () => {
  const sorted = sortHelpRequestsDesc([
    makeRequest({ id: 'help_b', createdAtMs: 100, updatedAtMs: 100 }),
    makeRequest({ id: 'help_a', createdAtMs: 100, updatedAtMs: 200 }),
    makeRequest({ id: 'help_c', createdAtMs: 300, updatedAtMs: 300 }),
  ]);

  assert.deepEqual(
    sorted.map((r) => r.id),
    ['help_c', 'help_a', 'help_b'],
  );
});
