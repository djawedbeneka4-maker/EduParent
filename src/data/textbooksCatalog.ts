import { findGradeOption, type EducationStageId, type GradeLevelCode } from '../utils/curriculumCatalog';

export const UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE = 'صفحة الدرس غير متوفرة حالياً';

export interface TextbookBookEntry {
  bookId: string;
  gradeCode: GradeLevelCode;
  gradeLevel: string;
  stageId: EducationStageId;
  subjectSlug: string;
  title: string;
  publisher: string;
  editionLabel: string;
  pdfUrl: string;
  sourcePageUrl: string;
  totalPages: number;
  verified: boolean;
}

export interface LessonTextbookPageRef {
  bookId: string;
  lessonId: string;
  pageNumber: number;
  startPage: number;
  endPage: number;
  printedPageLabel: string;
  sectionTitle: string;
  verified: true;
}

export type TextbookResolutionResult =
  | {
      status: 'available';
      book: TextbookBookEntry;
      page: LessonTextbookPageRef;
      proxyPdfUrl: string;
    }
  | {
      status: 'unavailable';
      message: typeof UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE;
      reason: 'no_book_for_subject' | 'no_verified_page_for_lesson';
      book?: TextbookBookEntry;
    };

/**
 * سجل الكتب المدرسية الجزائرية الرسمية المتوفرة بصيغة PDF.
 * ملاحظة: يمكن إضافة كتب جديدة لجميع الأطوار والسنوات هنا مع ربط الصفحات الموثقة فقط دون تعديل واجهة المستخدم.
 */
export const TEXTBOOK_BOOKS: readonly TextbookBookEntry[] = [
  {
    bookId: '2am_math',
    gradeCode: '2am',
    gradeLevel: 'السنة الثانية متوسط',
    stageId: 'middle',
    subjectSlug: 'math',
    title: 'الرياضيات — السنة الثانية متوسط',
    publisher: 'الديوان الوطني للمطبوعات المدرسية (ONPS)',
    editionLabel: 'الطبعة الرسمية — الجيل الثاني',
    pdfUrl: 'https://eddirasa.com/wp-content/uploads/2017/09/book-maths-2am-2g-pdf.pdf',
    sourcePageUrl: 'https://eddirasa.com/ens-moyen/second-year/books-2am/',
    totalPages: 191,
    verified: true,
  },
  {
    bookId: '2am_arabic',
    gradeCode: '2am',
    gradeLevel: 'السنة الثانية متوسط',
    stageId: 'middle',
    subjectSlug: 'arabic',
    title: 'اللغة العربية — السنة الثانية متوسط',
    publisher: 'الديوان الوطني للمطبوعات المدرسية (ONPS)',
    editionLabel: 'الطبعة الرسمية — الجيل الثاني',
    pdfUrl: 'https://eddirasa.com/wp-content/uploads/2017/10/book-arabic-2am-2g-pdf.pdf',
    sourcePageUrl: 'https://eddirasa.com/ens-moyen/second-year/books-2am/',
    totalPages: 176,
    verified: true,
  },
  {
    bookId: '5ap_math',
    gradeCode: '5ap',
    gradeLevel: 'السنة الخامسة ابتدائي',
    stageId: 'primary',
    subjectSlug: 'math',
    title: 'الرياضيات — السنة الخامسة ابتدائي',
    publisher: 'الديوان الوطني للمطبوعات المدرسية (ONPS)',
    editionLabel: 'الطبعة الرسمية — الجيل الثاني',
    pdfUrl:
      'https://eddirasa.com/wp-content/uploads/2015/02/كتاب-الرياضيات-للسنة-الخامسة-إبتدائي-الجيل-الثاني.pdf',
    sourcePageUrl: 'https://eddirasa.com/',
    totalPages: 113,
    verified: true,
  },
];

