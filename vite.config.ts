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
            const fileName = language === 'java' ? 'Main.java' : 'main.py';
            const version = language === 'java' ? '15.0.2' : '3.10.0';

            const pRes = await fetch('https://emkc.org/api/v2/piston/execute', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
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
              res.statusCode = 502;
              res.setHeader('Content-Type', 'application/json');
              res.end(
                JSON.stringify({
                  error: `Runner returned ${pRes.status}: ${errText.slice(0, 200)}`,
                })
              );
              return;
            }

            const pData = (await pRes.json()) as {
              compile?: { stderr?: string; code?: number };
              run?: { stdout?: string; stderr?: string; code?: number };
            };
            const compileError = pData.compile?.code ? pData.compile.stderr || '' : '';

            res.statusCode = 200;
            res.setHeader('Content-Type', 'application/json');
            res.end(
              JSON.stringify({
                stdout: pData.run?.stdout ?? '',
                stderr: pData.run?.stderr ?? '',
                compileError,
                exitCode: compileError
                  ? pData.compile?.code ?? 1
                  : pData.run?.code ?? 0,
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
