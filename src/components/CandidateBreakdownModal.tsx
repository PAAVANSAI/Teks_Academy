import {
  X,
  CheckCircle2,
  XCircle,
  Clock,
  ShieldAlert,
  HelpCircle,
  Trash2,
} from 'lucide-react';
import { EnrichedAttempt } from '../types/exam';
import { formatDurationMMSS, formatTimestamp } from '../utils/formatters';

interface CandidateBreakdownModalProps {
  attempt: EnrichedAttempt | null;
  onClose: () => void;
  onDeleteAttempt?: (attempt: EnrichedAttempt) => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function CandidateBreakdownModal({
  attempt,
  onClose,
  onDeleteAttempt,
}: CandidateBreakdownModalProps) {
  if (!attempt) return null;

  const isTerminated = attempt.status === 'Auto-Terminated';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-200 px-6 py-5">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-lg font-bold text-slate-900">{attempt.candidateName}</h2>
              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-700">
                {attempt.candidateEmail}
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                  isTerminated
                    ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                    : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                }`}
              >
                {attempt.status}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              {attempt.examTitle}
              {attempt.subjectName ? ` • Subject: ${attempt.subjectName}` : ''}
              {attempt.facultyName ? ` (${attempt.facultyName})` : ''} • Submitted{' '}
              {formatTimestamp(attempt.submittedAt)} • Attempt #{attempt.attemptNumberForExam}
            </p>
            {attempt.candidateMetadata &&
              Object.keys(attempt.candidateMetadata).length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {Object.entries(attempt.candidateMetadata).map(([key, val]) => (
                    <span
                      key={key}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                    >
                      {key}: <strong>{val}</strong>
                    </span>
                  ))}
                </div>
              )}
          </div>
          <div className="flex items-center gap-2">
            {onDeleteAttempt && (
              <button
                type="button"
                onClick={() => onDeleteAttempt(attempt)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-white px-3 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete Marks
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              aria-label="Close breakdown modal"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-3 border-b border-slate-200 bg-slate-50 px-6 py-4">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Score
            </span>
            <p className="mt-0.5 font-mono text-base font-bold text-slate-900">
              {attempt.score} / {attempt.totalQuestions} ({attempt.percentage}%)
            </p>
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Total Time
            </span>
            <p className="mt-0.5 font-mono text-base font-bold text-slate-900">
              {formatDurationMMSS(attempt.totalTimeSeconds)}
            </p>
          </div>
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Violation Status
            </span>
            <p
              className={`mt-0.5 text-xs font-semibold ${
                isTerminated ? 'text-rose-700' : 'text-emerald-700'
              }`}
            >
              {attempt.violationReason || 'Clean Session (No Violations)'}
            </p>
          </div>
        </div>

        {/* Question-by-question breakdown */}
        <div className="flex-1 space-y-4 overflow-y-auto p-6">
          {isTerminated && attempt.violationReason && (
            <div className="flex items-center gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
              <ShieldAlert className="h-4 w-4 shrink-0 text-rose-600" />
              <span>
                Session was locked immediately: <strong>{attempt.violationReason}</strong>.
                Unreached questions were automatically recorded as unanswered.
              </span>
            </div>
          )}

          {attempt.answers.map((ans, idx) => {
            const unanswered = ans.selectedIndex === null;
            return (
              <div
                key={`${ans.questionId}-${idx}`}
                className="rounded-xl border border-slate-200 bg-white p-4"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded bg-slate-100 px-2 py-0.5 font-mono text-xs font-semibold text-slate-700">
                      Q{idx + 1}
                    </span>
                    {ans.sectionTitle && (
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {ans.sectionTitle}
                      </span>
                    )}
                    {ans.isCorrect ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Correct
                      </span>
                    ) : unanswered ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-slate-500">
                        <HelpCircle className="h-3.5 w-3.5" />
                        {ans.timedOut ? 'Timed Out (Unanswered)' : 'Unanswered'}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-rose-700">
                        <XCircle className="h-3.5 w-3.5" />
                        Incorrect
                      </span>
                    )}
                  </div>

                  <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-500">
                    <Clock className="h-3 w-3" />
                    {ans.timeSpentSeconds}s / {ans.timeLimitSeconds}s
                  </span>
                </div>

                <p className="mt-2.5 whitespace-pre-wrap text-sm font-medium text-slate-900">
                  {ans.questionText}
                </p>

                {ans.questionType === 'datascience' ? (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-semibold text-amber-900">
                          Colab Notebook (Python DS)
                        </span>
                        {ans.datasetFileName && (
                          <span className="rounded-md bg-slate-100 px-2 py-0.5 font-mono text-[11px] text-slate-700">
                            Dataset: {ans.datasetFileName}
                          </span>
                        )}
                      </div>
                      {(ans.totalTests ?? 0) > 0 && (
                        <span className="font-mono font-semibold text-slate-700">
                          Checks Passed: {ans.passedTests ?? 0} / {ans.totalTests ?? 0}
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Submitted Notebook Code
                      </p>
                      <pre className="max-h-56 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-xs text-slate-100">
                        {ans.submittedCode || '# No notebook code submitted'}
                      </pre>
                    </div>
                    {ans.dsOutputText && (
                      <div>
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Captured Cell Outputs
                        </p>
                        <pre className="max-h-44 overflow-auto whitespace-pre-wrap rounded-xl border border-slate-200 bg-slate-50 p-3 font-mono text-[11px] text-slate-800">
                          {ans.dsOutputText}
                        </pre>
                      </div>
                    )}
                    {ans.dsCharts && ans.dsCharts.length > 0 && (
                      <div>
                        <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                          Generated Matplotlib / Seaborn Plots ({ans.dsCharts.length})
                        </p>
                        <div className="grid gap-3 sm:grid-cols-2">
                          {ans.dsCharts.map((chart, cIdx) => (
                            <div
                              key={cIdx}
                              className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2"
                            >
                              <img
                                src={chart}
                                alt={`Plot ${cIdx + 1}`}
                                className="mx-auto max-h-56 w-auto object-contain"
                              />
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : ans.questionType === 'coding' ? (
                  <div className="mt-3 space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-[11px] font-semibold text-white">
                        {ans.codingLanguage === 'java' ? 'Java' : 'Python 3'}
                      </span>
                      <span className="font-mono font-semibold text-slate-700">
                        Test Cases Passed: {ans.passedTests ?? 0} / {ans.totalTests ?? 0}
                      </span>
                    </div>
                    <div>
                      <p className="mb-1 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Submitted Code
                      </p>
                      <pre className="max-h-56 overflow-auto rounded-xl bg-slate-900 p-3 font-mono text-xs text-slate-100">
                        {ans.submittedCode || '// No code submitted'}
                      </pre>
                    </div>
                  </div>
                ) : (
                  <div className="mt-3 space-y-1.5">
                    {ans.options.map((opt, optIdx) => {
                      const isCandidateChoice = ans.selectedIndex === optIdx;
                      const isCorrectChoice = ans.correctIndex === optIdx;

                      let rowStyle = 'border-slate-100 bg-slate-50 text-slate-600';
                      if (isCorrectChoice) {
                        rowStyle =
                          'border-emerald-200 bg-emerald-50 text-emerald-900 font-medium';
                      } else if (isCandidateChoice && !ans.isCorrect) {
                        rowStyle = 'border-rose-200 bg-rose-50 text-rose-900 font-medium';
                      }

                      return (
                        <div
                          key={optIdx}
                          className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs ${rowStyle}`}
                        >
                          <span>
                            <strong className="mr-2 font-mono">
                              {OPTION_LABELS[optIdx] ?? optIdx + 1}.
                            </strong>
                            {opt}
                          </span>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {isCandidateChoice && (
                              <span className="rounded bg-white/80 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide ring-1 ring-current/20">
                                Selected
                              </span>
                            )}
                            {isCorrectChoice && (
                              <span className="rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-white">
                                Answer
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
      </div>
    </div>
  );
}
