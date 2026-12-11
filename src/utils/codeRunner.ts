import {
  CodingLanguage,
  CodingTestCase,
  TestCaseResult,
} from '../types/exam';

export interface CodeExecutionResult {
  stdout: string;
  stderr: string;
  compileError: string;
  exitCode: number;
  executionTimeMs: number;
  runtimeLabel: string;
}

export const DEFAULT_STARTER_CODE: Record<CodingLanguage, string> = {
  python: `# Read input using input() and print output using print()\n\ndef solve():\n    pass\n\nif __name__ == "__main__":\n    solve()\n`,
  java: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        Scanner sc = new Scanner(System.in);\n        // Write your solution here\n        \n    }\n}\n`,
};

export interface PyodideInstance {
  globals: {
    set: (key: string, value: unknown) => void;
    get: (key: string) => unknown;
  };
  loadPackage: (packages: string | string[]) => Promise<void>;
  FS: {
    writeFile: (path: string, data: string, options?: { encoding?: string }) => void;
  };
  runPythonAsync: (code: string) => Promise<unknown>;
}

declare global {
  interface Window {
    loadPyodide?: (options?: { indexURL?: string }) => Promise<PyodideInstance>;
  }
}

let pyodidePromise: Promise<PyodideInstance> | null = null;

export async function getPyodide(): Promise<PyodideInstance> {
  if (pyodidePromise) return pyodidePromise;

  pyodidePromise = (async () => {
    if (!window.loadPyodide) {
      await new Promise<void>((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/pyodide.js';
        script.async = true;
        script.onload = () => resolve();
        script.onerror = () =>
          reject(new Error('Failed to load Python WebAssembly runtime.'));
        document.head.appendChild(script);
      });
    }
    if (!window.loadPyodide) {
      throw new Error('Python runtime unavailable.');
    }
    return window.loadPyodide({
      indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.27.2/full/',
    });
  })().catch((err) => {
    pyodidePromise = null;
    throw err;
  });

  return pyodidePromise;
}

async function runPythonInBrowser(
  code: string,
  stdin: string
): Promise<CodeExecutionResult> {
  const start = performance.now();
  const pyodide = await getPyodide();

  pyodide.globals.set('__user_code__', code);
  pyodide.globals.set('__user_stdin__', stdin);

  const runnerScript = `
import sys, io, traceback
__stdout_buf__ = io.StringIO()
__stderr_buf__ = io.StringIO()
__old_stdin__, __old_stdout__, __old_stderr__ = sys.stdin, sys.stdout, sys.stderr
sys.stdin = io.StringIO(__user_stdin__)
sys.stdout = __stdout_buf__
sys.stderr = __stderr_buf__
__exit_code__ = 0
try:
    exec(compile(__user_code__, "solution.py", "exec"), {"__name__": "__main__"})
except Exception:
    __exit_code__ = 1
    traceback.print_exc(file=__stderr_buf__)
finally:
    sys.stdin, sys.stdout, sys.stderr = __old_stdin__, __old_stdout__, __old_stderr__
(__stdout_buf__.getvalue(), __stderr_buf__.getvalue(), __exit_code__)
`;

  const result = (await pyodide.runPythonAsync(runnerScript)) as {
    toJs?: () => [string, string, number];
  };
  const tuple = result?.toJs ? result.toJs() : ['', '', 1];
  return {
    stdout: String(tuple[0] ?? ''),
    stderr: String(tuple[1] ?? ''),
    compileError: '',
    exitCode: Number(tuple[2] ?? 0),
    executionTimeMs: Math.round(performance.now() - start),
    runtimeLabel: 'Python 3 (In-Browser Wasm)',
  };
}

async function runViaApi(
  language: CodingLanguage,
  code: string,
  stdin: string
): Promise<CodeExecutionResult> {
  const res = await fetch('/api/execute', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ language, code, stdin }),
  });

  const data = (await res.json()) as {
    stdout?: string;
    stderr?: string;
    compileError?: string;
    exitCode?: number;
    executionTimeMs?: number;
    error?: string;
  };

  if (!res.ok || data.error) {
    throw new Error(data.error || `Execution API failed (${res.status}).`);
  }

  return {
    stdout: data.stdout ?? '',
    stderr: data.stderr ?? '',
    compileError: data.compileError ?? '',
    exitCode: data.exitCode ?? 0,
    executionTimeMs: data.executionTimeMs ?? 0,
    runtimeLabel: language === 'java' ? 'Java Cloud Runner' : 'Python Cloud Runner',
  };
}

export async function executeCode(
  language: CodingLanguage,
  code: string,
  stdin = ''
): Promise<CodeExecutionResult> {
  if (language === 'python') {
    try {
      return await runPythonInBrowser(code, stdin);
    } catch {
      // Fallback to /api/execute if Pyodide CDN is blocked
      return runViaApi('python', code, stdin);
    }
  }

  return runViaApi('java', code, stdin);
}

export function normalizeOutput(text: string): string {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n')
    .map((line) => line.trimEnd())
    .join('\n')
    .trim();
}

async function runSingleTestCase(
  language: CodingLanguage,
  code: string,
  tc: CodingTestCase
): Promise<TestCaseResult> {
  try {
    const exec = await executeCode(language, code, tc.input);
    const errText = exec.compileError || exec.stderr;
    const actualNorm = normalizeOutput(exec.stdout);
    const expectedNorm = normalizeOutput(tc.expectedOutput);
    const passed = exec.exitCode === 0 && !exec.compileError && actualNorm === expectedNorm;

    return {
      testCaseId: tc.id,
      isHidden: tc.isHidden,
      passed,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: exec.stdout,
      ...(errText ? { error: errText.trim() } : {}),
    };
  } catch (err) {
    return {
      testCaseId: tc.id,
      isHidden: tc.isHidden,
      passed: false,
      input: tc.input,
      expectedOutput: tc.expectedOutput,
      actualOutput: '',
      error: err instanceof Error ? err.message : 'Execution failed',
    };
  }
}

export async function runTestCases(
  language: CodingLanguage,
  code: string,
  testCases: CodingTestCase[]
): Promise<TestCaseResult[]> {
  if (testCases.length === 0) return [];

  // Python runs in-browser on shared Pyodide sys.stdout, so run sequentially (~10ms/case)
  if (language === 'python') {
    const results: TestCaseResult[] = [];
    for (const tc of testCases) {
      results.push(await runSingleTestCase(language, code, tc));
    }
    return results;
  }

  // Java compiles remotely: run up to 3 test cases in parallel so 3 cases take ~2s instead of ~15s
  const concurrency = Math.min(3, testCases.length);
  const results = new Array<TestCaseResult>(testCases.length);
  let nextIdx = 0;

  async function worker() {
    while (nextIdx < testCases.length) {
      const idx = nextIdx++;
      results[idx] = await runSingleTestCase(language, code, testCases[idx]);
    }
  }

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return results;
}
