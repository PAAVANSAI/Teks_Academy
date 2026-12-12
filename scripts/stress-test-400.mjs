#!/usr/bin/env node
import http from 'node:http';
import https from 'node:https';
import fs from 'node:fs';
import path from 'node:path';
import { performance } from 'node:perf_hooks';
import * as XLSX from 'xlsx';

const CONCURRENCY = Number(
  process.argv.find((a) => a.startsWith('--users='))?.split('=')[1] ?? 400
);
const TARGET_URL = process.argv
  .find((a) => a.startsWith('--url='))
  ?.split('=')[1]
  ?.replace(/\/+$/, '');
const DIST_DIR = path.resolve(process.cwd(), 'dist');

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)
  );
  return sorted[idx];
}

function stats(durations) {
  const s = [...durations].sort((a, b) => a - b);
  const sum = s.reduce((a, b) => a + b, 0);
  return {
    min: Number((s[0] ?? 0).toFixed(1)),
    avg: Number((sum / Math.max(1, s.length)).toFixed(1)),
    p50: Number(percentile(s, 50).toFixed(1)),
    p95: Number(percentile(s, 95).toFixed(1)),
    p99: Number(percentile(s, 99).toFixed(1)),
    max: Number((s[s.length - 1] ?? 0).toFixed(1)),
  };
}

function buildFakeAttempt(index) {
  const subjects = [
    { id: 'subj-tcra-python', name: 'Python', faculty: 'Sindhu, Ramya', email: 'sindhu.ramya@teksacademy.com' },
    { id: 'subj-tcra-java', name: 'Java', faculty: 'Saketh Sir', email: 'saketh@teksacademy.com' },
    { id: 'subj-tcra-aws', name: 'AWS', faculty: 'Paavan Sai Sir', email: 'paavansai@teksacademy.com' },
    { id: 'subj-ds-akshith', name: 'Data Science', faculty: 'Akshith Kumar', email: 'akshithkumar@teksacademy.com' },
  ];
  const subj = subjects[index % subjects.length];
  const roll = `22CS${String(index + 1).padStart(3, '0')}`;
  const isTerminated = index % 37 === 0;
  const totalQuestions = subj.name === 'AWS' ? 10 : 7;
  const score = isTerminated
    ? Math.floor(totalQuestions * 0.4)
    : Math.max(1, (index * 7) % (totalQuestions + 1));

  // Simulate realistic base64 chart payload (~18 KB) on Data Science Colab attempts
  const fakeChart =
    subj.name === 'Data Science'
      ? `data:image/png;base64,${'A'.repeat(18_000)}`
      : undefined;

  const answers = Array.from({ length: totalQuestions }, (_, qIdx) => {
    const isCode = subj.name !== 'AWS' && qIdx >= 5;
    const isDS = subj.name === 'Data Science' && qIdx >= 4;
    return {
      questionId: `${subj.id}-q${qIdx + 1}`,
      questionType: isDS ? 'datascience' : isCode ? 'coding' : 'mcq',
      sectionId: 'sec-1',
      sectionTitle: 'Section 1',
      questionText: `Sample stress-test prompt #${qIdx + 1}`,
      options: isDS || isCode ? [] : ['Option A', 'Option B', 'Option C', 'Option D'],
      selectedIndex: isDS || isCode ? null : qIdx % 4,
      correctIndex: 0,
      ...(isDS || isCode ? { codingLanguage: subj.name === 'Java' ? 'java' : 'python', submittedCode: 'print("ok")\n' } : {}),
      ...(isDS && fakeChart && qIdx === 6 ? { dsCharts: [fakeChart], dsOutputText: 'Rows: 10\nTotal: 180440.00' } : {}),
      isCorrect: qIdx < score,
      timeSpentSeconds: 18 + ((index + qIdx) % 45),
      timeLimitSeconds: isDS ? 600 : isCode ? 180 : 60,
      timedOut: false,
    };
  });

  return {
    id: `stress_${roll}_${subj.id}`,
    examId: 'tcra-assessment',
    examTitle: 'TCRA (Teks Career Readiness Assessment)',
    subjectId: subj.id,
    subjectName: subj.name,
    facultyName: subj.faculty,
    facultyEmail: subj.email,
    candidateName: `Student ${index + 1}`,
    candidateEmail: roll,
    candidateMetadata: {},
    score,
    totalQuestions,
    percentage: Math.round((score / totalQuestions) * 100),
    totalTimeSeconds: 180 + (index % 420),
    status: isTerminated ? 'Auto-Terminated' : 'Completed',
    violationReason: isTerminated ? 'Terminated: Tab Switch Detected' : null,
    submittedAt: Date.now() - index * 15,
    answers,
  };
}

