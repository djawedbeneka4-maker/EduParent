import {
  collection,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import {
  ACTIVE_HELP_REQUEST_STATUSES,
  filterActiveHelpRequests,
  sortHelpRequestsDesc,
} from '../utils/helpRequests';
import type { AccountRole } from '../utils/linkCodes';
import { timestampToMs } from './userService';

export type HelpRequestStatus = 'open' | 'answered' | 'resolved';

export interface HelpRequestRecord {
  id: string;
  linkId: string;
  studentUid: string;
  parentUid: string;
  stageId?: 'primary' | 'middle' | 'secondary';
  stageLabel?: string;
  gradeLevel?: string;
  subjectId: string;
  subjectTitle: string;
  unitTitle: string;
  lessonId: string;
  lessonTitle: string;
  issueScope: 'lesson' | 'exercise';
  exerciseTitle: string;
  exerciseNumber: string;
  question: string;
  status: HelpRequestStatus;
  parentReply: string;
  repliedAtMs: number | null;
  resolvedAtMs: number | null;
  resolvedByUid?: string;
  resolvedByRole?: AccountRole;
  createdAtMs: number;
  updatedAtMs: number;
}

export type NotificationType =
  | 'link_request'
  | 'link_approved'
  | 'link_rejected'
  | 'link_revoked'
  | 'lesson_needs_help'
  | 'help_request'
  | 'help_reply';

export interface NotificationRecord {
  id: string;
  userId: string;
  actorId: string | null;
  type: NotificationType;
  title: string;
  body: string;
  relatedId: string | null;
  isRead: boolean;
  createdAtMs: number;
}

function generateDocId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
}

function mapHelpDoc(data: Record<string, unknown>, id: string): HelpRequestRecord {
  const statusRaw = data.status;
  const status: HelpRequestStatus =
    statusRaw === 'answered' || statusRaw === 'resolved' ? statusRaw : 'open';
  const stageRaw = data.stageId;
  const stageId =
    stageRaw === 'primary' || stageRaw === 'middle' || stageRaw === 'secondary'
      ? stageRaw
      : undefined;

  return {
    id: typeof data.requestId === 'string' ? data.requestId : id,
    linkId: String(data.linkId ?? ''),
    studentUid: String(data.studentUid ?? ''),
    parentUid: String(data.parentUid ?? ''),
    ...(stageId ? { stageId } : {}),
    ...(typeof data.stageLabel === 'string' && data.stageLabel ? { stageLabel: data.stageLabel } : {}),
    ...(typeof data.gradeLevel === 'string' && data.gradeLevel ? { gradeLevel: data.gradeLevel } : {}),
    subjectId: String(data.subjectId ?? ''),
    subjectTitle: String(data.subjectTitle ?? ''),
    unitTitle: String(data.unitTitle ?? ''),
    lessonId: String(data.lessonId ?? ''),
    lessonTitle: String(data.lessonTitle ?? ''),
    issueScope: data.issueScope === 'exercise' ? 'exercise' : 'lesson',
    exerciseTitle: String(data.exerciseTitle ?? ''),
    exerciseNumber: String(data.exerciseNumber ?? ''),
    question: String(data.question ?? ''),
    status,
    parentReply: String(data.parentReply ?? ''),
    repliedAtMs: data.repliedAt ? timestampToMs(data.repliedAt, 0) : null,
    resolvedAtMs: data.resolvedAt ? timestampToMs(data.resolvedAt, 0) : null,
    ...(typeof data.resolvedByUid === 'string' && data.resolvedByUid
      ? { resolvedByUid: data.resolvedByUid }
      : {}),
    ...(data.resolvedByRole === 'parent' || data.resolvedByRole === 'student'
      ? { resolvedByRole: data.resolvedByRole }
      : {}),
    createdAtMs: timestampToMs(data.createdAt, Date.now()),
    updatedAtMs: timestampToMs(data.updatedAt, Date.now()),
  };
}

