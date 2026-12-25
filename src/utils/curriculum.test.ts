import test from 'node:test';
import assert from 'node:assert/strict';
import {
  ALGERIA_2AM_GRADE_LEVEL,
  DEFAULT_CURRICULUM_SUBJECTS,
  DEFAULT_EMPTY_STUDENT_NOTE,
  INITIAL_MATH_COMPLETED_IDS,
  ISSUE_LIMITS,
  buildProgressId,
  countLessonStatusesForLessons,
  countLessonStatusesForSubject,
  countReviewedLessonsForSubject,
  formatArabicDateTimeShort,
  formatIssueScopeLabelArabic,
  formatLessonCountArabic,
  formatLessonStatusArabic,
  formatRelativeTimeArabic,
  formatUnitCountArabic,
  getLatestReviewedActivity,
  getNeedsHelpProgressRecords,
  getRecentLessonUpdates,
  groupLessonsByUnit,
  groupNeedsHelpBySubject,
  resolveIssueReportedAtMs,
  resolveLessonStatus,
  sanitizeLessonIssueDetails,
  type LessonProgressRecord,
} from './curriculum';
import {
  ALL_CURRICULUM_GRADE_LEVELS,
  EDUCATION_STAGES,
  detectGradeLevelFromProgressRecords,
  findGradeOption,
  getDefaultSubjectsForGrade,
} from './curriculumCatalog';

test('default curriculum covers all 11 verified 2AM subjects in official order untouched', () => {
  const summary = DEFAULT_CURRICULUM_SUBJECTS.map((s) => ({
    subjectId: s.subjectId,
    title: s.title,
    gradeLevel: s.gradeLevel,
    label: formatLessonCountArabic(s.lessonCount),
    actualLessons: s.lessons.length,
    verificationStatus: s.verificationStatus,
  }));

  assert.deepEqual(summary, [
    {
      subjectId: 'math',
      title: 'الرياضيات',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '12 درس',
      actualLessons: 12,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'arabic',
      title: 'اللغة العربية',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '32 درس',
      actualLessons: 32,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'physics',
      title: 'العلوم الفيزيائية والتكنولوجيا',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '10 دروس',
      actualLessons: 10,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'science',
      title: 'علوم الطبيعة والحياة',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '16 درس',
      actualLessons: 16,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'islamic',
      title: 'التربية الإسلامية',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '22 درس',
      actualLessons: 22,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'civic',
      title: 'التربية المدنية',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '9 دروس',
      actualLessons: 9,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'history',
      title: 'التاريخ',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '9 دروس',
      actualLessons: 9,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'geography',
      title: 'الجغرافيا',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '9 دروس',
      actualLessons: 9,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'french',
      title: 'اللغة الفرنسية',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '7 دروس',
      actualLessons: 7,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'english',
      title: 'اللغة الإنجليزية',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '4 دروس',
      actualLessons: 4,
      verificationStatus: 'verified',
    },
    {
      subjectId: 'informatics',
      title: 'الإعلام الآلي',
      gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
      label: '12 درس',
      actualLessons: 12,
      verificationStatus: 'verified',
    },
  ]);
});

