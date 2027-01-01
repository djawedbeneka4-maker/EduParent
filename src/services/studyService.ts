import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  ALGERIA_2AM_GRADE_LEVEL,
  VALID_SUBJECT_ICON_KEYS,
  buildProgressId,
  resolveLessonStatus,
  sanitizeLessonIssueDetails,
  type CurriculumVerificationStatus,
  type LessonComprehensionStatus,
  type LessonIssueDetailsInput,
  type LessonItem,
  type LessonProgressRecord,
  type SubjectIconKey,
  type SubjectItem,
} from '../utils/curriculum';
import { findGradeOption, getDefaultSubjectsForGrade } from '../utils/curriculumCatalog';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import {
  isValidFirestoreTimestamp,
  sanitizeLessonProgressTextFields,
} from '../utils/lessonSync';
import { createUserNotification, upsertLessonHelpRequest } from './communicationService';
import { timestampToMs } from './userService';

const subjectsCacheByGrade = new Map<string, { items: SubjectItem[]; fetchedAtMs: number }>();
const SUBJECTS_CACHE_TTL_MS = 10 * 60 * 1000;

const VALID_ICON_SET = new Set<string>(VALID_SUBJECT_ICON_KEYS);
const VALID_VERIFICATION_SET = new Set<string>(['verified', 'partial', 'unverified']);

function toValidIconKey(raw: unknown): SubjectIconKey {
  if (typeof raw === 'string' && VALID_ICON_SET.has(raw)) {
    return raw as SubjectIconKey;
  }
  return 'math';
}

function toValidVerificationStatus(raw: unknown): CurriculumVerificationStatus | undefined {
  if (typeof raw === 'string' && VALID_VERIFICATION_SET.has(raw)) {
    return raw as CurriculumVerificationStatus;
  }
  return undefined;
}

function mapSubjectDoc(data: Record<string, unknown>, id: string): SubjectItem {
  const subjectId = typeof data.subjectId === 'string' ? data.subjectId : id;
  const rawLessons = Array.isArray(data.lessons) ? data.lessons : [];

  const lessons: LessonItem[] = rawLessons
    .map((item, idx) => {
      const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const order = typeof obj.order === 'number' ? obj.order : idx + 1;
      const unitTitle =
        typeof obj.unitTitle === 'string' && obj.unitTitle.trim() ? obj.unitTitle : undefined;
      return {
        lessonId: typeof obj.lessonId === 'string' ? obj.lessonId : `${subjectId}_l${order}`,
        order,
        numberLabel: typeof obj.numberLabel === 'string' ? obj.numberLabel : `الدرس ${order}`,
        title: typeof obj.title === 'string' ? obj.title : '',
        ...(unitTitle ? { unitTitle } : {}),
      };
    })
    .sort((a, b) => a.order - b.order);

  const verificationStatus = toValidVerificationStatus(data.verificationStatus);

  return {
    subjectId,
    title: typeof data.title === 'string' ? data.title : subjectId,
    iconKey: toValidIconKey(data.iconKey),
    gradeLevel: typeof data.gradeLevel === 'string' ? data.gradeLevel : ALGERIA_2AM_GRADE_LEVEL,
    order: typeof data.order === 'number' ? data.order : 1,
    lessonCount: typeof data.lessonCount === 'number' ? data.lessonCount : lessons.length,
    lessons,
    ...(typeof data.sourceName === 'string' && data.sourceName.trim()
      ? { sourceName: data.sourceName }
      : {}),
    ...(typeof data.sourceUrl === 'string' && data.sourceUrl.trim()
      ? { sourceUrl: data.sourceUrl }
      : {}),
    ...(typeof data.sourceYear === 'string' && data.sourceYear.trim()
      ? { sourceYear: data.sourceYear }
      : {}),
    ...(verificationStatus ? { verificationStatus } : {}),
    ...(typeof data.curriculumVersion === 'number'
      ? { curriculumVersion: data.curriculumVersion }
      : {}),
  };
}

