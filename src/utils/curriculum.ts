export type SubjectIconKey =
  | 'math'
  | 'science'
  | 'arabic'
  | 'english'
  | 'french'
  | 'physics'
  | 'islamic'
  | 'civic'
  | 'history'
  | 'geography'
  | 'informatics'
  | 'philosophy';

export const ALGERIA_2AM_GRADE_LEVEL = 'السنة الثانية متوسط';

export type LessonComprehensionStatus = 'unset' | 'understood' | 'needs_help';

export type CurriculumVerificationStatus = 'verified' | 'partial' | 'unverified';

export interface LessonItem {
  lessonId: string;
  order: number;
  numberLabel: string;
  title: string;
  unitTitle?: string;
}

export interface SubjectItem {
  subjectId: string;
  title: string;
  iconKey: SubjectIconKey;
  gradeLevel?: string;
  order: number;
  lessonCount: number;
  lessons: LessonItem[];
  sourceName?: string;
  sourceUrl?: string;
  sourceYear?: string;
  verificationStatus?: CurriculumVerificationStatus;
  curriculumVersion?: number;
}

export const ISSUE_LIMITS = {
  EXERCISE_TITLE_MAX: 160,
  EXERCISE_NUMBER_MAX: 32,
  STUDENT_NOTE_MAX: 600,
} as const;

export const DEFAULT_EMPTY_STUDENT_NOTE = 'لم يضف التلميذ تفاصيل إضافية';

export interface LessonIssueDetailsInput {
  isExercise?: boolean;
  exerciseTitle?: string;
  exerciseNumber?: string;
  studentNote?: string;
}

export interface SanitizedLessonIssueDetails {
  isExercise: boolean;
  exerciseTitle: string;
  exerciseNumber: string;
  studentNote: string;
}

export interface LessonProgressRecord {
  progressId: string;
  studentUid: string;
  subjectId: string;
  subjectTitle: string;
  unitTitle?: string;
  lessonId: string;
  lessonTitle: string;
  reviewed: boolean;
  status?: LessonComprehensionStatus;
  exerciseTitle?: string;
  exerciseNumber?: string;
  studentNote?: string;
  issueReportedAtMs?: number;
  updatedAtMs: number;
}

export const INITIAL_MATH_COMPLETED_IDS = ['math_l1', 'math_l2'] as const;

export const VALID_SUBJECT_ICON_KEYS: readonly SubjectIconKey[] = [
  'math',
  'science',
  'arabic',
  'english',
  'french',
  'physics',
  'islamic',
  'civic',
  'history',
  'geography',
  'informatics',
  'philosophy',
];

const VERIFIED_2AM_SOURCE = {
  sourceName: 'الكتب المدرسية الرسمية ومناهج الجيل الثاني — الديوان الوطني للمطبوعات المدرسية',
  sourceUrl: 'https://www.education.gov.dz',
  sourceYear: '2024-2025',
  verificationStatus: 'verified' as CurriculumVerificationStatus,
  curriculumVersion: 2,
};

