import { useCallback, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { EmailVerificationView } from './components/EmailVerificationView';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { RoleOnboardingView } from './components/RoleOnboardingView';
import { ParentWorkspace } from './components/parent/ParentWorkspace';
import { StudentWorkspace } from './components/student/StudentWorkspace';
import { useTheme } from './hooks/useTheme';
import { auth, googleProvider } from './firebase';
import {
  fetchParentStudentLinks,
  issueParentLinkCode,
  saveStudentRoleOnly,
  submitStudentLinkWithCode,
  updateLinkStatus,
  type GeneratedLinkCodeResult,
  type ParentStudentLink,
} from './services/linkService';
import {
  deleteSignInSession,
  fetchSignInSessions,
  syncAuthenticatedUserAndSession,
  updateUserGradeLevel,
  updateUserPreferences,
  type SignInSession,
  type UserProfile,
} from './services/userService';
import {
  formatAuthErrorArabic,
  getSupportedAuthProvider,
  isAllowedAuthUser,
} from './utils/authRules';

function extractAuthErrorCode(error: unknown): string {
  if (error && typeof error === 'object' && 'code' in error && typeof error.code === 'string') {
    return error.code;
  }
  if (error instanceof Error) {
    return error.message;
  }
  return 'unknown';
}

function AppShell() {
  const { theme, toggleTheme } = useTheme();
  const [authReady, setAuthReady] = useState(false);
  const [unverifiedUser, setUnverifiedUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [authInfo, setAuthInfo] = useState<string | null>(null);

  const [onboardingCompleted, setOnboardingCompleted] = useState(false);
  const [onboardingBusy, setOnboardingBusy] = useState(false);
  const [onboardingError, setOnboardingError] = useState<string | null>(null);
  const [generatedCode, setGeneratedCode] = useState<GeneratedLinkCodeResult | null>(null);
  const [submittedLink, setSubmittedLink] = useState<ParentStudentLink | null>(null);

  const [sessions, setSessions] = useState<SignInSession[]>([]);
  const [sessionsLoading, setSessionsLoading] = useState(false);
  const [sessionsError, setSessionsError] = useState<string | null>(null);

  const [links, setLinks] = useState<ParentStudentLink[]>([]);
  const [linksLoading, setLinksLoading] = useState(false);
  const [linksError, setLinksError] = useState<string | null>(null);

  const pendingFreshLoginRef = useRef(false);

  const loadSessions = useCallback(async (uid: string) => {
    setSessionsLoading(true);
    setSessionsError(null);
    try {
      const list = await fetchSignInSessions(uid);
      setSessions(list);
    } catch {
      setSessionsError('تعذّر تحميل سجل جلسات الدخول.');
    } finally {
      setSessionsLoading(false);
    }
  }, []);

  const loadLinks = useCallback(async (uid: string, role?: 'parent' | 'student') => {
    if (!role) return;
    setLinksLoading(true);
    setLinksError(null);
    try {
      const list = await fetchParentStudentLinks(uid, role);
      setLinks(list);
    } catch {
      setLinksError('تعذّر تحميل بيانات الربط العائلي.');
    } finally {
      setLinksLoading(false);
    }
  }, []);

  const hydrateVerifiedUser = useCallback(
    async (firebaseUser: User, recordSession: boolean) => {
      try {
        const syncedProfile = await syncAuthenticatedUserAndSession(firebaseUser, recordSession);
        setUnverifiedUser(null);
        setProfile(syncedProfile);
        setOnboardingCompleted(Boolean(syncedProfile.role));
        setAuthError(null);
        setAuthInfo(null);
        await loadSessions(firebaseUser.uid);
        if (syncedProfile.role) {
          await loadLinks(firebaseUser.uid, syncedProfile.role);
        }
      } catch (error) {
        setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
      }
    },
    [loadLinks, loadSessions],
  );

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(
      auth,
      (firebaseUser) => {
        void (async () => {
          try {
            if (!firebaseUser) {
              setUnverifiedUser(null);
              setProfile(null);
              setOnboardingCompleted(false);
              setGeneratedCode(null);
              setSubmittedLink(null);
              setSessions([]);
              setLinks([]);
              return;
            }

            const providerIds = firebaseUser.providerData.map((p) => p.providerId);
            const supportedProvider = getSupportedAuthProvider(providerIds);

            if (!supportedProvider) {
              await signOut(auth);
              setUnverifiedUser(null);
              setProfile(null);
              setSessions([]);
              setAuthError(formatAuthErrorArabic('unsupported-provider'));
              return;
            }

            if (!isAllowedAuthUser(providerIds, firebaseUser.emailVerified)) {
              setProfile(null);
              setSessions([]);
              setUnverifiedUser(firebaseUser);
              return;
            }

            const recordSession = pendingFreshLoginRef.current;
            pendingFreshLoginRef.current = false;

            await hydrateVerifiedUser(firebaseUser, recordSession);
          } catch (error) {
            setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
          } finally {
            setAuthReady(true);
          }
        })();
      },
      (error) => {
        setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
        setAuthReady(true);
      },
    );

    return unsubscribe;
  }, [hydrateVerifiedUser]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthInfo(null);
    setIsSubmitting(true);
    pendingFreshLoginRef.current = true;

    try {
      await signInWithPopup(auth, googleProvider);
    } catch (error) {
      pendingFreshLoginRef.current = false;
      setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setAuthError(null);
    setAuthInfo(null);
    setIsSubmitting(true);
    pendingFreshLoginRef.current = true;

    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      pendingFreshLoginRef.current = false;
      setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleEmailSignUp = async (displayName: string, email: string, password: string) => {
    setAuthError(null);
    setAuthInfo(null);
    setIsSubmitting(true);
    pendingFreshLoginRef.current = true;

    try {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(credential.user, { displayName });
      await sendEmailVerification(credential.user);
    } catch (error) {
      pendingFreshLoginRef.current = false;
      setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPassword = async (email: string) => {
    setAuthError(null);
    setAuthInfo(null);
    setIsSubmitting(true);

    try {
      await sendPasswordResetEmail(auth, email);
      setAuthInfo(
        'إذا كان هذا البريد الإلكتروني مسجّلاً لدينا، فسيصلك رابط إعادة تعيين كلمة المرور خلال لحظات.',
      );
    } catch (error) {
      setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckEmailVerified = async () => {
    const current = auth.currentUser;
    if (!current) return;

    await current.reload();
    await current.getIdToken(true);

    if (!current.emailVerified) {
      throw new Error('لم يتم تفعيل البريد الإلكتروني بعد. يرجى فتح رابط التفعيل في بريدك أولاً.');
    }

    await hydrateVerifiedUser(current, true);
  };

  const handleResendVerification = async () => {
    const current = auth.currentUser;
    if (!current) return;
    try {
      await sendEmailVerification(current);
    } catch (error) {
      throw new Error(formatAuthErrorArabic(extractAuthErrorCode(error)));
    }
  };

  const handleSelectParentRole = async () => {
    if (!profile) return;
    setOnboardingError(null);
    setOnboardingBusy(true);
    try {
      const result = await issueParentLinkCode(profile);
      setGeneratedCode(result);
      setProfile((prev) =>
        prev
          ? {
              ...prev,
              role: 'parent',
              activeLinkCodeHash: result.codeHash,
              activeLinkCodeExpiresAtMs: result.expiresAtMs,
            }
          : prev,
      );
    } catch (error) {
      setOnboardingError(
        error instanceof Error ? error.message : 'تعذّر إنشاء رمز الربط لولي الأمر.',
      );
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleSelectStudentCode = async (rawCode: string, gradeLevel: string) => {
    if (!profile) return;
    setOnboardingError(null);
    setOnboardingBusy(true);
    try {
      const createdLink = await submitStudentLinkWithCode(
        profile,
        rawCode,
        true,
        gradeLevel,
      );
      setSubmittedLink(createdLink);
      setProfile((prev) => (prev ? { ...prev, role: 'student', gradeLevel } : prev));
      setLinks((prev) => [createdLink, ...prev]);
    } catch (error) {
      setOnboardingError(
        error instanceof Error ? error.message : 'تعذّر إرسال طلب الربط برمز ولي الأمر.',
      );
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleSkipStudentCode = async (gradeLevel: string) => {
    if (!profile) return;
    setOnboardingError(null);
    setOnboardingBusy(true);
    try {
      if (!profile.role) {
        await saveStudentRoleOnly(profile.uid, gradeLevel);
      } else if (profile.gradeLevel !== gradeLevel) {
        await updateUserGradeLevel(profile.uid, gradeLevel);
      }
      setProfile((prev) => (prev ? { ...prev, role: 'student', gradeLevel } : prev));
      setOnboardingCompleted(true);
      await loadLinks(profile.uid, 'student');
    } catch (error) {
      setOnboardingError(error instanceof Error ? error.message : 'تعذّر حفظ نوع الحساب.');
    } finally {
      setOnboardingBusy(false);
    }
  };

  const handleContinueFromOnboarding = () => {
    if (!profile?.role) return;
    setOnboardingCompleted(true);
    void loadLinks(profile.uid, profile.role);
  };

  const handleGenerateNewParentCode = async () => {
    if (!profile) return;
    const result = await issueParentLinkCode(profile);
    setGeneratedCode(result);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            activeLinkCodeHash: result.codeHash,
            activeLinkCodeExpiresAtMs: result.expiresAtMs,
          }
        : prev,
    );
  };

  const handleSubmitStudentCodeInPortal = async (rawCode: string) => {
    if (!profile) return;
    const createdLink = await submitStudentLinkWithCode(profile, rawCode, false);
    setLinks((prev) => [createdLink, ...prev.filter((item) => item.linkId !== createdLink.linkId)]);
  };

  const handleUpdateLinkStatus = async (
    linkId: string,
    nextStatus: 'approved' | 'rejected' | 'revoked',
  ) => {
    await updateLinkStatus(linkId, nextStatus);
    setLinks((prev) =>
      prev.map((item) =>
        item.linkId === linkId
          ? { ...item, status: nextStatus, updatedAtMs: Date.now() }
          : item,
      ),
    );
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setUnverifiedUser(null);
    setProfile(null);
    setOnboardingCompleted(false);
    setGeneratedCode(null);
    setSubmittedLink(null);
    setSessions([]);
    setLinks([]);
    setAuthError(null);
    setAuthInfo(null);
    setOnboardingError(null);
  };

  const handleSavePreferences = async (input: { nickname: string; bio: string }) => {
    if (!profile) return;
    const updated = await updateUserPreferences(profile.uid, input);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            nickname: updated.nickname,
            bio: updated.bio,
            updatedAtMs: Date.now(),
          }
        : prev,
    );
  };

  const handleUpdateGradeLevel = async (gradeLevel: string) => {
    if (!profile) return;
    const validGrade = await updateUserGradeLevel(profile.uid, gradeLevel);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            gradeLevel: validGrade,
            updatedAtMs: Date.now(),
          }
        : prev,
    );
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!profile) return;
    await deleteSignInSession(profile.uid, sessionId);
    setSessions((prev) => prev.filter((item) => item.sessionId !== sessionId));
  };

  if (!authReady) {
    return (
      <main className="min-h-screen bg-[#F4F7FB] dark:bg-[#0B1320] flex flex-col items-center justify-center gap-4 p-6">
        <Loader2 className="w-7 h-7 animate-spin text-[#174A7E] dark:text-[#60A5FA]" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">جارٍ التحقق من الجلسة...</p>
      </main>
    );
  }

  if (unverifiedUser && !profile) {
    return (
      <EmailVerificationView
        email={unverifiedUser.email ?? ''}
        theme={theme}
        onToggleTheme={toggleTheme}
        onCheckVerified={handleCheckEmailVerified}
        onResendVerification={handleResendVerification}
        onSignOut={handleSignOut}
      />
    );
  }

  if (!profile) {
    return (
      <LoginView
        theme={theme}
        onToggleTheme={toggleTheme}
        onGoogleSignIn={handleGoogleSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onResetPassword={handleResetPassword}
        isSubmitting={isSubmitting}
        errorMessage={authError}
        infoMessage={authInfo}
        onDismissMessages={() => {
          setAuthError(null);
          setAuthInfo(null);
        }}
      />
    );
  }

  if (!onboardingCompleted || !profile.role) {
    return (
      <RoleOnboardingView
        userName={profile.nickname || profile.displayName}
        existingRole={profile.role}
        initialGradeLevel={profile.gradeLevel}
        generatedCode={generatedCode}
        submittedLink={submittedLink}
        isProcessing={onboardingBusy}
        errorMessage={onboardingError}
        theme={theme}
        onToggleTheme={toggleTheme}
        onSelectParent={handleSelectParentRole}
        onRegenerateParentCode={handleSelectParentRole}
        onSelectStudentCode={handleSelectStudentCode}
        onSkipStudentCode={handleSkipStudentCode}
        onContinueToPortal={handleContinueFromOnboarding}
        onDismissError={() => setOnboardingError(null)}
        onSignOut={handleSignOut}
      />
    );
  }

  if (profile.role === 'student') {
    return (
      <StudentWorkspace
        profile={profile}
        theme={theme}
        onToggleTheme={toggleTheme}
        sessions={sessions}
        sessionsLoading={sessionsLoading}
        sessionsError={sessionsError}
        links={links}
        linksLoading={linksLoading}
        linksError={linksError}
        activeGeneratedCode={generatedCode}
        onGenerateNewParentCode={handleGenerateNewParentCode}
        onSubmitStudentCode={handleSubmitStudentCodeInPortal}
        onUpdateLinkStatus={handleUpdateLinkStatus}
        onRefreshLinks={() => loadLinks(profile.uid, profile.role)}
        onSavePreferences={handleSavePreferences}
        onUpdateGradeLevel={handleUpdateGradeLevel}
        onDeleteSession={handleDeleteSession}
        onRefreshSessions={() => loadSessions(profile.uid)}
        onSignOut={handleSignOut}
      />
    );
  }

  return (
    <ParentWorkspace
      profile={profile}
      theme={theme}
      onToggleTheme={toggleTheme}
      sessions={sessions}
      sessionsLoading={sessionsLoading}
      sessionsError={sessionsError}
      links={links}
      linksLoading={linksLoading}
      linksError={linksError}
      activeGeneratedCode={generatedCode}
      onGenerateNewParentCode={handleGenerateNewParentCode}
      onSubmitStudentCode={handleSubmitStudentCodeInPortal}
      onUpdateLinkStatus={handleUpdateLinkStatus}
      onRefreshLinks={() => loadLinks(profile.uid, profile.role)}
      onSavePreferences={handleSavePreferences}
      onDeleteSession={handleDeleteSession}
      onRefreshSessions={() => loadSessions(profile.uid)}
      onSignOut={handleSignOut}
    />
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
