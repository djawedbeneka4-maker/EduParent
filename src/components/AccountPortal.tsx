import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserX,
  Users,
} from 'lucide-react';
import { auth } from '../firebase';
import type { ThemeMode } from '../hooks/useTheme';
import type { GeneratedLinkCodeResult, ParentStudentLink } from '../services/linkService';
import { loadOrSeedSubjects, subscribeStudentLessonProgress } from '../services/studyService';
import type { SignInSession, UserProfile } from '../services/userService';
import { PROFILE_LIMITS, formatAuthErrorArabic, sanitizeProfilePreferences } from '../utils/authRules';
import {
  ALGERIA_2AM_GRADE_LEVEL,
  DEFAULT_CURRICULUM_SUBJECTS,
  countLessonStatusesForSubject,
  formatArabicDateTimeShort,
  formatLessonCountArabic,
  formatLessonStatusArabic,
  formatRelativeTimeArabic,
  formatUnitCountArabic,
  getRecentLessonUpdates,
  groupLessonsByUnit,
  resolveLessonStatus,
  type LessonProgressRecord,
  type SubjectItem,
} from '../utils/curriculum';
import {
  EDUCATION_STAGES,
  detectGradeLevelFromProgressRecords,
  findGradeOption,
  getDefaultSubjectsForGrade,
  getGradeOptionsForStage,
  type EducationStageId,
} from '../utils/curriculumCatalog';
import {
  formatLessonSyncErrorArabic,
  getSyncRetryDelayMs,
  shouldRetryProgressListener,
} from '../utils/lessonSync';
import {
  canAccessPdf,
  formatSubscriptionStatusArabic,
  getEffectivePlan,
  getMaxLinkedStudents,
} from '../utils/subscriptionPlans';
import { GoogleLogo } from './GoogleLogo';
import {
  NeedsHelpArrowButton,
  NeedsHelpDetailsSection,
  NeedsHelpLessonDetailsBody,
} from './parent/NeedsHelpDetailsAccordion';
import { ThemeToggleButton } from './ThemeToggleButton';
import {
  EduParentLogo,
  SubjectBannerIllustration,
  getSubjectBannerBg,
} from './student/EduIcons';
import { SubjectLessonsView } from './student/SubjectLessonsView';

type PortalTab = 'linking' | 'profile' | 'sessions' | 'security';

interface AccountPortalProps {
  profile: UserProfile;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  sessions: SignInSession[];
  sessionsLoading: boolean;
  sessionsError: string | null;
  links: ParentStudentLink[];
  linksLoading: boolean;
  linksError: string | null;
  activeGeneratedCode: GeneratedLinkCodeResult | null;
  onGenerateNewParentCode: () => Promise<void>;
  onSubmitStudentCode: (rawCode: string) => Promise<void>;
  onUpdateLinkStatus: (linkId: string, nextStatus: 'approved' | 'rejected' | 'revoked') => Promise<void>;
  onRefreshLinks: () => Promise<void>;
  onSavePreferences: (input: { nickname: string; bio: string }) => Promise<void>;
  onUpdateGradeLevel?: (gradeLevel: string) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onRefreshSessions: () => Promise<void>;
  onStudentUnlink?: (link: ParentStudentLink) => Promise<void>;
  onResendVerification?: () => Promise<void>;
  onChangePassword?: (currentPassword: string, newPassword: string) => Promise<void>;
  onDeleteAccount?: (currentPassword?: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenPricing?: () => void;
  onOpenLanding?: () => void;
  embeddedInWorkspace?: boolean;
}

function formatArabicDateTime(ms: number): string {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms));
  } catch {
    return new Date(ms).toLocaleString();
  }
}

function formatLinkStatusText(status: ParentStudentLink['status']): {
  label: string;
  tone: string;
} {
  switch (status) {
    case 'approved':
      return { label: 'مرتبط ومفعّل', tone: 'text-emerald-700 dark:text-emerald-400' };
    case 'rejected':
      return { label: 'مرفوض', tone: 'text-red-700 dark:text-red-400' };
    case 'revoked':
      return { label: 'تم إلغاء الربط', tone: 'text-slate-600 dark:text-slate-400' };
    default:
      return { label: 'بانتظار موافقة ولي الأمر', tone: 'text-amber-700 dark:text-amber-400' };
  }
}

