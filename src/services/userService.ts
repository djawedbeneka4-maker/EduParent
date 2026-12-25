import type { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  Timestamp,
  updateDoc,
  where,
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
import { handleFirestoreError, OperationType } from '../utils/firestoreError';
import { findGradeOption } from '../utils/curriculumCatalog';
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
    typeof (value as { toMillis?: unknown }).toMillis === 'function'
  ) {
    return (value as { toMillis: () => number }).toMillis();
  }
  return fallbackMs;
}

function mapDocToProfile(data: Record<string, unknown>, uid: string): UserProfile {
  const now = Date.now();
  const providerId: SupportedAuthProvider =
    data.providerId === 'password' ? 'password' : 'google.com';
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

async function resolveCurrentTokenProvider(
  user: User,
  fallback: SupportedAuthProvider,
): Promise<SupportedAuthProvider> {
  try {
    const tokenResult = await user.getIdTokenResult();
    if (tokenResult.signInProvider === 'password' || tokenResult.signInProvider === 'google.com') {
      return tokenResult.signInProvider;
    }
  } catch {
    // Fallback to provider derived from providerData
  }
  return fallback;
}

export async function syncAuthenticatedUserAndSession(
  user: User,
  recordNewSession: boolean,
): Promise<UserProfile> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);

  const base = buildUserProfileBase({
    uid: user.uid,
    email: user.email,
    displayName: user.displayName,
    photoURL: user.photoURL,
    emailVerified: user.emailVerified,
    providerIds: user.providerData.map((p) => p.providerId),
  });

  const activeProvider = await resolveCurrentTokenProvider(user, base.providerId);

  let existingSnap;
  try {
    existingSnap = await getDoc(userRef);
  } catch (firstError) {
    const msg = firstError instanceof Error ? firstError.message.toLowerCase() : '';
    if (msg.includes('client is offline') || msg.includes('unavailable')) {
      await new Promise((resolve) => setTimeout(resolve, 600));
      try {
        existingSnap = await getDoc(userRef);
      } catch (retryError) {
        handleFirestoreError(retryError, OperationType.GET, userPath);
      }
    } else {
      handleFirestoreError(firstError, OperationType.GET, userPath);
    }
  }

  if (!existingSnap.exists()) {
    const batch = writeBatch(db);
    const sessionId = generateSessionId();
    const sessionRef = doc(db, 'users', user.uid, 'sessions', sessionId);
    const deviceLabel = formatDeviceLabel(typeof navigator !== 'undefined' ? navigator.userAgent : '');

    const profilePayload: Record<string, unknown> = {
      uid: base.uid,
      email: base.email,
      displayName: base.displayName,
      providerId: activeProvider,
      createdAt: serverTimestamp(),
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (base.photoURL) {
      profilePayload.photoURL = base.photoURL;
    }

    batch.set(userRef, profilePayload);
    batch.set(sessionRef, {
      sessionId,
      uid: base.uid,
      providerId: activeProvider,
      deviceLabel,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      const freshSnap = await getDoc(userRef);
      if (freshSnap.exists()) {
        return mapDocToProfile(freshSnap.data() as Record<string, unknown>, user.uid);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }

    return mapDocToProfile(profilePayload, user.uid);
  }

  if (recordNewSession) {
    const batch = writeBatch(db);
    const sessionId = generateSessionId();
    const sessionRef = doc(db, 'users', user.uid, 'sessions', sessionId);
    const deviceLabel = formatDeviceLabel(typeof navigator !== 'undefined' ? navigator.userAgent : '');

    const updatePayload: Record<string, unknown> = {
      displayName: base.displayName,
      email: base.email,
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    if (base.photoURL) {
      updatePayload.photoURL = base.photoURL;
    }

    batch.update(userRef, updatePayload);
    batch.set(sessionRef, {
      sessionId,
      uid: base.uid,
      providerId: activeProvider,
      deviceLabel,
      createdAt: serverTimestamp(),
    });

    try {
      await batch.commit();
      const updatedSnap = await getDoc(userRef);
      if (updatedSnap.exists()) {
        return mapDocToProfile(updatedSnap.data() as Record<string, unknown>, user.uid);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, userPath);
    }
  }

  return mapDocToProfile(existingSnap.data() as Record<string, unknown>, user.uid);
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
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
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
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }

  return validGrade;
}

export async function fetchSignInSessions(uid: string): Promise<SignInSession[]> {
  const sessionsPath = `users/${uid}/sessions`;
  try {
    const q = query(collection(db, 'users', uid, 'sessions'), where('uid', '==', uid), limit(25));
    const snap = await getDocs(q);
    const items: SignInSession[] = snap.docs.map((docSnap) => {
      const data = docSnap.data() as Record<string, unknown>;
      const providerId: SupportedAuthProvider =
        data.providerId === 'password' ? 'password' : 'google.com';

      return {
        sessionId: typeof data.sessionId === 'string' ? data.sessionId : docSnap.id,
        uid: typeof data.uid === 'string' ? data.uid : uid,
        providerId,
        deviceLabel: typeof data.deviceLabel === 'string' ? data.deviceLabel : 'متصفح ويب',
        createdAtMs: timestampToMs(data.createdAt, Date.now()),
      };
    });
    return sortSessionsDesc(items);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, sessionsPath);
  }
}

export async function deleteSignInSession(uid: string, sessionId: string): Promise<void> {
  const path = `users/${uid}/sessions/${sessionId}`;
  try {
    await deleteDoc(doc(db, 'users', uid, 'sessions', sessionId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}
