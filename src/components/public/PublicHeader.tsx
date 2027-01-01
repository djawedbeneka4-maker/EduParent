import { useState } from 'react';
import { Menu, X } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { EduParentLogo } from '../student/EduIcons';

interface PublicHeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  activeRoute: 'landing' | 'pricing';
  isAuthenticated?: boolean;
  onNavigateLanding: () => void;
  onNavigatePricing: () => void;
  onNavigateLogin: () => void;
  onNavigateDashboard?: () => void;
  onScrollToSection?: (sectionId: string) => void;
}

export function PublicHeader({
  theme,
  onToggleTheme,
  activeRoute,
  isAuthenticated = false,
  onNavigateLanding,
  onNavigatePricing,
  onNavigateLogin,
  onNavigateDashboard,
  onScrollToSection,
}: PublicHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleSectionLink = (sectionId: string) => {
    setMobileMenuOpen(false);
    if (activeRoute === 'landing' && onScrollToSection) {
      onScrollToSection(sectionId);
      return;
    }
    onNavigateLanding();
    if (typeof window !== 'undefined') {
      window.setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 120);
    }
  };

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#090F1A]/95 backdrop-blur-md transition-colors">
      <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => {
            setMobileMenuOpen(false);
            onNavigateLanding();
          }}
          className="flex items-center gap-2.5 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] rounded-xl"
        >
          <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
            <EduParentLogo className="w-7 h-7" />
          </div>
          <span className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap shrink-0">
            EduParent
          </span>
        </button>

        <nav aria-label="التنقل الرئيسي" className="hidden md:flex items-center gap-7 shrink-0">
          <button
            type="button"
            onClick={() => handleSectionLink('problem-solution')}
            className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#174A7E] dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            المشكلة والحل
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('how-it-works')}
            className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#174A7E] dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            كيف يعمل
          </button>
          <button
            type="button"
            onClick={onNavigatePricing}
            className={`text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeRoute === 'pricing'
                ? 'text-[#174A7E] dark:text-blue-400'
                : 'text-slate-600 dark:text-slate-300 hover:text-[#174A7E] dark:hover:text-blue-400'
            }`}
          >
            الاشتراكات
          </button>
          {isAuthenticated && onNavigateDashboard ? (
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#174A7E] dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              لوحة المتابعة
            </button>
          ) : (
            <button
              type="button"
              onClick={onNavigateLogin}
              className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-[#174A7E] dark:hover:text-blue-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              تسجيل الدخول
            </button>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />

          {isAuthenticated && onNavigateDashboard ? (
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="hidden sm:inline-flex min-h-[40px] px-4 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold items-center justify-center transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              العودة للتطبيق
            </button>
          ) : (
            <button
              type="button"
              onClick={onNavigatePricing}
              className="hidden sm:inline-flex min-h-[40px] px-4 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold items-center justify-center transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              جرّب EduParent
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'إغلاق القائمة' : 'فتح القائمة'}
            aria-expanded={mobileMenuOpen}
            className="md:hidden min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 flex items-center justify-center cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? (
              <X className="w-5 h-5" aria-hidden="true" />
            ) : (
              <Menu className="w-5 h-5" aria-hidden="true" />
            )}
          </button>
        </div>
      </div>

      {mobileMenuOpen && (
        <nav
          aria-label="قائمة الجوال"
          className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090F1A] px-4 py-3 space-y-1"
        >
          <button
            type="button"
            onClick={() => handleSectionLink('problem-solution')}
            className="w-full min-h-[44px] text-right px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            المشكلة والحل
          </button>
          <button
            type="button"
            onClick={() => handleSectionLink('how-it-works')}
            className="w-full min-h-[44px] text-right px-3 py-2 rounded-xl text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            كيف يعمل
          </button>
          <button
            type="button"
            onClick={() => {
              setMobileMenuOpen(false);
              onNavigatePricing();
            }}
            className="w-full min-h-[44px] text-right px-3 py-2 rounded-xl text-sm font-semibold text-[#174A7E] dark:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
          >
            الاشتراكات
          </button>
          {isAuthenticated && onNavigateDashboard ? (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onNavigateDashboard();
              }}
              className="w-full mt-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold text-center cursor-pointer"
            >
              العودة للتطبيق
            </button>
          ) : (
            <div className="pt-2 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigateLogin();
                }}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 text-center cursor-pointer"
              >
                تسجيل الدخول
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onNavigatePricing();
                }}
                className="w-full min-h-[44px] px-4 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold text-center cursor-pointer"
              >
                جرّب EduParent
              </button>
            </div>
          )}
        </nav>
      )}
    </header>
  );
}
