import { ArrowRight, FileText, Lock, ShieldCheck, SearchX } from 'lucide-react';
import type { ThemeMode } from '../../hooks/useTheme';
import { ThemeToggleButton } from '../ThemeToggleButton';
import { EduParentLogo } from '../student/EduIcons';

interface LegalHeaderProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  onNavigateLanding: () => void;
  onNavigateLogin: () => void;
  isAuthenticated?: boolean;
  onNavigateDashboard?: () => void;
}

function LegalHeader({
  theme,
  onToggleTheme,
  onNavigateLanding,
  onNavigateLogin,
  isAuthenticated = false,
  onNavigateDashboard,
}: LegalHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-slate-200/85 dark:border-slate-800 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={onNavigateLanding}
          aria-label="العودة إلى الصفحة الرئيسية"
          className="flex items-center gap-2.5 min-w-0 cursor-pointer rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E]"
        >
          <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
            <EduParentLogo className="w-7 h-7" />
          </div>
          <span className="text-base font-bold tracking-tight text-[#0F172A] dark:text-white truncate">
            EduParent
          </span>
        </button>

        <div className="flex items-center gap-2 shrink-0">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
          {isAuthenticated && onNavigateDashboard ? (
            <button
              type="button"
              onClick={onNavigateDashboard}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              لوحة المتابعة
            </button>
          ) : (
            <button
              type="button"
              onClick={onNavigateLogin}
              className="min-h-[38px] px-4 py-1.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
            >
              تسجيل الدخول
            </button>
          )}
        </div>
      </div>
    </header>
  );
}

interface LegalPageProps extends LegalHeaderProps {
  onNavigatePrivacy?: () => void;
  onNavigateTerms?: () => void;
}

