import { useEffect, useState } from 'react';
import { HelpCircle, Home, MessageSquare, User } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { NotificationRecord } from '../../services/communicationService';
import type { GeneratedLinkCodeResult, ParentStudentLink } from '../../services/linkService';
import { loadOrSeedSubjects, subscribeStudentLessonProgress } from '../../services/studyService';
import type { SignInSession, UserProfile } from '../../services/userService';
import type { LessonProgressRecord, SubjectItem } from '../../utils/curriculum';
import { getDefaultSubjectsForGrade } from '../../utils/curriculumCatalog';
import {
  getApprovedLinkedStudents,
  resolveLinkedStudentForParent,
  resolveLinkedStudentGradeLevel,
  resolveNextSelectedStudentUid,
  shouldParentLoadCurriculum,
} from '../../utils/parentCurriculum';
import { AccountPortal } from '../AccountPortal';
import { ChatPanel } from '../shared/ChatPanel';
import { HelpRequestsPanel } from '../shared/HelpRequestsPanel';
import { StudentDashboard } from '../student/StudentDashboard';
import { SubjectLessonsView } from '../student/SubjectLessonsView';
import { ParentUnlinkedState } from './ParentUnlinkedState';

type ParentBottomTab = 'home' | 'chats' | 'help' | 'account';

interface ParentWorkspaceProps {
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
  onDeleteSession: (sessionId: string) => Promise<void>;
  onRefreshSessions: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function ParentWorkspace(props: ParentWorkspaceProps) {
  const {
    profile,
    links,
    linksLoading,
    notifications = [],
    onMarkNotificationRead,
    onMarkAllNotificationsRead,
    theme,
    onToggleTheme,
  } = props;
  const approvedStudents = getApprovedLinkedStudents(links);
  const pendingCount = links.filter((l) => l.status === 'pending').length;

  const [activeTab, setActiveTab] = useState<ParentBottomTab>('home');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [focusedHelpRequestId, setFocusedHelpRequestId] = useState<string | null>(null);
  const [selectedStudentUid, setSelectedStudentUid] = useState<string | null>(
    approvedStudents[0]?.studentUid ?? null,
  );

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);
  const [progressById, setProgressById] = useState<Record<string, LessonProgressRecord>>({});

  useEffect(() => {
    const nextUid = resolveNextSelectedStudentUid(approvedStudents, selectedStudentUid);
    if (nextUid !== selectedStudentUid) {
      setSelectedStudentUid(nextUid);
      setActiveSubjectId(null);
      setProgressById({});
    }
  }, [approvedStudents, selectedStudentUid]);

  const activeStudent = resolveLinkedStudentForParent(approvedStudents, selectedStudentUid);
  const hasLinkedStudent = shouldParentLoadCurriculum(activeStudent);
  const activeGradeLevel = resolveLinkedStudentGradeLevel({
    activeStudent,
    progressRecords: Object.values(progressById),
  });

  useEffect(() => {
    if (!hasLinkedStudent || !activeStudent) {
      setProgressById({});
      return;
    }

    let active = true;
    setProgressById({});
    const unsubscribe = subscribeStudentLessonProgress(
      activeStudent.studentUid,
      (map) => {
        if (active) {
          setProgressById(map);
        }
      },
      (err) => {
        console.error('Student progress listener error:', err);
      },
    );

    return () => {
      active = false;
      unsubscribe();
    };
  }, [hasLinkedStudent, activeStudent?.studentUid]);

  useEffect(() => {
    if (!hasLinkedStudent || !activeGradeLevel) {
      setSubjects([]);
      setSubjectsLoading(false);
      setActiveSubjectId(null);
      return;
    }

    let active = true;
    setSubjectsLoading(true);
    setSubjects(getDefaultSubjectsForGrade(activeGradeLevel));

    void (async () => {
      try {
        const loadedSubjects = await loadOrSeedSubjects(profile.uid, activeGradeLevel);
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
  }, [profile.uid, hasLinkedStudent, activeGradeLevel]);

  const activeSubject = hasLinkedStudent
    ? subjects.find((s) => s.subjectId === activeSubjectId) ?? null
    : null;

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] transition-colors">
      {activeTab === 'home' && !hasLinkedStudent && (
        <ParentUnlinkedState
          profile={profile}
          linksLoading={linksLoading}
          pendingCount={pendingCount}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenAccountTab={() => setActiveTab('account')}
        />
      )}

      {activeTab === 'home' && hasLinkedStudent && activeSubject && (
        <SubjectLessonsView
          subject={activeSubject}
          progressById={progressById}
          readOnly={true}
          studentLabel={activeStudent?.studentName}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onBack={() => setActiveSubjectId(null)}
          onToggleLesson={async () => {}}
        />
      )}

      {activeTab === 'home' && hasLinkedStudent && !activeSubject && activeGradeLevel && (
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
          isParentMode={true}
          approvedStudents={approvedStudents}
          selectedStudentUid={selectedStudentUid}
          onSelectStudentUid={(uid) => {
            setActiveSubjectId(null);
            setProgressById({});
            setSelectedStudentUid(uid);
          }}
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
        aria-label="التنقل الرئيسي لولي الأمر"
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