function mapProgressDoc(data: Record<string, unknown>, id: string): LessonProgressRecord {
  const rawStatus = data.status;
  const parsedStatus: LessonComprehensionStatus | undefined =
    rawStatus === 'understood' || rawStatus === 'needs_help' || rawStatus === 'unset'
      ? rawStatus
      : undefined;
  const reviewed = data.reviewed === true;
  const resolvedStatus = resolveLessonStatus({ reviewed, status: parsedStatus });
  const updatedAtMs = timestampToMs(data.updatedAt, Date.now());
  const issueReportedAtMsRaw = data.issueReportedAt ? timestampToMs(data.issueReportedAt, 0) : 0;

  const exerciseTitle =
    typeof data.exerciseTitle === 'string' && data.exerciseTitle.trim().length > 0
      ? data.exerciseTitle.trim()
      : undefined;
  const exerciseNumber =
    typeof data.exerciseNumber === 'string' && data.exerciseNumber.trim().length > 0
      ? data.exerciseNumber.trim()
      : undefined;
  const studentNote =
    typeof data.studentNote === 'string' && data.studentNote.trim().length > 0
      ? data.studentNote.trim()
      : undefined;

  const subjectId = typeof data.subjectId === 'string' ? data.subjectId : '';
  const lessonId = typeof data.lessonId === 'string' ? data.lessonId : '';
  const progressId =
    typeof data.progressId === 'string' && data.progressId
      ? data.progressId
      : id || buildProgressId(subjectId, lessonId);

  return {
    progressId,
    studentUid: typeof data.studentUid === 'string' ? data.studentUid : '',
    subjectId,
    subjectTitle: typeof data.subjectTitle === 'string' ? data.subjectTitle : '',
    ...(typeof data.unitTitle === 'string' && data.unitTitle.trim()
      ? { unitTitle: data.unitTitle }
      : {}),
    lessonId,
    lessonTitle: typeof data.lessonTitle === 'string' ? data.lessonTitle : '',
    reviewed: resolvedStatus === 'understood',
    status: resolvedStatus,
    ...(exerciseTitle ? { exerciseTitle } : {}),
    ...(exerciseNumber ? { exerciseNumber } : {}),
    ...(studentNote ? { studentNote } : {}),
    ...(issueReportedAtMsRaw > 0 ? { issueReportedAtMs: issueReportedAtMsRaw } : {}),
    updatedAtMs,
  };
}

export async function loadOrSeedSubjects(
  _currentUid: string,
  gradeLevel?: string,
): Promise<SubjectItem[]> {
  const targetGrade = findGradeOption(gradeLevel).gradeLevel;
  const expectedDefaults = getDefaultSubjectsForGrade(targetGrade);

  const cached = subjectsCacheByGrade.get(targetGrade);
  if (cached && Date.now() - cached.fetchedAtMs < SUBJECTS_CACHE_TTL_MS) {
    return cached.items;
  }

  let gradeSubjects: SubjectItem[] = [];
  try {
    const q = query(
      collection(db, 'subjects'),
      where('gradeLevel', '==', targetGrade),
      limit(30),
    );
    const snap = await getDocs(q);
    gradeSubjects = snap.docs
      .map((d) => mapSubjectDoc(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => a.order - b.order);
  } catch {
    // Rules or offline mode may block global subject queries; fall back cleanly to built-in catalog.
    gradeSubjects = [];
  }

  const resolved = gradeSubjects.length >= expectedDefaults.length
    ? gradeSubjects
    : expectedDefaults;

  subjectsCacheByGrade.set(targetGrade, { items: resolved, fetchedAtMs: Date.now() });
  return resolved;
}

/**
 * Deprecated no-op kept temporarily for backward compatibility with callers.
 * New accounts start with clean, honest empty progress (no auto-seeded fake lessons).
 */
export async function ensureInitialStudentProgressSeeded(
  _studentUid: string,
  _gradeLevel?: string,
): Promise<void> {
  return;
}

export async function fetchStudentLessonProgress(
  studentUid: string,
): Promise<Record<string, LessonProgressRecord>> {
  const progressPath = `users/${studentUid}/lessonProgress`;
  const q = query(collection(db, 'users', studentUid, 'lessonProgress'), limit(500));

  try {
    const snap = await getDocs(q);
    const map: Record<string, LessonProgressRecord> = {};
    for (const d of snap.docs) {
      const rec = mapProgressDoc(d.data() as Record<string, unknown>, d.id);
      map[rec.progressId] = rec;
    }
    return map;
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, progressPath);
  }
}

export function subscribeStudentLessonProgress(
  studentUid: string,
  onData: (progressMap: Record<string, LessonProgressRecord>) => void,
  onError: (err: Error) => void,
): () => void {
  const progressPath = `users/${studentUid}/lessonProgress`;
  const q = query(collection(db, 'users', studentUid, 'lessonProgress'), limit(500));

  return onSnapshot(
    q,
    (snap) => {
      const map: Record<string, LessonProgressRecord> = {};
      for (const d of snap.docs) {
        const rec = mapProgressDoc(d.data() as Record<string, unknown>, d.id);
        map[rec.progressId] = rec;
      }
      onData(map);
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, progressPath);
      } catch (wrapped) {
        onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
      }
    },
  );
}

