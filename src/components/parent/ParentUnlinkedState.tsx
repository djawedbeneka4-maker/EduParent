import { useState } from 'react';
import { CheckCircle2, KeyRound, Loader2, UserPlus, Users } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { UserProfile } from '../../services/userService';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { EduParentLogo } from '../student/EduIcons';

interface ParentUnlinkedStateProps {
  profile: UserProfile;
  linksLoading?: boolean;
  pendingCount?: number;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onOpenAccountTab: () => void;
  embeddedInWorkspace?: boolean;
}

export function ParentUnlinkedState({
  profile,
  linksLoading = false,
  pendingCount = 0,
  theme,
  onToggleTheme,
  onOpenAccountTab,
  embeddedInWorkspace = false,
}: ParentUnlinkedStateProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const fullName = (profile.nickname || profile.displayName || 'ولي أمر').trim();
  const avatarInitial = fullName.charAt(0).toUpperCase() || 'و';

  return (
    <div
      className={
        embeddedInWorkspace
          ? 'text-[#0F172A] dark:text-slate-100'
          : 'min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 pb-24 transition-colors'
      }
    >
      {!embeddedInWorkspace && (
        <header className="border-b border-slate-200/85 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
          <div className="max-w-5xl mx-auto px-3 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
                <EduParentLogo className="w-7 h-7" />
              </div>
              <div className="min-w-0 leading-tight">
                <p className="text-base font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap">
                  EduParent
                </p>
                <p className="hidden min-[420px]:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  مساحة ولي الأمر
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {theme && onToggleTheme && (
                <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
              )}

              <button
                type="button"
                onClick={onOpenAccountTab}
                aria-label="الانتقال إلى حسابي"
                className="flex items-center gap-2.5 text-right cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] rounded-xl p-1"
              >
                <div className="w-9 h-9 rounded-xl border border-slate-200 dark:border-slate-700 overflow-hidden bg-[#174A7E] text-white font-bold text-xs flex items-center justify-center shrink-0">
                  {profile.photoURL && !avatarFailed ? (
                    <img
                      src={profile.photoURL}
                      alt={fullName}
                      referrerPolicy="no-referrer"
                      onError={() => setAvatarFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span>{avatarInitial}</span>
                  )}
                </div>
              </button>
            </div>
          </div>
        </header>
      )}

      <main data-clarity-mask="true" className="max-w-3xl mx-auto px-3.5 sm:px-6 pt-8 sm:pt-14 pb-8">
        <section
          aria-labelledby="unlinked-parent-heading"
          className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/90 dark:border-slate-800 shadow-xs p-6 sm:p-10 text-center space-y-6"
        >
          {linksLoading ? (
            <div className="py-8 flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
              <Loader2 className="w-7 h-7 animate-spin text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
              <p className="text-sm font-medium">جارٍ التحقق من التلاميذ المرتبطين بالحساب...</p>
            </div>
          ) : (
            <>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-blue-50 dark:bg-blue-950/50 border border-blue-200/70 dark:border-blue-800/60 flex items-center justify-center text-[#174A7E] dark:text-blue-400">
                <Users className="w-7 h-7" aria-hidden="true" />
              </div>

              <div className="space-y-2 max-w-md mx-auto">
                <h1
                  id="unlinked-parent-heading"
                  className="text-lg sm:text-2xl font-bold text-[#0F172A] dark:text-white [text-wrap:balance]"
                >
                  اربط حساب ابنك للبدء في المتابعة
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  لا يظهر أي فهرس دراسي قبل ربط حسابك بتلميذ واحد على الأقل. بمجرد ربط ابنك ستظهر
                  مواده وملاحظاته هنا تلقائياً.
                </p>
              </div>

              {pendingCount > 0 && (
                <p className="max-w-md mx-auto rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-4 py-3 text-xs font-semibold text-amber-800 dark:text-amber-200">
                  لديك {pendingCount} طلب ربط بانتظار موافقتك في صفحة «حسابي».
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-right max-w-xl mx-auto pt-1">
                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#174A7E] dark:text-blue-400">
                    <KeyRound className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>1. أنشئ الرمز</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    افتح تبويب «حسابي» وأصدر رمز ربط مؤقتاً.
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-[#174A7E] dark:text-blue-400">
                    <UserPlus className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>2. يُدخله التلميذ</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    يكتب ابنك الرمز داخل حسابه لإرسال طلب الربط.
                  </p>
                </div>

                <div className="rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 p-3.5 space-y-1.5">
                  <div className="flex items-center gap-1.5 text-xs font-bold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>3. وافق وتابع</span>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 leading-relaxed">
                    توافق على الطلب لتظهر دروسه وصعوباته فوراً.
                  </p>
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={onOpenAccountTab}
                  className="min-h-[46px] px-7 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>ربط تلميذ الآن</span>
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
