import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronLeft,
  Circle,
  ExternalLink,
  Info,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import {
  ISSUE_LIMITS,
  buildProgressId,
  countLessonStatusesForLessons,
  countLessonStatusesForSubject,
  formatLessonCountArabic,
  formatLessonStatusArabic,
  formatUnitCountArabic,
  groupLessonsByUnit,
  resolveLessonStatus,
  type LessonComprehensionStatus,
  type LessonIssueDetailsInput,
  type LessonItem,
  type LessonProgressRecord,
  type SubjectItem,
} from '../../utils/curriculum';
import { formatLessonSyncErrorArabic } from '../../utils/lessonSync';
import {
  NeedsHelpArrowButton,
  NeedsHelpLessonDetailsBody,
} from '../parent/NeedsHelpDetailsAccordion';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { SubjectCardIllustration, SubjectIcon } from './EduIcons';

interface SubjectLessonsViewProps {
  subject: SubjectItem;
  progressById: Record<string, LessonProgressRecord>;
  readOnly?: boolean;
  studentLabel?: string;
  gradeLevel?: string;
  studentUid?: string;
  canAccessPdf?: boolean;
  onOpenPricing?: () => void;
  canSummarize?: boolean;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onBack: () => void;
  onToggleLesson: (lesson: LessonItem, nextReviewed: boolean) => Promise<void>;
  onSelectLessonStatus?: (
    lesson: LessonItem,
    nextStatus: LessonComprehensionStatus,
    issueDetails?: LessonIssueDetailsInput,
    options?: { preserveNotes?: boolean },
  ) => Promise<void>;
  syncError?: string | null;
  onRetrySync?: () => void;
  embeddedInWorkspace?: boolean;
}

