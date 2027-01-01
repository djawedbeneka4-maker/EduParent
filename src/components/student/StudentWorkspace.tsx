import { useCallback, useEffect, useRef, useState } from 'react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { NotificationRecord } from '../../services/communicationService';
import type { GeneratedLinkCodeResult, ParentStudentLink } from '../../services/linkService';
import {
  fetchStudentLessonProgress,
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
import {
  formatLessonSyncErrorArabic,
  getSyncRetryDelayMs,
  shouldRetryProgressListener,
} from '../../utils/lessonSync';
import { AccountPortal } from '../AccountPortal';
import { trackClarityPage } from '../../utils/clarity';
import { HelpRequestsPanel } from '../shared/HelpRequestsPanel';
import { WorkspaceNav, type WorkspaceTab } from '../shared/WorkspaceNav';
import { StudentDashboard } from './StudentDashboard';
import { SubjectLessonsView } from './SubjectLessonsView';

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
  onStudentUnlink?: (link: ParentStudentLink) => Promise<void>;
  onResendVerification?: () => Promise<void>;
  onChangePassword?: (currentPassword: string, newPassword: string) => Promise<void>;
  onDeleteAccount?: (currentPassword?: string) => Promise<void>;
  onSignOut: () => Promise<void>;
  onOpenPricing?: () => void;
  onOpenLanding?: () => void;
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
    onOpenPricing,
  } = props;
  const activeGradeOption = findGradeOption(profile.gradeLevel);
  const activeGradeLevel = activeGradeOption.gradeLevel;

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('home');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [focusedHelpRequestId, setFocusedHelpRequestId] = useState<string | null>(null);

  const [subjects, setSubjects] = useState<SubjectItem[]>(() =>
    getDefaultSubjectsForGrade(activeGradeLevel),
  );
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [changingGrade, setChangingGrade] = useState(false);
  const [progressById, setProgressById] = useState<Record<string, LessonProgressRecord>>({});
  const [progressSyncError, setProgressSyncError] = useState<string | null>(null);
  const [progressRetryKey, setProgressRetryKey] = useState(0);
  const progressRetryAttemptRef = useRef(0);

  useEffect(() => {
    const viewPath =
      activeTab === 'home' && activeSubjectId
        ? '/app/student/subject'
        : `/app/student/${activeTab}`;
    trackClarityPage(viewPath, 'student');
  }, [activeTab, activeSubjectId]);

  useEffect(() => {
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
  }, [profile.uid, activeGradeLevel]);

  const handleRetryProgressSync = useCallback(() => {
    progressRetryAttemptRef.current = 0;
    setProgressSyncError(null);
    setProgressRetryKey((prev) => prev + 1);
    void fetchStudentLessonProgress(profile.uid)
      .then((map) => {
        setProgressById(map);
        setProgressSyncError(null);
      })
      .catch((err) => {
        setProgressSyncError(formatLessonSyncErrorArabic(err, 'student'));
      });
  }, [profile.uid]);

  useEffect(() => {
    let active = true;
    let retryTimer: number | null = null;
    const unsubscribe = subscribeStudentLessonProgress(
      profile.uid,
      (map) => {
        if (!active) return;
        progressRetryAttemptRef.current = 0;
        setProgressSyncError(null);
        setProgressById(map);
      },
      (err) => {
        if (!active) return;
        console.error('Lesson progress listener error:', err);
        setProgressSyncError(formatLessonSyncErrorArabic(err, 'student'));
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
  }, [profile.uid, progressRetryKey]);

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
    options?: { preserveNotes?: boolean },
  ) => {
    if (!activeSubject) return;
    const pid = buildProgressId(activeSubject.subjectId, lesson.lessonId);
    const previousRecord = progressById[pid];
    const nowMs = Date.now();
    const keepNotes = Boolean(options?.preserveNotes && nextStatus !== 'needs_help');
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
          : keepNotes && previousRecord?.exerciseTitle
            ? { exerciseTitle: previousRecord.exerciseTitle }
            : {}),
        ...(nextStatus === 'needs_help' && sanitized.exerciseNumber
          ? { exerciseNumber: sanitized.exerciseNumber }
          : keepNotes && previousRecord?.exerciseNumber
            ? { exerciseNumber: previousRecord.exerciseNumber }
            : {}),
        ...(nextStatus === 'needs_help' && sanitized.studentNote
          ? { studentNote: sanitized.studentNote }
          : keepNotes && previousRecord?.studentNote
            ? { studentNote: previousRecord.studentNote }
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
        gradeLevel: activeGradeLevel,
        issueDetails: nextStatus === 'needs_help' ? issueDetails : undefined,
        preserveNotes: keepNotes,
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
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] transition-colors pb-20 md:pb-8">
      <WorkspaceNav
        profile={profile}
        role="student"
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
        headerBadgeText={activeGradeOption.shortLabel}
      />

      {activeTab === 'home' && activeSubject && (
        <SubjectLessonsView
          subject={activeSubject}
          progressById={progressById}
          syncError={progressSyncError}
          onRetrySync={handleRetryProgressSync}
          theme={theme}
          onToggleTheme={onToggleTheme}
          onBack={() => setActiveSubjectId(null)}
          onToggleLesson={handleToggleLesson}
          onSelectLessonStatus={handleSelectLessonStatus}
          embeddedInWorkspace={true}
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
          syncError={progressSyncError}
          onRetrySync={handleRetryProgressSync}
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
