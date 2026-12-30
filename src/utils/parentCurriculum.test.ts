import assert from 'node:assert/strict';
import test from 'node:test';
import type { ParentStudentLink } from '../services/linkService';
import type { LessonProgressRecord } from './curriculum';
import {
  getApprovedLinkedStudents,
  hasApprovedStudentLink,
  resolveLinkedStudentForParent,
  resolveLinkedStudentGradeLevel,
  resolveNextSelectedStudentUid,
  revokeLinkInList,
  shouldParentLoadCurriculum,
} from './parentCurriculum';

function makeLink(overrides: Partial<ParentStudentLink> = {}): ParentStudentLink {
  return {
    linkId: 'parent_1_student_1',
    parentUid: 'parent_1',
    parentName: 'الأم',
    studentUid: 'student_1',
    studentName: 'يوسف',
    studentEmail: 'youssef@example.com',
    studentGradeLevel: 'السنة الثانية متوسط',
    codeHashUsed: 'a'.repeat(64),
    status: 'approved',
    createdAtMs: 1_700_000_000_000,
    updatedAtMs: 1_700_000_000_000,
    ...overrides,
  };
}

function makeProgress(overrides: Partial<LessonProgressRecord> = {}): LessonProgressRecord {
  return {
    progressId: 'math__math_l1',
    studentUid: 'student_1',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    lessonId: 'math_l1',
    lessonTitle: 'الدرس 1',
    reviewed: true,
    status: 'understood',
    updatedAtMs: 1_700_000_000_000,
    ...overrides,
  };
}

test('unlinked parent (zero links or only pending/rejected/revoked links) cannot load or resolve any curriculum', () => {
  const pendingOnly = [makeLink({ status: 'pending' }), makeLink({ linkId: 'p_s2', studentUid: 's2', status: 'revoked' })];

  assert.deepEqual(getApprovedLinkedStudents([]), []);
  assert.equal(hasApprovedStudentLink([]), false);
  assert.equal(hasApprovedStudentLink(pendingOnly), false);
  assert.equal(resolveNextSelectedStudentUid(getApprovedLinkedStudents(pendingOnly), 'student_1'), null);
  assert.equal(resolveLinkedStudentForParent(getApprovedLinkedStudents(pendingOnly), 'student_1'), null);
  assert.equal(shouldParentLoadCurriculum(null), false);
  assert.equal(
    resolveLinkedStudentGradeLevel({ activeStudent: null, progressRecords: [makeProgress()] }),
    null,
  );
});

test('linking a student enables curriculum exclusively for that student grade level', () => {
  const primary5Link = makeLink({
    linkId: 'parent_1_student_5ap',
    studentUid: 'student_5ap',
    studentName: 'سلمى',
    studentGradeLevel: 'السنة الخامسة ابتدائي',
    status: 'approved',
  });

  const approved = getApprovedLinkedStudents([primary5Link]);
  assert.equal(hasApprovedStudentLink([primary5Link]), true);

  const selectedUid = resolveNextSelectedStudentUid(approved, null);
  assert.equal(selectedUid, 'student_5ap');

  const activeStudent = resolveLinkedStudentForParent(approved, selectedUid);
  assert.equal(shouldParentLoadCurriculum(activeStudent), true);
  assert.equal(
    resolveLinkedStudentGradeLevel({ activeStudent, progressRecords: [] }),
    'السنة الخامسة ابتدائي',
  );
});

test('multiple linked students switch curriculum strictly to the selected student', () => {
  const studentA = makeLink({
    linkId: 'parent_1_student_a',
    studentUid: 'student_a',
    studentName: 'أحمد',
    studentGradeLevel: 'السنة الثانية متوسط',
  });
  const studentB = makeLink({
    linkId: 'parent_1_student_b',
    studentUid: 'student_b',
    studentName: 'مريم',
    studentGradeLevel: 'السنة الثالثة ثانوي',
  });

  const approved = getApprovedLinkedStudents([studentA, studentB]);

  const activeA = resolveLinkedStudentForParent(approved, 'student_a');
  assert.equal(
    resolveLinkedStudentGradeLevel({ activeStudent: activeA, progressRecords: [] }),
    'السنة الثانية متوسط',
  );

  const activeB = resolveLinkedStudentForParent(approved, 'student_b');
  assert.equal(
    resolveLinkedStudentGradeLevel({ activeStudent: activeB, progressRecords: [] }),
    'السنة الثالثة ثانوي',
  );
});

test('revoking a student link removes that student curriculum immediately while preserving student progress data', () => {
  const studentA = makeLink({
    linkId: 'parent_1_student_a',
    studentUid: 'student_a',
    studentGradeLevel: 'السنة الثانية متوسط',
  });
  const studentB = makeLink({
    linkId: 'parent_1_student_b',
    studentUid: 'student_b',
    studentGradeLevel: 'السنة الأولى ثانوي',
  });
  const originalProgress = [makeProgress({ studentUid: 'student_a' })];

  // Revoke Student A while Student B stays linked -> switches to Student B
  const afterRevokeA = revokeLinkInList([studentA, studentB], 'parent_1_student_a');
  const remainingApproved = getApprovedLinkedStudents(afterRevokeA);
  assert.deepEqual(
    remainingApproved.map((s) => s.studentUid),
    ['student_b'],
  );
  const nextUid = resolveNextSelectedStudentUid(remainingApproved, 'student_a');
  assert.equal(nextUid, 'student_b');

  // Revoke Student B too -> parent has zero approved students, no curriculum visible
  const afterRevokeBoth = revokeLinkInList(afterRevokeA, 'parent_1_student_b');
  const noneApproved = getApprovedLinkedStudents(afterRevokeBoth);
  assert.equal(noneApproved.length, 0);
  assert.equal(resolveNextSelectedStudentUid(noneApproved, nextUid), null);
  assert.equal(
    resolveLinkedStudentGradeLevel({ activeStudent: null, progressRecords: originalProgress }),
    null,
  );
  // Student progress array remains untouched (not deleted)
  assert.equal(originalProgress.length, 1);
  assert.equal(originalProgress[0].status, 'understood');
});

test('legacy approved link without studentGradeLevel infers grade level from student lessonProgress', () => {
  const legacyLink = makeLink({
    studentGradeLevel: undefined,
  });
  const progress4am = makeProgress({
    progressId: '4am_math__4am_math_l1',
    subjectId: '4am_math',
  });

  assert.equal(
    resolveLinkedStudentGradeLevel({ activeStudent: legacyLink, progressRecords: [progress4am] }),
    'السنة الرابعة متوسط',
  );
});