function validateFirestoreAttemptRule(doc) {
  const required = [
    'examId',
    'examTitle',
    'candidateName',
    'candidateEmail',
    'score',
    'totalQuestions',
    'percentage',
    'totalTimeSeconds',
    'status',
    'submittedAt',
    'answers',
  ];
  for (const key of required) {
    if (!(key in doc)) return `Missing field: ${key}`;
  }
  if (typeof doc.candidateName !== 'string' || doc.candidateName.length === 0) {
    return 'Invalid candidateName';
  }
  if (typeof doc.candidateEmail !== 'string' || doc.candidateEmail.length === 0) {
    return 'Invalid candidateEmail';
  }
  if (typeof doc.score !== 'number' || typeof doc.totalQuestions !== 'number') {
    return 'Invalid score/totalQuestions';
  }
  if (!['Completed', 'Auto-Terminated'].includes(doc.status)) {
    return 'Invalid status';
  }
  const sizeBytes = Buffer.byteLength(JSON.stringify(doc), 'utf8');
  if (sizeBytes >= 1_048_576) {
    return `Exceeds Firestore 1 MiB doc limit (${sizeBytes} bytes)`;
  }
  return null;
}

function startLocalHarnessServer() {
  if (!fs.existsSync(DIST_DIR)) {
    throw new Error('dist/ not found. Run "npm run build" before local stress testing.');
  }
  const mimeMap = {
    '.html': 'text/html; charset=utf-8',
    '.js': 'application/javascript; charset=utf-8',
    '.css': 'text/css; charset=utf-8',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
    '.png': 'image/png',
  };

  const cachedAssets = new Map();
  const readCachedFile = (relPath) => {
    let filePath = path.join(
      DIST_DIR,
      relPath === '/' ? 'index.html' : relPath.replace(/^\/+/, '')
    );
    if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
      filePath = path.join(DIST_DIR, 'index.html');
    }
    if (!cachedAssets.has(filePath)) {
      cachedAssets.set(filePath, {
        ext: path.extname(filePath),
        buf: fs.readFileSync(filePath),
      });
    }
    return cachedAssets.get(filePath);
  };

  let receivedAttempts = 0;
  const server = http.createServer((req, res) => {
    const reqUrl = (req.url || '/').split('?')[0];

    if (req.method === 'POST' && reqUrl === '/_stress/submit') {
      const chunks = [];
      req.on('data', (c) => chunks.push(c));
      req.on('end', () => {
        try {
          const payload = JSON.parse(Buffer.concat(chunks).toString('utf8'));
          const err = validateFirestoreAttemptRule(payload);
          if (err) {
            res.writeHead(400, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ error: err }));
            return;
          }
          receivedAttempts++;
          res.writeHead(201, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ ok: true, id: `sim_${receivedAttempts}` }));
        } catch (e) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: String(e) }));
        }
      });
      return;
    }

    const asset = readCachedFile(reqUrl);
    res.writeHead(200, {
      'Content-Type': mimeMap[asset.ext] || 'application/octet-stream',
      'Content-Length': asset.buf.byteLength,
    });
    res.end(asset.buf);
  });

  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', 2048, () => {
      const addr = server.address();
      resolve({
        server,
        baseUrl: `http://127.0.0.1:${addr.port}`,
        getReceivedCount: () => receivedAttempts,
      });
    });
  });
}