function mapNotificationDoc(data: Record<string, unknown>, id: string): NotificationRecord | null {
  const rawType = typeof data.type === 'string' ? data.type : '';
  if (
    rawType !== 'link_request' &&
    rawType !== 'link_approved' &&
    rawType !== 'link_rejected' &&
    rawType !== 'link_revoked' &&
    rawType !== 'lesson_needs_help' &&
    rawType !== 'help_request' &&
    rawType !== 'help_reply'
  ) {
    return null;
  }
  return {
    id: typeof data.notificationId === 'string' ? data.notificationId : id,
    userId: String(data.userId ?? ''),
    actorId: typeof data.actorUid === 'string' ? data.actorUid : null,
    type: rawType,
    title: String(data.title ?? ''),
    body: String(data.body ?? ''),
    relatedId: typeof data.relatedId === 'string' ? data.relatedId : null,
    isRead: data.isRead === true,
    createdAtMs: timestampToMs(data.createdAt, Date.now()),
  };
}

export async function createUserNotification(params: {
  targetUserId: string;
  actorUid: string;
  type: NotificationType;
  title: string;
  body: string;
  relatedId?: string;
}): Promise<void> {
  const notificationId = generateDocId('notif');
  const path = `users/${params.targetUserId}/notifications/${notificationId}`;
  try {
    await setDoc(doc(db, 'users', params.targetUserId, 'notifications', notificationId), {
      notificationId,
      userId: params.targetUserId,
      actorUid: params.actorUid,
      type: params.type,
      title: params.title.trim().slice(0, 140),
      body: params.body.trim().slice(0, 320),
      ...(params.relatedId ? { relatedId: params.relatedId.slice(0, 128) } : {}),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }
}

export async function upsertLessonHelpRequest(params: {
  linkId: string;
  studentUid: string;
  parentUid: string;
  progressId: string;
  stageId?: 'primary' | 'middle' | 'secondary';
  stageLabel?: string;
  gradeLevel?: string;
  subjectId: string;
  subjectTitle: string;
  unitTitle?: string;
  lessonId: string;
  lessonTitle: string;
  issueScope: 'lesson' | 'exercise';
  exerciseTitle?: string;
  exerciseNumber?: string;
  question: string;
}): Promise<{ requestId: string; notified: boolean }> {
  const cleanQuestion =
    params.question.trim().slice(0, 1500) ||
    'حدّد التلميذ هذا الدرس بأنه يحتاج إلى مساعدة.';
  const cleanExerciseTitle =
    params.issueScope === 'exercise' ? (params.exerciseTitle ?? '').trim().slice(0, 160) : '';
  const cleanExerciseNumber =
    params.issueScope === 'exercise' ? (params.exerciseNumber ?? '').trim().slice(0, 32) : '';
  const cleanStageLabel = params.stageLabel ? params.stageLabel.slice(0, 40) : undefined;
  const cleanGradeLevel = params.gradeLevel ? params.gradeLevel.slice(0, 60) : undefined;
  const cleanUnitTitle = (params.unitTitle ?? '').slice(0, 140);

  const deterministicId = `lesson_${params.progressId}`.slice(0, 128);
  const deterministicRef = doc(db, 'parentStudentLinks', params.linkId, 'helpRequests', deterministicId);

  let existingSnap;
  try {
    existingSnap = await getDoc(deterministicRef);
  } catch {
    existingSnap = null;
  }

  if (existingSnap && existingSnap.exists()) {
    const existingData = existingSnap.data() as Record<string, unknown>;
    if (existingData.status === 'open') {
      const path = `parentStudentLinks/${params.linkId}/helpRequests/${deterministicId}`;
      try {
        await updateDoc(deterministicRef, {
          ...(params.stageId ? { stageId: params.stageId } : {}),
          ...(cleanStageLabel ? { stageLabel: cleanStageLabel } : {}),
          ...(cleanGradeLevel ? { gradeLevel: cleanGradeLevel } : {}),
          unitTitle: cleanUnitTitle,
          issueScope: params.issueScope,
          exerciseTitle: cleanExerciseTitle,
          exerciseNumber: cleanExerciseNumber,
          question: cleanQuestion,
          updatedAt: serverTimestamp(),
        });
        return { requestId: deterministicId, notified: false };
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    }
  }

  const requestId =
    existingSnap && existingSnap.exists() ? generateDocId('help') : deterministicId;
  const path = `parentStudentLinks/${params.linkId}/helpRequests/${requestId}`;
  try {
    await setDoc(doc(db, 'parentStudentLinks', params.linkId, 'helpRequests', requestId), {
      requestId,
      linkId: params.linkId,
      studentUid: params.studentUid,
      parentUid: params.parentUid,
      ...(params.stageId ? { stageId: params.stageId } : {}),
      ...(cleanStageLabel ? { stageLabel: cleanStageLabel } : {}),
      ...(cleanGradeLevel ? { gradeLevel: cleanGradeLevel } : {}),
      subjectId: params.subjectId,
      subjectTitle: params.subjectTitle.slice(0, 80),
      unitTitle: cleanUnitTitle,
      lessonId: params.lessonId,
      lessonTitle: params.lessonTitle.slice(0, 140),
      issueScope: params.issueScope,
      exerciseTitle: cleanExerciseTitle,
      exerciseNumber: cleanExerciseNumber,
      question: cleanQuestion,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const gradeSummary = cleanGradeLevel ? ` (${cleanGradeLevel})` : '';
  const exerciseSuffix = cleanExerciseNumber ? ` — تمرين ${cleanExerciseNumber}` : '';
  void createUserNotification({
    targetUserId: params.parentUid,
    actorUid: params.studentUid,
    type: 'help_request',
    title: `طلب مساعدة: ${params.subjectTitle}${gradeSummary}`,
    body: `${params.lessonTitle}${exerciseSuffix}: ${cleanQuestion.slice(0, 120)}`,
    relatedId: requestId,
  }).catch(() => {});

  return { requestId, notified: true };
}

export async function createHelpRequest(params: {
  linkId: string;
  studentUid: string;
  parentUid: string;
  stageId?: 'primary' | 'middle' | 'secondary';
  stageLabel?: string;
  gradeLevel?: string;
  subjectId: string;
  subjectTitle: string;
  unitTitle?: string;
  lessonId: string;
  lessonTitle: string;
  issueScope: 'lesson' | 'exercise';
  exerciseTitle?: string;
  exerciseNumber?: string;
  question: string;
}): Promise<void> {
  const question = params.question.trim();
  if (!question) {
    throw new Error('يرجى كتابة السؤال أو توضيح الجزء الصعب.');
  }
  if (question.length > 1500) {
    throw new Error('السؤال طويل جداً (الحد الأقصى 1500 حرف).');
  }

  const requestId = generateDocId('help');
  const path = `parentStudentLinks/${params.linkId}/helpRequests/${requestId}`;
  try {
    await setDoc(doc(db, 'parentStudentLinks', params.linkId, 'helpRequests', requestId), {
      requestId,
      linkId: params.linkId,
      studentUid: params.studentUid,
      parentUid: params.parentUid,
      ...(params.stageId ? { stageId: params.stageId } : {}),
      ...(params.stageLabel ? { stageLabel: params.stageLabel.slice(0, 40) } : {}),
      ...(params.gradeLevel ? { gradeLevel: params.gradeLevel.slice(0, 60) } : {}),
      subjectId: params.subjectId,
      subjectTitle: params.subjectTitle.slice(0, 80),
      unitTitle: (params.unitTitle ?? '').slice(0, 140),
      lessonId: params.lessonId,
      lessonTitle: params.lessonTitle.slice(0, 140),
      issueScope: params.issueScope,
      exerciseTitle:
        params.issueScope === 'exercise' ? (params.exerciseTitle ?? '').trim().slice(0, 160) : '',
      exerciseNumber:
        params.issueScope === 'exercise' ? (params.exerciseNumber ?? '').trim().slice(0, 32) : '',
      question,
      status: 'open',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, path);
  }

  const gradeSummary = params.gradeLevel ? ` (${params.gradeLevel})` : '';
  void createUserNotification({
    targetUserId: params.parentUid,
    actorUid: params.studentUid,
    type: 'help_request',
    title: `مساعدة في الدرس: ${params.subjectTitle}${gradeSummary}`,
    body: `${params.lessonTitle}: ${question.slice(0, 140)}`,
    relatedId: requestId,
  }).catch(() => {});
}

export async function replyToHelpRequest(params: {
  linkId: string;
  requestId: string;
  parentUid: string;
  studentUid: string;
  subjectTitle: string;
  parentReply: string;
}): Promise<void> {
  const trimmed = params.parentReply.trim();
  if (!trimmed) {
    throw new Error('يرجى كتابة الرد أو التوضيح قبل الإرسال.');
  }
  if (trimmed.length > 2000) {
    throw new Error('الرد طويل جداً (الحد الأقصى 2000 حرف).');
  }

  const path = `parentStudentLinks/${params.linkId}/helpRequests/${params.requestId}`;
  try {
    await updateDoc(doc(db, 'parentStudentLinks', params.linkId, 'helpRequests', params.requestId), {
      parentReply: trimmed,
      status: 'answered',
      repliedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }

  void createUserNotification({
    targetUserId: params.studentUid,
    actorUid: params.parentUid,
    type: 'help_reply',
    title: `رد ولي الأمر على طلب المساعدة (${params.subjectTitle})`,
    body: trimmed.slice(0, 160),
    relatedId: params.requestId,
  }).catch(() => {});
}

export async function markHelpRequestResolved(params: {
  linkId: string;
  requestId: string;
  completedByUid: string;
  completedByRole: AccountRole;
}): Promise<void> {
  const path = `parentStudentLinks/${params.linkId}/helpRequests/${params.requestId}`;
  try {
    await updateDoc(doc(db, 'parentStudentLinks', params.linkId, 'helpRequests', params.requestId), {
      status: 'resolved',
      resolvedAt: serverTimestamp(),
      resolvedByUid: params.completedByUid,
      resolvedByRole: params.completedByRole,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export function subscribeHelpRequests(
  linkIds: string[],
  onData: (items: HelpRequestRecord[]) => void,
  onError?: (err: Error) => void,
): () => void {
  if (linkIds.length === 0) {
    onData([]);
    return () => {};
  }

  const byLink = new Map<string, HelpRequestRecord[]>();
  const emitMerged = () => {
    const merged: HelpRequestRecord[] = [];
    for (const list of byLink.values()) {
      merged.push(...list);
    }
    onData(sortHelpRequestsDesc(merged));
  };

  const unsubs = linkIds.map((linkId) => {
    const path = `parentStudentLinks/${linkId}/helpRequests`;
    const q = query(
      collection(db, 'parentStudentLinks', linkId, 'helpRequests'),
      where('status', 'in', [...ACTIVE_HELP_REQUEST_STATUSES]),
      limit(100),
    );
    return onSnapshot(
      q,
      (snap) => {
        byLink.set(
          linkId,
          filterActiveHelpRequests(
            snap.docs.map((d) => mapHelpDoc(d.data() as Record<string, unknown>, d.id)),
          ),
        );
        emitMerged();
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, path);
        } catch (wrapped) {
          if (onError) {
            onError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
          }
        }
      },
    );
  });

  return () => {
    for (const unsub of unsubs) {
      unsub();
    }
  };
}

export async function markNotificationRead(userId: string, notificationId: string): Promise<void> {
  const path = `users/${userId}/notifications/${notificationId}`;
  try {
    await updateDoc(doc(db, 'users', userId, 'notifications', notificationId), {
      isRead: true,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function markAllNotificationsRead(
  userId: string,
  notificationIds: string[],
): Promise<void> {
  if (notificationIds.length === 0) return;
  const batch = writeBatch(db);
  for (const id of notificationIds.slice(0, 40)) {
    batch.update(doc(db, 'users', userId, 'notifications', id), { isRead: true });
  }
  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `users/${userId}/notifications`);
  }
}

export function subscribeNotifications(
  userId: string,
  onData: (items: NotificationRecord[]) => void,
): () => void {
  const path = `users/${userId}/notifications`;
  const q = query(
    collection(db, 'users', userId, 'notifications'),
    orderBy('createdAt', 'desc'),
    limit(40),
  );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapNotificationDoc(d.data() as Record<string, unknown>, d.id))
        .filter((item): item is NotificationRecord => item !== null);
      onData(items);
    },
    (err) => {
      console.error('Notifications listener error:', path, err);
    },
  );
}