export function SubjectLessonsView({
  subject,
  progressById,
  readOnly = false,
  studentLabel,
  gradeLevel,
  studentUid,
  canAccessPdf = false,
  onOpenPricing,
  canSummarize = false,
  theme,
  onToggleTheme,
  onBack,
  onToggleLesson,
  onSelectLessonStatus,
  syncError = null,
  onRetrySync,
  embeddedInWorkspace = false,
}: SubjectLessonsViewProps) {
  const [selectedUnitTitle, setSelectedUnitTitle] = useState<string | null>(null);
  const [pendingLessonId, setPendingLessonId] = useState<string | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [selectedLesson, setSelectedLesson] = useState<LessonItem | null>(null);

  const [expandedUnitNeedsHelp, setExpandedUnitNeedsHelp] = useState<Record<string, boolean>>({});
  const [expandedLessonDetails, setExpandedLessonDetails] = useState<Record<string, boolean>>({});

  const [issueModalLesson, setIssueModalLesson] = useState<LessonItem | null>(null);
  const [issueIsExercise, setIssueIsExercise] = useState(false);
  const [issueExerciseTitle, setIssueExerciseTitle] = useState('');
  const [issueExerciseNumber, setIssueExerciseNumber] = useState('');
  const [issueStudentNote, setIssueStudentNote] = useState('');
  const [issueSubmitting, setIssueSubmitting] = useState(false);
  const [detailIssueScope, setDetailIssueScope] = useState<'lesson' | 'exercise' | null>(null);
  const [confirmClearModal, setConfirmClearModal] = useState<{
    lesson: LessonItem;
    nextStatus: LessonComprehensionStatus;
    closeDetailAfter: boolean;
  } | null>(null);

  useEffect(() => {
    setSelectedUnitTitle(null);
    setSelectedLesson(null);
    setDetailIssueScope(null);
    setStatusError(null);
    setExpandedUnitNeedsHelp({});
    setExpandedLessonDetails({});
    setIssueModalLesson(null);
  }, [subject.subjectId]);

  const subjectCounts = countLessonStatusesForSubject(subject, progressById);
  const subjectPercent =
    subjectCounts.total > 0 ? Math.round((subjectCounts.understood / subjectCounts.total) * 100) : 0;
  const unitGroups = groupLessonsByUnit(subject.lessons);
  const activeUnitGroup = selectedUnitTitle
    ? unitGroups.find((g) => g.unitTitle === selectedUnitTitle) ?? null
    : null;

  const handleHeaderBack = () => {
    if (activeUnitGroup) {
      setSelectedUnitTitle(null);
      setSelectedLesson(null);
      setDetailIssueScope(null);
      return;
    }
    onBack();
  };

  const hasSavedIssueNote = (lesson: LessonItem): boolean => {
    const pid = buildProgressId(subject.subjectId, lesson.lessonId);
    const existing = progressById[pid];
    return Boolean(
      existing &&
        (existing.studentNote?.trim() ||
          existing.exerciseTitle?.trim() ||
          existing.exerciseNumber?.trim()),
    );
  };

  const handleStatusChange = async (
    lesson: LessonItem,
    nextStatus: LessonComprehensionStatus,
    issueDetails?: LessonIssueDetailsInput,
    options?: { preserveNotes?: boolean; skipConfirm?: boolean; closeDetailAfter?: boolean },
  ) => {
    if (readOnly || pendingLessonId === lesson.lessonId) return;
    if (
      !options?.skipConfirm &&
      nextStatus !== 'needs_help' &&
      resolveLessonStatus(progressById[buildProgressId(subject.subjectId, lesson.lessonId)]) ===
        'needs_help' &&
      hasSavedIssueNote(lesson)
    ) {
      setConfirmClearModal({
        lesson,
        nextStatus,
        closeDetailAfter: Boolean(options?.closeDetailAfter),
      });
      return;
    }

    setStatusError(null);
    setPendingLessonId(lesson.lessonId);
    try {
      if (onSelectLessonStatus) {
        await onSelectLessonStatus(lesson, nextStatus, issueDetails, {
          preserveNotes: options?.preserveNotes,
        });
      } else {
        await onToggleLesson(lesson, nextStatus === 'understood');
      }
      if (options?.closeDetailAfter) {
        setSelectedLesson(null);
        setDetailIssueScope(null);
      }
    } catch (error) {
      setStatusError(formatLessonSyncErrorArabic(error, 'student'));
      throw error;
    } finally {
      setPendingLessonId(null);
    }
  };

  const openLessonDetail = (lesson: LessonItem) => {
    const pid = buildProgressId(subject.subjectId, lesson.lessonId);
    const existing = progressById[pid];
    const existingStatus = resolveLessonStatus(existing);
    const hasExistingExercise = Boolean(
      (existing?.exerciseTitle && existing.exerciseTitle.trim()) ||
        (existing?.exerciseNumber && existing.exerciseNumber.trim()),
    );
    setIssueExerciseTitle(existing?.exerciseTitle ?? '');
    setIssueExerciseNumber(existing?.exerciseNumber ?? '');
    setIssueStudentNote(existing?.studentNote ?? '');
    setDetailIssueScope(
      existingStatus === 'needs_help' && hasExistingExercise ? 'exercise' : 'lesson',
    );
    setSelectedLesson(lesson);
  };

  const openIssueModalForLesson = (lesson: LessonItem) => {
    if (readOnly) return;
    const pid = buildProgressId(subject.subjectId, lesson.lessonId);
    const existing = progressById[pid];
    const hasExistingExercise = Boolean(
      (existing?.exerciseTitle && existing.exerciseTitle.trim()) ||
        (existing?.exerciseNumber && existing.exerciseNumber.trim()),
    );
    setIssueIsExercise(hasExistingExercise);
    setIssueExerciseTitle(existing?.exerciseTitle ?? '');
    setIssueExerciseNumber(existing?.exerciseNumber ?? '');
    setIssueStudentNote(existing?.studentNote ?? '');
    setSelectedLesson(null);
    setDetailIssueScope(null);
    setIssueModalLesson(lesson);
  };

  const handleSubmitDetailIssue = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selectedLesson || !detailIssueScope || issueSubmitting) return;
    const isExercise = detailIssueScope === 'exercise';
    setIssueSubmitting(true);
    try {
      await handleStatusChange(selectedLesson, 'needs_help', {
        isExercise,
        exerciseTitle: isExercise ? issueExerciseTitle : '',
        exerciseNumber: isExercise ? issueExerciseNumber : '',
        studentNote: issueStudentNote,
      });
      setSelectedLesson(null);
      setDetailIssueScope(null);
    } catch {
      // Error surfaced in statusError banner
    } finally {
      setIssueSubmitting(false);
    }
  };

  const handleSubmitIssueModal = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!issueModalLesson || issueSubmitting) return;
    setIssueSubmitting(true);
    try {
      await handleStatusChange(issueModalLesson, 'needs_help', {
        isExercise: issueIsExercise,
        exerciseTitle: issueIsExercise ? issueExerciseTitle : '',
        exerciseNumber: issueIsExercise ? issueExerciseNumber : '',
        studentNote: issueStudentNote,
      });
      setIssueModalLesson(null);
    } catch {
      // Error surfaced in statusError banner
    } finally {
      setIssueSubmitting(false);
    }
  };

  const toggleUnitAccordion = (unitTitle: string) => {
    setExpandedUnitNeedsHelp((prev) => ({
      ...prev,
      [unitTitle]: !prev[unitTitle],
    }));
  };

  const toggleLessonDetailsAccordion = (progressId: string) => {
    setExpandedLessonDetails((prev) => ({
      ...prev,
      [progressId]: !prev[progressId],
    }));
  };

  const verificationLabel =
    subject.verificationStatus === 'partial'
      ? 'فهرس جزئي (حسب الطبعة والتدرج السنوي)'
      : 'مُتحقق من المنهاج الرسمي';

  return (
    <div
      className={
        embeddedInWorkspace
          ? 'text-[#0F172A] dark:text-slate-100'
          : 'min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 pb-24 transition-colors'
      }
    >
      {!embeddedInWorkspace && (
        <header className="sticky top-0 z-30 border-b border-slate-200/85 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
          <div className="max-w-5xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={handleHeaderBack}
                aria-label={activeUnitGroup ? 'العودة إلى قائمة الوحدات' : 'العودة إلى فهرس المواد'}
                className="min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800/80 hover:bg-slate-100 dark:hover:bg-slate-700 flex items-center justify-center transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
              >
                <ArrowRight className="w-4 h-4 text-[#0F172A] dark:text-white" aria-hidden="true" />
              </button>

              <div className="min-w-0">
                <h1 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white truncate">
                  {subject.title}
                </h1>
                <p
                  data-clarity-mask="true"
                  className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate"
                >
                  {activeUnitGroup
                    ? activeUnitGroup.unitTitle
                    : studentLabel
                      ? `متابعة التلميذ: ${studentLabel}`
                      : 'الوحدات والمقاطع الدراسية'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {theme && onToggleTheme && (
                <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
              )}
              <div className="w-10 h-10 rounded-xl bg-[#174A7E] text-white flex items-center justify-center shrink-0">
                <SubjectIcon iconKey={subject.iconKey} className="w-5 h-5 text-white" />
              </div>
            </div>
          </div>
        </header>
      )}

      <main className="max-w-5xl mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7 pb-6 space-y-5 sm:space-y-6">
        {embeddedInWorkspace && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={handleHeaderBack}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:border-[#174A7E] dark:hover:border-blue-400 text-xs font-semibold text-[#0F172A] dark:text-slate-100 inline-flex items-center gap-2 cursor-pointer transition-colors shrink-0"
              >
                <ArrowRight className="w-4 h-4 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                <span>{activeUnitGroup ? 'العودة إلى الوحدات' : 'فهرس المواد'}</span>
              </button>

              <nav
                aria-label="مسار المادة"
                className="hidden sm:flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 min-w-0"
              >
                <span className="truncate font-semibold text-[#0F172A] dark:text-white">
                  {subject.title}
                </span>
                {activeUnitGroup && (
                  <>
                    <span aria-hidden="true">/</span>
                    <span className="truncate max-w-[260px] text-[#174A7E] dark:text-blue-400 font-medium">
                      {activeUnitGroup.unitTitle}
                    </span>
                  </>
                )}
              </nav>
            </div>

            {studentLabel && (
              <span
                data-clarity-mask="true"
                className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate"
              >
                التلميذ: <strong className="text-[#0F172A] dark:text-white">{studentLabel}</strong>
              </span>
            )}
          </div>
        )}

        {/* Subject Overview Card */}
        <section
          aria-label="معلومات المادة"
          className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-5 sm:p-6 space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0 flex-1">
              <SubjectCardIllustration
                iconKey={subject.iconKey}
                className="w-14 h-14 sm:w-16 sm:h-16 shrink-0"
              />
              <div className="space-y-1.5 min-w-0 flex-1">
                <h2 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white truncate">
                  {subject.title}
                </h2>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-slate-500 dark:text-slate-400 tabular-nums">
                  {subject.gradeLevel && (
                    <>
                      <span className="font-semibold text-[#174A7E] dark:text-blue-400">
                        {subject.gradeLevel}
                      </span>
                      <span aria-hidden="true">·</span>
                    </>
                  )}
                  <span>{formatUnitCountArabic(unitGroups.length)}</span>
                  <span aria-hidden="true">·</span>
                  <span>{formatLessonCountArabic(subject.lessonCount)}</span>
                </div>
              </div>
            </div>

            <div className="sm:text-left shrink-0 space-y-1">
              <p className="text-xs text-slate-500 dark:text-slate-400">نسبة الإتقان</p>
              <p className="text-xl font-bold text-[#174A7E] dark:text-blue-400 tabular-nums">
                {subjectPercent}%
              </p>
            </div>
          </div>

          <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div
              className="h-full rounded-full bg-[#174A7E] dark:bg-blue-500 transition-all duration-300"
              style={{ width: `${subjectPercent}%` }}
            />
          </div>

          <div className="grid grid-cols-3 gap-1.5 sm:gap-3 pt-1 text-[11px] sm:text-xs tabular-nums">
            <div className="rounded-xl bg-emerald-50/60 dark:bg-emerald-950/25 border border-emerald-200/70 dark:border-emerald-800/50 px-2 sm:px-3 py-2 flex flex-col min-[420px]:flex-row items-center min-[420px]:justify-between gap-1 text-center min-[420px]:text-right">
              <span className="text-emerald-800 dark:text-emerald-300 font-medium flex items-center gap-1 whitespace-nowrap">
                <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>فهمت</span>
              </span>
              <span className="font-bold text-emerald-700 dark:text-emerald-300">
                {subjectCounts.understood}
              </span>
            </div>

            <div className="rounded-xl bg-rose-50/60 dark:bg-rose-950/25 border border-rose-200/70 dark:border-rose-800/50 px-2 sm:px-3 py-2 flex flex-col min-[420px]:flex-row items-center min-[420px]:justify-between gap-1 text-center min-[420px]:text-right">
              <span className="text-rose-800 dark:text-rose-300 font-medium flex items-center gap-1 whitespace-nowrap">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                <span>مساعدة</span>
              </span>
              <span className="font-bold text-rose-700 dark:text-rose-300">
                {subjectCounts.needsHelp}
              </span>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 px-2 sm:px-3 py-2 flex flex-col min-[420px]:flex-row items-center min-[420px]:justify-between gap-1 text-center min-[420px]:text-right">
              <span className="text-slate-600 dark:text-slate-300 font-medium whitespace-nowrap">
                غير محدد
              </span>
              <span className="font-bold text-[#0F172A] dark:text-slate-100">
                {subjectCounts.unset}
              </span>
            </div>
          </div>

          {subject.sourceName && (
            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <span
                  className={`font-semibold ${
                    subject.verificationStatus === 'partial'
                      ? 'text-amber-700 dark:text-amber-300'
                      : 'text-[#174A7E] dark:text-blue-400'
                  }`}
                >
                  {verificationLabel}
                </span>
                <span aria-hidden="true">·</span>
                <span>{subject.sourceName}</span>
                {subject.sourceYear && <span>({subject.sourceYear})</span>}
              </div>
              {subject.sourceUrl && (
                <a
                  href={subject.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 text-[#174A7E] dark:text-blue-400 hover:underline font-semibold"
                >
                  <span>المصدر</span>
                  <ExternalLink className="w-3 h-3" aria-hidden="true" />
                </a>
              )}
            </div>
          )}
        </section>

        {readOnly && (
          <div
            role="note"
            className="rounded-2xl bg-blue-50/75 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 p-4 text-xs sm:text-sm text-[#174A7E] dark:text-blue-200 leading-relaxed"
          >
            وضع المشاهدة فقط: تعتمد حالة فهم الدروس على ما يحدده التلميذ بنفسه، ولا يمكن لولي الأمر تعديلها.
          </div>
        )}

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

        {statusError && (
          <div
            role="alert"
            className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 text-xs sm:text-sm text-red-900 dark:text-red-200 flex items-center justify-between gap-3"
          >
            <span>{statusError}</span>
            <button
              type="button"
              onClick={() => setStatusError(null)}
              aria-label="إغلاق التنبيه"
              className="p-1.5 rounded-lg text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        )}

        {!activeUnitGroup ? (
          <section aria-labelledby="units-index-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                id="units-index-heading"
                className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white"
              >
                الوحدات والمقاطع الدراسية
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400">
                اختر وحدة لعرض دروسها
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 items-start">
              {unitGroups.map((group, idx) => {
                const uCounts = countLessonStatusesForLessons(
                  subject.subjectId,
                  group.lessons,
                  progressById,
                );
                const percent =
                  uCounts.total > 0 ? Math.round((uCounts.understood / uCounts.total) * 100) : 0;
                const unitNeedsHelpLessons = group.lessons
                  .map((lesson) => {
                    const pid = buildProgressId(subject.subjectId, lesson.lessonId);
                    const rec = progressById[pid];
                    return { lesson, pid, rec };
                  })
                  .filter((item) => resolveLessonStatus(item.rec) === 'needs_help' && item.rec);
                const unitPanelId = `unit-needs-help-panel-${idx}`;
                const unitOpen = Boolean(expandedUnitNeedsHelp[group.unitTitle]);

                return (
                  <div
                    key={group.unitTitle}
                    className="group bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 hover:border-[#174A7E]/60 dark:hover:border-blue-400/60 transition-colors flex flex-col overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setSelectedUnitTitle(group.unitTitle)}
                      className="w-full p-4 sm:p-5 text-right flex flex-col justify-between gap-3.5 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
                    >
                      <div className="flex items-start justify-between gap-3 w-full">
                        <div className="flex items-start gap-3 min-w-0">
                          <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#174A7E] dark:text-blue-400 font-bold text-sm flex items-center justify-center shrink-0 tabular-nums">
                            {idx + 1}
                          </div>
                          <div className="min-w-0 space-y-1">
                            <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white leading-snug">
                              {group.unitTitle}
                            </h3>
                            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                              {formatLessonCountArabic(uCounts.total)}
                            </p>
                          </div>
                        </div>
                        <ChevronLeft
                          className="w-5 h-5 text-slate-400 dark:text-slate-500 group-hover:text-[#174A7E] dark:group-hover:text-blue-400 shrink-0 mt-1 transition-colors"
                          aria-hidden="true"
                        />
                      </div>

                      <div className="space-y-2 w-full">
                        <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-emerald-600 dark:bg-emerald-500 transition-all"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-semibold tabular-nums">
                          <span className="text-emerald-700 dark:text-emerald-400">
                            فهمت {uCounts.understood}/{uCounts.total}
                          </span>
                          {!readOnly && uCounts.needsHelp > 0 && (
                            <span className="text-rose-700 dark:text-rose-300">
                              تحتاج مساعدة: {uCounts.needsHelp}
                            </span>
                          )}
                        </div>
                      </div>
                    </button>

                    {readOnly && uCounts.needsHelp > 0 && unitNeedsHelpLessons.length > 0 && (
                      <div className="px-4 sm:px-5 pb-3.5 pt-2.5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                            <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>دروس لم يفهمها التلميذ: {uCounts.needsHelp}</span>
                          </span>
                          <NeedsHelpArrowButton
                            expanded={unitOpen}
                            onToggle={() => toggleUnitAccordion(group.unitTitle)}
                            controlsId={unitPanelId}
                            ariaLabel={`${unitOpen ? 'إغلاق' : 'عرض'} تفاصيل الدروس التي لم يفهمها التلميذ في ${group.unitTitle}`}
                            compact
                          />
                        </div>

                        {unitOpen && (
                          <div id={unitPanelId} className="space-y-2.5 pt-1">
                            {unitNeedsHelpLessons.map(({ pid, rec }) => {
                              if (!rec) return null;
                              const lessonOpen = Boolean(expandedLessonDetails[pid]);
                              const lessonPanelId = `unit-inline-lesson-${pid}`;
                              return (
                                <div
                                  key={pid}
                                  className="rounded-xl border border-rose-200/80 dark:border-rose-900/60 bg-rose-50/40 dark:bg-rose-950/20 p-3 space-y-2"
                                >
                                  <div className="flex items-center justify-between gap-2">
                                    <span className="text-xs font-bold text-[#0F172A] dark:text-white leading-snug">
                                      {rec.lessonTitle}
                                    </span>
                                    <NeedsHelpArrowButton
                                      expanded={lessonOpen}
                                      onToggle={() => toggleLessonDetailsAccordion(pid)}
                                      controlsId={lessonPanelId}
                                      ariaLabel={`${lessonOpen ? 'إخفاء' : 'عرض'} تفاصيل ${rec.lessonTitle}`}
                                      compact
                                    />
                                  </div>
                                  {lessonOpen && (
                                    <div id={lessonPanelId}>
                                      <NeedsHelpLessonDetailsBody
                                        record={rec}
                                        includeSubject={true}
                                        gradeLevel={gradeLevel}
                                        studentUid={studentUid}
                                        canAccessPdf={canAccessPdf}
                                        onOpenPricing={onOpenPricing}
                                        canSummarize={readOnly && canSummarize}
                                        showTextbookPage={readOnly}
                                      />
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <section aria-labelledby="lessons-index-heading" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <h2
                  id="lessons-index-heading"
                  className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white"
                >
                  {activeUnitGroup.unitTitle}
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  {formatLessonCountArabic(activeUnitGroup.lessons.length)}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setSelectedUnitTitle(null)}
                className="min-h-[40px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:border-[#174A7E] dark:hover:border-blue-400 text-xs font-semibold text-[#174A7E] dark:text-blue-300 inline-flex items-center gap-1.5 cursor-pointer transition-colors"
              >
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                <span>كل الوحدات</span>
              </button>
            </div>

            <ul className="space-y-3">
              {activeUnitGroup.lessons.map((lesson) => {
                const pid = buildProgressId(subject.subjectId, lesson.lessonId);
                const progressRecord = progressById[pid];
                const status = resolveLessonStatus(progressRecord);
                const isBusy = pendingLessonId === lesson.lessonId;
                const lessonDetailsOpen = Boolean(expandedLessonDetails[pid]);
                const lessonDetailsPanelId = `lesson-needs-help-panel-${pid}`;

                return (
                  <li key={lesson.lessonId}>
                    <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 hover:border-[#174A7E]/50 dark:hover:border-blue-400/50 p-4 sm:p-5 space-y-3.5 transition-colors">
                      <button
                        type="button"
                        onClick={() => openLessonDetail(lesson)}
                        aria-label={`فتح تفاصيل ${lesson.title}`}
                        className="group/lesson w-full text-right cursor-pointer flex items-center justify-between gap-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] rounded-lg"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="text-xs font-semibold text-[#174A7E] dark:text-blue-400">
                            {lesson.numberLabel}
                          </p>
                          <p className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white leading-snug">
                            {lesson.title}
                          </p>
                        </div>

                        <span className="w-9 h-9 rounded-xl bg-slate-100/90 dark:bg-slate-800 text-slate-600 dark:text-slate-300 group-hover/lesson:bg-[#174A7E] group-hover/lesson:text-white flex items-center justify-center shrink-0 transition-colors">
                          <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                        </span>
                      </button>

                      {readOnly ? (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-3">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs text-slate-500 dark:text-slate-400">
                              حالة التلميذ:
                            </span>
                            <div className="flex items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                                  status === 'understood'
                                    ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800/70'
                                    : status === 'needs_help'
                                      ? 'bg-rose-50 dark:bg-rose-950/50 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-800/70'
                                      : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border border-slate-200 dark:border-slate-700'
                                }`}
                              >
                                {status === 'understood' && (
                                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                {status === 'needs_help' && (
                                  <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                                )}
                                {status === 'unset' && (
                                  <Circle className="w-3 h-3" aria-hidden="true" />
                                )}
                                <span>{formatLessonStatusArabic(status)}</span>
                              </span>

                              {status === 'needs_help' && progressRecord && (
                                <NeedsHelpArrowButton
                                  expanded={lessonDetailsOpen}
                                  onToggle={() => toggleLessonDetailsAccordion(pid)}
                                  controlsId={lessonDetailsPanelId}
                                  ariaLabel={`${lessonDetailsOpen ? 'إغلاق' : 'عرض'} تفاصيل الصعوبة لدرس ${lesson.title}`}
                                  compact
                                />
                              )}
                            </div>
                          </div>

                          {status === 'needs_help' && progressRecord && lessonDetailsOpen && (
                            <div id={lessonDetailsPanelId}>
                              <NeedsHelpLessonDetailsBody
                                record={progressRecord}
                                includeSubject={true}
                                gradeLevel={gradeLevel}
                                studentUid={studentUid}
                                canAccessPdf={canAccessPdf}
                                onOpenPricing={onOpenPricing}
                                canSummarize={readOnly && canSummarize}
                                showTextbookPage={readOnly}
                              />
                            </div>
                          )}
                        </div>
                      ) : (
                        <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
                          <div
                            role="group"
                            aria-label={`تحديد حالة فهم: ${lesson.title}`}
                            className="grid grid-cols-1 min-[375px]:grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-50/90 dark:bg-slate-900/70 border border-slate-200/70 dark:border-slate-800"
                          >
                            <button
                              type="button"
                              disabled={isBusy}
                              aria-pressed={status === 'understood'}
                              onClick={() => void handleStatusChange(lesson, 'understood')}
                              className={`min-h-[42px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                                status === 'understood'
                                  ? 'bg-emerald-600 text-white shadow-xs'
                                  : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-emerald-50 dark:hover:bg-emerald-950/30'
                              }`}
                            >
                              <Check className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>فهمت</span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              aria-pressed={status === 'unset'}
                              onClick={() => void handleStatusChange(lesson, 'unset')}
                              className={`min-h-[42px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                                status === 'unset'
                                  ? 'bg-slate-700 dark:bg-slate-700 text-white shadow-xs'
                                  : 'bg-transparent text-slate-600 dark:text-slate-300 hover:bg-slate-200/60 dark:hover:bg-slate-800'
                              }`}
                            >
                              <Circle className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span>غير محدد</span>
                            </button>

                            <button
                              type="button"
                              disabled={isBusy}
                              aria-pressed={status === 'needs_help'}
                              onClick={() => openIssueModalForLesson(lesson)}
                              className={`min-h-[42px] sm:min-h-[38px] px-2.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-60 ${
                                status === 'needs_help'
                                  ? 'bg-rose-600 text-white shadow-xs'
                                  : 'bg-transparent text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-950/30'
                              }`}
                            >
                              <AlertTriangle className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                              <span>أحتاج مساعدة</span>
                            </button>
                          </div>

                          {status === 'needs_help' && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-rose-50/70 dark:bg-rose-950/25 border border-rose-200/80 dark:border-rose-900/60 px-3.5 py-2.5 text-xs">
                              <span
                                data-clarity-mask="true"
                                className="text-rose-800 dark:text-rose-200 truncate"
                              >
                                {progressRecord?.exerciseTitle
                                  ? `تمرين: ${progressRecord.exerciseTitle}${progressRecord.exerciseNumber ? ` (${progressRecord.exerciseNumber})` : ''}`
                                  : progressRecord?.studentNote
                                    ? `ملاحظتك: ${progressRecord.studentNote}`
                                    : 'تم تسجيل حاجتك لمساعدة — يمكنك إضافة تفاصيل التمرين أو ملاحظة'}
                              </span>
                              <button
                                type="button"
                                onClick={() => openIssueModalForLesson(lesson)}
                                className="font-bold text-[#174A7E] dark:text-blue-400 hover:underline shrink-0 cursor-pointer"
                              >
                                تعديل التفاصيل
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        )}

        <div
          role="note"
          className="rounded-2xl bg-blue-50/75 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 p-4 flex items-center gap-3 text-[#174A7E] dark:text-blue-200"
        >
          <Info className="w-5 h-5 shrink-0" aria-hidden="true" />
          <p className="text-xs sm:text-sm font-medium leading-relaxed">
            {readOnly
              ? 'ملاحظة: علامة «فهمت» باللون الأخضر تعني إتقان ابنك للدرس، وعلامة «أحتاج مساعدة» باللون الأحمر توضّح الدروس التي يطلب فيها متابعتك.'
              : 'ملاحظة: «فهمت» باللون الأخضر يعني إتقان الدرس، و«أحتاج مساعدة» باللون الأحمر يُنبه ولي أمرك لمساعدتك في هذا الدرس.'}
          </p>
        </div>
      </main>

      {selectedLesson && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="lesson-detail-title"
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <div
            className={`w-full bg-white dark:bg-[#0F172A] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 sm:space-y-5 shadow-xl max-h-[92dvh] overflow-y-auto ${
              readOnly ? 'sm:max-w-2xl' : 'sm:max-w-lg'
            }`}
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-[#174A7E] dark:text-blue-400">
                  {subject.title}
                  {selectedLesson.unitTitle ? ` · ${selectedLesson.unitTitle}` : ''} ·{' '}
                  {selectedLesson.numberLabel}
                </p>
                <h3 id="lesson-detail-title" className="text-lg font-bold text-[#0F172A] dark:text-white">
                  {selectedLesson.title}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  setSelectedLesson(null);
                  setDetailIssueScope(null);
                }}
                aria-label="إغلاق تفاصيل الدرس"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            {(() => {
              const pid = buildProgressId(subject.subjectId, selectedLesson.lessonId);
              const progressRecord = progressById[pid];
              const status = resolveLessonStatus(progressRecord);

              return (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 flex items-center justify-between gap-3">
                    <span className="text-sm font-medium text-[#0F172A] dark:text-slate-200">
                      حالة الفهم الذاتي
                    </span>
                    <span
                      className={`text-xs font-bold ${
                        status === 'understood'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : status === 'needs_help'
                            ? 'text-rose-700 dark:text-rose-400'
                            : 'text-slate-500 dark:text-slate-400'
                      }`}
                    >
                      {formatLessonStatusArabic(status)}
                    </span>
                  </div>

                  {readOnly && status === 'needs_help' && progressRecord && (
                    <NeedsHelpLessonDetailsBody
                      record={progressRecord}
                      includeSubject={true}
                      gradeLevel={gradeLevel}
                      studentUid={studentUid}
                      canAccessPdf={canAccessPdf}
                      onOpenPricing={onOpenPricing}
                      canSummarize={readOnly && canSummarize}
                      showTextbookPage={readOnly}
                    />
                  )}

                  {readOnly && (status !== 'needs_help' || !progressRecord) && (
                    <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      التلميذ هو من يحدّد من حسابه إذا كانت الصعوبة في الدرس أو التمرين ويكتب التفاصيل، وتظهر هنا تلقائياً عند تسجيل «أحتاج مساعدة».
                    </div>
                  )}

                  {!readOnly && (
                    <div className="space-y-4">
                      <div className="space-y-3 rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-4">
                        <span className="block text-xs font-bold text-[#0F172A] dark:text-white">
                          هل المشكلة في الدرس أو التمرين؟
                        </span>
                        <div
                          className="grid grid-cols-2 gap-2"
                          role="radiogroup"
                          aria-label="تحديد موضع الصعوبة: الدرس أو التمرين"
                        >
                          <button
                            type="button"
                            role="radio"
                            aria-checked={detailIssueScope !== 'exercise'}
                            onClick={() => setDetailIssueScope('lesson')}
                            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                              detailIssueScope !== 'exercise'
                                ? 'bg-[#174A7E] border-[#174A7E] text-white'
                                : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-100 hover:border-[#174A7E]'
                            }`}
                          >
                            الدرس
                          </button>
                          <button
                            type="button"
                            role="radio"
                            aria-checked={detailIssueScope === 'exercise'}
                            onClick={() => setDetailIssueScope('exercise')}
                            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                              detailIssueScope === 'exercise'
                                ? 'bg-[#174A7E] border-[#174A7E] text-white'
                                : 'bg-white dark:bg-[#0F172A] border-slate-200 dark:border-slate-700 text-[#0F172A] dark:text-slate-100 hover:border-[#174A7E]'
                            }`}
                          >
                            التمرين
                          </button>
                        </div>

                        <form
                          onSubmit={(e) => void handleSubmitDetailIssue(e)}
                          data-clarity-mask="true"
                          className="pt-1 space-y-3"
                        >
                          {detailIssueScope === 'exercise' && (
                            <div className="space-y-2.5">
                              <div className="space-y-1">
                                <label
                                  htmlFor="detail-exercise-title"
                                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
                                >
                                  اكتب التمرين أو وصفه المحدد
                                </label>
                                <input
                                  id="detail-exercise-title"
                                  type="text"
                                  value={issueExerciseTitle}
                                  onChange={(e) => setIssueExerciseTitle(e.target.value)}
                                  maxLength={ISSUE_LIMITS.EXERCISE_TITLE_MAX}
                                  placeholder="مثال: حل تمرين توحيد المقامات بالكتاب المدرسي"
                                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
                                />
                              </div>

                              <div className="space-y-1">
                                <label
                                  htmlFor="detail-exercise-number"
                                  className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
                                >
                                  رقم التمرين (إن توفر)
                                </label>
                                <input
                                  id="detail-exercise-number"
                                  type="text"
                                  value={issueExerciseNumber}
                                  onChange={(e) => setIssueExerciseNumber(e.target.value)}
                                  maxLength={ISSUE_LIMITS.EXERCISE_NUMBER_MAX}
                                  placeholder="مثال: 14 ص 30"
                                  className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
                                />
                              </div>
                            </div>
                          )}

                          <div className="space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <label
                                htmlFor="detail-student-note"
                                className="text-xs font-semibold text-[#0F172A] dark:text-slate-200"
                              >
                                {detailIssueScope === 'exercise'
                                  ? 'ملاحظة إضافية حول التمرين (اختياري)'
                                  : 'اكتب الدرس أو الجزء الذي لم تفهمه'}
                              </label>
                              <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                                {issueStudentNote.length} / {ISSUE_LIMITS.STUDENT_NOTE_MAX}
                              </span>
                            </div>
                            <textarea
                              id="detail-student-note"
                              rows={3}
                              value={issueStudentNote}
                              onChange={(e) => setIssueStudentNote(e.target.value)}
                              maxLength={ISSUE_LIMITS.STUDENT_NOTE_MAX}
                              placeholder={
                                detailIssueScope === 'exercise'
                                  ? 'اشرح باختصار ما تصعب عليك في التمرين...'
                                  : 'اكتب هنا اسم العنصر أو الفقرة التي لم تفهمها في هذا الدرس...'
                              }
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E] resize-y"
                            />
                          </div>

                          <button
                            type="submit"
                            disabled={issueSubmitting}
                            className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60"
                          >
                            {issueSubmitting
                              ? 'جارٍ الحفظ...'
                              : detailIssueScope === 'exercise'
                                ? 'حفظ صعوبة التمرين وإرسالها لولي الأمر'
                                : 'حفظ صعوبة الدرس وإرسالها لولي الأمر'}
                          </button>
                        </form>
                      </div>

                      {statusError && (
                        <div
                          role="alert"
                          className="rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800 px-3 py-2 text-xs text-red-900 dark:text-red-200"
                        >
                          {statusError}
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          disabled={pendingLessonId === selectedLesson.lessonId || issueSubmitting}
                          onClick={() => {
                            void handleStatusChange(selectedLesson, 'understood', undefined, {
                              closeDetailAfter: true,
                            }).catch(() => {});
                          }}
                          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                            status === 'understood'
                              ? 'bg-emerald-600 text-white'
                              : 'border border-emerald-300 dark:border-emerald-700 text-emerald-700 dark:text-emerald-300 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                          }`}
                        >
                          {pendingLessonId === selectedLesson.lessonId
                            ? 'جارٍ الحفظ...'
                            : 'فهمت الدرس'}
                        </button>

                        <button
                          type="button"
                          disabled={pendingLessonId === selectedLesson.lessonId || issueSubmitting}
                          onClick={() => {
                            void handleStatusChange(selectedLesson, 'unset', undefined, {
                              closeDetailAfter: true,
                            }).catch(() => {});
                          }}
                          className={`min-h-[44px] px-3 py-2 rounded-xl text-xs font-semibold transition-colors cursor-pointer disabled:opacity-60 ${
                            status === 'unset'
                              ? 'bg-slate-700 text-white'
                              : 'border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                          }`}
                        >
                          غير محدد
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {issueModalLesson && !readOnly && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="needs-help-issue-title"
          className="fixed inset-0 z-50 bg-slate-950/55 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <form
            onSubmit={(e) => void handleSubmitIssueModal(e)}
            className="w-full sm:max-w-lg bg-white dark:bg-[#0F172A] rounded-t-3xl sm:rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 pb-[max(1.25rem,env(safe-area-inset-bottom))] space-y-4 sm:space-y-5 shadow-xl max-h-[92dvh] overflow-y-auto"
          >
            <div className="w-10 h-1 rounded-full bg-slate-300 dark:bg-slate-700 mx-auto sm:hidden" />

            <div className="flex items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {subject.title}
                  {issueModalLesson.unitTitle ? ` · ${issueModalLesson.unitTitle}` : ''}
                </p>
                <h3
                  id="needs-help-issue-title"
                  className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white leading-snug"
                >
                  تحديد نقطة الصعوبة في الدرس
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 truncate">
                  {issueModalLesson.numberLabel}: {issueModalLesson.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIssueModalLesson(null)}
                aria-label="إغلاق نافذة تفاصيل الصعوبة"
                className="min-h-[38px] min-w-[38px] flex items-center justify-center rounded-xl text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="space-y-2">
              <span className="block text-xs font-bold text-[#0F172A] dark:text-slate-200">
                هل المشكلة في الدرس أو التمرين؟
              </span>
              <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="نوع الصعوبة: الدرس أو التمرين">
                <button
                  type="button"
                  role="radio"
                  aria-checked={!issueIsExercise}
                  onClick={() => setIssueIsExercise(false)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    !issueIsExercise
                      ? 'bg-[#174A7E] border-[#174A7E] text-white'
                      : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  الدرس
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={issueIsExercise}
                  onClick={() => setIssueIsExercise(true)}
                  className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-bold transition-colors cursor-pointer ${
                    issueIsExercise
                      ? 'bg-[#174A7E] border-[#174A7E] text-white'
                      : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  التمرين
                </button>
              </div>
            </div>

            {issueIsExercise && (
              <div
                data-clarity-mask="true"
                className="space-y-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-3.5"
              >
                <div className="space-y-1.5">
                  <label
                    htmlFor="issue-exercise-title"
                    className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
                  >
                    عنوان أو وصف التمرين المحدد
                  </label>
                  <input
                    id="issue-exercise-title"
                    type="text"
                    value={issueExerciseTitle}
                    onChange={(e) => setIssueExerciseTitle(e.target.value)}
                    maxLength={ISSUE_LIMITS.EXERCISE_TITLE_MAX}
                    placeholder="مثال: حل تمرين توحيد المقامات بالكتاب المدرسي"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="issue-exercise-number"
                    className="block text-xs font-semibold text-[#0F172A] dark:text-slate-200"
                  >
                    رقم التمرين (إن توفر)
                  </label>
                  <input
                    id="issue-exercise-number"
                    type="text"
                    value={issueExerciseNumber}
                    onChange={(e) => setIssueExerciseNumber(e.target.value)}
                    maxLength={ISSUE_LIMITS.EXERCISE_NUMBER_MAX}
                    placeholder="مثال: 14 ص 30"
                    className="w-full min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
                  />
                </div>
              </div>
            )}

            <div data-clarity-mask="true" className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="issue-student-note"
                  className="text-xs font-bold text-[#0F172A] dark:text-slate-200"
                >
                  {issueIsExercise
                    ? 'ملاحظة إضافية حول التمرين (اختياري)'
                    : 'اكتب الدرس أو الجزء الذي لم تفهمه'}
                </label>
                <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums">
                  {issueStudentNote.length} / {ISSUE_LIMITS.STUDENT_NOTE_MAX}
                </span>
              </div>
              <textarea
                id="issue-student-note"
                rows={3}
                value={issueStudentNote}
                onChange={(e) => setIssueStudentNote(e.target.value)}
                maxLength={ISSUE_LIMITS.STUDENT_NOTE_MAX}
                placeholder="اكتب هنا الجزء الذي لم تفهمه أو ما الذي تصعب عليك في الدرس أو التمرين..."
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] text-xs sm:text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E] resize-y"
              />
            </div>

            <div className="flex flex-col min-[360px]:flex-row items-stretch min-[360px]:items-center gap-2.5 pt-1">
              <button
                type="submit"
                disabled={issueSubmitting}
                className="flex-1 min-h-[44px] px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs sm:text-sm font-bold transition-colors cursor-pointer disabled:opacity-60 text-center"
              >
                {issueSubmitting ? 'جارٍ الحفظ...' : 'حفظ «لم أفهم» وإرسال التفاصيل'}
              </button>
              <button
                type="button"
                disabled={issueSubmitting}
                onClick={() => setIssueModalLesson(null)}
                className="min-h-[44px] px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-xs sm:text-sm font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </form>
        </div>
      )}
      {confirmClearModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="confirm-note-title"
          className="fixed inset-0 z-[60] bg-slate-950/55 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="w-full max-w-md bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200 dark:border-slate-800 p-5 sm:p-6 space-y-4 shadow-xl">
            <h3 id="confirm-note-title" className="text-base font-bold text-[#0F172A] dark:text-white">
              تغيير حالة الدرس
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              لديك ملاحظة أو تفاصيل تمرين محفوظة لهذا الدرس. يمكنك تغيير الحالة إلى{' '}
              <span className="font-bold">
                {confirmClearModal.nextStatus === 'understood' ? '«فهمت الدرس»' : '«غير محدد»'}
              </span>{' '}
              مع الاحتفاظ بملاحظتك للرجوع إليها لاحقاً.
            </p>
            <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
              <button
                type="button"
                onClick={() => {
                  const target = confirmClearModal;
                  setConfirmClearModal(null);
                  void handleStatusChange(target.lesson, target.nextStatus, undefined, {
                    preserveNotes: true,
                    skipConfirm: true,
                    closeDetailAfter: target.closeDetailAfter,
                  }).catch(() => {});
                }}
                className="flex-1 min-h-[42px] px-4 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold cursor-pointer"
              >
                حفظ الحالة مع إبقاء الملاحظة
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = confirmClearModal;
                  setConfirmClearModal(null);
                  void handleStatusChange(target.lesson, target.nextStatus, undefined, {
                    preserveNotes: false,
                    skipConfirm: true,
                    closeDetailAfter: target.closeDetailAfter,
                  }).catch(() => {});
                }}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs sm:text-sm font-semibold hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
              >
                مسح الملاحظة
              </button>
              <button
                type="button"
                onClick={() => setConfirmClearModal(null)}
                className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer"
              >
                إلغاء
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