function requestUrl(targetUrl, agent, method = 'GET', bodyBuf = null) {
  return new Promise((resolve, reject) => {
    const u = new URL(targetUrl);
    const mod = u.protocol === 'https:' ? https : http;
    const req = mod.request(
      u,
      {
        method,
        agent,
        headers: bodyBuf
          ? {
              'Content-Type': 'application/json',
              'Content-Length': bodyBuf.byteLength,
            }
          : undefined,
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          resolve({
            status: res.statusCode || 0,
            ok: (res.statusCode || 0) >= 200 && (res.statusCode || 0) < 300,
            buf: Buffer.concat(chunks),
          });
        });
      }
    );
    req.on('error', reject);
    if (bodyBuf) req.write(bodyBuf);
    req.end();
  });
}

async function requestWithJitteredRetry(targetUrl, agent, onRetry) {
  const delays = [120, 320];
  for (let attempt = 0; attempt <= delays.length; attempt++) {
    try {
      return await requestUrl(targetUrl, agent);
    } catch (err) {
      if (attempt < delays.length) {
        onRetry?.();
        const jitter = Math.floor(Math.random() * 120);
        await new Promise((r) => setTimeout(r, delays[attempt] + jitter));
      } else {
        throw err;
      }
    }
  }
}

async function runStressTest() {
  const harness = TARGET_URL ? null : await startLocalHarnessServer();
  const baseUrl = TARGET_URL || harness.baseUrl;
  const isHttps = baseUrl.startsWith('https:');
  const agent = new (isHttps ? https.Agent : http.Agent)({
    keepAlive: true,
    maxSockets: CONCURRENCY,
  });

  console.log(`\n=== Teks Academy ${CONCURRENCY}-User Concurrent Stress Test ===`);
  console.log(`Target: ${baseUrl} (${TARGET_URL ? 'External Read-Only' : 'Local Production Dist + Submit Simulator'})`);

  try {
    // Discover entry assets from index.html
    const htmlRes = await requestUrl(`${baseUrl}/`, agent);
    const html = htmlRes.buf.toString('utf8');
    const assetMatches = Array.from(
      html.matchAll(/(?:src|href)="(\/assets\/[^"]+)"/g)
    ).map((m) => m[1]);
    const uniqueAssets = Array.from(new Set(assetMatches));
    console.log(`Discovered ${uniqueAssets.length} entry bundle assets in index.html.`);

    // PHASE 1: 400 concurrent students opening portal & downloading bundle
    const p1Start = performance.now();
    let p1Failures = 0;
    let p1Retries = 0;
    const p1Errors = new Set();
    let totalBytesDownloaded = 0;

    const p1Durations = await Promise.all(
      Array.from({ length: CONCURRENCY }, async (_, i) => {
        const t0 = performance.now();
        try {
          const r1 = await requestWithJitteredRetry(
            `${baseUrl}/exam/tcra-assessment?u=${i}`,
            agent,
            () => {
              p1Retries++;
            }
          );
          totalBytesDownloaded += r1.buf.byteLength;
          if (!r1.ok) {
            p1Failures++;
            p1Errors.add(`HTTP ${r1.status}`);
          }

          for (const assetPath of uniqueAssets) {
            const ra = await requestWithJitteredRetry(
              `${baseUrl}${assetPath}`,
              agent,
              () => {
                p1Retries++;
              }
            );
            totalBytesDownloaded += ra.buf.byteLength;
            if (!ra.ok) {
              p1Failures++;
              p1Errors.add(`HTTP ${ra.status}`);
            }
          }
        } catch (err) {
          p1Failures++;
          p1Errors.add(
            err instanceof Error
              ? err.message
              : String(err)
          );
        }
        return performance.now() - t0;
      })
    );
    const p1WallMs = performance.now() - p1Start;
    console.log(`\n[Phase 1] ${CONCURRENCY} Simultaneous Candidate Portal Loads`);
    console.log(
      `  Wall time: ${p1WallMs.toFixed(1)} ms | Retries: ${p1Retries} | Final Failures: ${p1Failures}${
        p1Errors.size ? ` (${Array.from(p1Errors).slice(0, 3).join(', ')})` : ''
      }`
    );
    console.log(`  Transferred: ${(totalBytesDownloaded / (1024 * 1024)).toFixed(2)} MB`);
    console.log(`  Latency (ms):`, stats(p1Durations));

    // PHASE 2: Generate 400 attempts, validate Firestore rules + 1 MiB ceiling, and burst submit
    const fakeAttempts = Array.from({ length: CONCURRENCY }, (_, i) => buildFakeAttempt(i));
    const payloadSizes = fakeAttempts.map((a) =>
      Buffer.byteLength(JSON.stringify(a), 'utf8')
    );
    const ruleFailures = fakeAttempts
      .map((a) => validateFirestoreAttemptRule(a))
      .filter(Boolean);

    console.log(`\n[Phase 2] ${CONCURRENCY} Attempt Payloads (Python / Java / AWS / Data Science)`);
    console.log(
      `  Payload KB: min=${(Math.min(...payloadSizes) / 1024).toFixed(1)} KB, avg=${(
        payloadSizes.reduce((a, b) => a + b, 0) /
        payloadSizes.length /
        1024
      ).toFixed(1)} KB, max=${(Math.max(...payloadSizes) / 1024).toFixed(1)} KB (Firestore limit: 1024 KB)`
    );
    console.log(`  Firestore rule/size validation failures: ${ruleFailures.length}`);

    if (!TARGET_URL && harness) {
      const p2Start = performance.now();
      let p2Failures = 0;
      const p2Durations = await Promise.all(
        fakeAttempts.map(async (attempt) => {
          const t0 = performance.now();
          try {
            const bodyBuf = Buffer.from(JSON.stringify(attempt), 'utf8');
            const res = await requestUrl(`${baseUrl}/_stress/submit`, agent, 'POST', bodyBuf);
            if (!res.ok) p2Failures++;
          } catch {
            p2Failures++;
          }
          return performance.now() - t0;
        })
      );
      const p2WallMs = performance.now() - p2Start;
      console.log(`  Simultaneous Submit Burst (${CONCURRENCY} concurrent POSTs):`);
      console.log(
        `  Accepted: ${harness.getReceivedCount()}/${CONCURRENCY} | Failures: ${p2Failures} | Wall time: ${p2WallMs.toFixed(
          1
        )} ms | Throughput: ${((CONCURRENCY / p2WallMs) * 1000).toFixed(0)} req/s`
      );
      console.log(`  Latency (ms):`, stats(p2Durations));
    }

    // PHASE 3: Admin Results Natural Roll No Sort + Excel Export Benchmark for 400 students
    const p3Start = performance.now();
    const sorted = [...fakeAttempts].sort((a, b) =>
      a.candidateEmail.localeCompare(b.candidateEmail, undefined, {
        numeric: true,
        sensitivity: 'base',
      })
    );
    const rows = sorted.map((a, idx) => ({
      'S.No': idx + 1,
      'Student Name': a.candidateName,
      'Roll No / Email / ID': a.candidateEmail,
      'Exam Name': a.examTitle,
      Subject: a.subjectName,
      Faculty: a.facultyName,
      'Marks Obtained': a.score,
      'Total Marks': a.totalQuestions,
      'Percentage (%)': a.percentage,
      Status: a.status,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Student Marks');
    const xlsxBuf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
    const p3WallMs = performance.now() - p3Start;

    console.log(`\n[Phase 3] Admin Sort + Excel (.xlsx) Export (${CONCURRENCY} Students)`);
    console.log(
      `  Completed in ${p3WallMs.toFixed(1)} ms | Output workbook: ${(
        xlsxBuf.byteLength / 1024
      ).toFixed(1)} KB\n`
    );
  } finally {
    agent.destroy();
    harness?.server.close();
  }
}

runStressTest().catch((err) => {
  console.error(err);
  process.exit(1);
});