/**
 * خريطة أرقام الصفحات الموثقة حرفياً من فهارس وصفحات الكتب الرسمية أعلاه.
 * ممنوع تماماً إضافة أرقام صفحات تخمينية أو غير مطابقة للكتاب الفعلي.
 */
export const VERIFIED_LESSON_PAGES: readonly LessonTextbookPageRef[] = [
  // =========================================================================
  // السنة الثانية متوسط — الرياضيات (2am_math)
  // تم التحقق بصرياً من كل مقطع على حدة ومن إزاحة الترقيم في ملف PDF
  // =========================================================================
  {
    bookId: '2am_math',
    lessonId: 'math_l1',
    pageNumber: 3,
    startPage: 3,
    endPage: 18,
    printedPageLabel: '6',
    sectionTitle: 'المقطع 1: العمليات على الأعداد الطبيعية والأعداد العشرية',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l2',
    pageNumber: 19,
    startPage: 19,
    endPage: 34,
    printedPageLabel: '22',
    sectionTitle: 'المقطع 2: الكسور والعمليات عليها',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l3',
    pageNumber: 39,
    startPage: 35,
    endPage: 50,
    printedPageLabel: '42',
    sectionTitle: 'المقطع 3: الأعداد النسبية (معارف 1 وطرائق ومعارف 2)',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l4',
    pageNumber: 51,
    startPage: 51,
    endPage: 66,
    printedPageLabel: '54',
    sectionTitle: 'المقطع 4: مفهوم معادلة',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l5',
    pageNumber: 67,
    startPage: 67,
    endPage: 82,
    printedPageLabel: '70',
    sectionTitle: 'المقطع 5: التناسبية',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l6',
    pageNumber: 83,
    startPage: 83,
    endPage: 98,
    printedPageLabel: '86',
    sectionTitle: 'المقطع 6: تنظيم معطيات',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l7',
    pageNumber: 99,
    startPage: 99,
    endPage: 114,
    printedPageLabel: '102',
    sectionTitle: 'المقطع 7: إنشاء أشكال هندسية بسيطة',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l8',
    pageNumber: 115,
    startPage: 115,
    endPage: 130,
    printedPageLabel: '118',
    sectionTitle: 'المقطع 8: التناظر المركزي',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l9',
    pageNumber: 131,
    startPage: 131,
    endPage: 145,
    printedPageLabel: '134',
    sectionTitle: 'المقطع 9: الزوايا والتوازي',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l10',
    pageNumber: 146,
    startPage: 146,
    endPage: 161,
    printedPageLabel: '150',
    sectionTitle: 'المقطع 10: المثلثات والدائرة',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l11',
    pageNumber: 162,
    startPage: 162,
    endPage: 177,
    printedPageLabel: '166',
    sectionTitle: 'المقطع 11: متوازي الأضلاع',
    verified: true,
  },
  {
    bookId: '2am_math',
    lessonId: 'math_l12',
    pageNumber: 178,
    startPage: 178,
    endPage: 191,
    printedPageLabel: '182',
    sectionTitle: 'المقطع 12: الموشور القائم وأسطوانة الدوران',
    verified: true,
  },

  // =========================================================================
  // السنة الثانية متوسط — اللغة العربية (2am_arabic)
  // موثق مباشرة من فهرس الكتاب الرسمي (ص 6-7)؛ رقم صفحة PDF يطابق رقم الكتاب
  // =========================================================================
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m1_l1',
    pageNumber: 11,
    startPage: 9,
    endPage: 28,
    printedPageLabel: '11',
    sectionTitle: 'المقطع 1: الحياة العائلية — فهم المنطوق والمكتوب',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m1_l2',
    pageNumber: 13,
    startPage: 13,
    endPage: 24,
    printedPageLabel: '13',
    sectionTitle: 'المقطع 1: الحياة العائلية — قواعد اللغة',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m1_l3',
    pageNumber: 15,
    startPage: 15,
    endPage: 25,
    printedPageLabel: '15',
    sectionTitle: 'المقطع 1: الحياة العائلية — التعبير الكتابي',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m1_l4',
    pageNumber: 26,
    startPage: 26,
    endPage: 28,
    printedPageLabel: '26',
    sectionTitle: 'المقطع 1: الحياة العائلية — الإدماج',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m2_l1',
    pageNumber: 31,
    startPage: 29,
    endPage: 48,
    printedPageLabel: '31',
    sectionTitle: 'المقطع 2: حب الوطن — فهم المنطوق والمكتوب',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m2_l2',
    pageNumber: 33,
    startPage: 33,
    endPage: 44,
    printedPageLabel: '33',
    sectionTitle: 'المقطع 2: حب الوطن — قواعد اللغة',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m2_l3',
    pageNumber: 35,
    startPage: 35,
    endPage: 45,
    printedPageLabel: '35',
    sectionTitle: 'المقطع 2: حب الوطن — التعبير الكتابي',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m2_l4',
    pageNumber: 46,
    startPage: 46,
    endPage: 48,
    printedPageLabel: '46',
    sectionTitle: 'المقطع 2: حب الوطن — الإدماج',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m3_l1',
    pageNumber: 51,
    startPage: 49,
    endPage: 68,
    printedPageLabel: '51',
    sectionTitle: 'المقطع 3: عظماء الإنسانية — فهم المنطوق والمكتوب',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m3_l2',
    pageNumber: 53,
    startPage: 53,
    endPage: 64,
    printedPageLabel: '53',
    sectionTitle: 'المقطع 3: عظماء الإنسانية — قواعد اللغة',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m3_l3',
    pageNumber: 55,
    startPage: 55,
    endPage: 65,
    printedPageLabel: '55',
    sectionTitle: 'المقطع 3: عظماء الإنسانية — التعبير الكتابي',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m3_l4',
    pageNumber: 66,
    startPage: 66,
    endPage: 68,
    printedPageLabel: '66',
    sectionTitle: 'المقطع 3: عظماء الإنسانية — الإدماج',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m4_l1',
    pageNumber: 71,
    startPage: 69,
    endPage: 88,
    printedPageLabel: '71',
    sectionTitle: 'المقطع 4: الأخلاق والمجتمع — فهم المنطوق والمكتوب',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m4_l2',
    pageNumber: 73,
    startPage: 73,
    endPage: 84,
    printedPageLabel: '73',
    sectionTitle: 'المقطع 4: الأخلاق والمجتمع — قواعد اللغة',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m4_l3',
    pageNumber: 75,
    startPage: 75,
    endPage: 85,
    printedPageLabel: '75',
    sectionTitle: 'المقطع 4: الأخلاق والمجتمع — التعبير الكتابي',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m4_l4',
    pageNumber: 86,
    startPage: 86,
    endPage: 88,
    printedPageLabel: '86',
    sectionTitle: 'المقطع 4: الأخلاق والمجتمع — الإدماج',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m5_l1',
    pageNumber: 91,
    startPage: 89,
    endPage: 108,
    printedPageLabel: '91',
    sectionTitle: 'المقطع 5: العلم والاكتشافات العلمية — فهم المنطوق والمكتوب',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m5_l2',
    pageNumber: 93,
    startPage: 93,
    endPage: 104,
    printedPageLabel: '93',
    sectionTitle: 'المقطع 5: العلم والاكتشافات العلمية — قواعد اللغة',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m5_l3',
    pageNumber: 95,
    startPage: 95,
    endPage: 105,
    printedPageLabel: '95',
    sectionTitle: 'المقطع 5: العلم والاكتشافات العلمية — التعبير الكتابي',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m5_l4',
    pageNumber: 106,
    startPage: 106,
    endPage: 108,
    printedPageLabel: '106',
    sectionTitle: 'المقطع 5: العلم والاكتشافات العلمية — الإدماج',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m6_l1',
    pageNumber: 111,
    startPage: 109,
    endPage: 128,
    printedPageLabel: '111',
    sectionTitle: 'المقطع 6: الأعياد — فهم المنطوق والمكتوب',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m6_l2',
    pageNumber: 113,
    startPage: 113,
    endPage: 124,
    printedPageLabel: '113',
    sectionTitle: 'المقطع 6: الأعياد — قواعد اللغة',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m6_l3',
    pageNumber: 115,
    startPage: 115,
    endPage: 125,
    printedPageLabel: '115',
    sectionTitle: 'المقطع 6: الأعياد — التعبير الكتابي',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m6_l4',
    pageNumber: 126,
    startPage: 126,
    endPage: 128,
    printedPageLabel: '126',
    sectionTitle: 'المقطع 6: الأعياد — الإدماج',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m7_l1',
    pageNumber: 131,
    startPage: 129,
    endPage: 148,
    printedPageLabel: '131',
    sectionTitle: 'المقطع 7: الطبيعة — فهم المنطوق والمكتوب',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m7_l2',
    pageNumber: 133,
    startPage: 133,
    endPage: 144,
    printedPageLabel: '133',
    sectionTitle: 'المقطع 7: الطبيعة — قواعد اللغة',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m7_l3',
    pageNumber: 135,
    startPage: 135,
    endPage: 145,
    printedPageLabel: '135',
    sectionTitle: 'المقطع 7: الطبيعة — التعبير الكتابي',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m7_l4',
    pageNumber: 146,
    startPage: 146,
    endPage: 148,
    printedPageLabel: '146',
    sectionTitle: 'المقطع 7: الطبيعة — الإدماج',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m8_l1',
    pageNumber: 151,
    startPage: 149,
    endPage: 168,
    printedPageLabel: '151',
    sectionTitle: 'المقطع 8: الصحة والرياضة — فهم المنطوق والمكتوب',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m8_l2',
    pageNumber: 153,
    startPage: 153,
    endPage: 164,
    printedPageLabel: '153',
    sectionTitle: 'المقطع 8: الصحة والرياضة — قواعد اللغة',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m8_l3',
    pageNumber: 155,
    startPage: 155,
    endPage: 165,
    printedPageLabel: '155',
    sectionTitle: 'المقطع 8: الصحة والرياضة — التعبير الكتابي',
    verified: true,
  },
  {
    bookId: '2am_arabic',
    lessonId: 'ar_m8_l4',
    pageNumber: 166,
    startPage: 166,
    endPage: 168,
    printedPageLabel: '166',
    sectionTitle: 'المقطع 8: الصحة والرياضة — الإدماج',
    verified: true,
  },

  // =========================================================================
  // السنة الخامسة ابتدائي — الرياضيات (5ap_math)
  // موثق بصرياً من فهرس الكتاب الرسمي (ص 4-8)؛ ترقيم PDF يطابق ترقيم الكتاب
  // =========================================================================
  {
    bookId: '5ap_math',
    lessonId: '5ap_math_l1',
    pageNumber: 12,
    startPage: 12,
    endPage: 28,
    printedPageLabel: '12',
    sectionTitle: 'الأعداد إلى 999 999 وما فوقها',
    verified: true,
  },
  {
    bookId: '5ap_math',
    lessonId: '5ap_math_l2',
    pageNumber: 14,
    startPage: 14,
    endPage: 25,
    printedPageLabel: '14',
    sectionTitle: 'جمع وطرح وضرب أعداد طبيعية',
    verified: true,
  },
  {
    bookId: '5ap_math',
    lessonId: '5ap_math_l3',
    pageNumber: 41,
    startPage: 41,
    endPage: 44,
    printedPageLabel: '41',
    sectionTitle: 'الكسور والأعداد العشرية والتناسبية',
    verified: true,
  },
  {
    bookId: '5ap_math',
    lessonId: '5ap_math_l4',
    pageNumber: 50,
    startPage: 50,
    endPage: 57,
    printedPageLabel: '50',
    sectionTitle: 'التناظر والأشكال الهندسية المألوفة',
    verified: true,
  },
  {
    bookId: '5ap_math',
    lessonId: '5ap_math_l5',
    pageNumber: 45,
    startPage: 45,
    endPage: 47,
    printedPageLabel: '45',
    sectionTitle: 'محيط المربع والمستطيل والقياس',
    verified: true,
  },
];

