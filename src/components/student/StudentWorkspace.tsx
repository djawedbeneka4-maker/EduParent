import { useEffect, useState } from 'react';
import { HelpCircle, Home, MessageSquare, User } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { GeneratedLinkCodeResult, ParentStudentLink } from '../../services/linkService';
import {
  ensureInitialStudentProgressSeeded,
  loadOrSeedSubjects,
  setStudentLessonStatus,
  subscribeStudentLessonProgress,
} from '../../services/studyService';
import type { SignInSession, UserProfile } from '../../services/userService';
import {
  buildProgressId,
  sanitizeLessonIssueDetails,
  type LessonComprehensionStatus,
  type LessonIssueDetailsInput,
  type LessonItem,
  type LessonProgressRecord,
  type SubjectItem,
} from '../../utils/curriculum';
import { findGradeOption, getDefaultSubjectsForGrade } from '../../utils/curriculumCatalog';
import { AccountPortal } from '../AccountPortal';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { EduParentLogo } from './EduIcons';
import { StudentDashboard } from './StudentDashboard';
import { SubjectLessonsView } from './SubjectLessonsView';

type StudentBottomTab = 'home' | 'chats' | 'help' | 'account';

interface StudentWorkspaceProps {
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
  onUpdateGradeLevel: (gradeLevel: string) => Promise<void>;
  onDeleteSession: (sessionId: string) => Promise<void>;
  onRefreshSessions: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function StudentWorkspace(props: StudentWorkspaceProps) {
  const { profile, links, onUpdateGradeLevel, theme, onToggleTheme } = props;
  const activeGradeLevel = findGradeOption(profile.gradeLevel).gradeLevel;

  const [activeTab, setActiveTab] = useState<StudentBottomTab>('home');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<SubjectItem[]>(() =>
    getDefaultSubjectsForGrade(activeGradeLevel),
  );
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [changingGrade, setChangingGrade] = useState(false);
  const [progressById, setProgressById] = useState<Record<string, LessonProgressRecord>>({});

  useEffect(() => {
    let active = true;
    setSubjectsLoading(true);
    setSubjects(getDefaultSubjectsForGrade(activeGradeLevel));

    void (async () => {
      try {
        const loadedSubjects = await loadOrSeedSubjects(profile.uid, activeGradeLevel);
        await ensureInitialStudentProgressSeeded(profile.uid, activeGradeLevel);
        if (active && loadedSubjects.length > 0) {
          setSubjects(loadedSubjects);
        }
      } catch (err) {
        console.error('Curriculum initialization failed:', err);
      } finally {
        if (active) {
          setSubjectsLoading(false);
        }
      }
    })();

    return () => {
      active = false;
    };
  }, [profile.uid, activeGradeLevel]);

  useEffect(() => {
    let active = true;
    const unsubscribe = subscribeStudentLessonProgress(
      profile.uid,
      (map) => {
        if (active) {
          setProgressById(map);
        }
      },
      (err) => {
        console.error('Lesson progress listener error:', err);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [profile.uid]);

  const activeSubject = subjects.find((s) => s.subjectId === activeSubjectId) ?? null;

  const handleGradeChange = async (nextGrade: string) => {
    setChangingGrade(true);
    setActiveSubjectId(null);
    try {
      await onUpdateGradeLevel(nextGrade);
    } finally {
      setChangingGrade(false);
    }
  };

  const handleSelectLessonStatus = async (
    lesson: LessonItem,
    nextStatus: LessonComprehensionStatus,
    issueDetails?: LessonIssueDetailsInput,
  ) => {
    if (!activeSubject) return;
    const pid = buildProgressId(activeSubject.subjectId, lesson.lessonId);
    const previousRecord = progressById[pid];
    const nowMs = Date.now();
    const sanitized = sanitizeLessonIssueDetails(
      nextStatus === 'needs_help' ? issueDetails : undefined,
    );

    setProgressById((prev) => ({
      ...prev,
      [pid]: {
        progressId: pid,
        studentUid: profile.uid,
        subjectId: activeSubject.subjectId,
        subjectTitle: activeSubject.title,
        ...(lesson.unitTitle ? { unitTitle: lesson.unitTitle } : {}),
        lessonId: lesson.lessonId,
        lessonTitle: `${lesson.numberLabel}: ${lesson.title}`,
        reviewed: nextStatus === 'understood',
        status: nextStatus,
        ...(nextStatus === 'needs_help' && sanitized.exerciseTitle
          ? { exerciseTitle: sanitized.exerciseTitle }
          : {}),
        ...(nextStatus === 'needs_help' && sanitized.exerciseNumber
          ? { exerciseNumber: sanitized.exerciseNumber }
          : {}),
        ...(nextStatus === 'needs_help' && sanitized.studentNote
          ? { studentNote: sanitized.studentNote }
          : {}),
        ...(nextStatus === 'needs_help'
          ? { issueReportedAtMs: nowMs }
          : previousRecord?.issueReportedAtMs
            ? { issueReportedAtMs: previousRecord.issueReportedAtMs }
            : {}),
        updatedAtMs: nowMs,
      },
    }));

    try {
      await setStudentLessonStatus({
        studentUid: profile.uid,
        subject: activeSubject,
        lesson,
        status: nextStatus,
        issueDetails: nextStatus === 'needs_help' ? issueDetails : undefined,
      });
    } catch (error) {
      setProgressById((prev) => {
        const next = { ...prev };
        if (previousRecord) {
          next[pid] = previousRecord;
        } else {
          delete next[pid];
        }
        return next;
      });
      throw error;
    }
  };

  const handleToggleLesson = async (lesson: LessonItem, nextReviewed: boolean) => {
    await handleSelectLessonStatus(lesson, nextReviewed ? 'understood' : 'unset');
  };

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] transition-colors">
      {activeTab === 'home' && activeSubject && (
        <SubjectLessonsView
          subject={activeSubject}
          progressById={progressById}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onBack={() => setActiveSubjectId(null)}
          onToggleLesson={handleToggleLesson}
          onSelectLessonStatus={handleSelectLessonStatus}
        />
      )}

      {activeTab === 'home' && !activeSubject && (
        <StudentDashboard
          profile={profile}
          subjects={subjects}
          subjectsLoading={subjectsLoading}
          progressById={progressById}
          links={links}
          theme={theme}
          onToggleTheme={onToggleTheme}
          activeGradeLevel={activeGradeLevel}
          onChangeGradeLevel={handleGradeChange}
          isChangingGrade={changingGrade}
          onOpenSubject={(subjectId) => setActiveSubjectId(subjectId)}
          onOpenProfileTab={() => setActiveTab('account')}
        />
      )}

      {activeTab === 'chats' && (
        <main className="min-h-screen pb-28 flex flex-col">
          <header className="bg-gradient-to-l from-[#102642] via-[#174A7E] to-[#101D30] dark:from-[#0C1D34] dark:via-[#123359] dark:to-[#08101C] text-white">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <EduParentLogo className="w-10 h-10" />
                <div>
                  <h1 className="text-lg font-bold">المحادثات</h1>
                  <p className="text-xs text-blue-100/90">التواصل المباشر مع ولي الأمر</p>
                </div>
              </div>
              {theme && onToggleTheme && (
                <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
              )}
            </div>
          </header>
          <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
            <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center space-y-2 shadow-xs">
              <MessageSquare className="w-8 h-8 text-[#3979B9] dark:text-[#60A5FA] mx-auto" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#101D30] dark:text-white">
                قسم المحادثات قيد الإعداد
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
                سيتم تفعيل المحادثات الخاصة بين التلميذ وولي الأمر في مرحلة التواصل القادمة بعد إكمال واجهة الدراسة والمراجعة.
              </p>
            </div>
          </div>
        </main>
      )}

      {activeTab === 'help' && (
        <main className="min-h-screen pb-28 flex flex-col">
          <header className="bg-gradient-to-l from-[#102642] via-[#174A7E] to-[#101D30] dark:from-[#0C1D34] dark:via-[#123359] dark:to-[#08101C] text-white">
            <div className="max-w-5xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <EduParentLogo className="w-10 h-10" />
                <div>
                  <h1 className="text-lg font-bold">طلب المساعدة</h1>
                  <p className="text-xs text-blue-100/90">إرسال سؤال حول مادة أو درس لولي الأمر</p>
                </div>
              </div>
              {theme && onToggleTheme && (
                <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
              )}
            </div>
          </header>
          <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-8">
            <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center space-y-2 shadow-xs">
              <HelpCircle className="w-8 h-8 text-[#3979B9] dark:text-[#60A5FA] mx-auto" aria-hidden="true" />
              <h2 className="text-base font-bold text-[#101D30] dark:text-white">
                طلبات المساعدة قيد الإعداد
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
                ستتمكن في المرحلة القادمة من إرسال طلب مساعدة محدد بالدرس والمادة إلى ولي أمرك.
              </p>
            </div>
          </div>
        </main>
      )}

      {activeTab === 'account' && (
        <div className="pb-24">
          <AccountPortal {...props} />
        </div>
      )}

      <nav
        aria-label="التنقل الرئيسي للتلميذ"
        className="fixed bottom-4 inset-x-3 sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2 z-40"
      >
        <div className="mx-auto bg-white/95 dark:bg-[#131F31]/95 backdrop-blur-md border border-slate-200/90 dark:border-slate-700/90 shadow-lg rounded-2xl p-1.5 flex items-center justify-around sm:justify-center gap-1 sm:gap-2">
          <button
            type="button"
            onClick={() => {
              setActiveTab('home');
              setActiveSubjectId(null);
            }}
            className={`min-h-[42px] px-3 sm:px-5 py-2 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'home'
                ? 'bg-[#174A7E] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#101D30] dark:hover:text-white'
            }`}
          >
            <Home className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>الرئيسية</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('chats')}
            className={`min-h-[42px] px-3 sm:px-5 py-2 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'chats'
                ? 'bg-[#174A7E] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#101D30] dark:hover:text-white'
            }`}
          >
            <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>المحادثات</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('help')}
            className={`min-h-[42px] px-3 sm:px-5 py-2 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'help'
                ? 'bg-[#174A7E] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#101D30] dark:hover:text-white'
            }`}
          >
            <HelpCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>المساعدة</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('account')}
            className={`min-h-[42px] px-3 sm:px-5 py-2 rounded-xl flex items-center justify-center gap-2 text-xs sm:text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              activeTab === 'account'
                ? 'bg-[#174A7E] text-white shadow-xs'
                : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-[#101D30] dark:hover:text-white'
            }`}
          >
            <User className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>حسابي</span>
          </button>
        </div>
      </nav>
    </div>
  );
}