test('1AM, 3AM, and 4AM middle school catalogs each cover 11 subjects with units and provenance', () => {
  const middleGrades = [
    { grade: 'السنة الأولى متوسط', prefix: '1am' },
    { grade: 'السنة الثالثة متوسط', prefix: '3am' },
    { grade: 'السنة الرابعة متوسط', prefix: '4am' },
  ];

  for (const { grade, prefix } of middleGrades) {
    const subjects = getDefaultSubjectsForGrade(grade);
    assert.equal(subjects.length, 11, `Expected 11 subjects for ${grade}`);
    assert.ok(
      subjects.some((s) => s.subjectId === `${prefix}_informatics` && s.title === 'الإعلام الآلي'),
      `Expected informatics subject in ${grade}`,
    );

    for (const subject of subjects) {
      assert.ok(subject.sourceName && subject.sourceName.length >= 4, `Missing sourceName in ${subject.subjectId}`);
      assert.ok(subject.sourceYear && subject.sourceYear.length >= 4, `Missing sourceYear in ${subject.subjectId}`);
      assert.ok(
        subject.verificationStatus === 'verified' || subject.verificationStatus === 'partial',
        `Unexpected verificationStatus on ${subject.subjectId}: ${subject.verificationStatus}`,
      );
      if (subject.iconKey === 'islamic' || subject.iconKey === 'informatics') {
        assert.equal(subject.verificationStatus, 'partial');
      } else {
        assert.equal(subject.verificationStatus, 'verified');
      }
      assert.ok(
        groupLessonsByUnit(subject.lessons).length >= 1,
        `Expected unit grouping for ${subject.subjectId}`,
      );
      for (const lesson of subject.lessons) {
        assert.ok(lesson.unitTitle && lesson.unitTitle.trim().length > 0, `Missing unitTitle on ${lesson.lessonId}`);
      }
    }
  }
});

test('all 12 Algerian grade levels across Primary, Middle, and High School satisfy Firestore rule invariants', () => {
  assert.equal(EDUCATION_STAGES.length, 3);
  assert.equal(ALL_CURRICULUM_GRADE_LEVELS.length, 12);

  const idRegex = /^[a-zA-Z0-9_-]+$/;
  const globalSubjectIds = new Set<string>();

  for (const gradeLevel of ALL_CURRICULUM_GRADE_LEVELS) {
    const opt = findGradeOption(gradeLevel);
    assert.equal(opt.gradeLevel, gradeLevel);

    const subjects = getDefaultSubjectsForGrade(gradeLevel);
    assert.ok(subjects.length >= 5, `Expected >= 5 subjects for ${gradeLevel}`);

    subjects.forEach((subject, sIdx) => {
      assert.ok(idRegex.test(subject.subjectId), `Invalid subjectId: ${subject.subjectId}`);
      assert.ok(
        !globalSubjectIds.has(subject.subjectId),
        `Duplicate global subjectId: ${subject.subjectId}`,
      );
      globalSubjectIds.add(subject.subjectId);
      assert.equal(subject.gradeLevel, gradeLevel);
      assert.equal(subject.order, sIdx + 1);
      assert.ok(
        subject.title.length >= 1 && subject.title.length <= 80,
        `Subject title out of bounds: ${subject.title}`,
      );
      assert.equal(subject.lessonCount, subject.lessons.length);
      assert.ok(
        subject.lessons.length >= 2 && subject.lessons.length <= 120,
        `Subject lesson count out of bounds (${subject.lessons.length}): ${subject.subjectId}`,
      );
      if (subject.sourceName) {
        assert.ok(subject.sourceName.length <= 160, `sourceName exceeds 160 chars: ${subject.subjectId}`);
      }
      if (subject.sourceUrl) {
        assert.ok(subject.sourceUrl.length <= 300, `sourceUrl exceeds 300 chars: ${subject.subjectId}`);
      }
      if (subject.sourceYear) {
        assert.ok(subject.sourceYear.length <= 80, `sourceYear exceeds 80 chars: ${subject.subjectId}`);
      }

      const seenLessonIds = new Set<string>();
      subject.lessons.forEach((lesson, lIdx) => {
        assert.ok(idRegex.test(lesson.lessonId), `Invalid lessonId: ${lesson.lessonId}`);
        assert.ok(!seenLessonIds.has(lesson.lessonId), `Duplicate lessonId: ${lesson.lessonId}`);
        seenLessonIds.add(lesson.lessonId);
        assert.equal(lesson.order, lIdx + 1);

        if (lesson.unitTitle) {
          assert.ok(
            lesson.unitTitle.length <= 140,
            `unitTitle exceeds 140 chars (${lesson.unitTitle.length}): ${lesson.lessonId}`,
          );
        }

        const formattedTitle = `${lesson.numberLabel}: ${lesson.title}`;
        assert.ok(
          formattedTitle.length >= 1 && formattedTitle.length <= 140,
          `Lesson formatted title exceeds 140 chars (${formattedTitle.length}): ${formattedTitle}`,
        );
      });
    });
  }

  for (const id of INITIAL_MATH_COMPLETED_IDS) {
    assert.ok(
      DEFAULT_CURRICULUM_SUBJECTS[0].lessons.some((l) => l.lessonId === id),
      `Initial completed lesson ${id} missing from math`,
    );
  }
});

