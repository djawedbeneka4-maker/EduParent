import {
  deleteUser,
  EmailAuthProvider,
  reauthenticateWithCredential,
  reauthenticateWithPopup,
  sendEmailVerification,
  updatePassword,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, googleProvider } from '../firebase';
import {
  buildUserProfileBase,
  formatDeviceLabel,
  generateSessionId,
  sanitizeProfilePreferences,
  sortSessionsDesc,
  type SupportedAuthProvider,
} from '../utils/authRules';
import { findGradeOption } from '../utils/curriculumCatalog';
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import type { AccountRole } from '../utils/linkCodes';
import {
  getEffectivePlan,
  isPaidPlanId,
  isPlanId,
  type PaidPlanId,
  type PlanId,
  type SubscriptionStatus,
} from '../utils/subscriptionPlans';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role?: AccountRole;
  plan?: PlanId;
  requestedPlan?: PaidPlanId;
  subscriptionStatus?: SubscriptionStatus;
  approvedStudentCount?: number;
  lastCountLinkId?: string;
  gradeLevel?: string;
  sectionName?: string;
  activeLinkCodeHash?: string;
  activeLinkCodeExpiresAtMs?: number;
  nickname: string;
  bio: string;
  photoURL: string;
  providerId: SupportedAuthProvider;
  createdAtMs: number;
  lastLoginAtMs: number;
  updatedAtMs: number;
}

export interface SignInSession {
  sessionId: string;
  uid: string;
  providerId: SupportedAuthProvider;
  deviceLabel: string;
  createdAtMs: number;
}