export const DEFAULT_CURRICULUM_SUBJECTS: SubjectItem[] = [
  {
    subjectId: 'math',
    title: 'الرياضيات',
    iconKey: 'math',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 1,
    lessonCount: 12,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'math_l1',
        order: 1,
        unitTitle: 'أنشطة عددية',
        numberLabel: 'المقطع 1',
        title: 'العمليات على الأعداد الطبيعية والأعداد العشرية',
      },
      {
        lessonId: 'math_l2',
        order: 2,
        unitTitle: 'أنشطة عددية',
        numberLabel: 'المقطع 2',
        title: 'الكسور والعمليات عليها',
      },
      {
        lessonId: 'math_l3',
        order: 3,
        unitTitle: 'أنشطة عددية',
        numberLabel: 'المقطع 3',
        title: 'الأعداد النسبية',
      },
      {
        lessonId: 'math_l4',
        order: 4,
        unitTitle: 'أنشطة عددية',
        numberLabel: 'المقطع 4',
        title: 'مفهوم معادلة',
      },
      {
        lessonId: 'math_l5',
        order: 5,
        unitTitle: 'الدوال وتنظيم المعطيات',
        numberLabel: 'المقطع 5',
        title: 'التناسبية',
      },
      {
        lessonId: 'math_l6',
        order: 6,
        unitTitle: 'الدوال وتنظيم المعطيات',
        numberLabel: 'المقطع 6',
        title: 'تنظيم معطيات',
      },
      {
        lessonId: 'math_l7',
        order: 7,
        unitTitle: 'أنشطة هندسية',
        numberLabel: 'المقطع 7',
        title: 'إنشاء أشكال هندسية بسيطة',
      },
      {
        lessonId: 'math_l8',
        order: 8,
        unitTitle: 'أنشطة هندسية',
        numberLabel: 'المقطع 8',
        title: 'التناظر المركزي',
      },
      {
        lessonId: 'math_l9',
        order: 9,
        unitTitle: 'أنشطة هندسية',
        numberLabel: 'المقطع 9',
        title: 'الزوايا والتوازي',
      },
      {
        lessonId: 'math_l10',
        order: 10,
        unitTitle: 'أنشطة هندسية',
        numberLabel: 'المقطع 10',
        title: 'المثلثات والدائرة',
      },
      {
        lessonId: 'math_l11',
        order: 11,
        unitTitle: 'أنشطة هندسية',
        numberLabel: 'المقطع 11',
        title: 'متوازي الأضلاع',
      },
      {
        lessonId: 'math_l12',
        order: 12,
        unitTitle: 'أنشطة هندسية',
        numberLabel: 'المقطع 12',
        title: 'الموشور القائم وأسطوانة الدوران',
      },
    ],
  },
  {
    subjectId: 'arabic',
    title: 'اللغة العربية',
    iconKey: 'arabic',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 2,
    lessonCount: 32,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'ar_m1_l1',
        order: 1,
        unitTitle: 'المقطع 1: الحياة العائلية',
        numberLabel: 'فهم المنطوق والمكتوب',
        title: 'عائلة «عيني»، رعاية الجدة، وجبة بلا خبز، سهرة عائلية، هدية لأمي، في سبيل العائلات',
      },
      {
        lessonId: 'ar_m1_l2',
        order: 2,
        unitTitle: 'المقطع 1: الحياة العائلية',
        numberLabel: 'قواعد اللغة',
        title: 'المقصور والمنقوص، حروف العطف، الفعل المعتل وأنواعه',
      },
      {
        lessonId: 'ar_m1_l3',
        order: 3,
        unitTitle: 'المقطع 1: الحياة العائلية',
        numberLabel: 'التعبير الكتابي',
        title: 'عناصر التواصل، تقنية تدوين رؤوس الأقلام، منهجية تصميم موضوع',
      },
      {
        lessonId: 'ar_m1_l4',
        order: 4,
        unitTitle: 'المقطع 1: الحياة العائلية',
        numberLabel: 'الإدماج',
        title: 'ذكريات جدتي، حوار في أسرة',
      },
      {
        lessonId: 'ar_m2_l1',
        order: 5,
        unitTitle: 'المقطع 2: حب الوطن',
        numberLabel: 'فهم المنطوق والمكتوب',
        title: 'المطاردة، من أجل حياة أفضل، درس في الوطنية، أرض الوطن، تحية العلم الوطني، الوطن الحبيب',
      },
      {
        lessonId: 'ar_m2_l2',
        order: 6,
        unitTitle: 'المقطع 2: حب الوطن',
        numberLabel: 'قواعد اللغة',
        title: 'اسما الزمان والمكان، حروف القَسم، إسناد الفعل المثال إلى الضمائر',
      },
      {
        lessonId: 'ar_m2_l3',
        order: 7,
        unitTitle: 'المقطع 2: حب الوطن',
        numberLabel: 'التعبير الكتابي',
        title: 'بناء فقرة، الروابط النصية، التوجيه',
      },
      {
        lessonId: 'ar_m2_l4',
        order: 8,
        unitTitle: 'المقطع 2: حب الوطن',
        numberLabel: 'الإدماج',
        title: 'مسرحية البشير، الوطن والوطنية',
      },
      {
        lessonId: 'ar_m3_l1',
        order: 9,
        unitTitle: 'المقطع 3: عظماء الإنسانية',
        numberLabel: 'فهم المنطوق والمكتوب',
        title: 'لالا فاطمة نسومر، الأسير المهيب، صنع السلام، يا جميلة!، إنسانية الأمير، غاندي: الرجل العظيم',
      },
      {
        lessonId: 'ar_m3_l2',
        order: 10,
        unitTitle: 'المقطع 3: عظماء الإنسانية',
        numberLabel: 'قواعد اللغة',
        title: 'الاسم الممدود، نصب الفعل المضارع، حروف الاستفهام',
      },
      {
        lessonId: 'ar_m3_l3',
        order: 11,
        unitTitle: 'المقطع 3: عظماء الإنسانية',
        numberLabel: 'التعبير الكتابي',
        title: 'الحوار، روابط النص الحواري، التواصل في وضعية الحوار',
      },
      {
        lessonId: 'ar_m3_l4',
        order: 12,
        unitTitle: 'المقطع 3: عظماء الإنسانية',
        numberLabel: 'الإدماج',
        title: 'المربي الرحيم، سليم الفطرة',
      },
      {
        lessonId: 'ar_m4_l1',
        order: 13,
        unitTitle: 'المقطع 4: الأخلاق والمجتمع',
        numberLabel: 'فهم المنطوق والمكتوب',
        title: 'المروءة، إيثار امرأة عربية، أسفي على الأخلاق، وصية أب، فضائل الأخلاق، أخلاق صديق',
      },
      {
        lessonId: 'ar_m4_l2',
        order: 14,
        unitTitle: 'المقطع 4: الأخلاق والمجتمع',
        numberLabel: 'قواعد اللغة',
        title: 'الجامد والمشتق، إسناد الفعل الأجوف إلى الضمائر، حروف النفي',
      },
      {
        lessonId: 'ar_m4_l3',
        order: 15,
        unitTitle: 'المقطع 4: الأخلاق والمجتمع',
        numberLabel: 'التعبير الكتابي',
        title: 'عناصر التوجيه، روابط النص التوجيهي، التواصل في وضعية التوجيه',
      },
      {
        lessonId: 'ar_m4_l4',
        order: 16,
        unitTitle: 'المقطع 4: الأخلاق والمجتمع',
        numberLabel: 'الإدماج',
        title: 'خلق الحلم، التربية بالقدوة الحسنة',
      },
      {
        lessonId: 'ar_m5_l1',
        order: 17,
        unitTitle: 'المقطع 5: العلم والاكتشافات العلمية',
        numberLabel: 'فهم المنطوق والمكتوب',
        title: 'سبيل النجاح، يجب أن نتعلم، دليل استعمال لوحة رقمية، فضل العلم، الطب أمنيتي، الضوء العجيب',
      },
      {
        lessonId: 'ar_m5_l2',
        order: 18,
        unitTitle: 'المقطع 5: العلم والاكتشافات العلمية',
        numberLabel: 'قواعد اللغة',
        title: 'إسناد الفعل الناقص إلى الضمائر، جزم الفعل المضارع، الأفعال الخمسة',
      },
      {
        lessonId: 'ar_m5_l3',
        order: 19,
        unitTitle: 'المقطع 5: العلم والاكتشافات العلمية',
        numberLabel: 'التعبير الكتابي',
        title: 'آداب الحوار، دليل الاستعمال (1)، دليل الاستعمال (2)',
      },
      {
        lessonId: 'ar_m5_l4',
        order: 20,
        unitTitle: 'المقطع 5: العلم والاكتشافات العلمية',
        numberLabel: 'الإدماج',
        title: 'عبقري الرياضيات، الحساب الهوائي',
      },
      {
        lessonId: 'ar_m6_l1',
        order: 21,
        unitTitle: 'المقطع 6: الأعياد',
        numberLabel: 'فهم المنطوق والمكتوب',
        title: 'صباح العيد، ليلة الاحتفال، عيد الأم، يوم المرحمة، نشيد العيد، خاتم العيد',
      },
      {
        lessonId: 'ar_m6_l2',
        order: 22,
        unitTitle: 'المقطع 6: الأعياد',
        numberLabel: 'قواعد اللغة',
        title: 'أحرف التنبيه وأحرف الزيادة، الفعل المجرد، أحرف الجواب',
      },
      {
        lessonId: 'ar_m6_l3',
        order: 23,
        unitTitle: 'المقطع 6: الأعياد',
        numberLabel: 'التعبير الكتابي',
        title: 'الحوار الداخلي، الحوار الثنائي، الحوار متعدد الأطراف',
      },
      {
        lessonId: 'ar_m6_l4',
        order: 24,
        unitTitle: 'المقطع 6: الأعياد',
        numberLabel: 'الإدماج',
        title: 'اجتلاء العيد، عيد العمال',
      },
      {
        lessonId: 'ar_m7_l1',
        order: 25,
        unitTitle: 'المقطع 7: الطبيعة',
        numberLabel: 'فهم المنطوق والمكتوب',
        title: 'حقل تغزرات، الاستنبات، ما أجمل الحياة!، يوم الربيع، غصن ورد، مناجاة البحر',
      },
      {
        lessonId: 'ar_m7_l2',
        order: 26,
        unitTitle: 'المقطع 7: الطبيعة',
        numberLabel: 'قواعد اللغة',
        title: 'الأفعال المتعدية إلى مفعولين، الفعل المزيد وأوزانه، أحرف المفاجأة والتفسير والاستقبال',
      },
      {
        lessonId: 'ar_m7_l3',
        order: 27,
        unitTitle: 'المقطع 7: الطبيعة',
        numberLabel: 'التعبير الكتابي',
        title: 'بناء فقرة توجيهية (1)، بناء فقرة توجيهية (2)، الموازنة بين الحوار والتوجيه',
      },
      {
        lessonId: 'ar_m7_l4',
        order: 28,
        unitTitle: 'المقطع 7: الطبيعة',
        numberLabel: 'الإدماج',
        title: 'بجاية الناصرية، الطبيعة كتاب',
      },
      {
        lessonId: 'ar_m8_l1',
        order: 29,
        unitTitle: 'المقطع 8: الصحة والرياضة',
        numberLabel: 'فهم المنطوق والمكتوب',
        title: 'الصحة، نأكل لنعيش، مارس الرياضة تكتشف نفسك، نظام الغذاء، صحة أطفالنا والعادات الخاطئة، الرياضة راحة',
      },
      {
        lessonId: 'ar_m8_l2',
        order: 30,
        unitTitle: 'المقطع 8: الصحة والرياضة',
        numberLabel: 'قواعد اللغة',
        title: 'أفعل التفضيل، الأحرف المصدرية، أحرف الاستفتاح والتمني',
      },
      {
        lessonId: 'ar_m8_l3',
        order: 31,
        unitTitle: 'المقطع 8: الصحة والرياضة',
        numberLabel: 'التعبير الكتابي',
        title: 'روابط المقدمة والختام، استعمال نشرة الدواء، تنوع الأنماط',
      },
      {
        lessonId: 'ar_m8_l4',
        order: 32,
        unitTitle: 'المقطع 8: الصحة والرياضة',
        numberLabel: 'الإدماج',
        title: 'الخلية العجيبة، الحياة نظام',
      },
    ],
  },
  {
    subjectId: 'physics',
    title: 'العلوم الفيزيائية والتكنولوجيا',
    iconKey: 'physics',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 3,
    lessonCount: 10,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'ph_l1',
        order: 1,
        unitTitle: 'المادة وتحولاتها',
        numberLabel: 'الدرس 1',
        title: 'التحول الفيزيائي والتحول الكيميائي',
      },
      {
        lessonId: 'ph_l2',
        order: 2,
        unitTitle: 'المادة وتحولاتها',
        numberLabel: 'الدرس 2',
        title: 'انحفاظ الكتلة',
      },
      {
        lessonId: 'ph_l3',
        order: 3,
        unitTitle: 'المادة وتحولاتها',
        numberLabel: 'الدرس 3',
        title: 'تفسير التحول الكيميائي',
      },
      {
        lessonId: 'ph_l4',
        order: 4,
        unitTitle: 'المادة وتحولاتها',
        numberLabel: 'الدرس 4',
        title: 'الرموز الكيميائية',
      },
      {
        lessonId: 'ph_l5',
        order: 5,
        unitTitle: 'الظواهر الميكانيكية',
        numberLabel: 'الدرس 5',
        title: 'الحركة والسكون',
      },
      {
        lessonId: 'ph_l6',
        order: 6,
        unitTitle: 'الظواهر الميكانيكية',
        numberLabel: 'الدرس 6',
        title: 'حركة نقطة مادية وحركة نقاط من جسم صلب',
      },
      {
        lessonId: 'ph_l7',
        order: 7,
        unitTitle: 'الظواهر الميكانيكية',
        numberLabel: 'الدرس 7',
        title: 'سرعة المتحرك',
      },
      {
        lessonId: 'ph_l8',
        order: 8,
        unitTitle: 'الظواهر الميكانيكية',
        numberLabel: 'الدرس 8',
        title: 'نقل الحركة',
      },
      {
        lessonId: 'ph_l9',
        order: 9,
        unitTitle: 'الظواهر الكهربائية والمغناطيسية',
        numberLabel: 'الدرس 9',
        title: 'المغانط والحقل المغناطيسي',
      },
      {
        lessonId: 'ph_l10',
        order: 10,
        unitTitle: 'الظواهر الكهربائية والمغناطيسية',
        numberLabel: 'الدرس 10',
        title: 'الحقل المغناطيسي والتيار الكهربائي',
      },
    ],
  },
  {
    subjectId: 'science',
    title: 'علوم الطبيعة والحياة',
    iconKey: 'science',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 4,
    lessonCount: 16,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'sc_l1',
        order: 1,
        unitTitle: 'المقطع 1: الوسط الحي',
        numberLabel: 'الدرس 1',
        title: 'خصائص الوسط الحي',
      },
      {
        lessonId: 'sc_l2',
        order: 2,
        unitTitle: 'المقطع 1: الوسط الحي',
        numberLabel: 'الدرس 2',
        title: 'العلاقات القائمة بين العناصر الحية في الوسط الحي',
      },
      {
        lessonId: 'sc_l3',
        order: 3,
        unitTitle: 'المقطع 1: الوسط الحي',
        numberLabel: 'الدرس 3',
        title: 'تأثير العوامل الفيزيوكيميائية على توزع الكائنات الحية ونشاطها',
      },
      {
        lessonId: 'sc_l4',
        order: 4,
        unitTitle: 'المقطع 1: الوسط الحي',
        numberLabel: 'الدرس 4',
        title: 'النظام البيئي وشروط توازنه',
      },
      {
        lessonId: 'sc_l5',
        order: 5,
        unitTitle: 'المقطع 1: الوسط الحي',
        numberLabel: 'الدرس 5',
        title: 'دور الإنسان في استقرار النظام البيئي',
      },
      {
        lessonId: 'sc_l6',
        order: 6,
        unitTitle: 'المقطع 2: توزع الكائنات الحية في أوساطها',
        numberLabel: 'الدرس 6',
        title: 'مظاهر تكيّف النباتات مع أوساطها',
      },
      {
        lessonId: 'sc_l7',
        order: 7,
        unitTitle: 'المقطع 2: توزع الكائنات الحية في أوساطها',
        numberLabel: 'الدرس 7',
        title: 'تنفّس الحيوانات واحتلال الأوساط',
      },
      {
        lessonId: 'sc_l8',
        order: 8,
        unitTitle: 'المقطع 2: توزع الكائنات الحية في أوساطها',
        numberLabel: 'الدرس 8',
        title: 'تأثير الإنسان على التوزّع الطبيعي للحيوانات',
      },
      {
        lessonId: 'sc_l9',
        order: 9,
        unitTitle: 'المقطع 2: توزع الكائنات الحية في أوساطها',
        numberLabel: 'الدرس 9',
        title: 'العلاقة بين وسط حياة حيوان ونمط تنقله',
      },
      {
        lessonId: 'sc_l10',
        order: 10,
        unitTitle: 'المقطع 3: التكاثر وإعمار الأوساط',
        numberLabel: 'الدرس 10',
        title: 'أنماط التكاثر عند الحيوانات',
      },
      {
        lessonId: 'sc_l11',
        order: 11,
        unitTitle: 'المقطع 3: التكاثر وإعمار الأوساط',
        numberLabel: 'الدرس 11',
        title: 'أنماط التكاثر عند النباتات',
      },
      {
        lessonId: 'sc_l12',
        order: 12,
        unitTitle: 'المقطع 3: التكاثر وإعمار الأوساط',
        numberLabel: 'الدرس 12',
        title: 'تأثير الإنسان على إعمار الأوساط',
      },
      {
        lessonId: 'sc_l13',
        order: 13,
        unitTitle: 'المقطع 4: تصنيف الكائنات الحية',
        numberLabel: 'الدرس 13',
        title: 'مفهوم النوع عند الكائنات الحية',
      },
      {
        lessonId: 'sc_l14',
        order: 14,
        unitTitle: 'المقطع 4: تصنيف الكائنات الحية',
        numberLabel: 'الدرس 14',
        title: 'معايير تصنيف الكائنات الحية',
      },
      {
        lessonId: 'sc_l15',
        order: 15,
        unitTitle: 'المقطع 5: المستحاثات',
        numberLabel: 'الدرس 15',
        title: 'مفهوم المستحاثة وشروط الإستحاثة',
      },
      {
        lessonId: 'sc_l16',
        order: 16,
        unitTitle: 'المقطع 5: المستحاثات',
        numberLabel: 'الدرس 16',
        title: 'مكانة المستحاثات في تصوّر الأوساط القديمة',
      },
    ],
  },
  {
    subjectId: 'islamic',
    title: 'التربية الإسلامية',
    iconKey: 'islamic',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 5,
    lessonCount: 22,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'is_l1',
        order: 1,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 1',
        title: 'سورة التكوير',
      },
      {
        lessonId: 'is_l2',
        order: 2,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 2',
        title: 'التماسك الاجتماعي',
      },
      {
        lessonId: 'is_l3',
        order: 3,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 3',
        title: 'فاعلية المسلم',
      },
      {
        lessonId: 'is_l4',
        order: 4,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 4',
        title: 'الإيمان بالملائكة',
      },
      {
        lessonId: 'is_l5',
        order: 5,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 5',
        title: 'أتعرّف على الزكاة',
      },
      {
        lessonId: 'is_l6',
        order: 6,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 6',
        title: 'نصاب الزكاة ووقتها',
      },
      {
        lessonId: 'is_l7',
        order: 7,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 7',
        title: 'المؤمنون إخوة',
      },
      {
        lessonId: 'is_l8',
        order: 8,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 8',
        title: 'هجرة الصحابة الأوائل إلى الحبشة',
      },
      {
        lessonId: 'is_l9',
        order: 9,
        unitTitle: 'الملف الأول',
        numberLabel: 'الدرس 9',
        title: 'الرسول صلى الله عليه وسلم في مكة قبل الهجرة',
      },
      {
        lessonId: 'is_l10',
        order: 10,
        unitTitle: 'الملف الثاني',
        numberLabel: 'الدرس 10',
        title: 'سورة الانفطار',
      },
      {
        lessonId: 'is_l11',
        order: 11,
        unitTitle: 'الملف الثاني',
        numberLabel: 'الدرس 11',
        title: 'من أنواع الصدقة',
      },
      {
        lessonId: 'is_l12',
        order: 12,
        unitTitle: 'الملف الثاني',
        numberLabel: 'الدرس 12',
        title: 'دعاء الملائكة للمؤمنين',
      },
      {
        lessonId: 'is_l13',
        order: 13,
        unitTitle: 'الملف الثاني',
        numberLabel: 'الدرس 13',
        title: 'مصارف الزكاة',
      },
      {
        lessonId: 'is_l14',
        order: 14,
        unitTitle: 'الملف الثاني',
        numberLabel: 'الدرس 14',
        title: 'الحياء والعفة',
      },
      {
        lessonId: 'is_l15',
        order: 15,
        unitTitle: 'الملف الثاني',
        numberLabel: 'الدرس 15',
        title: 'التعاون',
      },
      {
        lessonId: 'is_l16',
        order: 16,
        unitTitle: 'الملف الثاني',
        numberLabel: 'الدرس 16',
        title: 'الهجرة النبوية إلى المدينة',
      },
      {
        lessonId: 'is_l17',
        order: 17,
        unitTitle: 'الملف الثالث',
        numberLabel: 'الدرس 17',
        title: 'سورة المطففين',
      },
      {
        lessonId: 'is_l18',
        order: 18,
        unitTitle: 'الملف الثالث',
        numberLabel: 'الدرس 18',
        title: 'زكاة الفطر',
      },
      {
        lessonId: 'is_l19',
        order: 19,
        unitTitle: 'الملف الثالث',
        numberLabel: 'الدرس 19',
        title: 'الحكمة من الزكاة وآثارها على الفرد والمجتمع',
      },
      {
        lessonId: 'is_l20',
        order: 20,
        unitTitle: 'الملف الثالث',
        numberLabel: 'الدرس 20',
        title: 'من الآفات الاجتماعية (السرقة، الخمر، المخدرات والتدخين)',
      },
      {
        lessonId: 'is_l21',
        order: 21,
        unitTitle: 'الملف الثالث',
        numberLabel: 'الدرس 21',
        title: 'القدوة والصحبة الحسنة',
      },
      {
        lessonId: 'is_l22',
        order: 22,
        unitTitle: 'الملف الثالث',
        numberLabel: 'الدرس 22',
        title: 'تأسيس المجتمع المسلم في المدينة',
      },
    ],
  },
  {
    subjectId: 'civic',
    title: 'التربية المدنية',
    iconKey: 'civic',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 6,
    lessonCount: 9,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'ci_m1_l1',
        order: 1,
        unitTitle: 'الميدان الأول: الحياة الجماعية',
        numberLabel: 'المركبة 1',
        title: 'الحوار البناء أسلوب حضاري لحل المشكلات',
      },
      {
        lessonId: 'ci_m1_l2',
        order: 2,
        unitTitle: 'الميدان الأول: الحياة الجماعية',
        numberLabel: 'المركبة 2',
        title: 'آليات تنظيم الحوار في المحيط الاجتماعي — الجمعيات',
      },
      {
        lessonId: 'ci_m1_l3',
        order: 3,
        unitTitle: 'الميدان الأول: الحياة الجماعية',
        numberLabel: 'المركبة 3',
        title: 'الانخراط في الجمعيات',
      },
      {
        lessonId: 'ci_m2_l1',
        order: 4,
        unitTitle: 'الميدان الثاني: الحياة المدنية',
        numberLabel: 'المركبة 4',
        title: 'وسائل الإعلام وأهميتها في توعية المواطن',
      },
      {
        lessonId: 'ci_m2_l2',
        order: 5,
        unitTitle: 'الميدان الثاني: الحياة المدنية',
        numberLabel: 'المركبة 5',
        title: 'حرية التعبير واحترام الرأي المخالف',
      },
      {
        lessonId: 'ci_m2_l3',
        order: 6,
        unitTitle: 'الميدان الثاني: الحياة المدنية',
        numberLabel: 'المركبة 6',
        title: 'حرية التعبير واحترام الحياة الخاصة',
      },
      {
        lessonId: 'ci_m3_l1',
        order: 7,
        unitTitle: 'الميدان الثالث: الحياة الديمقراطية ومؤسسات الجمهورية',
        numberLabel: 'المركبة 7',
        title: 'التعريف بالمجالس المنتخبة',
      },
      {
        lessonId: 'ci_m3_l2',
        order: 8,
        unitTitle: 'الميدان الثالث: الحياة الديمقراطية ومؤسسات الجمهورية',
        numberLabel: 'المركبة 8',
        title: 'مهام وصلاحيات المجالس الشعبية المنتخبة',
      },
      {
        lessonId: 'ci_m3_l3',
        order: 9,
        unitTitle: 'الميدان الثالث: الحياة الديمقراطية ومؤسسات الجمهورية',
        numberLabel: 'المركبة 9',
        title: 'مسؤولية المواطن في اختيار أعضاء المجالس الشعبية المنتخبة',
      },
    ],
  },
  {
    subjectId: 'history',
    title: 'التاريخ',
    iconKey: 'history',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 7,
    lessonCount: 9,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'hi_m1_l1',
        order: 1,
        unitTitle: 'الميدان الأول: الوثائق التاريخية',
        numberLabel: 'الوضعية 1',
        title: 'الخطوات المنهجية لدراسة الوثيقة التاريخية',
      },
      {
        lessonId: 'hi_m1_l2',
        order: 2,
        unitTitle: 'الميدان الأول: الوثائق التاريخية',
        numberLabel: 'الوضعية 2',
        title: 'ميادين تحول المجتمع الإسلامي',
      },
      {
        lessonId: 'hi_m1_l3',
        order: 3,
        unitTitle: 'الميدان الأول: الوثائق التاريخية',
        numberLabel: 'الوضعية 3',
        title: 'التطور الحضاري للدولة الإسلامية',
      },
      {
        lessonId: 'hi_m2_l1',
        order: 4,
        unitTitle: 'الميدان الثاني: التاريخ الوطني',
        numberLabel: 'الوضعية 1',
        title: 'تحول شمال إفريقيا إلى بلاد المغرب الإسلامي',
      },
      {
        lessonId: 'hi_m2_l2',
        order: 5,
        unitTitle: 'الميدان الثاني: التاريخ الوطني',
        numberLabel: 'الوضعية 2',
        title: 'الدول الإسلامية في الجزائر والمغرب الإسلامي',
      },
      {
        lessonId: 'hi_m2_l3',
        order: 6,
        unitTitle: 'الميدان الثاني: التاريخ الوطني',
        numberLabel: 'الوضعية 3',
        title: 'انعكاسات تراجع السيادة الإسلامية على الأندلس',
      },
      {
        lessonId: 'hi_m3_l1',
        order: 7,
        unitTitle: 'الميدان الثالث: التاريخ العام',
        numberLabel: 'الوضعية 1',
        title: 'خريطة انتشار الإسلام في الشرق والغرب',
      },
      {
        lessonId: 'hi_m3_l2',
        order: 8,
        unitTitle: 'الميدان الثالث: التاريخ العام',
        numberLabel: 'الوضعية 2',
        title: 'مظاهر الحضارة الإسلامية',
      },
      {
        lessonId: 'hi_m3_l3',
        order: 9,
        unitTitle: 'الميدان الثالث: التاريخ العام',
        numberLabel: 'الوضعية 3',
        title: 'تأثيرات الحضارة الإسلامية',
      },
    ],
  },
  {
    subjectId: 'geography',
    title: 'الجغرافيا',
    iconKey: 'geography',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 8,
    lessonCount: 9,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'ge_m1_l1',
        order: 1,
        unitTitle: 'الميدان الأول: المجال الجغرافي (قارة آسيا)',
        numberLabel: 'الوضعية 1',
        title: 'الخصائص الطبيعية لقارة آسيا',
      },
      {
        lessonId: 'ge_m1_l2',
        order: 2,
        unitTitle: 'الميدان الأول: المجال الجغرافي (قارة آسيا)',
        numberLabel: 'الوضعية 2',
        title: 'التنوع والتباين التضاريسي والمناخي في قارة آسيا',
      },
      {
        lessonId: 'ge_m1_l3',
        order: 3,
        unitTitle: 'الميدان الأول: المجال الجغرافي (قارة آسيا)',
        numberLabel: 'الوضعية 3',
        title: 'طبيعة المناخ الموسمي والتساقط في قارة آسيا',
      },
      {
        lessonId: 'ge_m2_l1',
        order: 4,
        unitTitle: 'الميدان الثاني: السكان والتنمية (الصين واليابان)',
        numberLabel: 'الوضعية 1',
        title: 'السكان والموارد الطبيعية في الصين واليابان',
      },
      {
        lessonId: 'ge_m2_l2',
        order: 5,
        unitTitle: 'الميدان الثاني: السكان والتنمية (الصين واليابان)',
        numberLabel: 'الوضعية 2',
        title: 'المعيقات واستراتيجية التنمية في الصين واليابان',
      },
      {
        lessonId: 'ge_m2_l3',
        order: 6,
        unitTitle: 'الميدان الثاني: السكان والتنمية (الصين واليابان)',
        numberLabel: 'الوضعية 3',
        title: 'الأمن الغذائي في الصين واليابان والهجرة',
      },
      {
        lessonId: 'ge_m3_l1',
        order: 7,
        unitTitle: 'الميدان الثالث: السكان والبيئة (قارة أمريكا)',
        numberLabel: 'الوضعية 1',
        title: 'التهيئة الإقليمية في قارة أمريكا',
      },
      {
        lessonId: 'ge_m3_l2',
        order: 8,
        unitTitle: 'الميدان الثالث: السكان والبيئة (قارة أمريكا)',
        numberLabel: 'الوضعية 2',
        title: 'البرازيل',
      },
      {
        lessonId: 'ge_m3_l3',
        order: 9,
        unitTitle: 'الميدان الثالث: السكان والبيئة (قارة أمريكا)',
        numberLabel: 'الوضعية 3',
        title: 'تهيئة الإقليم في غابة الأمازون',
      },
    ],
  },
  {
    subjectId: 'french',
    title: 'اللغة الفرنسية',
    iconKey: 'french',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 9,
    lessonCount: 7,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'fr_p1_s1',
        order: 1,
        unitTitle: 'Projet 1 : Dire et jouer un conte',
        numberLabel: 'Séquence 1',
        title: 'Entrer dans le monde du merveilleux',
      },
      {
        lessonId: 'fr_p1_s2',
        order: 2,
        unitTitle: 'Projet 1 : Dire et jouer un conte',
        numberLabel: 'Séquence 2',
        title: 'Tout à coup...',
      },
      {
        lessonId: 'fr_p1_s3',
        order: 3,
        unitTitle: 'Projet 1 : Dire et jouer un conte',
        numberLabel: 'Séquence 3',
        title: "C'est ainsi que...",
      },
      {
        lessonId: 'fr_p2_s1',
        order: 4,
        unitTitle: 'Projet 2 : Animer une fable',
        numberLabel: 'Séquence 1',
        title: 'Paroles de sages !',
      },
      {
        lessonId: 'fr_p2_s2',
        order: 5,
        unitTitle: 'Projet 2 : Animer une fable',
        numberLabel: 'Séquence 2',
        title: 'A vos bulles !',
      },
      {
        lessonId: 'fr_p3_s1',
        order: 6,
        unitTitle: 'Projet 3 : Dire une légende',
        numberLabel: 'Séquence 1',
        title: 'Personnes et faits extraordinaires',
      },
      {
        lessonId: 'fr_p3_s2',
        order: 7,
        unitTitle: 'Projet 3 : Dire une légende',
        numberLabel: 'Séquence 2',
        title: 'Faits et lieux inoubliables',
      },
    ],
  },
  {
    subjectId: 'english',
    title: 'اللغة الإنجليزية',
    iconKey: 'english',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 10,
    lessonCount: 4,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'en_s1',
        order: 1,
        unitTitle: 'My First Term Project',
        numberLabel: 'Sequence 1',
        title: 'Me, my friends and my family',
      },
      {
        lessonId: 'en_s2',
        order: 2,
        unitTitle: 'My First Term Project',
        numberLabel: 'Sequence 2',
        title: 'Me and my shopping',
      },
      {
        lessonId: 'en_s3',
        order: 3,
        unitTitle: 'My Second Term Project',
        numberLabel: 'Sequence 3',
        title: 'Me and my health',
      },
      {
        lessonId: 'en_s4',
        order: 4,
        unitTitle: 'My Third Term Project',
        numberLabel: 'Sequence 4',
        title: 'Me and my travels',
      },
    ],
  },
  {
    subjectId: 'informatics',
    title: 'الإعلام الآلي',
    iconKey: 'informatics',
    gradeLevel: ALGERIA_2AM_GRADE_LEVEL,
    order: 11,
    lessonCount: 12,
    ...VERIFIED_2AM_SOURCE,
    lessons: [
      {
        lessonId: 'info_m1_l1',
        order: 1,
        unitTitle: 'ميدان معالج النصوص',
        numberLabel: 'الدرس 1',
        title: 'إدراج جدول وتغيير عرض العمود وارتفاع السطر والتحديد والتنسيق',
      },
      {
        lessonId: 'info_m1_l2',
        order: 2,
        unitTitle: 'ميدان معالج النصوص',
        numberLabel: 'الدرس 2',
        title: 'إضافة وحذف أسطر وأعمدة ودمج وتقسيم الخلايا والحدود والتظليل',
      },
      {
        lessonId: 'info_m1_l3',
        order: 3,
        unitTitle: 'ميدان معالج النصوص',
        numberLabel: 'الدرس 3',
        title: 'إدراج الأشكال وتغييرها وترتيب الأشكال وتجميعها',
      },
      {
        lessonId: 'info_m1_l4',
        order: 4,
        unitTitle: 'ميدان معالج النصوص',
        numberLabel: 'الدرس 4',
        title: 'إدراج صورة ونص فني',
      },
      {
        lessonId: 'info_m1_l5',
        order: 5,
        unitTitle: 'ميدان معالج النصوص',
        numberLabel: 'الدرس 5',
        title: 'الرموز والعبارات الرياضية',
      },
      {
        lessonId: 'info_m1_l6',
        order: 6,
        unitTitle: 'ميدان معالج النصوص',
        numberLabel: 'الدرس 6',
        title: 'تنظيم الوثيقة (فواصل وأرقام الصفحات، رأس وتذيل الصفحة)',
      },
      {
        lessonId: 'info_m2_l1',
        order: 7,
        unitTitle: 'ميدان بناء المشاريع (سكراتش)',
        numberLabel: 'الدرس 7',
        title: 'مدخل إلى سكراتش والعمليات على مشروع سكراتش',
      },
      {
        lessonId: 'info_m2_l2',
        order: 8,
        unitTitle: 'ميدان بناء المشاريع (سكراتش)',
        numberLabel: 'الدرس 8',
        title: 'خاصية التحكم في سكراتش',
      },
      {
        lessonId: 'info_m2_l3',
        order: 9,
        unitTitle: 'ميدان بناء المشاريع (سكراتش)',
        numberLabel: 'الدرس 9',
        title: 'خاصية الحركة في سكراتش',
      },
      {
        lessonId: 'info_m2_l4',
        order: 10,
        unitTitle: 'ميدان بناء المشاريع (سكراتش)',
        numberLabel: 'الدرس 10',
        title: 'المظاهر في سكراتش',
      },
      {
        lessonId: 'info_m3_l1',
        order: 11,
        unitTitle: 'ميدان الشبكات',
        numberLabel: 'الدرس 11',
        title: 'مفهوم الشبكة وأنواعها',
      },
      {
        lessonId: 'info_m3_l2',
        order: 12,
        unitTitle: 'ميدان الشبكات',
        numberLabel: 'الدرس 12',
        title: 'شبكة الأنترنت والملاحة والتصفح في الأنترنت',
      },
    ],
  },
];