test('detectGradeLevelFromProgressRecords infers active grade from progress records', () => {
  assert.equal(detectGradeLevelFromProgressRecords([]), null);

  const highSchoolRec: LessonProgressRecord = {
    progressId: '3as_philosophy_3as_philosophy_l1',
    studentUid: 's1',
    subjectId: '3as_philosophy',
    subjectTitle: 'الفلسفة',
    lessonId: '3as_philosophy_l1',
    lessonTitle: 'الإشكالية 1: الإحساس والإدراك',
    reviewed: true,
    updatedAtMs: 5000,
  };
  assert.equal(detectGradeLevelFromProgressRecords([highSchoolRec]), 'السنة الثالثة ثانوي');

  const twoAmRec: LessonProgressRecord = {
    progressId: 'math_math_l1',
    studentUid: 's2',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    lessonId: 'math_l1',
    lessonTitle: 'المقطع 1: العمليات',
    reviewed: true,
    updatedAtMs: 3000,
  };
  assert.equal(detectGradeLevelFromProgressRecords([twoAmRec]), ALGERIA_2AM_GRADE_LEVEL);
});

test('resolveLessonStatus handles legacy reviewed flags and explicit 3-state comprehension statuses', () => {
  assert.equal(resolveLessonStatus(undefined), 'unset');
  assert.equal(resolveLessonStatus({ reviewed: true }), 'understood');
  assert.equal(resolveLessonStatus({ reviewed: false }), 'unset');
  assert.equal(resolveLessonStatus({ reviewed: false, status: 'needs_help' }), 'needs_help');
  assert.equal(resolveLessonStatus({ reviewed: true, status: 'understood' }), 'understood');
  assert.equal(resolveLessonStatus({ reviewed: false, status: 'unset' }), 'unset');
});

