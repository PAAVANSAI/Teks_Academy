import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import CodeMirror from '@uiw/react-codemirror';
import { python } from '@codemirror/lang-python';
import { java } from '@codemirror/lang-java';
import { oneDark } from '@codemirror/theme-one-dark';
import { EditorView } from '@codemirror/view';
import {
  Play,
  RotateCcw,
  Terminal,
  CheckCircle2,
  XCircle,
  Lock,
  Loader2,
  Code2,
} from 'lucide-react';
import {
  CodingLanguage,
  ExamQuestion,
  TestCaseResult,
} from '../types/exam';
import {
  CodeExecutionResult,
  DEFAULT_STARTER_CODE,
  executeCode,
  runTestCases,
} from '../utils/codeRunner';

interface CodingConsoleCardProps {
  question: ExamQuestion;
  questionNumber: number;
  code: string;
  onCodeChange: (code: string) => void;
  testResults: TestCaseResult[] | null;
  onTestResultsChange: (results: TestCaseResult[] | null) => void;
}

export function CodingConsoleCard({
  question,
  questionNumber,
  code,
  onCodeChange,
  testResults,
  onTestResultsChange,
}: CodingConsoleCardProps) {
  const language: CodingLanguage = question.language === 'java' ? 'java' : 'python';
  const allTestCases = question.testCases ?? [];
  const sampleTestCases = allTestCases.filter((tc) => !tc.isHidden);
  const hiddenCount = allTestCases.filter((tc) => tc.isHidden).length;

  const [consoleTab, setConsoleTab] = useState<'tests' | 'custom'>('tests');
  const [runningTests, setRunningTests] = useState(false);
  const [customStdin, setCustomStdin] = useState(sampleTestCases[0]?.input ?? '');
  const [runningCustom, setRunningCustom] = useState(false);
  const [customOutput, setCustomOutput] = useState<CodeExecutionResult | null>(null);
  const [customError, setCustomError] = useState<string | null>(null);

  const extensions = useMemo(() => {
    const langExt = language === 'java' ? java() : python();
    return [langExt, EditorView.lineWrapping];
  }, [language]);

  const handleResetCode = () => {
    const starter = question.starterCode ?? DEFAULT_STARTER_CODE[language];
    onCodeChange(starter);
    onTestResultsChange(null);
  };

  const handleRunSampleTests = async () => {
    setConsoleTab('tests');
    setRunningTests(true);
    try {
      const targetCases = sampleTestCases.length > 0 ? sampleTestCases : allTestCases;
      const results = await runTestCases(language, code, targetCases);
      onTestResultsChange(results);
    } finally {
      setRunningTests(false);
    }
  };

  const handleRunCustom = async () => {
    setConsoleTab('custom');
    setRunningCustom(true);
    setCustomError(null);
    try {
      const res = await executeCode(language, code, customStdin);
      setCustomOutput(res);
    } catch (err) {
      setCustomError(err instanceof Error ? err.message : 'Execution failed.');
      setCustomOutput(null);
    } finally {
      setRunningCustom(false);
    }
  };

  const passedCount = testResults ? testResults.filter((r) => r.passed).length : 0;

  return (
    <motion.div
      key={question.id}
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -12 }}
      transition={{ duration: 0.22 }}
      className="grid gap-4 lg:grid-cols-12"
    >
      {/* Left Pane: Problem Description & Sample Test Cases */}
      <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 shadow-md shadow-slate-200/50 lg:col-span-5 lg:max-h-[72vh] lg:overflow-y-auto">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-semibold text-white">
              Question {questionNumber}
            </span>
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                language === 'java'
                  ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                  : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
              }`}
            >
              <Code2 className="h-3 w-3" />
              {language === 'java' ? 'Java 21' : 'Python 3'}
            </span>
          </div>

          {question.category && (
            <span className="rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
              {question.category}
            </span>
          )}
        </div>

        <h2 className="mt-4 whitespace-pre-wrap text-base font-semibold leading-relaxed text-slate-900">
          {question.question}
        </h2>

        <div className="mt-5 space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Sample Test Cases ({sampleTestCases.length})
            </p>
            {hiddenCount > 0 && (
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500">
                <Lock className="h-3 w-3" />+{hiddenCount} hidden grading case
                {hiddenCount === 1 ? '' : 's'}
              </span>
            )}
          </div>

          {sampleTestCases.map((tc, idx) => (
            <div
              key={tc.id}
              className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs"
            >
              <p className="font-semibold text-slate-700">Sample #{idx + 1}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                <div>
                  <span className="text-[10px] font-semibold uppercase text-slate-400">
                    Input (stdin)
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-2 font-mono text-[11px] text-slate-800">
                    {tc.input || '(empty)'}
                  </pre>
                </div>
                <div>
                  <span className="text-[10px] font-semibold uppercase text-slate-400">
                    Expected Output
                  </span>
                  <pre className="mt-1 overflow-x-auto rounded-lg border border-slate-200 bg-white p-2 font-mono text-[11px] text-slate-800">
                    {tc.expectedOutput}
                  </pre>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Right Pane: CodeMirror Dark IDE + Live Console */}
      <div className="flex flex-col overflow-hidden rounded-2xl border border-slate-800 bg-[#1e222a] text-slate-100 shadow-lg lg:col-span-7">
        {/* IDE Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-700/80 bg-[#181b22] px-4 py-2.5">
          <div className="flex items-center gap-2">
            <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
            <span className="h-2.5 w-2.5 rounded-full bg-amber-400" />
            <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
            <span className="ml-2 rounded-md bg-slate-800 px-2.5 py-0.5 font-mono text-xs font-medium text-slate-200">
              {language === 'java' ? 'Main.java' : 'solution.py'}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleResetCode}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2.5 py-1.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </button>

            <button
              type="button"
              disabled={runningTests || allTestCases.length === 0}
              onClick={() => void handleRunSampleTests()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-emerald-500 disabled:opacity-50"
            >
              {runningTests ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              {runningTests ? 'Running...' : 'Run Sample Tests'}
            </button>
          </div>
        </div>

        {/* Code Editor */}
        <div className="min-h-[260px] max-h-[340px] overflow-auto border-b border-slate-700/80 text-sm">
          <CodeMirror
            value={code}
            height="300px"
            theme={oneDark}
            extensions={extensions}
            onChange={(val) => {
              onCodeChange(val);
              if (testResults) onTestResultsChange(null);
            }}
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

        {/* Interactive Console Panel */}
        <div className="flex flex-col bg-[#161920]">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 pt-2">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setConsoleTab('tests')}
                className={`inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-semibold transition-colors ${
                  consoleTab === 'tests'
                    ? 'border-emerald-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                Test Results
                {testResults && (
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      passedCount === testResults.length
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'bg-rose-500/20 text-rose-300'
                    }`}
                  >
                    {passedCount}/{testResults.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setConsoleTab('custom')}
                className={`inline-flex items-center gap-1.5 border-b-2 pb-2 text-xs font-semibold transition-colors ${
                  consoleTab === 'custom'
                    ? 'border-emerald-400 text-white'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                Custom Input (stdin)
              </button>
            </div>
          </div>

          <div className="h-44 overflow-y-auto p-4 text-xs">
            {consoleTab === 'tests' ? (
              runningTests ? (
                <div className="flex h-full items-center justify-center gap-2 text-slate-400">
                  <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  {language === 'java'
                    ? 'Compiling & running Java test cases in parallel (~2s)...'
                    : 'Running Python 3 test cases in browser...'}
                </div>
              ) : !testResults ? (
                <div className="flex h-full flex-col items-center justify-center text-center text-slate-400">
                  <p className="font-medium text-slate-300">
                    Click &ldquo;Run Sample Tests&rdquo; to test your code in real time.
                  </p>
                  <p className="mt-1 text-[11px] text-slate-500">
                    All sample + hidden test cases are graded automatically when you submit this question.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {testResults.map((res, idx) => (
                    <div
                      key={`${res.testCaseId}-${idx}`}
                      className={`rounded-xl border p-3 ${
                        res.passed
                          ? 'border-emerald-500/30 bg-emerald-950/20'
                          : 'border-rose-500/30 bg-rose-950/20'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className="inline-flex items-center gap-1.5 font-semibold">
                          {res.passed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <XCircle className="h-3.5 w-3.5 text-rose-400" />
                          )}
                          {res.isHidden
                            ? `Hidden Test Case #${idx + 1}`
                            : `Sample Test Case #${idx + 1}`}
                        </span>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            res.passed ? 'text-emerald-300' : 'text-rose-300'
                          }`}
                        >
                          {res.passed ? 'PASSED' : 'FAILED'}
                        </span>
                      </div>

                      {!res.isHidden && (
                        <div className="mt-2 grid gap-2 sm:grid-cols-2 font-mono text-[11px]">
                          <div>
                            <span className="text-slate-400">Expected:</span>
                            <pre className="mt-0.5 rounded bg-black/30 p-1.5 text-slate-200">
                              {res.expectedOutput}
                            </pre>
                          </div>
                          <div>
                            <span className="text-slate-400">Your Output:</span>
                            <pre className="mt-0.5 rounded bg-black/30 p-1.5 text-slate-200">
                              {res.actualOutput || '(no stdout)'}
                            </pre>
                          </div>
                        </div>
                      )}

                      {res.error && (
                        <pre className="mt-2 overflow-x-auto rounded bg-rose-950/60 p-2 font-mono text-[11px] text-rose-200">
                          {res.error}
                        </pre>
                      )}
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="grid gap-3 sm:grid-cols-2 h-full">
                <div className="flex flex-col gap-2">
                  <textarea
                    rows={4}
                    value={customStdin}
                    onChange={(e) => setCustomStdin(e.target.value)}
                    placeholder="Enter custom stdin input..."
                    className="w-full flex-1 rounded-lg border border-slate-700 bg-[#1e222a] p-2 font-mono text-xs text-slate-100 focus:border-emerald-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    disabled={runningCustom}
                    onClick={() => void handleRunCustom()}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-600 disabled:opacity-50"
                  >
                    {runningCustom ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Play className="h-3.5 w-3.5" />
                    )}
                    {runningCustom ? 'Executing...' : 'Run Custom Input'}
                  </button>
                </div>

                <div className="flex flex-col rounded-lg border border-slate-800 bg-black/40 p-2.5 font-mono text-[11px]">
                  <div className="mb-1 flex items-center justify-between text-[10px] text-slate-400">
                    <span>Console Output</span>
                    {customOutput && (
                      <span>
                        {customOutput.runtimeLabel} • {customOutput.executionTimeMs}ms
                      </span>
                    )}
                  </div>
                  {customError ? (
                    <pre className="whitespace-pre-wrap text-rose-300">{customError}</pre>
                  ) : customOutput ? (
                    <div className="flex-1 overflow-y-auto space-y-1">
                      {customOutput.compileError && (
                        <pre className="whitespace-pre-wrap text-rose-300">
                          {customOutput.compileError}
                        </pre>
                      )}
                      {customOutput.stdout && (
                        <pre className="whitespace-pre-wrap text-emerald-200">
                          {customOutput.stdout}
                        </pre>
                      )}
                      {customOutput.stderr && (
                        <pre className="whitespace-pre-wrap text-rose-300">
                          {customOutput.stderr}
                        </pre>
                      )}
                      {!customOutput.stdout &&
                        !customOutput.stderr &&
                        !customOutput.compileError && (
                          <span className="text-slate-500">(Program exited with no output)</span>
                        )}
                    </div>
                  ) : (
                    <span className="text-slate-500">
                      Output will appear here...
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </motion.div>
  );
}
