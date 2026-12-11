import { useState } from 'react';
import { X, Save } from 'lucide-react';
import { ExamDefinition } from '../types/exam';
import { DEFAULT_QUESTION_TIME_SECONDS } from '../data/sampleExams';
import {
  fromDatetimeLocalValue,
  slugifyExamId,
  toDatetimeLocalValue,
} from '../utils/formatters';
import { normalizeExamDefinition } from '../utils/examPaper';

interface ExamManagerModalProps {
  initialExam: ExamDefinition | null;
  createdByEmail?: string;
  onClose: () => void;
  onSave: (exam: ExamDefinition) => Promise<void>;
}

export function ExamManagerModal({
  initialExam,
  createdByEmail,
  onClose,
  onSave,
}: ExamManagerModalProps) {
  const normalizedInitial = initialExam ? normalizeExamDefinition(initialExam) : null;
  const isEditing = Boolean(normalizedInitial);

  const [title, setTitle] = useState(normalizedInitial?.title ?? '');
  const [description, setDescription] = useState(normalizedInitial?.description ?? '');
  const [defaultTime, setDefaultTime] = useState(
    normalizedInitial?.defaultQuestionTimeSeconds ?? DEFAULT_QUESTION_TIME_SECONDS
  );
  const [maxAttemptsPerStudent, setMaxAttemptsPerStudent] = useState<string>(
    normalizedInitial?.maxAttemptsPerStudent
      ? String(normalizedInitial.maxAttemptsPerStudent)
      : ''
  );
  const [startsAtInput, setStartsAtInput] = useState<string>(
    toDatetimeLocalValue(normalizedInitial?.startsAt)
  );
  const [endsAtInput, setEndsAtInput] = useState<string>(
    toDatetimeLocalValue(normalizedInitial?.endsAt)
  );
  const [isActive, setIsActive] = useState(normalizedInitial?.isActive ?? true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!title.trim()) {
      setError('Shared Exam Title is required.');
      return;
    }

    const parsedMaxAttempts = maxAttemptsPerStudent.trim()
      ? Math.max(1, Math.floor(Number(maxAttemptsPerStudent)))
      : null;
    const parsedStartsAt = fromDatetimeLocalValue(startsAtInput);
    const parsedEndsAt = fromDatetimeLocalValue(endsAtInput);

    if (parsedStartsAt && parsedEndsAt && parsedEndsAt <= parsedStartsAt) {
      setError('Schedule end time must be after schedule start time.');
      return;
    }

    setSaving(true);
    try {
      const examPayload: ExamDefinition = {
        id: normalizedInitial?.id ?? slugifyExamId(title),
        title: title.trim(),
        description:
          description.trim() ||
          'Common institute examination. Select your enrolled subject below to load your faculty question paper.',
        defaultQuestionTimeSeconds: Math.max(5, Number(defaultTime) || 60),
        maxAttemptsPerStudent: parsedMaxAttempts,
        startsAt: parsedStartsAt,
        endsAt: parsedEndsAt,
        isActive,
        createdAt: normalizedInitial?.createdAt ?? Date.now(),
        createdByEmail: normalizedInitial?.createdByEmail ?? createdByEmail,
        registrationFields: [],
        sections: normalizedInitial?.sections ?? [],
        questions: normalizedInitial?.questions ?? [],
      };

      await onSave(examPayload);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save shared exam.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEditing ? 'Edit Shared Exam Event' : 'Create Shared Exam Event'}
            </h2>
            <p className="text-xs text-slate-500">
              This common exam name is shared across all faculties. Each faculty adds their own Subject Paper to it.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-5 overflow-y-auto p-6">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Shared Exam Name
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="e.g. Institute Mid-Term Assessment — Dec 2026"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">
                  Description
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Instructions displayed on the portal home page..."
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Default Timer Per Question (sec)
                </label>
                <input
                  type="number"
                  min={5}
                  max={600}
                  value={defaultTime}
                  onChange={(e) => setDefaultTime(Number(e.target.value))}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Default Max Attempts Per Subject
                </label>
                <input
                  type="number"
                  min={1}
                  max={100}
                  value={maxAttemptsPerStudent}
                  onChange={(e) => setMaxAttemptsPerStudent(e.target.value)}
                  placeholder="Unlimited (or 1 for single-attempt lock)"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Opens At (Optional)
                  </label>
                  {startsAtInput && (
                    <button
                      type="button"
                      onClick={() => setStartsAtInput('')}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  type="datetime-local"
                  value={startsAtInput}
                  onChange={(e) => setStartsAtInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-700">
                    Closes At (Optional)
                  </label>
                  {endsAtInput && (
                    <button
                      type="button"
                      onClick={() => setEndsAtInput('')}
                      className="text-[11px] font-semibold text-slate-500 hover:text-slate-800"
                    >
                      Clear
                    </button>
                  )}
                </div>
                <input
                  type="datetime-local"
                  value={endsAtInput}
                  onChange={(e) => setEndsAtInput(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900"
                />
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={isActive}
                onChange={(e) => setIsActive(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
              />
              Active & visible to students on Portal Home
            </label>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving...' : 'Save Shared Exam'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