test('groups lessons by unit preserving order and computes 3-state counts per unit and subject', () => {
  const math = DEFAULT_CURRICULUM_SUBJECTS[0];
  const groups = groupLessonsByUnit(math.lessons);
  assert.deepEqual(
    groups.map((g) => ({ unitTitle: g.unitTitle, count: g.lessons.length })),
    [
      { unitTitle: 'أنشطة عددية', count: 4 },
      { unitTitle: 'الدوال وتنظيم المعطيات', count: 2 },
      { unitTitle: 'أنشطة هندسية', count: 6 },
    ],
  );

  const p1: LessonProgressRecord = {
    progressId: buildProgressId('math', 'math_l1'),
    studentUid: 'stu1',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'أنشطة عددية',
    lessonId: 'math_l1',
    lessonTitle: 'المقطع 1: العمليات على الأعداد الطبيعية والأعداد العشرية',
    reviewed: true,
    status: 'understood',
    updatedAtMs: 1000,
  };
  const p2: LessonProgressRecord = {
    progressId: buildProgressId('math', 'math_l2'),
    studentUid: 'stu1',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'أنشطة عددية',
    lessonId: 'math_l2',
    lessonTitle: 'المقطع 2: الكسور والعمليات عليها',
    reviewed: false,
    status: 'needs_help',
    updatedAtMs: 4000,
  };
  const p3: LessonProgressRecord = {
    progressId: buildProgressId('math', 'math_l3'),
    studentUid: 'stu1',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'أنشطة عددية',
    lessonId: 'math_l3',
    lessonTitle: 'المقطع 3: الأعداد النسبية',
    reviewed: false,
    status: 'unset',
    updatedAtMs: 5000,
  };
  const p4: LessonProgressRecord = {
    progressId: buildProgressId('math', 'math_l5'),
    studentUid: 'stu1',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'الدوال وتنظيم المعطيات',
    lessonId: 'math_l5',
    lessonTitle: 'المقطع 5: التناسبية',
    reviewed: true,
    updatedAtMs: 2500,
  };

  const progressMap = {
    [p1.progressId]: p1,
    [p2.progressId]: p2,
    [p3.progressId]: p3,
    [p4.progressId]: p4,
  };

  const unitCounts = countLessonStatusesForLessons('math', groups[0].lessons, progressMap);
  assert.deepEqual(unitCounts, {
    understood: 1,
    needsHelp: 1,
    unset: 2,
    total: 4,
  });

  const subjectCounts = countLessonStatusesForSubject(math, progressMap);
  assert.deepEqual(subjectCounts, {
    understood: 2,
    needsHelp: 1,
    unset: 9,
    total: 12,
  });

  const reviewedCounts = countReviewedLessonsForSubject(math, progressMap);
  assert.equal(reviewedCounts.reviewed, 2);
  assert.equal(reviewedCounts.total, 12);

  const recent = getRecentLessonUpdates([p1, p2, p3, p4], 10);
  assert.deepEqual(
    recent.map((r) => r.lessonId),
    ['math_l2', 'math_l5', 'math_l1'],
  );

  const latest = getLatestReviewedActivity([p1, p2, p3, p4]);
  assert.equal(latest?.lessonId, 'math_l5');
});

test('formats Arabic status labels, unit counts, and timestamps cleanly', () => {
  assert.equal(formatLessonStatusArabic('understood'), 'فهمت الدرس');
  assert.equal(formatLessonStatusArabic('needs_help'), 'لم أفهم الدرس وأحتاج إلى مساعدة');
  assert.equal(formatLessonStatusArabic('unset'), 'غير محدد');

  assert.equal(formatUnitCountArabic(1), 'وحدة واحدة');
  assert.equal(formatUnitCountArabic(2), 'وحدتان');
  assert.equal(formatUnitCountArabic(3), '3 وحدات');
  assert.equal(formatUnitCountArabic(11), '11 وحدة');

  const now = 1_000_000;
  assert.equal(formatRelativeTimeArabic(now - 20_000, now), 'الآن');
  assert.equal(formatRelativeTimeArabic(now - 5 * 60_000, now), 'منذ 5 دقيقة');
  assert.equal(formatRelativeTimeArabic(now - 2 * 3600_000, now), 'منذ 2 ساعة');
  assert.ok(formatArabicDateTimeShort(now).length > 0);
});

test('sanitizes exercise and student note details respecting blueprint limits and lesson-only mode', () => {
  assert.equal(DEFAULT_EMPTY_STUDENT_NOTE, 'لم يضف التلميذ تفاصيل إضافية');

  const strippedWhenLessonOnly = sanitizeLessonIssueDetails({
    isExercise: false,
    exerciseTitle: 'تمرين لا يجب حفظه',
    exerciseNumber: '12',
    studentNote: '   لم أفهم طريقة توحيد المقامات في الجمع   ',
  });
  assert.deepEqual(strippedWhenLessonOnly, {
    isExercise: false,
    exerciseTitle: '',
    exerciseNumber: '',
    studentNote: 'لم أفهم طريقة توحيد المقامات في الجمع',
  });

  const truncatedExercise = sanitizeLessonIssueDetails({
    isExercise: true,
    exerciseTitle: 'أ'.repeat(ISSUE_LIMITS.EXERCISE_TITLE_MAX + 25),
    exerciseNumber: '9'.repeat(ISSUE_LIMITS.EXERCISE_NUMBER_MAX + 10),
    studentNote: 'ب'.repeat(ISSUE_LIMITS.STUDENT_NOTE_MAX + 50),
  });
  assert.equal(truncatedExercise.isExercise, true);
  assert.equal(truncatedExercise.exerciseTitle.length, ISSUE_LIMITS.EXERCISE_TITLE_MAX);
  assert.equal(truncatedExercise.exerciseNumber.length, ISSUE_LIMITS.EXERCISE_NUMBER_MAX);
  assert.equal(truncatedExercise.studentNote.length, ISSUE_LIMITS.STUDENT_NOTE_MAX);

  const emptySanitized = sanitizeLessonIssueDetails(undefined);
  assert.deepEqual(emptySanitized, {
    isExercise: false,
    exerciseTitle: '',
    exerciseNumber: '',
    studentNote: '',
  });
});