export function AccountPortal({
  profile,
  theme,
  onToggleTheme,
  sessions,
  sessionsLoading,
  sessionsError,
  links,
  linksLoading,
  linksError,
  activeGeneratedCode,
  onGenerateNewParentCode,
  onSubmitStudentCode,
  onUpdateLinkStatus,
  onRefreshLinks,
  onSavePreferences,
  onUpdateGradeLevel,
  onDeleteSession,
  onRefreshSessions,
  onStudentUnlink,
  onResendVerification,
  onChangePassword,
  onDeleteAccount,
  onSignOut,
  onOpenPricing,
  onOpenLanding,
  embeddedInWorkspace = false,
}: AccountPortalProps) {
  const [activeTab, setActiveTab] = useState<PortalTab>('linking');
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [copiedUid, setCopiedUid] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [isSigningOut, setIsSigningOut] = useState(false);

  const initialGradeOpt = findGradeOption(profile.gradeLevel);
  const [nickname, setNickname] = useState(profile.nickname);
  const [bio, setBio] = useState(profile.bio);
  const [draftStageId, setDraftStageId] = useState<EducationStageId>(initialGradeOpt.stageId);
  const [draftGradeLevel, setDraftGradeLevel] = useState<string>(initialGradeOpt.gradeLevel);
  const [isSaving, setIsSaving] = useState(false);
  const [saveFeedback, setSaveFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [deletingSessionId, setDeletingSessionId] = useState<string | null>(null);

  const [studentCodeInput, setStudentCodeInput] = useState('');
  const [linkActionBusy, setLinkActionBusy] = useState(false);
  const [linkFeedback, setLinkFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  const [verifyBusy, setVerifyBusy] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordFeedback, setPasswordFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deleteConfirmText, setDeleteConfirmText] = useState('');
  const [deletePassword, setDeletePassword] = useState('');
  const [deleteBusy, setDeleteBusy] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const isEmailVerified = Boolean(auth.currentUser?.emailVerified);

  const [inspectedStudent, setInspectedStudent] = useState<{ uid: string; name: string } | null>(null);
  const [inspectedGradeLevel, setInspectedGradeLevel] = useState<string>(ALGERIA_2AM_GRADE_LEVEL);
  const [inspectedGradeManual, setInspectedGradeManual] = useState(false);
  const [inspectedSubjects, setInspectedSubjects] = useState<SubjectItem[]>(
    DEFAULT_CURRICULUM_SUBJECTS,
  );
  const [inspectedSubjectId, setInspectedSubjectId] = useState<string | null>(null);
  const [inspectedProgress, setInspectedProgress] = useState<Record<string, LessonProgressRecord>>(
    {},
  );
  const [inspectedError, setInspectedError] = useState<string | null>(null);
  const [inspectedRetryKey, setInspectedRetryKey] = useState(0);
  const inspectedGradeManualRef = useRef(inspectedGradeManual);
  const inspectedRetryAttemptRef = useRef(0);
  inspectedGradeManualRef.current = inspectedGradeManual;
  const [expandedNeedsHelpSubjects, setExpandedNeedsHelpSubjects] = useState<
    Record<string, boolean>
  >({});
  const [expandedRecentUpdateIds, setExpandedRecentUpdateIds] = useState<
    Record<string, boolean>
  >({});

  const toggleInspectedNeedsHelpSubject = (subjectId: string, scrollIntoView: boolean = false) => {
    setExpandedNeedsHelpSubjects((prev) => {
      const nextOpen = !prev[subjectId];
      if (nextOpen && scrollIntoView && typeof document !== 'undefined') {
        window.requestAnimationFrame(() => {
          document
            .getElementById('needs-help-details-section')
            ?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        });
      }
      return {
        ...prev,
        [subjectId]: nextOpen,
      };
    });
  };

  const toggleInspectedRecentUpdate = (progressId: string) => {
    setExpandedRecentUpdateIds((prev) => ({
      ...prev,
      [progressId]: !prev[progressId],
    }));
  };

  useEffect(() => {
    setNickname(profile.nickname);
    setBio(profile.bio);
    const opt = findGradeOption(profile.gradeLevel);
    setDraftStageId(opt.stageId);
    setDraftGradeLevel(opt.gradeLevel);
  }, [profile.nickname, profile.bio, profile.gradeLevel]);

  useEffect(() => {
    if (!inspectedStudent || profile.role !== 'parent') return;
    let active = true;
    setInspectedError(null);
    setInspectedSubjects(getDefaultSubjectsForGrade(inspectedGradeLevel));

    void (async () => {
      try {
        const list = await loadOrSeedSubjects(profile.uid, inspectedGradeLevel);
        if (active && list.length > 0) {
          setInspectedSubjects(list);
        }
      } catch (error) {
        if (active) {
          setInspectedError(
            error instanceof Error ? error.message : 'تعذّر تحميل المواد الدراسية.',
          );
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [inspectedStudent, inspectedGradeLevel, profile.role, profile.uid]);

  useEffect(() => {
    if (!inspectedStudent || profile.role !== 'parent') return;
    let active = true;
    let retryTimer: number | null = null;
    if (inspectedRetryKey === 0) {
      setInspectedProgress({});
      setExpandedNeedsHelpSubjects({});
      setExpandedRecentUpdateIds({});
    }
    setInspectedError(null);

    const unsubscribe = subscribeStudentLessonProgress(
      inspectedStudent.uid,
      (map) => {
        if (!active) return;
        inspectedRetryAttemptRef.current = 0;
        setInspectedError(null);
        setInspectedProgress(map);
        if (!inspectedGradeManualRef.current) {
          const inferred = detectGradeLevelFromProgressRecords(Object.values(map));
          if (inferred) {
            setInspectedGradeLevel(inferred);
          }
        }
      },
      (error) => {
        if (!active) return;
        setInspectedError(formatLessonSyncErrorArabic(error, 'parent'));
        const attempt = inspectedRetryAttemptRef.current;
        if (shouldRetryProgressListener(attempt)) {
          inspectedRetryAttemptRef.current = attempt + 1;
          retryTimer = window.setTimeout(() => {
            if (active) {
              setInspectedRetryKey((prev) => prev + 1);
            }
          }, getSyncRetryDelayMs(attempt));
        }
      },
    );

    return () => {
      active = false;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      unsubscribe();
    };
  }, [inspectedStudent?.uid, profile.role, inspectedRetryKey]);

  const handleCopyUid = async () => {
    try {
      await navigator.clipboard.writeText(profile.uid);
      setCopiedUid(true);
      window.setTimeout(() => setCopiedUid(false), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const handleCopyLinkCode = async () => {
    if (!activeGeneratedCode) return;
    try {
      await navigator.clipboard.writeText(activeGeneratedCode.plaintextCode);
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    } catch {
      // Ignore if clipboard blocked
    }
  };

  const handleIssueCodeClick = async () => {
    setLinkFeedback(null);
    setLinkActionBusy(true);
    try {
      await onGenerateNewParentCode();
      setLinkFeedback({
        type: 'success',
        text: 'تم إصدار رمز ربط جديد وإلغاء أي رمز سابق.',
      });
    } catch (error) {
      setLinkFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'تعذّر إصدار رمز الربط.',
      });
    } finally {
      setLinkActionBusy(false);
    }
  };

  const handleStudentLinkSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLinkFeedback(null);
    setLinkActionBusy(true);
    try {
      await onSubmitStudentCode(studentCodeInput);
      setStudentCodeInput('');
      setLinkFeedback({
        type: 'success',
        text: 'تم إرسال طلب الربط إلى ولي الأمر بانتظار موافقته.',
      });
    } catch (error) {
      setLinkFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'تعذّر إرسال طلب الربط.',
      });
    } finally {
      setLinkActionBusy(false);
    }
  };

  const handleLinkDecision = async (
    linkId: string,
    nextStatus: 'approved' | 'rejected' | 'revoked',
  ) => {
    setLinkFeedback(null);
    setLinkActionBusy(true);
    try {
      await onUpdateLinkStatus(linkId, nextStatus);
    } catch (error) {
      setLinkFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'تعذّر تحديث حالة الربط.',
      });
    } finally {
      setLinkActionBusy(false);
    }
  };

  const handleSubmitPreferences = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaveFeedback(null);

    const validation = sanitizeProfilePreferences({ nickname, bio });
    if (!validation.valid) {
      setSaveFeedback({
        type: 'error',
        text: validation.errors.nickname || validation.errors.bio || 'تأكد من صحة الحقول المدخلة.',
      });
      return;
    }

    setIsSaving(true);
    try {
      await onSavePreferences(validation.data);
      if (profile.role === 'student' && onUpdateGradeLevel && draftGradeLevel !== profile.gradeLevel) {
        await onUpdateGradeLevel(draftGradeLevel);
      }
      setSaveFeedback({
        type: 'success',
        text: 'تم حفظ تفضيلات حسابك والمستوى الدراسي بنجاح.',
      });
    } catch (error) {
      setSaveFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'تعذّر حفظ التعديلات. حاول مرة أخرى.',
      });
    } finally {
      setIsSaving(false);
    }
  };

  const handleRemoveSession = async (sessionId: string) => {
    setDeletingSessionId(sessionId);
    try {
      await onDeleteSession(sessionId);
    } finally {
      setDeletingSessionId(null);
    }
  };

  const handleSignOutClick = async () => {
    setIsSigningOut(true);
    try {
      await onSignOut();
    } finally {
      setIsSigningOut(false);
    }
  };

  const effectiveDisplayName = profile.nickname || profile.displayName;
  const avatarInitial = effectiveDisplayName.trim().charAt(0).toUpperCase() || 'U';
  const roleLabel = profile.role === 'parent' ? 'حساب ولي أمر' : 'حساب تلميذ';
  const pdfAllowed = canAccessPdf(profile);
  const effectivePlan = getEffectivePlan(profile);
  const maxLinkedStudents = getMaxLinkedStudents(profile);
  const approvedLinkedCount = links.filter((link) => link.status === 'approved').length;
  const planStatusLabel = formatSubscriptionStatusArabic(profile);
  const isPendingPaidPlan =
    profile.subscriptionStatus === 'pending_payment' &&
    (profile.requestedPlan === 'pro' || profile.requestedPlan === 'premium');

  if (profile.role === 'parent' && inspectedStudent) {
    const isApprovedInspected = links.some(
      (link) => link.status === 'approved' && link.studentUid === inspectedStudent.uid,
    );
    const activeInspectedSubject = inspectedSubjects.find(
      (item) => item.subjectId === inspectedSubjectId,
    );

    if (activeInspectedSubject) {
      return (
        <SubjectLessonsView
          subject={activeInspectedSubject}
          progressById={inspectedProgress}
          readOnly={true}
          studentLabel={inspectedStudent.name}
          gradeLevel={inspectedGradeLevel}
          studentUid={inspectedStudent.uid}
          canSummarize={isApprovedInspected}
          canAccessPdf={pdfAllowed}
          onOpenPricing={onOpenPricing}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onBack={() => setInspectedSubjectId(null)}
          onToggleLesson={async () => {}}
          embeddedInWorkspace={embeddedInWorkspace}
        />
      );
    }

    const recentStudentUpdates = getRecentLessonUpdates(Object.values(inspectedProgress), 8);

    return (
      <div
        className={
          embeddedInWorkspace
            ? 'text-[#0F172A] dark:text-slate-100'
            : 'min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 transition-colors'
        }
      >
        {!embeddedInWorkspace && (
          <header className="sticky top-0 z-30 border-b border-slate-200/85 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => {
                    setInspectedStudent(null);
                    setInspectedSubjectId(null);
                  }}
                  aria-label="العودة إلى حساب ولي الأمر"
                  className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0"
                >
                  <ArrowRight className="w-4 h-4 text-[#0F172A] dark:text-white" aria-hidden="true" />
                </button>
                <div className="min-w-0">
                  <h1
                    data-clarity-mask="true"
                    className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white truncate"
                  >
                    متابعة التلميذ: {inspectedStudent.name}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                    عرض الوحدات والدروس وحالة الفهم (للقراءة فقط)
                  </p>
                </div>
              </div>

              {theme && onToggleTheme && (
                <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
              )}
            </div>
          </header>
        )}

        <main
          data-clarity-mask="true"
          className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7 pb-10 space-y-6"
        >
          {embeddedInWorkspace && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  setInspectedStudent(null);
                  setInspectedSubjectId(null);
                }}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:border-[#174A7E] dark:hover:border-blue-400 text-xs font-semibold text-[#0F172A] dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer transition-colors"
              >
                <ArrowRight className="w-4 h-4 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                <span>العودة إلى حسابي</span>
              </button>
              <div className="text-left min-w-0">
                <h1 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white truncate">
                  متابعة التلميذ: {inspectedStudent.name}
                </h1>
              </div>
            </div>
          )}

          <div
            role="note"
            className="rounded-2xl bg-blue-50/75 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 p-4 text-xs sm:text-sm text-[#174A7E] dark:text-blue-200 leading-relaxed"
          >
            يعرض هذا القسم الدروس التي حدد ابنك فيها حالة فهمه مباشرة، ولا يمكن تعديلها من حساب ولي الأمر.
          </div>

          <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-4 sm:p-5 space-y-3">
            <p className="text-xs font-bold text-[#0F172A] dark:text-white">
              عرض فهرس مستوى: {inspectedGradeLevel}
            </p>
            <div className="flex flex-wrap gap-2">
              {EDUCATION_STAGES.map((stage) => (
                <div key={stage.id} className="flex flex-wrap items-center gap-1.5">
                  <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400 px-1.5">
                    {stage.shortLabel}:
                  </span>
                  {stage.grades.map((g) => (
                    <button
                      key={g.code}
                      type="button"
                      onClick={() => {
                        setInspectedGradeManual(true);
                        setInspectedSubjectId(null);
                        setInspectedGradeLevel(g.gradeLevel);
                      }}
                      className={`min-h-[34px] px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        inspectedGradeLevel === g.gradeLevel
                          ? 'bg-[#174A7E] border-[#174A7E] text-white'
                          : 'bg-slate-50 dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      {g.shortLabel}
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </div>

          {inspectedError && (
            <div
              role="alert"
              className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 p-4 text-xs sm:text-sm text-red-900 dark:text-red-200 flex flex-wrap items-center justify-between gap-3"
            >
              <span>{inspectedError}</span>
              <button
                type="button"
                onClick={() => {
                  inspectedRetryAttemptRef.current = 0;
                  setInspectedError(null);
                  setInspectedRetryKey((prev) => prev + 1);
                }}
                className="min-h-[36px] px-3.5 py-1 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors"
              >
                إعادة المحاولة
              </button>
            </div>
          )}

          <section aria-labelledby="parent-student-subjects-heading" className="space-y-4">
            <h2
              id="parent-student-subjects-heading"
              className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white"
            >
              فهرس المواد للتلميذ
            </h2>

            <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {inspectedSubjects.map((subject) => {
                const counts = countLessonStatusesForSubject(subject, inspectedProgress);
                const unitCount = groupLessonsByUnit(subject.lessons).length;
                const subjectAccordionOpen = Boolean(expandedNeedsHelpSubjects[subject.subjectId]);
                const subjectPct =
                  counts.total > 0 ? Math.round((counts.understood / counts.total) * 100) : 0;

                return (
                  <div
                    key={subject.subjectId}
                    className="group bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 hover:border-[#174A7E]/60 dark:hover:border-blue-400/60 overflow-hidden transition-colors flex flex-col min-w-0"
                  >
                    <button
                      type="button"
                      onClick={() => setInspectedSubjectId(subject.subjectId)}
                      className="text-right flex-1 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
                    >
                      <div
                        className={`w-full h-24 sm:h-32 ${getSubjectBannerBg(subject.iconKey)} flex items-center justify-center p-2.5 sm:p-4 relative overflow-hidden`}
                      >
                        <SubjectBannerIllustration
                          iconKey={subject.iconKey}
                          className="w-20 h-16 sm:w-28 sm:h-20 group-hover:scale-[1.03] transition-transform"
                        />
                        {subject.verificationStatus === 'partial' && (
                          <span className="absolute top-2 left-2 rounded-md bg-white/85 dark:bg-slate-900/80 text-amber-800 dark:text-amber-300 px-1.5 py-0.5 text-[10px] font-semibold">
                            حسب التدرج
                          </span>
                        )}
                      </div>

                      <div className="w-full p-3.5 sm:p-4 bg-white dark:bg-[#0F172A] space-y-2.5 flex-1 flex flex-col justify-between min-w-0">
                        <div className="space-y-1">
                          <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white truncate">
                            {subject.title}
                          </h3>
                          <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                            {formatUnitCountArabic(unitCount)} · {formatLessonCountArabic(subject.lessonCount)}
                          </p>
                        </div>

                        <div className="space-y-1.5 pt-1">
                          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all"
                              style={{ width: `${subjectPct}%` }}
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-1 text-[11px] font-semibold tabular-nums">
                            <span className="text-emerald-700 dark:text-emerald-400">
                              فهمت {counts.understood}/{counts.total}
                            </span>
                            {counts.needsHelp > 0 && (
                              <span className="text-rose-700 dark:text-rose-300">
                                مساعدة: {counts.needsHelp}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    </button>

                    {counts.needsHelp > 0 && (
                      <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-rose-50/45 dark:bg-rose-950/20 flex items-center justify-between gap-2 min-w-0">
                        <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 truncate">
                          تفاصيل لم أفهم ({counts.needsHelp})
                        </span>
                        <NeedsHelpArrowButton
                          expanded={subjectAccordionOpen}
                          onToggle={() => toggleInspectedNeedsHelpSubject(subject.subjectId, true)}
                          controlsId={`needs-help-subject-panel-${subject.subjectId}`}
                          ariaLabel={`${subjectAccordionOpen ? 'إغلاق' : 'عرض'} تفاصيل الدروس التي لم يفهمها التلميذ في ${subject.title}`}
                          compact
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>

          <NeedsHelpDetailsSection
            subjects={inspectedSubjects}
            progressById={inspectedProgress}
            hasLinkedStudent={true}
            studentName={inspectedStudent.name}
            gradeLevel={inspectedGradeLevel}
            studentUid={inspectedStudent.uid}
            canSummarize={isApprovedInspected}
            canAccessPdf={pdfAllowed}
            onOpenPricing={onOpenPricing}
            showTextbookPage={true}
            expandedSubjectIds={expandedNeedsHelpSubjects}
            onToggleSubject={(subjectId) => toggleInspectedNeedsHelpSubject(subjectId, false)}
            onOpenSubject={(subjectId) => setInspectedSubjectId(subjectId)}
          />

          <section aria-labelledby="parent-student-activity-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="parent-student-activity-heading"
                className="text-base font-bold text-[#0F172A] dark:text-white"
              >
                آخر التحديثات
              </h2>
              {recentStudentUpdates.length > 0 && (
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {recentStudentUpdates.length} تحديثات مسجلة
                </span>
              )}
            </div>

            <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
              {recentStudentUpdates.length > 0 ? (
                recentStudentUpdates.map((item) => {
                  const status = resolveLessonStatus(item);
                  const isUnderstood = status === 'understood';
                  const isNeedsHelp = status === 'needs_help';
                  const updateDetailsOpen = Boolean(expandedRecentUpdateIds[item.progressId]);
                  const updatePanelId = `portal-recent-update-needs-help-${item.progressId}`;

                  return (
                    <div key={item.progressId} className="p-4 space-y-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                            isUnderstood
                              ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-400'
                              : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-400'
                          }`}
                        >
                          {isUnderstood ? (
                            <Check className="w-5 h-5 stroke-[2.25]" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="text-sm font-bold text-[#0F172A] dark:text-white">
                                {item.subjectTitle}
                              </span>
                              <span
                                className={`text-[11px] font-semibold ${
                                  isUnderstood
                                    ? 'text-emerald-700 dark:text-emerald-400'
                                    : 'text-rose-700 dark:text-rose-400'
                                }`}
                              >
                                · {formatLessonStatusArabic(status)}
                              </span>
                              {isNeedsHelp && (
                                <NeedsHelpArrowButton
                                  expanded={updateDetailsOpen}
                                  onToggle={() => toggleInspectedRecentUpdate(item.progressId)}
                                  controlsId={updatePanelId}
                                  ariaLabel={`${updateDetailsOpen ? 'إغلاق' : 'عرض'} تفاصيل مشكلة ${item.lessonTitle}`}
                                  compact
                                />
                              )}
                            </div>
                            <span className="text-xs text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                              {formatRelativeTimeArabic(item.updatedAtMs)}
                            </span>
                          </div>

                          {item.unitTitle && (
                            <p className="text-xs font-medium text-[#174A7E] dark:text-blue-400 truncate">
                              {item.unitTitle}
                            </p>
                          )}

                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300">
                            <span className="truncate">{item.lessonTitle}</span>
                            <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                              {formatArabicDateTimeShort(item.updatedAtMs)}
                            </span>
                          </div>
                        </div>
                      </div>

                      {isNeedsHelp && updateDetailsOpen && (
                        <div id={updatePanelId} className="pr-0 sm:pr-12">
                          <NeedsHelpLessonDetailsBody
                            record={item}
                            includeSubject={true}
                            gradeLevel={inspectedGradeLevel}
                            studentUid={inspectedStudent.uid}
                            canSummarize={isApprovedInspected}
                            canAccessPdf={pdfAllowed}
                            onOpenPricing={onOpenPricing}
                            showTextbookPage={true}
                          />
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="w-full p-6 text-center text-xs text-slate-500 dark:text-slate-400">
                  لم يسجّل التلميذ حالة فهم أي درس بعد.
                </p>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  const tabs: Array<{ id: PortalTab; label: string }> = [
    { id: 'linking', label: 'الربط العائلي' },
    { id: 'profile', label: 'الملف الشخصي' },
    { id: 'sessions', label: 'سجل الجلسات' },
    { id: 'security', label: 'أمان الدخول' },
  ];

  return (
    <div
      className={
        embeddedInWorkspace
          ? 'text-[#0F172A] dark:text-slate-100 flex flex-col'
          : 'min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors'
      }
    >
      {!embeddedInWorkspace && (
        <header className="bg-white/95 dark:bg-[#0F172A]/95 border-b border-slate-200/85 dark:border-slate-800 backdrop-blur-md transition-colors">
          <div className="max-w-6xl mx-auto px-3.5 sm:px-6 py-3 sm:py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
                <EduParentLogo className="w-7 h-7" />
              </div>
              <div className="leading-tight">
                <span className="block text-base font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap">
                  EduParent
                </span>
                <span className="block text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                  {profile.role === 'parent' ? 'حساب ولي الأمر' : 'إدارة الحساب'}
                </span>
              </div>
            </div>

            <nav
              aria-label="أقسام الحساب"
              className="hidden md:flex items-center gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-[#0F172A] text-[#174A7E] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>

            <div className="flex items-center gap-2 shrink-0">
              {theme && onToggleTheme && (
                <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
              )}

              <button
                type="button"
                onClick={() => void handleSignOutClick()}
                disabled={isSigningOut}
                aria-label="تسجيل الخروج"
                className="min-h-[40px] px-3 sm:px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] disabled:opacity-60"
              >
                {isSigningOut ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                )}
                <span className="hidden min-[400px]:inline">تسجيل الخروج</span>
              </button>
            </div>
          </div>

          <nav
            aria-label="تصفح الأقسام على الجوال"
            className="md:hidden px-3 pb-2.5 grid grid-cols-2 min-[420px]:grid-cols-4 gap-1.5 border-t border-slate-100 dark:border-slate-800 pt-2"
          >
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`min-h-[40px] px-2 rounded-lg text-xs font-semibold whitespace-nowrap text-center cursor-pointer transition-colors ${
                  activeTab === tab.id
                    ? 'bg-[#174A7E] text-white'
                    : 'bg-slate-50 dark:bg-slate-900/70 text-slate-600 dark:text-slate-300'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </nav>
        </header>
      )}

      <main
        data-clarity-mask="true"
        className="flex-1 max-w-6xl w-full mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7 pb-8 space-y-6"
      >
        {embeddedInWorkspace && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
                  حسابي وإدارة الربط
                </h1>
                <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  إدارة الربط العائلي، بيانات الملف الشخصي، واشتراك الحساب
                </p>
              </div>

              <button
                type="button"
                onClick={() => void handleSignOutClick()}
                disabled={isSigningOut}
                aria-label="تسجيل الخروج"
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:bg-rose-50 dark:hover:bg-rose-950/30 hover:border-rose-200 dark:hover:border-rose-800/60 text-slate-700 dark:text-slate-200 hover:text-rose-700 dark:hover:text-rose-300 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
              >
                {isSigningOut ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <LogOut className="w-4 h-4" aria-hidden="true" />
                )}
                <span>تسجيل الخروج</span>
              </button>
            </div>

            <nav
              aria-label="أقسام الحساب"
              className="grid grid-cols-2 sm:inline-flex gap-1.5 sm:gap-1 p-1.5 rounded-2xl bg-slate-200/65 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
            >
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={activeTab === tab.id ? 'page' : undefined}
                  className={`min-h-[40px] px-3.5 sm:px-4 py-1.5 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    activeTab === tab.id
                      ? 'bg-white dark:bg-[#0F172A] text-[#174A7E] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </nav>
          </div>
        )}

        {/* Account Summary Card */}
        <section
          aria-label="ملخص الحساب المتصل"
          className="bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-7 flex flex-col sm:flex-row sm:items-center justify-between gap-4 sm:gap-6"
        >
          <div className="flex items-center gap-4 min-w-0">
            {profile.photoURL && !avatarFailed ? (
              <img
                src={profile.photoURL}
                alt={`الصورة الشخصية لحساب ${effectiveDisplayName}`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-16 h-16 rounded-2xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-2xl bg-[#174A7E] text-white flex items-center justify-center text-xl font-bold shrink-0">
                {avatarInitial}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white truncate">
                {effectiveDisplayName}
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 font-mono truncate" dir="ltr">
                {profile.email}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                <span className="font-semibold text-[#174A7E] dark:text-blue-400">{roleLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  {profile.providerId === 'google.com' && <GoogleLogo className="w-3.5 h-3.5" />}
                  <span>
                    {profile.providerId === 'google.com'
                      ? 'حساب Google (موثّق)'
                      : isEmailVerified
                        ? 'بريد إلكتروني مؤكّد'
                        : 'بريد إلكتروني غير مؤكّد بعد'}
                  </span>
                </span>
                {profile.providerId === 'password' && !isEmailVerified && onResendVerification && (
                  <button
                    type="button"
                    disabled={verifyBusy}
                    onClick={() => {
                      setVerifyBusy(true);
                      setVerifyFeedback(null);
                      void onResendVerification()
                        .then(() => {
                          setVerifyFeedback({
                            type: 'success',
                            text: 'تم إرسال رابط التأكيد إلى بريدك الإلكتروني.',
                          });
                        })
                        .catch((err) => {
                          setVerifyFeedback({
                            type: 'error',
                            text: formatAuthErrorArabic(err instanceof Error ? err.message : 'error'),
                          });
                        })
                        .finally(() => setVerifyBusy(false));
                    }}
                    className="text-[11px] font-bold text-[#174A7E] dark:text-blue-400 underline cursor-pointer disabled:opacity-60"
                  >
                    {verifyBusy ? 'جارٍ الإرسال...' : 'إرسال رابط التأكيد'}
                  </button>
                )}
              </div>
              {verifyFeedback && (
                <p
                  role="status"
                  className={`text-[11px] font-medium pt-1 ${
                    verifyFeedback.type === 'success'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {verifyFeedback.text}
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyUid()}
              className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 hover:bg-slate-100 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-100 text-xs font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
            >
              {copiedUid ? (
                <>
                  <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>تم نسخ المعرّف</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-500 dark:text-slate-300" aria-hidden="true" />
                  <span>نسخ معرّف الحساب</span>
                </>
              )}
            </button>
          </div>
        </section>

        {/* Plan & Subscription Summary */}
        <section
          aria-label="ملخص الخطة والاشتراك"
          className="bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4"
        >
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-sm font-bold text-[#0F172A] dark:text-white">
                الخطة الحالية
              </h2>
              <span className="text-xs font-bold text-[#174A7E] dark:text-blue-400">
                {planStatusLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {profile.role === 'parent'
                ? effectivePlan === 'premium'
                  ? `الأبناء المرتبطون: ${approvedLinkedCount} (متعدد التلاميذ حتى ${maxLinkedStudents}) · الكتب المدرسية PDF مفعّلة`
                  : `الأبناء المرتبطون: ${approvedLinkedCount}/${maxLinkedStudents} · الكتب المدرسية PDF ${pdfAllowed ? 'مفعّلة' : 'غير متاحة في الخطة المجانية'}`
                : pdfAllowed
                  ? 'عرض الكتب المدرسية PDF مفعّل ضمن هذا الحساب.'
                  : 'تتيح الخطة المجانية Free متابعة الدروس وإرسال الملاحظات بدون الكتب المدرسية PDF.'}
            </p>
            {isPendingPaidPlan && (
              <p className="text-xs text-amber-800 dark:text-amber-300">
                يمكنك الآن تفعيل خطة {profile.requestedPlan === 'premium' ? 'Premium' : 'Pro'} مجاناً مباشرة من صفحة الاشتراكات دون أي دفع.
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {onOpenPricing && (
              <button
                type="button"
                onClick={onOpenPricing}
                className="min-h-[42px] px-4 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                عرض خطط الاشتراك
              </button>
            )}
            {onOpenLanding && (
              <button
                type="button"
                onClick={onOpenLanding}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-100 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
              >
                الصفحة الرئيسية
              </button>
            )}
          </div>
        </section>

        {activeTab === 'linking' && (
          <section aria-labelledby="linking-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
              {profile.role === 'parent' ? (
                <>
                  <div className="space-y-1">
                    <h2 id="linking-heading" className="text-base font-bold text-[#0F172A] dark:text-white">
                      رمز الربط الخاص بولي الأمر
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      أعطِ الرمز لابنك لإدخاله في حسابه. لا يُحفظ الرمز كنص واضح في قاعدة البيانات حفاظاً على الأمان.
                    </p>
                  </div>

                  {activeGeneratedCode ? (
                    <div className="space-y-3">
                      <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-center">
                        <span
                          dir="ltr"
                          className="font-mono text-2xl font-bold tracking-wider text-[#174A7E] dark:text-blue-300 select-all"
                        >
                          {activeGeneratedCode.plaintextCode}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 text-center tabular-nums">
                        ينتهي في: {formatArabicDateTime(activeGeneratedCode.expiresAtMs)}
                      </p>
                      <button
                        type="button"
                        onClick={() => void handleCopyLinkCode()}
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-[#0F172A] dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                            <span>تم نسخ الرمز</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-slate-500 dark:text-slate-300" aria-hidden="true" />
                            <span>نسخ رمز الربط</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {profile.activeLinkCodeExpiresAtMs &&
                      profile.activeLinkCodeExpiresAtMs > Date.now()
                        ? `يوجد رمز ربط نشط حالياً (صالح حتى ${formatArabicDateTime(
                            profile.activeLinkCodeExpiresAtMs,
                          )}). يمكنك إصدار رمز جديد لعرضه ونسخه.`
                        : 'لا يوجد رمز نشط حالياً. اضغط على الزر أدناه لإصدار رمز ربط جديد.'}
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => void handleIssueCodeClick()}
                    disabled={linkActionBusy}
                    className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                  >
                    {linkActionBusy ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <RefreshCw className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>إصدار رمز ربط جديد</span>
                  </button>
                </>
              ) : (
                <>
                  <div className="space-y-1">
                    <h2 id="linking-heading" className="text-base font-bold text-[#0F172A] dark:text-white">
                      الربط بحساب ولي الأمر
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      أدخل الرمز المكوّن من 8 أحرف وأرقام الذي أرسله لك ولي أمرك لإرسال طلب ربط.
                    </p>
                  </div>

                  <form onSubmit={(e) => void handleStudentLinkSubmit(e)} className="space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="portal-parent-code" className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                        رمز ولي الأمر
                      </label>
                      <div className="relative">
                        <input
                          id="portal-parent-code"
                          type="text"
                          dir="ltr"
                          value={studentCodeInput}
                          onChange={(e) => setStudentCodeInput(e.target.value.toUpperCase())}
                          placeholder="XXXX-XXXX"
                          maxLength={12}
                          disabled={linkActionBusy}
                          className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 font-mono text-base tracking-widest text-center text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
                        />
                        <KeyRound
                          className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={linkActionBusy || studentCodeInput.trim().length === 0}
                      className="w-full min-h-[44px] px-5 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                    >
                      {linkActionBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                      <span>إرسال طلب الربط</span>
                    </button>
                  </form>
                </>
              )}

              {linkFeedback && (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    linkFeedback.type === 'success'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {linkFeedback.text}
                </p>
              )}
            </div>

            <div className="lg:col-span-7 bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl overflow-hidden">
              <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="space-y-0.5 min-w-0">
                  <div className="flex items-center gap-2.5">
                    <Users className="w-4 h-4 text-[#174A7E] dark:text-blue-400 shrink-0" aria-hidden="true" />
                    <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
                      {profile.role === 'parent' ? 'طلبات الربط والأبناء' : 'حالة الربط بولي الأمر'}
                    </h2>
                  </div>
                  {profile.role === 'parent' && (
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                      {effectivePlan === 'premium'
                        ? `عدد الأبناء المرتبطين: ${approvedLinkedCount} (الحد الأقصى ${maxLinkedStudents})`
                        : `حد الخطة الحالية: ${approvedLinkedCount}/${maxLinkedStudents} تلميذ`}
                    </p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshLinks()}
                  disabled={linksLoading}
                  className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer shrink-0 transition-colors"
                >
                  تحديث
                </button>
              </div>

              {linksLoading ? (
                <div className="p-6 space-y-3" aria-busy="true">
                  <div className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                  <div className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                </div>
              ) : linksError ? (
                <div className="p-8 text-center text-sm text-red-700 dark:text-red-400">{linksError}</div>
              ) : links.length === 0 ? (
                <div className="p-10 text-center space-y-1.5">
                  <p className="text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                    {profile.role === 'parent'
                      ? 'لا توجد طلبات ربط أو أبناء مرتبطين بعد'
                      : 'لم تقم بإرسال طلب ربط بعد'}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {profile.role === 'parent'
                      ? 'عندما يُدخل ابنك رمز الربط في حسابه، سيظهر طلبه هنا للموافقة.'
                      : 'أدخل رمز ولي الأمر في الخانة المجاورة لإرسال طلب الربط.'}
                  </p>
                </div>
              ) : (
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {links.map((link) => {
                    const statusInfo = formatLinkStatusText(link.status);
                    return (
                      <li
                        key={link.linkId}
                        className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                            {profile.role === 'parent' ? link.studentName : link.parentName}
                          </p>
                          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                            <span className={`font-semibold ${statusInfo.tone}`}>
                              {statusInfo.label}
                            </span>
                            <span aria-hidden="true">·</span>
                            <span className="tabular-nums">
                              {formatArabicDateTime(link.updatedAtMs)}
                            </span>
                          </div>
                        </div>

                        {profile.role === 'parent' && link.status === 'pending' && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => void handleLinkDecision(link.linkId, 'approved')}
                              disabled={linkActionBusy}
                              className="flex-1 sm:flex-initial min-h-[40px] px-4 py-1.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>قبول</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLinkDecision(link.linkId, 'rejected')}
                              disabled={linkActionBusy}
                              className="flex-1 sm:flex-initial min-h-[40px] px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>رفض</span>
                            </button>
                          </div>
                        )}

                        {profile.role === 'parent' && link.status === 'approved' && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => {
                                const initialStudentGrade = findGradeOption(link.studentGradeLevel).gradeLevel;
                                setInspectedSubjectId(null);
                                setInspectedGradeManual(false);
                                setInspectedGradeLevel(initialStudentGrade);
                                setInspectedSubjects(getDefaultSubjectsForGrade(initialStudentGrade));
                                setInspectedStudent({
                                  uid: link.studentUid,
                                  name: link.studentName,
                                });
                              }}
                              className="flex-1 sm:flex-initial min-h-[40px] px-4 py-1.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                            >
                              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>متابعة الدروس</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLinkDecision(link.linkId, 'revoked')}
                              disabled={linkActionBusy}
                              className="flex-1 sm:flex-initial min-h-[40px] px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer transition-colors"
                            >
                              إلغاء الربط
                            </button>
                          </div>
                        )}

                        {profile.role === 'student' && link.status === 'approved' && onStudentUnlink && (
                          <div className="flex flex-wrap items-center gap-2 shrink-0 w-full sm:w-auto">
                            <button
                              type="button"
                              onClick={() => {
                                setLinkActionBusy(true);
                                setLinkFeedback(null);
                                void onStudentUnlink(link)
                                  .then(() => {
                                    setLinkFeedback({
                                      type: 'success',
                                      text: 'تم فك الربط مع ولي الأمر بنجاح.',
                                    });
                                  })
                                  .catch((err) => {
                                    setLinkFeedback({
                                      type: 'error',
                                      text: err instanceof Error ? err.message : 'تعذّر فك الربط.',
                                    });
                                  })
                                  .finally(() => setLinkActionBusy(false));
                              }}
                              disabled={linkActionBusy}
                              className="min-h-[40px] px-4 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer transition-colors disabled:opacity-60"
                            >
                              فك الربط
                            </button>
                          </div>
                        )}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        )}

        {activeTab === 'profile' && (
          <section
            aria-labelledby="profile-section-heading"
            className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
          >
            <div className="lg:col-span-5 bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-5">
              <h2 id="profile-section-heading" className="text-base font-bold text-[#0F172A] dark:text-white">
                بيانات الهوية الأساسية
              </h2>

              <dl className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">نوع الحساب</dt>
                  <dd className="font-semibold text-[#174A7E] dark:text-blue-400">{roleLabel}</dd>
                </div>
                {profile.role === 'student' && (
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 shrink-0">المستوى الدراسي</dt>
                    <dd className="font-semibold text-[#0F172A] dark:text-white">
                      {findGradeOption(profile.gradeLevel).gradeLevel}
                    </dd>
                  </div>
                )}
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">الاسم المسجّل</dt>
                  <dd className="font-medium text-[#0F172A] dark:text-slate-100 truncate">{profile.displayName}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">البريد الإلكتروني</dt>
                  <dd className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate" dir="ltr">
                    {profile.email}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">تاريخ الإنشاء</dt>
                  <dd className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatArabicDateTime(profile.createdAtMs)}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">آخر تسجيل دخول</dt>
                  <dd className="text-xs text-slate-700 dark:text-slate-300 tabular-nums">
                    {formatArabicDateTime(profile.lastLoginAtMs)}
                  </dd>
                </div>
              </dl>
            </div>

            <form
              onSubmit={(e) => void handleSubmitPreferences(e)}
              className="lg:col-span-7 bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-6 space-y-6"
            >
              <div className="space-y-1">
                <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
                  تفضيلات الملف الشخصي
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  يمكنك تخصيص اسم العرض والنبذة والمستوى الدراسي المرتبط بحسابك.
                </p>
              </div>

              <div className="space-y-4">
                {profile.role === 'student' && onUpdateGradeLevel && (
                  <div className="space-y-2.5 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800">
                    <p className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                      الطور التعليمي والسنة الدراسية
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {EDUCATION_STAGES.map((stage) => (
                        <button
                          key={stage.id}
                          type="button"
                          onClick={() => {
                            setDraftStageId(stage.id);
                            const grades = getGradeOptionsForStage(stage.id);
                            if (grades.length > 0) {
                              setDraftGradeLevel(grades[0].gradeLevel);
                            }
                          }}
                          className={`min-h-[40px] px-2.5 py-1.5 rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                            draftStageId === stage.id
                              ? 'bg-[#174A7E] border-[#174A7E] text-white'
                              : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {stage.shortLabel}
                        </button>
                      ))}
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {getGradeOptionsForStage(draftStageId).map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => setDraftGradeLevel(opt.gradeLevel)}
                          className={`min-h-[38px] px-2.5 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
                            draftGradeLevel === opt.gradeLevel
                              ? 'bg-blue-50 dark:bg-blue-950/60 border-[#174A7E] dark:border-blue-400 text-[#174A7E] dark:text-blue-200 font-bold'
                              : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          {opt.shortLabel}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="nickname-input" className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                      الاسم المختصر
                    </label>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {nickname.length}/{PROFILE_LIMITS.NICKNAME_MAX}
                    </span>
                  </div>
                  <input
                    id="nickname-input"
                    type="text"
                    value={nickname}
                    maxLength={PROFILE_LIMITS.NICKNAME_MAX}
                    onChange={(e) => setNickname(e.target.value)}
                    placeholder="مثال: جواد"
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="bio-input" className="text-xs sm:text-sm font-semibold text-[#0F172A] dark:text-slate-200">
                      نبذة شخصية
                    </label>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {bio.length}/{PROFILE_LIMITS.BIO_MAX}
                    </span>
                  </div>
                  <textarea
                    id="bio-input"
                    rows={3}
                    value={bio}
                    maxLength={PROFILE_LIMITS.BIO_MAX}
                    onChange={(e) => setBio(e.target.value)}
                    placeholder="أضف ملاحظة قصيرة عن حسابك..."
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-[#0F172A] dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E] resize-y"
                  />
                </div>
              </div>

              {saveFeedback && (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    saveFeedback.type === 'success'
                      ? 'text-emerald-700 dark:text-emerald-400'
                      : 'text-red-700 dark:text-red-400'
                  }`}
                >
                  {saveFeedback.text}
                </p>
              )}

              <div className="pt-2 flex items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={isSaving}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] focus-visible:ring-offset-2"
                >
                  {isSaving && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>حفظ التعديلات</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {activeTab === 'sessions' && (
          <section
            aria-labelledby="sessions-section-heading"
            className="bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl overflow-hidden"
          >
            <div className="px-4 sm:px-6 py-4 sm:py-5 border-b border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 id="sessions-section-heading" className="text-base font-bold text-[#0F172A] dark:text-white">
                  سجل جلسات الدخول
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                  توثيق زمني لكل عملية تسجيل دخول ناجحة بحسابك.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void onRefreshSessions()}
                disabled={sessionsLoading}
                className="min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                تحديث السجل
              </button>
            </div>

            <div
              role="note"
              className="mx-4 sm:mx-6 mt-4 rounded-xl bg-amber-50/75 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 px-3.5 py-2.5 text-xs text-amber-900 dark:text-amber-200 leading-relaxed"
            >
              تنبيه: حذف عنصر من هذا السجل يزيل السطر من قائمة التاريخ فقط، ولا يُسجّل الخروج من الأجهزة الأخرى تلقائياً. لحماية حسابك غيّر كلمة المرور من تبويب «أمان الدخول».
            </div>

            {sessionsLoading ? (
              <div className="p-6 space-y-3" aria-busy="true">
                <div className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
                <div className="h-12 bg-slate-100 dark:bg-slate-800 rounded-xl animate-pulse" />
              </div>
            ) : sessionsError ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm text-red-700 dark:text-red-400">{sessionsError}</p>
                <button
                  type="button"
                  onClick={() => void onRefreshSessions()}
                  className="min-h-[40px] px-4 py-2 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-medium cursor-pointer"
                >
                  إعادة المحاولة
                </button>
              </div>
            ) : sessions.length === 0 ? (
              <div className="p-10 text-center space-y-2">
                <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                  لا توجد جلسات مسجّلة حالياً
                </p>
              </div>
            ) : (
              <>
                {/* Mobile Cards View (zero horizontal scroll) */}
                <ul className="sm:hidden divide-y divide-slate-100 dark:divide-slate-800">
                  {sessions.map((session) => (
                    <li key={session.sessionId} className="p-4 flex items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-white break-words">
                          {session.deviceLabel}
                        </p>
                        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span className="font-mono" dir="ltr">
                            {session.providerId}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="tabular-nums">
                            {formatArabicDateTime(session.createdAtMs)}
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleRemoveSession(session.sessionId)}
                        disabled={deletingSessionId === session.sessionId}
                        aria-label={`حذف سجل الجلسة ${session.deviceLabel}`}
                        className="min-h-[40px] min-w-[40px] rounded-xl text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                      >
                        {deletingSessionId === session.sessionId ? (
                          <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        ) : (
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        )}
                      </button>
                    </li>
                  ))}
                </ul>

                {/* Desktop Table View */}
                <div className="hidden sm:block overflow-x-auto">
                  <table className="w-full text-right border-collapse">
                    <thead>
                      <tr className="border-b border-slate-100 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/50 text-xs font-semibold text-slate-600 dark:text-slate-300">
                        <th className="py-3 px-6">الجهاز والمتصفح</th>
                        <th className="py-3 px-6">المزود</th>
                        <th className="py-3 px-6">وقت الدخول</th>
                        <th className="py-3 px-6 text-left">إجراء</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-sm">
                      {sessions.map((session) => (
                        <tr
                          key={session.sessionId}
                          className="hover:bg-slate-50/70 dark:hover:bg-slate-900/40 transition-colors"
                        >
                          <td className="py-3.5 px-6 font-medium text-[#0F172A] dark:text-slate-100">
                            {session.deviceLabel}
                          </td>
                          <td className="py-3.5 px-6 font-mono text-xs text-slate-600 dark:text-slate-300" dir="ltr">
                            {session.providerId}
                          </td>
                          <td className="py-3.5 px-6 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                            {formatArabicDateTime(session.createdAtMs)}
                          </td>
                          <td className="py-3.5 px-6 text-left">
                            <button
                              type="button"
                              onClick={() => void handleRemoveSession(session.sessionId)}
                              disabled={deletingSessionId === session.sessionId}
                              aria-label={`حذف سجل الجلسة ${session.deviceLabel}`}
                              className="p-2 rounded-lg text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer disabled:opacity-50"
                            >
                              {deletingSessionId === session.sessionId ? (
                                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                              ) : (
                                <Trash2 className="w-4 h-4" aria-hidden="true" />
                              )}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </section>
        )}

        {activeTab === 'security' && (
          <div className="space-y-6">
            <section
              aria-labelledby="security-section-heading"
              className="bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-6"
            >
              <div className="flex items-start gap-4">
                <div className="w-11 h-11 rounded-xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/80 dark:border-blue-800/60 flex items-center justify-center text-[#174A7E] dark:text-blue-400 shrink-0">
                  <ShieldCheck className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="space-y-1">
                  <h2 id="security-section-heading" className="text-base font-bold text-[#0F172A] dark:text-white">
                    أمان الحساب والخصوصية
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                    حسابك محمي بمصادقة حقيقية عبر Firebase Authentication وقواعد أمان في Cloud Firestore، وتخزين بصمة مشفّرة (SHA-256) لرموز الربط فقط، وموافقة صريحة من ولي الأمر قبل إتمام أي ربط.
                  </p>
                </div>
              </div>

              <div className="border-t border-slate-100 dark:border-slate-800 pt-5 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">مزود الدخول الحالي</p>
                  <p className="font-mono text-sm font-medium text-[#0F172A] dark:text-slate-100" dir="ltr">
                    {profile.providerId}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">حالة تأكيد البريد</p>
                  <p className={`font-semibold ${profile.providerId === 'google.com' || isEmailVerified ? 'text-emerald-700 dark:text-emerald-400' : 'text-amber-700 dark:text-amber-400'}`}>
                    {profile.providerId === 'google.com' || isEmailVerified ? 'مؤكّد' : 'غير مؤكّد بعد'}
                  </p>
                </div>
                <div className="space-y-1">
                  <p className="text-xs text-slate-500 dark:text-slate-400">حماية رموز الربط</p>
                  <p className="font-medium text-[#0F172A] dark:text-slate-100">بصمة SHA-256 فقط</p>
                </div>
              </div>
            </section>

            {profile.providerId === 'password' && onChangePassword && (
              <section
                aria-labelledby="change-password-heading"
                className="bg-white dark:bg-[#0F172A] border border-slate-200/85 dark:border-slate-800 rounded-2xl p-5 sm:p-8 space-y-5"
              >
                <div className="space-y-1">
                  <h2 id="change-password-heading" className="text-base font-bold text-[#0F172A] dark:text-white">
                    تغيير كلمة المرور
                  </h2>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    أدخل كلمة المرور الحالية ثم كلمة المرور الجديدة (8 أحرف على الأقل).
                  </p>
                </div>

                {passwordFeedback && (
                  <p
                    role={passwordFeedback.type === 'error' ? 'alert' : 'status'}
                    className={`rounded-xl px-3.5 py-2.5 text-xs font-medium border ${
                      passwordFeedback.type === 'success'
                        ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-800 dark:text-emerald-200'
                        : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-800 dark:text-red-200'
                    }`}
                  >
                    {passwordFeedback.text}
                  </p>
                )}

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    setPasswordFeedback(null);
                    if (newPassword.length < PROFILE_LIMITS.PASSWORD_MIN) {
                      setPasswordFeedback({
                        type: 'error',
                        text: `يجب أن تتكون كلمة المرور الجديدة من ${PROFILE_LIMITS.PASSWORD_MIN} أحرف على الأقل.`,
                      });
                      return;
                    }
                    if (newPassword !== confirmNewPassword) {
                      setPasswordFeedback({
                        type: 'error',
                        text: 'كلمتا المرور غير متطابقتين.',
                      });
                      return;
                    }
                    setPasswordBusy(true);
                    void onChangePassword(currentPassword, newPassword)
                      .then(() => {
                        setCurrentPassword('');
                        setNewPassword('');
                        setConfirmNewPassword('');
                        setPasswordFeedback({
                          type: 'success',
                          text: 'تم تحديث كلمة المرور بنجاح.',
                        });
                      })
                      .catch((err) => {
                        setPasswordFeedback({
                          type: 'error',
                          text: formatAuthErrorArabic(err instanceof Error ? err.message : 'error'),
                        });
                      })
                      .finally(() => setPasswordBusy(false));
                  }}
                  className="grid grid-cols-1 sm:grid-cols-3 gap-3.5 items-end"
                >
                  <div className="space-y-1">
                    <label htmlFor="sec-current-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      كلمة المرور الحالية
                    </label>
                    <input
                      id="sec-current-pw"
                      type="password"
                      dir="ltr"
                      autoComplete="current-password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      required
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-[#0F172A] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sec-new-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      كلمة المرور الجديدة
                    </label>
                    <input
                      id="sec-new-pw"
                      type="password"
                      dir="ltr"
                      autoComplete="new-password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      required
                      minLength={PROFILE_LIMITS.PASSWORD_MIN}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-[#0F172A] dark:text-white"
                    />
                  </div>
                  <div className="space-y-1">
                    <label htmlFor="sec-confirm-pw" className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      تأكيد كلمة المرور الجديدة
                    </label>
                    <input
                      id="sec-confirm-pw"
                      type="password"
                      dir="ltr"
                      autoComplete="new-password"
                      value={confirmNewPassword}
                      onChange={(e) => setConfirmNewPassword(e.target.value)}
                      required
                      minLength={PROFILE_LIMITS.PASSWORD_MIN}
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-[#0F172A] dark:text-white"
                    />
                  </div>
                  <div className="sm:col-span-3">
                    <button
                      type="submit"
                      disabled={passwordBusy}
                      className="min-h-[42px] px-5 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold cursor-pointer disabled:opacity-60"
                    >
                      {passwordBusy ? 'جارٍ التحديث...' : 'حفظ كلمة المرور الجديدة'}
                    </button>
                  </div>
                </form>
              </section>
            )}

            {onDeleteAccount && (
              <section
                aria-labelledby="delete-account-heading"
                className="bg-white dark:bg-[#0F172A] border border-red-200 dark:border-red-900/60 rounded-2xl p-5 sm:p-8 space-y-4"
              >
                <div className="space-y-1">
                  <h2 id="delete-account-heading" className="text-base font-bold text-red-700 dark:text-red-400">
                    حذف الحساب والبيانات الشخصية
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                    يؤدي هذا الإجراء إلى إعادة تأكيد هويتك ثم حذف حسابك، الملف الشخصي، سجل الجلسات، تقدم الدروس، الإشعارات، بيانات الإعداد (<bdi dir="ltr">meta</bdi>)، ورموز الربط النشطة بشكل نهائي، مع إخفاء هويتك من الروابط اللازمة لحساب العدادات لدى الطرف الآخر دون المساس ببياناته أو بالمحادثات القديمة المؤرشفة.
                  </p>
                </div>

                {!deleteConfirmOpen ? (
                  <button
                    type="button"
                    onClick={() => {
                      setDeleteConfirmOpen(true);
                      setDeleteConfirmText('');
                      setDeletePassword('');
                      setDeleteError(null);
                    }}
                    className="min-h-[42px] px-5 py-2 rounded-xl border border-red-300 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-700 dark:text-red-300 text-xs sm:text-sm font-semibold hover:bg-red-100 dark:hover:bg-red-950/70 cursor-pointer"
                  >
                    حذف الحساب نهائياً
                  </button>
                ) : (
                  <div className="rounded-xl bg-red-50/70 dark:bg-red-950/30 border border-red-200 dark:border-red-900/60 p-4 space-y-3 max-w-md">
                    {profile.providerId === 'password' && (
                      <div className="space-y-1">
                        <label htmlFor="delete-password-input" className="block text-xs font-semibold text-red-900 dark:text-red-200">
                          كلمة المرور الحالية (لإعادة تأكيد الهوية قبل حذف أي بيانات):
                        </label>
                        <input
                          id="delete-password-input"
                          type="password"
                          autoComplete="current-password"
                          value={deletePassword}
                          onChange={(e) => setDeletePassword(e.target.value)}
                          placeholder="••••••••"
                          data-clarity-mask="true"
                          className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white"
                        />
                      </div>
                    )}
                    <label htmlFor="delete-confirm-input" className="block text-xs font-semibold text-red-900 dark:text-red-200">
                      للتأكيد، اكتب كلمة <span className="font-bold">حذف</span> ثم اضغط الزر أدناه:
                    </label>
                    <input
                      id="delete-confirm-input"
                      type="text"
                      value={deleteConfirmText}
                      onChange={(e) => setDeleteConfirmText(e.target.value)}
                      placeholder="حذف"
                      data-clarity-mask="true"
                      className="w-full min-h-[40px] px-3 py-1.5 rounded-lg border border-red-300 dark:border-red-800 bg-white dark:bg-slate-900 text-sm text-[#0F172A] dark:text-white"
                    />
                    {deleteError && (
                      <p role="alert" className="text-xs text-red-700 dark:text-red-300">
                        {deleteError}
                      </p>
                    )}
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        disabled={
                          deleteBusy ||
                          deleteConfirmText.trim() !== 'حذف' ||
                          (profile.providerId === 'password' && deletePassword.trim().length === 0)
                        }
                        onClick={() => {
                          setDeleteBusy(true);
                          setDeleteError(null);
                          void onDeleteAccount(
                            profile.providerId === 'password' ? deletePassword : undefined,
                          ).catch((err) => {
                            const errCode =
                              err && typeof err === 'object' && 'code' in err && typeof err.code === 'string'
                                ? err.code
                                : err instanceof Error
                                  ? err.message
                                  : 'error';
                            const friendly =
                              errCode.startsWith('auth/')
                                ? formatAuthErrorArabic(errCode)
                                : err instanceof Error &&
                                    err.message &&
                                    !err.message.includes('Firebase:') &&
                                    !err.message.trim().startsWith('{')
                                  ? err.message
                                  : 'تعذّر إكمال حذف الحساب بالكامل. لم يتم تجاهل الخطأ، يرجى المحاولة مجدداً.';
                            setDeleteError(friendly);
                            setDeleteBusy(false);
                          });
                        }}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
                      >
                        {deleteBusy ? 'جارٍ الحذف...' : 'تأكيد حذف الحساب'}
                      </button>
                      <button
                        type="button"
                        disabled={deleteBusy}
                        onClick={() => {
                          setDeleteConfirmOpen(false);
                          setDeletePassword('');
                          setDeleteError(null);
                        }}
                        className="min-h-[40px] px-4 py-1.5 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold cursor-pointer"
                      >
                        إلغاء
                      </button>
                    </div>
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
