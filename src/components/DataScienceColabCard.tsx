import { useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { EditorView } from '@codemirror/view';
import {
  Play,
  Plus,
  RotateCcw,
  RefreshCw,
  Trash2,
  ArrowUp,
  ArrowDown,
  FileSpreadsheet,
  Loader2,
  Sparkles,
  Lock,
  Terminal,
  Copy,
  Check,
  Table2,
} from 'lucide-react';
import { ExamQuestion, TestCaseResult } from '../types/exam';
import { inspectDatasetContent } from '../utils/datasetPreview';
import {
  ColabNotebookCell,
  combineColabCells,
  ensureDataScienceRuntime,
  resetColabKernel,
  runColabCell,
  runDataScienceTestCases,
  sanitizeDatasetFileName,
} from '../utils/dataScienceRunner';

interface DataScienceColabCardProps {
  question: ExamQuestion;
  questionNumber: number;
  cells: ColabNotebookCell[];
  onCellsChange: (cells: ColabNotebookCell[]) => void;
  onResetNotebook: () => void;
  testResults: TestCaseResult[] | null;
  onTestResultsChange: (results: TestCaseResult[] | null) => void;
}

export function DataScienceColabCard({
  question,
  questionNumber,
  cells,
  onCellsChange,
  onResetNotebook,
  testResults,
  onTestResultsChange,
}: DataScienceColabCardProps) {
  const [activeCellId, setActiveCellId] = useState<string>(cells[0]?.id ?? '');
  const [runningCellId, setRunningCellId] = useState<string | null>(null);
  const [runningAll, setRunningAll] = useState(false);
  const [runningTests, setRunningTests] = useState(false);
  const [restarting, setRestarting] = useState(false);
  const [runtimeStatus, setRuntimeStatus] = useState<string>(
    'Initializing pandas, numpy, matplotlib & seaborn...'
  );
  const [runtimeReady, setRuntimeReady] = useState(false);
  const [runtimeError, setRuntimeError] = useState<string | null>(null);
  const [executionCounts, setExecutionCounts] = useState<Record<string, number>>({});
  const [nextExecNum, setNextExecNum] = useState(1);
  const [copiedSnippet, setCopiedSnippet] = useState(false);
  const [showFullPreview, setShowFullPreview] = useState(true);

  const extensions = useMemo(() => [python(), EditorView.lineWrapping], []);
  const datasetFileName = sanitizeDatasetFileName(question.datasetFileName);
  const datasetContent = question.datasetContent ?? '';

  const datasetInspection = useMemo(
    () => inspectDatasetContent(datasetContent, datasetFileName, 8),
    [datasetContent, datasetFileName]
  );

  const allTestCases = question.testCases ?? [];
  const sampleTestCases = allTestCases.filter((tc) => !tc.isHidden);
  const hiddenTestCases = allTestCases.filter((tc) => tc.isHidden);
  const displayedCases = sampleTestCases.length > 0 ? sampleTestCases : allTestCases;

  const resultsById = useMemo(
    () => new Map((testResults ?? []).map((r) => [r.testCaseId, r])),
    [testResults]
  );
  const passedCount = testResults ? testResults.filter((r) => r.passed).length : 0;

  useEffect(() => {
    let cancelled = false;
    void ensureDataScienceRuntime((msg) => {
      if (!cancelled) setRuntimeStatus(msg);
    })
      .then(({ seabornReady }) => {
        if (cancelled) return;
        setRuntimeReady(true);
        setRuntimeError(null);
        setRuntimeStatus(
          seabornReady
            ? 'Connected • Python 3 (pandas, numpy, matplotlib, seaborn)'
            : 'Connected • Python 3 (pandas, numpy, matplotlib)'
        );
      })
      .catch((err) => {
        if (cancelled) return;
        setRuntimeError(
          err instanceof Error
            ? err.message
            : 'Failed to initialize Data Science kernel.'
        );
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleUpdateCellCode = (cellId: string, nextCode: string) => {
    onCellsChange(
      cells.map((c) => (c.id === cellId ? { ...c, code: nextCode } : c))
    );
    if (testResults) onTestResultsChange(null);
  };

  const handleAddCell = (afterCellId?: string) => {
    const newCell: ColabNotebookCell = {
      id: `cell_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      code: '',
      result: null,
    };
    if (!afterCellId) {
      onCellsChange([...cells, newCell]);
    } else {
      const idx = cells.findIndex((c) => c.id === afterCellId);
      if (idx === -1) {
        onCellsChange([...cells, newCell]);
      } else {
        const updated = [...cells];
        updated.splice(idx + 1, 0, newCell);
        onCellsChange(updated);
      }
    }
    setActiveCellId(newCell.id);
  };

  const handleDeleteCell = (cellId: string) => {
    if (cells.length <= 1) return;
    const filtered = cells.filter((c) => c.id !== cellId);
    onCellsChange(filtered);
    if (activeCellId === cellId && filtered[0]) {
      setActiveCellId(filtered[0].id);
    }
  };

  const handleMoveCell = (cellId: string, dir: -1 | 1) => {
    const idx = cells.findIndex((c) => c.id === cellId);
    const target = idx + dir;
    if (idx < 0 || target < 0 || target >= cells.length) return;
    const copy = [...cells];
    const [item] = copy.splice(idx, 1);
    copy.splice(target, 0, item);
    onCellsChange(copy);
  };

  const handleRunCell = async (cellId: string, advanceToNext = false) => {
    const cell = cells.find((c) => c.id === cellId);
    if (!cell || runningCellId || runningAll) return;

    setActiveCellId(cellId);
    setRunningCellId(cellId);
    try {
      const res = await runColabCell(
        cell.code,
        datasetFileName,
        datasetContent,
        (msg) => setRuntimeStatus(msg)
      );
      setRuntimeReady(true);
      setRuntimeError(null);
      const execNo = nextExecNum;
      setNextExecNum((n) => n + 1);
      setExecutionCounts((prev) => ({ ...prev, [cellId]: execNo }));

      const updated = cells.map((c) =>
        c.id === cellId ? { ...c, result: res } : c
      );

      if (advanceToNext) {
        const idx = updated.findIndex((c) => c.id === cellId);
        if (idx >= 0 && idx < updated.length - 1) {
          onCellsChange(updated);
          setActiveCellId(updated[idx + 1].id);
        } else {
          const newCell: ColabNotebookCell = {
            id: `cell_${Date.now()}`,
            code: '',
            result: null,
          };
          onCellsChange([...updated, newCell]);
          setActiveCellId(newCell.id);
        }
      } else {
        onCellsChange(updated);
      }
    } catch (err) {
      setRuntimeError(
        err instanceof Error ? err.message : 'Cell execution failed.'
      );
    } finally {
      setRunningCellId(null);
    }
  };

  const handleRunAll = async () => {
    if (runningAll || runningCellId) return;
    setRunningAll(true);
    let workingCells = [...cells];
    let execCounter = nextExecNum;

    try {
      await resetColabKernel(datasetFileName, datasetContent, (msg) =>
        setRuntimeStatus(msg)
      );
      setRuntimeReady(true);
      setRuntimeError(null);

      const newCounts: Record<string, number> = {};
      for (let i = 0; i < workingCells.length; i++) {
        const target = workingCells[i];
        setRunningCellId(target.id);
        setActiveCellId(target.id);
        const res = await runColabCell(
          target.code,
          datasetFileName,
          datasetContent
        );
        newCounts[target.id] = execCounter++;
        workingCells = workingCells.map((c) =>
          c.id === target.id ? { ...c, result: res } : c
        );
        onCellsChange(workingCells);
        setExecutionCounts((prev) => ({ ...prev, ...newCounts }));
        if (res.exitCode !== 0) break;
      }
      setNextExecNum(execCounter);
    } catch (err) {
      setRuntimeError(
        err instanceof Error ? err.message : 'Run All execution failed.'
      );
    } finally {
      setRunningCellId(null);
      setRunningAll(false);
    }
  };

  const handleRestartRuntime = async () => {
    setRestarting(true);
    try {
      await resetColabKernel(datasetFileName, datasetContent, (msg) =>
        setRuntimeStatus(msg)
      );
      setExecutionCounts({});
      setNextExecNum(1);
      onCellsChange(cells.map((c) => ({ ...c, result: null })));
      setRuntimeError(null);
    } finally {
      setRestarting(false);
    }
  };

  const handleRunGradingTests = async () => {
    if (allTestCases.length === 0 || runningTests) return;
    setRunningTests(true);
    try {
      const combined = combineColabCells(cells);
      const targetCases = sampleTestCases.length > 0 ? sampleTestCases : allTestCases;
      const results = await runDataScienceTestCases(
        combined,
        targetCases,
        datasetFileName,
        datasetContent
      );
      onTestResultsChange(results);
    } finally {
      setRunningTests(false);
    }
  };

  const handleCopySnippet = async () => {
    const snippet = `df = pd.read_csv("${datasetFileName}")`;
    await navigator.clipboard.writeText(snippet).catch(() => {});
    setCopiedSnippet(true);
    window.setTimeout(() => setCopiedSnippet(false), 1800);
  };

  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.22 }}
      className="grid gap-4 lg:grid-cols-12"
    >
      {/* Left Sidebar: Problem Instructions & Colab Files / Dataset Explorer */}
      <div className="flex flex-col space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-slate-200/50 lg:col-span-4 lg:max-h-[78vh] lg:overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
              Question {questionNumber}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-semibold text-amber-800 ring-1 ring-amber-200">
              <Sparkles className="h-3 w-3" />
              Colab Notebook
            </span>
          </div>
          {question.category && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {question.category}
            </span>
          )}
        </div>

        <h2 className="whitespace-pre-wrap text-sm font-semibold leading-relaxed text-slate-900 sm:text-base">
          {question.question}
        </h2>

        {/* Mounted Dataset Explorer (Colab Files Sidebar) */}
        <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/90 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <FileSpreadsheet className="h-4 w-4 text-emerald-700" />
              <div>
                <p className="font-mono text-xs font-bold text-slate-900">
                  {datasetContent ? datasetFileName : 'No dataset file attached'}
                </p>
                {datasetContent && (
                  <p className="text-[11px] text-slate-500">
                    {datasetInspection.totalRows} rows × {datasetInspection.totalCols} cols •{' '}
                    <span
                      className={
                        datasetInspection.missingCells > 0
                          ? 'font-semibold text-amber-700'
                          : ''
                      }
                    >
                      {datasetInspection.missingCells} missing
                    </span>{' '}
                    • {datasetInspection.duplicateRows} duplicate
                    {datasetInspection.duplicateRows === 1 ? '' : 's'}
                  </p>
                )}
              </div>
            </div>

            {datasetContent && (
              <button
                type="button"
                onClick={() => setShowFullPreview((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
              >
                <Table2 className="h-3 w-3" />
                {showFullPreview ? 'Hide' : 'Preview'}
              </button>
            )}
          </div>

          {datasetContent && (
            <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-[11px] text-slate-700">
              <span className="truncate">pd.read_csv(&quot;{datasetFileName}&quot;)</span>
              <button
                type="button"
                onClick={() => void handleCopySnippet()}
                className="inline-flex shrink-0 items-center gap-1 text-[10px] font-semibold text-slate-500 hover:text-slate-900"
              >
                {copiedSnippet ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy
                  </>
                )}
              </button>
            </div>
          )}

          {datasetContent && showFullPreview && datasetInspection.columns.length > 0 && (
            <div className="max-h-52 overflow-auto rounded-lg border border-slate-200 bg-white">
              <table className="min-w-full divide-y divide-slate-200 text-left font-mono text-[10px]">
                <thead className="sticky top-0 bg-slate-100 text-slate-700">
                  <tr>
                    <th className="px-2 py-1.5 text-slate-400">#</th>
                    {datasetInspection.columns.map((col, idx) => (
                      <th key={idx} className="whitespace-nowrap px-2 py-1.5 font-bold">
                        {col}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {datasetInspection.rows.map((row, rIdx) => (
                    <tr key={rIdx}>
                      <td className="px-2 py-1 text-slate-400">{rIdx}</td>
                      {row.map((cell, cIdx) => {
                        const empty = !cell || ['na', 'nan', 'null', 'none'].includes(cell.toLowerCase());
                        return (
                          <td
                            key={cIdx}
                            className={`whitespace-nowrap px-2 py-1 ${
                              empty ? 'bg-amber-50 font-semibold text-amber-700' : ''
                            }`}
                          >
                            {empty ? 'NaN' : cell}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
              {datasetInspection.totalRows > datasetInspection.rows.length && (
                <p className="border-t border-slate-100 bg-slate-50 px-2 py-1 text-[10px] text-slate-500">
                  Showing first {datasetInspection.rows.length} of{' '}
                  {datasetInspection.totalRows} rows
                </p>
              )}
            </div>
          )}
        </div>

        {/* Sample / Expected Output Checks if configured */}
        {displayedCases.length > 0 && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Expected Checks ({displayedCases.length})
              </p>
              {hiddenTestCases.length > 0 && (
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                  <Lock className="h-3 w-3" />+{hiddenTestCases.length} hidden
                </span>
              )}
            </div>
            {displayedCases.map((tc, idx) => {
              const res = resultsById.get(tc.id);
              return (
                <div
                  key={tc.id}
                  className={`rounded-xl border p-2.5 text-xs ${
                    !res
                      ? 'border-slate-200 bg-slate-50'
                      : res.passed
                        ? 'border-emerald-300 bg-emerald-50/70'
                        : 'border-rose-300 bg-rose-50/70'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-800">
                      Check #{idx + 1}
                    </span>
                    {res && (
                      <span
                        className={`rounded-full px-2 py-0.5 font-mono text-[10px] font-bold ${
                          res.passed
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {res.passed ? 'PASSED' : 'FAILED'}
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-[10px] font-semibold uppercase text-slate-400">
                    Expected stdout
                  </p>
                  <pre className="mt-0.5 overflow-x-auto rounded border border-slate-200 bg-white p-1.5 font-mono text-[11px] text-slate-800">
                    {tc.expectedOutput}
                  </pre>
                  {res && !res.passed && (
                    <>
                      <p className="mt-1 text-[10px] font-semibold uppercase text-rose-500">
                        Your stdout
                      </p>
                      <pre className="mt-0.5 overflow-x-auto rounded border border-rose-200 bg-white p-1.5 font-mono text-[11px] text-rose-900">
                        {res.error || res.actualOutput || '(no output)'}
                      </pre>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Right Workspace: Google Colab Style Notebook */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-300 bg-[#f8f9fa] shadow-lg lg:col-span-8">
        {/* Colab Menu & Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-white px-4 py-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-2.5 py-1 text-xs font-bold text-amber-900">
              <span className="font-mono text-[11px]">CO</span>
              DataScience_Lab.ipynb
            </span>
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
                runtimeError
                  ? 'border-rose-200 bg-rose-50 text-rose-700'
                  : runtimeReady
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-amber-200 bg-amber-50 text-amber-800'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  runtimeError
                    ? 'bg-rose-500'
                    : runtimeReady
                      ? 'bg-emerald-500'
                      : 'animate-pulse bg-amber-500'
                }`}
              />
              {runtimeError ? 'Kernel Error' : runtimeStatus}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => handleAddCell()}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Code
            </button>

            <button
              type="button"
              disabled={runningAll || Boolean(runningCellId)}
              onClick={() => void handleRunAll()}
              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
            >
              {runningAll ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              Run All
            </button>

            {allTestCases.length > 0 && (
              <button
                type="button"
                disabled={runningTests || runningAll}
                onClick={() => void handleRunGradingTests()}
                className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
              >
                {runningTests ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Terminal className="h-3.5 w-3.5" />
                )}
                {testResults
                  ? `Checks (${passedCount}/${testResults.length})`
                  : 'Run Checks'}
              </button>
            )}

            <button
              type="button"
              disabled={restarting || runningAll}
              onClick={() => void handleRestartRuntime()}
              title="Restart Python kernel & restore clean dataset"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${restarting ? 'animate-spin' : ''}`} />
              Restart
            </button>

            <button
              type="button"
              onClick={onResetNotebook}
              title="Reset starter cells"
              className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>
          </div>
        </div>

        {runtimeError && (
          <div className="mx-4 mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-medium text-rose-800">
            {runtimeError}
          </div>
        )}

        {/* Notebook Cells Feed */}
        <div className="flex-1 space-y-3 overflow-y-auto p-4 lg:max-h-[68vh]">
          {cells.map((cell, idx) => {
            const isActive = activeCellId === cell.id;
            const isRunning = runningCellId === cell.id;
            const execNo = executionCounts[cell.id];
            const res = cell.result;

            return (
              <div
                key={cell.id}
                onClick={() => setActiveCellId(cell.id)}
                className={`group rounded-xl border bg-white transition-shadow ${
                  isActive
                    ? 'border-indigo-400 ring-2 ring-indigo-100 shadow-sm'
                    : 'border-slate-200 hover:border-slate-300'
                }`}
              >
                {/* Cell Header / Actions */}
                <div className="flex items-center justify-between border-b border-slate-100 bg-slate-50/70 px-3 py-1.5">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isRunning || runningAll}
                      onClick={(e) => {
                        e.stopPropagation();
                        void handleRunCell(cell.id, false);
                      }}
                      title="Run cell (Shift + Enter)"
                      className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-900 text-white transition-transform hover:scale-105 hover:bg-indigo-600 disabled:opacity-50"
                    >
                      {isRunning ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Play className="ml-0.5 h-3.5 w-3.5" />
                      )}
                    </button>
                    <span className="font-mono text-xs font-semibold text-slate-500">
                      [{isRunning ? '*' : execNo ?? ' '}]
                    </span>
                    <span className="hidden sm:inline text-[11px] text-slate-400">
                      Cell {idx + 1} • Shift+Enter to run
                    </span>
                  </div>

                  <div className="flex items-center gap-1">
                    {res && (
                      <span className="mr-2 font-mono text-[10px] text-slate-400">
                        {res.executionTimeMs}ms
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleAddCell(cell.id);
                      }}
                      title="Add cell below"
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveCell(cell.id, -1);
                      }}
                      title="Move cell up"
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === cells.length - 1}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleMoveCell(cell.id, 1);
                      }}
                      title="Move cell down"
                      className="rounded p-1 text-slate-400 hover:bg-slate-200/70 hover:text-slate-700 disabled:opacity-30"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                    {cells.length > 1 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDeleteCell(cell.id);
                        }}
                        title="Delete cell"
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Code Editor (Shift+Enter runs cell just like Google Colab) */}
                <div
                  className="text-sm"
                  onKeyDownCapture={(e) => {
                    if (e.key === 'Enter' && e.shiftKey) {
                      e.preventDefault();
                      e.stopPropagation();
                      void handleRunCell(cell.id, true);
                    }
                  }}
                >
                  <CodeMirror
                    value={cell.code}
                    minHeight="84px"
                    maxHeight="260px"
                    extensions={extensions}
                    onChange={(val) => handleUpdateCellCode(cell.id, val)}
                    basicSetup={{
                      lineNumbers: true,
                      foldGutter: false,
                      highlightActiveLine: true,
                      autocompletion: true,
                      bracketMatching: true,
                      indentOnInput: true,
                    }}
                  />
                </div>

                {/* Rich Colab Cell Output */}
                {res &&
                  (res.stdout ||
                    res.stderr ||
                    res.resultText ||
                    res.dataframe ||
                    res.charts.length > 0) && (
                    <div className="space-y-3 border-t border-slate-200 bg-slate-50/60 p-3.5">
                      {res.stdout && (
                        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg bg-white p-2.5 font-mono text-xs text-slate-800 ring-1 ring-slate-200">
                          {res.stdout}
                        </pre>
                      )}

                      {res.dataframe && (
                        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
                          <div className="max-h-64 overflow-auto">
                            <table className="min-w-full divide-y divide-slate-200 text-left font-mono text-[11px]">
                              <thead className="sticky top-0 bg-slate-100 text-slate-800">
                                <tr>
                                  <th className="px-2.5 py-1.5 text-slate-400">#</th>
                                  {res.dataframe.columns.map((col, cIdx) => (
                                    <th
                                      key={cIdx}
                                      className="whitespace-nowrap px-2.5 py-1.5 font-bold"
                                    >
                                      {col}
                                    </th>
                                  ))}
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-slate-100 text-slate-700">
                                {res.dataframe.rows.map((row, rIdx) => (
                                  <tr key={rIdx} className="hover:bg-slate-50">
                                    <td className="px-2.5 py-1 text-slate-400">{rIdx}</td>
                                    {row.map((val, cIdx) => (
                                      <td
                                        key={cIdx}
                                        className={`whitespace-nowrap px-2.5 py-1 ${
                                          val === 'NaN'
                                            ? 'bg-amber-50/70 font-semibold text-amber-700'
                                            : ''
                                        }`}
                                      >
                                        {val}
                                      </td>
                                    ))}
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>
                          <div className="flex items-center justify-between border-t border-slate-100 bg-slate-50 px-3 py-1.5 text-[10px] font-medium text-slate-500">
                            <span>
                              {res.dataframe.totalRows} rows × {res.dataframe.totalCols}{' '}
                              columns
                            </span>
                            {res.dataframe.truncated && (
                              <span>Preview capped to first 25 rows/cols</span>
                            )}
                          </div>
                        </div>
                      )}

                      {res.resultText && !res.dataframe && (
                        <pre className="max-h-56 overflow-auto whitespace-pre-wrap rounded-lg border border-slate-200 bg-white p-2.5 font-mono text-xs text-indigo-950">
                          {res.resultText}
                        </pre>
                      )}

                      {res.charts.length > 0 && (
                        <div className="grid gap-3 sm:grid-cols-1">
                          {res.charts.map((src, cIdx) => (
                            <div
                              key={cIdx}
                              className="overflow-hidden rounded-xl border border-slate-200 bg-white p-2.5 shadow-sm"
                            >
                              <img
                                src={src}
                                alt={`Matplotlib / Seaborn Plot ${cIdx + 1}`}
                                className="mx-auto max-h-80 w-auto object-contain"
                              />
                            </div>
                          ))}
                        </div>
                      )}

                      {res.stderr && (
                        <pre className="max-h-48 overflow-auto whitespace-pre-wrap rounded-lg border border-rose-200 bg-rose-50 p-2.5 font-mono text-xs text-rose-800">
                          {res.stderr}
                        </pre>
                      )}
                    </div>
                  )}
              </div>
            );
          })}

          <button
            type="button"
            onClick={() => handleAddCell()}
            className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-slate-300 bg-white/70 py-2.5 text-xs font-semibold text-slate-600 transition-colors hover:border-indigo-400 hover:bg-white hover:text-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Code Cell
          </button>
        </div>
      </div>
    </motion.div>
  );
}
