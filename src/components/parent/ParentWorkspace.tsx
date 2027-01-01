import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { NotificationRecord } from '../../services/communicationService';
import type { GeneratedLinkCodeResult, ParentStudentLink } from '../../services/linkService';
import {
  fetchStudentLessonProgress,
  loadOrSeedSubjects,
  subscribeStudentLessonProgress,
} from '../../services/studyService';
import type { SignInSession, UserProfile } from '../../services/userService';
import type { LessonProgressRecord, SubjectItem } from '../../utils/curriculum';
import { findGradeOption } from '../../utils/curriculumCatalog';
import { getDefaultSubjectsForGrade } from '../../utils/curriculumCatalog';
import {
  formatLessonSyncErrorArabic,
  getSyncRetryDelayMs,
  shouldRetryProgressListener,
} from '../../utils/lessonSync';
import {
  getApprovedLinkedStudents,
  resolveLinkedStudentForParent,
  resolveLinkedStudentGradeLevel,
  resolveNextSelectedStudentUid,
  shouldParentLoadCurriculum,
} from '../../utils/parentCurriculum';
import { canAccessPdf } from '../../utils/subscriptionPlans';
import { trackClarityPage } from '../../utils/clarity';
import { AccountPortal } from '../AccountPortal';
import { ChatPanel } from '../shared/ChatPanel';
import { HelpRequestsPanel } from '../shared/HelpRequestsPanel';
import { WorkspaceNav, type WorkspaceTab } from '../shared/WorkspaceNav';
import { StudentDashboard } from '../student/StudentDashboard';
import { SubjectLessonsView } from '../student/SubjectLessonsView';
import { ParentUnlinkedState } from './ParentUnlinkedState';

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
  onOpenPricing?: () => void;
  onOpenLanding?: () => void;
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
    onOpenPricing,
  } = props;
  const pdfAllowed = canAccessPdf(profile);
  const approvedStudents = getApprovedLinkedStudents(links);
  const pendingCount = links.filter((l) => l.status === 'pending').length;

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [focusedHelpRequestId, setFocusedHelpRequestId] = useState<string | null>(null);
  const [selectedStudentUid, setSelectedStudentUid] = useState<string | null>(
    approvedStudents[0]?.studentUid ?? null,
  );

  const [subjects, setSubjects] = useState<SubjectItem[]>([]);
  const [subjectsLoading, setSubjectsLoading] = useState(false);
  const [progressById, setProgressById] = useState<Record<string, LessonProgressRecord>>({});
  const [progressSyncError, setProgressSyncError] = useState<string | null>(null);
  const [progressRetryKey, setProgressRetryKey] = useState(0);
  const progressRetryAttemptRef = useRef(0);

  useEffect(() => {
    const nextUid = resolveNextSelectedStudentUid(approvedStudents, selectedStudentUid);
    if (nextUid !== selectedStudentUid) {
      setSelectedStudentUid(nextUid);
      setActiveSubjectId(null);
      setProgressById({});
      setProgressSyncError(null);
      setProgressRetryKey(0);
      progressRetryAttemptRef.current = 0;
    }
  }, [approvedStudents, selectedStudentUid]);

  useEffect(() => {
    const viewPath =
      activeTab === 'home' && activeSubjectId
        ? '/app/parent/subject'
        : `/app/parent/${activeTab}`;
    trackClarityPage(viewPath, 'parent');
  }, [activeTab, activeSubjectId]);

  const activeStudent = resolveLinkedStudentForParent(approvedStudents, selectedStudentUid);
  const hasLinkedStudent = shouldParentLoadCurriculum(activeStudent);
  const activeGradeLevel = resolveLinkedStudentGradeLevel({
    activeStudent,
    progressRecords: Object.values(progressById),
  });

  const handleRetryProgressSync = useCallback(() => {
    progressRetryAttemptRef.current = 0;
    setProgressSyncError(null);
    setProgressRetryKey((prev) => prev + 1);
    if (hasLinkedStudent && activeStudent) {
      void fetchStudentLessonProgress(activeStudent.studentUid)
        .then((map) => {
          setProgressById(map);
          setProgressSyncError(null);
        })
        .catch((err) => {
          setProgressSyncError(formatLessonSyncErrorArabic(err, 'parent'));
        });
    }
  }, [hasLinkedStudent, activeStudent]);

  useEffect(() => {
    if (!hasLinkedStudent || !activeStudent) {
      setProgressById({});
      setProgressSyncError(null);
      progressRetryAttemptRef.current = 0;
      return;
    }

    let active = true;
    let retryTimer: number | null = null;
    if (progressRetryKey === 0) {
      setProgressById({});
    }
    setProgressSyncError(null);

    const unsubscribe = subscribeStudentLessonProgress(
      activeStudent.studentUid,
      (map) => {
        if (!active) return;
        progressRetryAttemptRef.current = 0;
        setProgressSyncError(null);
        setProgressById(map);
      },
      (err) => {
        if (!active) return;
        console.error('Student progress listener error:', err);
        setProgressSyncError(formatLessonSyncErrorArabic(err, 'parent'));
        const attempt = progressRetryAttemptRef.current;
        if (shouldRetryProgressListener(attempt)) {
          progressRetryAttemptRef.current = attempt + 1;
          retryTimer = window.setTimeout(() => {
            if (active) {
              setProgressRetryKey((prev) => prev + 1);
            }
          }, getSyncRetryDelayMs(attempt));
        }
      },
    );

    const handleOnline = () => {
      if (!active) return;
      progressRetryAttemptRef.current = 0;
      setProgressSyncError(null);
      setProgressRetryKey((prev) => prev + 1);
    };

    window.addEventListener('online', handleOnline);

    return () => {
      active = false;
      if (retryTimer !== null) {
        window.clearTimeout(retryTimer);
      }
      window.removeEventListener('online', handleOnline);
      unsubscribe();
    };
  }, [
    hasLinkedStudent,
    activeStudent?.linkId,
    activeStudent?.studentUid,
    activeStudent?.status,
    progressRetryKey,
  ]);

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

  const currentGradeOpt = activeGradeLevel ? findGradeOption(activeGradeLevel) : null;
  const navSubtitle = activeStudent && currentGradeOpt
    ? `${activeStudent.studentName} · ${currentGradeOpt.shortLabel}`
    : 'مساحة ولي الأمر';

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] transition-colors pb-20 md:pb-8">
      <WorkspaceNav
        profile={profile}
        role="parent"
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'home') {
            setActiveSubjectId(null);
          }
        }}
        theme={theme}
        onToggleTheme={onToggleTheme}
        notifications={notifications}
        links={links}
        progressById={progressById}
        onMarkNotificationRead={onMarkNotificationRead}
        onMarkAllNotificationsRead={onMarkAllNotificationsRead}
        onOpenHelpRequest={(reqId) => {
          setFocusedHelpRequestId(reqId ?? null);
          setActiveTab('help');
        }}
        pendingLinksCount={pendingCount}
        headerBadgeText={navSubtitle}
      />

      {activeTab === 'home' && !hasLinkedStudent && (
        <ParentUnlinkedState
          profile={profile}
          linksLoading={linksLoading}
          pendingCount={pendingCount}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenAccountTab={() => setActiveTab('account')}
          embeddedInWorkspace={true}
        />
      )}

      {activeTab === 'home' && hasLinkedStudent && activeSubject && (
        <SubjectLessonsView
          subject={activeSubject}
          progressById={progressById}
          readOnly={true}
          studentLabel={activeStudent?.studentName}
          gradeLevel={activeGradeLevel ?? undefined}
          studentUid={activeStudent?.studentUid}
          canAccessPdf={pdfAllowed}
          onOpenPricing={onOpenPricing}
          canSummarize={hasLinkedStudent && activeStudent?.status === 'approved'}
          syncError={progressSyncError}
          onRetrySync={handleRetryProgressSync}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onBack={() => setActiveSubjectId(null)}
          onToggleLesson={async () => {}}
          embeddedInWorkspace={true}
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
          syncError={progressSyncError}
          onRetrySync={handleRetryProgressSync}
          theme={theme}
          onToggleTheme={onToggleTheme}
          activeGradeLevel={activeGradeLevel}
          isParentMode={true}
          approvedStudents={approvedStudents}
          selectedStudentUid={selectedStudentUid}
          onSelectStudentUid={(uid) => {
            setActiveSubjectId(null);
            setProgressById({});
            setProgressSyncError(null);
            setProgressRetryKey(0);
            progressRetryAttemptRef.current = 0;
            setSelectedStudentUid(uid);
          }}
          onOpenSubject={(subjectId) => setActiveSubjectId(subjectId)}
          onOpenProfileTab={() => setActiveTab('account')}
          onOpenPricing={onOpenPricing}
          onOpenHelpRequest={(reqId) => {
            setFocusedHelpRequestId(reqId ?? null);
            setActiveTab('help');
          }}
          embeddedInWorkspace={true}
        />
      )}

      {activeTab === 'chats' && (
        <ChatPanel
          profile={profile}
          links={links}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onOpenAccountTab={() => setActiveTab('account')}
          embeddedInWorkspace={true}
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
          onOpenPricing={onOpenPricing}
          focusedRequestId={focusedHelpRequestId}
          onClearFocusedRequest={() => setFocusedHelpRequestId(null)}
          embeddedInWorkspace={true}
        />
      )}

      {activeTab === 'account' && (
        <AccountPortal {...props} embeddedInWorkspace={true} />
      )}
    </div>
  );
}
