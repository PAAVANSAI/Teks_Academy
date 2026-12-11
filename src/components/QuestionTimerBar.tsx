import { Clock, AlertTriangle } from 'lucide-react';
import { motion } from 'framer-motion';

interface QuestionTimerBarProps {
  timeLeft: number;
  totalTime: number;
}

export function QuestionTimerBar({ timeLeft, totalTime }: QuestionTimerBarProps) {
  const safeTotal = Math.max(1, totalTime);
  const ratio = Math.max(0, Math.min(1, timeLeft / safeTotal));
  const isWarning = timeLeft < 10;

  return (
    <div className="w-full space-y-2">
      <div className="flex items-center justify-between text-sm">
        <span className="text-xs font-medium text-slate-500">
          Question Time Remaining
        </span>
        <div
          className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 font-mono text-sm font-semibold transition-colors duration-200 ${
            isWarning
              ? 'animate-pulse bg-rose-100 text-rose-700 ring-1 ring-rose-300'
              : 'bg-slate-100 text-slate-900'
          }`}
        >
          {isWarning ? (
            <AlertTriangle className="h-4 w-4 text-rose-600" />
          ) : (
            <Clock className="h-4 w-4 text-slate-600" />
          )}
          <span>{String(timeLeft).padStart(2, '0')}s</span>
        </div>
      </div>

      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-200">
        <motion.div
          className={`h-full w-full origin-left rounded-full transition-colors duration-300 ${
            isWarning ? 'bg-rose-600' : 'bg-slate-900'
          }`}
          initial={false}
          animate={{ scaleX: ratio }}
          transition={{ duration: 0.35, ease: 'easeOut' }}
        />
      </div>
    </div>
  );
}