test('filters and groups needs_help progress records by subject with issueReportedAt fallback', () => {
  const recMathHelp: LessonProgressRecord = {
    progressId: 'math_math_l2',
    studentUid: 'stu1',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    unitTitle: 'أنشطة عددية',
    lessonId: 'math_l2',
    lessonTitle: 'المقطع 2: الكسور والعمليات عليها',
    reviewed: false,
    status: 'needs_help',
    exerciseTitle: 'حساب مجموع كسرين مختلفي المقام',
    exerciseNumber: '14 ص 30',
    studentNote: 'أخطئ عند إيجاد المقام المشترك',
    issueReportedAtMs: 9000,
    updatedAtMs: 8500,
  };

  const recPhysicsLegacyHelp: LessonProgressRecord = {
    progressId: 'physics_ph_l2',
    studentUid: 'stu1',
    subjectId: 'physics',
    subjectTitle: 'العلوم الفيزيائية والتكنولوجيا',
    unitTitle: 'المادة وتحولاتها',
    lessonId: 'ph_l2',
    lessonTitle: 'الدرس 2: انحفاظ الكتلة',
    reviewed: false,
    status: 'needs_help',
    updatedAtMs: 4000,
  };

  const recUnderstood: LessonProgressRecord = {
    progressId: 'math_math_l1',
    studentUid: 'stu1',
    subjectId: 'math',
    subjectTitle: 'الرياضيات',
    lessonId: 'math_l1',
    lessonTitle: 'المقطع 1: العمليات',
    reviewed: true,
    status: 'understood',
    updatedAtMs: 10000,
  };

  assert.equal(resolveIssueReportedAtMs(recMathHelp), 9000);
  assert.equal(resolveIssueReportedAtMs(recPhysicsLegacyHelp), 4000);
  assert.equal(formatIssueScopeLabelArabic(recMathHelp), 'التمرين');
  assert.equal(formatIssueScopeLabelArabic(recPhysicsLegacyHelp), 'الدرس');
  assert.equal(
    formatIssueScopeLabelArabic({ exerciseTitle: '   ', exerciseNumber: '' }),
    'الدرس',
  );
  assert.equal(formatIssueScopeLabelArabic({ exerciseNumber: '7' }), 'التمرين');

  const flat = getNeedsHelpProgressRecords([recPhysicsLegacyHelp, recUnderstood, recMathHelp]);
  assert.deepEqual(
    flat.map((r) => r.lessonId),
    ['math_l2', 'ph_l2'],
  );

  const grouped = groupNeedsHelpBySubject(
    [recPhysicsLegacyHelp, recUnderstood, recMathHelp],
    DEFAULT_CURRICULUM_SUBJECTS,
  );
  assert.deepEqual(
    grouped.map((g) => ({
      subjectId: g.subjectId,
      subjectTitle: g.subjectTitle,
      lessons: g.records.map((r) => r.lessonId),
    })),
    [
      {
        subjectId: 'math',
        subjectTitle: 'الرياضيات',
        lessons: ['math_l2'],
      },
      {
        subjectId: 'physics',
        subjectTitle: 'العلوم الفيزيائية والتكنولوجيا',
        lessons: ['ph_l2'],
      },
    ],
  );
});

