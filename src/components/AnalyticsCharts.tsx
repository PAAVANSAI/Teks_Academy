import { useMemo } from 'react';
import { motion } from 'framer-motion';
import { BarChart3, Layers } from 'lucide-react';
import { EnrichedAttempt } from '../types/exam';

interface AnalyticsChartsProps {
  attempts: EnrichedAttempt[];
}

interface ScoreBucket {
  label: string;
  count: number;
  pctOfTotal: number;
}

interface SectionStat {
  sectionTitle: string;
  totalAnswers: number;
  correctCount: number;
  accuracyPct: number;
  avgTimeSec: number;
  timeoutPct: number;
}

export function AnalyticsCharts({ attempts }: AnalyticsChartsProps) {
  const buckets = useMemo<ScoreBucket[]>(() => {
    const counts = [0, 0, 0, 0, 0];
    for (const a of attempts) {
      if (a.percentage < 20) counts[0]++;
      else if (a.percentage < 40) counts[1]++;
      else if (a.percentage < 60) counts[2]++;
      else if (a.percentage < 80) counts[3]++;
      else counts[4]++;
    }

    const labels = ['0–19%', '20–39%', '40–59%', '60–79%', '80–100%'];
    const total = Math.max(1, attempts.length);
    return labels.map((label, idx) => ({
      label,
      count: counts[idx],
      pctOfTotal: Math.round((counts[idx] / total) * 100),
    }));
  }, [attempts]);

  const maxBucketCount = Math.max(1, ...buckets.map((b) => b.count));

  const sectionStats = useMemo<SectionStat[]>(() => {
    const map = new Map<
      string,
      { total: number; correct: number; timeSum: number; timeouts: number }
    >();

    for (const attempt of attempts) {
      for (const ans of attempt.answers) {
        const title = ans.sectionTitle?.trim() || 'General Assessment';
        const cur = map.get(title) ?? {
          total: 0,
          correct: 0,
          timeSum: 0,
          timeouts: 0,
        };
        cur.total += 1;
        if (ans.isCorrect) cur.correct += 1;
        cur.timeSum += ans.timeSpentSeconds;
        if (ans.timedOut) cur.timeouts += 1;
        map.set(title, cur);
      }
    }

    return Array.from(map.entries()).map(([sectionTitle, stat]) => ({
      sectionTitle,
      totalAnswers: stat.total,
      correctCount: stat.correct,
      accuracyPct: Math.round((stat.correct / Math.max(1, stat.total)) * 100),
      avgTimeSec: Math.round(stat.timeSum / Math.max(1, stat.total)),
      timeoutPct: Math.round((stat.timeouts / Math.max(1, stat.total)) * 100),
    }));
  }, [attempts]);

  if (attempts.length === 0) return null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      {/* Score Distribution Histogram */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <BarChart3 className="h-4 w-4" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Score Distribution
              </h3>
              <p className="text-[11px] text-slate-500">
                Candidate spread across {attempts.length} attempt
                {attempts.length === 1 ? '' : 's'}
              </p>
            </div>
          </div>
        </div>

        <div className="grid h-44 grid-cols-5 items-end gap-3 pt-4">
          {buckets.map((bucket) => {
            const heightRatio = bucket.count / maxBucketCount;
            return (
              <div
                key={bucket.label}
                className="flex h-full flex-col items-center justify-end gap-1.5"
              >
                <span className="font-mono text-[11px] font-semibold text-slate-700">
                  {bucket.count}
                </span>
                <div className="flex w-full flex-1 items-end rounded-lg bg-slate-100 p-1">
                  <motion.div
                    initial={{ scaleY: 0 }}
                    animate={{ scaleY: Math.max(bucket.count > 0 ? 0.06 : 0, heightRatio) }}
                    transition={{ duration: 0.35, ease: 'easeOut' }}
                    style={{ originY: 1 }}
                    className="h-full w-full rounded-md bg-slate-900"
                    title={`${bucket.label}: ${bucket.count} (${bucket.pctOfTotal}%)`}
                  />
                </div>
                <span className="font-mono text-[11px] font-medium text-slate-500">
                  {bucket.label}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section-Wise Breakdown */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-4 flex items-center gap-2">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
            <Layers className="h-4 w-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Section-Wise Accuracy & Timing
            </h3>
            <p className="text-[11px] text-slate-500">
              Average score, time per question, and timeout rate per section
            </p>
          </div>
        </div>

        <div className="max-h-44 space-y-3 overflow-y-auto pr-1">
          {sectionStats.map((sec) => (
            <div key={sec.sectionTitle} className="space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-semibold text-slate-800">
                  {sec.sectionTitle}
                </span>
                <div className="flex shrink-0 items-center gap-2 font-mono text-[11px] text-slate-500">
                  <span>{sec.avgTimeSec}s avg</span>
                  <span>•</span>
                  <span>{sec.timeoutPct}% timed out</span>
                  <span className="font-bold text-slate-900">{sec.accuracyPct}%</span>
                </div>
              </div>
              <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
                <motion.div
                  initial={{ scaleX: 0 }}
                  animate={{ scaleX: sec.accuracyPct / 100 }}
                  transition={{ duration: 0.4, ease: 'easeOut' }}
                  style={{ originX: 0 }}
                  className={`h-full w-full rounded-full ${
                    sec.accuracyPct >= 70
                      ? 'bg-emerald-600'
                      : sec.accuracyPct >= 40
                        ? 'bg-slate-900'
                        : 'bg-rose-600'
                  }`}
                />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
