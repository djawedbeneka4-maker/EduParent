import { useState } from 'react';
import { ParentUnlinkedState } from '../components/parent/ParentUnlinkedState';
import { HelpRequestsPanel } from '../components/shared/HelpRequestsPanel';
import { StudentDashboard } from '../components/student/StudentDashboard';
import { useTheme } from '../hooks/useTheme';
import type { HelpRequestRecord, NotificationRecord } from '../services/communicationService';
import type { ParentStudentLink } from '../services/linkService';
import type { UserProfile } from '../services/userService';
import { ALGERIA_2AM_GRADE_LEVEL, DEFAULT_CURRICULUM_SUBJECTS } from '../utils/curriculum';
import { getDefaultSubjectsForGrade } from '../utils/curriculumCatalog';
import {
  getApprovedLinkedStudents,
  resolveLinkedStudentForParent,
  resolveLinkedStudentGradeLevel,
  resolveNextSelectedStudentUid,
  revokeLinkInList,
  shouldParentLoadCurriculum,
} from '../utils/parentCurriculum';

const DEMO_NOW = Date.now();

const PARENT_PROFILE: UserProfile = {
  uid: 'dev_parent_1',
  email: 'parent@example.com',
  displayName: 'فاطمة بن علي',
  role: 'parent',
  nickname: '',
  bio: '',
  photoURL: '',
  providerId: 'password',
  createdAtMs: DEMO_NOW - 86400000,
  lastLoginAtMs: DEMO_NOW,
  updatedAtMs: DEMO_NOW,
};

const STUDENT_PROFILE: UserProfile = {
  uid: 'dev_student_1',
  email: 'student@example.com',
  displayName: 'يوسف بن علي',
  role: 'student',
  gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
  sectionName: 'القسم 2م1',
  nickname: '',
  bio: '',
  photoURL: '',
  providerId: 'password',
  createdAtMs: DEMO_NOW - 86400000,
  lastLoginAtMs: DEMO_NOW,
  updatedAtMs: DEMO_NOW,
};

const DEMO_LINKS: ParentStudentLink[] = [
  {
    linkId: 'dev_parent_1_dev_student_1',
    parentUid: 'dev_parent_1',
    parentName: 'فاطمة بن علي',
    studentUid: 'dev_student_1',
    studentName: 'يوسف بن علي',
    studentEmail: 'student@example.com',
    codeHashUsed: 'a'.repeat(64),
    status: 'approved',
    createdAtMs: DEMO_NOW - 86400000,
    updatedAtMs: DEMO_NOW - 86400000,
  },
];

const INITIAL_REQUESTS: HelpRequestRecord[] = [
  {
    id: 'help_rel_numbers',
    linkId: 'dev_parent_1_dev_student_1',
    studentUid: 'dev_student_1',
    parentUid: 'dev_parent_1',
    stageId: 'middle',
    stageLabel: 'الطور المتوسط',
    gradeLevel: 'السنة الثانية متوسط',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'أنشطة عددية',
    lessonId: 'math_l3',
    lessonTitle: 'المقطع 3: الأعداد النسبية',
    issueScope: 'lesson',
    exerciseTitle: '',
    exerciseNumber: '',
    question: 'لم أفهم درس الأعداد النسبية، أحتاج مساعدتك.',
    status: 'open',
    parentReply: '',
    repliedAtMs: null,
    resolvedAtMs: null,
    createdAtMs: DEMO_NOW - 300000,
    updatedAtMs: DEMO_NOW - 300000,
  },
  {
    id: 'help_unavailable_book',
    linkId: 'dev_parent_1_dev_student_1',
    studentUid: 'dev_student_1',
    parentUid: 'dev_parent_1',
    stageId: 'middle',
    stageLabel: 'الطور المتوسط',
    gradeLevel: 'السنة الأولى متوسط',
    subjectId: '1am_math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'أنشطة عددية',
    lessonId: '1am_math_l1',
    lessonTitle: 'الدرس 1: الأعداد الطبيعية والأعداد العشرية: الكتابة، التفكيك والمقارنة والترتيب',
    issueScope: 'lesson',
    exerciseTitle: '',
    exerciseNumber: '',
    question: 'أجد صعوبة في التفكيك النموذجي للأعداد العشرية.',
    status: 'open',
    parentReply: '',
    repliedAtMs: null,
    resolvedAtMs: null,
    createdAtMs: DEMO_NOW - 45 * 60 * 1000,
    updatedAtMs: DEMO_NOW - 45 * 60 * 1000,
  },
  {
    id: 'help_aged_answered',
    linkId: 'dev_parent_1_dev_student_1',
    studentUid: 'dev_student_1',
    parentUid: 'dev_parent_1',
    stageId: 'middle',
    stageLabel: 'الطور المتوسط',
    gradeLevel: 'السنة الثانية متوسط',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'أنشطة عددية',
    lessonId: 'math_l2',
    lessonTitle: 'المقطع 2: الكسور والعمليات عليها',
    issueScope: 'exercise',
    exerciseTitle: 'توحيد المقامات',
    exerciseNumber: '14 ص 30',
    question: 'لم أفهم خطوة توحيد المقامين في التمرين 14.',
    status: 'answered',
    parentReply: 'ابحث عن المضاعف المشترك الأصغر للمقامين أولاً ثم اضرب البسط والمقام.',
    repliedAtMs: DEMO_NOW - 2 * 60 * 60 * 1000,
    resolvedAtMs: null,
    createdAtMs: DEMO_NOW - 3 * 60 * 60 * 1000,
    updatedAtMs: DEMO_NOW - 2 * 60 * 60 * 1000,
  },
];

