import { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CreditCard,
  Loader2,
  Lock,
  Tag,
} from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { UserProfile } from '../../services/userService';
import {
  formatSubscriptionStatusArabic,
  getEffectivePlan,
  getPlanCatalogEntry,
  getPlanDetail,
  type PlanId,
} from '../../utils/subscriptionPlans';
import { PublicHeader } from './PublicHeader';

interface PlanDetailPageProps {
  planId: PlanId;
  theme: ThemeMode;
  onToggleTheme: () => void;
  isAuthenticated?: boolean;
  currentProfile?: UserProfile | null;
  onSelectPlan: (planId: PlanId) => Promise<void> | void;
  onNavigateLanding: () => void;
  onNavigatePricing: () => void;
  onNavigatePlan: (planId: PlanId) => void;
  onNavigateLogin: () => void;
  onNavigateDashboard?: () => void;
}

export function PlanDetailPage({
  planId,
  theme,
  onToggleTheme,
  isAuthenticated = false,
  currentProfile = null,
  onSelectPlan,
  onNavigateLanding,
  onNavigatePricing,
  onNavigatePlan,
  onNavigateLogin,
  onNavigateDashboard,
}: PlanDetailPageProps) {
  const [isBusy, setIsBusy] = useState(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const detail = getPlanDetail(planId);
  const catalog = getPlanCatalogEntry(planId);
  const activePlan = getEffectivePlan(currentProfile);
  const isCurrentActive = isAuthenticated && activePlan === planId;
  const isPendingRequest =
    isAuthenticated &&
    currentProfile?.subscriptionStatus === 'pending_payment' &&
    currentProfile.requestedPlan === planId;

  const isFree = planId === 'free';
  const billing = detail.billing;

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

  const handleProceed = async () => {
    if (isCurrentActive) {
      onNavigateDashboard?.();
      return;
    }
    setStatusError(null);
    setIsBusy(true);
    try {
      await onSelectPlan(planId);
    } catch (error) {
      setStatusError(
        error instanceof Error ? error.message : 'تعذّر متابعة اختيار هذه الخطة حالياً.',
      );
    } finally {
      setIsBusy(false);
    }
  };

  const primaryCtaLabel = isCurrentActive
    ? 'خطتك الحالية — العودة إلى لوحة المتابعة'
    : detail.ctaLabel;

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 flex flex-col transition-colors">
      <PublicHeader
        theme={theme}
        onToggleTheme={onToggleTheme}
        activeRoute="pricing"
        isAuthenticated={isAuthenticated}
        onNavigateLanding={onNavigateLanding}
        onNavigatePricing={onNavigatePricing}
        onNavigateLogin={onNavigateLogin}
        onNavigateDashboard={onNavigateDashboard}
      />

      <main className="flex-1 max-w-2xl w-full mx-auto px-4 sm:px-6 py-8 sm:py-12 space-y-6">
        {/* Top back navigation & sibling plan switchers */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <a
            href="/pricing"
            onClick={(e) => handleLinkClick(e, onNavigatePricing)}
            className="inline-flex items-center gap-1.5 min-h-[38px] text-sm font-semibold text-[#174A7E] dark:text-blue-300 hover:underline cursor-pointer"
          >
            <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>العودة إلى صفحة الاشتراكات</span>
          </a>

          <div className="flex flex-wrap items-center gap-4">
            {detail.otherPlans.map((other) => (
              <a
                key={other.id}
                href={other.route}
                onClick={(e) => handleLinkClick(e, () => onNavigatePlan(other.id))}
                className="inline-flex items-center gap-1.5 min-h-[38px] text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300 hover:text-[#174A7E] dark:hover:text-blue-300 transition-colors cursor-pointer"
              >
                <span>{other.label}</span>
                <ArrowLeft className="w-4 h-4 shrink-0" aria-hidden="true" />
              </a>
            ))}
          </div>
        </div>

        {/* Centered Payment / Plan Summary Screen */}
        <section
          aria-labelledby="plan-detail-heading"
          className="w-full max-w-lg mx-auto"
        >
          <div className="rounded-3xl bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700/80 p-5 sm:p-7 shadow-sm space-y-5 sm:space-y-6">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 dark:border-slate-800 pb-4">
              <div>
                <h1
                  id="plan-detail-heading"
                  className="text-xl font-bold text-[#101D30] dark:text-white"
                >
                  ملخص خطة <bdi dir="ltr">{catalog.name}</bdi>
                </h1>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {catalog.studentLimitLabel}
                </p>
              </div>
              <span className="text-xs font-semibold text-[#174A7E] dark:text-blue-300 shrink-0">
                {isCurrentActive
                  ? 'مفعّلة'
                  : isPendingRequest
                    ? 'جاهزة للتفعيل'
                    : isFree
                      ? 'مجانية'
                      : 'مجانية حالياً'}
              </span>
            </div>

              {/* Price display */}
              <div className="space-y-1.5">
                <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                  {isFree ? 'السعر' : 'التكلفة الحالية'}
                </p>
                <p className="text-3xl font-bold text-[#101D30] dark:text-white">
                  {billing.priceAmount !== null && billing.currency
                    ? `${billing.priceAmount} ${billing.currency}`
                    : catalog.priceLabel}
                </p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {billing.billingCycleLabel ?? catalog.priceNote}
                </p>
              </div>

              {/* Paid plan readiness slots */}
              {!isFree && (
                <>
                  <div className="rounded-2xl bg-[#F8FAFD] dark:bg-[#0E1929] border border-slate-200/80 dark:border-slate-700/70 p-4 space-y-1.5">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#101D30] dark:text-slate-100">
                      <Tag className="w-4 h-4 text-[#3979B9] dark:text-blue-300 shrink-0" aria-hidden="true" />
                      <span>العروض الترويجية</span>
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                      {billing.promotion.active && billing.promotion.label
                        ? billing.promotion.label
                        : 'لا توجد عروض ترويجية مفعّلة حالياً.'}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <label
                      htmlFor={`promo-code-${planId}`}
                      className="block text-xs font-bold text-slate-700 dark:text-slate-200"
                    >
                      كود الخصم (غير مفعّل حالياً)
                    </label>
                    <div className="flex flex-col min-[360px]:flex-row items-stretch min-[360px]:items-center gap-2">
                      <input
                        id={`promo-code-${planId}`}
                        type="text"
                        disabled={!billing.discountCodeEnabled}
                        readOnly={!billing.discountCodeEnabled}
                        placeholder="سيتاح إدخال كود الخصم لاحقاً"
                        className="flex-1 min-w-0 min-h-[42px] px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-[#0D1626] text-xs text-slate-500 dark:text-slate-400 placeholder:text-slate-400 dark:placeholder:text-slate-500 cursor-not-allowed"
                      />
                      <button
                        type="button"
                        disabled={!billing.discountCodeEnabled}
                        className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-xs font-semibold text-slate-400 dark:text-slate-500 cursor-not-allowed whitespace-nowrap shrink-0"
                      >
                        تطبيق
                      </button>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-emerald-50/80 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/70 p-3.5 flex items-center gap-2.5 text-xs font-semibold text-emerald-900 dark:text-emerald-200">
                    <CreditCard className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>لا يوجد دفع حالياً — يتم تفعيل الخطة في حسابك فوراً عند الضغط على زر الاختيار.</span>
                  </div>
                </>
              )}

              {isAuthenticated && currentProfile && (
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  حالة حسابك الحالية:{' '}
                  <span className="font-bold text-[#174A7E] dark:text-blue-300">
                    {formatSubscriptionStatusArabic(currentProfile)}
                  </span>
                </p>
              )}

              {statusError && (
                <div
                  role="alert"
                  className="rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800/70 p-3 text-xs font-medium text-red-900 dark:text-red-200"
                >
                  {statusError}
                </div>
              )}

              {/* Primary action & back to pricing */}
              <div className="space-y-3 pt-1">
                <button
                  type="button"
                  onClick={() => void handleProceed()}
                  disabled={isBusy}
                  className="w-full min-h-[48px] px-5 py-3 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
                >
                  {isBusy && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                  <span>{primaryCtaLabel}</span>
                </button>

                <a
                  href="/pricing"
                  onClick={(e) => handleLinkClick(e, onNavigatePricing)}
                  className="w-full min-h-[44px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] hover:bg-slate-50 dark:hover:bg-slate-800 text-[#101D30] dark:text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
                >
                  <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>العودة إلى صفحة الاشتراكات</span>
                </a>

                <p className="flex items-center justify-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                  <Lock className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>لا توجد أي رسوم أو التزام مالي في الوقت الحالي</span>
                </p>
              </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#0B1320]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 py-7 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
          <span>EduParent · تعلم أفضل، متابعة أذكى</span>
          <div className="flex flex-wrap items-center gap-5">
            <a
              href="/pricing"
              onClick={(e) => handleLinkClick(e, onNavigatePricing)}
              className="hover:text-[#174A7E] dark:hover:text-blue-300 font-medium cursor-pointer"
            >
              الاشتراكات
            </a>
            {detail.otherPlans.map((other) => (
              <a
                key={other.id}
                href={other.route}
                onClick={(e) => handleLinkClick(e, () => onNavigatePlan(other.id))}
                className="hover:text-[#174A7E] dark:hover:text-blue-300 font-medium cursor-pointer"
              >
                {other.label}
              </a>
            ))}
            {!isAuthenticated && (
              <button
                type="button"
                onClick={onNavigateLogin}
                className="font-semibold text-[#174A7E] dark:text-blue-300 hover:underline cursor-pointer"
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
