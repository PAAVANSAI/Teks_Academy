import { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  Eye,
  ShieldAlert,
  CheckCircle2,
  Trash2,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { EnrichedAttempt } from '../types/exam';
import { formatDurationMMSS, formatTimestamp } from '../utils/formatters';

export type SortField =
  | 'submittedAt'
  | 'percentage'
  | 'totalTimeSeconds'
  | 'examTitle'
  | 'candidateEmail'
  | 'candidateName';
export type SortDirection = 'asc' | 'desc';

interface AttemptsTableProps {
  attempts: EnrichedAttempt[];
  sortField: SortField;
  sortDirection: SortDirection;
  onSort: (field: SortField) => void;
  onInspect: (attempt: EnrichedAttempt) => void;
  onDeleteAttempt?: (attempt: EnrichedAttempt) => void;
}

export function AttemptsTable({
  attempts,
  sortField,
  sortDirection,
  onSort,
  onInspect,
  onDeleteAttempt,
}: AttemptsTableProps) {
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const totalPages = Math.max(1, Math.ceil(attempts.length / pageSize));

  useEffect(() => {
    if (page > totalPages) {
      setPage(totalPages);
    }
  }, [page, totalPages]);

  const startIdx = (page - 1) * pageSize;
  const visibleAttempts = attempts.slice(startIdx, startIdx + pageSize);

  const SortHeader = ({
    field,
    label,
  }: {
    field: SortField;
    label: string;
  }) => {
    const active = sortField === field;
    return (
      <button
        type="button"
        onClick={() => onSort(field)}
        className={`inline-flex items-center gap-1 text-left text-xs font-semibold uppercase tracking-wider transition-colors ${
          active ? 'text-slate-900' : 'text-slate-500 hover:text-slate-800'
        }`}
      >
        <span>{label}</span>
        <ArrowUpDown className="h-3.5 w-3.5" />
        {active && (
          <span className="font-mono text-[10px] text-slate-400">
            {sortDirection === 'asc' ? '↑' : '↓'}
          </span>
        )}
      </button>
    );
  };

  if (attempts.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
        <p className="text-sm font-medium text-slate-700">
          No exam attempts match your filters.
        </p>
        <p className="mt-1 text-xs text-slate-500">
          Live candidate submissions and anti-cheat violation logs will appear here automatically.
        </p>
      </div>
    );
  }

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="min-w-full divide-y divide-slate-200 text-left">
          <thead className="bg-slate-50">
            <tr>
              <th className="px-5 py-3.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <SortHeader field="candidateName" label="Candidate" />
                  <span className="text-xs text-slate-300">/</span>
                  <SortHeader field="candidateEmail" label="Roll No" />
                </div>
              </th>
              <th className="px-5 py-3.5">
                <SortHeader field="examTitle" label="Exam & Subject" />
              </th>
              <th className="px-5 py-3.5">
                <SortHeader field="percentage" label="Score" />
              </th>
              <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Attempts
              </th>
              <th className="px-5 py-3.5">
                <SortHeader field="totalTimeSeconds" label="Time" />
              </th>
              <th className="px-5 py-3.5 text-xs font-semibold uppercase tracking-wider text-slate-500">
                Status & Reason
              </th>
              <th className="px-5 py-3.5">
                <SortHeader field="submittedAt" label="Submitted" />
              </th>
              <th className="px-5 py-3.5 text-right text-xs font-semibold uppercase tracking-wider text-slate-500">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {visibleAttempts.map((attempt) => {
              const isTerminated = attempt.status === 'Auto-Terminated';
              return (
                <tr
                  key={attempt.id}
                  onClick={() => onInspect(attempt)}
                  className="cursor-pointer transition-colors hover:bg-slate-50/80"
                >
                  <td className="px-5 py-4">
                    <p className="font-semibold text-slate-900">{attempt.candidateName}</p>
                    <p className="font-mono text-xs text-slate-500">{attempt.candidateEmail}</p>
                    {attempt.candidateMetadata &&
                      Object.keys(attempt.candidateMetadata).length > 0 && (
                        <div className="mt-1 flex flex-wrap gap-1">
                          {Object.entries(attempt.candidateMetadata).map(([k, v]) => (
                            <span
                              key={k}
                              className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600"
                            >
                              {v}
                            </span>
                          ))}
                        </div>
                      )}
                  </td>
                  <td className="px-5 py-4">
                    <p className="max-w-[210px] truncate text-xs font-semibold text-slate-800">
                      {attempt.subjectName || attempt.examTitle}
                    </p>
                    {attempt.subjectName && (
                      <p className="max-w-[210px] truncate text-[11px] text-slate-500">
                        {attempt.examTitle}
                      </p>
                    )}
                  </td>
                  <td className="px-5 py-4">
                    <div className="flex items-baseline gap-1.5 font-mono">
                      <span className="font-bold text-slate-900">
                        {attempt.score} / {attempt.totalQuestions}
                      </span>
                      <span className="text-xs text-slate-500">({attempt.percentage}%)</span>
                    </div>
                  </td>
                  <td className="px-5 py-4">
                    <span className="inline-flex items-center rounded-md bg-slate-100 px-2 py-0.5 font-mono text-xs font-medium text-slate-700">
                      #{attempt.attemptNumberForExam} ({attempt.totalAttemptsByCandidate} total)
                    </span>
                  </td>
                  <td className="px-5 py-4 font-mono text-xs font-semibold text-slate-800">
                    {formatDurationMMSS(attempt.totalTimeSeconds)}
                  </td>
                  <td className="px-5 py-4">
                    {isTerminated ? (
                      <div className="space-y-1">
                        <span className="inline-flex items-center gap-1 rounded-full bg-rose-50 px-2.5 py-0.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200">
                          <ShieldAlert className="h-3 w-3" />
                          Auto-Terminated
                        </span>
                        {attempt.violationReason && (
                          <p className="text-[11px] font-medium text-rose-600">
                            {attempt.violationReason}
                          </p>
                        )}
                      </div>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200">
                        <CheckCircle2 className="h-3 w-3" />
                        Completed
                      </span>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-xs text-slate-500">
                    {formatTimestamp(attempt.submittedAt)}
                  </td>
                  <td
                    className="px-5 py-4 text-right"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onInspect(attempt)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Inspect
                      </button>
                      {onDeleteAttempt && (
                        <button
                          type="button"
                          onClick={() => onDeleteAttempt(attempt)}
                          className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-600 transition-colors hover:bg-rose-50"
                          title="Delete this student's marks / attempt"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          Delete
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Pagination Bar for 600+ Candidate Scalability */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 py-3 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span>
            Showing <strong>{startIdx + 1}</strong>–
            <strong>{Math.min(startIdx + pageSize, attempts.length)}</strong> of{' '}
            <strong>{attempts.length}</strong> attempts
          </span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setPage(1);
            }}
            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-700"
          >
            <option value={25}>25 / page</option>
            <option value={50}>50 / page</option>
            <option value={100}>100 / page</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            <ChevronLeft className="h-3.5 w-3.5" />
            Prev
          </button>
          <span className="px-2 font-mono font-semibold text-slate-800">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40"
          >
            Next
            <ChevronRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}