export async function setStudentLessonStatus(params: {
  studentUid: string;
  subject: SubjectItem;
  lesson: LessonItem;
  status: LessonComprehensionStatus;
  gradeLevel?: string;
  issueDetails?: LessonIssueDetailsInput;
  preserveNotes?: boolean;
}): Promise<void> {
  const { studentUid, subject, lesson, status, gradeLevel, issueDetails, preserveNotes } = params;
  const progressId = buildProgressId(subject.subjectId, lesson.lessonId);
  const progressPath = `users/${studentUid}/lessonProgress/${progressId}`;
  const docRef = doc(db, 'users', studentUid, 'lessonProgress', progressId);
  const sanitized = sanitizeLessonIssueDetails(status === 'needs_help' ? issueDetails : undefined);

  let existingData: Record<string, unknown> | null = null;
  try {
    const existingSnap = await getDoc(docRef);
    if (existingSnap.exists()) {
      existingData = existingSnap.data() as Record<string, unknown>;
    }
  } catch {
    existingData = null;
  }

  const previousStatus = existingData
    ? resolveLessonStatus({
        reviewed: existingData.reviewed === true,
        status:
          existingData.status === 'understood' ||
          existingData.status === 'needs_help' ||
          existingData.status === 'unset'
            ? existingData.status
            : undefined,
      })
    : 'unset';

  const keepExistingNotes = Boolean(preserveNotes && status !== 'needs_help' && existingData);
  const preservedExerciseTitle =
    keepExistingNotes && typeof existingData?.exerciseTitle === 'string'
      ? existingData.exerciseTitle
      : '';
  const preservedExerciseNumber =
    keepExistingNotes && typeof existingData?.exerciseNumber === 'string'
      ? existingData.exerciseNumber
      : '';
  const preservedStudentNote =
    keepExistingNotes && typeof existingData?.studentNote === 'string'
      ? existingData.studentNote
      : '';

  const textFields = sanitizeLessonProgressTextFields({
    subjectTitle: subject.title,
    unitTitle: lesson.unitTitle,
    lessonNumberLabel: lesson.numberLabel,
    lessonTitle: lesson.title,
  });
  const lessonTitle = textFields.lessonTitle;
  const payload: Record<string, unknown> = {
    progressId,
    studentUid,
    subjectId: subject.subjectId,
    subjectTitle: textFields.subjectTitle,
    unitTitle: textFields.unitTitle,
    lessonId: lesson.lessonId,
    lessonTitle,
    reviewed: status === 'understood',
    status,
    exerciseTitle: status === 'needs_help' ? sanitized.exerciseTitle : preservedExerciseTitle,
    exerciseNumber: status === 'needs_help' ? sanitized.exerciseNumber : preservedExerciseNumber,
    studentNote: status === 'needs_help' ? sanitized.studentNote : preservedStudentNote,
    updatedAt: serverTimestamp(),
  };

  if (status === 'needs_help') {
    payload.issueReportedAt = serverTimestamp();
  } else if (existingData && isValidFirestoreTimestamp(existingData.issueReportedAt)) {
    payload.issueReportedAt = existingData.issueReportedAt;
  }

  try {
    await setDoc(docRef, payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, progressPath);
  }

  if (status === 'needs_help') {
    const gradeMeta = findGradeOption(gradeLevel ?? subject.gradeLevel);
    const issueScope: 'lesson' | 'exercise' =
      sanitized.exerciseTitle || sanitized.exerciseNumber ? 'exercise' : 'lesson';

    void (async () => {
      try {
        const linksSnap = await getDocs(
          query(
            collection(db, 'parentStudentLinks'),
            where('studentUid', '==', studentUid),
            limit(10),
          ),
        );
        for (const linkDoc of linksSnap.docs) {
          const linkData = linkDoc.data() as Record<string, unknown>;
          if (linkData.status === 'approved' && typeof linkData.parentUid === 'string') {
            const linkId = typeof linkData.linkId === 'string' ? linkData.linkId : linkDoc.id;
            try {
              await upsertLessonHelpRequest({
                linkId,
                studentUid,
                parentUid: linkData.parentUid,
                progressId,
                stageId: gradeMeta.stageId,
                stageLabel: gradeMeta.stageLabel,
                gradeLevel: gradeMeta.gradeLevel,
                subjectId: subject.subjectId,
                subjectTitle: textFields.subjectTitle,
                unitTitle: textFields.unitTitle,
                lessonId: lesson.lessonId,
                lessonTitle,
                issueScope,
                exerciseTitle: sanitized.exerciseTitle,
                exerciseNumber: sanitized.exerciseNumber,
                question: sanitized.studentNote,
              });
            } catch {
              // Fallback notification only if transitioning into needs_help to avoid spam on note edits.
              if (previousStatus !== 'needs_help') {
                await createUserNotification({
                  targetUserId: linkData.parentUid,
                  actorUid: studentUid,
                  type: 'lesson_needs_help',
                  title: `صعوبة في درس: ${subject.title}`,
                  body: `حدّد التلميذ أنه يحتاج مساعدة في ${lessonTitle}`,
                  relatedId: `lesson_${progressId}`.slice(0, 128),
                });
              }
            }
          }
        }
      } catch {
        // Help request sync & notification are best-effort so lesson status saving never breaks.
      }
    })();
  }
}

export async function setStudentLessonReviewed(params: {
  studentUid: string;
  subject: SubjectItem;
  lesson: LessonItem;
  reviewed: boolean;
}): Promise<void> {
  return setStudentLessonStatus({
    studentUid: params.studentUid,
    subject: params.subject,
    lesson: params.lesson,
    status: params.reviewed ? 'understood' : 'unset',
  });
}
