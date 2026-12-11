import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  CheckCircle2,
  ShieldAlert,
  Clock,
  Award,
  ArrowLeft,
  User,
  FileCheck2,
  Printer,
  ShieldCheck,
  BookOpenCheck,
  XCircle,
  HelpCircle,
  ChevronDown,
  ChevronUp,
  Layers,
} from 'lucide-react';
import { ExamAttempt } from '../types/exam';
import { formatDurationMMSS, formatTimestamp } from '../utils/formatters';

interface ExamCompletionScreenProps {
  attempt: ExamAttempt;
  onReturnToLobby: () => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function ExamCompletionScreen({
  attempt,
  onReturnToLobby,
}: ExamCompletionScreenProps) {
  const isTerminated = attempt.status === 'Auto-Terminated';
  const [showAnswerKey, setShowAnswerKey] = useState(true);
  const [printMode, setPrintMode] = useState<'full' | 'scorecard'>('full');

  const answeredCount = attempt.answers.filter((a) =>
    a.questionType === 'coding'
      ? Boolean(a.submittedCode?.trim())
      : a.selectedIndex !== null
  ).length;
  const correctCount = attempt.answers.filter((a) => a.isCorrect).length;
  const wrongCount = attempt.answers.filter((a) =>
    a.questionType === 'coding'
      ? Boolean(a.submittedCode?.trim()) && !a.isCorrect
      : a.selectedIndex !== null && !a.isCorrect
  ).length;
  const unansweredCount = attempt.totalQuestions - answeredCount;

  const sectionBreakdown = useMemo(() => {
    const map = new Map<
      string,
      { title: string; correct: number; total: number; timeSpent: number }
    >();
    for (const ans of attempt.answers) {
      const title = ans.sectionTitle?.trim() || 'General Assessment';
      const cur = map.get(title) ?? { title, correct: 0, total: 0, timeSpent: 0 };
      cur.total += 1;
      if (ans.isCorrect) cur.correct += 1;
      cur.timeSpent += ans.timeSpentSeconds;
      map.set(title, cur);
    }
    return Array.from(map.values());
  }, [attempt.answers]);

  const handlePrintPdf = (mode: 'full' | 'scorecard') => {
    setPrintMode(mode);
    if (mode === 'full') {
      setShowAnswerKey(true);
    }
    window.setTimeout(() => {
      window.print();
    }, 80);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-4 sm:p-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-3xl space-y-6">
        {/* PAGE 1: UPDATED OFFICIAL SCORECARD */}
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 10 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.28 }}
          className="print-card rounded-2xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8"
        >
          {/* Official Brand Header */}
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-900 text-white">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <span className="block text-sm font-bold tracking-tight text-slate-900">
                  Teks Academy Official Scorecard
                </span>
                <span className="block text-[11px] text-slate-500">
                  Verified Student Assessment Report
                </span>
              </div>
            </div>
            <div className="text-right font-mono text-[11px] text-slate-500">
              <p>Receipt: {attempt.id.slice(0, 16)}</p>
              <p>{formatTimestamp(attempt.submittedAt)}</p>
            </div>
          </div>