const BOOKS_BY_ID = new Map<string, TextbookBookEntry>(
  TEXTBOOK_BOOKS.map((book) => [book.bookId, book]),
);

const PAGES_BY_BOOK_AND_LESSON = new Map<string, LessonTextbookPageRef>(
  VERIFIED_LESSON_PAGES.map((page) => [`${page.bookId}::${page.lessonId}`, page]),
);

export function getTextbookBookById(bookId: string): TextbookBookEntry | null {
  if (!bookId) return null;
  return BOOKS_BY_ID.get(bookId.trim()) ?? null;
}

export function getTextbookProxyUrl(bookId: string): string {
  return `/api/textbook-pdf?bookId=${encodeURIComponent(bookId)}`;
}

function inferGradeAndSlug(params: { gradeLevel?: string; subjectId: string }): {
  gradeCode: GradeLevelCode;
  subjectSlug: string;
} {
  const prefixMatch = /^([1-5]ap|[1-4]am|[1-3]as)_(.+)$/.exec(params.subjectId.trim());
  if (prefixMatch) {
    const inferredGrade = findGradeOption(prefixMatch[1]);
    return {
      gradeCode: params.gradeLevel ? findGradeOption(params.gradeLevel).code : inferredGrade.code,
      subjectSlug: prefixMatch[2],
    };
  }
  const explicitGrade = findGradeOption(params.gradeLevel);
  return {
    gradeCode: explicitGrade.code,
    subjectSlug: params.subjectId.trim(),
  };
}

