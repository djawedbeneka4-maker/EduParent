import { useEffect, useState } from 'react';
import { HelpCircle, Home, MessageSquare, User } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { NotificationRecord } from '../../services/communicationService';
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
import { ChatPanel } from '../shared/ChatPanel';
import { HelpRequestsPanel } from '../shared/HelpRequestsPanel';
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
  notifications?: NotificationRecord[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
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
  const {
    profile,
    links,
    notifications = [],
    onMarkNotificationRead,
    onMarkAllNotificationsRead,
    onUpdateGradeLevel,
    theme,
    onToggleTheme,
  } = props;
  const activeGradeLevel = findGradeOption(profile.gradeLevel).gradeLevel;

  const [activeTab, setActiveTab] = useState<StudentBottomTab>('home');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [focusedHelpRequestId, setFocusedHelpRequestId] = useState<string | null>(null);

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
          notifications={notifications}
          onMarkNotificationRead={onMarkNotificationRead}
          onMarkAllNotificationsRead={onMarkAllNotificationsRead}
          theme={theme}
          onToggleTheme={onToggleTheme}
          activeGradeLevel={activeGradeLevel}
          onChangeGradeLevel={handleGradeChange}
          isChangingGrade={changingGrade}
          onOpenSubject={(subjectId) => setActiveSubjectId(subjectId)}
          onOpenProfileTab={() => setActiveTab('account')}
          onOpenHelpRequest={(reqId) => {
            setFocusedHelpRequestId(reqId ?? null);
            setActiveTab('help');
          }}
        />
      )}

      {activeTab === 'chats' && (
        <ChatPanel
          profile={profile}
          links={links}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenAccountTab={() => setActiveTab('account')}
        />
      )}

      {activeTab === 'help' && (
        <HelpRequestsPanel
          profile={profile}
          links={links}
          subjects={subjects}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenAccountTab={() => setActiveTab('account')}
          focusedRequestId={focusedHelpRequestId}
          onClearFocusedRequest={() => setFocusedHelpRequestId(null)}
        />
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