export function buildProgressId(subjectId: string, lessonId: string): string {
  return `${subjectId}_${lessonId}`;
}

export function resolveLessonStatus(
  record?: Pick<LessonProgressRecord, 'reviewed' | 'status'> | null,
): LessonComprehensionStatus {
  if (!record) return 'unset';
  if (record.status === 'understood' || record.status === 'needs_help' || record.status === 'unset') {
    return record.status;
  }
  return record.reviewed ? 'understood' : 'unset';
}

export function formatLessonCountArabic(count: number): string {
  if (count >= 3 && count <= 10) {
    return `${count} دروس`;
  }
  return `${count} درس`;
}

export function formatUnitCountArabic(count: number): string {
  if (count === 1) return 'وحدة واحدة';
  if (count === 2) return 'وحدتان';
  if (count >= 3 && count <= 10) return `${count} وحدات`;
  return `${count} وحدة`;
}

export interface LessonUnitGroup {
  unitTitle: string;
  lessons: LessonItem[];
}

export function groupLessonsByUnit(lessons: LessonItem[]): LessonUnitGroup[] {
  const groupsByTitle = new Map<string, LessonItem[]>();
  const orderedTitles: string[] = [];

  for (const lesson of lessons) {
    const unitTitle = lesson.unitTitle?.trim() || 'الدروس';
    let list = groupsByTitle.get(unitTitle);
    if (!list) {
      list = [];
      groupsByTitle.set(unitTitle, list);
      orderedTitles.push(unitTitle);
    }
    list.push(lesson);
  }

  return orderedTitles.map((unitTitle) => ({
    unitTitle,
    lessons: groupsByTitle.get(unitTitle) ?? [],
  }));
}

