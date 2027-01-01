export type PlanId = 'free' | 'pro' | 'premium';
export type PaidPlanId = 'pro' | 'premium';
export type SubscriptionStatus = 'active' | 'pending_payment' | 'inactive';

export interface PlanEntitlementInput {
  plan?: string | null;
  requestedPlan?: string | null;
  subscriptionStatus?: string | null;
  approvedStudentCount?: number | null;
}

export interface PlanCatalogEntry {
  id: PlanId;
  name: string;
  tagline: string;
  priceLabel: string;
  priceNote: string;
  priceTBD: boolean;
  allowsPdf: boolean;
  maxStudents: number;
  studentLimitLabel: string;
  ctaLabel: string;
  highlighted: boolean;
  features: ReadonlyArray<{
    text: string;
    included: boolean;
  }>;
}

export const FREE_AND_PRO_MAX_STUDENTS = 1;
export const PREMIUM_MAX_STUDENTS = 10;
export const PENDING_PLAN_STORAGE_KEY = 'eduparent_selected_plan';

export const PLAN_CATALOG: ReadonlyArray<PlanCatalogEntry> = [
  {
    id: 'free',
    name: 'Free',
    tagline: 'بداية بسيطة لمتابعة تلميذ واحد',
    priceLabel: 'مجاني',
    priceNote: 'دون بطاقة بنكية أو التزام',
    priceTBD: false,
    allowsPdf: false,
    maxStudents: FREE_AND_PRO_MAX_STUDENTS,
    studentLimitLabel: 'تلميذ واحد فقط',
    ctaLabel: 'ابدأ مجاناً',
    highlighted: false,
    features: [
      { text: 'إنشاء حساب واستخدام التطبيق', included: true },
      { text: 'متابعة تقدم التلميذ في جميع المواد', included: true },
      { text: 'تحديد الدروس المفهومة وغير المفهومة', included: true },
      { text: 'إضافة ملاحظات وطلبات مساعدة', included: true },
      { text: 'ربط تلميذ واحد فقط', included: true },
      { text: 'الوصول إلى الكتب المدرسية PDF', included: false },
    ],
  },
  {
    id: 'pro',
    name: 'Pro',
    tagline: 'متابعة كاملة مع صفحات الكتاب المدرسي',
    priceLabel: 'مجاني حالياً',
    priceNote: 'متاحة مجاناً بدون دفع في الوقت الحالي',
    priceTBD: false,
    allowsPdf: true,
    maxStudents: FREE_AND_PRO_MAX_STUDENTS,
    studentLimitLabel: 'تلميذ واحد فقط',
    ctaLabel: 'اختر Pro',
    highlighted: false,
    features: [
      { text: 'جميع مزايا الخطة المجانية Free', included: true },
      { text: 'الوصول إلى الكتب المدرسية PDF', included: true },
      { text: 'عرض صفحة الدرس المرتبطة بملاحظة التلميذ', included: true },
      { text: 'ربط تلميذ واحد فقط', included: true },
    ],
  },
  {
    id: 'premium',
    name: 'Premium',
    tagline: 'للعائلات التي تتابع أكثر من تلميذ',
    priceLabel: 'مجاني حالياً',
    priceNote: 'متاحة مجاناً بدون دفع في الوقت الحالي',
    priceTBD: false,
    allowsPdf: true,
    maxStudents: PREMIUM_MAX_STUDENTS,
    studentLimitLabel: 'تلميذ واحد أو أكثر',
    ctaLabel: 'اختر Premium',
    highlighted: true,
    features: [
      { text: 'جميع مزايا خطة Pro', included: true },
      { text: 'الوصول إلى الكتب المدرسية PDF', included: true },
      { text: 'ربط تلميذ واحد أو أكثر في نفس الحساب', included: true },
      { text: 'التنقل السريع بين الأبناء من نفس الواجهة', included: true },
    ],
  },
];

export function isPlanId(value: unknown): value is PlanId {
  return value === 'free' || value === 'pro' || value === 'premium';
}

export function isPaidPlanId(value: unknown): value is PaidPlanId {
  return value === 'pro' || value === 'premium';
}

export function getPlanCatalogEntry(planId: PlanId): PlanCatalogEntry {
  return PLAN_CATALOG.find((item) => item.id === planId) ?? PLAN_CATALOG[0];
}

