import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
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
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginView } from './components/LoginView';
import { RoleOnboardingView } from './components/RoleOnboardingView';
import { LandingPage } from './components/public/LandingPage';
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
  reconcileStudentRevokedLinkCounts,
  saveStudentRoleOnly,
  studentRevokeApprovedLink,
  submitStudentLinkWithCode,
  subscribeParentStudentLinks,
  syncStudentGradeLevelToLinks,
  updateLinkStatus,
  type GeneratedLinkCodeResult,
  type ParentStudentLink,
} from './services/linkService';
import {
  changePasswordForUser,
  deleteSignInSession,
  deleteUserAccountAndData,
  fetchSignInSessions,
  recordPlanSelection,
  resendVerificationEmailForUser,
  subscribeUserProfile,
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
import { findGradeOption } from './utils/curriculumCatalog';
import { initClarity, trackClarityPage } from './utils/clarity';
import { getSyncRetryDelayMs, shouldRetryProgressListener } from './utils/lessonSync';
import {
  getEffectivePlan,
  isPaidPlanId,
  readSelectedPlanFromStorage,
  resolvePricingPlanFromPath,
  writeSelectedPlanToStorage,
  type PlanId,
} from './utils/subscriptionPlans';

const ParentWorkspace = lazy(() =>
  import('./components/parent/ParentWorkspace').then((m) => ({ default: m.ParentWorkspace })),
);
const StudentWorkspace = lazy(() =>
  import('./components/student/StudentWorkspace').then((m) => ({ default: m.StudentWorkspace })),
);
const PricingPage = lazy(() =>
  import('./components/public/PricingPage').then((m) => ({ default: m.PricingPage })),
);
const PlanDetailPage = lazy(() =>
  import('./components/public/PlanDetailPage').then((m) => ({ default: m.PlanDetailPage })),
);
const PrivacyPage = lazy(() =>
  import('./components/public/LegalPages').then((m) => ({ default: m.PrivacyPage })),
);
const TermsPage = lazy(() =>
  import('./components/public/LegalPages').then((m) => ({ default: m.TermsPage })),
);
const NotFoundPage = lazy(() =>
  import('./components/public/LegalPages').then((m) => ({ default: m.NotFoundPage })),
);

type AppRoute =
  | 'landing'
  | 'pricing'
  | 'pricing-free'
  | 'pricing-pro'
  | 'pricing-premium'
  | 'privacy'
  | 'terms'
  | 'login'
  | 'signup'
  | 'app'
  | 'not-found';

function planToRoute(planId: PlanId): AppRoute {
  switch (planId) {
    case 'pro':
      return 'pricing-pro';
    case 'premium':
      return 'pricing-premium';
    default:
      return 'pricing-free';
  }
}

function routeToPlan(route: AppRoute): PlanId | null {
  if (route === 'pricing-free') return 'free';
  if (route === 'pricing-pro') return 'pro';
  if (route === 'pricing-premium') return 'premium';
  return null;
}

function pathToRoute(pathname: string): AppRoute {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/' || normalized === '/index.html') return 'landing';
  const planFromPath = resolvePricingPlanFromPath(normalized);
  if (planFromPath) return planToRoute(planFromPath);
  if (normalized === '/pricing') return 'pricing';
  if (normalized === '/privacy') return 'privacy';
  if (normalized === '/terms') return 'terms';
  if (normalized === '/login') return 'login';
  if (normalized === '/signup') return 'signup';
  if (normalized === '/app') return 'app';
  return 'not-found';
}

function routeToPath(route: AppRoute): string {
  switch (route) {
    case 'pricing':
      return '/pricing';
    case 'pricing-free':
      return '/pricing/free';
    case 'pricing-pro':
      return '/pricing/pro';
    case 'pricing-premium':
      return '/pricing/premium';
    case 'privacy':
      return '/privacy';
    case 'terms':
      return '/terms';
    case 'login':
      return '/login';
    case 'signup':
      return '/signup';
    case 'app':
      return '/app';
    case 'not-found':
      return typeof window !== 'undefined' ? window.location.pathname : '/404';
    default:
      return '/';
  }
}

function isPricingRoute(route: AppRoute): boolean {
  return (
    route === 'pricing' ||
    route === 'pricing-free' ||
    route === 'pricing-pro' ||
    route === 'pricing-premium'
  );
}

function isExplicitPublicRoute(route: AppRoute): boolean {
  return (
    route === 'landing' ||
    isPricingRoute(route) ||
    route === 'privacy' ||
    route === 'terms' ||
    route === 'not-found'
  );
}

function RouteFallback() {
  return (
    <main className="min-h-screen bg-[#F4F7FB] dark:bg-[#0B1320] flex flex-col items-center justify-center gap-4 p-6">
      <Loader2 className="w-7 h-7 animate-spin text-[#174A7E] dark:text-[#60A5FA]" aria-hidden="true" />
      <p className="text-sm font-medium text-slate-600 dark:text-slate-300">جارٍ تحميل الصفحة...</p>
    </main>
  );
}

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
  const [linksRetryKey, setLinksRetryKey] = useState(0);

  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [route, setRoute] = useState<AppRoute>(() =>
    typeof window !== 'undefined' ? pathToRoute(window.location.pathname) : 'landing',
  );
  const [selectedPlan, setSelectedPlan] = useState<PlanId | null>(() =>
    readSelectedPlanFromStorage(),
  );

  const pendingFreshLoginRef = useRef(false);
  const signingUpWithProfileUpdateRef = useRef(false);
  const pendingNewSignUpPlanRef = useRef(false);
  const explicitPublicRouteRef = useRef(
    route === 'privacy' || route === 'terms' || route === 'not-found' || isPricingRoute(route),
  );
  const linksRetryAttemptRef = useRef(0);
  const gradeSelfHealKeyRef = useRef('');

  const navigateTo = useCallback((nextRoute: AppRoute, replace = false) => {
    explicitPublicRouteRef.current = isExplicitPublicRoute(nextRoute);
    setRoute(nextRoute);
    if (typeof window !== 'undefined' && nextRoute !== 'not-found') {
      const nextPath = routeToPath(nextRoute);
      if (window.location.pathname !== nextPath) {
        if (replace) {
          window.history.replaceState({}, '', nextPath);
        } else {
          window.history.pushState({}, '', nextPath);
        }
      }
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const handlePopState = () => {
      const next = pathToRoute(window.location.pathname);
      explicitPublicRouteRef.current = isExplicitPublicRoute(next);
      setRoute(next);
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, []);

  useEffect(() => {
    initClarity();
  }, []);

  useEffect(() => {
    if (!authReady) return;
    const roleTag = profile?.role === 'parent' ? 'parent' : profile?.role === 'student' ? 'student' : 'guest';
    if (profile && (!onboardingCompleted || !profile.role)) {
      trackClarityPage('/onboarding', roleTag);
      return;
    }
    if (route === 'app' && profile?.role) {
      return;
    }
    trackClarityPage(routeToPath(route), roleTag);
  }, [authReady, route, profile, onboardingCompleted]);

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
        let syncedProfile = await syncAuthenticatedUserAndSession(firebaseUser, recordSession);

        const storedPlan = readSelectedPlanFromStorage();
        const isNewSignUp = pendingNewSignUpPlanRef.current;
        pendingNewSignUpPlanRef.current = false;

        if (storedPlan) {
          const effectivePlan = getEffectivePlan(syncedProfile);
          if (effectivePlan !== storedPlan && (isPaidPlanId(storedPlan) || isNewSignUp)) {
            try {
              const planResult = await recordPlanSelection(
                firebaseUser.uid,
                storedPlan,
                syncedProfile,
              );
              syncedProfile = {
                ...syncedProfile,
                plan: planResult.plan,
                requestedPlan: planResult.requestedPlan,
                subscriptionStatus: planResult.subscriptionStatus,
              };
            } catch {
              // Keep existing active plan if switching down is blocked by linked student count
            }
          }
          writeSelectedPlanToStorage(null);
          setSelectedPlan(null);
        }

        setProfile(syncedProfile);
        setOnboardingCompleted(Boolean(syncedProfile.role));
        setAuthError(null);
        setAuthInfo(null);

        if (!explicitPublicRouteRef.current) {
          navigateTo('app', true);
        }

        await loadSessions(firebaseUser.uid);
        if (syncedProfile.role) {
          await loadLinks(firebaseUser.uid, syncedProfile.role);
        }
      } catch (error) {
        setAuthError(formatAuthErrorArabic(extractAuthErrorCode(error)));
      }
    },
    [loadLinks, loadSessions, navigateTo],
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
    let active = true;
    let retryTimer: number | null = null;
    const unsubProfile = subscribeUserProfile(profile.uid, (nextProfile) => {
      if (!active) return;
      setProfile((prev) => {
        if (!prev || prev.uid !== nextProfile.uid) return nextProfile;
        if (
          prev.plan === nextProfile.plan &&
          prev.requestedPlan === nextProfile.requestedPlan &&
          prev.subscriptionStatus === nextProfile.subscriptionStatus &&
          prev.approvedStudentCount === nextProfile.approvedStudentCount &&
          prev.role === nextProfile.role &&
          prev.gradeLevel === nextProfile.gradeLevel
        ) {
          return prev;
        }
        return {
          ...prev,
          plan: nextProfile.plan,
          requestedPlan: nextProfile.requestedPlan,
          subscriptionStatus: nextProfile.subscriptionStatus,
          approvedStudentCount: nextProfile.approvedStudentCount,
          lastCountLinkId: nextProfile.lastCountLinkId,
          role: nextProfile.role ?? prev.role,
          gradeLevel: nextProfile.gradeLevel ?? prev.gradeLevel,
          updatedAtMs: nextProfile.updatedAtMs,
        };
      });
    });
    const unsubNotifications = subscribeNotifications(profile.uid, setNotifications);
    const unsubLinks = profile.role
      ? subscribeParentStudentLinks(
          profile.uid,
          profile.role,
          (nextLinks) => {
            if (!active) return;
            linksRetryAttemptRef.current = 0;
            setLinksError(null);
            setLinks(nextLinks);
          },
          () => {
            if (!active) return;
            setLinksError('تعذّرت مزامنة حالة الربط العائلي مؤقتاً.');
            const attempt = linksRetryAttemptRef.current;
            if (shouldRetryProgressListener(attempt)) {
              linksRetryAttemptRef.current = attempt + 1;
              retryTimer = window.setTimeout(() => {
                if (active) {
                  setLinksRetryKey((prev) => prev + 1);
                }
              }, getSyncRetryDelayMs(attempt));
            }
          },
        )
      : () => {};

    return () => {
      active = false;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      unsubProfile();
      unsubNotifications();
      unsubLinks();
    };
  }, [profile?.uid, profile?.role, linksRetryKey]);

  useEffect(() => {
    if (!profile?.uid || profile.role !== 'student' || links.length === 0) return;
    const studentGrade = findGradeOption(profile.gradeLevel).gradeLevel;
    const hasStaleActiveLink = links.some(
      (link) =>
        (link.status === 'approved' || link.status === 'pending') &&
        link.studentGradeLevel !== studentGrade,
    );
    if (!hasStaleActiveLink) return;
    const healKey = `${profile.uid}:${studentGrade}:${links.map((l) => `${l.linkId}=${l.studentGradeLevel ?? ''}`).join(',')}`;
    if (gradeSelfHealKeyRef.current === healKey) return;
    gradeSelfHealKeyRef.current = healKey;
    void syncStudentGradeLevelToLinks(profile.uid, studentGrade);
  }, [profile?.uid, profile?.role, profile?.gradeLevel, links]);

  useEffect(() => {
    if (!profile?.uid || profile.role !== 'parent' || links.length === 0) return;
    const hasPendingDecrement = links.some(
      (link) =>
        link.parentUid === profile.uid &&
        link.status === 'revoked' &&
        link.approvedCountDecremented === false,
    );
    if (!hasPendingDecrement) return;
    void reconcileStudentRevokedLinkCounts(profile.uid, links);
  }, [profile?.uid, profile?.role, links]);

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
    pendingNewSignUpPlanRef.current = true;

    try {
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      await updateProfile(cred.user, { displayName });
      void sendEmailVerification(cred.user).catch(() => {});
      await cred.user.reload();
      signingUpWithProfileUpdateRef.current = false;
      pendingFreshLoginRef.current = false;
      await hydrateVerifiedUser(auth.currentUser ?? cred.user, true);
    } catch (error) {
      signingUpWithProfileUpdateRef.current = false;
      pendingFreshLoginRef.current = false;
      pendingNewSignUpPlanRef.current = false;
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
    const previousLink = links.find((item) => item.linkId === linkId);
    await updateLinkStatus(linkId, nextStatus);
    setLinks((prev) =>
      prev.map((item) =>
        item.linkId === linkId
          ? { ...item, status: nextStatus, updatedAtMs: Date.now() }
          : item,
      ),
    );
    if (profile?.role === 'parent' && previousLink) {
      const delta =
        previousLink.status === 'pending' && nextStatus === 'approved'
          ? 1
          : previousLink.status === 'approved' && nextStatus === 'revoked'
            ? -1
            : 0;
      if (delta !== 0) {
        setProfile((prev) =>
          prev
            ? {
                ...prev,
                approvedStudentCount: Math.max(0, (prev.approvedStudentCount ?? 0) + delta),
              }
            : prev,
        );
      }
    }
  };

  const handlePublicSelectPlan = (planId: PlanId) => {
    writeSelectedPlanToStorage(planId);
    setSelectedPlan(planId);
    setAuthError(null);
    setAuthInfo(null);
    navigateTo('signup');
  };

  const handleAuthenticatedSelectPlan = async (planId: PlanId) => {
    if (!profile) {
      handlePublicSelectPlan(planId);
      return;
    }
    const effective = getEffectivePlan(profile);
    if (effective === planId && profile.subscriptionStatus === 'active') {
      navigateTo('app');
      return;
    }
    const result = await recordPlanSelection(profile.uid, planId, profile);
    setProfile((prev) =>
      prev
        ? {
            ...prev,
            plan: result.plan,
            requestedPlan: result.requestedPlan,
            subscriptionStatus: result.subscriptionStatus,
            updatedAtMs: Date.now(),
          }
        : prev,
    );
    writeSelectedPlanToStorage(null);
    setSelectedPlan(null);
    navigateTo('app');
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
    navigateTo('landing', true);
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
      await syncStudentGradeLevelToLinks(profile.uid, validGrade);
    }
  };

  const handleDeleteSession = async (sessionId: string) => {
    if (!profile) return;
    await deleteSignInSession(profile.uid, sessionId);
    setSessions((prev) => prev.filter((item) => item.sessionId !== sessionId));
  };

  const handleStudentUnlink = async (link: ParentStudentLink) => {
    await studentRevokeApprovedLink(link);
    setLinks((prev) =>
      prev.map((item) =>
        item.linkId === link.linkId
          ? {
              ...item,
              status: 'revoked',
              approvedCountDecremented: false,
              updatedAtMs: Date.now(),
            }
          : item,
      ),
    );
  };

  const handleResendVerification = async () => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('انتهت صلاحية الجلسة. أعد تسجيل الدخول ثم حاول مرة أخرى.');
    }
    await resendVerificationEmailForUser(currentUser);
  };

  const handleChangePassword = async (currentPassword: string, newPassword: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('انتهت صلاحية الجلسة. أعد تسجيل الدخول ثم حاول مرة أخرى.');
    }
    await changePasswordForUser({
      user: currentUser,
      currentPassword,
      newPassword,
    });
  };

  const handleDeleteAccount = async (currentPassword?: string) => {
    const currentUser = auth.currentUser;
    if (!currentUser) {
      throw new Error('انتهت صلاحية الجلسة. أعد تسجيل الدخول ثم حاول مرة أخرى.');
    }
    await deleteUserAccountAndData({
      user: currentUser,
      profile,
      currentPassword,
    });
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
    navigateTo('landing', true);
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
    if (route === 'privacy') {
      return (
        <Suspense fallback={<RouteFallback />}>
          <PrivacyPage
            theme={theme}
            onToggleTheme={toggleTheme}
            isAuthenticated={false}
            onNavigateLanding={() => navigateTo('landing')}
            onNavigateLogin={() => navigateTo('login')}
            onNavigatePrivacy={() => navigateTo('privacy')}
            onNavigateTerms={() => navigateTo('terms')}
          />
        </Suspense>
      );
    }

    if (route === 'terms') {
      return (
        <Suspense fallback={<RouteFallback />}>
          <TermsPage
            theme={theme}
            onToggleTheme={toggleTheme}
            isAuthenticated={false}
            onNavigateLanding={() => navigateTo('landing')}
            onNavigateLogin={() => navigateTo('login')}
            onNavigatePrivacy={() => navigateTo('privacy')}
            onNavigateTerms={() => navigateTo('terms')}
          />
        </Suspense>
      );
    }

    if (route === 'not-found') {
      return (
        <Suspense fallback={<RouteFallback />}>
          <NotFoundPage
            theme={theme}
            onToggleTheme={toggleTheme}
            isAuthenticated={false}
            onNavigateLanding={() => navigateTo('landing')}
            onNavigateLogin={() => navigateTo('login')}
            onNavigatePrivacy={() => navigateTo('privacy')}
            onNavigateTerms={() => navigateTo('terms')}
          />
        </Suspense>
      );
    }

    const publicDetailPlanId = routeToPlan(route);
    if (publicDetailPlanId) {
      return (
        <Suspense fallback={<RouteFallback />}>
          <PlanDetailPage
            planId={publicDetailPlanId}
            theme={theme}
            onToggleTheme={toggleTheme}
            isAuthenticated={false}
            onSelectPlan={handlePublicSelectPlan}
            onNavigateLanding={() => navigateTo('landing')}
            onNavigatePricing={() => navigateTo('pricing')}
            onNavigatePlan={(target) => navigateTo(planToRoute(target))}
            onNavigateLogin={() => navigateTo('login')}
          />
        </Suspense>
      );
    }

    if (route === 'pricing') {
      return (
        <Suspense fallback={<RouteFallback />}>
          <PricingPage
            theme={theme}
            onToggleTheme={toggleTheme}
            isAuthenticated={false}
            onSelectPlan={handlePublicSelectPlan}
            onOpenPlanDetail={(target) => navigateTo(planToRoute(target))}
            onNavigateLanding={() => navigateTo('landing')}
            onNavigateLogin={() => navigateTo('login')}
          />
        </Suspense>
      );
    }

    if (route === 'login' || route === 'signup' || route === 'app') {
      return (
        <LoginView
          theme={theme}
          onToggleTheme={toggleTheme}
          initialMode={route === 'signup' ? 'register' : 'login'}
          selectedPlan={selectedPlan}
          onOpenLanding={() => navigateTo('landing')}
          onOpenPricing={() => navigateTo('pricing')}
          onOpenPrivacy={() => navigateTo('privacy')}
          onOpenTerms={() => navigateTo('terms')}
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

    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        isAuthenticated={false}
        onNavigatePricing={() => navigateTo('pricing')}
        onNavigateLogin={() => navigateTo('login')}
        onNavigatePrivacy={() => navigateTo('privacy')}
        onNavigateTerms={() => navigateTo('terms')}
      />
    );
  }

  if (route === 'privacy') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <PrivacyPage
          theme={theme}
          onToggleTheme={toggleTheme}
          isAuthenticated={true}
          onNavigateLanding={() => navigateTo('landing')}
          onNavigateLogin={() => navigateTo('app')}
          onNavigateDashboard={() => navigateTo('app')}
          onNavigatePrivacy={() => navigateTo('privacy')}
          onNavigateTerms={() => navigateTo('terms')}
        />
      </Suspense>
    );
  }

  if (route === 'terms') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <TermsPage
          theme={theme}
          onToggleTheme={toggleTheme}
          isAuthenticated={true}
          onNavigateLanding={() => navigateTo('landing')}
          onNavigateLogin={() => navigateTo('app')}
          onNavigateDashboard={() => navigateTo('app')}
          onNavigatePrivacy={() => navigateTo('privacy')}
          onNavigateTerms={() => navigateTo('terms')}
        />
      </Suspense>
    );
  }

  if (route === 'not-found') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <NotFoundPage
          theme={theme}
          onToggleTheme={toggleTheme}
          isAuthenticated={true}
          onNavigateLanding={() => navigateTo('landing')}
          onNavigateLogin={() => navigateTo('app')}
          onNavigateDashboard={() => navigateTo('app')}
          onNavigatePrivacy={() => navigateTo('privacy')}
          onNavigateTerms={() => navigateTo('terms')}
        />
      </Suspense>
    );
  }

  const authDetailPlanId = routeToPlan(route);
  if (authDetailPlanId) {
    return (
      <Suspense fallback={<RouteFallback />}>
        <PlanDetailPage
          planId={authDetailPlanId}
          theme={theme}
          onToggleTheme={toggleTheme}
          isAuthenticated={true}
          currentProfile={profile}
          onSelectPlan={handleAuthenticatedSelectPlan}
          onNavigateLanding={() => navigateTo('landing')}
          onNavigatePricing={() => navigateTo('pricing')}
          onNavigatePlan={(target) => navigateTo(planToRoute(target))}
          onNavigateLogin={() => navigateTo('app')}
          onNavigateDashboard={() => navigateTo('app')}
        />
      </Suspense>
    );
  }

  if (route === 'pricing') {
    return (
      <Suspense fallback={<RouteFallback />}>
        <PricingPage
          theme={theme}
          onToggleTheme={toggleTheme}
          isAuthenticated={true}
          currentProfile={profile}
          onSelectPlan={handleAuthenticatedSelectPlan}
          onOpenPlanDetail={(target) => navigateTo(planToRoute(target))}
          onNavigateLanding={() => navigateTo('landing')}
          onNavigateLogin={() => navigateTo('app')}
          onNavigateDashboard={() => navigateTo('app')}
        />
      </Suspense>
    );
  }

  if (route === 'landing') {
    return (
      <LandingPage
        theme={theme}
        onToggleTheme={toggleTheme}
        isAuthenticated={true}
        onNavigatePricing={() => navigateTo('pricing')}
        onNavigateLogin={() => navigateTo('app')}
        onNavigateDashboard={() => navigateTo('app')}
        onNavigatePrivacy={() => navigateTo('privacy')}
        onNavigateTerms={() => navigateTo('terms')}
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
      <Suspense fallback={<RouteFallback />}>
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
          onStudentUnlink={handleStudentUnlink}
          onResendVerification={handleResendVerification}
          onChangePassword={handleChangePassword}
          onDeleteAccount={handleDeleteAccount}
          onSignOut={handleSignOut}
          onOpenPricing={() => navigateTo('pricing')}
          onOpenLanding={() => navigateTo('landing')}
        />
      </Suspense>
    );
  }

  return (
    <Suspense fallback={<RouteFallback />}>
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
        onResendVerification={handleResendVerification}
        onChangePassword={handleChangePassword}
        onDeleteAccount={handleDeleteAccount}
        onSignOut={handleSignOut}
        onOpenPricing={() => navigateTo('pricing')}
        onOpenLanding={() => navigateTo('landing')}
      />
    </Suspense>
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