          <div className="flex flex-col items-center text-center">
            <div
              className={`mb-3 flex h-14 w-14 items-center justify-center rounded-2xl ${
                isTerminated
                  ? 'bg-rose-100 text-rose-600'
                  : 'bg-emerald-100 text-emerald-600'
              }`}
            >
              {isTerminated ? (
                <ShieldAlert className="h-7 w-7" />
              ) : (
                <CheckCircle2 className="h-7 w-7" />
              )}
            </div>

            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-semibold ${
                isTerminated
                  ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                  : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
              }`}
            >
              {isTerminated ? 'Session Locked & Auto-Submitted' : 'Assessment Completed'}
            </span>

            <h1 className="mt-3 text-2xl font-bold tracking-tight text-slate-900">
              {attempt.examTitle}
            </h1>
            {attempt.subjectName && (
              <p className="mt-1 text-sm font-semibold text-slate-700">
                Subject: {attempt.subjectName}
                {attempt.facultyName ? ` • Faculty: ${attempt.facultyName}` : ''}
              </p>
            )}
          </div>

          {/* Student Identity Strip */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
            <div className="flex items-center gap-2.5 text-slate-800">
              <User className="h-4 w-4 text-slate-500" />
              <span className="font-semibold">{attempt.candidateName}</span>
            </div>
            <span className="font-mono text-xs font-semibold text-slate-600">
              ID / Roll No: {attempt.candidateEmail}
            </span>
          </div>

          {isTerminated && attempt.violationReason && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 p-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-rose-700">
                Violation Reason Logged
              </p>
              <p className="mt-1 text-sm font-medium text-rose-900">
                {attempt.violationReason}
              </p>
            </div>
          )}

          {/* Primary Metrics Grid */}
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Award className="h-3.5 w-3.5" />
                Score
              </div>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                {attempt.score} / {attempt.totalQuestions}
              </p>
              <p className="text-xs font-semibold text-slate-600">
                {attempt.percentage}%
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Accuracy
              </div>
              <p className="mt-1 font-mono text-xl font-bold text-emerald-700">
                {correctCount} Right
              </p>
              <p className="text-xs font-medium text-slate-600">
                {wrongCount} wrong • {unansweredCount} skipped
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <Clock className="h-3.5 w-3.5" />
                Time Taken
              </div>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                {formatDurationMMSS(attempt.totalTimeSeconds)}
              </p>
              <p className="text-xs font-medium text-slate-600">mm:ss</p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                <FileCheck2 className="h-3.5 w-3.5" />
                Attempted
              </div>
              <p className="mt-1 font-mono text-xl font-bold text-slate-900">
                {answeredCount} / {attempt.totalQuestions}
              </p>
              <p className="text-xs font-medium text-slate-600">questions</p>
            </div>
          </div>

          {/* Section-Wise Score Summary */}
          {sectionBreakdown.length > 0 && (
            <div className="mt-5 rounded-xl border border-slate-200 bg-white p-4">
              <div className="mb-3 flex items-center gap-2">
                <Layers className="h-4 w-4 text-slate-600" />
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-700">
                  Section-Wise Marks Breakdown
                </h2>
              </div>
              <div className="divide-y divide-slate-100">
                {sectionBreakdown.map((sec) => {
                  const pct = Math.round((sec.correct / Math.max(1, sec.total)) * 100);
                  return (
                    <div
                      key={sec.title}
                      className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                    >
                      <span className="font-medium text-slate-800">{sec.title}</span>
                      <div className="flex items-center gap-3 font-mono">
                        <span className="text-slate-500">{sec.timeSpent}s</span>
                        <span className="font-bold text-slate-900">
                          {sec.correct} / {sec.total} ({pct}%)
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Action Buttons (Hidden in Print/PDF) */}
          <div className="no-print mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              onClick={() => handlePrintPdf('full')}
              className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-3 text-xs font-semibold text-white transition-colors hover:bg-slate-800 sm:text-sm"
            >
              <Printer className="h-4 w-4" />
              Download Scorecard + Answer Key (PDF)
            </button>

            <button
              type="button"
              onClick={() => handlePrintPdf('scorecard')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-3 text-xs font-semibold text-slate-800 transition-colors hover:bg-slate-50 sm:text-sm"
            >
              <Printer className="h-4 w-4" />
              Scorecard Only (PDF)
            </button>

            <button
              type="button"
              onClick={onReturnToLobby}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-100 sm:text-sm"
            >
              <ArrowLeft className="h-4 w-4" />
              Lobby
            </button>
          </div>
        </motion.div>

        {/* PAGE 2+: QUESTION PAPER & OFFICIAL ANSWER KEY */}
        <div
          className={`print-card rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8 ${
            printMode === 'scorecard' ? 'print:hidden' : 'print-page-break'
          }`}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-800">
                <BookOpenCheck className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-slate-900 sm:text-lg">
                  Question Paper & Official Answer Key
                </h2>
                <p className="text-xs text-slate-500">
                  {attempt.subjectName || attempt.examTitle} • {attempt.totalQuestions}{' '}
                  Questions • Student: {attempt.candidateName} ({attempt.candidateEmail})
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setShowAnswerKey((prev) => !prev)}
              className="no-print inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              {showAnswerKey ? (
                <>
                  <ChevronUp className="h-3.5 w-3.5" />
                  Hide Answer Key
                </>
              ) : (
                <>
                  <ChevronDown className="h-3.5 w-3.5" />
                  Show Answer Key
                </>
              )}
            </button>
          </div>

          {showAnswerKey && (
            <div className="mt-5 space-y-4">
              {attempt.answers.map((ans, idx) => {
                const isCoding = ans.questionType === 'coding';
                const isDataScience = ans.questionType === 'datascience';
                const unanswered =
                  isCoding || isDataScience
                    ? !ans.submittedCode?.trim()
                    : ans.selectedIndex === null;
                return (
                  <div
                    key={`${ans.questionId}-${idx}`}
                    className="print-avoid-break rounded-xl border border-slate-200 bg-white p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                          Q{idx + 1}
                        </span>
                        {ans.sectionTitle && (
                          <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                            {ans.sectionTitle}
                          </span>
                        )}
                        {ans.isCorrect ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Correct (+1)
                          </span>
                        ) : unanswered ? (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                            <HelpCircle className="h-3.5 w-3.5" />
                            {ans.timedOut ? 'Timed Out (0)' : 'Unanswered (0)'}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                            <XCircle className="h-3.5 w-3.5" />
                            Incorrect (0)
                          </span>
                        )}
                      </div>

                      <span className="font-mono text-xs text-slate-500">
                        {ans.timeSpentSeconds}s / {ans.timeLimitSeconds}s
                      </span>
                    </div>

                    <p className="mt-2.5 whitespace-pre-wrap text-sm font-semibold leading-relaxed text-slate-900">
                      {ans.questionText}
                    </p>

                    {isDataScience ? (
                      <div className="mt-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
                              Colab Notebook (pandas • numpy • matplotlib • seaborn)
                            </span>
                            {ans.datasetFileName && (
                              <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                                {ans.datasetFileName}
                              </span>
                            )}
                          </div>
                          {(ans.totalTests ?? 0) > 0 && (
                            <span className="font-mono font-semibold text-slate-700">
                              Passed {ans.passedTests ?? 0} / {ans.totalTests ?? 0} checks
                            </span>
                          )}
                        </div>
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Your Notebook Code
                          </span>
                          <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
                            {ans.submittedCode || '# No notebook code submitted'}
                          </pre>
                        </div>
                        {ans.dsCharts && ans.dsCharts.length > 0 && (
                          <div className="grid gap-2 sm:grid-cols-2">
                            {ans.dsCharts.map((chart, cIdx) => (
                              <div
                                key={cIdx}
                                className="overflow-hidden rounded-lg border border-slate-200 bg-white p-2"
                              >
                                <img
                                  src={chart}
                                  alt={`Submitted Plot ${cIdx + 1}`}
                                  className="mx-auto max-h-52 w-auto object-contain"
                                />
                              </div>
                            ))}
                          </div>
                        )}
                        {ans.solutionCode && (
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                              Official Answer Key Solution
                            </span>
                            <pre className="mt-1 overflow-x-auto rounded-lg border border-emerald-200 bg-emerald-50 p-3 font-mono text-[11px] text-emerald-950">
                              {ans.solutionCode}
                            </pre>
                          </div>
                        )}
                      </div>
                    ) : isCoding ? (
                      <div className="mt-3 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-700">
                            {ans.codingLanguage === 'java' ? 'Java 21' : 'Python 3'}
                          </span>
                          <span className="font-mono font-semibold text-slate-700">
                            Passed {ans.passedTests ?? 0} / {ans.totalTests ?? 0} test cases
                          </span>
                        </div>
                        <div>
                          <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                            Your Submitted Code
                          </span>
                          <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-200 bg-slate-900 p-3 font-mono text-[11px] text-slate-100">
                            {ans.submittedCode || '// No code submitted'}
                          </pre>
                        </div>
                        {ans.solutionCode && (
                          <div>
                            <span className="text-[11px] font-semibold uppercase tracking-wider text-emerald-700">
                              Official Answer Key Solution
                            </span>
                            <pre className="mt-1 overflow-x-auto rounded-lg border border-emerald-200 bg-emerald-50 p-3 font-mono text-[11px] text-emerald-950">
                              {ans.solutionCode}
                            </pre>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="mt-3 space-y-1.5">
                        {ans.options.map((opt, optIdx) => {
                          const isYourChoice = ans.selectedIndex === optIdx;
                          const isAnswerKey = ans.correctIndex === optIdx;

                          let rowClass = 'border-slate-100 bg-slate-50 text-slate-700';
                          if (isAnswerKey) {
                            rowClass =
                              'border-emerald-300 bg-emerald-50 text-emerald-950 font-medium';
                          } else if (isYourChoice && !ans.isCorrect) {
                            rowClass =
                              'border-rose-300 bg-rose-50 text-rose-950 font-medium';
                          }

                          return (
                            <div
                              key={optIdx}
                              className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${rowClass}`}
                            >
                              <span>
                                <strong className="mr-2 font-mono">
                                  {OPTION_LABELS[optIdx] ?? optIdx + 1}.
                                </strong>
                                {opt}
                              </span>

                              <div className="flex shrink-0 items-center gap-1.5">
                                {isYourChoice && (
                                  <span
                                    className={`rounded px-1.5 py-0.5 text-[10px] font-semibold uppercase ${
                                      ans.isCorrect
                                        ? 'bg-emerald-100 text-emerald-800'
                                        : 'bg-rose-100 text-rose-800'
                                    }`}
                                  >
                                    Your Answer
                                  </span>
                                )}
                                {isAnswerKey && (
                                  <span className="rounded bg-emerald-700 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
                                    Answer Key
                                  </span>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