export interface PaidPlanBillingConfig {
  /** Future base price amount (null until pricing is officially announced). */
  priceAmount: number | null;
  /** Future ISO currency code (e.g. 'DZD'), kept null until enabled. */
  currency: string | null;
  /** Future billing cycle label (e.g. monthly/yearly), kept null until enabled. */
  billingCycleLabel: string | null;
  /** Toggle to enable promo/discount code input once backend validation exists. */
  discountCodeEnabled: boolean;
  /** Toggle to display active promotional offers once configured. */
  promotion: {
    active: boolean;
    label: string | null;
    note: string | null;
  };
  /** Toggle to enable real payment checkout once a gateway is integrated. */
  paymentGatewayEnabled: boolean;
}

export type PlanRoutePath = '/pricing/free' | '/pricing/pro' | '/pricing/premium';

export function getPlanRoute(planId: PlanId): PlanRoutePath {
  switch (planId) {
    case 'pro':
      return '/pricing/pro';
    case 'premium':
      return '/pricing/premium';
    default:
      return '/pricing/free';
  }
}

export function resolvePricingPlanFromPath(pathname: string): PlanId | null {
  const normalized = pathname.replace(/\/+$/, '') || '/';
  if (normalized === '/pricing/free') return 'free';
  if (normalized === '/pricing/pro') return 'pro';
  if (normalized === '/pricing/premium') return 'premium';
  return null;
}

export interface PlanDetailEntry {
  id: PlanId;
  route: PlanRoutePath;
  eyebrow: string;
  headline: string;
  summary: string;
  audience: string;
  ctaLabel: string;
  highlights: ReadonlyArray<{
    title: string;
    description: string;
  }>;
  detailedFeatures: ReadonlyArray<{
    title: string;
    description: string;
  }>;
  excludedFeatures: ReadonlyArray<string>;
  includedFromFree: ReadonlyArray<string>;
  otherPlans: ReadonlyArray<{
    id: PlanId;
    label: string;
    route: PlanRoutePath;
  }>;
  faq: ReadonlyArray<{
    question: string;
    answer: string;
  }>;
  billing: PaidPlanBillingConfig;
}

export interface PaidPlanDetailEntry extends PlanDetailEntry {
  id: PaidPlanId;
  route: '/pricing/pro' | '/pricing/premium';
  otherPlanId: PaidPlanId;
  otherPlanLabel: string;
}

export const FREE_PLAN_DETAIL: PlanDetailEntry = {
  id: 'free',
  route: '/pricing/free',
  eyebrow: 'خطة مجانية للبدء',
  headline: 'خطة Free',
  summary:
    'خطة مجانية تتيح إنشاء حساب ومتابعة تقدم تلميذ واحد في جميع المواد، مع تحديد الدروس المفهومة وغير المفهومة وإضافة ملاحظات وطلبات مساعدة.',
  audience: 'تلميذ واحد فقط — بدون الكتب المدرسية PDF',
  ctaLabel: 'اختيار خطة Free',
  highlights: [
    {
      title: 'عدد التلاميذ',
      description: 'ربط تلميذ واحد فقط في الحساب',
    },
    {
      title: 'الكتب المدرسية PDF',
      description: 'غير متاحة في الخطة المجانية',
    },
    {
      title: 'السعر',
      description: 'مجاني دون بطاقة بنكية أو التزام',
    },
  ],
  detailedFeatures: [
    {
      title: 'إنشاء حساب واستخدام التطبيق',
      description: 'إعداد الحساب وبدء المتابعة اليومية للدروس بشكل مباشر.',
    },
    {
      title: 'متابعة تقدم التلميذ في جميع المواد',
      description: 'عرض حالة التقدم في المواد والوحدات والدروس من نفس الواجهة.',
    },
    {
      title: 'تحديد الدروس المفهومة وغير المفهومة',
      description: 'تحديث حالة فهم كل درس لمعرفة ما يحتاج إلى مراجعة.',
    },
    {
      title: 'إضافة ملاحظات وطلبات مساعدة',
      description: 'إرسال ملاحظات الدروس وطلبات المساعدة ومتابعتها بين التلميذ وولي الأمر.',
    },
    {
      title: 'ربط تلميذ واحد فقط',
      description: 'تتيح الخطة المجانية ربط حساب تلميذ واحد بحساب ولي الأمر.',
    },
  ],
  excludedFeatures: ['الوصول إلى الكتب المدرسية PDF'],
  includedFromFree: [],
  otherPlans: [
    { id: 'pro', label: 'عرض خطة Pro', route: '/pricing/pro' },
    { id: 'premium', label: 'عرض خطة Premium', route: '/pricing/premium' },
  ],
  faq: [
    {
      question: 'هل خطة Free مجانية بالكامل؟',
      answer: 'نعم، خطة Free مجانية ولا تتطلب بطاقة بنكية أو التزاماً مالياً.',
    },
    {
      question: 'كم عدد التلاميذ في خطة Free؟',
      answer: 'تسمح خطة Free بربط تلميذ واحد فقط.',
    },
    {
      question: 'هل تشمل خطة Free الكتب المدرسية PDF؟',
      answer: 'لا، الوصول إلى الكتب المدرسية PDF غير متاح في خطة Free.',
    },
  ],
  billing: {
    priceAmount: null,
    currency: null,
    billingCycleLabel: null,
    discountCodeEnabled: false,
    promotion: {
      active: false,
      label: null,
      note: null,
    },
    paymentGatewayEnabled: false,
  },
};

