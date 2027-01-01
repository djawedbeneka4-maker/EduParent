import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownLeft,
  Bell,
  BookOpen,
  Check,
  CheckCircle2,
  GraduationCap,
  Loader2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { NotificationRecord } from '../../services/communicationService';
import type { ParentStudentLink } from '../../services/linkService';
import type { UserProfile } from '../../services/userService';
import {
  countLessonStatusesForSubject,
  formatArabicDateTimeShort,
  formatLessonCountArabic,
  formatLessonStatusArabic,
  formatRelativeTimeArabic,
  formatUnitCountArabic,
  getLatestReviewedActivity,
  getRecentLessonUpdates,
  groupLessonsByUnit,
  resolveLessonStatus,
  type LessonProgressRecord,
  type SubjectItem,
} from '../../utils/curriculum';
import {
  EDUCATION_STAGES,
  findGradeOption,
  getGradeOptionsForStage,
  type EducationStageId,
} from '../../utils/curriculumCatalog';
import { canAccessPdf } from '../../utils/subscriptionPlans';
import {
  NeedsHelpArrowButton,
  NeedsHelpDetailsSection,
  NeedsHelpLessonDetailsBody,
} from '../parent/NeedsHelpDetailsAccordion';
import { ThemeToggleButton } from '../ThemeToggleButton';
import {
  EduParentLogo,
  SubjectBannerIllustration,
  TrophyIllustration,
  getSubjectBannerBg,
} from './EduIcons';

