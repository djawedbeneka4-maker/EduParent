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
import {
  isValidFirestoreTimestamp,
  sanitizeLessonProgressTextFields,
} from '../utils/lessonSync';
import { createUserNotification } from './communicationService';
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
  currentUid: string,
  gradeLevel?: string,
): Promise<SubjectItem[]> {
  const targetGrade = findGradeOption(gradeLevel).gradeLevel;
  const expectedDefaults = getDefaultSubjectsForGrade(targetGrade);

  const q = query(
    collection(db, 'subjects'),
    where('order', '>=', 1),
    orderBy('order', 'asc'),
    limit(150),
  );

  let allSubjects: SubjectItem[] = [];
  try {
    const snap = await getDocs(q);
    allSubjects = snap.docs.map((d) => mapSubjectDoc(d.data() as Record<string, unknown>, d.id));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'subjects');
  }

  let gradeSubjects = allSubjects.filter(
    (s) => (s.gradeLevel || ALGERIA_2AM_GRADE_LEVEL) === targetGrade,
  );

  const existingIds = new Set(allSubjects.map((s) => s.subjectId));
  const missingDefaults = expectedDefaults.filter((s) => !existingIds.has(s.subjectId));

  if (missingDefaults.length > 0 && currentUid) {
    const batch = writeBatch(db);
    for (const s of missingDefaults) {
      const ref = doc(db, 'subjects', s.subjectId);
      batch.set(ref, {
        subjectId: s.subjectId,
        title: s.title.slice(0, 80),
        iconKey: s.iconKey,
        gradeLevel: targetGrade,
        order: s.order,
        lessonCount: s.lessonCount,
        lessons: s.lessons.map((l) => ({
          lessonId: l.lessonId,
          order: l.order,
          numberLabel: l.numberLabel,
          title: l.title,
          ...(l.unitTitle ? { unitTitle: l.unitTitle } : {}),
        })),
        ...(s.sourceName ? { sourceName: s.sourceName.slice(0, 160) } : {}),
        ...(s.sourceUrl ? { sourceUrl: s.sourceUrl.slice(0, 300) } : {}),
        ...(s.sourceYear ? { sourceYear: s.sourceYear.slice(0, 80) } : {}),
        ...(s.verificationStatus ? { verificationStatus: s.verificationStatus } : {}),
        ...(typeof s.curriculumVersion === 'number'
          ? { curriculumVersion: s.curriculumVersion }
          : {}),
        createdBy: currentUid,
        createdAt: serverTimestamp(),
      });
    }

    try {
      await batch.commit();
      gradeSubjects = expectedDefaults;
    } catch {
      // Another user may have seeded concurrently; keep local defaults cleanly
    }
  }

  if (gradeSubjects.length === 0) {
    return expectedDefaults;
  }

  return gradeSubjects.sort((a, b) => a.order - b.order);
}

export async function ensureInitialStudentProgressSeeded(
  studentUid: string,
  gradeLevel?: string,
): Promise<void> {
  const activeGrade = findGradeOption(gradeLevel).gradeLevel;
  if (activeGrade !== ALGERIA_2AM_GRADE_LEVEL) {
    return;
  }

  const metaRef = doc(db, 'users', studentUid, 'meta', 'curriculumSeedV1');
  try {
    const metaSnap = await getDoc(metaRef);
    if (metaSnap.exists()) {
      return;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, `users/${studentUid}/meta/curriculumSeedV1`);
  }

  const mathSubject = DEFAULT_CURRICULUM_SUBJECTS[0];
  const batch = writeBatch(db);

  for (const lessonId of INITIAL_MATH_COMPLETED_IDS) {
    const lesson = mathSubject.lessons.find((l) => l.lessonId === lessonId);
    if (!lesson) continue;
    const progressId = buildProgressId(mathSubject.subjectId, lesson.lessonId);
    const ref = doc(db, 'users', studentUid, 'lessonProgress', progressId);
    batch.set(ref, {
      progressId,
      studentUid,
      subjectId: mathSubject.subjectId,
      subjectTitle: mathSubject.title,
      unitTitle: lesson.unitTitle ?? '',
      lessonId: lesson.lessonId,
      lessonTitle: `${lesson.numberLabel}: ${lesson.title}`.slice(0, 140),
      reviewed: true,
      status: 'understood',
      updatedAt: serverTimestamp(),
    });
  }

  batch.set(metaRef, {
    seeded: true,
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `users/${studentUid}/lessonProgress`);
  }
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
  issueDetails?: LessonIssueDetailsInput;
}): Promise<void> {
  const { studentUid, subject, lesson, status, issueDetails } = params;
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
    exerciseTitle: status === 'needs_help' ? sanitized.exerciseTitle : '',
    exerciseNumber: status === 'needs_help' ? sanitized.exerciseNumber : '',
    studentNote: status === 'needs_help' ? sanitized.studentNote : '',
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
            await createUserNotification({
              targetUserId: linkData.parentUid,
              actorUid: studentUid,
              type: 'lesson_needs_help',
              title: `صعوبة في درس: ${subject.title}`,
              body: `حدّد التلميذ أنه يحتاج مساعدة في ${lessonTitle}`,
              relatedId: progressId,
            });
          }
        }
      } catch {
        // Notification is best-effort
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
