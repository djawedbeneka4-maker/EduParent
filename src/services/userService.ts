import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db } from '../firebase';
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

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role?: AccountRole;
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

  return {
    uid: typeof data.uid === 'string' ? data.uid : uid,
    email: typeof data.email === 'string' ? data.email : '',
    displayName: typeof data.displayName === 'string' ? data.displayName : 'مستخدم',
    role,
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

export async function touchUserSessionNote(uid: string, sessionId: string): Promise<void> {
  const ref = doc(db, 'users', uid, 'sessions', sessionId);
  await setDoc(ref, {}, { merge: true });
}
