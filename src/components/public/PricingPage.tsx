import { ArrowRight, Check, X } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { UserProfile } from '../../services/userService';
import {
  PLAN_CATALOG,
  formatSubscriptionStatusArabic,
  getEffectivePlan,
  getPlanRoute,
  type PlanId,
} from '../../utils/subscriptionPlans';
import { PublicHeader } from './PublicHeader';

interface PricingPageProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  isAuthenticated?: boolean;
  currentProfile?: UserProfile | null;
  onSelectPlan?: (planId: PlanId) => Promise<void> | void;
  onOpenPlanDetail: (planId: PlanId) => void;
  onNavigateLanding: () => void;
  onNavigateLogin: () => void;
  onNavigateDashboard?: () => void;
}

const COMPARISON_ROWS: ReadonlyArray<{
  label: string;
  free: string;
  pro: string;
  premium: string;
}> = [
  {
    label: 'إنشاء حساب ومتابعة الدروس',
    free: 'متاح',
    pro: 'متاح',
    premium: 'متاح',
  },
  {
    label: 'تحديد الدروس المفهومة وغير المفهومة',
    free: 'متاح',
    pro: 'متاح',
    premium: 'متاح',
  },
  {
    label: 'إضافة ملاحظات وطلبات مساعدة',
    free: 'متاح',
    pro: 'متاح',
    premium: 'متاح',
  },
  {
    label: 'عدد التلاميذ المرتبطين',
    free: 'تلميذ واحد فقط',
    pro: 'تلميذ واحد فقط',
    premium: 'تلميذ واحد أو أكثر',
  },
  {
    label: 'الوصول إلى الكتب المدرسية PDF',
    free: 'غير متاح',
    pro: 'متاح',
    premium: 'متاح',
  },
];