export interface LessonStatusCounts {
  understood: number;
  needsHelp: number;
  unset: number;
  total: number;
}

export function countLessonStatusesForLessons(
  subjectId: string,
  lessons: LessonItem[],
  progressById: Record<string, LessonProgressRecord>,
): LessonStatusCounts {
  let understood = 0;
  let needsHelp = 0;
  let unset = 0;

  for (const lesson of lessons) {
    const pid = buildProgressId(subjectId, lesson.lessonId);
    const status = resolveLessonStatus(progressById[pid]);
    if (status === 'understood') {
      understood += 1;
    } else if (status === 'needs_help') {
      needsHelp += 1;
    } else {
      unset += 1;
    }
  }

  return {
    understood,
    needsHelp,
    unset,
    total: lessons.length,
  };
}

export function countLessonStatusesForSubject(
  subject: SubjectItem,
  progressById: Record<string, LessonProgressRecord>,
): LessonStatusCounts {
  const counts = countLessonStatusesForLessons(subject.subjectId, subject.lessons, progressById);
  return {
    ...counts,
    total: subject.lessons.length || subject.lessonCount,
  };
}

export function countReviewedLessonsForSubject(
  subject: SubjectItem,
  progressById: Record<string, LessonProgressRecord>,
): { reviewed: number; total: number } {
  const counts = countLessonStatusesForSubject(subject, progressById);
  return {
    reviewed: counts.understood,
    total: counts.total,
  };
}

