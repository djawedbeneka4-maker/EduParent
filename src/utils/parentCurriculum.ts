import type { ParentStudentLink } from '../services/linkService';
import { ALGERIA_2AM_GRADE_LEVEL, type LessonProgressRecord } from './curriculum';
import { detectGradeLevelFromProgressRecords, findGradeOption } from './curriculumCatalog';

export function getApprovedLinkedStudents(
  links: readonly ParentStudentLink[],
): ParentStudentLink[] {
  return links.filter((link) => link.status === 'approved');
}

export function hasApprovedStudentLink(links: readonly ParentStudentLink[]): boolean {
  return getApprovedLinkedStudents(links).length > 0;
}

export function resolveNextSelectedStudentUid(
  approvedStudents: readonly ParentStudentLink[],
  currentSelectedUid: string | null,
): string | null {
  if (approvedStudents.length === 0) {
    return null;
  }
  if (currentSelectedUid && approvedStudents.some((s) => s.studentUid === currentSelectedUid)) {
    return currentSelectedUid;
  }
  return approvedStudents[0].studentUid;
}

export function resolveLinkedStudentForParent(
  approvedStudents: readonly ParentStudentLink[],
  selectedStudentUid: string | null,
): ParentStudentLink | null {
  if (approvedStudents.length === 0) {
    return null;
  }
  if (selectedStudentUid) {
    const match = approvedStudents.find((s) => s.studentUid === selectedStudentUid);
    if (match) return match;
  }
  return approvedStudents[0];
}

export function shouldParentLoadCurriculum(activeStudent: ParentStudentLink | null): boolean {
  return Boolean(activeStudent && activeStudent.status === 'approved' && activeStudent.studentUid);
}

/**
 * Returns the curriculum grade level exclusively for an approved linked student.
 * Returns null when no linked student is active so the parent never sees any unlinked curriculum.
 */
export function resolveLinkedStudentGradeLevel(params: {
  activeStudent: ParentStudentLink | null;
  progressRecords: readonly LessonProgressRecord[];
}): string | null {
  const { activeStudent, progressRecords } = params;
  if (!shouldParentLoadCurriculum(activeStudent)) {
    return null;
  }

  if (activeStudent?.studentGradeLevel && activeStudent.studentGradeLevel.trim()) {
    return findGradeOption(activeStudent.studentGradeLevel).gradeLevel;
  }

  const inferred = detectGradeLevelFromProgressRecords([...progressRecords]);
  if (inferred) {
    return inferred;
  }

  return ALGERIA_2AM_GRADE_LEVEL;
}

export function revokeLinkInList(
  links: readonly ParentStudentLink[],
  linkId: string,
): ParentStudentLink[] {
  return links.map((item) =>
    item.linkId === linkId
      ? {
          ...item,
          status: 'revoked',
        }
      : item,
  );
}
