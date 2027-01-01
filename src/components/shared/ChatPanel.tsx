import { useEffect, useRef, useState } from 'react';
import { CheckCheck, Loader2, MessageSquare, Send, Users } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import {
  markChatMessagesRead,
  sendChatMessage,
  subscribeChatMessages,
  type ChatMessageRecord,
} from '../../services/communicationService';
import type { ParentStudentLink } from '../../services/linkService';
import type { UserProfile } from '../../services/userService';
import { formatArabicDateTimeShort, formatRelativeTimeArabic } from '../../utils/curriculum';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { EduParentLogo } from '../student/EduIcons';

interface ChatPanelProps {
  profile: UserProfile;
  links: ParentStudentLink[];
  theme?: ThemeMode;
  onToggleTheme?: () => void;
  onOpenAccountTab: () => void;
  embeddedInWorkspace?: boolean;
}

export function ChatPanel({
  profile,
  links,
  theme,
  onToggleTheme,
  onOpenAccountTab,
  embeddedInWorkspace = false,
}: ChatPanelProps) {
  const role = profile.role ?? 'student';
  const approvedLinks = links.filter((l) => l.status === 'approved');
  const [selectedLinkId, setSelectedLinkId] = useState<string>(approvedLinks[0]?.linkId ?? '');
  const [messages, setMessages] = useState<ChatMessageRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (approvedLinks.length === 0) {
      setSelectedLinkId('');
      return;
    }
    if (!approvedLinks.some((l) => l.linkId === selectedLinkId)) {
      setSelectedLinkId(approvedLinks[0].linkId);
    }
  }, [approvedLinks, selectedLinkId]);

  const activeLink = approvedLinks.find((l) => l.linkId === selectedLinkId) ?? null;

  useEffect(() => {
    if (!activeLink) {
      setMessages([]);
      return;
    }

    setLoading(true);
    setError(null);
    const unsubscribe = subscribeChatMessages(
      activeLink.linkId,
      (items) => {
        setMessages(items);
        setLoading(false);
        const unreadIds = items
          .filter((m) => m.senderUid !== profile.uid && !m.readAtMs)
          .map((m) => m.id);
        if (unreadIds.length > 0) {
          void markChatMessagesRead(activeLink.linkId, unreadIds).catch(() => {});
        }
      },
      (err) => {
        setError(err.message);
        setLoading(false);
      },
    );

    return () => unsubscribe();
  }, [activeLink?.linkId, profile.uid]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages.length]);

  const handleSend = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!activeLink || sending || !draft.trim()) return;
    setError(null);
    setSending(true);
    try {
      await sendChatMessage({
        linkId: activeLink.linkId,
        parentUid: activeLink.parentUid,
        studentUid: activeLink.studentUid,
        senderUid: profile.uid,
        senderRole: role,
        body: draft,
      });
      setDraft('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'تعذّر إرسال الرسالة.');
    } finally {
      setSending(false);
    }
  };

  return (
    <main
      data-clarity-mask="true"
      className={
        embeddedInWorkspace
          ? 'text-[#0F172A] dark:text-slate-100 flex flex-col'
          : 'min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 pb-24 flex flex-col'
      }
    >
      {!embeddedInWorkspace && (
        <header className="border-b border-slate-200/85 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-3.5 sm:px-6 h-16 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
                <EduParentLogo className="w-7 h-7" />
              </div>
              <div className="min-w-0">
                <h1 className="text-base font-bold text-[#0F172A] dark:text-white truncate">
                  المحادثات
                </h1>
                <p className="text-[11px] sm:text-xs text-slate-500 dark:text-slate-400 truncate">
                  {role === 'parent' ? 'التواصل المباشر مع الأبناء' : 'التواصل المباشر مع ولي الأمر'}
                </p>
              </div>
            </div>
            {theme && onToggleTheme && (
              <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
            )}
          </div>
        </header>
      )}

      <div className="max-w-6xl w-full mx-auto px-3.5 sm:px-6 pt-5 sm:pt-7 pb-4 flex-1 flex flex-col gap-4">
        {embeddedInWorkspace && (
          <div className="space-y-0.5">
            <h1 className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white tracking-tight">
              المحادثات
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
              {role === 'parent'
                ? 'تواصل مباشر وآمن مع أبنائك المرتبطين بحسابك.'
                : 'تواصل مباشر وآمن مع ولي أمرك حول الدروس والمراجعة.'}
            </p>
          </div>
        )}

        {approvedLinks.length === 0 ? (
          <div className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-8 sm:p-10 text-center space-y-4">
            <div className="w-12 h-12 rounded-2xl bg-blue-50 dark:bg-blue-950/50 text-[#174A7E] dark:text-blue-400 flex items-center justify-center mx-auto">
              <MessageSquare className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="text-base sm:text-lg font-bold text-[#0F172A] dark:text-white">
                لا توجد محادثات نشطة بعد
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed max-w-md mx-auto">
                {role === 'parent'
                  ? 'اربط حساب ابنك من تبويب «حسابي» ووافق على الطلب لتبدأ المحادثة المباشرة هنا.'
                  : 'اربط حسابك بولي أمرك من تبويب «حسابي» لتفعيل المحادثة المباشرة معه.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenAccountTab}
              className="min-h-[44px] px-6 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>الانتقال إلى «حسابي» للربط</span>
            </button>
          </div>
        ) : (
          <div className="flex flex-col md:grid md:grid-cols-12 gap-4 items-stretch">
            {/* Mobile Switcher when multiple links */}
            {approvedLinks.length > 1 && (
              <div
                className="md:hidden flex flex-wrap items-center gap-1.5"
                role="group"
                aria-label="اختيار المحادثة"
              >
                {approvedLinks.map((link) => {
                  const active = link.linkId === activeLink?.linkId;
                  const label = role === 'parent' ? link.studentName : link.parentName;
                  return (
                    <button
                      key={link.linkId}
                      type="button"
                      onClick={() => setSelectedLinkId(link.linkId)}
                      aria-pressed={active}
                      className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#174A7E] text-white'
                          : 'bg-white dark:bg-[#0F172A] border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            {/* Desktop Partner Sidebar */}
            <aside
              aria-label="قائمة المحادثات"
              className="hidden md:flex md:col-span-4 lg:col-span-3 flex-col bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 overflow-hidden"
            >
              <div className="px-4 py-3.5 border-b border-slate-100 dark:border-slate-800">
                <h2 className="text-xs font-bold text-slate-500 dark:text-slate-400">
                  {role === 'parent' ? 'الأبناء المرتبطون' : 'أولياء الأمور'}
                </h2>
              </div>
              <ul className="divide-y divide-slate-100 dark:divide-slate-800 overflow-y-auto">
                {approvedLinks.map((link) => {
                  const active = link.linkId === activeLink?.linkId;
                  const label = role === 'parent' ? link.studentName : link.parentName;
                  return (
                    <li key={link.linkId}>
                      <button
                        type="button"
                        onClick={() => setSelectedLinkId(link.linkId)}
                        aria-current={active ? 'true' : undefined}
                        className={`w-full px-4 py-3.5 text-right flex items-center gap-3 transition-colors cursor-pointer ${
                          active
                            ? 'bg-blue-50/75 dark:bg-blue-950/35 text-[#174A7E] dark:text-white'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-900/50 text-[#0F172A] dark:text-slate-200'
                        }`}
                      >
                        <div
                          className={`w-9 h-9 rounded-xl font-bold text-xs flex items-center justify-center shrink-0 ${
                            active
                              ? 'bg-[#174A7E] text-white'
                              : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {label.charAt(0) || 'م'}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-bold truncate">{label}</p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                            {role === 'parent' ? 'حساب تلميذ' : 'حساب ولي أمر'}
                          </p>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </aside>

            {/* Active Conversation Pane */}
            <section
              aria-label="نافذة المحادثة المباشرة"
              className="md:col-span-8 lg:col-span-9 bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 flex flex-col h-[calc(100dvh-14.5rem)] md:h-[calc(100dvh-12.5rem)] min-h-[360px] max-h-[680px] overflow-hidden"
            >
              <div className="px-4 sm:px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-slate-50/70 dark:bg-slate-900/50">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-9 h-9 rounded-xl bg-[#174A7E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {(role === 'parent'
                      ? activeLink?.studentName
                      : activeLink?.parentName
                    )?.charAt(0) || 'م'}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#0F172A] dark:text-white truncate">
                      {role === 'parent' ? activeLink?.studentName : activeLink?.parentName}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {role === 'parent' ? 'محادثة متابعة مع التلميذ' : 'محادثة خاصة مع ولي الأمر'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#F8FAFC] dark:bg-[#090F1A]">
                {loading ? (
                  <div className="h-full flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                    <span>جارٍ تحميل المحادثة...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-2">
                    <MessageSquare className="w-8 h-8 text-slate-300 dark:text-slate-700" aria-hidden="true" />
                    <p className="text-xs sm:text-sm font-semibold text-slate-600 dark:text-slate-300">
                      ابدأ المحادثة الآن بإرسال أول رسالة
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500 max-w-xs">
                      جميع الرسائل محمية ولا يطّلع عليها سوى أطراف الربط العائلي المعتمدين.
                    </p>
                  </div>
                ) : (
                  messages.map((msg) => {
                    const isMine = msg.senderUid === profile.uid;
                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isMine ? 'items-start' : 'items-end'}`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed ${
                            isMine
                              ? 'bg-[#174A7E] text-white rounded-br-sm'
                              : 'bg-white dark:bg-[#0F172A] text-[#0F172A] dark:text-slate-100 border border-slate-200/85 dark:border-slate-800 rounded-bl-sm'
                          }`}
                        >
                          <p className="whitespace-pre-wrap break-words">{msg.body}</p>
                        </div>
                        <div className="mt-1 px-1 flex items-center gap-1.5 text-[10px] text-slate-400 dark:text-slate-500 tabular-nums">
                          <span title={formatArabicDateTimeShort(msg.createdAtMs)}>
                            {formatRelativeTimeArabic(msg.createdAtMs)}
                          </span>
                          {isMine && (
                            <CheckCheck
                              className={`w-3.5 h-3.5 ${
                                msg.readAtMs ? 'text-[#174A7E] dark:text-blue-400' : 'text-slate-400'
                              }`}
                              aria-label={msg.readAtMs ? 'تمت القراءة' : 'تم الإرسال'}
                            />
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
                <div ref={bottomRef} />
              </div>

              {error && (
                <div
                  role="alert"
                  className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-t border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300"
                >
                  {error}
                </div>
              )}

              <form
                onSubmit={(e) => void handleSend(e)}
                className="p-3 sm:p-4 border-t border-slate-200/80 dark:border-slate-800 bg-white dark:bg-[#0F172A] flex items-center gap-2.5"
              >
                <label htmlFor="chat-message-input" className="sr-only">
                  اكتب رسالتك
                </label>
                <input
                  id="chat-message-input"
                  type="text"
                  value={draft}
                  onChange={(e) => setDraft(e.target.value)}
                  maxLength={2000}
                  disabled={sending}
                  placeholder="اكتب رسالتك هنا..."
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 sm:px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-900/70 text-sm text-[#0F172A] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
                />
                <button
                  type="submit"
                  disabled={sending || !draft.trim()}
                  aria-label="إرسال الرسالة"
                  className="min-h-[44px] px-4 sm:px-5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors shrink-0"
                >
                  {sending ? (
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <Send className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span className="hidden sm:inline">إرسال</span>
                </button>
              </form>
            </section>
          </div>
        )}
      </div>
    </main>
  );
}