interface StudentDashboardProps {
  profile: UserProfile;
  subjects: SubjectItem[];
  subjectsLoading: boolean;
  progressById: Record<string, LessonProgressRecord>;
  links: ParentStudentLink[];
  notifications?: NotificationRecord[];
  onMarkNotificationRead?: (notificationId: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onOpenSubject: (subjectId: string) => void;
  onOpenProfileTab: () => void;
  onOpenPricing?: () => void;
  onOpenHelpRequest?: (requestId?: string | null) => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  activeGradeLevel?: string;
  onChangeGradeLevel?: (nextGradeLevel: string) => Promise<void> | void;
  isChangingGrade?: boolean;
  isParentMode?: boolean;
  approvedStudents?: ParentStudentLink[];
  selectedStudentUid?: string | null;
  onSelectStudentUid?: (studentUid: string) => void;
  syncError?: string | null;
  onRetrySync?: () => void;
  embeddedInWorkspace?: boolean;
}

export function StudentDashboard({
  profile,
  subjects,
  subjectsLoading,
  progressById,
  links,
  notifications = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenSubject,
  onOpenProfileTab,
  onOpenPricing,
  onOpenHelpRequest,
  theme,
  onToggleTheme,
  activeGradeLevel,
  onChangeGradeLevel,
  isChangingGrade = false,
  isParentMode = false,
  approvedStudents = [],
  selectedStudentUid = null,
  onSelectStudentUid,
  syncError = null,
  onRetrySync,
  embeddedInWorkspace = false,
}: StudentDashboardProps) {
  const pdfAllowed = canAccessPdf(profile);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [gradePickerOpen, setGradePickerOpen] = useState(false);
  const [expandedNeedsHelpSubjects, setExpandedNeedsHelpSubjects] = useState<
    Record<string, boolean>
  >({});
  const [expandedRecentUpdateIds, setExpandedRecentUpdateIds] = useState<
    Record<string, boolean>
  >({});

  const currentGradeOption = findGradeOption(activeGradeLevel ?? profile.gradeLevel);
  const [draftStageId, setDraftStageId] = useState<EducationStageId>(currentGradeOption.stageId);

  useEffect(() => {
    setExpandedNeedsHelpSubjects({});
    setExpandedRecentUpdateIds({});
  }, [selectedStudentUid]);

  const toggleNeedsHelpSubject = (subjectId: string, scrollIntoView: boolean = false) => {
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

  const toggleRecentUpdateDetails = (progressId: string) => {
    setExpandedRecentUpdateIds((prev) => ({
      ...prev,
      [progressId]: !prev[progressId],
    }));
  };

  const fullName = (profile.nickname || profile.displayName || 'أحمد محمد').trim();
  const firstName = fullName.split(/\s+/)[0] || 'أحمد';
  const gradeLabel = currentGradeOption.gradeLevel;
  const sectionLabel = profile.sectionName || 'القسم أ';
  const gradeInfo = `${gradeLabel} · ${sectionLabel}`;
  const avatarInitial = firstName.charAt(0).toUpperCase() || 'أ';

  const handleOpenGradePicker = () => {
    setDraftStageId(currentGradeOption.stageId);
    setGradePickerOpen((prev) => !prev);
  };

  const handlePickGrade = async (nextGrade: string) => {
    if (!onChangeGradeLevel) return;
    await onChangeGradeLevel(nextGrade);
    setGradePickerOpen(false);
  };

  const activeStudent = approvedStudents.find((s) => s.studentUid === selectedStudentUid) ?? null;

  const subjectTotals = subjects.reduce(
    (acc, subject) => {
      const counts = countLessonStatusesForSubject(subject, progressById);
      return {
        total: acc.total + counts.total,
        understood: acc.understood + counts.understood,
        needsHelp: acc.needsHelp + counts.needsHelp,
      };
    },
    { total: 0, understood: 0, needsHelp: 0 },
  );
  const progressPercent =
    subjectTotals.total > 0
      ? Math.round((subjectTotals.understood / subjectTotals.total) * 100)
      : 0;

  const progressRecords = Object.values(progressById);
  const latestActivity = getLatestReviewedActivity(progressRecords);
  const recentUpdates = getRecentLessonUpdates(progressRecords, isParentMode ? 8 : 5);
  const unreadNotifications = notifications.filter((n) => !n.isRead);
  const activeLinkAlerts = links.filter(
    (l) => l.status === 'approved' || l.status === 'pending' || l.status === 'rejected',
  );
  const unreadCount =
    unreadNotifications.length > 0
      ? unreadNotifications.length
      : notifications.length > 0
        ? 0
        : activeLinkAlerts.length > 0
          ? activeLinkAlerts.length
          : recentUpdates.length > 0
            ? 1
            : 0;

  const welcomeTitle = isParentMode
    ? activeStudent
      ? `متابعة ${activeStudent.studentName}`
      : `مرحباً ${firstName}`
    : `مرحباً ${firstName}`;

  const welcomeSubtitle = isParentMode
    ? activeStudent
      ? `${gradeLabel} · وضع المشاهدة فقط`
      : `حساب ولي أمر · ${gradeLabel}`
    : `${gradeInfo} · العام الدراسي الحالي`;

  const welcomeBody = isParentMode
    ? activeStudent
      ? 'نظرة سريعة على تقدم ابنك في المواد، مع عرض الدروس التي فهمها وتلك التي طلب فيها مساعدة.'
      : 'اربط حساب ابنك من تبويب «حسابي» لمتابعة دروسه وملاحظاته هنا.'
    : 'اختر المادة ثم الوحدة وحدّد الدروس التي فهمتها أو أرسل ملاحظة حول ما تحتاج فيه إلى مساعدة.';

  return (
    <div
      className={
        embeddedInWorkspace
          ? 'text-[#0F172A] dark:text-slate-100'
          : 'min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 pb-24 overflow-x-clip transition-colors'
      }
    >
      {!embeddedInWorkspace && (
        <header className="border-b border-slate-200/85 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
                <EduParentLogo className="w-7 h-7" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="text-base font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap">
                  EduParent
                </p>
                <p className="hidden min-[420px]:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {isParentMode ? 'مساحة ولي الأمر' : currentGradeOption.shortLabel}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              {theme && onToggleTheme && (
                <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
              )}

              <div className="relative">
                <button
                  type="button"
                  onClick={() => setNotificationsOpen((prev) => !prev)}
                  aria-label="الإشعارات"
                  aria-expanded={notificationsOpen}
                  className="relative min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer"
                >
                  <Bell className="w-4 h-4" aria-hidden="true" />
                  {unreadCount > 0 && (
                    <span
                      aria-label={`${unreadCount} إشعارات`}
                      className="absolute -top-1 -right-1 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
                    >
                      {unreadCount}
                    </span>
                  )}
                </button>

                {notificationsOpen && (
                  <div
                    role="dialog"
                    aria-label="قائمة الإشعارات"
                    className="fixed sm:absolute left-2 right-2 sm:left-0 sm:right-auto top-16 sm:top-auto sm:mt-2 sm:w-80 rounded-2xl bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 border border-slate-200 dark:border-slate-800 shadow-lg p-4 z-50 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2 gap-2">
                      <span className="text-xs font-bold">التنبيهات</span>
                      <div className="flex items-center gap-2">
                        {unreadNotifications.length > 0 && onMarkAllNotificationsRead && (
                          <button
                            type="button"
                            onClick={onMarkAllNotificationsRead}
                            className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium cursor-pointer"
                          >
                            تحديد كمقروء
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotificationsOpen(false)}
                          className="text-xs text-[#174A7E] dark:text-blue-400 font-medium cursor-pointer"
                        >
                          إغلاق
                        </button>
                      </div>
                    </div>
                    {notifications.length > 0 ? (
                      <ul className="space-y-2 text-xs max-h-72 overflow-y-auto">
                        {notifications.slice(0, 8).map((item) => {
                          const isHelpDeepLink =
                            Boolean(onOpenHelpRequest) &&
                            (item.type === 'help_request' ||
                              item.type === 'help_reply' ||
                              item.type === 'lesson_needs_help');
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  onMarkNotificationRead?.(item.id);
                                  if (isHelpDeepLink) {
                                    setNotificationsOpen(false);
                                    onOpenHelpRequest?.(
                                      item.type === 'lesson_needs_help' ? null : item.relatedId,
                                    );
                                  }
                                }}
                                className={`w-full text-right p-2.5 rounded-xl transition-colors cursor-pointer space-y-0.5 ${
                                  item.isRead
                                    ? 'bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400'
                                    : 'bg-blue-50/70 dark:bg-blue-950/35 text-slate-800 dark:text-slate-100 border border-blue-200/80 dark:border-blue-800/60'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#174A7E] dark:text-blue-300">
                                    {item.title}
                                  </span>
                                  <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                    {formatRelativeTimeArabic(item.createdAtMs)}
                                  </span>
                                </div>
                                <p className="leading-relaxed">{item.body}</p>
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : latestActivity ? (
                      <p className="text-xs text-slate-600 dark:text-slate-300 p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70">
                        تم تسجيل مراجعة درس في {latestActivity.subjectTitle}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-2">
                        لا توجد إشعارات جديدة حالياً.
                      </p>
                    )}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={onOpenProfileTab}
                aria-label="الانتقال إلى حسابي"
                className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-[#174A7E] text-white font-bold text-xs flex items-center justify-center shrink-0 cursor-pointer"
              >
                {profile.photoURL && !avatarFailed ? (
                  <img
                    src={profile.photoURL}
                    alt={fullName}
                    referrerPolicy="no-referrer"
                    onError={() => setAvatarFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <span>{avatarInitial}</span>
                )}
              </button>
            </div>
          </div>
        </header>
      )}

      <main className="max-w-6xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-8 pb-6 space-y-6 sm:space-y-8">
        {/* Parent Child Switcher */}
        {isParentMode && approvedStudents.length > 0 && onSelectStudentUid && (
          <section
            aria-label="اختيار التلميذ المتابع"
            className="flex flex-wrap items-center justify-between gap-3 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 px-4 py-3"
          >
            <div className="flex items-center gap-2 text-xs font-semibold text-slate-500 dark:text-slate-400">
              <Users className="w-4 h-4 text-[#174A7E] dark:text-blue-400 shrink-0" aria-hidden="true" />
              <span>التلميذ المتابَع:</span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {approvedStudents.map((student) => {
                const selected = student.studentUid === selectedStudentUid;
                return (
                  <button
                    key={student.studentUid}
                    type="button"
                    onClick={() => onSelectStudentUid(student.studentUid)}
                    aria-pressed={selected}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                      selected
                        ? 'bg-[#174A7E] text-white'
                        : 'bg-slate-100/80 dark:bg-slate-800/80 text-slate-700 dark:text-slate-200 hover:bg-slate-200/70 dark:hover:bg-slate-700'
                    }`}
                    data-clarity-mask="true"
                  >
                    {student.studentName}
                  </button>
                );
              })}
            </div>
          </section>
        )}

        {/* Calm Hero Summary Card */}
        <section
          aria-label="ملخص التقدم"
          className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-5 sm:p-7 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5 min-w-0 flex-1">
              <div className="flex items-center justify-between gap-3">
                <div className="space-y-1 min-w-0">
                  <p className="text-xs font-semibold text-[#174A7E] dark:text-blue-400">
                    {welcomeSubtitle}
                  </p>
                  <h1
                    data-clarity-mask="true"
                    className="text-xl sm:text-3xl font-bold text-[#0F172A] dark:text-white tracking-tight"
                  >
                    {welcomeTitle}
                  </h1>
                </div>
                {!isParentMode && <TrophyIllustration className="w-12 h-12 sm:hidden shrink-0" />}
              </div>

              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-2xl">
                {welcomeBody}
              </p>

              {(onChangeGradeLevel || (isParentMode && approvedStudents.length === 0)) && (
                <div className="pt-2 flex flex-wrap items-center gap-2">
                  {onChangeGradeLevel && (
                    <button
                      type="button"
                      onClick={handleOpenGradePicker}
                      aria-expanded={gradePickerOpen}
                      className="min-h-[38px] inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 hover:border-[#174A7E] dark:hover:border-blue-400 px-3.5 py-1.5 text-xs font-semibold text-[#0F172A] dark:text-slate-100 cursor-pointer transition-colors"
                    >
                      <GraduationCap className="w-4 h-4 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                      <span>{gradeLabel} · تغيير المستوى</span>
                    </button>
                  )}

                  {isParentMode && approvedStudents.length === 0 && (
                    <button
                      type="button"
                      onClick={onOpenProfileTab}
                      className="min-h-[38px] inline-flex items-center gap-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white px-4 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                    >
                      <Users className="w-4 h-4" aria-hidden="true" />
                      <span>ربط حساب تلميذ</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {!isParentMode && <TrophyIllustration className="hidden sm:block w-24 h-24 shrink-0" />}
          </div>

          {/* 3 Glanceable KPI Blocks */}
          {(!isParentMode || approvedStudents.length > 0) && (
            <div className="grid grid-cols-1 min-[420px]:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
              <div className="rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                  <span>التقدم الإجمالي</span>
                  <TrendingUp className="w-4 h-4 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white tabular-nums">
                  {progressPercent}%
                </p>
                <div className="h-1.5 w-full rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-[#174A7E] dark:bg-blue-500 transition-all duration-300"
                    style={{ width: `${progressPercent}%` }}
                  />
                </div>
              </div>

              <div className="rounded-xl bg-emerald-50/55 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/50 p-3.5 space-y-1">
                <div className="flex items-center justify-between gap-2 text-xs text-emerald-800 dark:text-emerald-300">
                  <span>الدروس المفهومة</span>
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                </div>
                <p className="text-xl sm:text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  {subjectTotals.understood}
                  <span className="text-xs font-medium text-emerald-700/75 dark:text-emerald-400/75 mr-1">
                    / {subjectTotals.total}
                  </span>
                </p>
                <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80">
                  درس تم إتقانه
                </p>
              </div>

              <div
                className={`rounded-xl border p-3.5 space-y-1 ${
                  subjectTotals.needsHelp > 0
                    ? 'bg-rose-50/65 dark:bg-rose-950/25 border-rose-200/80 dark:border-rose-800/60'
                    : 'bg-slate-50/90 dark:bg-slate-900/60 border-slate-200/70 dark:border-slate-800'
                }`}
              >
                <div
                  className={`flex items-center justify-between gap-2 text-xs ${
                    subjectTotals.needsHelp > 0
                      ? 'text-rose-800 dark:text-rose-300'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <span>تحتاج إلى متابعة</span>
                  <AlertTriangle
                    className={`w-4 h-4 ${
                      subjectTotals.needsHelp > 0
                        ? 'text-rose-600 dark:text-rose-400'
                        : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                </div>
                <div className="flex items-baseline justify-between gap-2">
                  <p
                    className={`text-xl sm:text-2xl font-bold tabular-nums ${
                      subjectTotals.needsHelp > 0
                        ? 'text-rose-700 dark:text-rose-300'
                        : 'text-[#0F172A] dark:text-white'
                    }`}
                  >
                    {subjectTotals.needsHelp}
                  </p>
                  {isParentMode && subjectTotals.needsHelp > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        document
                          .getElementById('needs-help-details-section')
                          ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-rose-700 dark:text-rose-300 hover:underline cursor-pointer"
                    >
                      <span>عرض التفاصيل</span>
                      <ArrowDownLeft className="w-3 h-3" aria-hidden="true" />
                    </button>
                  )}
                </div>
                <p
                  className={`text-[11px] ${
                    subjectTotals.needsHelp > 0
                      ? 'text-rose-700/80 dark:text-rose-300/80'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  {subjectTotals.needsHelp > 0
                    ? 'دروس أو تمارين تحتاج توضيحاً'
                    : 'لا توجد صعوبات مسجّلة حالياً'}
                </p>
              </div>
            </div>
          )}

          {gradePickerOpen && onChangeGradeLevel && (
            <div
              role="region"
              aria-label="تغيير الطور والسنة الدراسية"
              className="pt-4 border-t border-slate-200/80 dark:border-slate-800 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white">
                  اختر الطور التعليمي والسنة الدراسية
                </p>
                <button
                  type="button"
                  onClick={() => setGradePickerOpen(false)}
                  aria-label="إغلاق اختيار المستوى"
                  className="p-1.5 rounded-lg text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-3 gap-2" role="group" aria-label="اختيار الطور">
                {EDUCATION_STAGES.map((stage) => {
                  const active = draftStageId === stage.id;
                  return (
                    <button
                      key={stage.id}
                      type="button"
                      onClick={() => setDraftStageId(stage.id)}
                      disabled={isChangingGrade}
                      aria-pressed={active}
                      className={`min-h-[40px] px-2 sm:px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#174A7E] border-[#174A7E] text-white'
                          : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {stage.shortLabel}
                    </button>
                  );
                })}
              </div>

              <div
                className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-5 gap-2"
                role="group"
                aria-label="اختيار السنة"
              >
                {getGradeOptionsForStage(draftStageId).map((opt) => {
                  const active = gradeLabel === opt.gradeLevel;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      onClick={() => void handlePickGrade(opt.gradeLevel)}
                      disabled={isChangingGrade}
                      aria-pressed={active}
                      className={`min-h-[40px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-blue-50 dark:bg-blue-950/60 border-[#174A7E] dark:border-blue-400 text-[#174A7E] dark:text-white font-bold'
                          : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                      }`}
                    >
                      {isChangingGrade && active && (
                        <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                      )}
                      <span>{opt.shortLabel}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </section>

        {isParentMode && approvedStudents.length === 0 ? (
          <section
            aria-label="لا يوجد تلميذ مرتبط"
            className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-8 text-center space-y-4"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/50 flex items-center justify-center text-[#174A7E] dark:text-blue-400">
              <Users className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white">
                لا يوجد أي تلميذ مرتبط بحسابك حالياً
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                لا يظهر أي فهرس دراسي قبل ربط حسابك بتلميذ واحد على الأقل. اربط حساب ابنك ليظهر فهرسه هنا.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenProfileTab}
              className="min-h-[44px] px-6 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>ربط تلميذ</span>
            </button>
          </section>
        ) : (
          <>
            {syncError && (
              <div
                role="alert"
                className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 p-4 text-xs sm:text-sm text-red-900 dark:text-red-200 flex flex-wrap items-center justify-between gap-3"
              >
                <span>{syncError}</span>
                {onRetrySync && (
                  <button
                    type="button"
                    onClick={onRetrySync}
                    className="min-h-[38px] px-4 py-1.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-semibold cursor-pointer shrink-0 transition-colors"
                  >
                    إعادة المحاولة
                  </button>
                )}
              </div>
            )}

            <section aria-labelledby="subjects-heading" className="space-y-4">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div className="space-y-1">
                  <h2
                    id="subjects-heading"
                    className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white flex items-center gap-2"
                  >
                    <BookOpen className="w-5 h-5 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                    <span>فهرس المواد</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {isParentMode
                      ? 'اضغط على أي مادة لاستعراض الوحدات وحالة فهم ابنك لكل درس'
                      : 'اختر المادة ثم الوحدة لتصفح الدروس وتحديد حالة فهمك'}
                  </p>
                </div>
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums">
                  {subjects.length} مواد
                </span>
              </div>

              {subjectsLoading ? (
                <div
                  className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5"
                  aria-busy="true"
                >
                  {[0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-48 sm:h-56 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 animate-pulse"
                    />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 min-[360px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3.5 sm:gap-5">
                  {subjects.map((subject) => {
                    const counts = countLessonStatusesForSubject(subject, progressById);
                    const unitCount = groupLessonsByUnit(subject.lessons).length;
                    const subjectHasNeedsHelp = isParentMode && counts.needsHelp > 0;
                    const subjectAccordionOpen = Boolean(
                      expandedNeedsHelpSubjects[subject.subjectId],
                    );
                    const subjectPct =
                      counts.total > 0 ? Math.round((counts.understood / counts.total) * 100) : 0;

                    return (
                      <div
                        key={subject.subjectId}
                        className="group bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 hover:border-[#174A7E]/60 dark:hover:border-blue-400/60 overflow-hidden transition-colors flex flex-col min-w-0"
                      >
                        <button
                          type="button"
                          onClick={() => onOpenSubject(subject.subjectId)}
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
                              <span className="absolute top-2 left-2 text-[10px] font-semibold text-amber-800 dark:text-amber-300 bg-white/85 dark:bg-slate-900/80 px-1.5 py-0.5 rounded-md">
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
                                {formatUnitCountArabic(unitCount)} ·{' '}
                                {formatLessonCountArabic(subject.lessonCount)}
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

                        {subjectHasNeedsHelp && (
                          <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-rose-50/45 dark:bg-rose-950/20 flex items-center justify-between gap-2 min-w-0">
                            <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 truncate min-w-0">
                              تفاصيل لم أفهم ({counts.needsHelp})
                            </span>
                            <NeedsHelpArrowButton
                              expanded={subjectAccordionOpen}
                              onToggle={() => toggleNeedsHelpSubject(subject.subjectId, true)}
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
              )}
            </section>

            {isParentMode && (
              <NeedsHelpDetailsSection
                subjects={subjects}
                progressById={progressById}
                hasLinkedStudent={approvedStudents.length > 0 && Boolean(activeStudent)}
                studentName={activeStudent?.studentName}
                gradeLevel={activeGradeLevel}
                studentUid={activeStudent?.studentUid}
                canAccessPdf={pdfAllowed}
                onOpenPricing={onOpenPricing}
                canSummarize={isParentMode && activeStudent?.status === 'approved'}
                showTextbookPage={isParentMode && Boolean(activeStudent)}
                expandedSubjectIds={expandedNeedsHelpSubjects}
                onToggleSubject={(subjectId) => toggleNeedsHelpSubject(subjectId, false)}
                onOpenSubject={onOpenSubject}
              />
            )}

            <section aria-labelledby="recent-activity-heading" className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <h2
                  id="recent-activity-heading"
                  className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white"
                >
                  آخر التحديثات
                </h2>
                {recentUpdates.length > 0 && (
                  <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                    {recentUpdates.length} تحديثات
                  </span>
                )}
              </div>

              <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {recentUpdates.length > 0 ? (
                  recentUpdates.map((item) => {
                    const status = resolveLessonStatus(item);
                    const isUnderstood = status === 'understood';
                    const isNeedsHelp = status === 'needs_help';
                    const updateDetailsOpen = Boolean(expandedRecentUpdateIds[item.progressId]);
                    const updatePanelId = `recent-update-needs-help-${item.progressId}`;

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
                                {isParentMode && isNeedsHelp && (
                                  <NeedsHelpArrowButton
                                    expanded={updateDetailsOpen}
                                    onToggle={() => toggleRecentUpdateDetails(item.progressId)}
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

                        {isParentMode && isNeedsHelp && updateDetailsOpen && (
                          <div id={updatePanelId} className="pr-0 sm:pr-12">
                            <NeedsHelpLessonDetailsBody
                              record={item}
                              includeSubject={true}
                              gradeLevel={activeGradeLevel}
                              studentUid={activeStudent?.studentUid}
                              canAccessPdf={pdfAllowed}
                              onOpenPricing={onOpenPricing}
                              canSummarize={isParentMode && activeStudent?.status === 'approved'}
                              showTextbookPage={isParentMode && Boolean(activeStudent)}
                            />
                          </div>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <div className="w-full p-6 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                    {isParentMode
                      ? activeStudent
                        ? 'لم يسجّل التلميذ حالة فهم أي درس بعد.'
                        : 'اربط حساب تلميذ من تبويب «حسابي» لمتابعة الدروس التي يحددها هنا.'
                      : 'لم تسجّل حالة فهم أي درس بعد. افتح مادة ووحدة وابدأ بتحديد الدروس التي فهمتها أو تحتاج فيها إلى مساعدة.'}
                  </div>
                )}
              </div>
            </section>
          </>
        )}
      </main>
    </div>
  );
}
