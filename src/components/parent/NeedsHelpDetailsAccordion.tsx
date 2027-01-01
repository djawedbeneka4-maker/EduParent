import { useId, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Calendar,
  ChevronDown,
  FileText,
  Hash,
  Layers,
  MessageSquare,
} from 'lucide-react';
import {
  DEFAULT_EMPTY_STUDENT_NOTE,
  formatArabicDateTimeShort,
  formatIssueScopeLabelArabic,
  groupNeedsHelpBySubject,
  resolveIssueReportedAtMs,
  type LessonProgressRecord,
  type SubjectItem,
} from '../../utils/curriculum';
import { TextbookPageViewer } from '../shared/TextbookPageViewer';

interface NeedsHelpLessonDetailsBodyProps {
  record: LessonProgressRecord;
  includeSubject?: boolean;
  gradeLevel?: string;
  studentUid?: string;
  canAccessPdf?: boolean;
  onOpenPricing?: () => void;
  canSummarize?: boolean;
  showTextbookPage?: boolean;
}

export function NeedsHelpLessonDetailsBody({
  record,
  includeSubject = true,
  gradeLevel,
  studentUid,
  canAccessPdf = false,
  onOpenPricing,
  canSummarize = false,
  showTextbookPage = false,
}: NeedsHelpLessonDetailsBodyProps) {
  const effectiveStudentUid = studentUid?.trim() || record.studentUid;
  const hasExerciseTitle = Boolean(record.exerciseTitle && record.exerciseTitle.trim().length > 0);
  const hasExerciseNumber = Boolean(record.exerciseNumber && record.exerciseNumber.trim().length > 0);
  const hasExercise = hasExerciseTitle || hasExerciseNumber;
  const studentNoteText =
    record.studentNote && record.studentNote.trim().length > 0
      ? record.studentNote.trim()
      : DEFAULT_EMPTY_STUDENT_NOTE;
  const hasCustomNote = Boolean(record.studentNote && record.studentNote.trim().length > 0);
  const reportedAtMs = resolveIssueReportedAtMs(record);
  const issueScopeLabel = formatIssueScopeLabelArabic(record);

  return (
    <div className="rounded-xl bg-slate-50/90 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-800 p-4 space-y-3.5 text-right">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-200/80 dark:border-slate-800">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
          موضع الصعوبة
        </span>
        <span className="text-xs font-bold text-rose-700 dark:text-rose-300">
          {issueScopeLabel === 'التمرين' ? 'التمرين المحدد' : 'الدرس'}
        </span>
      </div>

      <dl className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-3 text-xs">
        {includeSubject && (
          <div className="flex items-start gap-2.5 min-w-0">
            <BookOpen
              className="w-4 h-4 text-[#174A7E] dark:text-blue-400 shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="min-w-0 space-y-0.5">
              <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                اسم المادة
              </dt>
              <dd className="font-bold text-[#0F172A] dark:text-white break-words">
                {record.subjectTitle}
              </dd>
            </div>
          </div>
        )}

        <div className="flex items-start gap-2.5 min-w-0">
          <Layers
            className="w-4 h-4 text-[#174A7E] dark:text-blue-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-0.5">
            <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              اسم الوحدة أو المقطع
            </dt>
            <dd className="font-bold text-[#0F172A] dark:text-white break-words">
              {record.unitTitle?.trim() || 'غير مصنف ضمن وحدة'}
            </dd>
          </div>
        </div>

        <div
          className={`flex items-start gap-2.5 min-w-0 pt-2 border-t border-slate-200/70 dark:border-slate-800 ${
            includeSubject ? 'sm:col-span-2' : ''
          }`}
        >
          <FileText
            className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-0.5">
            <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              اسم الدرس الذي لم يفهمه التلميذ
            </dt>
            <dd className="font-bold text-[#0F172A] dark:text-white break-words">
              {record.lessonTitle}
            </dd>
          </div>
        </div>

        {hasExercise && (
          <>
            {hasExerciseTitle && (
              <div className="flex items-start gap-2.5 min-w-0 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <AlertTriangle
                  className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-0.5">
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    التمرين المحدد
                  </dt>
                  <dd
                    data-clarity-mask="true"
                    className="font-bold text-[#0F172A] dark:text-white break-words"
                  >
                    {record.exerciseTitle}
                  </dd>
                </div>
              </div>
            )}

            {hasExerciseNumber && (
              <div className="flex items-start gap-2.5 min-w-0 pt-2 border-t border-slate-200/70 dark:border-slate-800">
                <Hash
                  className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <div className="min-w-0 space-y-0.5">
                  <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    رقم التمرين
                  </dt>
                  <dd
                    data-clarity-mask="true"
                    className="font-bold text-[#0F172A] dark:text-white tabular-nums break-words"
                  >
                    {record.exerciseNumber}
                  </dd>
                </div>
              </div>
            )}
          </>
        )}

        <div className="sm:col-span-2 flex items-start gap-2.5 min-w-0 pt-2 border-t border-slate-200/70 dark:border-slate-800">
          <MessageSquare
            className="w-4 h-4 text-[#174A7E] dark:text-blue-400 shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <div className="min-w-0 space-y-0.5 flex-1">
            <dt className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
              ملاحظة التلميذ
            </dt>
            <dd
              data-clarity-mask="true"
              className={`text-xs leading-relaxed break-words ${
                hasCustomNote
                  ? 'font-medium text-[#0F172A] dark:text-slate-100'
                  : 'italic text-slate-500 dark:text-slate-400'
              }`}
            >
              {studentNoteText}
            </dd>
          </div>
        </div>
      </dl>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-200/80 dark:border-slate-800 text-[11px] text-slate-500 dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5 font-medium">
          <Calendar className="w-3.5 h-3.5 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
          <span>تاريخ تسجيل المشكلة:</span>
        </span>
        <span className="font-semibold text-[#0F172A] dark:text-slate-200 tabular-nums">
          {formatArabicDateTimeShort(reportedAtMs)}
        </span>
      </div>

      {showTextbookPage && (
        <div className="pt-3 border-t border-slate-200/80 dark:border-slate-800 space-y-2.5">
          <div className="flex items-center gap-1.5 text-xs font-bold text-[#174A7E] dark:text-blue-400">
            <BookOpen className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>صفحة الكتاب المدرسي المرتبطة بالدرس</span>
          </div>
          <TextbookPageViewer
            gradeLevel={gradeLevel}
            subjectId={record.subjectId}
            subjectTitle={record.subjectTitle}
            lessonId={record.lessonId}
            lessonTitle={record.lessonTitle}
            canAccessPdf={canAccessPdf}
            onOpenPricing={onOpenPricing}
            canSummarize={canSummarize && Boolean(effectiveStudentUid)}
            studentUid={effectiveStudentUid}
          />
        </div>
      )}
    </div>
  );
}

