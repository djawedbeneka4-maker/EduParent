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
    <div className="min-h-screen bg-[#F0F5FA] dark:bg-[#0B1320] text-[#101D30] dark:text-slate-100 flex flex-col justify-between transition-colors">
      <header className="w-full bg-gradient-to-l from-[#174A7E] to-[#101D30] dark:from-[#0F2745] dark:to-[#08101C] text-white px-5 pt-5 pb-12 rounded-b-[28px]">
        <div className="max-w-lg mx-auto flex items-center justify-between gap-4">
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
          aria-labelledby="role-heading"
          className="w-full max-w-[520px] bg-white dark:bg-[#131F31] border border-slate-200/90 dark:border-slate-700/80 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6"
        >
          <div className="space-y-1.5 text-center">
            <h1
              id="role-heading"
              className="text-2xl font-bold text-[#101D30] dark:text-white [text-wrap:balance]"
            >
              هل أنت ولي أمر أم تلميذ؟
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              أهلاً {userName}، اختر نوع حسابك ومستواك الدراسي للمتابعة.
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
              className={`text-right p-4 rounded-xl border transition-colors cursor-pointer flex flex-col gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] ${
                selectedChoice === 'parent'
                  ? 'border-[#174A7E] dark:border-[#60A5FA] bg-[#F0F5FA] dark:bg-[#192A42] text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1626] hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                  selectedChoice === 'parent'
                    ? 'bg-[#174A7E] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <Users className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white">أنا ولي أمر</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  أحصل على رمز ربط لمشاركته مع أبنائي.
                </p>
              </div>
            </button>

            <button
              type="button"
              onClick={handleChooseStudent}
              disabled={isProcessing || existingRole === 'parent'}
              aria-pressed={selectedChoice === 'student'}
              className={`text-right p-4 rounded-xl border transition-colors cursor-pointer flex flex-col gap-2.5 disabled:opacity-50 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#174A7E] ${
                selectedChoice === 'student'
                  ? 'border-[#174A7E] dark:border-[#60A5FA] bg-[#F0F5FA] dark:bg-[#192A42] text-slate-900 dark:text-white'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0D1626] hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-800 dark:text-slate-200'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-lg flex items-center justify-center ${
                  selectedChoice === 'student'
                    ? 'bg-[#174A7E] text-white'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                }`}
              >
                <GraduationCap className="w-4 h-4" aria-hidden="true" />
              </div>
              <div className="space-y-1">
                <p className="text-sm font-bold text-slate-900 dark:text-white">أنا تلميذ</p>
                <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
                  أختار طوري وسنتي الدراسية وأربط حسابي بولي الأمر.
                </p>
              </div>
            </button>
          </div>

          {selectedChoice === 'parent' && (
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-4">
              {isProcessing && !generatedCode ? (
                <div className="py-4 flex items-center justify-center gap-2 text-sm text-slate-600 dark:text-slate-300">
                  <Loader2 className="w-4 h-4 animate-spin text-[#174A7E] dark:text-[#60A5FA]" aria-hidden="true" />
                  <span>جارٍ إنشاء رمز الربط الخاص بك...</span>
                </div>
              ) : generatedCode ? (
                <>
                  <div className="space-y-1.5 text-center">
                    <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      رمز الربط الخاص بك كولي أمر
                    </p>
                    <div className="flex items-center justify-center gap-2 p-4 rounded-xl bg-[#F4F7FB] dark:bg-[#0D1626] border border-slate-200 dark:border-slate-700">
                      <span
                        dir="ltr"
                        className="font-mono text-2xl font-bold tracking-wider text-[#174A7E] dark:text-[#60A5FA] select-all"
                      >
                        {generatedCode.plaintextCode}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      أعطِ هذا الرمز لابنك لإدخاله في حسابه. صلاحية الرمز 24 ساعة.
                    </p>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <button
                      type="button"
                      onClick={() => void handleCopyCode()}
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer whitespace-nowrap"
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
                      className="min-h-[42px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 whitespace-nowrap"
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
            <div className="pt-4 border-t border-slate-200 dark:border-slate-700 space-y-5">
              {submittedLink ? (
                <div className="space-y-4">
                  <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-950 dark:text-emerald-200 flex items-start gap-3">
                    <CheckCircle2
                      className="w-5 h-5 text-emerald-700 dark:text-emerald-400 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <div className="space-y-1 text-xs sm:text-sm">
                      <p className="font-semibold">تم إرسال طلب الربط بنجاح</p>
                      <p className="text-emerald-900 dark:text-emerald-300">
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
                    <label className="block text-sm font-bold text-[#101D30] dark:text-white">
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
                            className={`min-h-[44px] px-3 py-2 rounded-xl border text-xs sm:text-sm font-bold transition-colors cursor-pointer ${
                              isSelected
                                ? 'bg-[#174A7E] border-[#174A7E] text-white'
                                : 'bg-white dark:bg-[#0D1626] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-[#F0F5FA] dark:hover:bg-slate-800'
                            }`}
                          >
                            {stage.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <label className="block text-sm font-bold text-[#101D30] dark:text-white">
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
                                ? 'bg-[#E8F1FA] dark:bg-[#1B3352] border-[#174A7E] dark:border-[#60A5FA] text-[#174A7E] dark:text-white font-bold'
                                : 'bg-white dark:bg-[#0D1626] border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                            }`}
                          >
                            {grade.shortLabel}
                          </button>
                        );
                      })}
                    </div>

                    <div className="flex items-center gap-2 px-3.5 py-2.5 rounded-xl bg-[#F0F5FA] dark:bg-[#16273F] border border-[#3979B9]/20 dark:border-[#3979B9]/35 text-xs text-[#174A7E] dark:text-blue-200">
                      <BookOpenCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        سيتم تجهيز فهرس الدروس الرسمي لمستوى:{' '}
                        <strong className="font-bold">{selectedGradeLevel}</strong>
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                    <label
                      htmlFor="parent-link-code"
                      className="block text-sm font-bold text-[#101D30] dark:text-white"
                    >
                      3. رمز الأب / ولي الأمر
                    </label>
                    <div className="relative">
                      <input
                        id="parent-link-code"
                        type="text"
                        dir="ltr"
                        value={parentCodeInput}
                        onChange={(e) => setParentCodeInput(e.target.value.toUpperCase())}
                        placeholder="XXXX-XXXX"
                        maxLength={12}
                        disabled={isProcessing}
                        className="w-full min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 dark:border-slate-600 bg-white dark:bg-[#0D1626] font-mono text-base tracking-widest text-center text-slate-900 dark:text-slate-100 placeholder:text-slate-400 dark:placeholder:text-slate-500 focus:outline-none focus:ring-2 focus:ring-[#174A7E] focus:border-[#174A7E]"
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
                    className="w-full min-h-[46px] px-5 py-2.5 rounded-xl bg-[#174A7E] hover:bg-[#103861] text-white text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    {isProcessing && <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />}
                    <span>حفظ المستوى وإرسال طلب الربط</span>
                  </button>

                  <div className="text-center">
                    <button
                      type="button"
                      onClick={() => void onSkipStudentCode(selectedGradeLevel)}
                      disabled={isProcessing}
                      className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-[#174A7E] dark:hover:text-[#60A5FA] hover:underline cursor-pointer disabled:opacity-50"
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

