import { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  BookOpen,
  Check,
  CheckCircle2,
  Eye,
  MessageSquareText,
} from 'lucide-react';
import heroStudyImg from '../../assets/images/hero_parent_student_study_1798712494939.jpg';
import problemStudyImg from '../../assets/images/problem_study_confusion_1798712495040.jpg';
import solutionGuidanceImg from '../../assets/images/solution_parent_guidance_1798712496231.jpg';
import type { ThemeMode } from '../../hooks/useTheme';
import { PublicHeader } from './PublicHeader';

interface LandingPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  isAuthenticated?: boolean;
  onNavigatePricing: () => void;
  onNavigateLogin: () => void;
  onNavigateDashboard?: () => void;
  onNavigatePrivacy?: () => void;
  onNavigateTerms?: () => void;
}

const PROBLEM_POINTS = [
  {
    title: 'صعوبة معرفة مواطن الضعف مبكراً',
    description: 'تمر أسابيع قبل أن ينتبه الولي إلى الدروس التي لم يتقنها ابنه فعلياً.',
  },
  {
    title: 'التلميذ لا يخبر ولي أمره دائماً',
    description: 'قد يخجل الابن أو يؤجل طلب المساعدة عند مواجهة درس صعب.',
  },
  {
    title: 'غياب طريقة يومية بسيطة للمتابعة',
    description: 'السؤال المعتاد «كيف كانت الدراسة؟» لا يكفي لتحديد ما يحتاج إلى مراجعة.',
  },
];

const SOLUTION_POINTS = [
  {
    title: 'رؤية فورية لكل مادة ووحدة',
    description: 'يعرف ولي الأمر مباشرة أي الدروس مفهومة وأيها يحتاج إلى مراجعة.',
  },
  {
    title: 'مساحة هادئة للملاحظات وطلب المساعدة',
    description: 'يكتب التلميذ سؤاله أو ما استصعبه في الدرس نفسه ليصل إلى ولي أمره بوضوح.',
  },
  {
    title: 'متابعة منظّمة حسب المنهج الجزائري',
    description: 'مواد ودروس مرتبة لتسهيل المراجعة دون فوضى أو تعقيد.',
  },
];

const HOW_IT_WORKS_STEPS = [
  {
    number: '01',
    icon: CheckCircle2,
    title: 'يحدد التلميذ الدروس المفهومة وغير المفهومة',
    description: 'بعد كل درس، يختار التلميذ حالة فهمه بضغطة واحدة داخل فهرس المادة.',
    preview: (
      <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
            الأعداد النسبية
          </span>
          <span className="text-rose-700 dark:text-rose-300 font-semibold shrink-0">
            أحتاج مساعدة
          </span>
        </div>
        <div className="flex items-center justify-between gap-2 text-xs border-t border-slate-200/60 dark:border-slate-800 pt-2">
          <span className="font-semibold text-[#0F172A] dark:text-slate-100 truncate">
            جمع الكسور
          </span>
          <span className="text-emerald-700 dark:text-emerald-300 font-semibold shrink-0">
            فهمت
          </span>
        </div>
      </div>
    ),
  },
  {
    number: '02',
    icon: MessageSquareText,
    title: 'يكتب ملاحظة عندما يحتاج إلى مساعدة',
    description: 'يضيف التلميذ ملاحظة قصيرة تشرح النقطة الصعبة في الدرس حتى تكون الصورة واضحة.',
    preview: (
      <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5 text-xs">
        <p className="font-semibold text-[#174A7E] dark:text-blue-400">ملاحظة التلميذ</p>
        <p className="text-slate-700 dark:text-slate-300 leading-relaxed">
          «لم أفهم قاعدة الإشارات عند ضرب الأعداد النسبية.»
        </p>
      </div>
    ),
  },
  {
    number: '03',
    icon: Eye,
    title: 'يتابع ولي الأمر التقدم ويرى ما يحتاج إلى مراجعة',
    description: 'تظهر حالة الفهم والملاحظات لدى ولي الأمر ليركز المراجعة على الدروس الأهم.',
    preview: (
      <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-2.5 text-xs">
        <div className="flex items-center justify-between gap-2">
          <span className="font-semibold text-[#0F172A] dark:text-slate-100">الرياضيات</span>
          <span className="font-mono font-semibold tabular-nums text-[#174A7E] dark:text-blue-400">
            7/10
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div className="h-full w-[70%] rounded-full bg-[#174A7E] dark:bg-blue-500" />
        </div>
      </div>
    ),
  },
];