/**
 * حلّال صفحة الدرس من الكتاب المدرسي الرسمي:
 * يربط الطور <- السنة الدراسية <- المادة <- الدرس <- الكتاب <- الصفحة الموثقة بدقة.
 * لا يخترع أي أرقام صفحات أو كتب سنوات أخرى إطلاقاً.
 */
export function resolveTextbookForHelpRequest(params: {
  gradeLevel?: string;
  subjectId: string;
  lessonId: string;
  lessonTitle?: string;
}): TextbookResolutionResult {
  const { gradeCode, subjectSlug } = inferGradeAndSlug({
    gradeLevel: params.gradeLevel,
    subjectId: params.subjectId,
  });

  const book = TEXTBOOK_BOOKS.find(
    (entry) =>
      entry.verified && entry.gradeCode === gradeCode && entry.subjectSlug === subjectSlug,
  );

  if (!book) {
    return {
      status: 'unavailable',
      message: UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE,
      reason: 'no_book_for_subject',
    };
  }

  let page = PAGES_BY_BOOK_AND_LESSON.get(`${book.bookId}::${params.lessonId.trim()}`);

  // دعم التطابق إذا أُرسلت المادة بمعرف غير مسبوق أو بمطابقة الاسم في حال اختلاف المعرف القديم
  if (!page && params.lessonTitle) {
    const normalizedTitle = params.lessonTitle.trim();
    page = VERIFIED_LESSON_PAGES.find(
      (candidate) =>
        candidate.bookId === book.bookId &&
        (normalizedTitle.includes(candidate.sectionTitle) ||
          candidate.sectionTitle.includes(normalizedTitle)),
    );
  }

  if (!page || page.pageNumber < 1 || page.pageNumber > book.totalPages) {
    return {
      status: 'unavailable',
      message: UNAVAILABLE_TEXTBOOK_PAGE_MESSAGE,
      reason: 'no_verified_page_for_lesson',
      book,
    };
  }

  return {
    status: 'available',
    book,
    page,
    proxyPdfUrl: getTextbookProxyUrl(book.bookId),
  };
}
