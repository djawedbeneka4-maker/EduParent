import { Moon, Sun } from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';

interface ThemeToggleButtonProps {
  theme: ThemeMode;
  onToggle: () => void;
  variant?: 'header' | 'surface';
  className?: string;
}

export function ThemeToggleButton({
  theme,
  onToggle,
  variant = 'header',
  className = '',
}: ThemeToggleButtonProps) {
  const isDark = theme === 'dark';
  const label = isDark ? 'تفعيل الوضع الفاتح' : 'تفعيل الوضع الداكن';

  const variantClasses =
    variant === 'header'
      ? 'bg-white/12 hover:bg-white/20 text-white border border-white/15 focus-visible:ring-white'
      : 'bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700 dark:text-slate-200 dark:border-slate-700 focus-visible:ring-[#174A7E]';

  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={label}
      aria-pressed={isDark}
      title={label}
      data-testid="theme-toggle"
      className={`min-h-[40px] min-w-[40px] px-2.5 rounded-xl flex items-center justify-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 ${variantClasses} ${className}`}
    >
      {isDark ? (
        <Sun className="w-4 h-4 text-amber-300" aria-hidden="true" />
      ) : (
        <Moon className="w-4 h-4" aria-hidden="true" />
      )}
      <span className="hidden sm:inline">{isDark ? 'فاتح' : 'داكن'}</span>
    </button>
  );
}