const INITIAL_NOTIFICATIONS: NotificationRecord[] = [
  {
    id: 'notif_help_1',
    userId: 'dev_parent_1',
    actorId: 'dev_student_1',
    type: 'help_request',
    title: 'مساعدة في الدرس: الرياضيات (السنة الثانية متوسط)',
    body: 'المقطع 3: الأعداد النسبية: لم أفهم درس الأعداد النسبية، أحتاج مساعدتك.',
    relatedId: 'help_rel_numbers',
    isRead: false,
    createdAtMs: DEMO_NOW - 300000,
  },
];

const PREVIEW_STORAGE_KEY = 'eduparent_dev_help_preview_requests_v1';

function loadPreviewRequests(): HelpRequestRecord[] {
  try {
    const raw = window.sessionStorage.getItem(PREVIEW_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as HelpRequestRecord[];
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // Ignore storage error
  }
  return INITIAL_REQUESTS;
}

const TWO_STUDENTS_LINKS: ParentStudentLink[] = [
  {
    linkId: 'dev_parent_1_dev_student_1',
    parentUid: 'dev_parent_1',
    parentName: 'فاطمة بن علي',
    studentUid: 'dev_student_1',
    studentName: 'يوسف بن علي',
    studentEmail: 'student@example.com',
    studentGradeLevel: 'السنة الثانية متوسط',
    codeHashUsed: 'a'.repeat(64),
    status: 'approved',
    createdAtMs: DEMO_NOW - 86400000,
    updatedAtMs: DEMO_NOW - 86400000,
  },
  {
    linkId: 'dev_parent_1_dev_student_2',
    parentUid: 'dev_parent_1',
    parentName: 'فاطمة بن علي',
    studentUid: 'dev_student_2',
    studentName: 'سلمى بن علي',
    studentEmail: 'salma@example.com',
    studentGradeLevel: 'السنة الخامسة ابتدائي',
    codeHashUsed: 'b'.repeat(64),
    status: 'approved',
    createdAtMs: DEMO_NOW - 43200000,
    updatedAtMs: DEMO_NOW - 43200000,
  },
];

export function DevLessonHelpPreview({ mode }: { mode: string }) {
  const { theme, toggleTheme } = useTheme();
  const [roleView, setRoleView] = useState<
    'parent_dashboard' | 'parent_help' | 'student_help' | 'parent_curriculum'
  >(
    mode === 'student'
      ? 'student_help'
      : mode === 'parent_dashboard'
        ? 'parent_dashboard'
        : mode === 'parent_curriculum'
          ? 'parent_curriculum'
          : 'parent_help',
  );
  const [requests, setRequests] = useState<HelpRequestRecord[]>(() => loadPreviewRequests());
  const [notifications, setNotifications] = useState<NotificationRecord[]>(INITIAL_NOTIFICATIONS);
  const [focusedRequestId, setFocusedRequestId] = useState<string | null>(null);

  const [simLinks, setSimLinks] = useState<ParentStudentLink[]>([]);
  const [simSelectedUid, setSimSelectedUid] = useState<string | null>(null);

  const handleUpdateRequests = (nextRequests: HelpRequestRecord[]) => {
    setRequests(nextRequests);
    try {
      window.sessionStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(nextRequests));
    } catch {
      // Ignore storage error
    }
  };

  if (roleView === 'parent_curriculum') {
    const approved = getApprovedLinkedStudents(simLinks);
    const effectiveUid = resolveNextSelectedStudentUid(approved, simSelectedUid);
    const activeStudent = resolveLinkedStudentForParent(approved, effectiveUid);
    const hasStudent = shouldParentLoadCurriculum(activeStudent);
    const gradeLevel = resolveLinkedStudentGradeLevel({ activeStudent, progressRecords: [] });
    const activeSubjects = gradeLevel ? getDefaultSubjectsForGrade(gradeLevel) : [];

    return (
      <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320]">
        <div
          aria-label="أدوات معاينة الربط"
          className="bg-slate-900 text-white px-4 py-2 flex flex-wrap items-center gap-2 text-xs"
        >
          <button
            type="button"
            onClick={() => {
              setSimLinks([]);
              setSimSelectedUid(null);
            }}
            className="px-2.5 py-1 rounded bg-slate-700 hover:bg-slate-600 cursor-pointer"
          >
            بدون تلاميذ
          </button>
          <button
            type="button"
            onClick={() => {
              setSimLinks([TWO_STUDENTS_LINKS[1]]);
              setSimSelectedUid('dev_student_2');
            }}
            className="px-2.5 py-1 rounded bg-blue-700 hover:bg-blue-600 cursor-pointer"
          >
            ربط تلميذ واحد (5 ابتدائي)
          </button>
          <button
            type="button"
            onClick={() => {
              setSimLinks(TWO_STUDENTS_LINKS);
              setSimSelectedUid('dev_student_1');
            }}
            className="px-2.5 py-1 rounded bg-emerald-700 hover:bg-emerald-600 cursor-pointer"
          >
            ربط تلميذين
          </button>
          {activeStudent && (
            <button
              type="button"
              onClick={() => setSimLinks((prev) => revokeLinkInList(prev, activeStudent.linkId))}
              className="px-2.5 py-1 rounded bg-rose-700 hover:bg-rose-600 cursor-pointer"
            >
              إلغاء ربط التلميذ المختار
            </button>
          )}
        </div>

        {!hasStudent || !gradeLevel ? (
          <ParentUnlinkedState
            profile={PARENT_PROFILE}
            theme={theme}
            onToggleTheme={toggleTheme}
            onOpenAccountTab={() => {
              setSimLinks([TWO_STUDENTS_LINKS[1]]);
              setSimSelectedUid('dev_student_2');
            }}
          />
        ) : (
          <StudentDashboard
            profile={PARENT_PROFILE}
            subjects={activeSubjects}
            subjectsLoading={false}
            progressById={{}}
            links={simLinks}
            notifications={[]}
            theme={theme}
            onToggleTheme={toggleTheme}
            activeGradeLevel={gradeLevel}
            isParentMode={true}
            approvedStudents={approved}
            selectedStudentUid={effectiveUid}
            onSelectStudentUid={(uid) => setSimSelectedUid(uid)}
            onOpenSubject={() => {}}
            onOpenProfileTab={() => {}}
          />
        )}
      </div>
    );
  }

  if (roleView === 'parent_dashboard') {
    return (
      <StudentDashboard
        profile={PARENT_PROFILE}
        subjects={DEFAULT_CURRICULUM_SUBJECTS}
        subjectsLoading={false}
        progressById={{}}
        links={DEMO_LINKS}
        notifications={notifications}
        onMarkNotificationRead={(id) =>
          setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)))
        }
        onMarkAllNotificationsRead={() =>
          setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })))
        }
        theme={theme}
        onToggleTheme={toggleTheme}
        activeGradeLevel={ALGERIA_2AM_GRADE_LEVEL}
        isParentMode={true}
        approvedStudents={DEMO_LINKS}
        selectedStudentUid="dev_student_1"
        onOpenSubject={() => {}}
        onOpenProfileTab={() => {}}
        onOpenHelpRequest={(reqId) => {
          setFocusedRequestId(reqId ?? null);
          setRoleView('parent_help');
        }}
      />
    );
  }

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320]">
      <HelpRequestsPanel
        profile={roleView === 'student_help' ? STUDENT_PROFILE : PARENT_PROFILE}
        links={DEMO_LINKS}
        subjects={DEFAULT_CURRICULUM_SUBJECTS}
        theme={theme}
        onToggleTheme={toggleTheme}
        onOpenAccountTab={() => setRoleView('parent_dashboard')}
        focusedRequestId={focusedRequestId}
        onClearFocusedRequest={() => setFocusedRequestId(null)}
        previewRequests={requests}
        onPreviewAction={handleUpdateRequests}
      />
    </div>
  );
}
