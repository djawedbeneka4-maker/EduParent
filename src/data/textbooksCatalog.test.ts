import test from 'node:test';
import assert from 'node:assert/strict';
import {
  TEXTBOOK_BOOKS,
  UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE,
  VERIFIED_LESSON_PAGES,
  getTextbookBookById,
  resolveTextbookForHelpRequest,
} from './textbooksCatalog';
import {
  ALL_GRADE_OPTIONS,
  EDUCATION_STAGES,
  getDefaultSubjectsForGrade,
  getGradeOptionsForStage,
} from '../utils/curriculumCatalog';

test('resolves 2AM mathematics lesson الأعداد النسبية to verified PDF page 39 (Book p.42)', () => {
  const result = resolveTextbookForHelpRequest({
    gradeLevel: 'السنة الثانية متوسط',
    subjectId: 'math',
    lessonId: 'math_l3',
    lessonTitle: 'المقطع 3: الأعداد النسبية',
  });

  assert.equal(result.status, 'available');
  if (result.status !== 'available') return;
  assert.equal(result.book.bookId, '2am_math');
  assert.equal(result.page.pageNumber, 39);
  assert.equal(result.page.startPage, 35);
  assert.equal(result.page.endPage, 50);
  assert.equal(result.page.printedPageLabel, '42');
  assert.equal(result.proxyPdfUrl, '/api/textbook-pdf?bookId=2am_math');
});

test('all verified textbook page references point to existing books and valid page bounds', () => {
  for (const pageRef of VERIFIED_LESSON_PAGES) {
    const book = getTextbookBookById(pageRef.bookId);
    assert.ok(book, `Missing textbook entry for ${pageRef.bookId}`);
    assert.equal(pageRef.verified, true);
    assert.ok(pageRef.pageNumber >= 1 && pageRef.pageNumber <= book.totalPages);
    assert.ok(pageRef.startPage >= 1 && pageRef.startPage <= pageRef.pageNumber);
    assert.ok(pageRef.endPage >= pageRef.pageNumber && pageRef.endPage <= book.totalPages);
  }
  assert.ok(TEXTBOOK_BOOKS.every((b) => !('pdfUrl' in b)));
  assert.ok(TEXTBOOK_BOOKS.every((b) => !b.sourcePageUrl.includes('eddirasa.com')));
  assert.ok(TEXTBOOK_BOOKS.every((b) => b.totalPages > 0 && b.verified));
});

test('resolves 2AM arabic and 5AP math verified lessons accurately', () => {
  const arUnit1 = resolveTextbookForHelpRequest({
    gradeLevel: 'السنة الثانية متوسط',
    subjectId: 'arabic',
    lessonId: 'ar_m1_l1',
  });
  assert.equal(arUnit1.status, 'available');
  if (arUnit1.status === 'available') {
    assert.equal(arUnit1.book.bookId, '2am_arabic');
    assert.equal(arUnit1.page.pageNumber, 11);
  }

  const math5apFractions = resolveTextbookForHelpRequest({
    gradeLevel: 'السنة الخامسة ابتدائي',
    subjectId: '5ap_math',
    lessonId: '5ap_math_l3',
  });
  assert.equal(math5apFractions.status, 'available');
  if (math5apFractions.status === 'available') {
    assert.equal(math5apFractions.book.bookId, '5ap_math');
    assert.equal(math5apFractions.page.pageNumber, 41);
  }
});

test('returns unavailable message without fabricating pages for unverified books or grades', () => {
  const unverifiedSubjects = [
    { gradeLevel: 'السنة الثانية متوسط', subjectId: 'islamic', lessonId: 'is_l1' },
    { gradeLevel: 'السنة الثانية متوسط', subjectId: 'english', lessonId: 'en_s1' },
    { gradeLevel: 'السنة الأولى متوسط', subjectId: '1am_math', lessonId: '1am_math_l1' },
    { gradeLevel: 'السنة الثالثة ثانوي', subjectId: '3as_math', lessonId: '3as_math_l1' },
  ];

  for (const input of unverifiedSubjects) {
    const res = resolveTextbookForHelpRequest(input);
    assert.equal(res.status, 'unavailable');
    if (res.status === 'unavailable') {
      assert.equal(res.message, UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE);
    }
  }
});

test('never returns another grade book when prefixed subjectId differs from 2AM', () => {
  const res = resolveTextbookForHelpRequest({
    gradeLevel: 'السنة الثالثة متوسط',
    subjectId: '3am_math',
    lessonId: '3am_math_l1',
  });
  assert.equal(res.status, 'unavailable');
});

test('supports all 3 education stages and all 12 Algerian grade levels in catalog', () => {
  assert.equal(EDUCATION_STAGES.length, 3);
  assert.equal(ALL_GRADE_OPTIONS.length, 12);
  assert.equal(getGradeOptionsForStage('primary').length, 5);
  assert.equal(getGradeOptionsForStage('middle').length, 4);
  assert.equal(getGradeOptionsForStage('secondary').length, 3);

  for (const opt of ALL_GRADE_OPTIONS) {
    const subjects = getDefaultSubjectsForGrade(opt.gradeLevel);
    assert.ok(subjects.length > 0, `Expected subjects for ${opt.gradeLevel}`);
    assert.ok(
      subjects.every((s) => s.lessons.length > 0),
      `Expected non-empty lessons for ${opt.gradeLevel}`,
    );
  }
});
