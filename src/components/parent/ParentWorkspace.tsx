import { useEffect, useState } from 'react';
import { HelpCircle, Home, MessageSquare, User } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { GeneratedLinkCodeResult, ParentStudentLink } from '../../services/linkService';
import { loadOrSeedSubjects, subscribeStudentLessonProgress } from '../../services/studyService';
import type { SignInSession, UserProfile } from '../../services/userService';
import {
  ALGERIA_2AM_GRADE_LEVEL,
  type LessonProgressRecord,
  type SubjectItem,
} from '../../utils/curriculum';
import {
  detectGradeLevelFromProgressRecords,
  getDefaultSubjectsForGrade,
} from '../../utils/curriculumCatalog';
import { AccountPortal } from '../AccountPortal';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { EduParentLogo } from '../student/EduIcons';
import { StudentDashboard } from '../student/StudentDashboard';
import { SubjectLessonsView } from '../student/SubjectLessonsView';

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
  const { profile, links, theme, onToggleTheme } = props;
  const approvedStudents = links.filter((l) => l.status === 'approved');

  const [activeTab, setActiveTab] = useState<ParentBottomTab>('home');
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);
  const [selectedStudentUid, setSelectedStudentUid] = useState<string | null>(
    approvedStudents[0]?.studentUid ?? null,
  );
  const [activeGradeLevel, setActiveGradeLevel] = useState<string>(ALGERIA_2AM_GRADE_LEVEL);
  const [manualGradeSelected, setManualGradeSelected] = useState(false);

  const [subjects, setSubjects] = useState<SubjectItem[]>(() =>
    getDefaultSubjectsForGrade(ALGERIA_2AM_GRADE_LEVEL),
  );
  const [subjectsLoading, setSubjectsLoading] = useState(true);
  const [progressById, setProgressById] = useState<Record<string, LessonProgressRecord>>({});

  useEffect(() => {
    if (approvedStudents.length === 0) {
      setSelectedStudentUid(null);
      return;
    }
    if (!selectedStudentUid || !approvedStudents.some((s) => s.studentUid === selectedStudentUid)) {
      setSelectedStudentUid(approvedStudents[0].studentUid);
      setManualGradeSelected(false);
    }
  }, [approvedStudents, selectedStudentUid]);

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

  useEffect(() => {
    if (!selectedStudentUid) {
      setProgressById({});
      return;
    }

    let active = true;
    const unsubscribe = subscribeStudentLessonProgress(
      selectedStudentUid,
      (map) => {
        if (active) {
          setProgressById(map);
          if (!manualGradeSelected) {
            const inferred = detectGradeLevelFromProgressRecords(Object.values(map));
            if (inferred) {
              setActiveGradeLevel(inferred);
            }
          }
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
  }, [selectedStudentUid, manualGradeSelected]);

  const activeSubject = subjects.find((s) => s.subjectId === activeSubjectId) ?? null;
  const activeStudent = approvedStudents.find((s) => s.studentUid === selectedStudentUid) ?? null;

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] transition-colors">
      {activeTab === 'home' && activeSubject && (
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
          onChangeGradeLevel={(nextGrade) => {
            setManualGradeSelected(true);
            setActiveSubjectId(null);
            setActiveGradeLevel(nextGrade);
          }}
          isParentMode={true}
          approvedStudents={approvedStudents}
          selectedStudentUid={selectedStudentUid}
          onSelectStudentUid={(uid) => {
            setManualGradeSelected(false);
            setActiveSubjectId(null);
            setSelectedStudentUid(uid);
          }}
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
                  <p className="text-xs text-blue-100/90">التواصل المباشر مع الأبناء</p>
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
                سيتم تفعيل المحادثات المباشرة مع التلاميذ في المرحلة القادمة.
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
                  <h1 className="text-lg font-bold">طلبات المساعدة</h1>
                  <p className="text-xs text-blue-100/90">أسئلة التلاميذ حول المواد والدروس</p>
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
                ستصل هنا طلبات المساعدة التي يرسلها الأبناء عند الحاجة لشرح درس معين.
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
