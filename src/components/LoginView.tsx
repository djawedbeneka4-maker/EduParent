import { useEffect, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { validateEmailPasswordForm, type AuthFormMode } from '../utils/authRules';
import type { PlanId } from '../utils/subscriptionPlans';
import { GoogleLogo } from './GoogleLogo';
import { ThemeToggleButton } from './ThemeToggleButton';
import { EduParentLogo } from './student/EduIcons';

interface LoginViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  initialMode?: AuthFormMode;
  selectedPlan?: PlanId | null;
  onOpenLanding?: () => void;
  onOpenPricing?: () => void;
  onGoogleSignIn: () => Promise<void>;
  onEmailSignIn: (email: string, password: string) => Promise<void>;
  onEmailSignUp: (displayName: string, email: string, password: string) => Promise<void>;
  onResetPassword: (email: string) => Promise<void>;
  isSubmitting: boolean;
  googleAuthAvailable?: boolean;
  errorMessage: string | null;
  infoMessage: string | null;
  onDismissMessages: () => void;
}

export function LoginView({
  theme,
  onToggleTheme,
  initialMode = 'login',
  selectedPlan = null,
  onOpenLanding,
  onOpenPricing,
  onGoogleSignIn,
  onEmailSignIn,
  onEmailSignUp,
  onResetPassword,
  isSubmitting,
  googleAuthAvailable = true,
  errorMessage,
  infoMessage,
  onDismissMessages,
}: LoginViewProps) {
  const [mode, setMode] = useState<AuthFormMode>(initialMode);
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  useEffect(() => {
    setMode(initialMode);
    setLocalError(null);
  }, [initialMode]);

  const activeError = localError ?? errorMessage;

  const switchMode = (nextMode: AuthFormMode) => {
    setMode(nextMode);
    setLocalError(null);
    setPassword('');
    setConfirmPassword('');
    setShowPassword(false);
    onDismissMessages();
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setLocalError(null);
    onDismissMessages();

    const validation = validateEmailPasswordForm({
      mode,
      displayName,
      email,
      password,
      confirmPassword,
    });

    if (!validation.valid) {
      setLocalError(validation.error);
      return;
    }

    if (mode === 'login') {
      await onEmailSignIn(validation.sanitized.email, validation.sanitized.password);
    } else if (mode === 'register') {
      await onEmailSignUp(
        validation.sanitized.displayName,
        validation.sanitized.email,
        validation.sanitized.password,
      );
    } else {
      await onResetPassword(validation.sanitized.email);
    }
  };

  const headingText =
    mode === 'login'
      ? 'تسجيل الدخول'
      : mode === 'register'
        ? 'إنشاء حساب جديد'
        : 'استعادة كلمة المرور';

  const subtitleText =
    mode === 'login'
      ? googleAuthAvailable
        ? 'سجّل دخولك بالبريد الإلكتروني وكلمة المرور أو عبر حساب جوجل.'
        : 'سجّل دخولك بالبريد الإلكتروني وكلمة المرور لمتابعة الدروس بأمان.'
      : mode === 'register'
        ? 'أنشئ حساباً جديداً للبدء في متابعة الدروس فوراً.'
        : 'أدخل بريدك الإلكتروني لنرسل لك رابط إعادة تعيين كلمة المرور.';

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 flex flex-col justify-between transition-colors">
      <header className="w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            {onOpenLanding ? (
              <button
                type="button"
                onClick={onOpenLanding}
                aria-label="العودة إلى الصفحة الرئيسية"
                className="flex items-center gap-2.5 min-w-0 text-right cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
              >
                <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
                  <EduParentLogo className="w-7 h-7" />
                </div>
                <div className="min-w-0 leading-tight">
                  <span className="block text-base font-bold tracking-tight text-[#0F172A] dark:text-white truncate">
                    EduParent
                  </span>
                  <span className="hidden min-[380px]:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    تعلم أفضل، متابعة أذكى
                  </span>
                </div>
              </button>
            ) : (
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
                  <EduParentLogo className="w-7 h-7" />
                </div>
                <div className="min-w-0 leading-tight">
                  <span className="block text-base font-bold tracking-tight text-[#0F172A] dark:text-white truncate">
                    EduParent
                  </span>
                  <span className="hidden min-[380px]:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    تعلم أفضل، متابعة أذكى
                  </span>
                </div>
              </div>
            )}
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {onOpenPricing && (
              <button
                type="button"
                onClick={onOpenPricing}
                className="hidden sm:inline-flex min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                الاشتراكات
              </button>
            )}
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-3.5 py-8 sm:px-6 sm:py-12">
        <section
          aria-labelledby="login-heading"
          className="w-full max-w-[440px] bg-white dark:bg-[#0F172A] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-8 shadow-sm space-y-6"
        >
          {(onOpenLanding || onOpenPricing) && (
            <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#174A7E] dark:text-blue-400">
              {onOpenLanding ? (
                <button
                  type="button"
                  onClick={onOpenLanding}
                  className="inline-flex items-center gap-1 hover:underline cursor-pointer whitespace-nowrap"
                >
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>العودة للرئيسية</span>
                </button>
              ) : (
                <span />
              )}
              {onOpenPricing && (
                <button
                  type="button"
                  onClick={onOpenPricing}
                  className="sm:hidden hover:underline cursor-pointer whitespace-nowrap"
                >
                  عرض الخطط
                </button>
              )}
            </div>
          )}

          {mode !== 'reset' && (
            <div
              role="tablist"
              aria-label="وضع الحساب"
              className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'login'}
                onClick={() => switchMode('login')}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-[#17253B] text-[#0F172A] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`min-h-[40px] rounded-lg text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-[#17253B] text-[#0F172A] dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-[#0F172A] dark:hover:text-white'
                }`}
              >
                حساب جديد
              </button>
            </div>
          )}

          <div className="space-y-1.5 text-center">
            <h1
              id="login-heading"
              className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white [text-wrap:balance]"
            >
              {headingText}
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {subtitleText}
            </p>
          </div>

          {mode !== 'reset' && (selectedPlan === 'pro' || selectedPlan === 'premium') && (
            <div className="rounded-xl bg-blue-50/80 dark:bg-blue-950/35 border border-blue-200/80 dark:border-blue-800/60 px-3.5 py-2.5 text-center text-xs font-semibold text-[#174A7E] dark:text-blue-300">
              الخطة المختارة: <bdi dir="ltr">{selectedPlan === 'premium' ? 'Premium' : 'Pro'}</bdi> — سيتم تفعيلها مجاناً في حسابك فور المتابعة.
            </div>
          )}

          {activeError && (
            <div
              role="alert"
              className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/50 border border-red-200 dark:border-red-800/70 text-red-900 dark:text-red-200"
            >
              <div className="flex items-start gap-2.5">
                <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-xs sm:text-sm leading-relaxed">{activeError}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setLocalError(null);
                  onDismissMessages();
                }}
                aria-label="إغلاق رسالة الخطأ"
                className="p-1 rounded-md text-red-700 dark:text-red-300 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          {infoMessage && (
            <div
              role="status"
              className="flex items-start justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800/70 text-emerald-950 dark:text-emerald-200"
            >
              <div className="flex items-start gap-2.5">
                <CheckCircle2
                  className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="text-xs sm:text-sm leading-relaxed">{infoMessage}</p>
              </div>
              <button
                type="button"
                onClick={onDismissMessages}
                aria-label="إغلاق الإشعار"
                className="p-1 rounded-md text-emerald-700 dark:text-emerald-300 hover:bg-emerald-100 dark:hover:bg-emerald-900/40 transition-colors shrink-0"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          )}

          <form
            onSubmit={(e) => void handleSubmit(e)}
            noValidate
            data-clarity-mask="true"
            className="space-y-4"
          >
            {mode === 'register' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                  الاسم الكامل
                </label>
                <input
                  id="auth-name"
                  type="text"
                  autoComplete="name"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="أدخل اسمك الكامل"
                  disabled={isSubmitting}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-sm font-medium text-slate-800 dark:text-slate-200">
                البريد الإلكتروني
              </label>
              <input
                id="auth-email"
                type="email"
                dir="ltr"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@example.com"
                disabled={isSubmitting}
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 text-left placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
              />
            </div>

            {mode !== 'reset' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    htmlFor="auth-password"
                    className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                  >
                    كلمة المرور
                  </label>
                  {mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('reset')}
                      className="text-xs font-medium text-[#174A7E] dark:text-blue-400 hover:underline cursor-pointer whitespace-nowrap"
                    >
                      نسيت كلمة المرور؟
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    dir="ltr"
                    autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    disabled={isSubmitting}
                    className="w-full min-h-[44px] pr-3.5 pl-11 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 text-left placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                    className="absolute inset-y-0 left-0 px-3 flex items-center text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Eye className="w-4 h-4" aria-hidden="true" />
                    )}
                  </button>
                </div>
                {mode === 'register' && (
                  <p className="text-xs text-slate-500 dark:text-slate-400">8 أحرف على الأقل.</p>
                )}
              </div>
            )}

            {mode === 'register' && (
              <div className="space-y-1.5">
                <label
                  htmlFor="auth-confirm-password"
                  className="block text-sm font-medium text-slate-800 dark:text-slate-200"
                >
                  تأكيد كلمة المرور
                </label>
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  dir="ltr"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="••••••••"
                  disabled={isSubmitting}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 text-sm text-slate-900 dark:text-slate-100 text-left placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] focus-visible:ring-offset-2 whitespace-nowrap"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
              <span>
                {mode === 'login'
                  ? 'تسجيل الدخول'
                  : mode === 'register'
                    ? 'إنشاء الحساب'
                    : 'إرسال رابط إعادة التعيين'}
              </span>
            </button>
          </form>

          {mode !== 'reset' && googleAuthAvailable && (
            <>
              <div className="relative flex items-center py-0.5">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
                <span className="shrink-0 mx-3 text-xs text-slate-400 dark:text-slate-500">أو</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-800" />
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    void onGoogleSignIn();
                  }}
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800 active:bg-slate-100 text-slate-900 dark:text-slate-100 disabled:opacity-70 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
                >
                  <GoogleLogo className="w-5 h-5 shrink-0" />
                  <span>المتابعة باستخدام Google</span>
                </button>

                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="تسجيل الدخول باستخدام Apple غير متاح حالياً"
                  className="w-full min-h-[42px] px-3 sm:px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400 cursor-not-allowed inline-flex items-center justify-center gap-2 text-xs font-medium text-center leading-snug"
                >
                  <span>تسجيل الدخول باستخدام Apple (غير متاح حالياً)</span>
                </button>
              </div>
            </>
          )}

          <div className="pt-3 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login' ? (
              <span>
                ليس لديك حساب؟{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-[#174A7E] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  إنشاء حساب جديد
                </button>
              </span>
            ) : (
              <span>
                لديك حساب بالفعل؟{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-semibold text-[#174A7E] dark:text-blue-400 hover:underline cursor-pointer"
                >
                  العودة لتسجيل الدخول
                </button>
              </span>
            )}
          </div>
        </section>
      </main>

      <footer className="py-4 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
        <span>EduParent · تعلم أفضل، متابعة أذكى</span>
      </footer>
    </div>
  );
}