export const PAID_PLAN_DETAILS: Record<PaidPlanId, PaidPlanDetailEntry> = {
  pro: {
    id: 'pro',
    route: '/pricing/pro',
    eyebrow: 'للمتابعة الفردية المركّزة',
    headline: 'خطة Pro',
    summary:
      'مصمّمة لولي الأمر الذي يتابع تلميذاً واحداً ويرغب في الوصول المباشر إلى الكتب المدرسية PDF وصفحة الدرس المرتبطة بملاحظة ابنه.',
    audience: 'تلميذ واحد فقط مع كامل مزايا المتابعة والكتب المدرسية PDF',
    ctaLabel: 'اختيار خطة Pro',
    highlights: [
      {
        title: 'عدد التلاميذ',
        description: 'ربط تلميذ واحد فقط في الحساب',
      },
      {
        title: 'الكتب المدرسية PDF',
        description: 'وصول كامل مع عرض صفحة الدرس المرتبطة بالملاحظة',
      },
      {
        title: 'التكلفة الحالية',
        description: 'مجانية حالياً وتُفعّل فوراً دون دفع',
      },
    ],
    detailedFeatures: [
      {
        title: 'الوصول إلى الكتب المدرسية PDF',
        description:
          'تصفّح صفحات الكتب المدرسية داخل التطبيق مع التكبير والتصغير ووضع ملء الشاشة.',
      },
      {
        title: 'عرض صفحة الدرس المرتبطة بملاحظة التلميذ',
        description:
          'عند فتح ملاحظة ابنك من فهرس المواد والدروس، تظهر صفحة الكتاب المدرسي الموافقة للدرس مباشرة.',
      },
      {
        title: 'ربط تلميذ واحد فقط',
        description:
          'مناسبة للأسر التي لديها تلميذ واحد وتريد مراجعة مركّزة دون تعقيد.',
      },
    ],
    excludedFeatures: [],
    includedFromFree: [
      'إنشاء حساب واستخدام التطبيق',
      'متابعة تقدم التلميذ في جميع المواد',
      'تحديد الدروس المفهومة وغير المفهومة',
      'إضافة ملاحظات وطلبات مساعدة',
    ],
    otherPlanId: 'premium',
    otherPlanLabel: 'مقارنة مع خطة Premium',
    otherPlans: [
      { id: 'free', label: 'عرض خطة Free', route: '/pricing/free' },
      { id: 'premium', label: 'عرض خطة Premium', route: '/pricing/premium' },
    ],
    faq: [
      {
        question: 'كيف يتم تفعيل خطة Pro؟',
        answer:
          'خطة Pro مجانية حالياً؛ بمجرد الضغط على «اختيار خطة Pro» يتم تفعيلها في حسابك مباشرة مع فتح الكتب المدرسية PDF.',
      },
      {
        question: 'هل أحتاج لإدخال بطاقة بنكية أو بيانات دفع الآن؟',
        answer: 'لا. لا نطلب أي بيانات بنكية ولا يتم خصم أي مبلغ.',
      },
      {
        question: 'ما الفرق الأساسي بين خطة Pro وخطة Premium؟',
        answer:
          'كلتا الخطتين توفران الكتب المدرسية PDF مجاناً حالياً، بينما تتيح Pro ربط تلميذ واحد فقط وتتيح Premium ربط تلميذ واحد أو أكثر في نفس الحساب.',
      },
    ],
    billing: {
      priceAmount: null,
      currency: null,
      billingCycleLabel: null,
      discountCodeEnabled: false,
      promotion: {
        active: false,
        label: null,
        note: null,
      },
      paymentGatewayEnabled: false,
    },
  },
  premium: {
    id: 'premium',
    route: '/pricing/premium',
    eyebrow: 'مناسبة للعائلات',
    headline: 'خطة Premium',
    summary:
      'مصمّمة للعائلات التي تتابع أكثر من تلميذ في نفس الوقت وتحتاج إلى الكتب المدرسية PDF مع تنقّل سريع بين الأبناء من حساب واحد.',
    audience: 'تلميذ واحد أو أكثر (حتى 10 تلاميذ) مع كامل مزايا خطة Pro',
    ctaLabel: 'اختيار خطة Premium',
    highlights: [
      {
        title: 'عدد التلاميذ',
        description: `ربط تلميذ واحد أو أكثر (حتى ${PREMIUM_MAX_STUDENTS} تلاميذ)`,
      },
      {
        title: 'الكتب المدرسية PDF',
        description: 'وصول كامل لجميع الأبناء المرتبطين بالحساب',
      },
      {
        title: 'التكلفة الحالية',
        description: 'مجانية حالياً وتُفعّل فوراً دون دفع',
      },
    ],
    detailedFeatures: [
      {
        title: 'ربط أكثر من تلميذ في حساب واحد',
        description:
          `يمكنك ربط جميع أبنائك (حتى ${PREMIUM_MAX_STUDENTS} تلاميذ) ومتابعة دراسة كل منهم من نفس حساب ولي الأمر.`,
      },
      {
        title: 'التنقّل السريع بين الأبناء',
        description:
          'انتقل بين فهرس المواد والدروس والملاحظات الخاصة بكل ابن بسهولة تامة من نفس الواجهة.',
      },
      {
        title: 'الوصول الكامل إلى الكتب المدرسية PDF',
        description:
          'تشمل جميع مزايا خطة Pro بما فيها عرض صفحة الدرس المرتبطة بملاحظة التلميذ مع التكبير وملء الشاشة.',
      },
    ],
    excludedFeatures: [],
    includedFromFree: [
      'جميع مزايا خطة Pro',
      'الوصول إلى الكتب المدرسية PDF',
      'ربط تلميذ واحد أو أكثر في نفس الحساب',
      'التنقل السريع بين الأبناء من نفس الواجهة',
    ],
    otherPlanId: 'pro',
    otherPlanLabel: 'مقارنة مع خطة Pro',
    otherPlans: [
      { id: 'free', label: 'عرض خطة Free', route: '/pricing/free' },
      { id: 'pro', label: 'عرض خطة Pro', route: '/pricing/pro' },
    ],
    faq: [
      {
        question: 'كم عدد التلاميذ الذين يمكنني ربطهم في خطة Premium؟',
        answer: `تتيح خطة Premium ربط تلميذ واحد أو أكثر حتى ${PREMIUM_MAX_STUDENTS} تلاميذ في نفس حساب ولي الأمر.`,
      },
      {
        question: 'كيف يتم تفعيل خطة Premium؟',
        answer:
          'خطة Premium مجانية حالياً؛ بمجرد الضغط على «اختيار خطة Premium» يتفعّل حسابك فوراً مع الكتب المدرسية PDF وربط عدة أبناء دون دفع.',
      },
      {
        question: 'هل يتم خصم أي مبلغ حالياً؟',
        answer: 'لا. لا يُطلب إدخال أي بطاقة بنكية أو بيانات دفع الآن.',
      },
    ],
    billing: {
      priceAmount: null,
      currency: null,
      billingCycleLabel: null,
      discountCodeEnabled: false,
      promotion: {
        active: false,
        label: null,
        note: null,
      },
      paymentGatewayEnabled: false,
    },
  },
};