export function getRecentLessonUpdates(
  records: LessonProgressRecord[],
  maxItems: number = 10,
): LessonProgressRecord[] {
  return records
    .filter((r) => resolveLessonStatus(r) !== 'unset')
    .sort((a, b) => b.updatedAtMs - a.updatedAtMs)
    .slice(0, maxItems);
}

export function getLatestReviewedActivity(
  records: LessonProgressRecord[],
): LessonProgressRecord | null {
  const reviewedOnly = records.filter((r) => resolveLessonStatus(r) === 'understood');
  if (reviewedOnly.length === 0) {
    return null;
  }
  return [...reviewedOnly].sort((a, b) => b.updatedAtMs - a.updatedAtMs)[0];
}

export function formatLessonStatusArabic(status: LessonComprehensionStatus): string {
  switch (status) {
    case 'understood':
      return 'فهمت الدرس';
    case 'needs_help':
      return 'لم أفهم الدرس وأحتاج إلى مساعدة';
    default:
      return 'غير محدد';
  }
}

export function formatArabicDateTimeShort(ms: number): string {
  try {
    return new Intl.DateTimeFormat('ar-DZ', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(new Date(ms));
  } catch {
    try {
      return new Intl.DateTimeFormat('ar-EG', {
        dateStyle: 'medium',
        timeStyle: 'short',
      }).format(new Date(ms));
    } catch {
      return new Date(ms).toLocaleString();
    }
  }
}

export function formatRelativeTimeArabic(ms: number, nowMs: number = Date.now()): string {
  const diffSec = Math.max(0, Math.floor((nowMs - ms) / 1000));
  if (diffSec < 60) {
    return 'الآن';
  }
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) {
    return `منذ ${diffMin} دقيقة`;
  }
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) {
    return `منذ ${diffHours} ساعة`;
  }
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) {
    return 'منذ يوم واحد';
  }
  return `منذ ${diffDays} أيام`;
}

