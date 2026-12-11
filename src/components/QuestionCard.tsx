import { motion } from 'framer-motion';
import { CheckCircle2 } from 'lucide-react';
import { ExamQuestion } from '../types/exam';

interface QuestionCardProps {
  question: ExamQuestion;
  questionNumber: number;
  selectedIndex: number | null;
  onSelect: (index: number) => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D', 'E', 'F'];

export function QuestionCard({
  question,
  questionNumber,
  selectedIndex,
  onSelect,
}: QuestionCardProps) {
  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, y: 12, scale: 0.99 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      exit={{ opacity: 0, y: -12, scale: 0.99 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-md shadow-slate-200/50 sm:p-8"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center rounded-lg bg-slate-900/5 px-2.5 py-1 text-xs font-semibold text-slate-800">
          Question {questionNumber}
        </span>
        {question.category && (
          <span className="inline-flex items-center rounded-full border border-slate-200 bg-slate-50 px-3 py-0.5 text-xs font-medium text-slate-600">
            {question.category}
          </span>
        )}
      </div>

      <h2 className="text-lg font-semibold leading-relaxed text-slate-900 sm:text-xl">
        {question.question}
      </h2>

      <div className="mt-6 space-y-3">
        {question.options.map((option, idx) => {
          const isSelected = selectedIndex === idx;
          return (
            <motion.button
              key={idx}
              type="button"
              whileTap={{ scale: 0.992 }}
              onClick={() => onSelect(idx)}
              className={`group flex w-full items-center justify-between gap-4 rounded-xl border p-4 text-left transition-all duration-150 ${
                isSelected
                  ? 'border-slate-900 bg-slate-900 text-white shadow-sm'
                  : 'border-slate-200 bg-white text-slate-800 hover:border-slate-400 hover:bg-slate-50/90'
              }`}
            >
              <div className="flex items-start gap-3.5">
                <span
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-semibold transition-colors ${
                    isSelected
                      ? 'bg-white text-slate-900'
                      : 'bg-slate-100 text-slate-600 group-hover:bg-slate-200'
                  }`}
                >
                  {OPTION_LABELS[idx] ?? idx + 1}
                </span>
                <span className="pt-0.5 text-sm font-medium leading-relaxed sm:text-base">
                  {option}
                </span>
              </div>

              <div className="shrink-0">
                {isSelected ? (
                  <CheckCircle2 className="h-5 w-5 text-white" />
                ) : (
                  <div className="h-5 w-5 rounded-full border-2 border-slate-300 transition-colors group-hover:border-slate-400" />
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </motion.div>
  );
}
