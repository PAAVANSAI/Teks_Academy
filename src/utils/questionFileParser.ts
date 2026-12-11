import { ExamQuestion, ExamSection } from '../types/exam';

export interface ParsedUploadResult {
  questions: ExamQuestion[];
  sections: ExamSection[];
  warnings: string[];
}

function makeId(prefix: string): string {
  return `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
}

/**
 * Parses RFC-4180 style CSV text supporting quoted fields, commas inside quotes,
 * and escaped double-quotes ("").
 */
function parseCsvRows(text: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  const normalized = text.replace(/\r\n/g, '\n').replace(/\r/g, '\n');

  for (let i = 0; i < normalized.length; i++) {
    const ch = normalized[i];
    const next = normalized[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        currentField += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField.trim());
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField.trim());
        if (currentRow.some((cell) => cell.length > 0)) {
          rows.push(currentRow);
        }
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    if (currentRow.some((cell) => cell.length > 0)) {
      rows.push(currentRow);
    }
  }

  return rows;
}

function resolveCorrectIndex(
  rawAnswer: unknown,
  options: string[]
): number {
  if (typeof rawAnswer === 'number' && Number.isFinite(rawAnswer)) {
    if (rawAnswer >= 0 && rawAnswer < options.length) return rawAnswer;
    if (rawAnswer >= 1 && rawAnswer <= options.length) return rawAnswer - 1;
    return 0;
  }

  const str = String(rawAnswer ?? '').trim();
  if (!str) return 0;

  const upper = str.toUpperCase();
  const letterMap: Record<string, number> = { A: 0, B: 1, C: 2, D: 3, E: 4, F: 5 };
  if (upper in letterMap && letterMap[upper] < options.length) {
    return letterMap[upper];
  }

  // Handle "Option A" / "Option B"
  const optMatch = upper.match(/^OPTION\s+([A-F])$/);
  if (optMatch && letterMap[optMatch[1]] < options.length) {
    return letterMap[optMatch[1]];
  }

  // Handle numeric string "0".."3" or "1".."4"
  if (/^\d+$/.test(str)) {
    const num = Number(str);
    if (num >= 0 && num < options.length) return num;
    if (num >= 1 && num <= options.length) return num - 1;
  }

  // Match exact option text (case-insensitive)
  const textIdx = options.findIndex(
    (opt) => opt.trim().toLowerCase() === str.toLowerCase()
  );
  if (textIdx >= 0) return textIdx;

  return 0;
}

export function parseQuestionsFromFileContent(
  fileName: string,
  content: string,
  fallbackSection: ExamSection,
  defaultQuestionTimeSeconds: number
): ParsedUploadResult {
  const lowerName = fileName.toLowerCase();
  const trimmed = content.trim();

  if (!trimmed) {
    throw new Error('The uploaded file is empty.');
  }

  const sectionMap = new Map<string, ExamSection>();

  const ensureSection = (
    rawSectionName?: string,
    sectionTimer?: number | null
  ): ExamSection => {
    const cleanName = rawSectionName?.trim();
    if (!cleanName) {
      const fbKey = fallbackSection.title.toLowerCase();
      if (!sectionMap.has(fbKey)) {
        sectionMap.set(fbKey, fallbackSection);
      }
      return fallbackSection;
    }

    const key = cleanName.toLowerCase();
    if (key === fallbackSection.title.toLowerCase()) {
      if (!sectionMap.has(key)) {
        sectionMap.set(key, fallbackSection);
      }
      return fallbackSection;
    }
    const existing = sectionMap.get(key);
    if (existing) return existing;

    const created: ExamSection = {
      id: makeId('sec'),
      title: cleanName,
      description: '',
      sectionTimeLimitSeconds:
        sectionTimer && sectionTimer > 0 ? sectionTimer : null,
      defaultQuestionTimeSeconds,
      questionCountLimit: null,
    };
    sectionMap.set(key, created);
    return created;
  };

  if (lowerName.endsWith('.json') || trimmed.startsWith('{') || trimmed.startsWith('[')) {
    return parseJsonContent(
      trimmed,
      ensureSection,
      sectionMap,
      defaultQuestionTimeSeconds
    );
  }

  return parseCsvContent(
    trimmed,
    ensureSection,
    sectionMap,
    defaultQuestionTimeSeconds
  );
}

function parseJsonContent(
  content: string,
  ensureSection: (name?: string, secTimer?: number | null) => ExamSection,
  sectionMap: Map<string, ExamSection>,
  defaultTime: number
): ParsedUploadResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(content);
  } catch {
    throw new Error('Invalid JSON file. Please check the JSON syntax.');
  }

  const warnings: string[] = [];
  const questions: ExamQuestion[] = [];

  // Support either { sections: [...], questions: [...] } or an array of questions
  let rawQuestions: Record<string, unknown>[] = [];
  const rawSectionsById = new Map<string, string>();

  if (Array.isArray(parsed)) {
    rawQuestions = parsed as Record<string, unknown>[];
  } else if (parsed && typeof parsed === 'object') {
    const obj = parsed as Record<string, unknown>;
    if (Array.isArray(obj.sections)) {
      for (const s of obj.sections) {
        if (s && typeof s === 'object') {
          const secObj = s as Record<string, unknown>;
          const secTitle = String(secObj.title ?? secObj.name ?? '').trim();
          const secTimer = Number(secObj.sectionTimeLimitSeconds ?? secObj.timer ?? 0);
          if (secTitle) {
            const created = ensureSection(
              secTitle,
              Number.isFinite(secTimer) && secTimer > 0 ? secTimer : null
            );
            if (secObj.id) {
              rawSectionsById.set(String(secObj.id), created.title);
            }
          }
        }
      }
    }
    if (Array.isArray(obj.questions)) {
      rawQuestions = obj.questions as Record<string, unknown>[];
    }
  }

  if (rawQuestions.length === 0) {
    throw new Error('No questions array found in the JSON file.');
  }

  rawQuestions.forEach((item, idx) => {
    const qText = String(item.question ?? item.prompt ?? item.text ?? '').trim();
    if (!qText) {
      warnings.push(`Row ${idx + 1}: skipped (missing question text).`);
      return;
    }

    let options: string[] = [];
    if (Array.isArray(item.options)) {
      options = item.options.map((o) => String(o ?? '').trim()).filter(Boolean);
    } else {
      options = [item.optionA, item.optionB, item.optionC, item.optionD]
        .map((o) => String(o ?? '').trim())
        .filter(Boolean);
    }

    if (options.length < 2) {
      warnings.push(`Row ${idx + 1}: skipped (fewer than 2 options).`);
      return;
    }

    const mappedSectionTitle = item.sectionId
      ? rawSectionsById.get(String(item.sectionId))
      : undefined;
    const sectionName = String(
      item.section ?? mappedSectionTitle ?? item.category ?? ''
    ).trim();
    const sec = ensureSection(sectionName);

    const rawAnswer =
      item.correctIndex ?? item.correctOption ?? item.correct ?? item.answer;
    const correctIndex = resolveCorrectIndex(rawAnswer, options);

    const rawTimer = Number(
      item.timeLimitSeconds ?? item.timer ?? item.time ?? defaultTime
    );
    const timeLimitSeconds =
      Number.isFinite(rawTimer) && rawTimer >= 5 ? Math.round(rawTimer) : defaultTime;

    questions.push({
      id: makeId('q'),
      sectionId: sec.id,
      question: qText,
      options,
      correctIndex,
      timeLimitSeconds,
      category: String(item.category ?? sec.title).trim(),
    });
  });

  if (questions.length === 0) {
    throw new Error('No valid questions could be imported from the JSON file.');
  }

  return {
    questions,
    sections: Array.from(sectionMap.values()),
    warnings,
  };
}

function parseCsvContent(
  content: string,
  ensureSection: (name?: string, secTimer?: number | null) => ExamSection,
  sectionMap: Map<string, ExamSection>,
  defaultTime: number
): ParsedUploadResult {
  const rows = parseCsvRows(content);
  if (rows.length < 2) {
    throw new Error(
      'CSV file must include a header row and at least one question row.'
    );
  }

  const headers = rows[0].map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ''));

  const findCol = (aliases: string[]): number =>
    headers.findIndex((h) => aliases.includes(h));

  const qCol = findCol(['question', 'questiontext', 'prompt', 'q']);
  const aCol = findCol(['optiona', 'a', 'opt1', 'option1']);
  const bCol = findCol(['optionb', 'b', 'opt2', 'option2']);
  const cCol = findCol(['optionc', 'c', 'opt3', 'option3']);
  const dCol = findCol(['optiond', 'd', 'opt4', 'option4']);
  const ansCol = findCol([
    'correct',
    'answer',
    'correctanswer',
    'correctoption',
    'correctindex',
  ]);
  const secCol = findCol(['section', 'sectiontitle', 'part', 'module']);
  const secTimerCol = findCol(['sectiontimer', 'sectiontimelimitseconds']);
  const catCol = findCol(['category', 'topic', 'tag']);
  const timerCol = findCol(['timer', 'timelimitseconds', 'time', 'seconds']);

  if (qCol === -1 || aCol === -1 || bCol === -1) {
    throw new Error(
      'CSV header must include at least: question, optionA, optionB (optionC, optionD, correct, section, timer are also supported).'
    );
  }

  const warnings: string[] = [];
  const questions: ExamQuestion[] = [];

  for (let r = 1; r < rows.length; r++) {
    const row = rows[r];
    const qText = (row[qCol] ?? '').trim();
    if (!qText) {
      warnings.push(`Row ${r + 1}: skipped (empty question).`);
      continue;
    }

    const options = [row[aCol], row[bCol], cCol >= 0 ? row[cCol] : '', dCol >= 0 ? row[dCol] : '']
      .map((o) => (o ?? '').trim())
      .filter(Boolean);

    if (options.length < 2) {
      warnings.push(`Row ${r + 1}: skipped (needs at least 2 options).`);
      continue;
    }

    const rawSecName = secCol >= 0 ? row[secCol] : '';
    const rawSecTimer = secTimerCol >= 0 ? Number(row[secTimerCol]) : 0;
    const sec = ensureSection(
      rawSecName,
      Number.isFinite(rawSecTimer) && rawSecTimer > 0 ? rawSecTimer : null
    );

    const rawAns = ansCol >= 0 ? row[ansCol] : 'A';
    const correctIndex = resolveCorrectIndex(rawAns, options);

    const rawTimer = timerCol >= 0 ? Number(row[timerCol]) : defaultTime;
    const timeLimitSeconds =
      Number.isFinite(rawTimer) && rawTimer >= 5 ? Math.round(rawTimer) : defaultTime;

    const category =
      catCol >= 0 && row[catCol] ? row[catCol].trim() : sec.title;

    questions.push({
      id: makeId('q'),
      sectionId: sec.id,
      question: qText,
      options,
      correctIndex,
      timeLimitSeconds,
      category,
    });
  }

  if (questions.length === 0) {
    throw new Error('No valid questions found in CSV rows.');
  }

  return {
    questions,
    sections: Array.from(sectionMap.values()),
    warnings,
  };
}

export const SAMPLE_CSV_TEMPLATE = `section,sectionTimer,question,optionA,optionB,optionC,optionD,correct,timer,category
Section 1: Core Infrastructure,300,"Which IAM entity should an EC2 instance use to access S3 securely?","IAM User Access Keys","IAM Role attached to Instance Profile","Root Account Credentials","Public Bucket Policy",B,60,IAM & Security
Section 1: Core Infrastructure,300,"Which VPC component gives private subnet instances outbound-only internet access?","Internet Gateway","NAT Gateway","Network ACL","Direct Connect",B,60,VPC Networking
Section 2: Serverless & Storage,240,"What is the maximum execution timeout for a single AWS Lambda invocation?","5 minutes","15 minutes","60 minutes","24 hours",B,45,AWS Lambda
Section 2: Serverless & Storage,240,"Which S3 storage class automatically optimizes costs for unknown access patterns?","S3 Standard-IA","S3 Glacier Deep Archive","S3 Intelligent-Tiering","S3 One Zone-IA",C,45,Amazon S3
`;

export const SAMPLE_JSON_TEMPLATE = JSON.stringify(
  {
    sections: [
      {
        title: 'Section 1: Core Infrastructure',
        sectionTimeLimitSeconds: 300,
      },
      {
        title: 'Section 2: Serverless & Storage',
        sectionTimeLimitSeconds: 240,
      },
    ],
    questions: [
      {
        section: 'Section 1: Core Infrastructure',
        category: 'IAM & Security',
        question:
          'Which IAM entity should an EC2 instance use to access S3 securely?',
        options: [
          'IAM User Access Keys',
          'IAM Role attached to Instance Profile',
          'Root Account Credentials',
          'Public Bucket Policy',
        ],
        correctOption: 'B',
        timeLimitSeconds: 60,
      },
      {
        section: 'Section 2: Serverless & Storage',
        category: 'AWS Lambda',
        question:
          'What is the maximum execution timeout for a single AWS Lambda invocation?',
        options: ['5 minutes', '15 minutes', '60 minutes', '24 hours'],
        correctOption: 'B',
        timeLimitSeconds: 45,
      },
    ],
  },
  null,
  2
);
