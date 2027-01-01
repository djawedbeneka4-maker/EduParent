import { useState } from 'react';
import { Bell, HelpCircle, Home, MessageSquare, User } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import type { NotificationRecord } from '../../services/communicationService';
import type { ParentStudentLink } from '../../services/linkService';
import type { UserProfile } from '../../services/userService';
import {
  formatRelativeTimeArabic,
  getLatestReviewedActivity,
  type LessonProgressRecord,
} from '../../utils/curriculum';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { EduParentLogo } from '../student/EduIcons';

export type WorkspaceTab = 'home' | 'chats' | 'help' | 'account';

interface WorkspaceNavProps {
  profile: UserProfile;
  role: 'parent' | 'student';
  activeTab: WorkspaceTab;
  onSelectTab: (tab: WorkspaceTab) => void;
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  notifications?: NotificationRecord[];
  links?: ParentStudentLink[];
  progressById?: Record<string, LessonProgressRecord>;
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onOpenHelpRequest?: (requestId?: string | null) => void;
  pendingLinksCount?: number;
  headerBadgeText?: string;
}

export function WorkspaceNav({
  profile,
  role,
  activeTab,
  onSelectTab,
  theme,
  onToggleTheme,
  notifications = [],
  links = [],
  progressById = {},
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onOpenHelpRequest,
  pendingLinksCount = 0,
  headerBadgeText,
}: WorkspaceNavProps) {
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);

  const fullName = (profile.nickname || profile.displayName || (role === 'parent' ? 'ولي أمر' : 'تلميذ')).trim();
  const avatarInitial = fullName.charAt(0).toUpperCase() || (role === 'parent' ? 'و' : 'ت');

  const unreadNotifications = notifications.filter((n) => !n.isRead);
  const activeLinkAlerts = links.filter(
    (l) => l.status === 'approved' || l.status === 'pending' || l.status === 'rejected',
  );
  const latestActivity = getLatestReviewedActivity(Object.values(progressById));

  const unreadCount =
    unreadNotifications.length > 0
      ? unreadNotifications.length
      : notifications.length > 0
        ? 0
        : activeLinkAlerts.length > 0
          ? activeLinkAlerts.length
          : latestActivity
            ? 1
            : 0;

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof Home;
    badge?: number;
  }> = [
    { id: 'home', label: 'الرئيسية', icon: Home },
    { id: 'chats', label: 'المحادثات', icon: MessageSquare },
    { id: 'help', label: 'المساعدة', icon: HelpCircle },
    {
      id: 'account',
      label: 'حسابي',
      icon: User,
      badge: pendingLinksCount > 0 ? pendingLinksCount : undefined,
    },
  ];

  return (
    <>
      <header className="md:sticky md:top-0 z-40 border-b border-slate-200/85 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md transition-colors">
        <div className="max-w-6xl mx-auto px-3 sm:px-5 lg:px-6 h-14 sm:h-16 flex items-center justify-between gap-2 lg:gap-4">
          {/* Brand + Role */}
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center gap-2.5 min-w-0 shrink-0 text-right cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
          >
            <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
              <EduParentLogo className="w-7 h-7" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="block text-[15px] sm:text-base font-bold tracking-tight text-[#0F172A] dark:text-white whitespace-nowrap">
                EduParent
              </span>
              <span
                data-clarity-mask="true"
                className="hidden lg:block text-[11px] font-medium text-slate-500 dark:text-slate-400 truncate max-w-[160px]"
              >
                {headerBadgeText || (role === 'parent' ? 'مساحة ولي الأمر' : 'مساحة التلميذ')}
              </span>
            </div>
          </button>

          {/* Desktop Navigation Tabs */}
          <nav
            aria-label={role === 'parent' ? 'التنقل الرئيسي لولي الأمر' : 'التنقل الرئيسي للتلميذ'}
            className="hidden md:flex items-center gap-0.5 lg:gap-1 p-1 rounded-xl bg-slate-100/80 dark:bg-slate-800/70 border border-slate-200/70 dark:border-slate-700/70 shrink-0"
          >
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectTab(item.id)}
                  aria-current={isActive ? 'page' : undefined}
                  className={`relative min-h-[36px] px-2.5 lg:px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 lg:gap-2 transition-colors whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] ${
                    isActive
                      ? 'bg-white dark:bg-[#17253B] text-[#174A7E] dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:text-[#0F172A] dark:hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                  {item.badge !== undefined && (
                    <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Utility Actions: Theme, Notifications, Profile */}
          <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
            {theme && onToggleTheme && (
              <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
            )}

            <div className="relative">
              <button
                type="button"
                onClick={() => setNotificationsOpen((prev) => !prev)}
                aria-label="الإشعارات"
                aria-expanded={notificationsOpen}
                className="relative min-h-[40px] min-w-[40px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
              >
                <Bell className="w-4 h-4" aria-hidden="true" />
                {unreadCount > 0 && (
                  <span
                    aria-label={`${unreadCount} إشعارات`}
                    className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-bold flex items-center justify-center tabular-nums ring-2 ring-white dark:ring-[#0F172A]"
                  >
                    {unreadCount}
                  </span>
                )}
              </button>

              {notificationsOpen && (
                <>
                  <div
                    aria-hidden="true"
                    onClick={() => setNotificationsOpen(false)}
                    className="fixed inset-0 z-40"
                  />
                  <div
                    role="dialog"
                    aria-label="قائمة الإشعارات"
                    data-clarity-mask="true"
                    className="fixed sm:absolute left-3 right-3 sm:left-0 sm:right-auto top-16 sm:top-auto sm:mt-2 sm:w-88 rounded-2xl bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 border border-slate-200 dark:border-slate-800 shadow-xl p-4 z-50 space-y-3"
                  >
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-2.5 gap-2">
                      <span className="text-xs font-bold text-[#0F172A] dark:text-white">
                        التنبيهات
                      </span>
                      <div className="flex items-center gap-3">
                        {unreadNotifications.length > 0 && onMarkAllNotificationsRead && (
                          <button
                            type="button"
                            onClick={onMarkAllNotificationsRead}
                            className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold hover:underline cursor-pointer"
                          >
                            تحديد كمقروء
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => setNotificationsOpen(false)}
                          className="text-xs text-[#174A7E] dark:text-blue-400 font-semibold hover:underline cursor-pointer"
                        >
                          إغلاق
                        </button>
                      </div>
                    </div>

                    {notifications.length > 0 ? (
                      <ul className="space-y-2 text-xs max-h-72 overflow-y-auto">
                        {notifications.slice(0, 10).map((item) => {
                          const isHelpDeepLink =
                            Boolean(onOpenHelpRequest) &&
                            (item.type === 'help_request' ||
                              item.type === 'help_reply' ||
                              item.type === 'lesson_needs_help');
                          return (
                            <li key={item.id}>
                              <button
                                type="button"
                                onClick={() => {
                                  onMarkNotificationRead?.(item.id);
                                  if (isHelpDeepLink) {
                                    setNotificationsOpen(false);
                                    onOpenHelpRequest?.(
                                      item.type === 'lesson_needs_help' ? null : item.relatedId,
                                    );
                                  }
                                }}
                                className={`w-full text-right p-3 rounded-xl transition-colors cursor-pointer space-y-1 ${
                                  item.isRead
                                    ? 'bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400'
                                    : 'bg-blue-50/70 dark:bg-blue-950/35 text-slate-800 dark:text-slate-100 border border-blue-200/80 dark:border-blue-800/60'
                                }`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-bold text-[#174A7E] dark:text-blue-300">
                                    {item.title}
                                  </span>
                                  <span className="text-[10px] text-slate-400 tabular-nums shrink-0">
                                    {formatRelativeTimeArabic(item.createdAtMs)}
                                  </span>
                                </div>
                                <p className="leading-relaxed">{item.body}</p>
                                {isHelpDeepLink && (
                                  <span className="inline-block text-[10px] font-semibold text-[#174A7E] dark:text-blue-300 pt-0.5">
                                    عرض الملاحظة وصفحة الدرس ←
                                  </span>
                                )}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    ) : activeLinkAlerts.length > 0 ? (
                      <ul className="space-y-2 text-xs">
                        {activeLinkAlerts.slice(0, 3).map((link) => (
                          <li
                            key={link.linkId}
                            className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70 text-slate-700 dark:text-slate-200"
                          >
                            {role === 'parent'
                              ? link.status === 'pending'
                                ? `طلب ربط جديد من (${link.studentName}) بانتظار موافقتك`
                                : link.status === 'approved'
                                  ? `حساب التلميذ (${link.studentName}) مرتبط ومفعّل`
                                  : `تم تحديث حالة الربط مع (${link.studentName})`
                              : link.status === 'approved'
                                ? `تم قبول ربط حسابك مع ولي الأمر (${link.parentName})`
                                : link.status === 'pending'
                                  ? `طلب الربط مع (${link.parentName}) بانتظار الموافقة`
                                  : `تم رفض طلب الربط مع (${link.parentName})`}
                          </li>
                        ))}
                      </ul>
                    ) : latestActivity ? (
                      <p className="text-xs text-slate-600 dark:text-slate-300 p-3 rounded-xl bg-slate-50 dark:bg-slate-900/70">
                        تم تسجيل مراجعة درس في {latestActivity.subjectTitle}
                      </p>
                    ) : (
                      <p className="text-xs text-slate-500 dark:text-slate-400 text-center py-4">
                        لا توجد إشعارات جديدة حالياً.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => onSelectTab('account')}
              aria-label="الانتقال إلى حسابي"
              data-clarity-mask="true"
              className="flex items-center gap-2.5 text-right cursor-pointer group rounded-xl p-0.5 sm:px-1.5 sm:py-1 hover:bg-slate-100/80 dark:hover:bg-slate-800/70 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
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
              <div className="hidden lg:block leading-tight max-w-[130px]">
                <p className="text-xs font-bold text-[#0F172A] dark:text-white truncate">
                  {fullName}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                  {role === 'parent' ? 'ولي أمر' : 'تلميذ'}
                </p>
              </div>
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Fixed Edge-to-Edge Bottom Navigation */}
      <nav
        aria-label={
          role === 'parent' ? 'شريط التنقل السفلي لولي الأمر' : 'شريط التنقل السفلي للتلميذ'
        }
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md border-t border-slate-200/90 dark:border-slate-800 pb-safe"
      >
        <div className="grid grid-cols-4 h-[58px] items-center px-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectTab(item.id)}
                aria-current={isActive ? 'page' : undefined}
                className={`relative min-h-[44px] h-full flex flex-col items-center justify-center gap-0.5 rounded-xl text-[10px] font-semibold transition-colors cursor-pointer ${
                  isActive
                    ? 'text-[#174A7E] dark:text-blue-400'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                <span
                  className={`relative px-3 py-0.5 rounded-full transition-colors ${
                    isActive ? 'bg-blue-50 dark:bg-blue-950/60' : ''
                  }`}
                >
                  <Icon className="w-5 h-5" aria-hidden="true" />
                  {item.badge !== undefined && (
                    <span className="absolute -top-1 -right-0.5 min-w-[15px] h-[15px] px-1 rounded-full bg-amber-500 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                      {item.badge}
                    </span>
                  )}
                </span>
                <span className="truncate max-w-full leading-tight">{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
