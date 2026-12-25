import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import { db } from '../firebase';
import {
  ALGERIA_2AM_GRADE_LEVEL,
  DEFAULT_CURRICULUM_SUBJECTS,
  INITIAL_MATH_COMPLETED_IDS,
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
import { timestampToMs } from './userService';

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

function mapDocToSubject(data: Record<string, unknown>, id: string): {
  subject: SubjectItem;
  createdBy: string;
} {
  const rawLessons = Array.isArray(data.lessons) ? data.lessons : [];
  const lessons: LessonItem[] = rawLessons
    .map((item, idx) => {
      const obj = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
      const order = typeof obj.order === 'number' ? obj.order : idx + 1;
      const unitTitle = typeof obj.unitTitle === 'string' && obj.unitTitle.trim() ? obj.unitTitle : undefined;
      return {
        lessonId: typeof obj.lessonId === 'string' ? obj.lessonId : `${id}_l${order}`,
        order,
        numberLabel: typeof obj.numberLabel === 'string' ? obj.numberLabel : `الدرس ${order}`,
        title: typeof obj.title === 'string' ? obj.title : '',
        ...(unitTitle ? { unitTitle } : {}),
      };
    })
    .sort((a, b) => a.order - b.order);

  const verificationStatus = toValidVerificationStatus(data.verificationStatus);

  return {
    subject: {
      subjectId: typeof data.subjectId === 'string' ? data.subjectId : id,
      title: typeof data.title === 'string' ? data.title : id,
      iconKey: toValidIconKey(data.iconKey),
      gradeLevel: typeof data.gradeLevel === 'string' ? data.gradeLevel : undefined,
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
    },
    createdBy: typeof data.createdBy === 'string' ? data.createdBy : '',
  };
}

function serializeLessons(lessons: LessonItem[]): Array<Record<string, unknown>> {
  return lessons.map((lesson) => ({
    lessonId: lesson.lessonId,
    order: lesson.order,
    numberLabel: lesson.numberLabel,
    title: lesson.title,
    ...(lesson.unitTitle ? { unitTitle: lesson.unitTitle } : {}),
  }));
}

function buildProvenanceFields(subject: SubjectItem): Record<string, unknown> {
  return {
    ...(subject.sourceName ? { sourceName: subject.sourceName } : {}),
    ...(subject.sourceUrl ? { sourceUrl: subject.sourceUrl } : {}),
    ...(subject.sourceYear ? { sourceYear: subject.sourceYear } : {}),
    ...(subject.verificationStatus ? { verificationStatus: subject.verificationStatus } : {}),
    ...(typeof subject.curriculumVersion === 'number'
      ? { curriculumVersion: subject.curriculumVersion }
      : {}),
  };
}

function mapDocToProgress(data: Record<string, unknown>, id: string): LessonProgressRecord {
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

  return {
    progressId: typeof data.progressId === 'string' ? data.progressId : id,
    studentUid: typeof data.studentUid === 'string' ? data.studentUid : '',
    subjectId: typeof data.subjectId === 'string' ? data.subjectId : '',
    subjectTitle: typeof data.subjectTitle === 'string' ? data.subjectTitle : '',
    ...(typeof data.unitTitle === 'string' && data.unitTitle.trim()
      ? { unitTitle: data.unitTitle }
      : {}),
    lessonId: typeof data.lessonId === 'string' ? data.lessonId : '',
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
  currentUid: string,
  gradeLevel?: string,
): Promise<SubjectItem[]> {
  const targetGrade = findGradeOption(gradeLevel).gradeLevel;
  const expectedDefaults = getDefaultSubjectsForGrade(targetGrade);
  const subjectsPath = 'subjects';

  try {
    const q = query(
      collection(db, subjectsPath),
      where('order', '>=', 1),
      orderBy('order', 'asc'),
      limit(300),
    );
    const snap = await getDocs(q);

    const existingById = new Map<string, { subject: SubjectItem; createdBy: string }>();
    for (const d of snap.docs) {
      const mapped = mapDocToSubject(d.data() as Record<string, unknown>, d.id);
      existingById.set(mapped.subject.subjectId, mapped);
    }

    const batch = writeBatch(db);
    let pendingBatchWrites = 0;
    const resolvedById = new Map<string, SubjectItem>();

    // Preserve any subjects belonging to the active target grade (including custom DB subjects)
    for (const [id, entry] of existingById.entries()) {
      if (entry.subject.gradeLevel === targetGrade) {
        resolvedById.set(id, entry.subject);
      }
    }

    for (const defaultSubject of expectedDefaults) {
      const existing = existingById.get(defaultSubject.subjectId);
      const docRef = doc(db, subjectsPath, defaultSubject.subjectId);
      const provenance = buildProvenanceFields(defaultSubject);

      if (!existing) {
        batch.set(docRef, {
          subjectId: defaultSubject.subjectId,
          title: defaultSubject.title,
          iconKey: defaultSubject.iconKey,
          gradeLevel: targetGrade,
          order: defaultSubject.order,
          lessonCount: defaultSubject.lessonCount,
          lessons: serializeLessons(defaultSubject.lessons),
          ...provenance,
          createdBy: currentUid,
          createdAt: serverTimestamp(),
        });
        pendingBatchWrites += 1;
        resolvedById.set(defaultSubject.subjectId, defaultSubject);
      } else {
        const gradeMismatch = existing.subject.gradeLevel !== targetGrade;
        const canUpgradeNon2amCatalog =
          targetGrade !== ALGERIA_2AM_GRADE_LEVEL &&
          (existing.subject.curriculumVersion ?? 1) < (defaultSubject.curriculumVersion ?? 1);

        if (gradeMismatch || canUpgradeNon2amCatalog) {
          if (existing.createdBy === currentUid) {
            batch.update(docRef, {
              title: defaultSubject.title,
              iconKey: defaultSubject.iconKey,
              gradeLevel: targetGrade,
              order: defaultSubject.order,
              lessonCount: defaultSubject.lessonCount,
              lessons: serializeLessons(defaultSubject.lessons),
              ...provenance,
            });
            pendingBatchWrites += 1;
          }
          resolvedById.set(defaultSubject.subjectId, defaultSubject);
        }
      }
    }

    if (pendingBatchWrites > 0) {
      await batch.commit();
    }

    return Array.from(resolvedById.values()).sort((a, b) => a.order - b.order);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, subjectsPath);
  }
}

export async function ensureInitialStudentProgressSeeded(
  studentUid: string,
  gradeLevel?: string,
): Promise<void> {
  const sentinelPath = `users/${studentUid}/meta/curriculumSeed`;
  const sentinelRef = doc(db, 'users', studentUid, 'meta', 'curriculumSeed');

  try {
    const sentinelSnap = await getDoc(sentinelRef);
    if (sentinelSnap.exists()) {
      return;
    }

    const activeGrade = findGradeOption(gradeLevel).gradeLevel;
    const batch = writeBatch(db);

    if (activeGrade === ALGERIA_2AM_GRADE_LEVEL) {
      const mathSubject = DEFAULT_CURRICULUM_SUBJECTS[0];
      for (const lessonId of INITIAL_MATH_COMPLETED_IDS) {
        const lesson = mathSubject.lessons.find((l) => l.lessonId === lessonId);
        if (!lesson) continue;
        const progressId = buildProgressId(mathSubject.subjectId, lesson.lessonId);
        const progressRef = doc(db, 'users', studentUid, 'lessonProgress', progressId);
        batch.set(progressRef, {
          progressId,
          studentUid,
          subjectId: mathSubject.subjectId,
          subjectTitle: mathSubject.title,
          unitTitle: lesson.unitTitle ?? '',
          lessonId: lesson.lessonId,
          lessonTitle: `${lesson.numberLabel}: ${lesson.title}`,
          reviewed: true,
          status: 'understood',
          updatedAt: serverTimestamp(),
        });
      }
    }

    batch.set(sentinelRef, {
      seeded: true,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, sentinelPath);
  }
}

export function subscribeStudentLessonProgress(
  studentUid: string,
  onData: (progressMap: Record<string, LessonProgressRecord>) => void,
  onError: (err: Error) => void,
): Unsubscribe {
  const path = `users/${studentUid}/lessonProgress`;
  const q = query(
    collection(db, 'users', studentUid, 'lessonProgress'),
    where('studentUid', '==', studentUid),
    limit(400),
  );

  return onSnapshot(
    q,
    (snapshot) => {
      const map: Record<string, LessonProgressRecord> = {};
      for (const d of snapshot.docs) {
        const record = mapDocToProgress(d.data() as Record<string, unknown>, d.id);
        map[record.progressId] = record;
      }
      onData(map);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, path);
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
  issueDetails?: LessonIssueDetailsInput;
}): Promise<void> {
  const { studentUid, subject, lesson, status, issueDetails } = params;
  const progressId = buildProgressId(subject.subjectId, lesson.lessonId);
  const path = `users/${studentUid}/lessonProgress/${progressId}`;
  const ref = doc(db, 'users', studentUid, 'lessonProgress', progressId);
  const sanitized = sanitizeLessonIssueDetails(status === 'needs_help' ? issueDetails : undefined);

  try {
    await setDoc(
      ref,
      {
        progressId,
        studentUid,
        subjectId: subject.subjectId,
        subjectTitle: subject.title,
        unitTitle: lesson.unitTitle ?? '',
        lessonId: lesson.lessonId,
        lessonTitle: `${lesson.numberLabel}: ${lesson.title}`,
        reviewed: status === 'understood',
        status,
        exerciseTitle: status === 'needs_help' ? sanitized.exerciseTitle : '',
        exerciseNumber: status === 'needs_help' ? sanitized.exerciseNumber : '',
        studentNote: status === 'needs_help' ? sanitized.studentNote : '',
        ...(status === 'needs_help' ? { issueReportedAt: serverTimestamp() } : {}),
        updatedAt: serverTimestamp(),
      },
      { merge: true },
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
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
