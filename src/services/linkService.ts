import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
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
import { findGradeOption } from '../utils/curriculumCatalog';
import { timestampToMs, updateUserGradeLevel, type UserProfile } from './userService';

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
  codeHashUsed: string;
  status: LinkStatus;
  createdAtMs: number;
  updatedAtMs: number;
}

export async function issueParentLinkCode(
  profile: UserProfile,
): Promise<GeneratedLinkCodeResult> {
  const plaintextCode = generatePlaintextLinkCode();
  const codeHash = await hashLinkCode(plaintextCode);
  const expiresAtMs = Date.now() + LINK_CODE_TTL_MS;
  const expiresTimestamp = Timestamp.fromMillis(expiresAtMs);

  const batch = writeBatch(db);

  if (profile.activeLinkCodeHash && profile.activeLinkCodeHash !== codeHash) {
    const oldCodeRef = doc(db, 'linkCodes', profile.activeLinkCodeHash);
    try {
      const oldSnap = await getDoc(oldCodeRef);
      if (oldSnap.exists() && oldSnap.data()?.active === true) {
        batch.update(oldCodeRef, { active: false });
      }
    } catch {
      // Ignore if previous code doc was already removed
    }
  }

  const newCodeRef = doc(db, 'linkCodes', codeHash);
  batch.set(newCodeRef, {
    codeHash,
    parentUid: profile.uid,
    parentName: profile.nickname || profile.displayName,
    active: true,
    createdAt: serverTimestamp(),
    expiresAt: expiresTimestamp,
  });

  const userRef = doc(db, 'users', profile.uid);
  batch.update(userRef, {
    role: 'parent',
    activeLinkCodeHash: codeHash,
    activeLinkCodeExpiresAt: expiresTimestamp,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `linkCodes/${codeHash}`);
  }

  return {
    plaintextCode,
    codeHash,
    expiresAtMs,
  };
}

export async function saveStudentRoleOnly(uid: string, gradeLevel?: string): Promise<void> {
  const userPath = `users/${uid}`;
  const validGrade = gradeLevel ? findGradeOption(gradeLevel).gradeLevel : undefined;
  try {
    await updateDoc(doc(db, 'users', uid), {
      role: 'student',
      ...(validGrade ? { gradeLevel: validGrade } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function submitStudentLinkWithCode(
  studentProfile: UserProfile,
  rawParentCode: string,
  ensureStudentRole: boolean,
  gradeLevel?: string,
): Promise<ParentStudentLink> {
  const codeHash = await hashLinkCode(rawParentCode);
  const codePath = `linkCodes/${codeHash}`;

  let codeSnap;
  try {
    codeSnap = await getDoc(doc(db, 'linkCodes', codeHash));
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, codePath);
  }

  if (!codeSnap.exists()) {
    throw new Error('رمز ولي الأمر غير صحيح أو غير موجود. تأكد من كتابة الرمز بدقة.');
  }

  const codeData = codeSnap.data() as Record<string, unknown>;
  const parentUid = typeof codeData.parentUid === 'string' ? codeData.parentUid : '';
  const parentName = typeof codeData.parentName === 'string' ? codeData.parentName : 'ولي أمر';
  const active = codeData.active === true;
  const expiresAtMs = timestampToMs(codeData.expiresAt, 0);

  if (!active || isLinkCodeExpired(expiresAtMs)) {
    throw new Error('انتهت صلاحية هذا الرمز أو تم استبداله برمز جديد. اطلب من ولي أمرك رمزاً جديداً.');
  }

  if (parentUid === studentProfile.uid) {
    throw new Error('لا يمكنك ربط حسابك بنفسك كولي أمر.');
  }

  if (ensureStudentRole && !studentProfile.role) {
    await saveStudentRoleOnly(studentProfile.uid, gradeLevel);
  } else if (ensureStudentRole && gradeLevel) {
    const validGrade = findGradeOption(gradeLevel).gradeLevel;
    if (studentProfile.gradeLevel !== validGrade) {
      await updateUserGradeLevel(studentProfile.uid, validGrade);
    }
  }

  const linkId = buildDeterministicLinkId(parentUid, studentProfile.uid);
  const linkPath = `parentStudentLinks/${linkId}`;
  const linkRef = doc(db, 'parentStudentLinks', linkId);

  let existingSnap;
  try {
    existingSnap = await getDoc(linkRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, linkPath);
  }

  if (existingSnap.exists()) {
    const prevStatus = existingSnap.data()?.status;
    if (prevStatus === 'approved') {
      throw new Error('حسابك مرتبط بالفعل بولي الأمر هذا.');
    }
    if (prevStatus === 'pending') {
      throw new Error('لقد أرسلت طلب ربط لهذا الحساب بالفعل وهو بانتظار موافقة ولي الأمر.');
    }
    // Remove previously rejected or revoked link before submitting fresh request
    try {
      await deleteDoc(linkRef);
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, linkPath);
    }
  }

  const now = Date.now();
  try {
    await setDoc(linkRef, {
      linkId,
      parentUid,
      parentName,
      studentUid: studentProfile.uid,
      studentName: studentProfile.nickname || studentProfile.displayName,
      studentEmail: studentProfile.email,
      codeHashUsed: codeHash,
      status: 'pending',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, linkPath);
  }

  return {
    linkId,
    parentUid,
    parentName,
    studentUid: studentProfile.uid,
    studentName: studentProfile.nickname || studentProfile.displayName,
    studentEmail: studentProfile.email,
    codeHashUsed: codeHash,
    status: 'pending',
    createdAtMs: now,
    updatedAtMs: now,
  };
}

export async function fetchParentStudentLinks(
  uid: string,
  role: AccountRole,
): Promise<ParentStudentLink[]> {
  const path = 'parentStudentLinks';
  const filterField = role === 'parent' ? 'parentUid' : 'studentUid';

  try {
    const q = query(collection(db, path), where(filterField, '==', uid), limit(30));
    const snap = await getDocs(q);
    const links: ParentStudentLink[] = snap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const status: LinkStatus =
        data.status === 'approved' || data.status === 'rejected' || data.status === 'revoked'
          ? data.status
          : 'pending';

      return {
        linkId: typeof data.linkId === 'string' ? data.linkId : docSnap.id,
        parentUid: typeof data.parentUid === 'string' ? data.parentUid : '',
        parentName: typeof data.parentName === 'string' ? data.parentName : 'ولي أمر',
        studentUid: typeof data.studentUid === 'string' ? data.studentUid : '',
        studentName: typeof data.studentName === 'string' ? data.studentName : 'تلميذ',
        studentEmail: typeof data.studentEmail === 'string' ? data.studentEmail : '',
        codeHashUsed: typeof data.codeHashUsed === 'string' ? data.codeHashUsed : '',
        status,
        createdAtMs: timestampToMs(data.createdAt, Date.now()),
        updatedAtMs: timestampToMs(data.updatedAt, Date.now()),
      };
    });

    return links.sort((a, b) => b.createdAtMs - a.createdAtMs);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateLinkStatus(
  linkId: string,
  nextStatus: 'approved' | 'rejected' | 'revoked',
): Promise<void> {
  const path = `parentStudentLinks/${linkId}`;
  try {
    await updateDoc(doc(db, 'parentStudentLinks', linkId), {
      status: nextStatus,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}
