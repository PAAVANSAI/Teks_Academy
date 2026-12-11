// Vercel Serverless Function: /api/execute
// Compiles and executes Java and Python via custom runner, fast Judge0 CE (~1.8s), or Wandbox fallback.

interface ExecuteRequestBody {
  language?: 'java' | 'python';
  code?: string;
  stdin?: string;
}

interface VercelRequestLike {
  method?: string;
  body?: ExecuteRequestBody;
}

interface VercelResponseLike {
  status: (code: number) => VercelResponseLike;
  json: (payload: unknown) => void;
  setHeader: (name: string, value: string) => void;
}

async function runOnJudge0(
  baseUrl: string,
  language: 'java' | 'python',
  code: string,
  stdin: string,
  signal: AbortSignal,
  apiKey?: string
) {
  const languageId =
    language === 'java'
      ? baseUrl.includes('ce.judge0.com')
        ? 91 // Java JDK 17.0.6
        : 62
      : baseUrl.includes('ce.judge0.com')
        ? 100 // Python 3.12.5
        : 71;

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (apiKey) {
    headers['X-RapidAPI-Key'] = apiKey;
  }

  const jRes = await fetch(
    `${baseUrl.replace(/\/+$/, '')}/submissions?base64_encoded=false&wait=true`,
    {
      method: 'POST',
      headers,
      signal,
      body: JSON.stringify({
        language_id: languageId,
        source_code: code,
        stdin,
      }),
    }
  );

  if (!jRes.ok) {
    throw new Error(`Judge0 HTTP ${jRes.status}`);
  }

  const data = (await jRes.json()) as {
    stdout?: string | null;
    stderr?: string | null;
    compile_output?: string | null;
    message?: string | null;
    status?: { id?: number; description?: string };
  };

  const statusId = data.status?.id ?? 3;
  const compileError =
    statusId === 6 ? data.compile_output || data.status?.description || '' : '';
  const stderr =
    data.stderr ||
    (statusId !== 3 && statusId !== 6
      ? data.message || data.status?.description || ''
      : '');

  return {
    stdout: data.stdout ?? '',
    stderr,
    compileError,
    exitCode: statusId === 3 ? 0 : 1,
  };
}

async function runOnWandbox(
  language: 'java' | 'python',
  code: string,
  stdin: string,
  signal: AbortSignal
) {
  const compiler = language === 'java' ? 'openjdk-jdk-21+35' : 'cpython-3.12.16';
  const preparedCode =
    language === 'java' ? code.replace(/\bpublic\s+class\s+/g, 'class ') : code;

  const wRes = await fetch('https://wandbox.org/api/compile.json', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      compiler,
      code: preparedCode,
      stdin,
    }),
  });

  if (!wRes.ok) {
    throw new Error(`Wandbox HTTP ${wRes.status}`);
  }

  const wData = (await wRes.json()) as {
    status?: string;
    compiler_error?: string;
    program_output?: string;
    program_error?: string;
  };

  const compileError = wData.compiler_error?.trim() || '';
  const exitCode = Number(wData.status ?? '0');

  return {
    stdout: wData.program_output ?? '',
    stderr: wData.program_error ?? '',
    compileError,
    exitCode: Number.isFinite(exitCode) ? exitCode : 1,
  };
}

export default async function handler(
  req: VercelRequestLike,
  res: VercelResponseLike
) {
  res.setHeader('Content-Type', 'application/json');

  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Method not allowed' });
    return;
  }

  const { language, code, stdin = '' } = req.body ?? {};
  if (language !== 'java' && language !== 'python') {
    res.status(400).json({ error: 'Unsupported language. Use "java" or "python".' });
    return;
  }
  if (!code || typeof code !== 'string' || code.length > 65_536) {
    res.status(400).json({ error: 'Code is required and must be under 64KB.' });
    return;
  }

  const startMs = Date.now();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 14_000);

  try {
    const customRunnerUrl = process.env.CODE_RUNNER_URL?.trim();
    const judge0Key = process.env.JUDGE0_API_KEY?.trim();

    // Option 1: Custom Judge0 or Piston runner via env var
    if (customRunnerUrl) {
      if (judge0Key || customRunnerUrl.includes('judge0')) {
        const result = await runOnJudge0(
          customRunnerUrl,
          language,
          code,
          stdin,
          controller.signal,
          judge0Key
        );
        res.status(200).json({ ...result, executionTimeMs: Date.now() - startMs });
        return;
      }

      const fileName = language === 'java' ? 'Main.java' : 'main.py';
      const version = language === 'java' ? '15.0.2' : '3.10.0';
      const pRes = await fetch(customRunnerUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: controller.signal,
        body: JSON.stringify({
          language,
          version,
          files: [{ name: fileName, content: code }],
          stdin,
          run_timeout: 5000,
          compile_timeout: 10000,
        }),
      });
      if (!pRes.ok) {
        const errText = await pRes.text();
        res.status(502).json({
          error: `Runner returned ${pRes.status}: ${errText.slice(0, 200)}`,
        });
        return;
      }
      const pData = (await pRes.json()) as {
        compile?: { stderr?: string; code?: number };
        run?: { stdout?: string; stderr?: string; code?: number };
      };
      const compileError = pData.compile?.code ? pData.compile.stderr || '' : '';
      res.status(200).json({
        stdout: pData.run?.stdout ?? '',
        stderr: pData.run?.stderr ?? '',
        compileError,
        exitCode: compileError ? pData.compile?.code ?? 1 : pData.run?.code ?? 0,
        executionTimeMs: Date.now() - startMs,
      });
      return;
    }

    // Option 2: Fast Judge0 CE (~1.8s) with automatic Wandbox fallback
    try {
      const result = await runOnJudge0(
        'https://ce.judge0.com',
        language,
        code,
        stdin,
        controller.signal
      );
      res.status(200).json({ ...result, executionTimeMs: Date.now() - startMs });
      return;
    } catch {
      const fallback = await runOnWandbox(
        language,
        code,
        stdin,
        controller.signal
      );
      res.status(200).json({ ...fallback, executionTimeMs: Date.now() - startMs });
    }
  } catch (err) {
    const msg =
      err instanceof Error && err.name === 'AbortError'
        ? 'Execution timed out after 14 seconds.'
        : err instanceof Error
          ? err.message
          : 'Failed to execute code.';
    res.status(500).json({ error: msg });
  } finally {
    clearTimeout(timeout);
  }
}