export const PLAN_DETAILS: Record<PlanId, PlanDetailEntry> = {
  free: FREE_PLAN_DETAIL,
  pro: PAID_PLAN_DETAILS.pro,
  premium: PAID_PLAN_DETAILS.premium,
};

export function getPlanDetail(planId: PlanId): PlanDetailEntry {
  return PLAN_DETAILS[planId];
}

export function getPaidPlanDetail(planId: PaidPlanId): PaidPlanDetailEntry {
  return PAID_PLAN_DETAILS[planId];
}

/**
 * Only an explicitly active paid plan unlocks paid entitlements.
 * Pending payment requests or missing legacy fields strictly resolve to 'free'.
 */
export function getEffectivePlan(input?: PlanEntitlementInput | null): PlanId {
  if (!input) return 'free';
  if (input.subscriptionStatus !== 'active') {
    return 'free';
  }
  if (input.plan === 'premium') return 'premium';
  if (input.plan === 'pro') return 'pro';
  return 'free';
}

export function canAccessPdf(input?: PlanEntitlementInput | null): boolean {
  const effective = getEffectivePlan(input);
  return effective === 'pro' || effective === 'premium';
}

export function getMaxLinkedStudents(input?: PlanEntitlementInput | null): number {
  const effective = getEffectivePlan(input);
  if (effective === 'premium') {
    return PREMIUM_MAX_STUDENTS;
  }
  return FREE_AND_PRO_MAX_STUDENTS;
}