function LegalFooter({
  onNavigateLanding,
  onNavigatePrivacy,
  onNavigateTerms,
}: {
  onNavigateLanding: () => void;
  onNavigatePrivacy?: () => void;
  onNavigateTerms?: () => void;
}) {
  return (
    <footer className="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-[#090F1A]">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 py-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-600 dark:text-slate-400">
        <span>EduParent · تعلم أفضل، متابعة أذكى</span>
        <div className="flex flex-wrap items-center gap-4">
          <button type="button" onClick={onNavigateLanding} className="hover:text-[#174A7E] dark:hover:text-blue-400 cursor-pointer">
            الرئيسية
          </button>
          {onNavigatePrivacy && (
            <button type="button" onClick={onNavigatePrivacy} className="hover:text-[#174A7E] dark:hover:text-blue-400 cursor-pointer">
              سياسة الخصوصية
            </button>
          )}
          {onNavigateTerms && (
            <button type="button" onClick={onNavigateTerms} className="hover:text-[#174A7E] dark:hover:text-blue-400 cursor-pointer">
              شروط الاستخدام
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}

export function PrivacyPage(props: LegalPageProps) {
  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors">
      <LegalHeader {...props} />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <button
          type="button"
          onClick={props.onNavigateLanding}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174A7E] dark:text-blue-400 hover:underline cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>العودة إلى الصفحة الرئيسية</span>
        </button>

        <div className="space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#174A7E] dark:text-blue-400 flex items-center justify-center">
            <ShieldCheck className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
            سياسة الخصوصية وحماية بيانات التلاميذ
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            آخر تحديث: 2027 — مصممة خصيصاً لشفافية أولياء الأمور وحماية خصوصية الأطفال.
          </p>
        </div>

        <article className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
              <span>1. البيانات التي نجمعها</span>
            </h2>
            <p>
              يجمع EduParent فقط البيانات اللازمة لتشغيل متابعة الدروس بين ولي الأمر والتلميذ:
            </p>
            <ul className="list-disc pr-5 space-y-1.5">
              <li>بيانات الحساب الأساسية: الاسم الكامل، البريد الإلكتروني، نوع الحساب (ولي أمر أو تلميذ)، السنة الدراسية والقسم (اختياري)، وحالة الخطة والاشتراك.</li>
              <li>بيانات اختيارية للملف الشخصي: اللقب، النبذة المختصرة، ورابط صورة الملف الشخصي (إن وفّرها مزوّد الدخول).</li>
              <li>بيانات الدراسة والمتابعة: حالات فهم الدروس، عنوان التمرين ورقمه إن وُجدا، ملاحظات التلميذ، وطلبات المساعدة وردود ولي الأمر.</li>
              <li>بيانات الربط والأمان: رموز ربط مشفّرة (SHA-256) دون تخزين الرمز النصي، سجل جلسات الدخول (نوع المتصفح والجهاز، مزوّد الدخول، وتاريخ الدخول)، والإشعارات.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
              2. حماية خصوصية القُصّر وموافقة ولي الأمر
            </h2>
            <ul className="list-disc pr-5 space-y-1.5">
              <li>يُشترط أن ينشئ ولي الأمر أو يوافق على إنشاء ومتابعة حسابات الأبناء القُصّر قبل استخدام المنصة.</li>
              <li>لا يمكن لأي ولي أمر الاطلاع على دروس أي تلميذ إلا بعد إدخال رمز ربط مؤقت مشفّر (SHA-256) وموافقة صريحة.</li>
              <li>لا توجد محادثات مفتوحة مع غرباء أو حسابات عامة أو ملفات شخصية قابلة للبحث، وقد أُوقفت ميزة المحادثات المباشرة نهائياً.</li>
              <li>تُعزل بيانات كل حساب باستخدام قواعد أمان Firebase Firestore.</li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
              3. التحليلات وحجب البيانات الحساسة
            </h2>
            <p>
              يستخدم الموقع في بيئة الإنتاج أداتي <strong>Vercel Analytics</strong> لقياس الزيارات والأداء و<strong>Microsoft Clarity</strong> لتحسين سهولة الاستخدام واكتشاف الأخطاء التقنية (ولا تعمل Clarity محلياً أثناء التطوير). نُزيل معاملات الروابط الحساسة قبل إرسال أسماء الصفحات، ونفعّل سمة الإخفاء (<bdi dir="ltr">data-clarity-mask="true"</bdi>) على نماذج تسجيل الدخول، بيانات الحساب والملف الشخصي، الإشعارات، أسماء التلاميذ، وملاحظات وتفاصيل التمارين لحماية كلمات المرور وبيانات القُصّر. كما نوصي بتفعيل وضع الإخفاء الصارم داخل لوحة تحكم Clarity.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
              4. عدم بيع البيانات أو استخدامها للإعلانات
            </h2>
            <p>
              لا يبيع EduParent بيانات المستخدمين أو التلاميذ لأي طرف ثالث، ولا يشاركها مع شبكات إعلانية، ولا يستخدمها للإعلانات الموجّهة.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">
              5. الاحتفاظ بالبيانات وحذف الحساب
            </h2>
            <p>
              نحتفظ ببياناتك طالما بقي حسابك نشطاً. يمكنك في أي وقت حذف حسابك مباشرة من قسم <strong>«حسابي ← أمان الدخول»</strong> بعد إعادة تأكيد هويتك؛ فيُحذف فوراً حساب المصادقة، الملف الشخصي، سجل الجلسات، تقدم الدروس، الإشعارات، بيانات الإعداد الداخلية (<bdi dir="ltr">meta</bdi>)، ورمز الربط النشط (لولي الأمر)، بالإضافة إلى طلبات المساعدة المفتوحة أو النشطة التي أنشأها التلميذ ضمن الروابط المفعّلة.
            </p>
            <p>
              وللحفاظ على سلامة حساب الطرف الآخر في العلاقة العائلية وسلامة العدادات، قد يُحتفظ بروابط ملغاة مجهولة الهوية (يُستبدل الاسم بـ «حساب محذوف» والبريد بـ <bdi dir="ltr">deleted@eduparent.local</bdi>) دون المساس ببيانات المستخدم الآخر. كما تبقى سجلات المحادثات القديمة المؤرشفة مقفولة بالكامل للقراءة والكتابة حفاظاً على الأرشيف ومنعاً لأي حذف غير مقصود.
            </p>
          </section>
        </article>
      </main>

      <LegalFooter
        onNavigateLanding={props.onNavigateLanding}
        onNavigatePrivacy={props.onNavigatePrivacy}
        onNavigateTerms={props.onNavigateTerms}
      />
    </div>
  );
}

export function TermsPage(props: LegalPageProps) {
  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors">
      <LegalHeader {...props} />

      <main className="flex-1 max-w-3xl w-full mx-auto px-4 sm:px-6 py-10 sm:py-14 space-y-8">
        <button
          type="button"
          onClick={props.onNavigateLanding}
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#174A7E] dark:text-blue-400 hover:underline cursor-pointer"
        >
          <ArrowRight className="w-4 h-4" aria-hidden="true" />
          <span>العودة إلى الصفحة الرئيسية</span>
        </button>

        <div className="space-y-2">
          <div className="w-11 h-11 rounded-2xl bg-blue-50 dark:bg-blue-950/60 text-[#174A7E] dark:text-blue-400 flex items-center justify-center">
            <FileText className="w-6 h-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] dark:text-white">
            شروط الاستخدام
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            قواعد مبسطة وواضحة لاستخدام منصة EduParent التعليمية.
          </p>
        </div>

        <article className="bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-6 sm:p-8 space-y-6 text-sm leading-relaxed text-slate-700 dark:text-slate-300">
          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">1. الغرض التعليمي</h2>
            <p>
              منصة EduParent مخصصة لمساعدة أولياء الأمور في متابعة فهم أبنائهم لدروس المنهاج الجزائري وتنظيم طلبات المساعدة الدراسية. المنصة أداة مساعدة وليست بديلاً عن المدرسة أو الأستاذ.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">2. مسؤولية الحساب والربط العائلي</h2>
            <p>
              يتحمل المستخدم مسؤولية الحفاظ على سرية كلمة المرور ورموز الربط المؤقتة. يُنصح أولياء الأمور بإنشاء ومتابعة حسابات أبنائهم القُصّر وعدم مشاركة رموز الربط إلا مع الأبناء المعنيين.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">3. الخطط والمحتوى التعليمي</h2>
            <p>
              الخطط متاحة حالياً ضمن مرحلة التجربة بدون دفع إلكتروني. قد يختلف توفر ملفات الكتب المدرسية (PDF) حسب المادة والسنة الدراسية وحالة المخزن، مع إبقاء فهارس الدروس وطلبات المساعدة متاحة بشكل مستمر.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-base font-bold text-[#0F172A] dark:text-white">4. الاستخدام العادل وإيقاف الحساب</h2>
            <p>
              يُمنع استخدام المنصة لإساءة الاستخدام أو محاولة الوصول غير المصرح به لحسابات الآخرين أو إعادة توزيع الكتب المدرسية خارج التطبيق. يحق للمستخدم حذف حسابه في أي وقت.
            </p>
          </section>
        </article>
      </main>

      <LegalFooter
        onNavigateLanding={props.onNavigateLanding}
        onNavigatePrivacy={props.onNavigatePrivacy}
        onNavigateTerms={props.onNavigateTerms}
      />
    </div>
  );
}

export function NotFoundPage(props: LegalPageProps) {
  return (
    <div dir="rtl" className="min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 flex flex-col transition-colors">
      <LegalHeader {...props} />

      <main className="flex-1 flex items-center justify-center px-4 py-16">
        <div className="w-full max-w-md bg-white dark:bg-[#0F172A] rounded-2xl border border-slate-200/85 dark:border-slate-800 p-8 text-center space-y-5 shadow-xs">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 flex items-center justify-center">
            <SearchX className="w-7 h-7" aria-hidden="true" />
          </div>
          <div className="space-y-1.5">
            <p className="font-mono text-sm font-bold text-[#174A7E] dark:text-blue-400">404</p>
            <h1 className="text-xl font-bold text-[#0F172A] dark:text-white">
              الصفحة غير موجودة
            </h1>
            <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              الرابط الذي فتحته غير متوفر أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية أو لوحة المتابعة.
            </p>
          </div>
          <div className="flex flex-wrap items-center justify-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={props.onNavigateLanding}
              className="min-h-[42px] px-5 py-2 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-xs sm:text-sm font-semibold cursor-pointer"
            >
              العودة للرئيسية
            </button>
            <button
              type="button"
              onClick={props.isAuthenticated && props.onNavigateDashboard ? props.onNavigateDashboard : props.onNavigateLogin}
              className="min-h-[42px] px-5 py-2 rounded-xl border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-semibold cursor-pointer"
            >
              {props.isAuthenticated ? 'لوحة المتابعة' : 'تسجيل الدخول'}
            </button>
          </div>
        </div>
      </main>

      <LegalFooter
        onNavigateLanding={props.onNavigateLanding}
        onNavigatePrivacy={props.onNavigatePrivacy}
        onNavigateTerms={props.onNavigateTerms}
      />
    </div>
  );
}
