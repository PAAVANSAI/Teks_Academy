import * as XLSX from 'xlsx';
import { EnrichedAttempt } from '../types/exam';
import { formatDurationMMSS } from './formatters';

function autoSizeColumns(rows: Record<string, unknown>[]): XLSX.ColInfo[] {
  if (rows.length === 0) return [];
  const keys = Object.keys(rows[0]);
  return keys.map((key) => {
    const maxLen = Math.max(
      key.length,
      ...rows.map((r) => String(r[key] ?? '').length)
    );
    return { wch: Math.min(42, Math.max(12, maxLen + 3)) };
  });
}

/**
 * Exports a clean 1-row-per-student Marks Sheet as a genuine Excel (.xlsx) file,
 * picking each student's best score per (exam + subject).
 */
export function exportMarksSummaryExcel(
  attempts: EnrichedAttempt[],
  filenamePrefix = 'student-marks-sheet'
) {
  const bestByStudentSubject = new Map<string, EnrichedAttempt>();
  for (const attempt of attempts) {
    const subjKey = attempt.subjectId || 'default';
    const key = `${attempt.examId}::${subjKey}::${attempt.candidateEmail
      .trim()
      .toLowerCase()}`;
    const existing = bestByStudentSubject.get(key);
    if (
      !existing ||
      attempt.percentage > existing.percentage ||
      (attempt.percentage === existing.percentage &&
        attempt.totalTimeSeconds < existing.totalTimeSeconds)
    ) {
      bestByStudentSubject.set(key, attempt);
    }
  }

  // Preserve the active sort order selected in the Results table (Roll No, Exam, Score, etc.)
  const summaryList = Array.from(bestByStudentSubject.values());

  const metadataKeys = Array.from(
    new Set(
      summaryList.flatMap((a) =>
        a.candidateMetadata ? Object.keys(a.candidateMetadata) : []
      )
    )
  );

  const sheetRows = summaryList.map((a, index) => {
    const row: Record<string, unknown> = {
      'S.No': index + 1,
      'Student Name': a.candidateName,
      'Roll No / Email / ID': a.candidateEmail,
    };

    for (const key of metadataKeys) {
      row[key] = a.candidateMetadata?.[key] ?? '';
    }

    row['Exam Name'] = a.examTitle;
    row['Subject'] = a.subjectName || 'General';
    row['Faculty'] = a.facultyName || a.facultyEmail || '';
    row['Marks Obtained'] = a.score;
    row['Total Marks'] = a.totalQuestions;
    row['Score'] = `${a.score} / ${a.totalQuestions}`;
    row['Percentage (%)'] = a.percentage;
    row['Attempts Taken'] = a.totalAttemptsForExamByCandidate;
    row['Time Taken'] = formatDurationMMSS(a.totalTimeSeconds);
    row['Status'] = a.status;
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(sheetRows);
  worksheet['!cols'] = autoSizeColumns(sheetRows);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Student Marks');
  XLSX.writeFile(
    workbook,
    `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}

/**
 * Exports every individual attempt log (including anti-cheat violations) as an Excel (.xlsx) workbook.
 */
export function exportAllAttemptsExcel(
  attempts: EnrichedAttempt[],
  filenamePrefix = 'all-exam-attempts'
) {
  const metadataKeys = Array.from(
    new Set(
      attempts.flatMap((a) =>
        a.candidateMetadata ? Object.keys(a.candidateMetadata) : []
      )
    )
  );

  const sheetRows = attempts.map((a, index) => {
    const row: Record<string, unknown> = {
      'S.No': index + 1,
      'Student Name': a.candidateName,
      'Roll No / Email / ID': a.candidateEmail,
    };

    for (const key of metadataKeys) {
      row[key] = a.candidateMetadata?.[key] ?? '';
    }

    row['Exam Name'] = a.examTitle;
    row['Subject'] = a.subjectName || 'General';
    row['Faculty'] = a.facultyName || a.facultyEmail || '';
    row['Marks Obtained'] = a.score;
    row['Total Marks'] = a.totalQuestions;
    row['Percentage (%)'] = a.percentage;
    row['Attempt #'] = a.attemptNumberForExam;
    row['Total Attempts'] = a.totalAttemptsForExamByCandidate;
    row['Time Taken'] = formatDurationMMSS(a.totalTimeSeconds);
    row['Status'] = a.status;
    row['Violation Reason'] = a.violationReason ?? '';
    row['Submitted At'] = new Date(a.submittedAt).toLocaleString();
    return row;
  });

  const worksheet = XLSX.utils.json_to_sheet(sheetRows);
  worksheet['!cols'] = autoSizeColumns(sheetRows);

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'All Attempts');
  XLSX.writeFile(
    workbook,
    `${filenamePrefix}-${new Date().toISOString().slice(0, 10)}.xlsx`
  );
}
