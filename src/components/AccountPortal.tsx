import { useEffect, useState } from 'react';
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
import type { ThemeMode } from '../hooks/useTheme';
import type { GeneratedLinkCodeResult, ParentStudentLink } from '../services/linkService';
import { loadOrSeedSubjects, subscribeStudentLessonProgress } from '../services/studyService';
import type { SignInSession, UserProfile } from '../services/userService';
import { PROFILE_LIMITS, sanitizeProfilePreferences } from '../utils/authRules';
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
  onSignOut: () => Promise<void>;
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
  onSignOut,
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
    setInspectedProgress({});
    setExpandedNeedsHelpSubjects({});
    setExpandedRecentUpdateIds({});

    const unsubscribe = subscribeStudentLessonProgress(
      inspectedStudent.uid,
      (map) => {
        if (active) {
          setInspectedProgress(map);
          if (!inspectedGradeManual) {
            const inferred = detectGradeLevelFromProgressRecords(Object.values(map));
            if (inferred) {
              setInspectedGradeLevel(inferred);
            }
          }
        }
      },
      (error) => {
        if (active) {
          setInspectedError(
            error instanceof Error ? error.message : 'تعذّر قراءة تقدم التلميذ في الدروس.',
          );
        }
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [inspectedStudent, profile.role, inspectedGradeManual]);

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

  if (profile.role === 'parent' && inspectedStudent) {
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
          theme={theme}
          onToggleTheme={onToggleTheme}
          onBack={() => setInspectedSubjectId(null)}
          onToggleLesson={async () => {}}
        />
      );
    }

    const recentStudentUpdates = getRecentLessonUpdates(Object.values(inspectedProgress), 8);

    return (
      <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 transition-colors">
        <header className="bg-gradient-to-l from-[#102642] via-[#174A7E] to-[#101D30] dark:from-[#0C1D34] dark:via-[#123359] dark:to-[#08101C] text-white">
          <div className="max-w-5xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-4">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => {
                  setInspectedStudent(null);
                  setInspectedSubjectId(null);
                }}
                aria-label="العودة إلى حساب ولي الأمر"
                className="min-h-[42px] min-w-[42px] rounded-xl bg-white/12 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer shrink-0"
              >
                <ArrowRight className="w-5 h-5 text-white" aria-hidden="true" />
              </button>
              <div className="min-w-0">
                <h1 className="text-lg font-bold text-white truncate">
                  متابعة التلميذ: {inspectedStudent.name}
                </h1>
                <p className="text-xs text-blue-100/90 truncate">
                  عرض الوحدات والدروس وحالة الفهم (للقراءة فقط)
                </p>
              </div>
            </div>

            {theme && onToggleTheme && (
              <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
            )}
          </div>
        </header>

        <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 pb-12 space-y-6">
          <div
            role="note"
            className="rounded-2xl bg-[#E8F1FA] dark:bg-[#13263E] border border-[#3979B9]/25 dark:border-[#3979B9]/40 p-4 text-xs sm:text-sm text-[#174A7E] dark:text-blue-200 leading-relaxed"
          >
            يعرض هذا القسم الدروس التي حدد ابنك فيها حالة فهمه مباشرة، ولا يمكن تعديلها من حساب ولي الأمر.
          </div>

          <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200 dark:border-slate-700/80 p-4 space-y-3">
            <p className="text-xs font-bold text-[#101D30] dark:text-white">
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
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border cursor-pointer transition-colors ${
                        inspectedGradeLevel === g.gradeLevel
                          ? 'bg-[#174A7E] border-[#174A7E] text-white'
                          : 'bg-white dark:bg-[#17253B] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#F0F5FA] dark:hover:bg-slate-800'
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
              className="rounded-2xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 p-4 text-xs sm:text-sm text-red-900 dark:text-red-200"
            >
              {inspectedError}
            </div>
          )}

          <section aria-labelledby="parent-student-subjects-heading" className="space-y-4">
            <h2
              id="parent-student-subjects-heading"
              className="text-base sm:text-lg font-bold text-[#101D30] dark:text-white"
            >
              فهرس المواد للتلميذ
            </h2>

            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {inspectedSubjects.map((subject) => {
                const counts = countLessonStatusesForSubject(subject, inspectedProgress);
                const unitCount = groupLessonsByUnit(subject.lessons).length;
                const subjectAccordionOpen = Boolean(expandedNeedsHelpSubjects[subject.subjectId]);

                return (
                  <div
                    key={subject.subjectId}
                    className="group bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 hover:border-[#3979B9] dark:hover:border-[#60A5FA] shadow-xs hover:shadow-md overflow-hidden transition-all flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => setInspectedSubjectId(subject.subjectId)}
                      className="text-right flex-1 flex flex-col cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
                    >
                      <div
                        className={`w-full h-28 sm:h-36 ${getSubjectBannerBg(subject.iconKey)} flex items-center justify-center p-3 sm:p-4 group-hover:scale-[1.02] transition-transform relative`}
                      >
                        <SubjectBannerIllustration
                          iconKey={subject.iconKey}
                          className="w-28 h-20 sm:w-32 sm:h-24"
                        />
                        {subject.verificationStatus === 'partial' && (
                          <span className="absolute top-2 left-2 rounded-md bg-amber-100/95 dark:bg-amber-950/90 text-amber-800 dark:text-amber-200 border border-amber-300/70 dark:border-amber-700 px-1.5 py-0.5 text-[10px] font-semibold">
                            حسب التدرج
                          </span>
                        )}
                      </div>

                      <div className="w-full p-4 bg-white dark:bg-[#131F31] text-center space-y-1.5 flex-1 flex flex-col justify-between">
                        <h3 className="text-sm sm:text-base font-bold text-[#101D30] dark:text-white truncate">
                          {subject.title}
                        </h3>
                        <div className="flex flex-wrap items-center justify-center gap-1.5 text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{formatUnitCountArabic(unitCount)}</span>
                          <span aria-hidden="true">·</span>
                          <span>{formatLessonCountArabic(subject.lessonCount)}</span>
                        </div>
                        <div className="flex flex-wrap items-center justify-center gap-1.5 pt-0.5 text-[11px] font-semibold tabular-nums">
                          <span className="text-emerald-700 dark:text-emerald-400">
                            فهمت {counts.understood}/{counts.total}
                          </span>
                          {counts.needsHelp > 0 && (
                            <span className="rounded-md bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70 px-1.5 py-0.5">
                              مساعدة: {counts.needsHelp}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {counts.needsHelp > 0 && (
                      <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-rose-50/40 dark:bg-rose-950/20 flex items-center justify-between gap-2">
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
            expandedSubjectIds={expandedNeedsHelpSubjects}
            onToggleSubject={(subjectId) => toggleInspectedNeedsHelpSubject(subjectId, false)}
            onOpenSubject={(subjectId) => setInspectedSubjectId(subjectId)}
          />

          <section aria-labelledby="parent-student-activity-heading" className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2
                id="parent-student-activity-heading"
                className="text-base font-bold text-[#101D30] dark:text-white"
              >
                آخر التحديثات
              </h2>
              {recentStudentUpdates.length > 0 && (
                <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {recentStudentUpdates.length} تحديثات مسجلة
                </span>
              )}
            </div>

            <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 divide-y divide-slate-100 dark:divide-slate-800">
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
                          className={`w-9 h-9 rounded-xl text-white flex items-center justify-center shrink-0 mt-0.5 ${
                            isUnderstood ? 'bg-emerald-600' : 'bg-rose-600'
                          }`}
                        >
                          {isUnderstood ? (
                            <Check className="w-5 h-5 stroke-[2.5]" aria-hidden="true" />
                          ) : (
                            <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                          )}
                        </div>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="text-sm font-bold text-[#101D30] dark:text-white">
                                {item.subjectTitle}
                              </span>
                              <span
                                className={`text-[11px] font-semibold px-2 py-0.5 rounded-md ${
                                  isUnderstood
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                                    : 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70'
                                }`}
                              >
                                {formatLessonStatusArabic(status)}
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
                            <p className="text-xs font-medium text-[#3979B9] dark:text-blue-300 truncate">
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
                          <NeedsHelpLessonDetailsBody record={item} includeSubject={true} />
                        </div>
                      )}
                    </div>
                  );
                })
              ) : (
                <p className="w-full p-5 text-center text-xs text-slate-500 dark:text-slate-400">
                  لم يسجّل التلميذ حالة فهم أي درس بعد.
                </p>
              )}
            </div>
          </section>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 flex flex-col transition-colors">
      <header className="bg-white dark:bg-[#131F31] border-b border-slate-200 dark:border-slate-700/80 transition-colors">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4 sm:gap-8">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center">
              <EduParentLogo className="w-8 h-8 border-0 bg-transparent" />
            </div>
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight text-[#101D30] dark:text-white whitespace-nowrap">
                EduParent
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                {profile.role === 'parent' ? 'حساب ولي الأمر' : 'إدارة الحساب'}
              </span>
            </div>
          </div>

          <nav aria-label="أقسام الحساب" className="hidden md:flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveTab('linking')}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'linking'
                  ? 'border-[#174A7E] dark:border-[#60A5FA] text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              الربط العائلي
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'profile'
                  ? 'border-[#174A7E] dark:border-[#60A5FA] text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              الملف الشخصي
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sessions')}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'sessions'
                  ? 'border-[#174A7E] dark:border-[#60A5FA] text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              سجل الجلسات
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('security')}
              className={`py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
                activeTab === 'security'
                  ? 'border-[#174A7E] dark:border-[#60A5FA] text-slate-900 dark:text-white'
                  : 'border-transparent text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              أمان الدخول
            </button>
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            {theme && onToggleTheme && (
              <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
            )}

            <button
              type="button"
              onClick={() => void handleSignOutClick()}
              disabled={isSigningOut}
              className="min-h-[40px] px-3.5 sm:px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-800 dark:text-slate-100 hover:bg-slate-100 dark:hover:bg-slate-700 text-xs font-semibold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] focus-visible:ring-offset-2 disabled:opacity-60"
            >
              {isSigningOut ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <LogOut className="w-4 h-4" aria-hidden="true" />
              )}
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>

        <nav
          aria-label="تصفح الأقسام على الجوال"
          className="md:hidden px-6 pb-3 flex items-center gap-4 overflow-x-auto border-t border-slate-100 dark:border-slate-800 pt-2"
        >
          <button
            type="button"
            onClick={() => setActiveTab('linking')}
            className={`min-h-[36px] px-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'linking'
                ? 'border-[#174A7E] dark:border-[#60A5FA] text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 dark:text-slate-400'
            }`}
          >
            الربط العائلي
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className={`min-h-[36px] px-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'profile'
                ? 'border-[#174A7E] dark:border-[#60A5FA] text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 dark:text-slate-400'
            }`}
          >
            الملف الشخصي
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sessions')}
            className={`min-h-[36px] px-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'sessions'
                ? 'border-[#174A7E] dark:border-[#60A5FA] text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 dark:text-slate-400'
            }`}
          >
            سجل الجلسات
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('security')}
            className={`min-h-[36px] px-2 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 ${
              activeTab === 'security'
                ? 'border-[#174A7E] dark:border-[#60A5FA] text-slate-900 dark:text-white'
                : 'border-transparent text-slate-600 dark:text-slate-400'
            }`}
          >
            أمان الدخول
          </button>
        </nav>
      </header>

      <main className="flex-1 max-w-5xl w-full mx-auto px-6 py-8 sm:py-10 space-y-8">
        <section
          aria-label="ملخص الحساب المتصل"
          className="bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6"
        >
          <div className="flex items-center gap-4 sm:gap-5 min-w-0">
            {profile.photoURL && !avatarFailed ? (
              <img
                src={profile.photoURL}
                alt={`الصورة الشخصية لحساب ${effectiveDisplayName}`}
                referrerPolicy="no-referrer"
                onError={() => setAvatarFailed(true)}
                className="w-16 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-xl bg-[#174A7E] text-white flex items-center justify-center text-xl font-bold shrink-0">
                {avatarInitial}
              </div>
            )}

            <div className="min-w-0 space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold text-slate-900 dark:text-white truncate">
                {effectiveDisplayName}
              </h1>
              <p className="text-sm text-slate-600 dark:text-slate-300 font-mono truncate" dir="ltr">
                {profile.email}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400 pt-0.5">
                <span className="font-semibold text-[#174A7E] dark:text-blue-300">{roleLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5">
                  {profile.providerId === 'google.com' && <GoogleLogo className="w-3.5 h-3.5" />}
                  <span>
                    {profile.providerId === 'google.com'
                      ? 'حساب جوجل موثّق'
                      : 'بريد إلكتروني موثّق'}
                  </span>
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => void handleCopyUid()}
              className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-100 dark:bg-slate-800 hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-medium inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
            >
              {copiedUid ? (
                <>
                  <Check className="w-4 h-4 text-green-700 dark:text-emerald-400" aria-hidden="true" />
                  <span>تم نسخ المعرّف</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                  <span>نسخ معرّف الحساب</span>
                </>
              )}
            </button>
          </div>
        </section>

        {activeTab === 'linking' && (
          <section aria-labelledby="linking-heading" className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-5 bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 space-y-5">
              {profile.role === 'parent' ? (
                <>
                  <div className="space-y-1">
                    <h2 id="linking-heading" className="text-base font-semibold text-slate-900 dark:text-white">
                      رمز الربط الخاص بولي الأمر
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      أعطِ الرمز لابنك لإدخاله في حسابه. لا يُحفظ الرمز كنص واضح في قاعدة البيانات حفاظاً على الأمان.
                    </p>
                  </div>

                  {activeGeneratedCode ? (
                    <div className="space-y-3">
                      <div className="p-4 rounded-xl bg-[#F4F7FB] dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-center">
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
                        className="w-full min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                      >
                        {copiedCode ? (
                          <>
                            <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400" aria-hidden="true" />
                            <span>تم نسخ الرمز</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-4 h-4 text-slate-600 dark:text-slate-300" aria-hidden="true" />
                            <span>نسخ رمز الربط</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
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
                    <h2 id="linking-heading" className="text-base font-semibold text-slate-900 dark:text-white">
                      الربط بحساب ولي الأمر
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                      أدخل الرمز المكوّن من 8 أحرف وأرقام الذي أرسله لك ولي أمرك لإرسال طلب ربط.
                    </p>
                  </div>

                  <form onSubmit={(e) => void handleStudentLinkSubmit(e)} className="space-y-4">
                    <div className="space-y-1.5">
                      <label htmlFor="portal-parent-code" className="text-sm font-medium text-slate-800 dark:text-slate-200">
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
                          className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] font-mono text-base tracking-widest text-center text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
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

            <div className="lg:col-span-7 bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 rounded-2xl overflow-hidden">
              <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-4">
                <div className="flex items-center gap-2.5">
                  <Users className="w-4 h-4 text-[#174A7E] dark:text-blue-300" aria-hidden="true" />
                  <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                    {profile.role === 'parent' ? 'طلبات الربط والأبناء' : 'حالة الربط بولي الأمر'}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={() => void onRefreshLinks()}
                  disabled={linksLoading}
                  className="min-h-[34px] px-3 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
                >
                  تحديث
                </button>
              </div>

              {linksLoading ? (
                <div className="p-6 space-y-3" aria-busy="true">
                  <div className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
                  <div className="h-12 bg-slate-100 dark:bg-slate-800 rounded-lg animate-pulse" />
                </div>
              ) : linksError ? (
                <div className="p-8 text-center text-sm text-red-700 dark:text-red-400">{linksError}</div>
              ) : links.length === 0 ? (
                <div className="p-10 text-center space-y-1.5">
                  <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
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
                <ul className="divide-y divide-slate-200 dark:divide-slate-700/80">
                  {links.map((link) => {
                    const statusInfo = formatLinkStatusText(link.status);
                    return (
                      <li
                        key={link.linkId}
                        className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                      >
                        <div className="space-y-1 min-w-0">
                          <p className="text-sm font-semibold text-slate-900 dark:text-white truncate">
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
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => void handleLinkDecision(link.linkId, 'approved')}
                              disabled={linkActionBusy}
                              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <UserCheck className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>قبول</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLinkDecision(link.linkId, 'rejected')}
                              disabled={linkActionBusy}
                              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <UserX className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>رفض</span>
                            </button>
                          </div>
                        )}

                        {profile.role === 'parent' && link.status === 'approved' && (
                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => {
                                setInspectedSubjectId(null);
                                setInspectedGradeManual(false);
                                setInspectedGradeLevel(ALGERIA_2AM_GRADE_LEVEL);
                                setInspectedStudent({
                                  uid: link.studentUid,
                                  name: link.studentName,
                                });
                              }}
                              className="min-h-[36px] px-3.5 py-1.5 rounded-lg bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                            >
                              <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>متابعة الدروس</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleLinkDecision(link.linkId, 'revoked')}
                              disabled={linkActionBusy}
                              className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-red-50 dark:hover:bg-red-950/50 text-red-700 dark:text-red-300 text-xs font-semibold cursor-pointer"
                            >
                              إلغاء الربط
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
            className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
          >
            <div className="lg:col-span-5 bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 space-y-5">
              <h2 id="profile-section-heading" className="text-base font-semibold text-slate-900 dark:text-white">
                بيانات الهوية الأساسية
              </h2>

              <dl className="divide-y divide-slate-200 dark:divide-slate-700/80 text-sm">
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">نوع الحساب</dt>
                  <dd className="font-semibold text-[#174A7E] dark:text-blue-300">{roleLabel}</dd>
                </div>
                {profile.role === 'student' && (
                  <div className="py-3 flex items-center justify-between gap-4">
                    <dt className="text-slate-500 dark:text-slate-400 shrink-0">المستوى الدراسي</dt>
                    <dd className="font-semibold text-slate-900 dark:text-white">
                      {findGradeOption(profile.gradeLevel).gradeLevel}
                    </dd>
                  </div>
                )}
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">الاسم المسجّل</dt>
                  <dd className="font-medium text-slate-900 dark:text-slate-100 truncate">{profile.displayName}</dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">البريد الإلكتروني</dt>
                  <dd className="font-mono text-xs text-slate-800 dark:text-slate-200 truncate" dir="ltr">
                    {profile.email}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">تاريخ الإنشاء</dt>
                  <dd className="text-xs text-slate-800 dark:text-slate-300 tabular-nums">
                    {formatArabicDateTime(profile.createdAtMs)}
                  </dd>
                </div>
                <div className="py-3 flex items-center justify-between gap-4">
                  <dt className="text-slate-500 dark:text-slate-400 shrink-0">آخر تسجيل دخول</dt>
                  <dd className="text-xs text-slate-800 dark:text-slate-300 tabular-nums">
                    {formatArabicDateTime(profile.lastLoginAtMs)}
                  </dd>
                </div>
              </dl>
            </div>

            <form
              onSubmit={(e) => void handleSubmitPreferences(e)}
              className="lg:col-span-7 bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 space-y-6"
            >
              <div className="space-y-1">
                <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                  تفضيلات الملف الشخصي
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  يمكنك تخصيص اسم العرض والنبذة والمستوى الدراسي المرتبط بحسابك.
                </p>
              </div>

              <div className="space-y-4">
                {profile.role === 'student' && onUpdateGradeLevel && (
                  <div className="space-y-2.5 p-4 rounded-xl bg-[#F0F5FA]/70 dark:bg-[#0F172A] border border-slate-200 dark:border-slate-700">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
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
                          className={`min-h-[38px] px-3 py-1.5 rounded-lg border text-xs font-bold cursor-pointer transition-colors ${
                            draftStageId === stage.id
                              ? 'bg-[#174A7E] border-[#174A7E] text-white'
                              : 'bg-white dark:bg-[#17253B] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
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
                          className={`min-h-[36px] px-2.5 py-1.5 rounded-lg border text-xs font-semibold cursor-pointer transition-colors ${
                            draftGradeLevel === opt.gradeLevel
                              ? 'bg-[#E8F1FA] dark:bg-[#1B3A5C] border-[#174A7E] dark:border-[#60A5FA] text-[#174A7E] dark:text-blue-200 font-bold'
                              : 'bg-white dark:bg-[#17253B] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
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
                    <label htmlFor="nickname-input" className="text-sm font-medium text-slate-800 dark:text-slate-200">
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
                    className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-center justify-between">
                    <label htmlFor="bio-input" className="text-sm font-medium text-slate-800 dark:text-slate-200">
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
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E] resize-y"
                  />
                </div>
              </div>

              {saveFeedback && (
                <p
                  role="status"
                  className={`text-xs font-medium ${
                    saveFeedback.type === 'success'
                      ? 'text-green-700 dark:text-emerald-400'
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
            className="bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 rounded-2xl overflow-hidden"
          >
            <div className="px-6 py-5 border-b border-slate-200 dark:border-slate-700/80 flex items-center justify-between gap-4">
              <div>
                <h2 id="sessions-section-heading" className="text-base font-semibold text-slate-900 dark:text-white">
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
                className="min-h-[36px] px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                تحديث السجل
              </button>
            </div>

            {sessionsLoading ? (
              <div className="p-6 space-y-3" aria-busy="true">
                <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-md animate-pulse" />
                <div className="h-10 bg-slate-100 dark:bg-slate-800 rounded-md animate-pulse" />
              </div>
            ) : sessionsError ? (
              <div className="p-8 text-center space-y-3">
                <p className="text-sm text-red-700 dark:text-red-400">{sessionsError}</p>
                <button
                  type="button"
                  onClick={() => void onRefreshSessions()}
                  className="min-h-[40px] px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-700 text-white text-xs font-medium"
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
              <div className="overflow-x-auto">
                <table className="w-full text-right border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 dark:border-slate-700/80 bg-slate-50/70 dark:bg-[#0F172A]/70 text-xs font-semibold text-slate-600 dark:text-slate-300">
                      <th className="py-3 px-6">الجهاز والمتصفح</th>
                      <th className="py-3 px-6">المزود</th>
                      <th className="py-3 px-6">وقت الدخول</th>
                      <th className="py-3 px-6 text-left">إجراء</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 dark:divide-slate-700/80 text-sm">
                    {sessions.map((session) => (
                      <tr key={session.sessionId} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/50 transition-colors">
                        <td className="py-3 px-6 font-medium text-slate-900 dark:text-slate-100">
                          {session.deviceLabel}
                        </td>
                        <td className="py-3 px-6 font-mono text-xs text-slate-600 dark:text-slate-300" dir="ltr">
                          {session.providerId}
                        </td>
                        <td className="py-3 px-6 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                          {formatArabicDateTime(session.createdAtMs)}
                        </td>
                        <td className="py-3 px-6 text-left">
                          <button
                            type="button"
                            onClick={() => void handleRemoveSession(session.sessionId)}
                            disabled={deletingSessionId === session.sessionId}
                            aria-label={`حذف سجل الجلسة ${session.deviceLabel}`}
                            className="p-2 rounded-md text-slate-500 dark:text-slate-400 hover:text-red-700 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/40 transition-colors cursor-pointer disabled:opacity-50"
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
            )}
          </section>
        )}

        {activeTab === 'security' && (
          <section
            aria-labelledby="security-section-heading"
            className="bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 rounded-2xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-start gap-4">
              <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800/70 flex items-center justify-center text-[#174A7E] dark:text-blue-300 shrink-0">
                <ShieldCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <h2 id="security-section-heading" className="text-base font-semibold text-slate-900 dark:text-white">
                  أمان الحساب والمصادقة الموثّقة
                </h2>
                <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                  حسابك محمي بمصادقة حقيقية عبر Firebase Authentication وقواعد أمان صارمة في Cloud Firestore مع إلزامية تأكيد البريد الإلكتروني، وتخزين بصمة مشفّرة (SHA-256) لرموز الربط فقط، وموافقة صريحة من ولي الأمر قبل إتمام أي ربط.
                </p>
              </div>
            </div>

            <div className="border-t border-slate-200 dark:border-slate-700/80 pt-5 grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">مزود الدخول الحالي</p>
                <p className="font-mono text-sm font-medium text-slate-900 dark:text-slate-100" dir="ltr">
                  {profile.providerId}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">نوع الحساب</p>
                <p className="font-medium text-[#174A7E] dark:text-blue-300">{roleLabel}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">حماية رموز الربط</p>
                <p className="font-medium text-slate-900 dark:text-slate-100">بصمة SHA-256 فقط</p>
              </div>
            </div>
          </section>
        )}
      </main>
    </div>
  );
}