export function canApproveAnotherStudent(
  input: PlanEntitlementInput | null | undefined,
  currentApprovedCount: number,
): boolean {
  const safeCount =
    Number.isFinite(currentApprovedCount) && currentApprovedCount > 0
      ? Math.floor(currentApprovedCount)
      : 0;
  return safeCount < getMaxLinkedStudents(input);
}

export function formatPlanLabelArabic(planId: PlanId): string {
  switch (planId) {
    case 'pro':
      return 'Pro';
    case 'premium':
      return 'Premium';
    default:
      return 'Free (مجانية)';
  }
}

export function formatSubscriptionStatusArabic(
  input?: PlanEntitlementInput | null,
): string {
  const effective = getEffectivePlan(input);
  if (effective === 'pro') return 'مفعّلة — خطة Pro';
  if (effective === 'premium') return 'مفعّلة — خطة Premium';
  if (input?.subscriptionStatus === 'pending_payment' && isPaidPlanId(input.requestedPlan)) {
    return `خطة Free نشطة (طلب ${input.requestedPlan === 'premium' ? 'Premium' : 'Pro'} بانتظار تفعيل الدفع)`;
  }
  return 'مفعّلة — الخطة المجانية Free';
}

export function getStudentLimitReachedMessage(input?: PlanEntitlementInput | null): string {
  const effective = getEffectivePlan(input);
  if (effective === 'pro') {
    return 'تسمح خطة Pro بربط تلميذ واحد فقط. للربط مع أكثر من تلميذ، يمكنك الترقية إلى خطة Premium مجاناً من صفحة الاشتراكات.';
  }
  if (effective === 'premium') {
    return `بلغت الحد الأقصى للربط (${PREMIUM_MAX_STUDENTS} تلاميذ) في هذا الحساب.`;
  }
  return 'تسمح الخطة المجانية Free بربط تلميذ واحد فقط. لربط أكثر من تلميذ، يمكنك اختيار خطة Premium مجاناً.';
}

export function readSelectedPlanFromStorage(
  storage?: Pick<Storage, 'getItem'> | null,
): PlanId | null {
  try {
    const target =
      storage ?? (typeof window !== 'undefined' ? window.sessionStorage : null);
    if (!target) return null;
    const raw = target.getItem(PENDING_PLAN_STORAGE_KEY);
    return isPlanId(raw) ? raw : null;
  } catch {
    return null;
  }
}

export function writeSelectedPlanToStorage(
  planId: PlanId | null,
  storage?: Pick<Storage, 'setItem' | 'removeItem'> | null,
): void {
  try {
    const target =
      storage ?? (typeof window !== 'undefined' ? window.sessionStorage : null);
    if (!target) return;
    if (planId) {
      target.setItem(PENDING_PLAN_STORAGE_KEY, planId);
    } else {
      target.removeItem(PENDING_PLAN_STORAGE_KEY);
    }
  } catch {
    // Ignore storage quota/privacy mode failures
  }
}
