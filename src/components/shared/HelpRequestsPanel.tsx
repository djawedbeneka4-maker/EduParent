import { useEffect, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  HelpCircle,
  Loader2,
  MessageSquare,
  Send,
  Users,
} from 'lucide-react';
import {
  resolveTextbookForHelpRequest,
} from '../../data/textbooksCatalog';
import type { ThemeMode } from '../../hooks/useTheme';
import {
  createHelpRequest,
  markHelpRequestResolved,
  replyToHelpRequest,
  subscribeHelpRequests,
  type HelpRequestRecord,
} from '../../services/communicationService';
import type { ParentStudentLink } from '../../services/linkService';
import type { UserProfile } from '../../services/userService';
import {
  ISSUE_LIMITS,
  formatArabicDateTimeShort,
  formatRelativeTimeArabic,
  type SubjectItem,
} from '../../utils/curriculum';
import {
  ALL_GRADE_OPTIONS,
  EDUCATION_STAGES,
  findGradeOption,
  getDefaultSubjectsForGrade,
  getGradeOptionsForStage,
  type EducationStageId,
} from '../../utils/curriculumCatalog';
import {
  applyHelpRequestCompleted,
  canUserCompleteHelpRequest,
  filterActiveHelpRequests,
  type HelpRequestFilter,
} from '../../utils/helpRequests';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { EduParentLogo } from '../student/EduIcons';
import { TextbookPageViewer } from './TextbookPageViewer';

interface HelpRequestsPanelProps {
  profile: UserProfile;
  links: ParentStudentLink[];
  subjects: SubjectItem[];
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onOpenAccountTab: () => void;
  focusedRequestId?: string | null;
  onClearFocusedRequest?: () => void;
  previewRequests?: HelpRequestRecord[];
  onPreviewAction?: (nextRequests: HelpRequestRecord[]) => void;
}

function resolveRequestStageAndGrade(req: HelpRequestRecord): {
  stageLabel: string;
  gradeLevel: string;
} {
  if (req.gradeLevel) {
    const opt = findGradeOption(req.gradeLevel);
    return {
      stageLabel: req.stageLabel || opt.stageLabel,
      gradeLevel: opt.gradeLevel,
    };
  }
  const prefixMatch = /^([1-5]ap|[1-4]am|[1-3]as)_/.exec(req.subjectId);
  const opt = findGradeOption(prefixMatch ? prefixMatch[1] : '2am');
  return {
    stageLabel: req.stageLabel || opt.stageLabel,
    gradeLevel: opt.gradeLevel,
  };
}