export function sanitizeLessonIssueDetails(
  input?: LessonIssueDetailsInput | null,
): SanitizedLessonIssueDetails {
  if (!input) {
    return {
      isExercise: false,
      exerciseTitle: '',
      exerciseNumber: '',
      studentNote: '',
    };
  }

  const allowExercise = input.isExercise !== false;
  const rawTitle = allowExercise && typeof input.exerciseTitle === 'string'
    ? input.exerciseTitle.trim().slice(0, ISSUE_LIMITS.EXERCISE_TITLE_MAX)
    : '';
  const rawNumber = allowExercise && typeof input.exerciseNumber === 'string'
    ? input.exerciseNumber.trim().slice(0, ISSUE_LIMITS.EXERCISE_NUMBER_MAX)
    : '';
  const rawNote = typeof input.studentNote === 'string'
    ? input.studentNote.trim().slice(0, ISSUE_LIMITS.STUDENT_NOTE_MAX)
    : '';

  return {
    isExercise: allowExercise && Boolean(rawTitle || rawNumber),
    exerciseTitle: rawTitle,
    exerciseNumber: rawNumber,
    studentNote: rawNote,
  };
}

export function resolveIssueReportedAtMs(
  record: Pick<LessonProgressRecord, 'issueReportedAtMs' | 'updatedAtMs'>,
): number {
  if (typeof record.issueReportedAtMs === 'number' && Number.isFinite(record.issueReportedAtMs) && record.issueReportedAtMs > 0) {
    return record.issueReportedAtMs;
  }
  return record.updatedAtMs;
}

