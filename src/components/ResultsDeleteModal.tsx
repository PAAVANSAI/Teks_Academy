import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  Loader2,
  ShieldAlert,
  Trash2,
  X,
} from 'lucide-react';
import { EnrichedAttempt } from '../types/exam';

export type DeleteModalState =
  | { mode: 'single-student'; attempt: EnrichedAttempt }
  | {
      mode: 'clear-institute';
      allAttempts: EnrichedAttempt[];
      filteredAttempts: EnrichedAttempt[];
      isFiltered: boolean;
    };

interface ResultsDeleteModalProps {
  state: DeleteModalState | null;
  onClose: () => void;
  onConfirmDeleteSingle: (
    attempt: EnrichedAttempt,
    deleteAllForStudentInPaper: boolean
  ) => Promise<void>;
  onConfirmClearInstitute: (scope: 'filtered' | 'all') => Promise<void>;
}

export function ResultsDeleteModal({
  state,
  onClose,
  onConfirmDeleteSingle,
  onConfirmClearInstitute,
}: ResultsDeleteModalProps) {
  const [step, setStep] = useState<1 | 2>(1);
  const [deleteAllForStudent, setDeleteAllForStudent] = useState(false);
  const [clearScope, setClearScope] = useState<'filtered' | 'all'>('all');
  const [confirmText, setConfirmText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStep(1);
    setDeleteAllForStudent(false);
    setConfirmText('');
    setSubmitting(false);
    setError(null);
    if (state?.mode === 'clear-institute') {
      setClearScope(state.isFiltered ? 'filtered' : 'all');
    }
  }, [state]);

  if (!state) return null;

  const isSingle = state.mode === 'single-student';
  const targetAttemptsCount = isSingle
    ? deleteAllForStudent
      ? state.attempt.totalAttemptsForExamByCandidate
      : 1
    : clearScope === 'filtered'
      ? state.filteredAttempts.length
      : state.allAttempts.length;

  const canRunFinalAction = isSingle
    ? true
    : confirmText.trim().toUpperCase() === 'CLEAR' && targetAttemptsCount > 0;

  const handleFinalConfirm = async () => {
    if (!canRunFinalAction || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      if (isSingle) {
        await onConfirmDeleteSingle(state.attempt, deleteAllForStudent);
      } else {
        await onConfirmClearInstitute(clearScope);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to delete results.');
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm"
      onClick={() => {
        if (!submitting) onClose();
      }}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-200 bg-rose-50/70 px-6 py-4">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-rose-100 text-rose-700">
              {step === 1 ? (
                <AlertTriangle className="h-5 w-5" />
              ) : (
                <ShieldAlert className="h-5 w-5" />
              )}
            </div>
            <div>
              <span className="inline-flex items-center rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-rose-800">
                Double Confirmation • Step {step} of 2
              </span>
              <h2 className="mt-0.5 text-base font-bold text-slate-900">
                {isSingle
                  ? step === 1
                    ? "Delete Student's Marks"
                    : 'Final Confirmation: Delete Marks'
                  : step === 1
                    ? 'Clear Institute Results'
                    : 'Final Confirmation: Erase Results'}
              </h2>
            </div>
          </div>

          <button
            type="button"
            disabled={submitting}
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-white hover:text-slate-700 disabled:opacity-40"
            aria-label="Close confirmation dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-6">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
              {error}
            </div>
          )}

          {isSingle ? (
            <>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                <p className="font-bold text-slate-900">{state.attempt.candidateName}</p>
                <p className="mt-0.5 font-mono text-slate-600">
                  Roll No / ID: {state.attempt.candidateEmail}
                </p>
                <p className="mt-1.5 text-slate-700">
                  <strong>Exam:</strong> {state.attempt.examTitle}
                  {state.attempt.subjectName ? ` • ${state.attempt.subjectName}` : ''}
                </p>
                <p className="mt-1 font-mono text-slate-800">
                  <strong>Score:</strong> {state.attempt.score} /{' '}
                  {state.attempt.totalQuestions} ({state.attempt.percentage}%) • Attempt #
                  {state.attempt.attemptNumberForExam}
                </p>
              </div>

              {step === 1 && state.attempt.totalAttemptsForExamByCandidate > 1 && (
                <div className="space-y-2 rounded-xl border border-slate-200 bg-white p-3.5 text-xs">
                  <p className="font-semibold text-slate-800">
                    This student has {state.attempt.totalAttemptsForExamByCandidate}{' '}
                    attempts for this exam/subject:
                  </p>
                  <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                    <input
                      type="radio"
                      name="singleDeleteScope"
                      checked={!deleteAllForStudent}
                      onChange={() => setDeleteAllForStudent(false)}
                    />
                    <span>
                      Delete only this record (Attempt #{state.attempt.attemptNumberForExam})
                    </span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2 font-medium text-rose-700">
                    <input
                      type="radio"
                      name="singleDeleteScope"
                      checked={deleteAllForStudent}
                      onChange={() => setDeleteAllForStudent(true)}
                    />
                    <span>
                      Delete all {state.attempt.totalAttemptsForExamByCandidate} attempts
                      and marks for this student
                    </span>
                  </label>
                </div>
              )}

              {step === 1 ? (
                <p className="text-xs leading-relaxed text-slate-600">
                  This removes the selected attempt record, marks, and submitted answers,
                  and frees the student&apos;s attempt lock if applicable. Click{' '}
                  <strong>Continue</strong> to review final confirmation.
                </p>
              ) : (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-900">
                  <strong>Second &amp; Final Check:</strong> You are about to permanently
                  erase <strong>{targetAttemptsCount}</strong> mark record
                  {targetAttemptsCount === 1 ? '' : 's'} for{' '}
                  <strong>{state.attempt.candidateName}</strong> (
                  <span className="font-mono">{state.attempt.candidateEmail}</span>). This
                  cannot be undone.
                </div>
              )}
            </>
          ) : (
            <>
              {step === 1 ? (
                <div className="space-y-3">
                  {state.isFiltered ? (
                    <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-4 text-xs">
                      <p className="font-semibold text-slate-900">
                        Choose which Institute results to clear:
                      </p>
                      <label className="flex cursor-pointer items-center gap-2 text-slate-700">
                        <input
                          type="radio"
                          name="clearScope"
                          checked={clearScope === 'filtered'}
                          onChange={() => setClearScope('filtered')}
                        />
                        <span>
                          Clear <strong>currently filtered</strong> results only (
                          <strong>{state.filteredAttempts.length}</strong> attempts)
                        </span>
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 font-medium text-rose-700">
                        <input
                          type="radio"
                          name="clearScope"
                          checked={clearScope === 'all'}
                          onChange={() => setClearScope('all')}
                        />
                        <span>
                          Clear <strong>ALL Institute results</strong> (
                          <strong>{state.allAttempts.length}</strong> attempts)
                        </span>
                      </label>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 text-xs text-rose-900">
                      This will permanently erase{' '}
                      <strong>all {state.allAttempts.length} student result records</strong>{' '}
                      and attempt locks from the Institute dashboard.
                    </div>
                  )}

                  <p className="text-xs leading-relaxed text-slate-600">
                    Tip: Export your Excel sheet first if you want an offline backup. Exams,
                    faculty accounts, and question papers are <strong>not</strong> deleted.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs leading-relaxed text-rose-900">
                    <strong>Final Confirmation Required:</strong> Permanently deleting{' '}
                    <strong>{targetAttemptsCount}</strong> student attempt record
                    {targetAttemptsCount === 1 ? '' : 's'}
                    {clearScope === 'all' ? ' across ALL exams & subjects' : ' matching your current filter'}
                    . This action cannot be undone.
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Type <span className="font-mono text-rose-700">CLEAR</span> to unlock
                      permanent deletion:
                    </label>
                    <input
                      type="text"
                      autoFocus
                      value={confirmText}
                      onChange={(e) => setConfirmText(e.target.value)}
                      placeholder="Type CLEAR"
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 font-mono text-sm text-slate-900 focus:border-rose-600 focus:outline-none"
                    />
                    {confirmText.trim().toUpperCase() === 'CLEAR' && (
                      <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Confirmation phrase verified
                      </p>
                    )}
                  </div>
                </div>
              )}
            </>
          )}

          {/* Footer Buttons */}
          <div className="flex flex-wrap items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={onClose}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
            >
              Cancel
            </button>

            {step === 1 ? (
              <button
                type="button"
                disabled={targetAttemptsCount === 0}
                onClick={() => setStep(2)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-40"
              >
                <span>Confirm Step 1 &amp; Continue</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            ) : (
              <>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => {
                    setStep(1);
                    setConfirmText('');
                  }}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
                >
                  Back
                </button>
                <button
                  type="button"
                  disabled={!canRunFinalAction || submitting}
                  onClick={() => void handleFinalConfirm()}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-rose-700 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-rose-800 disabled:opacity-40"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      Deleting...
                    </>
                  ) : (
                    <>
                      <Trash2 className="h-3.5 w-3.5" />
                      {isSingle
                        ? `Permanently Delete (${targetAttemptsCount})`
                        : `Permanently Clear ${targetAttemptsCount} Result${
                            targetAttemptsCount === 1 ? '' : 's'
                          }`}
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