interface NeedsHelpArrowButtonProps {
  expanded: boolean;
  onToggle: () => void;
  ariaLabel: string;
  controlsId: string;
  compact?: boolean;
}

export function NeedsHelpArrowButton({
  expanded,
  onToggle,
  ariaLabel,
  controlsId,
  compact = false,
}: NeedsHelpArrowButtonProps) {
  return (
    <button
      type="button"
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      aria-expanded={expanded}
      aria-controls={controlsId}
      aria-label={ariaLabel}
      className={`inline-flex items-center justify-center rounded-xl border transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] ${
        compact ? 'min-h-[38px] min-w-[38px] p-1.5' : 'min-h-[40px] min-w-[40px] p-1.5'
      } ${
        expanded
          ? 'bg-[#174A7E] border-[#174A7E] text-white'
          : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200 dark:border-rose-800/70 text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/40'
      }`}
    >
      <ChevronDown
        className={`w-4 h-4 transition-transform duration-200 ${expanded ? 'rotate-180' : 'rotate-0'}`}
        aria-hidden="true"
      />
    </button>
  );
}

interface NeedsHelpDetailsSectionProps {
  subjects: SubjectItem[];
  progressById: Record<string, LessonProgressRecord>;
  hasLinkedStudent: boolean;
  studentName?: string;
  gradeLevel?: string;
  studentUid?: string;
  canAccessPdf?: boolean;
  onOpenPricing?: () => void;
  canSummarize?: boolean;
  showTextbookPage?: boolean;
  expandedSubjectIds: Record<string, boolean>;
  onToggleSubject: (subjectId: string) => void;
  onOpenSubject?: (subjectId: string) => void;
}

