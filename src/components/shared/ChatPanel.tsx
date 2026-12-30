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
}

export function ChatPanel({
  profile,
  links,
  theme,
  onToggleTheme,
  onOpenAccountTab,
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
    <main className="min-h-screen pb-28 flex flex-col">
      <header className="bg-gradient-to-l from-[#102642] via-[#174A7E] to-[#101D30] dark:from-[#0C1D34] dark:via-[#123359] dark:to-[#08101C] text-white">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <EduParentLogo className="w-10 h-10" />
            <div>
              <h1 className="text-lg font-bold">المحادثات</h1>
              <p className="text-xs text-blue-100/90">
                {role === 'parent' ? 'التواصل المباشر مع الأبناء' : 'التواصل المباشر مع ولي الأمر'}
              </p>
            </div>
          </div>
          {theme && onToggleTheme && (
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="header" />
          )}
        </div>
      </header>

      <div className="max-w-5xl w-full mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col gap-4">
        {approvedLinks.length === 0 ? (
          <div className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200 dark:border-slate-700 p-8 text-center space-y-4 shadow-xs">
            <MessageSquare className="w-8 h-8 text-[#3979B9] dark:text-[#60A5FA] mx-auto" aria-hidden="true" />
            <div className="space-y-1.5">
              <h2 className="text-base font-bold text-[#101D30] dark:text-white">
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
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold inline-flex items-center gap-2 cursor-pointer transition-colors"
            >
              <Users className="w-4 h-4" aria-hidden="true" />
              <span>الانتقال إلى «حسابي» للربط</span>
            </button>
          </div>
        ) : (
          <>
            {approvedLinks.length > 1 && (
              <div className="flex flex-wrap items-center gap-2" role="group" aria-label="اختيار المحادثة">
                <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
                  {role === 'parent' ? 'التلميذ:' : 'ولي الأمر:'}
                </span>
                {approvedLinks.map((link) => {
                  const active = link.linkId === activeLink?.linkId;
                  const label = role === 'parent' ? link.studentName : link.parentName;
                  return (
                    <button
                      key={link.linkId}
                      type="button"
                      onClick={() => setSelectedLinkId(link.linkId)}
                      aria-pressed={active}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-colors cursor-pointer ${
                        active
                          ? 'bg-[#174A7E] text-white'
                          : 'bg-white dark:bg-[#131F31] border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[#3979B9]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            )}

            <section
              aria-label="نافذة المحادثة المباشرة"
              className="bg-white dark:bg-[#131F31] rounded-2xl border border-slate-200/90 dark:border-slate-700/80 shadow-xs flex flex-col flex-1 min-h-[420px] max-h-[68vh] overflow-hidden"
            >
              <div className="px-5 py-3.5 border-b border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3 bg-[#F7FAFE] dark:bg-[#0F1828]">
                <div className="flex items-center gap-2.5 min-w-0">
                  <div className="w-8 h-8 rounded-lg bg-[#174A7E] text-white text-xs font-bold flex items-center justify-center shrink-0">
                    {(role === 'parent'
                      ? activeLink?.studentName
                      : activeLink?.parentName
                    )?.charAt(0) || 'م'}
                  </div>
                  <div className="min-w-0">
                    <h2 className="text-sm font-bold text-[#101D30] dark:text-white truncate">
                      {role === 'parent' ? activeLink?.studentName : activeLink?.parentName}
                    </h2>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {role === 'parent' ? 'محادثة متابعة مع التلميذ' : 'محادثة خاصة مع ولي الأمر'}
                    </p>
                  </div>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-3 bg-[#FAFCFF] dark:bg-[#0D1626]">
                {loading ? (
                  <div className="h-full flex items-center justify-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                    <Loader2 className="w-4 h-4 animate-spin text-[#174A7E]" aria-hidden="true" />
                    <span>جارٍ تحميل المحادثة...</span>
                  </div>
                ) : messages.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center py-10 space-y-1.5">
                    <MessageSquare className="w-7 h-7 text-slate-300 dark:text-slate-600" aria-hidden="true" />
                    <p className="text-xs sm:text-sm font-medium text-slate-600 dark:text-slate-300">
                      ابدأ المحادثة الآن بإرسال أول رسالة
                    </p>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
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
                          className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed shadow-xs ${
                            isMine
                              ? 'bg-[#174A7E] text-white rounded-br-sm'
                              : 'bg-white dark:bg-[#162338] text-[#101D30] dark:text-slate-100 border border-slate-200 dark:border-slate-700 rounded-bl-sm'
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
                                msg.readAtMs ? 'text-[#3979B9] dark:text-[#60A5FA]' : 'text-slate-400'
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
                className="p-3 sm:p-4 border-t border-slate-200 dark:border-slate-700/80 bg-white dark:bg-[#131F31] flex items-center gap-2.5"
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
                  className="flex-1 min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-[#F7FAFE] dark:bg-[#0D1626] text-sm text-[#101D30] dark:text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#174A7E]"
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
          </>
        )}
      </div>
    </main>
  );
}