export function HelpRequestsPanel({
  profile,
  links,
  subjects,
  theme,
  onToggleTheme,
  onOpenAccountTab,
  focusedRequestId = null,
  onClearFocusedRequest,
  previewRequests,
  onPreviewAction,
}: HelpRequestsPanelProps) {
  const role = profile.role ?? 'student';
  const approvedLinks = links.filter((l) => l.status === 'approved');
  const initialGradeOption = findGradeOption(profile.gradeLevel);

  const [requests, setRequests] = useState<HelpRequestRecord[]>(() => previewRequests ?? []);
  const [loading, setLoading] = useState(previewRequests === undefined);
  const [error, setError] = useState<string | null>(null);

  // Student compose state: Stage -> Grade -> Subject -> Lesson
  const [selectedParentLinkId, setSelectedParentLinkId] = useState<string>(
    approvedLinks[0]?.linkId ?? '',
  );
  const [selectedStageId, setSelectedStageId] = useState<EducationStageId>(
    initialGradeOption.stageId,
  );
  const [selectedGradeLevel, setSelectedGradeLevel] = useState<string>(
    initialGradeOption.gradeLevel,
  );

  const stageGrades = getGradeOptionsForStage(selectedStageId);
  const activeGradeMeta =
    ALL_GRADE_OPTIONS.find((g) => g.gradeLevel === selectedGradeLevel) ??
    stageGrades[0] ??
    initialGradeOption;

  const gradeSubjects =
    activeGradeMeta.gradeLevel === initialGradeOption.gradeLevel && subjects.length > 0
      ? subjects
      : getDefaultSubjectsForGrade(activeGradeMeta.gradeLevel);

  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    gradeSubjects[0]?.subjectId ?? '',
  );
  const [selectedLessonId, setSelectedLessonId] = useState<string>(
    gradeSubjects[0]?.lessons[0]?.lessonId ?? '',
  );
  const [issueScope, setIssueScope] = useState<'lesson' | 'exercise'>('lesson');
  const [exerciseTitle, setExerciseTitle] = useState('');
  const [exerciseNumber, setExerciseNumber] = useState('');
  const [question, setQuestion] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Parent reply state
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyRequestId, setBusyRequestId] = useState<string | null>(null);
  const [filterStatus, setFilterStatus] = useState<HelpRequestFilter>('all');

  useEffect(() => {
    if (previewRequests !== undefined) {
      setRequests(previewRequests);
      setLoading(false);
    }
  }, [previewRequests]);

  useEffect(() => {
    if (approvedLinks.length > 0 && !approvedLinks.some((l) => l.linkId === selectedParentLinkId)) {
      setSelectedParentLinkId(approvedLinks[0].linkId);
    }
  }, [approvedLinks, selectedParentLinkId]);

  useEffect(() => {
    const nextSubjects =
      activeGradeMeta.gradeLevel === initialGradeOption.gradeLevel && subjects.length > 0
        ? subjects
        : getDefaultSubjectsForGrade(activeGradeMeta.gradeLevel);

    if (nextSubjects.length > 0 && !nextSubjects.some((s) => s.subjectId === selectedSubjectId)) {
      setSelectedSubjectId(nextSubjects[0].subjectId);
      setSelectedLessonId(nextSubjects[0].lessons[0]?.lessonId ?? '');
    }
  }, [activeGradeMeta.gradeLevel, initialGradeOption.gradeLevel, subjects, selectedSubjectId]);

  const activeSubject =
    gradeSubjects.find((s) => s.subjectId === selectedSubjectId) ?? gradeSubjects[0];

  useEffect(() => {
    if (
      activeSubject &&
      activeSubject.lessons.length > 0 &&
      !activeSubject.lessons.some((l) => l.lessonId === selectedLessonId)
    ) {
      setSelectedLessonId(activeSubject.lessons[0].lessonId);
    }
  }, [activeSubject, selectedLessonId]);

  const activeLesson =
    activeSubject?.lessons.find((l) => l.lessonId === selectedLessonId) ?? activeSubject?.lessons[0];

  const composeTextbookPreview =
    activeSubject && activeLesson
      ? resolveTextbookForHelpRequest({
          gradeLevel: activeGradeMeta.gradeLevel,
          subjectId: activeSubject.subjectId,
          lessonId: activeLesson.lessonId,
          lessonTitle: activeLesson.title,
        })
      : null;

  const approvedLinkIdsKey = approvedLinks.map((l) => l.linkId).join('|');

  useEffect(() => {
    if (previewRequests !== undefined) return;
    setLoading(true);
    const linkIds = approvedLinkIdsKey ? approvedLinkIdsKey.split('|') : [];
    const unsubscribe = subscribeHelpRequests(
      linkIds,
      (items) => {
        setRequests(items);
        setError(null);
        setLoading(false);
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );
    return () => unsubscribe();
  }, [approvedLinkIdsKey, previewRequests]);

  useEffect(() => {
    if (!focusedRequestId || loading) return;
    setFilterStatus('all');
    const rafId = window.requestAnimationFrame(() => {
      const target = document.getElementById(`help-request-${focusedRequestId}`);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [focusedRequestId, loading, requests.length]);

  const handleStageSelect = (nextStage: EducationStageId) => {
    setSelectedStageId(nextStage);
    const nextGrades = getGradeOptionsForStage(nextStage);
    const defaultGrade = nextGrades[0];
    if (defaultGrade) {
      setSelectedGradeLevel(defaultGrade.gradeLevel);
      const nextSubjects = getDefaultSubjectsForGrade(defaultGrade.gradeLevel);
      setSelectedSubjectId(nextSubjects[0]?.subjectId ?? '');
      setSelectedLessonId(nextSubjects[0]?.lessons[0]?.lessonId ?? '');
    }
  };

  const handleGradeSelect = (nextGradeLevel: string) => {
    setSelectedGradeLevel(nextGradeLevel);
    const nextSubjects = getDefaultSubjectsForGrade(nextGradeLevel);
    setSelectedSubjectId(nextSubjects[0]?.subjectId ?? '');
    setSelectedLessonId(nextSubjects[0]?.lessons[0]?.lessonId ?? '');
  };

  const handleSubmitHelpRequest = async (event: React.FormEvent) => {
    event.preventDefault();
    const targetLink = approvedLinks.find((l) => l.linkId === selectedParentLinkId);
    const subject = activeSubject;
    const lesson = activeLesson;

    if (!targetLink || !subject || !lesson || submitting) return;

    const trimmedQuestion = question.trim();
    if (!trimmedQuestion) return;

    setError(null);
    setSuccessMsg(null);
    setSubmitting(true);
    try {
      if (previewRequests !== undefined && onPreviewAction) {
        const now = Date.now();
        const synthetic: HelpRequestRecord = {
          id: `help_${now}`,
          linkId: targetLink.linkId,
          studentUid: profile.uid,
          parentUid: targetLink.parentUid,
          stageId: activeGradeMeta.stageId,
          stageLabel: activeGradeMeta.stageLabel,
          gradeLevel: activeGradeMeta.gradeLevel,
          subjectId: subject.subjectId,
          subjectTitle: subject.title,
          unitTitle: lesson.unitTitle ?? '',
          lessonId: lesson.lessonId,
          lessonTitle: `${lesson.numberLabel}: ${lesson.title}`,
          issueScope,
          exerciseTitle: issueScope === 'exercise' ? exerciseTitle.trim() : '',
          exerciseNumber: issueScope === 'exercise' ? exerciseNumber.trim() : '',
          question: trimmedQuestion,
          status: 'open',
          parentReply: '',
          repliedAtMs: null,
          resolvedAtMs: null,
          createdAtMs: now,
          updatedAtMs: now,
        };
        onPreviewAction([synthetic, ...requests]);
      } else {
        await createHelpRequest({
          linkId: targetLink.linkId,
          studentUid: profile.uid,
          parentUid: targetLink.parentUid,
          stageId: activeGradeMeta.stageId,
          stageLabel: activeGradeMeta.stageLabel,
          gradeLevel: activeGradeMeta.gradeLevel,
          subjectId: subject.subjectId,
          subjectTitle: subject.title,
          unitTitle: lesson.unitTitle ?? '',
          lessonId: lesson.lessonId,
          lessonTitle: `${lesson.numberLabel}: ${lesson.title}`,
          issueScope,
          exerciseTitle: issueScope === 'exercise' ? exerciseTitle : '',
          exerciseNumber: issueScope === 'exercise' ? exerciseNumber : '',
          question: trimmedQuestion,
        });
      }
      setQuestion('');
      setExerciseTitle('');
      setExerciseNumber('');
      setSuccessMsg('تم إرسال ملاحظتك حول الدرس إلى ولي أمرك بنجاح.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إرسال طلب المساعدة.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendReply = async (req: HelpRequestRecord) => {
    const replyText = (replyDrafts[req.id] ?? '').trim();
    if (!replyText || busyRequestId) return;
    setError(null);
    setBusyRequestId(req.id);
    try {
      if (previewRequests !== undefined && onPreviewAction) {
        const now = Date.now();
        onPreviewAction(
          requests.map((item) =>
            item.id === req.id
              ? {
                  ...item,
                  parentReply: replyText,
                  status: 'answered',
                  repliedAtMs: now,
                  updatedAtMs: now,
                }
              : item,
          ),
        );
      } else {
        await replyToHelpRequest({
          linkId: req.linkId,
          requestId: req.id,
          parentUid: req.parentUid,
          studentUid: req.studentUid,
          subjectTitle: req.subjectTitle,
          parentReply: replyText,
        });
      }
      setReplyDrafts((prev) => ({ ...prev, [req.id]: '' }));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر حفظ الرد.');
    } finally {
      setBusyRequestId(null);
    }
  };

  const handleResolve = async (req: HelpRequestRecord) => {
    if (busyRequestId) return;
    setError(null);
    setBusyRequestId(req.id);
    const previousRequests = requests;
    const updatedRequests = applyHelpRequestCompleted(requests, {
      requestId: req.id,
      completedByUid: profile.uid,
      completedByRole: role,
    });
    try {
      if (previewRequests !== undefined && onPreviewAction) {
        onPreviewAction(updatedRequests);
      } else {
        setRequests(updatedRequests);
        await markHelpRequestResolved({
          linkId: req.linkId,
          requestId: req.id,
          completedByUid: profile.uid,
          completedByRole: role,
        });
      }
    } catch (err) {
      if (previewRequests === undefined) {
        setRequests(previousRequests);
      }
      setError(err instanceof Error ? err.message : 'تعذّر تحديث حالة الطلب.');
    } finally {
      setBusyRequestId(null);
    }
  };

  const visibleRequests = filterActiveHelpRequests(requests, filterStatus);

  return (
    <main className="min-h-screen pb-28 flex flex-col">
      <header className="bg-gradient-to-l from-[#102642] via-[#174A7E] to-[#101D30] dark:from-[#0C1D34] dark:via-[#123359] dark:to-[#08101C] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <EduParentLogo className="w-10 h-10" />
            <div>
              <h1 className="text-lg font-bold">
                مساعدة التلميذ في الدرس
              </h1>
              <p className="text-xs text-blue-100/90">
                {role === 'parent'
                  ? 'ملاحظات الأبناء مع صفحة الدرس المرتبطة من الكتاب المدرسي الرسمي'
                  : 'أرسل ملاحظة حول الدرس الذي لم تفهمه ليظهر لولي أمرك مع صفحة الكتاب'}
              </p>
            </div>
          </div>
          {theme && onToggleTheme && (
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
          )}
        </div>
      </header>

      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 space-y-6">
        {error && (
          <div
            role="alert"
            className="rounded-2xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 p-4 text-xs sm:text-sm text-red-900 dark:text-red-200"
          >
            {error}
          </div>
        )}

        {approvedLinks.length === 0 ? (
          <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center space-y-4 shadow-xs">
            <HelpCircle className="w-8 h-8 text-[#3979B9] dark:text-[#60A5FA] mx-auto" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-[#101D30] dark:text-white">
                اربط الحساب أولاً لإرسال واستقبال طلبات المساعدة
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
                {role === 'parent'
                  ? 'عندما يرسل ابنك المرتبط سؤالاً حول درس أو تمرين معين سيظهر لك هنا لتتمكن من الرد عليه.'
                  : 'بعد ربط حسابك بولي الأمر، يمكنك تحديد الدرس أو التمرين وإرسال سؤالك مباشرة.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAccountTab}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>الانتقال إلى «حسابي»</span>
            </button>
          </div>
        ) : (
          <>
            {role === 'student' && (
              <section
                aria-labelledby="new-help-request-heading"
                className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 p-5 sm:p-6 shadow-xs space-y-4"
              >
                <h2
                  id="new-help-request-heading"
                  className="text-base font-bold text-[#101D30] dark:text-white"
                >
                  إرسال طلب مساعدة جديد
                </h2>

                {successMsg && (
                  <p
                    role="status"
                    className="rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:text-emerald-200"
                  >
                    {successMsg}
                  </p>
                )}

                <form onSubmit={(e) => void handleSubmitHelpRequest(e)} className="space-y-4">
                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      الطور الدراسي
                    </span>
                    <div
                      className="grid grid-cols-3 gap-2"
                      role="radiogroup"
                      aria-label="الطور الدراسي"
                    >
                      {EDUCATION_STAGES.map((stage) => {
                        const active = selectedStageId === stage.id;
                        return (
                          <button
                            key={stage.id}
                            type="button"
                            role="radio"
                            aria-checked={active}
                            onClick={() => handleStageSelect(stage.id)}
                            className={`min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                              active
                                ? 'bg-[#174A7E] border-[#174A7E] text-white'
                                : 'bg-white dark:bg-[#0D1626] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {stage.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {approvedLinks.length > 1 && (
                      <div className="space-y-1.5 sm:col-span-2">
                        <label
                          htmlFor="help-parent-select"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          إرسال إلى ولي الأمر
                        </label>
                        <select
                          id="help-parent-select"
                          value={selectedParentLinkId}
                          onChange={(e) => setSelectedParentLinkId(e.target.value)}
                          className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-[#101D30] dark:text-white"
                        >
                          {approvedLinks.map((l) => (
                            <option key={l.linkId} value={l.linkId}>
                              {l.parentName}
                            </option>
                          ))}
                        </select>
                      </div>
                    )}

                    <div className="space-y-1.5">
                      <label
                        htmlFor="help-grade-select"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        السنة الدراسية
                      </label>
                      <select
                        id="help-grade-select"
                        value={activeGradeMeta.gradeLevel}
                        onChange={(e) => handleGradeSelect(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-[#101D30] dark:text-white"
                      >
                        {stageGrades.map((opt) => (
                          <option key={opt.code} value={opt.gradeLevel}>
                            {opt.gradeLevel}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5">
                      <label
                        htmlFor="help-subject-select"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        المادة الدراسية
                      </label>
                      <select
                        id="help-subject-select"
                        value={activeSubject?.subjectId ?? ''}
                        onChange={(e) => {
                          const nextSubj = gradeSubjects.find((s) => s.subjectId === e.target.value);
                          setSelectedSubjectId(e.target.value);
                          setSelectedLessonId(nextSubj?.lessons[0]?.lessonId ?? '');
                        }}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-[#101D30] dark:text-white"
                      >
                        {gradeSubjects.map((s) => (
                          <option key={s.subjectId} value={s.subjectId}>
                            {s.title}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="space-y-1.5 sm:col-span-2">
                      <label
                        htmlFor="help-lesson-select"
                        className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                      >
                        الدرس أو المقطع
                      </label>
                      <select
                        id="help-lesson-select"
                        value={activeLesson?.lessonId ?? ''}
                        onChange={(e) => setSelectedLessonId(e.target.value)}
                        className="w-full min-h-[42px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-[#101D30] dark:text-white"
                      >
                        {(activeSubject?.lessons ?? []).map((lesson) => (
                          <option key={lesson.lessonId} value={lesson.lessonId}>
                            {lesson.numberLabel}: {lesson.title}
                          </option>
                        ))}
                      </select>
                      {composeTextbookPreview && (
                        <p className="text-[11px] text-[#174A7E] dark:text-blue-300 flex items-center gap-1.5 pt-0.5">
                          <BookOpen className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                          <span>
                            {composeTextbookPreview.status === 'available'
                              ? `يرفق تلقائياً لولي الأمر: ${composeTextbookPreview.book.title} (صفحة الكتاب ${composeTextbookPreview.page.printedPageLabel})`
                              : 'صفحة الكتاب المدرسي غير متوفرة حالياً لهذا الدرس، لكن سيتم إرسال ملاحظتك كاملة لولي الأمر.'}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <span className="block text-xs font-semibold text-slate-700 dark:text-slate-200">
                      موضع الصعوبة
                    </span>
                    <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="موضع الصعوبة">
                      <button
                        type="button"
                        role="radio"
                        aria-checked={issueScope === 'lesson'}
                        onClick={() => setIssueScope('lesson')}
                        className={`min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          issueScope === 'lesson'
                            ? 'bg-[#174A7E] border-[#174A7E] text-white'
                            : 'bg-white dark:bg-[#0D1626] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        فهم الدرس
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={issueScope === 'exercise'}
                        onClick={() => setIssueScope('exercise')}
                        className={`min-h-[40px] rounded-xl border text-xs font-bold cursor-pointer transition-colors ${
                          issueScope === 'exercise'
                            ? 'bg-[#174A7E] border-[#174A7E] text-white'
                            : 'bg-white dark:bg-[#0D1626] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                        }`}
                      >
                        حل تمرين
                      </button>
                    </div>
                  </div>

                  {issueScope === 'exercise' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label
                          htmlFor="help-exercise-title"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          عنوان التمرين أو وصفه
                        </label>
                        <input
                          id="help-exercise-title"
                          type="text"
                          value={exerciseTitle}
                          onChange={(e) => setExerciseTitle(e.target.value)}
                          maxLength={ISSUE_LIMITS.EXERCISE_TITLE_MAX}
                          placeholder="مثال: توحيد المقامات بالكتاب المدرسي"
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-xs sm:text-sm text-[#101D30] dark:text-white"
                        />
                      </div>
                      <div className="space-y-1">
                        <label
                          htmlFor="help-exercise-number"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                        >
                          رقم التمرين والصفحة
                        </label>
                        <input
                          id="help-exercise-number"
                          type="text"
                          value={exerciseNumber}
                          onChange={(e) => setExerciseNumber(e.target.value)}
                          maxLength={ISSUE_LIMITS.EXERCISE_NUMBER_MAX}
                          placeholder="مثال: 14 ص 30"
                          className="w-full min-h-[40px] px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-xs sm:text-sm text-[#101D30] dark:text-white"
                        />
                      </div>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <label
                      htmlFor="help-question-input"
                      className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      ما الجزء الذي لم تفهمه؟
                    </label>
                    <textarea
                      id="help-question-input"
                      rows={3}
                      value={question}
                      onChange={(e) => setQuestion(e.target.value)}
                      maxLength={1500}
                      placeholder="اشرح باختصار ما تحتاج فيه إلى مساعدة من ولي أمرك..."
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-[#101D30] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting || !question.trim()}
                    className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
                  >
                    {submitting ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      <Send className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>إرسال طلب المساعدة</span>
                  </button>
                </form>
              </section>
            )}

            <section aria-labelledby="help-requests-list-heading" className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h2
                  id="help-requests-list-heading"
                  className="text-base font-bold text-[#101D30] dark:text-white"
                >
                  {role === 'parent' ? 'طلبات مساعدة الأبناء النشطة' : 'طلبات المساعدة النشطة'}
                </h2>

                <div className="flex items-center gap-1.5">
                  {(['all', 'open', 'answered'] as const).map((statusKey) => (
                    <button
                      key={statusKey}
                      type="button"
                      onClick={() => setFilterStatus(statusKey)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                        filterStatus === statusKey
                          ? 'bg-[#174A7E] text-white'
                          : 'bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {statusKey === 'all'
                        ? 'الكل'
                        : statusKey === 'open'
                          ? 'بانتظار الرد'
                          : 'تمت الإجابة'}
                    </button>
                  ))}
                </div>
              </div>

              {loading ? (
                <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200 dark:border-slate-700 p-8 flex items-center justify-center gap-2 text-xs text-slate-500">
                  <Loader2 className="w-4 h-4 animate-spin text-[#174A7E]" aria-hidden="true" />
                  <span>جارٍ تحميل طلبات المساعدة...</span>
                </div>
              ) : visibleRequests.length === 0 ? (
                <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center text-xs sm:text-sm text-slate-500 dark:text-slate-400">
                  لا توجد طلبات مساعدة نشطة حالياً.
                </div>
              ) : (
                <div className="space-y-4">
                  {visibleRequests.map((req) => {
                    const partnerLink = approvedLinks.find((l) => l.linkId === req.linkId);
                    const studentLabel = partnerLink?.studentName ?? 'التلميذ';
                    const isBusy = busyRequestId === req.id;
                    const isFocused = focusedRequestId === req.id;
                    const { stageLabel, gradeLevel } = resolveRequestStageAndGrade(req);

                    return (
                      <article
                        key={req.id}
                        id={`help-request-${req.id}`}
                        className={`bg-white dark:bg-[#131F31] rounded-2xl border p-5 space-y-4 shadow-xs transition-all ${
                          isFocused
                            ? 'border-[#174A7E] dark:border-[#60A5FA] ring-2 ring-[#174A7E]/25 dark:ring-[#60A5FA]/25'
                            : 'border-slate-200/90 dark:border-slate-700/80'
                        }`}
                      >
                        {isFocused && onClearFocusedRequest && (
                          <div className="flex items-center justify-between gap-2 rounded-lg bg-[#E8F1FA] dark:bg-[#192D47] px-3 py-1.5 text-[11px] font-semibold text-[#174A7E] dark:text-blue-200">
                            <span>الملاحظة المحددة من الإشعار</span>
                            <button
                              type="button"
                              onClick={onClearFocusedRequest}
                              className="underline cursor-pointer"
                            >
                              إلغاء التمييز
                            </button>
                          </div>
                        )}

                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                              {role === 'parent' && (
                                <span className="text-sm font-bold text-[#101D30] dark:text-white">
                                  {studentLabel}
                                </span>
                              )}
                              <span className="text-xs font-semibold text-[#3979B9] dark:text-blue-300">
                                {stageLabel} · {gradeLevel}
                              </span>
                            </div>

                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-bold text-[#174A7E] dark:text-[#60A5FA]">
                                {req.subjectTitle}
                              </span>
                              <span className="text-slate-400" aria-hidden="true">
                                ·
                              </span>
                              <p className="text-xs sm:text-sm font-semibold text-[#101D30] dark:text-white">
                                {req.lessonTitle}
                              </p>
                            </div>

                            {req.issueScope === 'exercise' &&
                              (req.exerciseTitle || req.exerciseNumber) && (
                                <p className="text-xs text-rose-700 dark:text-rose-300">
                                  التمرين: {req.exerciseTitle}
                                  {req.exerciseNumber ? ` (${req.exerciseNumber})` : ''}
                                </p>
                              )}
                          </div>

                          <div className="flex flex-col items-end gap-1 shrink-0">
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold border ${
                                req.status === 'resolved'
                                  ? 'bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800/70'
                                  : req.status === 'answered'
                                    ? 'bg-blue-50 dark:bg-blue-950/50 text-[#174A7E] dark:text-blue-300 border-blue-200 dark:border-blue-800/70'
                                    : 'bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300 border-amber-200 dark:border-amber-800/70'
                              }`}
                            >
                              {req.status === 'resolved' ? (
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : req.status === 'answered' ? (
                                <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                              ) : (
                                <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>
                                {req.status === 'resolved'
                                  ? 'تم الفهم'
                                  : req.status === 'answered'
                                    ? 'تمت الإجابة'
                                    : 'بانتظار الرد'}
                              </span>
                            </span>
                            <span
                              title={formatArabicDateTimeShort(req.createdAtMs)}
                              className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums"
                            >
                              {formatRelativeTimeArabic(req.createdAtMs)}
                            </span>
                          </div>
                        </div>

                        <div className="rounded-xl bg-[#F4F8FD] dark:bg-[#0D1626] border border-slate-200/70 dark:border-slate-700/70 p-3.5 space-y-1">
                          <span className="block text-[11px] font-bold text-slate-500 dark:text-slate-400">
                            ملاحظة التلميذ:
                          </span>
                          <p className="text-xs sm:text-sm text-[#101D30] dark:text-slate-100 leading-relaxed whitespace-pre-wrap">
                            {req.question}
                          </p>
                        </div>

                        <TextbookPageViewer
                          gradeLevel={gradeLevel}
                          subjectId={req.subjectId}
                          lessonId={req.lessonId}
                          lessonTitle={req.lessonTitle}
                        />

                        {req.parentReply && (
                          <div className="rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-800/60 p-3.5 space-y-1">
                            <span className="block text-[11px] font-bold text-emerald-800 dark:text-emerald-300">
                              رد ولي الأمر:
                            </span>
                            <p className="text-xs sm:text-sm text-emerald-950 dark:text-emerald-100 leading-relaxed whitespace-pre-wrap">
                              {req.parentReply}
                            </p>
                          </div>
                        )}

                        {role === 'parent' && req.status !== 'resolved' && (
                          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 pt-1">
                            <label htmlFor={`reply-input-${req.id}`} className="sr-only">
                              كتابة رد لولي الأمر
                            </label>
                            <input
                              id={`reply-input-${req.id}`}
                              type="text"
                              value={replyDrafts[req.id] ?? ''}
                              onChange={(e) =>
                                setReplyDrafts((prev) => ({ ...prev, [req.id]: e.target.value }))
                              }
                              maxLength={2000}
                              disabled={isBusy}
                              placeholder="اكتب شرحاً أو توضيحاً لابنك..."
                              className="flex-1 min-h-[40px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-xs sm:text-sm text-[#101D30] dark:text-white"
                            />
                            <button
                              type="button"
                              disabled={isBusy || !(replyDrafts[req.id] ?? '').trim()}
                              onClick={() => void handleSendReply(req)}
                              className="min-h-[40px] px-4 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>إرسال الرد</span>
                            </button>
                          </div>
                        )}

                        {canUserCompleteHelpRequest(req, role, profile.uid) && (
                          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800/80">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400">
                              يبقى الطلب ظاهراً للطرفين حتى تأكيد إتمام المساعدة.
                            </span>
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleResolve(req)}
                              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                            >
                              {isBusy ? (
                                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                              ) : (
                                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                              )}
                              <span>تمت المساعدة</span>
                            </button>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              )}
            </section>
          </>
        )}
      </div>
    </main>
  );
}
