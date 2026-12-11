import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';

function localExecuteApiPlugin(): Plugin {
  return {
    name: 'local-code-execute-api',
    configureServer(server) {
      server.middlewares.use('/api/execute', (req, res, next) => {
        if (req.method !== 'POST') {
          next();
          return;
        }
        const chunks: Buffer[] = [];
        req.on('data', (chunk: Buffer) => chunks.push(chunk));
        req.on('end', async () => {
          try {
            const raw = Buffer.concat(chunks).toString('utf-8');
            const body = JSON.parse(raw || '{}') as {
              language?: 'java' | 'python';
              code?: string;
              stdin?: string;
            };
            const language = body.language;
            const code = body.code ?? '';
            const stdin = body.stdin ?? '';

            if (language !== 'java' && language !== 'python') {
              res.statusCode = 400;
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ error: 'Unsupported language' }));
              return;
            }

            const startMs = Date.now();
            try {
              const jRes = await fetch(
                'https://ce.judge0.com/submissions?base64_encoded=false&wait=true',
                {
                  method: 'POST',
                  headers: { 'Content-Type': 'application/json' },
                  body: JSON.stringify({
                    language_id: language === 'java' ? 91 : 100,
                    source_code: code,
                    stdin,
                  }),
                }
              );
              if (jRes.ok) {
                const jData = (await jRes.json()) as {
                  stdout?: string | null;
                  stderr?: string | null;
                  compile_output?: string | null;
                  message?: string | null;
                  status?: { id?: number; description?: string };
                };
                const statusId = jData.status?.id ?? 3;
                const compileError =
                  statusId === 6
                    ? jData.compile_output || jData.status?.description || ''
                    : '';
                const stderr =
                  jData.stderr ||
                  (statusId !== 3 && statusId !== 6
                    ? jData.message || jData.status?.description || ''
                    : '');
                res.statusCode = 200;
                res.setHeader('Content-Type', 'application/json');
                res.end(
                  JSON.stringify({
                    stdout: jData.stdout ?? '',
                    stderr,
                    compileError,
                    exitCode: statusId === 3 ? 0 : 1,
                    executionTimeMs: Date.now() - startMs,
                  })
                );
                return;
              }
            } catch {
              // Fall back to Wandbox
            }

            const compiler =
              language === 'java' ? 'openjdk-jdk-21+35' : 'cpython-3.12.16';
            const preparedCode =
              language === 'java'
                ? code.replace(/\bpublic\s+class\s+/g, 'class ')
                : code;

            const wRes = await fetch('https://wandbox.org/api/compile.json', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                compiler,
                code: preparedCode,
                stdin,
              }),
            });

            if (!wRes.ok) {
              const errText = await wRes.text();
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: `Compiler returned ${wRes.status}: ${errText.slice(0, 200)}`,
                })
              );
              return;
            }

            const wData = (await wRes.json()) as {
              status?: string;
              compiler_error?: string;
              program_output?: string;
              program_error?: string;
            };
            const compileError = wData.compiler_error?.trim() || '';
            const exitCode = Number(wData.status ?? '0');

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                stdout: wData.program_output ?? '',
                stderr: wData.program_error ?? '',
                compileError,
                exitCode: Number.isFinite(exitCode) ? exitCode : 1,
                executionTimeMs: Date.now() - startMs,
              })
            );
          } catch (err) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                error: err instanceof Error ? err.message : 'Execution failed',
              })
            );
          }
        });
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), localExecuteApiPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-router-dom'],
          'vendor-motion': ['framer-motion'],
          'vendor-firebase': ['firebase/app', 'firebase/auth', 'firebase/firestore'],
          'vendor-xlsx': ['xlsx'],
          'vendor-codemirror': [
            '@uiw/react-codemirror',
            '@codemirror/lang-python',
            '@codemirror/lang-java',
            '@codemirror/theme-one-dark',
            '@codemirror/view',
          ],
        },
      },
    },
  },
});
