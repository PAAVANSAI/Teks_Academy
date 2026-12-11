// Vercel Serverless Function: /api/execute
// Compiles and executes Java (or Python fallback) via Piston or custom Judge0/Piston runner.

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

    // Option 1: Custom Judge0 endpoint (when JUDGE0_API_KEY or Judge0 URL is configured)
    if (customRunnerUrl && (judge0Key || customRunnerUrl.includes('judge0'))) {
      const languageId = language === 'java' ? 62 : 71; // Judge0 CE Java (OpenJDK 13) / Python 3
      const headers: Record<string, string> = {
        'Content-Type': 'application/json',
      };
      if (judge0Key) {
        headers['X-RapidAPI-Key'] = judge0Key;
      }

      const jRes = await fetch(
        `${customRunnerUrl.replace(/\/+$/, '')}/submissions?base64_encoded=false&wait=true`,
        {
          method: 'POST',
          headers,
          signal: controller.signal,
          body: JSON.stringify({
            language_id: languageId,
            source_code: code,
            stdin,
          }),
        }
      );

      const data = (await jRes.json()) as {
        stdout?: string | null;
        stderr?: string | null;
        compile_output?: string | null;
        status?: { id?: number; description?: string };
      };

      res.status(200).json({
        stdout: data.stdout ?? '',
        stderr: data.stderr ?? '',
        compileError: data.compile_output ?? '',
        exitCode: data.status?.id === 3 ? 0 : 1,
        executionTimeMs: Date.now() - startMs,
      });
      return;
    }

    // Option 2: Piston v2 API (self-hosted CODE_RUNNER_URL or default emkc.org Piston)
    const pistonEndpoint =
      customRunnerUrl || 'https://emkc.org/api/v2/piston/execute';
    const fileName = language === 'java' ? 'Main.java' : 'main.py';
    const version = language === 'java' ? '15.0.2' : '3.10.0';

    const pRes = await fetch(pistonEndpoint, {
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
        error: `Code runner returned ${pRes.status}: ${errText.slice(0, 200)}`,
      });
      return;
    }

    const pData = (await pRes.json()) as {
      compile?: { stdout?: string; stderr?: string; code?: number };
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
