import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase';
import { findGradeOption } from '../utils/curriculumCatalog';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import {
  buildDeterministicLinkId,
  generatePlaintextLinkCode,
  hashLinkCode,
  isLinkCodeExpired,
  LINK_CODE_TTL_MS,
  type AccountRole,
  type LinkStatus,
} from '../utils/linkCodes';
import { createUserNotification } from './communicationService';
import { timestampToMs, type UserProfile } from './userService';

export interface GeneratedLinkCodeResult {
  plaintextCode: string;
  codeHash: string;
  expiresAtMs: number;
}

export interface ParentStudentLink {
  linkId: string;
  parentUid: string;
  parentName: string;
  studentUid: string;
  studentName: string;
  studentEmail: string;
  studentGradeLevel?: string;
  codeHashUsed: string;
  status: LinkStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

function mapDocToLink(data: Record<string, unknown>, id: string): ParentStudentLink {
  const rawStatus = data.status;
  const status: LinkStatus =
    rawStatus === 'approved' || rawStatus === 'rejected' || rawStatus === 'revoked'
      ? rawStatus
      : 'pending';
  const studentGradeLevel =
    typeof data.studentGradeLevel === 'string' && data.studentGradeLevel.trim()
      ? data.studentGradeLevel.trim()
      : undefined;

  return {
    linkId: typeof data.linkId === 'string' ? data.linkId : id,
    parentUid: typeof data.parentUid === 'string' ? data.parentUid : '',
    parentName: typeof data.parentName === 'string' ? data.parentName : 'ولي أمر',
    studentUid: typeof data.studentUid === 'string' ? data.studentUid : '',
    studentName: typeof data.studentName === 'string' ? data.studentName : 'تلميذ',
    studentEmail: typeof data.studentEmail === 'string' ? data.studentEmail : '',
    ...(studentGradeLevel ? { studentGradeLevel } : {}),
    codeHashUsed: typeof data.codeHashUsed === 'string' ? data.codeHashUsed : '',
    status,
    createdAtMs: timestampToMs(data.createdAt, Date.now()),
    updatedAtMs: timestampToMs(data.updatedAt, Date.now()),
  };
}

export async function issueParentLinkCode(profile: UserProfile): Promise<GeneratedLinkCodeResult> {
  if (profile.role === 'student') {
    throw new Error('حساب التلميذ لا يمكنه إصدار رمز ولي أمر.');
  }

  const plaintextCode = generatePlaintextLinkCode();
  const codeHash = await hashLinkCode(plaintextCode);
  const expiresAtMs = Date.now() + LINK_CODE_TTL_MS;
  const expiresTimestamp = Timestamp.fromMillis(expiresAtMs);
  const parentName = (profile.nickname || profile.displayName || 'ولي أمر').trim().slice(0, 100);

  if (profile.activeLinkCodeHash && profile.activeLinkCodeHash !== codeHash) {
    try {
      await updateDoc(doc(db, 'linkCodes', profile.activeLinkCodeHash), {
        active: false,
      });
    } catch {
      // Ignore if previous code no longer exists
    }
  }

  const codePath = `linkCodes/${codeHash}`;
  try {
    await setDoc(doc(db, 'linkCodes', codeHash), {
      codeHash,
      parentUid: profile.uid,
      parentName,
      active: true,
      createdAt: serverTimestamp(),
      expiresAt: expiresTimestamp,
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, codePath);
  }

  const userPath = `users/${profile.uid}`;
  try {
    await updateDoc(doc(db, 'users', profile.uid), {
      ...(!profile.role ? { role: 'parent' } : {}),
      activeLinkCodeHash: codeHash,
      activeLinkCodeExpiresAt: expiresTimestamp,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }

  return {
    plaintextCode,
    codeHash,
    expiresAtMs,
  };
}

export async function saveStudentRoleOnly(uid: string, gradeLevel?: string): Promise<void> {
  const validGrade = gradeLevel ? findGradeOption(gradeLevel).gradeLevel : undefined;
  const userPath = `users/${uid}`;

  try {
    await updateDoc(doc(db, 'users', uid), {
      role: 'student',
      ...(validGrade ? { gradeLevel: validGrade } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }
}

export async function submitStudentLinkWithCode(
  studentProfile: UserProfile,
  rawParentCode: string,
  ensureStudentRole: boolean,
  gradeLevel?: string,
): Promise<ParentStudentLink> {
  if (studentProfile.role === 'parent') {
    throw new Error('حساب ولي الأمر لا يمكنه إرسال طلب ربط بصفته تلميذاً.');
  }

  const codeHash = await hashLinkCode(rawParentCode);
  const codePath = `linkCodes/${codeHash}`;

  let codeSnap;
  try {
    codeSnap = await getDoc(doc(db, 'linkCodes', codeHash));
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, codePath);
  }

  if (!codeSnap.exists()) {
    throw new Error('رمز ولي الأمر غير صحيح أو غير موجود. تأكد من كتابة الرمز بدقة.');
  }

  const codeData = codeSnap.data() as Record<string, unknown>;
  const expiresAtMs = timestampToMs(codeData.expiresAt, 0);
  if (codeData.active !== true || isLinkCodeExpired(expiresAtMs)) {
    throw new Error('انتهت صلاحية هذا الرمز أو تم استبداله برمز جديد. اطلب من ولي أمرك رمزاً جديداً.');
  }

  const parentUid = typeof codeData.parentUid === 'string' ? codeData.parentUid : '';
  const parentName =
    typeof codeData.parentName === 'string' && codeData.parentName.trim()
      ? codeData.parentName.trim()
      : 'ولي أمر';

  if (!parentUid || parentUid === studentProfile.uid) {
    throw new Error('لا يمكنك ربط حسابك بنفسك كولي أمر.');
  }

  const validGrade = gradeLevel ? findGradeOption(gradeLevel).gradeLevel : undefined;
  if (ensureStudentRole && !studentProfile.role) {
    await saveStudentRoleOnly(studentProfile.uid, validGrade);
  } else if (ensureStudentRole && validGrade && studentProfile.gradeLevel !== validGrade) {
    await updateDoc(doc(db, 'users', studentProfile.uid), {
      gradeLevel: validGrade,
      updatedAt: serverTimestamp(),
    });
  }

  const linkId = buildDeterministicLinkId(parentUid, studentProfile.uid);
  const linkRef = doc(db, 'parentStudentLinks', linkId);
  const linkPath = `parentStudentLinks/${linkId}`;

  let existingLink: ParentStudentLink | undefined;
  try {
    const existingLinks = await fetchParentStudentLinks(studentProfile.uid, 'student');
    existingLink = existingLinks.find((item) => item.linkId === linkId);
  } catch {
    existingLink = undefined;
  }

  if (existingLink) {
    if (existingLink.status === 'approved') {
      throw new Error('حسابك مرتبط بالفعل بولي الأمر هذا.');
    }
    if (existingLink.status === 'pending') {
      throw new Error('لقد أرسلت طلب ربط لهذا الحساب بالفعل وهو بانتظار موافقة ولي الأمر.');
    }
    try {
      await deleteDoc(linkRef);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, linkPath);
    }
  }

  const studentName = (studentProfile.nickname || studentProfile.displayName || 'تلميذ')
    .trim()
    .slice(0, 100);

  const resolvedStudentGrade = findGradeOption(validGrade ?? studentProfile.gradeLevel).gradeLevel;

  try {
    await setDoc(linkRef, {
      linkId,
      parentUid,
      parentName,
      studentUid: studentProfile.uid,
      studentName,
      studentEmail: studentProfile.email,
      studentGradeLevel: resolvedStudentGrade,
      codeHashUsed: codeHash,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, linkPath);
  }

  void createUserNotification({
    targetUserId: parentUid,
    actorUid: studentProfile.uid,
    type: 'link_request',
    title: 'طلب ربط جديد من تلميذ',
    body: `أرسل ${studentName} طلب ربط لمتابعة دروسه.`,
    relatedId: linkId,
  }).catch(() => {});

  const createdSnap = await getDoc(linkRef);
  return mapDocToLink((createdSnap.data() ?? {}) as Record<string, unknown>, linkId);
}

export async function fetchParentStudentLinks(
  uid: string,
  role: AccountRole,
): Promise<ParentStudentLink[]> {
  const field = role === 'parent' ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'parentStudentLinks'),
    where(field, '==', uid),
    limit(30),
  );

  try {
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => mapDocToLink(d.data() as Record<string, unknown>, d.id))
      .sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'parentStudentLinks');
  }
}

export async function updateLinkStatus(
  linkId: string,
  nextStatus: 'approved' | 'rejected' | 'revoked',
): Promise<void> {
  const linkPath = `parentStudentLinks/${linkId}`;
  const linkRef = doc(db, 'parentStudentLinks', linkId);

  let currentSnap;
  try {
    currentSnap = await getDoc(linkRef);
    await updateDoc(linkRef, {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, linkPath);
  }

  if (currentSnap && currentSnap.exists()) {
    const data = currentSnap.data() as Record<string, unknown>;
    const parentUid = typeof data.parentUid === 'string' ? data.parentUid : '';
    const studentUid = typeof data.studentUid === 'string' ? data.studentUid : '';
    const parentName = typeof data.parentName === 'string' ? data.parentName : 'ولي أمر';
    if (parentUid && studentUid) {
      const notifType =
        nextStatus === 'approved'
          ? 'link_approved'
          : nextStatus === 'rejected'
            ? 'link_rejected'
            : 'link_revoked';
      const notifTitle =
        nextStatus === 'approved'
          ? 'تمت الموافقة على الربط العائلي'
          : nextStatus === 'rejected'
            ? 'تم رفض طلب الربط'
            : 'تم إلغاء الربط العائلي';
      const notifBody =
        nextStatus === 'approved'
          ? `وافق ${parentName} على ربط الحسابين بنجاح.`
          : nextStatus === 'rejected'
            ? `لم يوافق ${parentName} على طلب الربط.`
            : `أنهى ${parentName} الارتباط الحالي.`;

      void createUserNotification({
        targetUserId: studentUid,
        actorUid: parentUid,
        type: notifType,
        title: notifTitle,
        body: notifBody,
        relatedId: linkId,
      }).catch(() => {});
    }
  }
}

export function subscribeParentStudentLinks(
  uid: string,
  role: AccountRole,
  onLinks: (links: ParentStudentLink[]) => void,
): () => void {
  const field = role === 'parent' ? 'parentUid' : 'studentUid';
  const q = query(
    collection(db, 'parentStudentLinks'),
    where(field, '==', uid),
    limit(30),
  );

  return onSnapshot(
    q,
    (snap) => {
      const items = snap.docs
        .map((d) => mapDocToLink(d.data() as Record<string, unknown>, d.id))
        .sort((a, b) => b.createdAtMs - a.createdAtMs);
      onLinks(items);
    },
    (err) => {
      console.error('Parent-student links listener error:', err);
    },
  );
}

export async function syncStudentGradeLevelToLinks(
  studentUid: string,
  gradeLevel: string,
): Promise<void> {
  const validGrade = findGradeOption(gradeLevel).gradeLevel;
  try {
    const snap = await getDocs(
      query(
        collection(db, 'parentStudentLinks'),
        where('studentUid', '==', studentUid),
        limit(30),
      ),
    );
    await Promise.all(
      snap.docs
        .filter((d) => {
          const status = d.data().status;
          return status === 'pending' || status === 'approved';
        })
        .map((d) =>
          updateDoc(d.ref, {
            studentGradeLevel: validGrade,
            updatedAt: serverTimestamp(),
          }),
        ),
    );
  } catch {
    // Non-critical grade sync across links
  }
}
