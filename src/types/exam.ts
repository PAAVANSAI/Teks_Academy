export type SubmissionStatus = 'Completed' | 'Auto-Terminated';

export type AdminRole = 'super_admin' | 'faculty';

export type ViolationReason =
  | 'Terminated: Tab Switch Detected'
  | 'Terminated: Exited Fullscreen'
  | 'Terminated: Window Focus Lost'
  | 'Terminated: Browser Navigation Attempted'
  | string;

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
  question: string;
  options: string[];
  correctIndex: number;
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
  isActive: boolean;
  createdAt: number;
  sections: ExamSection[];
  questions: ExamQuestion[];
}

export interface QuestionAnswerRecord {
  questionId: string;
  sectionId?: string;
  sectionTitle?: string;
  questionText: string;
  options: string[];
  selectedIndex: number | null;
  correctIndex: number;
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