export function PricingPage({
  theme,
  onToggleTheme,
  isAuthenticated = false,
  currentProfile = null,
  onOpenPlanDetail,
  onNavigateLanding,
  onNavigateLogin,
  onNavigateDashboard,
}: PricingPageProps) {
  const activePlan = getEffectivePlan(currentProfile);

  const handleLinkClick = (
    event: React.MouseEvent<HTMLAnchorElement>,
    handler: () => void,
  ) => {
    if (
      event.defaultPrevented ||
      event.button !== 0 ||
      event.metaKey ||
      event.ctrlKey ||
      event.shiftKey ||
      event.altKey
    ) {
      return;
    }
    event.preventDefault();
    handler();
  };

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 flex flex-col transition-colors">
      <PublicHeader
        theme={theme}
        onToggleTheme={onToggleTheme}
        activeRoute="pricing"
        isAuthenticated={isAuthenticated}
        onNavigateLanding={onNavigateLanding}
        onNavigatePricing={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        onNavigateLogin={onNavigateLogin}
        onNavigateDashboard={onNavigateDashboard}
      />

      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-8">
        {/* Back link & heading */}
        <div className="space-y-3">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, onNavigateLanding)}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174A7E] dark:text-blue-300 hover:underline cursor-pointer"
          >
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
            <span>العودة إلى الصفحة الرئيسية</span>
          </a>

          <div className="max-w-2xl space-y-2">
            <h1 className="text-3xl sm:text-4xl font-bold text-[#101D30] dark:text-white [text-wrap:balance]">
              اختر الخطة المناسبة لعائلتك
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
              قارن بين خطط <bdi dir="ltr">Free</bdi> و<bdi dir="ltr">Pro</bdi> و<bdi dir="ltr">Premium</bdi> واضغط على أي خطة لعرض كامل مميزاتها.
            </p>
          </div>
        </div>

        {isAuthenticated && currentProfile && (
          <p className="text-xs sm:text-sm font-medium text-slate-700 dark:text-slate-300">
            حالة حسابك الحالية:{' '}
            <span className="font-bold text-[#174A7E] dark:text-blue-300">
              {formatSubscriptionStatusArabic(currentProfile)}
            </span>
          </p>
        )}

        {/* 3 Aligned Pricing Cards */}
        <section aria-label="خطط الاشتراك" className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
          {PLAN_CATALOG.map((plan) => {
            const isCurrentActive = isAuthenticated && activePlan === plan.id;
            const planRoute = getPlanRoute(plan.id);

            return (
              <article
                key={plan.id}
                className={`rounded-3xl p-5 sm:p-6 flex flex-col justify-between gap-5 transition-shadow ${
                  plan.highlighted
                    ? 'bg-white dark:bg-[#132238] border-2 border-[#174A7E] dark:border-[#60A5FA] shadow-md'
                    : 'bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 shadow-xs'
                }`}
              >
                <div className="space-y-4">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-xl font-bold text-[#101D30] dark:text-white" dir="ltr">
                        {plan.name}
                      </h2>
                      {plan.highlighted && (
                        <span className="text-[11px] font-bold text-[#174A7E] dark:text-blue-300">
                          مناسبة للعائلات
                        </span>
                      )}
                      {!plan.highlighted && isCurrentActive && (
                        <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-400">
                          خطتك الحالية
                        </span>
                      )}
                    </div>
                    <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                      {plan.tagline}
                    </p>
                  </div>

                  <div className="border-y border-slate-100 dark:border-slate-800 py-3 space-y-1">
                    <p className="text-2xl sm:text-[1.75rem] font-bold text-[#101D30] dark:text-white">
                      {plan.priceLabel}
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">{plan.priceNote}</p>
                  </div>

                  <ul className="space-y-2.5">
                    {plan.features.map((feature) => (
                      <li key={feature.text} className="flex items-start gap-2.5 text-sm leading-snug">
                        {feature.included ? (
                          <span className="w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                            <Check className="w-3.5 h-3.5 stroke-[2.5]" aria-hidden="true" />
                          </span>
                        ) : (
                          <span className="w-5 h-5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-400 dark:text-slate-500 flex items-center justify-center shrink-0 mt-0.5">
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        )}
                        <span
                          className={
                            feature.included
                              ? 'text-slate-800 dark:text-slate-200'
                              : 'text-slate-400 dark:text-slate-500 line-through'
                          }
                        >
                          {feature.text}
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="space-y-2 pt-2">
                  <a
                    href={planRoute}
                    onClick={(e) => handleLinkClick(e, () => onOpenPlanDetail(plan.id))}
                    className={`w-full min-h-[46px] px-5 py-2.5 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap ${
                      plan.highlighted
                        ? 'bg-[#174A7E] hover:bg-[#103861] text-white'
                        : plan.id === 'pro'
                          ? 'bg-[#E8F1FA] hover:bg-[#D7E6F5] dark:bg-[#1A3554] dark:hover:bg-[#23456D] text-[#174A7E] dark:text-blue-100'
                          : 'border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#101D30] dark:text-white'
                    }`}
                  >
                    <span>
                      {plan.id === 'free' ? 'عرض خطة Free' : plan.id === 'pro' ? 'عرض خطة Pro' : 'عرض خطة Premium'}
                    </span>
                  </a>
                </div>
              </article>
            );
          })}
        </section>

        {/* Clean Comparison Matrix */}
        <section aria-labelledby="comparison-heading" className="space-y-3 sm:space-y-4 pt-2">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2
              id="comparison-heading"
              className="text-xl font-bold text-[#101D30] dark:text-white"
            >
              مقارنة سريعة بين الخطط
            </h2>
            <p className="sm:hidden text-[11px] font-medium text-slate-500 dark:text-slate-400">
              اسحب أفقياً لعرض كامل الجدول
            </p>
          </div>
          <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200 dark:border-slate-700/80 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-right border-collapse text-sm min-w-[540px]">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-700/80 bg-[#F8FAFD] dark:bg-[#0E1929] text-xs font-bold text-slate-700 dark:text-slate-200">
                    <th className="py-3.5 px-5">الميزة</th>
                    <th className="py-3.5 px-4 text-center" dir="ltr">Free</th>
                    <th className="py-3.5 px-4 text-center" dir="ltr">Pro</th>
                    <th className="py-3.5 px-4 text-center text-[#174A7E] dark:text-blue-300" dir="ltr">
                      Premium
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {COMPARISON_ROWS.map((row) => (
                    <tr key={row.label} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40">
                      <td className="py-3.5 px-5 font-medium text-[#101D30] dark:text-slate-100">
                        {row.label}
                      </td>
                      <td className="py-3.5 px-4 text-center text-xs text-slate-600 dark:text-slate-300">
                        {row.free}
                      </td>
                      <td className="py-3.5 px-4 text-center text-xs text-slate-700 dark:text-slate-200 font-medium">
                        {row.pro}
                      </td>
                      <td className="py-3.5 px-4 text-center text-xs text-[#174A7E] dark:text-blue-300 font-semibold">
                        {row.premium}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1320]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span>EduParent · تعلم أفضل، متابعة أذكى</span>
          {!isAuthenticated && (
            <button
              type="button"
              onClick={onNavigateLogin}
              className="font-semibold text-[#174A7E] dark:text-blue-300 hover:underline cursor-pointer"
            >
              لديك حساب بالفعل؟ تسجيل الدخول
            </button>
          )}
        </div>
      </footer>
    </div>
  );
}