export function LandingPage({
  theme,
  onToggleTheme,
  isAuthenticated = false,
  onNavigatePricing,
  onNavigateLogin,
  onNavigateDashboard,
  onNavigatePrivacy,
  onNavigateTerms,
}: LandingPageProps) {
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [problemImgFailed, setProblemImgFailed] = useState(false);
  const [solutionImgFailed, setSolutionImgFailed] = useState(false);

  const scrollToSection = (sectionId: string) => {
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors">
      <PublicHeader
        theme={theme}
        onToggleTheme={onToggleTheme}
        activeRoute="landing"
        isAuthenticated={isAuthenticated}
        onNavigateLanding={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onNavigatePricing={onNavigatePricing}
        onNavigateLogin={onNavigateLogin}
        onNavigateDashboard={onNavigateDashboard}
        onScrollToSection={scrollToSection}
      />

      <main className="flex-1">
        {/* Hero Section */}
        <section className="bg-white dark:bg-[#090F1A] border-b border-slate-200/80 dark:border-slate-800/80">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 pt-10 pb-14 sm:pt-16 sm:pb-20 lg:pt-20 lg:pb-24">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6 text-right">
                <p className="text-xs font-semibold tracking-wide text-[#174A7E] dark:text-blue-400">
                  مصمّم لأولياء التلاميذ في الجزائر
                </p>

                <h1 className="text-2xl min-[375px]:text-3xl sm:text-4xl lg:text-[2.85rem] font-bold leading-[1.22] text-[#0F172A] dark:text-white [text-wrap:balance]">
                  هل تعرف حقاً ما الذي لم يفهمه ابنك في دراسته؟
                </h1>

                <p className="text-sm sm:text-lg text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
                  EduParent يساعد الأولياء على متابعة فهم أبنائهم للدروس بدقة، ومعرفة الدروس التي
                  تحتاج إلى مساعدة في ثوانٍ.
                </p>

                <div className="flex flex-col min-[420px]:flex-row flex-wrap items-stretch min-[420px]:items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onNavigatePricing}
                    className="w-full min-[420px]:w-auto min-h-[48px] px-7 py-3 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm sm:text-base font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] focus-visible:ring-offset-2"
                  >
                    <span>جرّب EduParent</span>
                    <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>

                  {isAuthenticated && onNavigateDashboard ? (
                    <button
                      type="button"
                      onClick={onNavigateDashboard}
                      className="w-full min-[420px]:w-auto min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      الذهاب إلى لوحة المتابعة
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={onNavigateLogin}
                      className="w-full min-[420px]:w-auto min-h-[48px] px-5 py-3 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0F172A] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
                    >
                      تسجيل الدخول
                    </button>
                  )}
                </div>

                <div className="pt-2 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    خطة مجانية للبدء
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    مزامنة مباشرة بين التلميذ وولي الأمر
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    واجهة عربية واضحة
                  </span>
                </div>
              </div>

              {/* Authentic Product Preview Layered Over Editorial Photo */}
              <div className="lg:col-span-6">
                <div className="space-y-3 sm:space-y-0 sm:relative">
                  <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden border border-slate-200 dark:border-slate-800 bg-[#174A7E] aspect-[16/10]">
                    {!heroImgFailed ? (
                      <img
                        src={heroStudyImg}
                        alt="ولي أمر يتابع دراسة ابنه بهدوء في المنزل"
                        referrerPolicy="no-referrer"
                        onError={() => setHeroImgFailed(true)}
                        className="w-full h-full object-cover object-center"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-l from-[#102642] via-[#174A7E] to-[#2563EB] flex items-center justify-center p-8 text-white/90 text-sm font-medium">
                        متابعة يومية واضحة بين التلميذ وولي الأمر
                      </div>
                    )}
                    <div className="hidden sm:block absolute inset-0 bg-gradient-to-t from-[#090F1A]/65 via-[#090F1A]/15 to-transparent pointer-events-none" />
                  </div>

                  <div
                    aria-label="نموذج لواجهة متابعة التلميذ داخل EduParent"
                    className="relative sm:-mt-20 sm:mx-5 rounded-2xl bg-white dark:bg-[#0F172A] border border-slate-200/90 dark:border-slate-800 shadow-lg p-3.5 sm:p-5 space-y-3.5"
                  >
                    <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#174A7E] dark:text-blue-400 flex items-center justify-center shrink-0">
                          <BookOpen className="w-4 h-4" aria-hidden="true" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                            لوحة متابعة ولي الأمر
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            السنة الثانية متوسط · الرياضيات
                          </p>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-semibold tabular-nums text-[#174A7E] dark:text-blue-400 shrink-0">
                        14/18 درس
                      </span>
                    </div>

                    <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-2.5">
                      <div className="rounded-xl bg-emerald-50/75 dark:bg-emerald-950/35 border border-emerald-200/70 dark:border-emerald-800/60 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-emerald-900 dark:text-emerald-200 truncate">
                            العمليات على الكسور
                          </span>
                          <Check className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                        </div>
                        <p className="text-[11px] text-emerald-800/90 dark:text-emerald-300">
                          تم الفهم
                        </p>
                      </div>

                      <div className="rounded-xl bg-rose-50/80 dark:bg-rose-950/35 border border-rose-200/75 dark:border-rose-800/60 p-3 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-rose-900 dark:text-rose-200 truncate">
                            الأعداد النسبية
                          </span>
                          <AlertTriangle className="w-4 h-4 text-rose-700 dark:text-rose-400 shrink-0" aria-hidden="true" />
                        </div>
                        <p className="text-[11px] text-rose-800/90 dark:text-rose-300">
                          أحتاج مساعدة
                        </p>
                      </div>
                    </div>

                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/75 dark:border-slate-800 p-3 flex items-start gap-2.5">
                      <MessageSquareText
                        className="w-4 h-4 text-[#174A7E] dark:text-blue-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <div className="min-w-0 space-y-0.5">
                        <p className="text-[11px] font-bold text-[#174A7E] dark:text-blue-400">
                          ملاحظة التلميذ
                        </p>
                        <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                          «لم أفهم طريقة جمع عددين نسبيين مختلفي الإشارة.»
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Problem & Solution Section */}
        <section
          id="problem-solution"
          aria-labelledby="problem-solution-heading"
          className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-10 sm:space-y-14"
        >
          <div className="max-w-2xl space-y-3">
            <h2
              id="problem-solution-heading"
              className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white [text-wrap:balance]"
            >
              من القلق والغموض إلى متابعة واضحة وهادئة
            </h2>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              لا يحتاج ولي الأمر إلى مراقبة كل ساعة؛ يكفيه أن يعرف بالضبط أين يجد ابنه صعوبة.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 items-stretch">
            <article className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 overflow-hidden flex flex-col">
              <div className="aspect-[16/10] w-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                {!problemImgFailed ? (
                  <img
                    src={problemStudyImg}
                    alt="تلميذ يواجه صعوبة في مراجعة درس الرياضيات بمفرده"
                    referrerPolicy="no-referrer"
                    onError={() => setProblemImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-sm text-slate-500">
                    صعوبة تحديد الدروس غير المفهومة
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8 space-y-5 flex-1">
                <h3 className="text-lg sm:text-xl font-bold text-[#0F172A] dark:text-white">
                  المشكلة التي يواجهها كثير من الأولياء
                </h3>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {PROBLEM_POINTS.map((item) => (
                    <li key={item.title} className="py-3.5 first:pt-0 last:pb-0 space-y-1">
                      <p className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                        {item.title}
                      </p>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.description}
                      </p>
                    </li>
                  ))}
                </ul>
              </div>
            </article>

            <article className="bg-white dark:bg-[#0F172A] rounded-2xl border border-[#174A7E]/30 dark:border-blue-500/30 overflow-hidden flex flex-col">
              <div className="aspect-[16/10] w-full bg-blue-50 dark:bg-slate-800 overflow-hidden">
                {!solutionImgFailed ? (
                  <img
                    src={solutionGuidanceImg}
                    alt="ولية أمر تساعد ابنتها في مراجعة درس بابتسامة ووضوح"
                    referrerPolicy="no-referrer"
                    onError={() => setSolutionImgFailed(true)}
                    className="w-full h-full object-cover object-center"
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-sm text-[#174A7E] dark:text-blue-300">
                    متابعة واضحة مع EduParent
                  </div>
                )}
              </div>

              <div className="p-6 sm:p-8 space-y-5 flex-1">
                <h3 className="text-lg sm:text-xl font-bold text-[#174A7E] dark:text-blue-400">
                  كيف يساعدك EduParent؟
                </h3>
                <ul className="divide-y divide-slate-100 dark:divide-slate-800">
                  {SOLUTION_POINTS.map((item) => (
                    <li key={item.title} className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3">
                      <span className="w-6 h-6 rounded-full bg-blue-50 dark:bg-blue-950/60 text-[#174A7E] dark:text-blue-400 flex items-center justify-center shrink-0 mt-0.5">
                        <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                      </span>
                      <div className="space-y-1">
                        <p className="text-sm font-bold text-[#0F172A] dark:text-slate-100">
                          {item.title}
                        </p>
                        <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.description}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              </div>
            </article>
          </div>
        </section>

        {/* How It Works Section */}
        <section
          id="how-it-works"
          aria-labelledby="how-it-works-heading"
          className="bg-white dark:bg-[#0D1526] border-y border-slate-200/80 dark:border-slate-800"
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20 space-y-10 sm:space-y-12">
            <div className="max-w-2xl space-y-3">
              <h2
                id="how-it-works-heading"
                className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white [text-wrap:balance]"
              >
                كيف يعمل EduParent؟
              </h2>
              <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                ثلاث خطوات بسيطة تربط التلميذ بولي أمره يومياً.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {HOW_IT_WORKS_STEPS.map((step) => {
                const Icon = step.icon;
                return (
                  <article
                    key={step.number}
                    className="rounded-2xl border border-slate-200/85 dark:border-slate-800 bg-[#F8FAFC] dark:bg-[#0F172A] p-6 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-4">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-mono text-sm font-semibold tabular-nums text-[#174A7E] dark:text-blue-400">
                          {step.number}
                        </span>
                        <div className="w-10 h-10 rounded-xl bg-blue-50 dark:bg-blue-950/60 text-[#174A7E] dark:text-blue-400 flex items-center justify-center">
                          <Icon className="w-5 h-5" aria-hidden="true" />
                        </div>
                      </div>
                      <h3 className="text-base font-bold text-[#0F172A] dark:text-white leading-snug">
                        {step.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {step.description}
                      </p>
                    </div>
                    {step.preview}
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* Final CTA Section */}
        <section className="max-w-6xl mx-auto px-4 sm:px-6 py-14 sm:py-20">
          <div className="rounded-3xl bg-gradient-to-l from-[#0F2744] via-[#174A7E] to-[#1D5B9A] px-6 py-12 sm:px-12 sm:py-16 text-white text-center space-y-6">
            <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold [text-wrap:balance] max-w-2xl mx-auto leading-tight">
              ابدأ اليوم متابعة دراسة ابنك بطريقة أبسط.
            </h2>
            <p className="text-sm sm:text-base text-blue-100/90 max-w-xl mx-auto leading-relaxed">
              تعرّف على الخطط المتاحة واختر ما يناسب عائلتك في أقل من دقيقة.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
              <button
                type="button"
                onClick={onNavigatePricing}
                className="min-h-[48px] px-8 py-3 rounded-xl bg-white hover:bg-blue-50 text-[#0F172A] text-sm sm:text-base font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap shadow-xs"
              >
                <span>اكتشف EduParent</span>
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090F1A]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-600 dark:text-slate-400">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sm text-[#0F172A] dark:text-white">EduParent</span>
            <span aria-hidden="true">·</span>
            <span>متابعة واضحة لفهم الدروس</span>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-5">
            <button
              type="button"
              onClick={onNavigatePricing}
              className="hover:text-[#174A7E] dark:hover:text-blue-400 font-medium cursor-pointer"
            >
              الاشتراكات
            </button>
            {onNavigatePrivacy && (
              <button
                type="button"
                onClick={onNavigatePrivacy}
                className="hover:text-[#174A7E] dark:hover:text-blue-400 font-medium cursor-pointer"
              >
                سياسة الخصوصية
              </button>
            )}
            {onNavigateTerms && (
              <button
                type="button"
                onClick={onNavigateTerms}
                className="hover:text-[#174A7E] dark:hover:text-blue-400 font-medium cursor-pointer"
              >
                شروط الاستخدام
              </button>
            )}
            {isAuthenticated && onNavigateDashboard ? (
              <button
                type="button"
                onClick={onNavigateDashboard}
                className="hover:text-[#174A7E] dark:hover:text-blue-400 font-medium cursor-pointer"
              >
                لوحة المتابعة
              </button>
            ) : (
              <button
                type="button"
                onClick={onNavigateLogin}
                className="hover:text-[#174A7E] dark:hover:text-blue-400 font-medium cursor-pointer"
              >
                تسجيل الدخول
              </button>
            )}
          </div>
        </div>
      </footer>
    </div>
  );
}
