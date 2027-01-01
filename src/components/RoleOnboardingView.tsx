import { useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  BookOpenCheck,
  Check,
  CheckCircle2,
  Copy,
  GraduationCap,
  KeyRound,
  Loader2,
  LogOut,
  RefreshCw,
  Users,
} from 'lucide-react';
import type { ThemeMode } from '../hooks/useTheme';
import type { GeneratedLinkCodeResult, ParentStudentLink } from '../services/linkService';
import {
  EDUCATION_STAGES,
  findGradeOption,
  getGradeOptionsForStage,
  type EducationStageId,
} from '../utils/curriculumCatalog';
import type { AccountRole } from '../utils/linkCodes';
import { ThemeToggleButton } from './ThemeToggleButton';
import { EduParentLogo } from './student/EduIcons';

interface RoleOnboardingViewProps {
  userName: string;
  existingRole?: AccountRole;
  initialGradeLevel?: string;
  generatedCode: GeneratedLinkCodeResult | null;
  submittedLink: ParentStudentLink | null;
  isProcessing: boolean;
  errorMessage: string | null;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onSelectParent: () => Promise<void>;
  onRegenerateParentCode: () => Promise<void>;
  onSelectStudentCode: (rawCode: string, gradeLevel: string) => Promise<void>;
  onSkipStudentCode: (gradeLevel: string) => Promise<void>;
  onContinueToPortal: () => void;
  onDismissError: () => void;
  onSignOut: () => Promise<void>;
}