export function formatIssueScopeLabelArabic(
  record: Pick<LessonProgressRecord, 'exerciseTitle' | 'exerciseNumber'>,
): 'الدرس' | 'التمرين' {
  const hasExerciseTitle = Boolean(record.exerciseTitle && record.exerciseTitle.trim().length > 0);
  const hasExerciseNumber = Boolean(record.exerciseNumber && record.exerciseNumber.trim().length > 0);
  return hasExerciseTitle || hasExerciseNumber ? 'التمرين' : 'الدرس';
}

export function getNeedsHelpProgressRecords(
  records: LessonProgressRecord[],
): LessonProgressRecord[] {
  return records
    .filter((record) => resolveLessonStatus(record) === 'needs_help')
    .sort((a, b) => {
      const diff = resolveIssueReportedAtMs(b) - resolveIssueReportedAtMs(a);
      return diff !== 0 ? diff : b.updatedAtMs - a.updatedAtMs;
    });
}

export interface NeedsHelpSubjectGroup {
  subjectId: string;
  subjectTitle: string;
  records: LessonProgressRecord[];
}

export function groupNeedsHelpBySubject(
  records: LessonProgressRecord[],
  orderedSubjects?: SubjectItem[],
): NeedsHelpSubjectGroup[] {
  const needsHelpRecords = getNeedsHelpProgressRecords(records);
  if (needsHelpRecords.length === 0) {
    return [];
  }

  const bySubject = new Map<string, LessonProgressRecord[]>();
  const subjectTitles = new Map<string, string>();

  for (const rec of needsHelpRecords) {
    const bucket = bySubject.get(rec.subjectId) ?? [];
    bucket.push(rec);
    bySubject.set(rec.subjectId, bucket);
    if (!subjectTitles.has(rec.subjectId) && rec.subjectTitle.trim()) {
      subjectTitles.set(rec.subjectId, rec.subjectTitle.trim());
    }
  }

  const result: NeedsHelpSubjectGroup[] = [];
  const added = new Set<string>();

  if (orderedSubjects && orderedSubjects.length > 0) {
    for (const subject of orderedSubjects) {
      const bucket = bySubject.get(subject.subjectId);
      if (bucket && bucket.length > 0) {
        result.push({
          subjectId: subject.subjectId,
          subjectTitle: subject.title || subjectTitles.get(subject.subjectId) || subject.subjectId,
          records: bucket,
        });
        added.add(subject.subjectId);
      }
    }
  }

  for (const [subjectId, bucket] of bySubject.entries()) {
    if (added.has(subjectId)) continue;
    result.push({
      subjectId,
      subjectTitle: subjectTitles.get(subjectId) || subjectId,
      records: bucket,
    });
  }

  return result;
}