export function timestampToMs(value: unknown, fallbackMs: number = Date.now()): number {
  if (value instanceof Timestamp) {
    return value.toMillis();
  }
  if (
    value &&
    typeof value === 'object' &&
    'toMillis' in value &&
    typeof (value as { toMillis: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    return value;
  }
  return fallbackMs;
}

function mapDocToProfile(data: Record<string, unknown>, uid: string): UserProfile {
  const now = Date.now();
  const providerId: SupportedAuthProvider =
    data.providerId === 'google.com' ? 'google.com' : 'password';
  const role: AccountRole | undefined =
    data.role === 'parent' || data.role === 'student' ? data.role : undefined;

  const plan: PlanId | undefined = isPlanId(data.plan) ? data.plan : undefined;
  const requestedPlan: PaidPlanId | undefined = isPaidPlanId(data.requestedPlan)
    ? data.requestedPlan
    : undefined;
  const subscriptionStatus: SubscriptionStatus | undefined =
    data.subscriptionStatus === 'active' ||
    data.subscriptionStatus === 'pending_payment' ||
    data.subscriptionStatus === 'inactive'
      ? data.subscriptionStatus
      : undefined;
  const approvedStudentCount =
    typeof data.approvedStudentCount === 'number' && Number.isInteger(data.approvedStudentCount)
      ? data.approvedStudentCount
      : undefined;
  const lastCountLinkId =
    typeof data.lastCountLinkId === 'string' && data.lastCountLinkId
      ? data.lastCountLinkId
      : undefined;

  return {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    email: typeof data.email === 'string' ? data.email : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : 'مستخدم',
    role,
    plan,
    requestedPlan,
    subscriptionStatus,
    approvedStudentCount,
    lastCountLinkId,
    gradeLevel: typeof data.gradeLevel === 'string' ? data.gradeLevel : undefined,
    sectionName: typeof data.sectionName === 'string' ? data.sectionName : undefined,
    activeLinkCodeHash:
      typeof data.activeLinkCodeHash === 'string' ? data.activeLinkCodeHash : undefined,
    activeLinkCodeExpiresAtMs: data.activeLinkCodeExpiresAt
      ? timestampToMs(data.activeLinkCodeExpiresAt, now)
      : undefined,
    nickname: typeof data.nickname === 'string' ? data.nickname : '',
    bio: typeof data.bio === 'string' ? data.bio : '',
    photoURL: typeof data.photoURL === 'string' ? data.photoURL : '',
    providerId,
    createdAtMs: timestampToMs(data.createdAt, now),
    lastLoginAtMs: timestampToMs(data.lastLoginAt, now),
    updatedAtMs: timestampToMs(data.updatedAt, now),
  };
}

export async function syncAuthenticatedUserAndSession(
  user: User,
  recordNewSession: boolean,
): Promise<UserProfile> {
  const providerIds = user.providerData.map((p) => p.providerId);
  const base = buildUserProfileBase({
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    emailVerified: user.emailVerified,
    providerIds,
  });

  const userPath = `users/${base.uid}`;
  const userRef = doc(db, 'users', base.uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, userPath);
  }

  const deviceLabel = formatDeviceLabel(
    typeof navigator !== 'undefined' ? navigator.userAgent : '',
  );

  if (!existingSnap.exists()) {
    const sessionId = generateSessionId();
    const sessionRef = doc(db, 'users', base.uid, 'sessions', sessionId);
    const batch = writeBatch(db);

    batch.set(userRef, {
      uid: base.uid,
      email: base.email,
      displayName: base.displayName,
      plan: 'free',
      subscriptionStatus: 'active',
      approvedStudentCount: 0,
      photoURL: base.photoURL ?? '',
      providerId: base.providerId,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(sessionRef, {
      sessionId,
      uid: base.uid,
      providerId: base.providerId,
      deviceLabel,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      const createdSnap = await getDoc(userRef);
      return mapDocToProfile((createdSnap.data() ?? {}) as Record<string, unknown>, base.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, userPath);
    }
  }

  const existingData = existingSnap.data() as Record<string, unknown>;

  if (recordNewSession) {
    const sessionId = generateSessionId();
    const sessionRef = doc(db, 'users', base.uid, 'sessions', sessionId);
    const batch = writeBatch(db);

    batch.update(userRef, {
      displayName: base.displayName,
      email: base.email,
      photoURL: base.photoURL ?? (typeof existingData.photoURL === 'string' ? existingData.photoURL : ''),
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(sessionRef, {
      sessionId,
      uid: base.uid,
      providerId: base.providerId,
      deviceLabel,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      const refreshedSnap = await getDoc(userRef);
      return mapDocToProfile((refreshedSnap.data() ?? existingData) as Record<string, unknown>, base.uid);
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, userPath);
    }
  }

  return mapDocToProfile(existingData, base.uid);
}

export async function updateUserPreferences(
  uid: string,
  input: { nickname: string; bio: string },
): Promise<{ nickname: string; bio: string }> {
  const validation = sanitizeProfilePreferences(input);
  if (!validation.valid) {
    const firstError = validation.errors.nickname || validation.errors.bio || 'بيانات غير صالحة.';
    throw new Error(firstError);
  }

  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    await updateDoc(userRef, {
      nickname: validation.data.nickname,
      bio: validation.data.bio,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }

  return validation.data;
}

export async function updateUserGradeLevel(uid: string, gradeLevel: string): Promise<string> {
  const validGrade = findGradeOption(gradeLevel).gradeLevel;
  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    await updateDoc(userRef, {
      gradeLevel: validGrade,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }

  return validGrade;
}

export async function recordPlanSelection(
  uid: string,
  selectedPlan: PlanId,
  currentProfile?: Pick<UserProfile, 'plan' | 'subscriptionStatus' | 'approvedStudentCount'>,
): Promise<{ plan: PlanId; requestedPlan?: PaidPlanId; subscriptionStatus: SubscriptionStatus }> {
  const effective = getEffectivePlan(currentProfile);
  if (effective === selectedPlan && currentProfile?.subscriptionStatus === 'active') {
    return {
      plan: effective,
      subscriptionStatus: 'active',
    };
  }

  const approvedCount = currentProfile?.approvedStudentCount ?? 0;
  if (selectedPlan !== 'premium' && approvedCount > 1) {
    throw new Error(
      'لا يمكن التبديل إلى هذه الخطة أثناء وجود أكثر من تلميذ واحد مرتبط بحسابك.',
    );
  }

  const userPath = `users/${uid}`;
  const userRef = doc(db, 'users', uid);

  try {
    await updateDoc(userRef, {
      plan: selectedPlan,
      subscriptionStatus: 'active',
      requestedPlan: deleteField(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, userPath);
  }

  return {
    plan: selectedPlan,
    subscriptionStatus: 'active',
  };
}

export async function fetchSignInSessions(uid: string): Promise<SignInSession[]> {
  const sessionsPath = `users/${uid}/sessions`;
  const q = query(
    collection(db, 'users', uid, 'sessions'),
    orderBy('createdAt', 'desc'),
    limit(25),
  );

  try {
    const snap = await getDocs(q);
    const items: SignInSession[] = snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      const providerId: SupportedAuthProvider =
        data.providerId === 'google.com' ? 'google.com' : 'password';

      return {
        sessionId: typeof data.sessionId === 'string' ? data.sessionId : d.id,
        uid: typeof data.uid === 'string' ? data.uid : uid,
        providerId,
        deviceLabel: typeof data.deviceLabel === 'string' ? data.deviceLabel : 'متصفح ويب',
        createdAtMs: timestampToMs(data.createdAt, Date.now()),
      };
    });

    return sortSessionsDesc(items);
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, sessionsPath);
  }
}

export async function deleteSignInSession(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

async function deleteCollectionDocsInBatches(pathSegments: [string, ...string[]]): Promise<void> {
  const [first, ...rest] = pathSegments;
  const colRef = collection(db, first, ...rest);
  while (true) {
    const snap = await getDocs(query(colRef, limit(40)));
    if (snap.empty) break;
    const batch = writeBatch(db);
    snap.docs.forEach((d) => batch.delete(d.ref));
    await batch.commit();
    if (snap.size < 40) break;
  }
}

export async function resendVerificationEmailForUser(user: User): Promise<void> {
  await sendEmailVerification(user);
}

export async function changePasswordForUser(params: {
  user: User;
  currentPassword: string;
  newPassword: string;
}): Promise<void> {
  const { user, currentPassword, newPassword } = params;
  if (!user.email) {
    throw new Error('لا يوجد بريد إلكتروني مرتبط بهذا الحساب.');
  }
  const credential = EmailAuthProvider.credential(user.email, currentPassword);
  await reauthenticateWithCredential(user, credential);
  await updatePassword(user, newPassword);
}

const DELETED_DISPLAY_NAME = 'حساب محذوف';
const DELETED_STUDENT_EMAIL = 'deleted@eduparent.local';

function extractFirebaseErrorCode(err: unknown): string {
  if (err && typeof err === 'object' && 'code' in err && typeof err.code === 'string') {
    return err.code;
  }
  return '';
}

export async function deleteUserAccountAndData(params: {
  user: User;
  profile?: Pick<UserProfile, 'role' | 'activeLinkCodeHash' | 'approvedStudentCount'> | null;
  currentPassword?: string;
}): Promise<void> {
  const { user, profile, currentPassword } = params;
  const uid = user.uid;

  // 1) Re-authenticate BEFORE deleting or modifying any Firestore document.
  const providerIds = user.providerData.map((p) => p.providerId);
  if (providerIds.includes('password')) {
    if (!currentPassword || currentPassword.trim().length === 0) {
      throw new Error('أدخل كلمة المرور الحالية لإعادة تأكيد هويتك قبل حذف الحساب.');
    }
    if (!user.email) {
      throw new Error('لا يوجد بريد إلكتروني مرتبط بهذا الحساب.');
    }
    const credential = EmailAuthProvider.credential(user.email, currentPassword);
    await reauthenticateWithCredential(user, credential);
  } else if (providerIds.includes('google.com')) {
    await reauthenticateWithPopup(user, googleProvider);
  }

  // 2) Resolve current user role & active link code from profile (or Firestore fallback).
  const userRef = doc(db, 'users', uid);
  let role = profile?.role;
  let activeLinkCodeHash = profile?.activeLinkCodeHash;
  let runningApprovedCount =
    typeof profile?.approvedStudentCount === 'number' &&
    Number.isInteger(profile.approvedStudentCount) &&
    profile.approvedStudentCount >= 0
      ? profile.approvedStudentCount
      : 0;

  const userSnap = await getDoc(userRef);
  if (userSnap.exists()) {
    const userData = userSnap.data() as Record<string, unknown>;
    if (userData.role === 'parent' || userData.role === 'student') {
      role = userData.role;
    }
    if (typeof userData.activeLinkCodeHash === 'string' && userData.activeLinkCodeHash.length === 64) {
      activeLinkCodeHash = userData.activeLinkCodeHash;
    }
    if (
      typeof userData.approvedStudentCount === 'number' &&
      Number.isInteger(userData.approvedStudentCount) &&
      userData.approvedStudentCount >= 0
    ) {
      runningApprovedCount = userData.approvedStudentCount;
    }
  }

  // 3) Clean up role-specific shared collections safely without touching other users' data
  //    and without touching legacy /parentStudentLinks/{linkId}/messages archives.
  if (role === 'parent') {
    if (activeLinkCodeHash && /^[a-f0-9]{64}$/.test(activeLinkCodeHash)) {
      const codeRef = doc(db, 'linkCodes', activeLinkCodeHash);
      try {
        await deleteDoc(codeRef);
      } catch (err) {
        const code = extractFirebaseErrorCode(err);
        if (code !== 'not-found') {
          handleFirestoreError(err, OperationType.DELETE, `linkCodes/${activeLinkCodeHash}`);
        }
      }
    }

    const linksSnap = await getDocs(
      query(collection(db, 'parentStudentLinks'), where('parentUid', '==', uid), limit(100)),
    );
    for (const linkDoc of linksSnap.docs) {
      const data = linkDoc.data() as Record<string, unknown>;
      const status = typeof data.status === 'string' ? data.status : '';
      const linkPath = `parentStudentLinks/${linkDoc.id}`;
      try {
        if (status === 'approved') {
          const nextCount = runningApprovedCount > 0 ? runningApprovedCount - 1 : 0;
          const batch = writeBatch(db);
          batch.update(linkDoc.ref, {
            status: 'revoked',
            approvedCountDecremented: true,
            parentName: DELETED_DISPLAY_NAME,
            updatedAt: serverTimestamp(),
          });
          batch.update(userRef, {
            approvedStudentCount: nextCount,
            lastCountLinkId: linkDoc.id,
            updatedAt: serverTimestamp(),
          });
          await batch.commit();
          runningApprovedCount = nextCount;
        } else if (status === 'pending') {
          await updateDoc(linkDoc.ref, {
            status: 'rejected',
            parentName: DELETED_DISPLAY_NAME,
            updatedAt: serverTimestamp(),
          });
        } else if (status === 'rejected' || status === 'revoked') {
          if (data.parentName !== DELETED_DISPLAY_NAME) {
            await updateDoc(linkDoc.ref, {
              parentName: DELETED_DISPLAY_NAME,
              updatedAt: serverTimestamp(),
            });
          }
        }
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, linkPath);
      }
    }
  } else if (role === 'student') {
    const linksSnap = await getDocs(
      query(collection(db, 'parentStudentLinks'), where('studentUid', '==', uid), limit(100)),
    );
    for (const linkDoc of linksSnap.docs) {
      const data = linkDoc.data() as Record<string, unknown>;
      const status = typeof data.status === 'string' ? data.status : '';
      const linkPath = `parentStudentLinks/${linkDoc.id}`;

      if (status === 'approved') {
        // Delete student's own help requests FIRST while link is still approved.
        await deleteCollectionDocsInBatches(['parentStudentLinks', linkDoc.id, 'helpRequests']);
        // Revoke & anonymize link while preserving approvedCountDecremented: false
        // so the parent's approvedStudentCount reconciles accurately on next load.
        try {
          await updateDoc(linkDoc.ref, {
            status: 'revoked',
            approvedCountDecremented: false,
            studentName: DELETED_DISPLAY_NAME,
            studentEmail: DELETED_STUDENT_EMAIL,
            studentGradeLevel: '',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, linkPath);
        }
      } else if (status === 'revoked' && data.approvedCountDecremented === false) {
        // Pending counter decrement for parent: anonymize PII without deleting the link.
        try {
          await updateDoc(linkDoc.ref, {
            studentName: DELETED_DISPLAY_NAME,
            studentEmail: DELETED_STUDENT_EMAIL,
            studentGradeLevel: '',
            updatedAt: serverTimestamp(),
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, linkPath);
        }
      } else if (status === 'pending' || status === 'rejected' || status === 'revoked') {
        try {
          await deleteDoc(linkDoc.ref);
        } catch (err) {
          handleFirestoreError(err, OperationType.DELETE, linkPath);
        }
      }
    }
  }

  // 4) Delete all owner-scoped subcollections (fail loudly rather than swallowing errors).
  const subcollections = ['sessions', 'lessonProgress', 'notifications', 'meta'] as const;
  for (const sub of subcollections) {
    try {
      await deleteCollectionDocsInBatches(['users', uid, sub]);
    } catch (err) {
      handleFirestoreError(err, OperationType.DELETE, `users/${uid}/${sub}`);
    }
  }

  // 5) Delete owner profile document, then Firebase Auth user.
  try {
    await deleteDoc(userRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `users/${uid}`);
  }

  await deleteUser(user);
}

export function subscribeUserProfile(
  uid: string,
  onProfile: (profile: UserProfile) => void,
): () => void {
  const userRef = doc(db, 'users', uid);
  return onSnapshot(
    userRef,
    (snap) => {
      if (!snap.exists()) return;
      onProfile(mapDocToProfile((snap.data() ?? {}) as Record<string, unknown>, uid));
    },
    (err) => {
      console.error('User profile listener error:', err);
    },
  );
}