export function NeedsHelpDetailsSection({
  subjects,
  progressById,
  hasLinkedStudent,
  studentName,
  gradeLevel,
  studentUid,
  canAccessPdf = false,
  onOpenPricing,
  canSummarize = false,
  showTextbookPage = false,
  expandedSubjectIds,
  onToggleSubject,
  onOpenSubject,
}: NeedsHelpDetailsSectionProps) {
  const sectionHeadingId = useId();
  const [expandedLessonIds, setExpandedLessonIds] = useState<Record<string, boolean>>({});

  const subjectGroups = groupNeedsHelpBySubject(Object.values(progressById), subjects);
  const totalNeedsHelp = subjectGroups.reduce((acc, g) => acc + g.records.length, 0);

  const toggleLesson = (progressId: string) => {
    setExpandedLessonIds((prev) => ({
      ...prev,
      [progressId]: !prev[progressId],
    }));
  };

  return (
    <section
      id="needs-help-details-section"
      aria-labelledby={sectionHeadingId}
      className="space-y-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="space-y-0.5">
          <h2
            id={sectionHeadingId}
            className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white flex items-center gap-2"
          >
            <AlertTriangle className="w-5 h-5 text-rose-600 dark:text-rose-400 shrink-0" aria-hidden="true" />
            <span>تفاصيل الدروس والتمارين التي لم يفهمها التلميذ</span>
          </h2>
          <p
            data-clarity-mask="true"
            className="text-xs text-slate-500 dark:text-slate-400"
          >
            {hasLinkedStudent
              ? studentName
                ? `اضغط على السهم بجانب أي مادة أو درس لفتح تفاصيل صعوبات ${studentName}`
                : 'اضغط على السهم بجانب أي مادة أو درس لفتح تفاصيل الصعوبة المسجّلة'
              : 'اربط حساب تلميذ من تبويب «حسابي» لعرض الدروس والتمارين التي يحتاج فيها إلى مساعدة.'}
          </p>
        </div>

        {totalNeedsHelp > 0 && (
          <span className="text-xs font-bold text-rose-700 dark:text-rose-300 tabular-nums">
            إجمالي الحالات: {totalNeedsHelp}
          </span>
        )}
      </div>

      {!hasLinkedStudent ? (
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          لا يوجد حساب تلميذ مرتبط حالياً لعرض تفاصيل صعوباته.
        </div>
      ) : subjectGroups.length === 0 ? (
        <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-6 text-center text-xs text-slate-500 dark:text-slate-400">
          لا توجد دروس أو تمارين مسجّلة بحالة «لم أفهم» حالياً.
        </div>
      ) : (
        <div className="space-y-3">
          {subjectGroups.map((group) => {
            const subjectOpen = Boolean(expandedSubjectIds[group.subjectId]);
            const subjectPanelId = `needs-help-subject-panel-${group.subjectId}`;

            return (
              <div
                key={group.subjectId}
                className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 overflow-hidden transition-colors"
              >
                <div className="p-4 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0">
                    <NeedsHelpArrowButton
                      expanded={subjectOpen}
                      onToggle={() => onToggleSubject(group.subjectId)}
                      controlsId={subjectPanelId}
                      ariaLabel={`${subjectOpen ? 'إغلاق' : 'عرض'} تفاصيل الدروس التي لم يفهمها التلميذ في ${group.subjectTitle}`}
                    />
                    <div className="min-w-0 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm sm:text-base font-bold text-[#0F172A] dark:text-white truncate">
                          {group.subjectTitle}
                        </h3>
                        <span className="text-xs font-semibold text-rose-700 dark:text-rose-300 tabular-nums">
                          · لم أفهم: {group.records.length}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        اضغط على السهم لعرض الدروس والملاحظات المسجّلة
                      </p>
                    </div>
                  </div>

                  {onOpenSubject && (
                    <button
                      type="button"
                      onClick={() => onOpenSubject(group.subjectId)}
                      className="shrink-0 min-h-[38px] px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-semibold text-[#174A7E] dark:text-blue-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors cursor-pointer"
                    >
                      فتح المادة
                    </button>
                  )}
                </div>

                {subjectOpen && (
                  <div
                    id={subjectPanelId}
                    className="border-t border-slate-100 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800 bg-slate-50/40 dark:bg-slate-900/30"
                  >
                    {group.records.map((record) => {
                      const lessonOpen = Boolean(expandedLessonIds[record.progressId]);
                      const lessonPanelId = `needs-help-lesson-panel-${record.progressId}`;

                      return (
                        <div key={record.progressId} className="p-3.5 sm:p-4 space-y-3">
                          <div className="flex flex-wrap items-start justify-between gap-2.5">
                            <div className="flex items-start gap-2.5 min-w-0">
                              <NeedsHelpArrowButton
                                expanded={lessonOpen}
                                onToggle={() => toggleLesson(record.progressId)}
                                controlsId={lessonPanelId}
                                ariaLabel={`${lessonOpen ? 'إخفاء' : 'عرض'} تفاصيل مشكلة درس ${record.lessonTitle}`}
                                compact
                              />
                              <div className="min-w-0 space-y-0.5">
                                {record.unitTitle && (
                                  <p className="text-[11px] font-semibold text-[#174A7E] dark:text-blue-400 truncate">
                                    {record.unitTitle}
                                  </p>
                                )}
                                <p className="text-xs sm:text-sm font-bold text-[#0F172A] dark:text-white leading-snug">
                                  {record.lessonTitle}
                                </p>
                              </div>
                            </div>

                            <span className="shrink-0 text-[11px] font-semibold text-rose-700 dark:text-rose-300">
                              لم أفهم
                            </span>
                          </div>

                          {lessonOpen && (
                            <div id={lessonPanelId}>
                              <NeedsHelpLessonDetailsBody
                                record={record}
                                includeSubject={true}
                                gradeLevel={gradeLevel}
                                studentUid={studentUid}
                                canAccessPdf={canAccessPdf}
                                onOpenPricing={onOpenPricing}
                                canSummarize={canSummarize}
                                showTextbookPage={showTextbookPage && hasLinkedStudent}
                              />
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
}
