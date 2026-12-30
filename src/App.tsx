import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { Loader2 } from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { RoleOnboardingView } from './components/RoleOnboardingView';
import { ParentWorkspace } from './components/parent/ParentWorkspace';
import { StudentWorkspace } from './components/student/StudentWorkspace';
import { auth, checkCurrentDomainAuthorizedForOAuth, googleProvider } from './firebase';
import { useTheme } from './hooks/useTheme';
import {
  markAllNotificationsRead,
  markNotificationRead,
  subscribeNotifications,
  type NotificationRecord,
} from './services/communicationService';
import {
  fetchParentStudentLinks,
  issueParentLinkCode,
  saveStudentRoleOnly,
  submitStudentLinkWithCode,
  subscribeParentStudentLinks,
  syncStudentGradeLevelToLinks,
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
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [googleAuthAvailable, setGoogleAuthAvailable] = useState(true);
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

  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);

  const pendingFreshLoginRef = useRef(false);
  const signingUpWithProfileUpdateRef = useRef(false);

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
    let active = true;
    void checkCurrentDomainAuthorizedForOAuth().then((isAllowed) => {
      if (active) {
        setGoogleAuthAvailable(isAllowed);
      }
    });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      try {
        if (!active) return;

        if (!firebaseUser) {
          setProfile(null);
          setOnboardingCompleted(false);
          setGeneratedCode(null);
          setSubmittedLink(null);
          setSessions([]);
          setLinks([]);
          setNotifications([]);
          return;
        }

        if (signingUpWithProfileUpdateRef.current) {
          return;
        }

        const providerIds = firebaseUser.providerData.map((p) => p.providerId);
        const supportedProvider = getSupportedAuthProvider(providerIds);

        if (!supportedProvider || !isAllowedAuthUser(providerIds, firebaseUser.emailVerified)) {
          await signOut(auth);
          setProfile(null);
          setSessions([]);
          setAuthError(
            formatAuthErrorArabic(
              !supportedProvider ? 'auth/unsupported-provider' : 'auth/email-not-verified',
            ),
          );
          return;
        }

        const recordSession = pendingFreshLoginRef.current;
        pendingFreshLoginRef.current = false;

        await hydrateVerifiedUser(firebaseUser, recordSession);
      } catch (error) {
        if (active) {
          setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
        }
      } finally {
        if (active) {
          setAuthReady(true);
        }
      }
    });

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateVerifiedUser]);

  useEffect(() => {
    if (!profile?.uid) return;
    const unsubNotifications = subscribeNotifications(profile.uid, setNotifications);
    const unsubLinks = profile.role
      ? subscribeParentStudentLinks(profile.uid, profile.role, setLinks)
      : () => {};

    return () => {
      unsubNotifications();
      unsubLinks();
    };
  }, [profile?.uid, profile?.role]);

  const handleGoogleSignIn = async () => {
    setAuthError(null);
    setAuthInfo(null);
    setIsSubmitting(true);
    pendingFreshLoginRef.current = true;

    try {
      const result = await signInWithPopup(auth, googleProvider);
      const providerIds = result.user.providerData.map((p) => p.providerId);
      if (!isAllowedAuthUser(providerIds, result.user.emailVerified)) {
        await signOut(auth);
        setAuthError(formatAuthErrorArabic('auth/email-not-verified'));
        pendingFreshLoginRef.current = false;
      }
    } catch (error) {
      pendingFreshLoginRef.current = false;
      const code = extractAuthErrorCode(error);
      if (code.toLowerCase().includes('unauthorized-domain')) {
        setGoogleAuthAvailable(false);
        setAuthError(
          'تسجيل الدخول عبر Google غير متاح على هذا النطاق. يمكنك إنشاء حساب أو تسجيل الدخول بالبريد الإلكتروني وكلمة المرور أعلاه مباشرة.',
        );
      } else {
        setAuthError(formatAuthErrorArabic(code));
      }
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
    signingUpWithProfileUpdateRef.current = true;

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName });
      await cred.user.reload();
      signingUpWithProfileUpdateRef.current = false;
      pendingFreshLoginRef.current = false;
      await hydrateVerifiedUser(auth.currentUser ?? cred.user, true);
    } catch (error) {
      signingUpWithProfileUpdateRef.current = false;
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
    setProfile(null);
    setOnboardingCompleted(false);
    setGeneratedCode(null);
    setSubmittedLink(null);
    setSessions([]);
    setLinks([]);
    setNotifications([]);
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
    if (profile.role === 'student') {
      void syncStudentGradeLevelToLinks(profile.uid, validGrade);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!profile) return;
    await deleteSignInSession(profile.uid, sessionId);
    setSessions((prev) => prev.filter((item) => item.sessionId !== sessionId));
  };

  const handleMarkNotificationRead = async (notificationId: string) => {
    if (!profile) return;
    setNotifications((prev) =>
      prev.map((n) => (n.id === notificationId ? { ...n, isRead: true } : n)),
    );
    await markNotificationRead(profile.uid, notificationId).catch(() => {});
  };

  const handleMarkAllNotificationsRead = async () => {
    if (!profile) return;
    const unreadIds = notifications.filter((n) => !n.isRead).map((n) => n.id);
    if (unreadIds.length === 0) return;
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    await markAllNotificationsRead(profile.uid, unreadIds).catch(() => {});
  };

  if (!authReady) {
    return (
      <main className="min-h-screen bg-[#F4F7FB] dark:bg-[#0B1320] flex flex-col items-center justify-center gap-4 p-6">
        <Loader2 className="w-7 h-7 animate-spin text-[#174A7E] dark:text-[#60A5FA]" aria-hidden="true" />
        <p className="text-sm font-medium text-slate-600 dark:text-slate-300">جارٍ التحقق من الجلسة...</p>
      </main>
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
        googleAuthAvailable={googleAuthAvailable}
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
        notifications={notifications}
        onMarkNotificationRead={(id) => void handleMarkNotificationRead(id)}
        onMarkAllNotificationsRead={() => void handleMarkAllNotificationsRead()}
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
      notifications={notifications}
      onMarkNotificationRead={(id) => void handleMarkNotificationRead(id)}
      onMarkAllNotificationsRead={() => void handleMarkAllNotificationsRead()}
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

const LazyDevLessonHelpPreview = import.meta.env.DEV
  ? lazy(() =>
      import('./dev/DevLessonHelpPreview').then((m) => ({
        default: m.DevLessonHelpPreview,
      })),
    )
  : null;

export default function App() {
  if (import.meta.env.DEV && LazyDevLessonHelpPreview && typeof window !== 'undefined') {
    const devMode = new URLSearchParams(window.location.search).get('dev_help_preview');
    if (devMode) {
      return (
        <ErrorBoundary>
          <Suspense
            fallback={
              <main className="min-h-screen bg-[#F4F7FB] flex items-center justify-center p-6">
                <Loader2 className="w-6 h-6 animate-spin text-[#174A7E]" aria-hidden="true" />
              </main>
            }
          >
            <LazyDevLessonHelpPreview mode={devMode} />
          </Suspense>
        </ErrorBoundary>
      );
    }
  }

  return (
    <ErrorBoundary>
      <AppShell />
    </ErrorBoundary>
  );
}
