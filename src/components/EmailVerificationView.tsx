import { useState } from 'react';
import { CheckCircle2, Loader2, LogOut, Mail, RefreshCw } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import { ThemeToggleButton } from './ThemeToggleButton';
import { EduParentLogo } from './student/EduIcons';

interface EmailVerificationViewProps {
  email: string;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onCheckVerified: () => Promise<void>;
  onResendVerification: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export function EmailVerificationView({
  email,
  theme,
  onToggleTheme,
  onCheckVerified,
  onResendVerification,
  onSignOut,
}: EmailVerificationViewProps) {
  const [isChecking, setIsChecking] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'info' | 'error'; text: string } | null>(null);

  const handleCheck = async () => {
    setFeedback(null);
    setIsChecking(true);
    try {
      await onCheckVerified();
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'لم يتم تأكيد البريد الإلكتروني بعد.',
      });
    } finally {
      setIsChecking(false);
    }
  };

  const handleResend = async () => {
    setFeedback(null);
    setIsResending(true);
    try {
      await onResendVerification();
      setFeedback({
        type: 'info',
        text: 'تم إرسال رابط تفعيل جديد إلى بريدك الإلكتروني.',
      });
    } catch (error) {
      setFeedback({
        type: 'error',
        text: error instanceof Error ? error.message : 'تعذّر إرسال رابط التفعيل حالياً.',
      });
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 flex flex-col justify-between transition-colors">
      <header className="w-full bg-gradient-to-l from-[#174A7E] to-[#101D30] dark:from-[#0F2745] dark:to-[#08101C] text-white px-5 pt-5 pb-12 rounded-b-[28px]">
        <div className="max-w-md mx-auto flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <EduParentLogo className="w-10 h-10" />
            <div className="min-w-0">
              <p className="text-base font-bold tracking-tight text-white leading-tight truncate">
                EduParent
              </p>
              <p className="text-xs text-blue-100/90 truncate">تعلم أفضل، متابعة أذكى</p>
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
            <button
              type="button"
              onClick={() => void onSignOut()}
              className="min-h-[40px] px-3.5 py-1.5 rounded-xl bg-white/12 hover:bg-white/20 text-white text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-start justify-center px-4 -mt-7 pb-8 sm:px-6">
        <section
          aria-labelledby="verify-heading"
          className="w-full max-w-[440px] bg-white dark:bg-[#131F31] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-8 shadow-sm space-y-6 text-center"
        >
          <div className="mx-auto w-12 h-12 rounded-xl bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-[#174A7E] dark:text-[#60A5FA] flex items-center justify-center">
            <Mail className="w-6 h-6" aria-hidden="true" />
          </div>

          <div className="space-y-2">
            <h1 id="verify-heading" className="text-xl font-bold text-slate-900 dark:text-white">
              تأكيد البريد الإلكتروني
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              أرسلنا رابط التفعيل إلى بريدك الإلكتروني:
            </p>
            <p className="text-sm font-mono font-medium text-slate-900 dark:text-slate-100" dir="ltr">
              {email}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed pt-1">
              افتح الرابط في صندوق الوارد (أو مجلد الرسائل غير المرغوب فيها)، ثم اضغط على زر التحقق أدناه.
            </p>
          </div>

          {feedback && (
            <div
              role="status"
              className={`p-3 rounded-xl border text-xs leading-relaxed flex items-center justify-center gap-2 ${
                feedback.type === 'info'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                  : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-800 text-red-900 dark:text-red-200'
              }`}
            >
              {feedback.type === 'info' && (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 dark:text-emerald-400 shrink-0" aria-hidden="true" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          <div className="space-y-3">
            <button
              type="button"
              onClick={() => void handleCheck()}
              disabled={isChecking}
              className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isChecking ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              )}
              <span>تم التفعيل، متابعة الدخول</span>
            </button>

            <button
              type="button"
              onClick={() => void handleResend()}
              disabled={isResending}
              className="w-full min-h-[44px] px-5 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 whitespace-nowrap"
            >
              {isResending && <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />}
              <span>إعادة إرسال رابط التفعيل</span>
            </button>
          </div>
        </section>
      </main>

      <footer className="py-5 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
        <span>التحقق من ملكية البريد يحمي حسابك وبياناتك.</span>
      </footer>
    </div>
  );
}
