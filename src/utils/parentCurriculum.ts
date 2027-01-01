import type { ParentStudentLink } from '../services/linkService';
import { ALGERIA_2AM_GRADE_LEVEL, type LessonProgressRecord } from './curriculum';
import { detectGradeLevelFromProgressRecords, findGradeOption } from './curriculumCatalog';
import { resolvePreferredGradeLevelWithProgress } from './lessonSync';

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
 * If the link's cached studentGradeLevel is stale relative to newer progress records written in
 * another grade, prefers the grade detected from the student's latest progress records.
 */
export function resolveLinkedStudentGradeLevel(params: {
  activeStudent: ParentStudentLink | null;
  progressRecords: readonly LessonProgressRecord[];
}): string | null {
  const { activeStudent, progressRecords } = params;
  if (!shouldParentLoadCurriculum(activeStudent)) {
    return null;
  }

  const normalizedLinkGrade =
    activeStudent?.studentGradeLevel && activeStudent.studentGradeLevel.trim()
      ? findGradeOption(activeStudent.studentGradeLevel).gradeLevel
      : undefined;

  const mutableRecords = [...progressRecords];
  const inferred = detectGradeLevelFromProgressRecords(mutableRecords);
  const latestProgressUpdatedAtMs = mutableRecords.reduce(
    (max, rec) => (rec.updatedAtMs > max ? rec.updatedAtMs : max),
    0,
  );

  return resolvePreferredGradeLevelWithProgress({
    linkGradeLevel: normalizedLinkGrade,
    linkUpdatedAtMs: activeStudent?.updatedAtMs ?? 0,
    inferredGradeLevel: inferred,
    latestProgressUpdatedAtMs,
    fallbackGradeLevel: ALGERIA_2AM_GRADE_LEVEL,
  });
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
