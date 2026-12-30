import { useState } from 'react';
import { Loader2, UserPlus, Users } from 'lucide-react';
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
}

export function ParentUnlinkedState({
  profile,
  linksLoading = false,
  pendingCount = 0,
  theme,
  onToggleTheme,
  onOpenAccountTab,
}: ParentUnlinkedStateProps) {
  const [avatarFailed, setAvatarFailed] = useState(false);

  const fullName = (profile.nickname || profile.displayName || 'ولي أمر').trim();
  const avatarInitial = fullName.charAt(0).toUpperCase() || 'و';

  return (
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 pb-28 transition-colors">
      <header className="bg-gradient-to-l from-[#102642] via-[#174A7E] to-[#101D30] dark:from-[#0C1D34] dark:via-[#123359] dark:to-[#08101C] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <EduParentLogo className="w-11 h-11" />
            <div className="min-w-0">
              <p className="text-lg sm:text-xl font-bold tracking-tight text-white leading-tight truncate">
                EduParent
              </p>
              <p className="text-[11px] sm:text-xs text-blue-100/85 truncate">
                تعلم أفضل، متابعة أذكى
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            {theme && onToggleTheme && (
              <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
            )}

            <button
              type="button"
              onClick={onOpenAccountTab}
              aria-label="الانتقال إلى حسابي"
              className="flex items-center gap-3 text-left cursor-pointer group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-xl py-1 px-1.5"
            >
              <div className="hidden sm:block text-left leading-tight">
                <p className="text-xs sm:text-sm font-bold text-white truncate max-w-[140px]">
                  {fullName}
                </p>
                <p className="text-[10px] text-blue-200/75 mt-0.5">حساب ولي أمر</p>
              </div>

              <div className="w-11 h-11 rounded-full border-2 border-white/40 overflow-hidden bg-[#3979B9] text-white font-bold text-sm flex items-center justify-center shrink-0 group-hover:border-white transition-colors">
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

      <main className="max-w-3xl mx-auto px-4 sm:px-6 pt-10 sm:pt-14">
        <section
          aria-labelledby="unlinked-parent-heading"
          className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-sm p-7 sm:p-10 text-center space-y-5"
        >
          {linksLoading ? (
            <div className="py-6 flex flex-col items-center gap-3 text-slate-600 dark:text-slate-300">
              <Loader2 className="w-7 h-7 animate-spin text-[#174A7E] dark:text-[#60A5FA]" aria-hidden="true" />
              <p className="text-sm font-medium">جارٍ التحقق من التلاميذ المرتبطين بالحساب...</p>
            </div>
          ) : (
            <>
              <div className="w-14 h-14 mx-auto rounded-2xl bg-[#E8F1FA] dark:bg-[#192D47] border border-[#3979B9]/25 dark:border-[#3979B9]/40 flex items-center justify-center text-[#174A7E] dark:text-[#60A5FA]">
                <Users className="w-7 h-7" aria-hidden="true" />
              </div>

              <div className="space-y-2 max-w-md mx-auto">
                <h1
                  id="unlinked-parent-heading"
                  className="text-lg sm:text-xl font-bold text-[#101D30] dark:text-white"
                >
                  لا يوجد أي تلميذ مرتبط بحسابك حالياً
                </h1>
                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  لا يظهر أي فهرس دراسي قبل ربط حسابك بتلميذ واحد على الأقل. اربط حساب ابنك من صفحة «حسابي» ليظهر فهرسه ومتابعة دروسه تلقائياً هنا.
                </p>
              </div>

              {pendingCount > 0 && (
                <p className="max-w-md mx-auto rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800/70 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                  لديك {pendingCount} طلب ربط بانتظار موافقتك في صفحة «حسابي».
                </p>
              )}

              <div className="pt-1">
                <button
                  type="button"
                  onClick={onOpenAccountTab}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
                >
                  <UserPlus className="w-4 h-4" aria-hidden="true" />
                  <span>ربط تلميذ</span>
                </button>
              </div>
            </>
          )}
        </section>
      </main>
    </div>
  );
}
