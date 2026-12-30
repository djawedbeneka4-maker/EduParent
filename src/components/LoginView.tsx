import { useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  X,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { validateEmailPasswordForm, type AuthFormMode } from '../utils/authRules';
import { GoogleLogo } from './GoogleLogo';
import { ThemeToggleButton } from './ThemeToggleButton';
import { EduParentLogo } from './student/EduIcons';

interface LoginViewProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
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
  const [mode, setMode] = useState<AuthFormMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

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
        ? 'أنشئ حساباً جديداً بالاسم والبريد الإلكتروني وكلمة المرور للبدء فوراً.'
        : 'أدخل بريدك الإلكتروني لنرسل لك رابط إعادة تعيين كلمة المرور.';

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 flex flex-col justify-between transition-colors">
      <header className="w-full bg-gradient-to-l from-[#174A7E] to-[#101D30] dark:from-[#0F2745] dark:to-[#08101C] text-white px-5 pt-6 pb-14 rounded-b-[28px]">
        <div className="max-w-md mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <EduParentLogo className="w-11 h-11" />
            <div className="min-w-0">
              <p className="text-lg font-bold tracking-tight text-white leading-tight truncate">
                EduParent
              </p>
              <p className="text-xs text-blue-100/90 truncate">تعلم أفضل، متابعة أذكى</p>
            </div>
          </div>

          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
        </div>
      </header>

      <main className="flex-1 flex items-start justify-center px-4 -mt-8 pb-8 sm:px-6">
        <section
          aria-labelledby="login-heading"
          className="w-full max-w-[440px] bg-white dark:bg-[#131F31] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="space-y-1.5 text-center">
            <h1
              id="login-heading"
              className="text-2xl font-bold text-[#101D30] dark:text-white [text-wrap:balance]"
            >
              {headingText}
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{subtitleText}</p>
          </div>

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

          <form onSubmit={(e) => void handleSubmit(e)} noValidate className="space-y-4">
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
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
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
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-slate-900 dark:text-slate-100 text-left placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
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
                      className="text-xs font-medium text-[#174A7E] dark:text-[#60A5FA] hover:underline cursor-pointer whitespace-nowrap"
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
                    className="w-full min-h-[44px] pr-3.5 pl-11 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-slate-900 dark:text-slate-100 text-left placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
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
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] text-sm text-slate-900 dark:text-slate-100 text-left placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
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
              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
                <span className="shrink-0 mx-3 text-xs text-slate-400 dark:text-slate-500">أو</span>
                <div className="flex-grow border-t border-slate-200 dark:border-slate-700" />
              </div>

              <div className="space-y-2.5">
                <button
                  type="button"
                  onClick={() => {
                    setLocalError(null);
                    void onGoogleSignIn();
                  }}
                  disabled={isSubmitting}
                  className="w-full min-h-[46px] px-5 py-2.5 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] hover:bg-slate-50 dark:hover:bg-slate-800 active:bg-slate-100 text-slate-900 dark:text-slate-100 disabled:opacity-70 disabled:cursor-not-allowed transition-colors inline-flex items-center justify-center gap-3 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] focus-visible:ring-offset-2 whitespace-nowrap cursor-pointer"
                >
                  <GoogleLogo className="w-5 h-5 shrink-0" />
                  <span>المتابعة باستخدام Google</span>
                </button>

                <button
                  type="button"
                  disabled
                  aria-disabled="true"
                  title="تسجيل الدخول باستخدام Apple غير متاح حالياً"
                  className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/50 text-slate-500 dark:text-slate-400 cursor-not-allowed inline-flex items-center justify-center gap-2 text-xs font-medium whitespace-nowrap"
                >
                  <span>تسجيل الدخول باستخدام Apple (غير متاح حالياً)</span>
                </button>
              </div>
            </>
          )}

          <div className="pt-2 border-t border-slate-100 dark:border-slate-800 text-center text-xs text-slate-600 dark:text-slate-400">
            {mode === 'login' ? (
              <span>
                ليس لديك حساب؟{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="font-semibold text-[#174A7E] dark:text-[#60A5FA] hover:underline cursor-pointer"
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
                  className="font-semibold text-[#174A7E] dark:text-[#60A5FA] hover:underline cursor-pointer"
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
