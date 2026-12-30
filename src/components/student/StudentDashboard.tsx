import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  Check,
  GraduationCap,
  Loader2,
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
}: StudentDashboardProps) {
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
  const gradeInfo = `${gradeLabel} — ${sectionLabel}`;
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

  const headerBadgeText = isParentMode
    ? activeStudent
      ? `متابعة: ${activeStudent.studentName} · ${currentGradeOption.shortLabel}`
      : `متابعة الأبناء · ${currentGradeOption.shortLabel}`
    : gradeInfo;

  const welcomeSubtitle = isParentMode
    ? activeStudent
      ? `متابعة التلميذ: ${activeStudent.studentName} (${gradeLabel}) · وضع المشاهدة فقط`
      : `حساب ولي أمر · استعراض فهارس ${gradeLabel}`
    : `${gradeInfo} · العام الدراسي الحالي`;

  const welcomeBody = isParentMode
    ? activeStudent
      ? 'تصفّح فهرس المواد والوحدات واطّلع مباشرة على الدروس التي فهمها ابنك أو التي يحتاج فيها إلى مساعدة.'
      : 'استعرض فهارس جميع المستويات الدراسية هنا، ويمكنك ربط حساب ابنك من تبويب «حسابي» لمتابعة تقدمه.'
    : 'أهلاً بك مجدداً في EduParent. افتح المادة والوحدة وحدّد الدروس التي فهمتها أو التي تحتاج فيها إلى مساعدة.';

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 pb-28 transition-colors">
      <header className="bg-gradient-to-l from-[#102642] via-[#174A7E] to-[#101D30] dark:from-[#0C1D34] dark:via-[#123359] dark:to-[#08101C] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <EduParentLogo className="w-11 h-11" />
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold tracking-tight text-white leading-tight truncate">
                EduParent
              </p>
              <p className="text-[11px] sm:text-xs text-blue-100/85 truncate">
                تعلم أفضل، متابعة أذكى
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {theme && onToggleTheme && (
              <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="الإشعارات"
                aria-expanded={notificationsOpen}
                className="relative min-h-[40px] min-w-[40px] rounded-full bg-white/10 hover:bg-white/20 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
              >
                <Bell className="w-4 h-4 text-white" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} إشعارات`}
                    className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums"
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <div
                  role="dialog"
                  aria-label="قائمة الإشعارات"
                  className="absolute left-0 mt-2 w-72 rounded-2xl bg-white dark:bg-[#131F31] text-[#101D30] dark:text-slate-100 border border-slate-200 dark:border-slate-700 shadow-lg p-4 z-40 space-y-3"
                >
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-700 pb-2 gap-2">
                    <span className="text-xs font-bold text-[#101D30] dark:text-white">التنبيهات</span>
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
                        className="text-xs text-[#3979B9] dark:text-[#60A5FA] font-medium cursor-pointer"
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
                                  ? 'bg-slate-50 dark:bg-[#0B1220] text-slate-500 dark:text-slate-400'
                                  : 'bg-[#F0F5FA] dark:bg-[#0D1626] text-slate-800 dark:text-slate-100 border border-[#3979B9]/25'
                              }`}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-bold text-[#174A7E] dark:text-[#60A5FA]">
                                  {item.title}
                                </span>
                                <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                  {formatRelativeTimeArabic(item.createdAtMs)}
                                </span>
                              </div>
                              <p className="leading-relaxed">{item.body}</p>
                              {isHelpDeepLink && (
                                <span className="inline-block text-[10px] font-semibold text-[#174A7E] dark:text-blue-300 pt-0.5">
                                  عرض الملاحظة وصفحة الدرس ←
                                </span>
                              )}
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  ) : activeLinkAlerts.length > 0 ? (
                    <ul className="space-y-2 text-xs">
                      {activeLinkAlerts.slice(0, 3).map((link) => (
                        <li
                          key={link.linkId}
                          className="p-2.5 rounded-xl bg-[#F0F5FA] dark:bg-[#0D1626] text-slate-700 dark:text-slate-200"
                        >
                          {isParentMode
                            ? link.status === 'pending'
                              ? `طلب ربط جديد من (${link.studentName}) بانتظار موافقتك`
                              : link.status === 'approved'
                                ? `حساب التلميذ (${link.studentName}) مرتبط ومفعّل`
                                : `تم تحديث حالة الربط مع (${link.studentName})`
                            : link.status === 'approved'
                              ? `تم قبول ربط حسابك مع ولي الأمر (${link.parentName})`
                              : link.status === 'pending'
                                ? `طلب الربط مع (${link.parentName}) بانتظار الموافقة`
                                : `تم رفض طلب الربط مع (${link.parentName})`}
                        </li>
                      ))}
                    </ul>
                  ) : latestActivity ? (
                    <p className="text-xs text-slate-600 dark:text-slate-300 p-2.5 rounded-xl bg-[#F0F5FA] dark:bg-[#0D1626]">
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
              className="flex items-center gap-3 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl py-1 px-1.5"
            >
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs sm:text-sm font-bold text-white truncate max-w-[140px]">
                  {fullName}
                </p>
                <p className="text-[10px] text-blue-100/85 bg-white/12 px-2 py-0.5 rounded-full inline-block mt-0.5">
                  {headerBadgeText}
                </p>
                <p className="text-[10px] text-blue-200/75 mt-0.5">
                  {isParentMode ? 'حساب ولي أمر' : 'حساب تلميذ'}
                </p>
              </div>

              <div className="w-11 h-11 rounded-full border-2 border-white/40 overflow-hidden bg-[#3979B9] text-white font-bold text-sm flex items-center justify-center shrink-0 group-hover:border-white transition-colors">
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
              </div>
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 space-y-8">
        <section
          aria-label="بطاقة الترحيب"
          className="bg-gradient-to-l from-white via-white to-[#F7FAFE] dark:from-[#131F31] dark:via-[#131F31] dark:to-[#16253A] rounded-2xl border border-slate-200/80 dark:border-slate-700/80 shadow-sm p-6 sm:px-9 sm:py-7 space-y-5"
        >
          <div className="flex items-center justify-between gap-6">
            <div className="space-y-2.5 min-w-0">
              <h1 className="text-2xl sm:text-3xl font-bold text-[#174A7E] dark:text-[#60A5FA] tracking-tight">
                مرحباً {firstName}!
              </h1>
              <p className="text-xs sm:text-sm font-medium text-[#3979B9] dark:text-blue-300">
                {welcomeSubtitle}
              </p>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                {welcomeBody}
              </p>
              <div className="pt-1 flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#E8F1FA] dark:bg-[#192D47] border border-[#3979B9]/20 dark:border-[#3979B9]/35 px-3 py-1.5 text-xs font-semibold text-[#174A7E] dark:text-blue-200 tabular-nums">
                  <span>التقدم الحالي: {progressPercent}% مكتمل</span>
                </span>

                <span className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 px-3 py-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300 tabular-nums">
                  <span>فهمت: {subjectTotals.understood}</span>
                </span>

                {subjectTotals.needsHelp > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 px-3 py-1.5 text-xs font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                    <span>تحتاج مساعدة: {subjectTotals.needsHelp}</span>
                  </span>
                )}

                {onChangeGradeLevel && (
                  <button
                    type="button"
                    onClick={handleOpenGradePicker}
                    aria-expanded={gradePickerOpen}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 dark:border-slate-600 bg-white dark:bg-[#0D1626] hover:bg-[#F0F5FA] dark:hover:bg-slate-800 hover:border-[#3979B9] px-3 py-1.5 text-xs font-semibold text-[#174A7E] dark:text-blue-200 cursor-pointer transition-colors"
                  >
                    <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{gradeLabel} · تغيير المستوى</span>
                  </button>
                )}

                {isParentMode && approvedStudents.length === 0 && (
                  <button
                    type="button"
                    onClick={onOpenProfileTab}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#174A7E] hover:bg-[#103861] text-white px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors"
                  >
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ربط حساب تلميذ</span>
                  </button>
                )}
              </div>
            </div>

            <TrophyIllustration className="w-24 h-24 sm:w-32 sm:h-32 shrink-0" />
          </div>

          {gradePickerOpen && onChangeGradeLevel && (
            <div
              role="region"
              aria-label="تغيير الطور والسنة الدراسية"
              className="pt-4 border-t border-slate-200/80 dark:border-slate-700/80 space-y-3"
            >
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold text-[#101D30] dark:text-white">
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
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#174A7E] border-[#174A7E] text-white'
                          : 'bg-white dark:bg-[#0D1626] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#F0F5FA] dark:hover:bg-slate-800'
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
                      className={`min-h-[38px] px-3 py-1.5 rounded-xl border text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#E8F1FA] dark:bg-[#1B3352] border-[#174A7E] dark:border-[#60A5FA] text-[#174A7E] dark:text-white font-bold'
                          : 'bg-white dark:bg-[#0D1626] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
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

        {isParentMode && approvedStudents.length > 0 && onSelectStudentUid && (
          <section aria-label="اختيار التلميذ المتابع" className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
              التلميذ المتابَع:
            </span>
            {approvedStudents.map((student) => (
              <button
                key={student.studentUid}
                type="button"
                onClick={() => onSelectStudentUid(student.studentUid)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                  student.studentUid === selectedStudentUid
                    ? 'bg-[#174A7E] text-white'
                    : 'bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#3979B9]'
                }`}
              >
                {student.studentName}
              </button>
            ))}
          </section>
        )}

        {isParentMode && approvedStudents.length === 0 ? (
          <section
            aria-label="لا يوجد تلميذ مرتبط"
            className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-sm p-8 text-center space-y-4"
          >
            <div className="w-12 h-12 mx-auto rounded-2xl bg-[#E8F1FA] dark:bg-[#192D47] flex items-center justify-center text-[#174A7E] dark:text-[#60A5FA]">
              <Users className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5 max-w-md mx-auto">
              <h2 className="text-base sm:text-lg font-bold text-[#101D30] dark:text-white">
                لا يوجد أي تلميذ مرتبط بحسابك حالياً
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                لا يظهر أي فهرس دراسي قبل ربط حسابك بتلميذ واحد على الأقل. اربط حساب ابنك ليظهر فهرسه هنا.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenProfileTab}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>ربط تلميذ</span>
            </button>
          </section>
        ) : (
          <>
        <section aria-labelledby="subjects-heading" className="space-y-4">
          <div className="space-y-1">
            <h2 id="subjects-heading" className="text-lg sm:text-xl font-bold text-[#101D30] dark:text-white">
              فهرس المواد
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {isParentMode
                ? 'اختر المادة ثم الوحدة لتصفح الدروس ومتابعة حالة فهم التلميذ'
                : 'اختر المادة ثم الوحدة لتصفح الدروس وتحديد حالة فهمك لكل درس'}
            </p>
          </div>

          {subjectsLoading ? (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5" aria-busy="true">
              <div className="h-44 sm:h-52 rounded-2xl bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700 animate-pulse" />
              <div className="h-44 sm:h-52 rounded-2xl bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700 animate-pulse" />
              <div className="h-44 sm:h-52 rounded-2xl bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700 animate-pulse" />
              <div className="h-44 sm:h-52 rounded-2xl bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700 animate-pulse" />
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-5">
              {subjects.map((subject) => {
                const counts = countLessonStatusesForSubject(subject, progressById);
                const unitCount = groupLessonsByUnit(subject.lessons).length;
                const subjectHasNeedsHelp = isParentMode && counts.needsHelp > 0;
                const subjectAccordionOpen = Boolean(expandedNeedsHelpSubjects[subject.subjectId]);

                return (
                  <div
                    key={subject.subjectId}
                    className="group bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 hover:border-[#3979B9] dark:hover:border-[#60A5FA] shadow-xs hover:shadow-md overflow-hidden transition-all flex flex-col"
                  >
                    <button
                      type="button"
                      onClick={() => onOpenSubject(subject.subjectId)}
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

                    {subjectHasNeedsHelp && (
                      <div className="px-3 py-2 border-t border-slate-100 dark:border-slate-800 bg-rose-50/40 dark:bg-rose-950/20 flex items-center justify-between gap-2">
                        <span className="text-[11px] font-bold text-rose-700 dark:text-rose-300 truncate">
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
            expandedSubjectIds={expandedNeedsHelpSubjects}
            onToggleSubject={(subjectId) => toggleNeedsHelpSubject(subjectId, false)}
            onOpenSubject={onOpenSubject}
          />
        )}

        <section aria-labelledby="recent-activity-heading" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 id="recent-activity-heading" className="text-base font-bold text-[#101D30] dark:text-white">
              آخر التحديثات
            </h2>
            {recentUpdates.length > 0 && (
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {recentUpdates.length} تحديثات مسجلة
              </span>
            )}
          </div>

          <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-xs divide-y divide-slate-100 dark:divide-slate-800">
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

                    {isParentMode && isNeedsHelp && updateDetailsOpen && (
                      <div id={updatePanelId} className="pr-0 sm:pr-12">
                        <NeedsHelpLessonDetailsBody record={item} includeSubject={true} />
                      </div>
                    )}
                  </div>
                );
              })
            ) : (
              <div className="w-full p-5 text-center text-xs text-slate-500 dark:text-slate-400">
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