export function RoleOnboardingView({
  userName,
  existingRole,
  initialGradeLevel,
  generatedCode,
  submittedLink,
  isProcessing,
  errorMessage,
  theme,
  onToggleTheme,
  onSelectParent,
  onRegenerateParentCode,
  onSelectStudentCode,
  onSkipStudentCode,
  onContinueToPortal,
  onDismissError,
  onSignOut,
}: RoleOnboardingViewProps) {
  const initialGradeOption = findGradeOption(initialGradeLevel);

  const [selectedChoice, setSelectedChoice] = useState<AccountRole | null>(existingRole ?? null);
  const [selectedStageId, setSelectedStageId] = useState<EducationStageId>(
    initialGradeOption.stageId,
  );
  const [selectedGradeLevel, setSelectedGradeLevel] = useState<string>(
    initialGradeOption.gradeLevel,
  );
  const [parentCodeInput, setParentCodeInput] = useState('');
  const [copied, setCopied] = useState(false);

  const stageGrades = getGradeOptionsForStage(selectedStageId);

  const handleChooseParent = async () => {
    if (existingRole === 'student') return;
    onDismissError();
    setSelectedChoice('parent');
    if (!generatedCode) {
      await onSelectParent();
    }
  };

  const handleChooseStudent = () => {
    if (existingRole === 'parent') return;
    onDismissError();
    setSelectedChoice('student');
  };

  const handleSelectStage = (stageId: EducationStageId) => {
    onDismissError();
    setSelectedStageId(stageId);
    const options = getGradeOptionsForStage(stageId);
    if (options.length > 0) {
      const preferred =
        stageId === 'middle'
          ? options.find((g) => g.code === '2am') ?? options[0]
          : options[0];
      setSelectedGradeLevel(preferred.gradeLevel);
    }
  };

  const handleCopyCode = async () => {
    if (!generatedCode) return;
    try {
      await navigator.clipboard.writeText(generatedCode.plaintextCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard write may be restricted in headless mode
    }
  };

  const handleStudentSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    onDismissError();
    await onSelectStudentCode(parentCodeInput, selectedGradeLevel);
  };

  return (
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#090F1A] text-[#0F172A] dark:text-slate-100 flex flex-col justify-between transition-colors">
      <header className="w-full border-b border-slate-200/80 dark:border-slate-800/80 bg-white/95 dark:bg-[#0F172A]/95 backdrop-blur-md">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-[#174A7E] flex items-center justify-center shrink-0">
              <EduParentLogo className="w-7 h-7" />
            </div>
            <div className="min-w-0 leading-tight">
              <span className="block text-base font-bold tracking-tight text-[#0F172A] dark:text-white truncate">
                EduParent
              </span>
              <span className="hidden min-[380px]:block text-[11px] text-slate-500 dark:text-slate-400 truncate">
                إعداد الحساب الشخصي
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} variant="surface" />
            <button
              type="button"
              onClick={() => void onSignOut()}
              aria-label="تسجيل الخروج"
              className="min-h-[40px] px-2.5 min-[400px]:px-3.5 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-semibold inline-flex items-center gap-2 cursor-pointer whitespace-nowrap transition-colors"
            >
              <LogOut className="w-4 h-4 min-[400px]:w-3.5 min-[400px]:h-3.5" aria-hidden="true" />
              <span className="hidden min-[400px]:inline">تسجيل الخروج</span>
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-3.5 py-8 sm:px-6 sm:py-12">
        <section
          aria-labelledby="role-heading"
          className="w-full max-w-[540px] bg-white dark:bg-[#0F172A] border border-slate-200/90 dark:border-slate-800 rounded-2xl p-5 sm:p-8 shadow-sm space-y-6"
        >
          <div className="space-y-1.5 text-center">
            <h1
              id="role-heading"
              className="text-xl sm:text-2xl font-bold text-[#0F172A] dark:text-white [text-wrap:balance]"
            >
              هل أنت ولي أمر أم تلميذ؟
            </h1>
            <p
              data-clarity-mask="true"
              className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed"
            >
              أهلاً {userName}، اختر نوع حسابك لتجهيز تجربتك داخل المنصة.
            </p>
          </div>

          {errorMessage && (
            <div
              role="alert"
              className="flex items-start gap-2.5 p-3.5 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-900 dark:text-red-200 text-xs sm:text-sm leading-relaxed"
            >
              <AlertCircle className="w-4 h-4 text-red-700 dark:text-red-400 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{errorMessage}</span>
            </div>
          )}

          <div
            className="grid grid-cols-1 sm:grid-cols-2 gap-3.5"
            role="group"
            aria-label="اختيار نوع الحساب"
          >
            <button
              type="button"
              onClick={() => void handleChooseParent()}
              disabled={isProcessing || existingRole === 'student'}
              aria-pressed={selectedChoice === 'parent'}
              className={`text-right p-4 sm:p-5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-3 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] ${
                selectedChoice === 'parent'
                  ? 'border-[#174A7E] dark:border-blue-400 bg-blue-50/70 dark:bg-blue-950/35 text-[#0F172A] dark:text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    selectedChoice === 'parent'
                      ? 'bg-[#174A7E] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Users className="w-5 h-5" aria-hidden="true" />
                </div>
                {selectedChoice === 'parent' && (
                  <CheckCircle2 className="w-5 h-5 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#0F172A] dark:text-white">أنا ولي أمر</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  أتابع فهم أبنائي وأنشئ رمز ربط لمشاركته معهم.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={handleChooseStudent}
              disabled={isProcessing || existingRole === 'parent'}
              aria-pressed={selectedChoice === 'student'}
              className={`text-right p-4 sm:p-5 rounded-xl border transition-colors cursor-pointer flex flex-col gap-3 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] ${
                selectedChoice === 'student'
                  ? 'border-[#174A7E] dark:border-blue-400 bg-blue-50/70 dark:bg-blue-950/35 text-[#0F172A] dark:text-white'
                  : 'border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/50 hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center ${
                    selectedChoice === 'student'
                      ? 'bg-[#174A7E] text-white'
                      : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <GraduationCap className="w-5 h-5" aria-hidden="true" />
                </div>
                {selectedChoice === 'student' && (
                  <CheckCircle2 className="w-5 h-5 text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                )}
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-[#0F172A] dark:text-white">أنا تلميذ</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  أختار مستواي الدراسي وأربط حسابي بولي الأمر.
                </p>
              </div>
            </button>
          </div>

          {selectedChoice === 'parent' && (
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-4">
              {isProcessing && !generatedCode ? (
                <div className="py-4 flex items-center justify-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin text-[#174A7E] dark:text-blue-400" aria-hidden="true" />
                  <span>جارٍ إنشاء رمز الربط الخاص بك...</span>
                </div>
              ) : generatedCode ? (
                <>
                  <div className="space-y-2 text-center">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      رمز الربط الخاص بك كولي أمر
                    </p>
                    <div
                      data-clarity-mask="true"
                      className="flex items-center justify-center gap-2 p-4 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200 dark:border-slate-800"
                    >
                      <span
                        dir="ltr"
                        className="font-mono text-2xl font-bold tracking-wider text-[#174A7E] dark:text-blue-400 select-all"
                      >
                        {generatedCode.plaintextCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      أعطِ هذا الرمز لابنك لإدخاله في حسابه. صلاحية الرمز 24 ساعة.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 min-[360px]:grid-cols-2 gap-2.5 sm:gap-3">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                    >
                      {copied ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                          <span>تم نسخ الرمز</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                          <span>نسخ الرمز</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => void onRegenerateParentCode()}
                      disabled={isProcessing}
                      className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
                    >
                      {isProcessing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      ) : (
                        <RefreshCw className="w-3.5 h-3.5 text-slate-600 dark:text-slate-400" aria-hidden="true" />
                      )}
                      <span>إصدار رمز جديد</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={onContinueToPortal}
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>متابعة إلى حسابي</span>
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                </>
              ) : null}
            </div>
          )}

          {selectedChoice === 'student' && (
            <div className="pt-5 border-t border-slate-200 dark:border-slate-800 space-y-5">
              {submittedLink ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200 flex items-start gap-3">
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1 text-xs sm:text-sm">
                      <p className="font-semibold">تم إرسال طلب الربط بنجاح</p>
                      <p
                        data-clarity-mask="true"
                        className="text-emerald-900 dark:text-emerald-300"
                      >
                        طلبك بانتظار موافقة ولي الأمر ({submittedLink.parentName}) — المستوى:{' '}
                        <span className="font-semibold">{selectedGradeLevel}</span>.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={onContinueToPortal}
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
                  >
                    <span>متابعة إلى حسابي</span>
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>
              ) : (
                <form onSubmit={(e) => void handleStudentSubmit(e)} className="space-y-5">
                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-[#0F172A] dark:text-white">
                      1. اختر الطور التعليمي
                    </label>
                    <div
                      className="grid grid-cols-3 gap-2"
                      role="group"
                      aria-label="الطور التعليمي"
                    >
                      {EDUCATION_STAGES.map((stage) => {
                        const isSelected = selectedStageId === stage.id;
                        return (
                          <button
                            key={stage.id}
                            type="button"
                            onClick={() => handleSelectStage(stage.id)}
                            disabled={isProcessing}
                            aria-pressed={isSelected}
                            className={`min-h-[44px] px-1.5 sm:px-3 py-2 rounded-xl border text-[11px] sm:text-sm font-bold transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#174A7E] border-[#174A7E] text-white'
                                : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {stage.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-[#0F172A] dark:text-white">
                      2. اختر السنة الدراسية
                    </label>
                    <div
                      className="grid grid-cols-2 sm:grid-cols-3 gap-2"
                      role="group"
                      aria-label="السنة الدراسية"
                    >
                      {stageGrades.map((grade) => {
                        const isSelected = selectedGradeLevel === grade.gradeLevel;
                        return (
                          <button
                            key={grade.code}
                            type="button"
                            onClick={() => {
                              onDismissError();
                              setSelectedGradeLevel(grade.gradeLevel);
                            }}
                            disabled={isProcessing}
                            aria-pressed={isSelected}
                            className={`min-h-[42px] px-3 py-2 rounded-xl border text-xs font-semibold transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-blue-50 dark:bg-blue-950/60 border-[#174A7E] dark:border-blue-400 text-[#174A7E] dark:text-white font-bold'
                                : 'bg-white dark:bg-slate-900/70 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {grade.shortLabel}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/70 border border-slate-200/80 dark:border-slate-800 text-xs text-[#174A7E] dark:text-blue-300">
                      <BookOpenCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        سيتم تجهيز فهرس الدروس الرسمي لمستوى:{' '}
                        <strong className="font-bold">{selectedGradeLevel}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t border-slate-100 dark:border-slate-800">
                    <label
                      htmlFor="parent-link-code"
                      className="block text-sm font-bold text-[#0F172A] dark:text-white"
                    >
                      3. رمز الأب / ولي الأمر
                    </label>
                    <div className="relative">
                      <input
                        id="parent-link-code"
                        type="text"
                        dir="ltr"
                        data-clarity-mask="true"
                        value={parentCodeInput}
                        onChange={(e) => setParentCodeInput(e.target.value.toUpperCase())}
                        placeholder="XXXX-XXXX"
                        maxLength={12}
                        disabled={isProcessing}
                        className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900/70 font-mono text-base tracking-widest text-center text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
                      />
                      <KeyRound
                        className="w-4 h-4 text-slate-400 absolute right-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                        aria-hidden="true"
                      />
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      اطلب رمز الربط المكوّن من 8 أحرف وأرقام من ولي أمرك ثم اكتبه هنا.
                    </p>
                  </div>

                  <button
                    type="submit"
                    disabled={isProcessing || parentCodeInput.trim().length === 0}
                    className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed text-center leading-snug"
                  >
                    {isProcessing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>حفظ المستوى وإرسال طلب الربط</span>
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => void onSkipStudentCode(selectedGradeLevel)}
                      disabled={isProcessing}
                      className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#174A7E] dark:hover:text-blue-400 hover:underline cursor-pointer disabled:opacity-50"
                    >
                      ليس معي الرمز الآن، المتابعة بمستوى {selectedGradeLevel}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </section>
      </main>

      <footer className="py-5 px-6 text-center text-xs text-slate-500 dark:text-slate-400">
        <span>إعداد الحساب والمستوى الدراسي والربط الآمن</span>
      </footer>
    </div>
  );
}
