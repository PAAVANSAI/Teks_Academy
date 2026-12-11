export type SubmissionStatus = 'Completed' | 'Auto-Terminated';

export type AdminRole = 'super_admin' | 'faculty';

export type PaperStatus = 'draft' | 'submitted' | 'live';

export type QuestionType = 'mcq' | 'coding' | 'datascience';

export interface DataFramePreview {
  columns: string[];
  rows: string[][];
  totalRows: number;
  totalCols: number;
  truncated?: boolean;
}

export interface ColabCellResult {
  stdout: string;
  stderr: string;
  resultText: string;
  dataframe: DataFramePreview | null;
  charts: string[];
  executionTimeMs: number;
  exitCode: number;
}

export type CodingLanguage = 'python' | 'java';

export type CodingLanguageSetting = CodingLanguage | 'both';

export type ViolationReason =
  | 'Terminated: Tab Switch Detected'
  | 'Terminated: Exited Fullscreen'
  | 'Terminated: Window Focus Lost'
  | 'Terminated: Browser Navigation Attempted'
  | string;

export interface CodingTestCase {
  id: string;
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface TestCaseResult {
  testCaseId: string;
  isHidden: boolean;
  passed: boolean;
  input: string;
  expectedOutput: string;
  actualOutput: string;
  error?: string;
}

export interface ExamSection {
  id: string;
  title: string;
  description?: string;
  sectionTimeLimitSeconds: number | null; // null = no overall section time cap
  defaultQuestionTimeSeconds: number;
  questionCountLimit: number | null; // null = serve all questions in this section
}

export interface ExamQuestion {
  id: string;
  sectionId: string;
  type?: QuestionType; // defaults to 'mcq'
  question: string;
  options: string[];
  correctIndex: number;
  language?: CodingLanguageSetting;
  defaultLanguage?: CodingLanguage;
  starterCode?: string;
  solutionCode?: string;
  datasetFileName?: string;
  datasetContent?: string;
  datasetRequireManualLoad?: boolean;
  testCases?: CodingTestCase[];
  timeLimitSeconds: number; // default 60s
  category?: string;
}

export interface RegistrationField {
  id: string;
  label: string;
  type: 'select' | 'text';
  required: boolean;
  options: string[]; // used when type === 'select'
}

/**
 * Shared Institute Exam Event (e.g. "Mid-Term Assessment — 2026").
 * Multiple faculties attach their own SubjectPaper documents to the same examId.
 */
export interface ExamDefinition {
  id: string;
  title: string;
  description: string;
  defaultQuestionTimeSeconds: number;
  maxQuestionsToServe?: number | null;
  shuffleQuestions?: boolean;
  maxAttemptsPerStudent?: number | null;
  startsAt?: number | null;
  endsAt?: number | null;
  isActive: boolean;
  createdAt: number;
  createdByEmail?: string;
  registrationFields?: RegistrationField[];
  sections?: ExamSection[];
  questions?: ExamQuestion[];
}

/**
 * Per-Faculty Subject Question Paper belonging to a shared ExamDefinition.
 */
export interface SubjectPaper {
  id: string;
  examId: string;
  subjectName: string;
  description?: string;
  facultyName: string;
  facultyEmail: string;
  defaultQuestionTimeSeconds: number;
  maxQuestionsToServe?: number | null;
  shuffleQuestions?: boolean;
  maxAttemptsPerStudent?: number | null;
  paperStatus?: PaperStatus;
  isActive: boolean;
  createdAt: number;
  sections: ExamSection[];
  questions: ExamQuestion[];
}

export interface QuestionAnswerRecord {
  questionId: string;
  questionType?: QuestionType;
  sectionId?: string;
  sectionTitle?: string;
  questionText: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
  codingLanguage?: CodingLanguage;
  submittedCode?: string;
  solutionCode?: string;
  datasetFileName?: string;
  dsOutputText?: string;
  dsCharts?: string[];
  passedTests?: number;
  totalTests?: number;
  testResults?: TestCaseResult[];
  isCorrect: boolean;
  timeSpentSeconds: number;
  timeLimitSeconds: number;
  timedOut: boolean;
}

export interface ExamAttempt {
  id: string;
  examId: string;
  examTitle: string;
  subjectId?: string;
  subjectName?: string;
  facultyName?: string;
  facultyEmail?: string;
  candidateName: string;
  candidateEmail: string;
  candidateMetadata?: Record<string, string>;
  score: number;
  totalQuestions: number;
  percentage: number;
  totalTimeSeconds: number;
  status: SubmissionStatus;
  violationReason: string | null;
  submittedAt: number; // Unix timestamp in ms
  answers: QuestionAnswerRecord[];
}

export interface FacultyAccount {
  id: string;
  name: string;
  email: string;
  subjectHint?: string;
  createdAt: number;
  createdBy?: string;
}

export interface EnrichedAttempt extends ExamAttempt {
  attemptNumberForCandidate: number;
  totalAttemptsByCandidate: number;
  attemptNumberForExam: number;
  totalAttemptsForExamByCandidate: number;
}
