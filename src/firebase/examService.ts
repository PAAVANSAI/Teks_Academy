import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, isFirebaseConfigured } from './config';
import {
  SAMPLE_EXAMS,
  SAMPLE_FACULTY_ACCOUNTS,
  SAMPLE_SUBJECTS,
} from '../data/sampleExams';
import {
  EnrichedAttempt,
  ExamAttempt,
  ExamDefinition,
  FacultyAccount,
  SubjectPaper,
} from '../types/exam';
import { normalizeExamDefinition, normalizeSubjectPaper } from '../utils/examPaper';

const DEMO_EXAMS_KEY = 'cloudassess_demo_exams_v3';
const DEMO_SUBJECTS_KEY = 'cloudassess_demo_subjects_v3';
const DEMO_ATTEMPTS_KEY = 'cloudassess_demo_attempts_v2';
const DEMO_FACULTY_DIR_KEY = 'cloudassess_demo_faculty_dir_v1';
const LOCAL_ATTEMPT_LOCKS_KEY = 'cloudassess_attempt_locks_v2';
const PENDING_ATTEMPT_KEY = 'cloudassess_pending_attempt_backup';
const SYNC_CHANNEL_NAME = 'cloudassess_realtime_sync_v2';
const EXAM_CACHE_TTL_MS = 60_000;

let cachedLobbyData: {
  exams: ExamDefinition[];
  subjects: SubjectPaper[];
  fetchedAt: number;
} | null = null;

const examListeners = new Set<(exams: ExamDefinition[]) => void>();
const subjectListeners = new Set<(subjects: SubjectPaper[]) => void>();
const attemptListeners = new Set<(attempts: ExamAttempt[]) => void>();
const facultyListeners = new Set<(accounts: FacultyAccount[]) => void>();

let broadcastChannel: BroadcastChannel | null = null;
if (typeof window !== 'undefined' && 'BroadcastChannel' in window) {
  broadcastChannel = new BroadcastChannel(SYNC_CHANNEL_NAME);
  broadcastChannel.onmessage = (event) => {
    if (event.data === 'exams-updated') {
      const exams = readDemoExams();
      examListeners.forEach((cb) => cb(exams));
    } else if (event.data === 'subjects-updated') {
      const subjects = readDemoSubjects();
      subjectListeners.forEach((cb) => cb(subjects));
    } else if (event.data === 'attempts-updated') {
      const attempts = readDemoAttempts();
      attemptListeners.forEach((cb) => cb(attempts));
    }
  };
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (event) => {
    if (event.key === DEMO_EXAMS_KEY) {
      const exams = readDemoExams();
      examListeners.forEach((cb) => cb(exams));
    } else if (event.key === DEMO_SUBJECTS_KEY) {
      const subjects = readDemoSubjects();
      subjectListeners.forEach((cb) => cb(subjects));
    } else if (event.key === DEMO_ATTEMPTS_KEY) {
      const attempts = readDemoAttempts();
      attemptListeners.forEach((cb) => cb(attempts));
    }
  });
}

function readDemoExams(): ExamDefinition[] {
  try {
    const raw = localStorage.getItem(DEMO_EXAMS_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_EXAMS_KEY, JSON.stringify(SAMPLE_EXAMS));
      return SAMPLE_EXAMS.map(normalizeExamDefinition);
    }
    const parsed = JSON.parse(raw) as ExamDefinition[];
    return parsed
      .map(normalizeExamDefinition)
      .sort((a, b) => b.createdAt - a.createdAt);
  } catch {
    return SAMPLE_EXAMS.map(normalizeExamDefinition);
  }
}

function writeDemoExams(exams: ExamDefinition[]) {
  localStorage.setItem(DEMO_EXAMS_KEY, JSON.stringify(exams));
  examListeners.forEach((cb) => cb([...exams].sort((a, b) => b.createdAt - a.createdAt)));
  broadcastChannel?.postMessage('exams-updated');
}

function readDemoSubjects(): SubjectPaper[] {
  try {
    const raw = localStorage.getItem(DEMO_SUBJECTS_KEY);
    if (!raw) {
      localStorage.setItem(DEMO_SUBJECTS_KEY, JSON.stringify(SAMPLE_SUBJECTS));
      return SAMPLE_SUBJECTS.map(normalizeSubjectPaper);
    }
    const parsed = JSON.parse(raw) as SubjectPaper[];
    return parsed
      .map(normalizeSubjectPaper)
      .sort((a, b) => a.createdAt - b.createdAt);
  } catch {
    return SAMPLE_SUBJECTS.map(normalizeSubjectPaper);
  }
}

function writeDemoSubjects(subjects: SubjectPaper[]) {
  localStorage.setItem(DEMO_SUBJECTS_KEY, JSON.stringify(subjects));
  subjectListeners.forEach((cb) =>
    cb([...subjects].sort((a, b) => a.createdAt - b.createdAt))
  );
  broadcastChannel?.postMessage('subjects-updated');
}

function readDemoAttempts(): ExamAttempt[] {
  try {
    const raw = localStorage.getItem(DEMO_ATTEMPTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as ExamAttempt[];
    return parsed.sort((a, b) => b.submittedAt - a.submittedAt);
  } catch {
    return [];
  }
}

function writeDemoAttempts(attempts: ExamAttempt[]) {
  localStorage.setItem(DEMO_ATTEMPTS_KEY, JSON.stringify(attempts));
  attemptListeners.forEach((cb) =>
    cb([...attempts].sort((a, b) => b.submittedAt - a.submittedAt))
  );
  broadcastChannel?.postMessage('attempts-updated');
}

/**
 * One-time read for Candidate Lobby (avoids 600+ persistent WebSocket listeners).
 */
export async function fetchActiveLobbyDataOnce(
  forceRefresh = false
): Promise<{ exams: ExamDefinition[]; subjects: SubjectPaper[] }> {
  if (isFirebaseConfigured && db) {
    if (
      !forceRefresh &&
      cachedLobbyData &&
      Date.now() - cachedLobbyData.fetchedAt < EXAM_CACHE_TTL_MS
    ) {
      return { exams: cachedLobbyData.exams, subjects: cachedLobbyData.subjects };
    }

    const [examsSnap, subjectsSnap] = await Promise.all([
      getDocs(query(collection(db, 'exams'), where('isActive', '==', true))),
      getDocs(query(collection(db, 'examSubjects'), where('isActive', '==', true))),
    ]);

    let exams: ExamDefinition[] = [];
    if (examsSnap.empty) {
      const anyExam = await getDocs(query(collection(db, 'exams'), limit(1)));
      if (anyExam.empty) {
        exams = SAMPLE_EXAMS.map(normalizeExamDefinition);
      }
    } else {
      exams = examsSnap.docs
        .map((d) =>
          normalizeExamDefinition({
            ...(d.data() as Omit<ExamDefinition, 'id'>),
            id: d.id,
          })
        )
        .sort((a, b) => b.createdAt - a.createdAt);
    }

    let subjects: SubjectPaper[] = [];
    if (subjectsSnap.empty) {
      const anySubj = await getDocs(query(collection(db, 'examSubjects'), limit(1)));
      if (anySubj.empty) {
        subjects = SAMPLE_SUBJECTS.map(normalizeSubjectPaper);
      }
    } else {
      subjects = subjectsSnap.docs
        .map((d) =>
          normalizeSubjectPaper({
            ...(d.data() as Omit<SubjectPaper, 'id'>),
            id: d.id,
          })
        )
        .sort((a, b) => a.createdAt - b.createdAt);
    }

    cachedLobbyData = { exams, subjects, fetchedAt: Date.now() };
    return { exams, subjects };
  }

  return {
    exams: readDemoExams().filter((e) => e.isActive),
    subjects: readDemoSubjects().filter((s) => s.isActive),
  };
}

/**
 * Fetches only the specific Exam + SubjectPaper needed for ActiveExamPage
 * so 600+ students never download other subjects' question banks.
 */
export async function fetchExamAndSubjectOnce(
  examId: string,
  subjectId?: string
): Promise<{ exam: ExamDefinition | null; subject: SubjectPaper | null }> {
  const cachedExam = cachedLobbyData?.exams.find((e) => e.id === examId) ?? null;
  const cachedSubject = subjectId
    ? cachedLobbyData?.subjects.find((s) => s.id === subjectId) ?? null
    : null;

  if (cachedExam && (!subjectId || cachedSubject)) {
    return { exam: cachedExam, subject: cachedSubject };
  }

  if (isFirebaseConfigured && db) {
    const examSnap = await getDoc(doc(db, 'exams', examId));
    let exam: ExamDefinition | null = examSnap.exists()
      ? normalizeExamDefinition({
          ...(examSnap.data() as Omit<ExamDefinition, 'id'>),
          id: examSnap.id,
        })
      : null;

    if (!exam) {
      const anyExam = await getDocs(query(collection(db, 'exams'), limit(1)));
      if (anyExam.empty) {
        exam =
          SAMPLE_EXAMS.map(normalizeExamDefinition).find((e) => e.id === examId) ??
          null;
      }
    }

    let subject: SubjectPaper | null = null;
    if (subjectId) {
      const subjSnap = await getDoc(doc(db, 'examSubjects', subjectId));
      if (subjSnap.exists()) {
        subject = normalizeSubjectPaper({
          ...(subjSnap.data() as Omit<SubjectPaper, 'id'>),
          id: subjSnap.id,
        });
      } else {
        const anySubj = await getDocs(query(collection(db, 'examSubjects'), limit(1)));
        if (anySubj.empty) {
          subject =
            SAMPLE_SUBJECTS.map(normalizeSubjectPaper).find(
              (s) => s.id === subjectId
            ) ?? null;
        }
      }
    }

    return { exam, subject };
  }

  const demoExam = readDemoExams().find((e) => e.id === examId) ?? null;
  const demoSubject = subjectId
    ? readDemoSubjects().find((s) => s.id === subjectId) ?? null
    : null;
  return { exam: demoExam, subject: demoSubject };
}

/**
 * Real-time listener reserved for Admin / Faculty Dashboard.
 */
export function subscribeExams(
  callback: (exams: ExamDefinition[], isFallbackSample: boolean) => void,
  onError?: (error: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'exams'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          callback(SAMPLE_EXAMS.map(normalizeExamDefinition), true);
          return;
        }
        const exams: ExamDefinition[] = snapshot.docs.map((d) =>
          normalizeExamDefinition({
            ...(d.data() as Omit<ExamDefinition, 'id'>),
            id: d.id,
          })
        );
        callback(exams, false);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  const listener = (exams: ExamDefinition[]) => callback(exams, false);
  examListeners.add(listener);
  callback(readDemoExams(), false);
  return () => {
    examListeners.delete(listener);
  };
}

export function subscribeSubjects(
  callback: (subjects: SubjectPaper[], isFallbackSample: boolean) => void,
  onError?: (error: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'examSubjects'), orderBy('createdAt', 'asc'));
    return onSnapshot(
      q,
      (snapshot) => {
        if (snapshot.empty) {
          callback(SAMPLE_SUBJECTS.map(normalizeSubjectPaper), true);
          return;
        }
        const subjects: SubjectPaper[] = snapshot.docs.map((d) =>
          normalizeSubjectPaper({
            ...(d.data() as Omit<SubjectPaper, 'id'>),
            id: d.id,
          })
        );
        callback(subjects, false);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  const listener = (subjects: SubjectPaper[]) => callback(subjects, false);
  subjectListeners.add(listener);
  callback(readDemoSubjects(), false);
  return () => {
    subjectListeners.delete(listener);
  };
}

function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (value !== null && typeof value === 'object') {
    const result: Record<string, unknown> = {};
    for (const [key, val] of Object.entries(value as Record<string, unknown>)) {
      if (val !== undefined) {
        result[key] = stripUndefinedDeep(val);
      }
    }
    return result as T;
  }
  return value;
}

export async function saveExam(exam: ExamDefinition): Promise<void> {
  cachedLobbyData = null;
  const cleanExam = stripUndefinedDeep(exam);
  if (isFirebaseConfigured && db) {
    const { id, ...rest } = cleanExam;
    await setDoc(doc(db, 'exams', id), rest);
    return;
  }

  const current = readDemoExams();
  const idx = current.findIndex((e) => e.id === cleanExam.id);
  const updated =
    idx >= 0
      ? current.map((e) => (e.id === cleanExam.id ? cleanExam : e))
      : [cleanExam, ...current];
  writeDemoExams(updated);
}

export async function deleteExam(examId: string): Promise<void> {
  cachedLobbyData = null;
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'exams', examId));
    return;
  }

  const current = readDemoExams();
  writeDemoExams(current.filter((e) => e.id !== examId));
}

export async function saveSubjectPaper(subject: SubjectPaper): Promise<void> {
  cachedLobbyData = null;
  const cleanSubject = stripUndefinedDeep(subject);
  if (isFirebaseConfigured && db) {
    const { id, ...rest } = cleanSubject;
    await setDoc(doc(db, 'examSubjects', id), rest);
    return;
  }

  const current = readDemoSubjects();
  const idx = current.findIndex((s) => s.id === cleanSubject.id);
  const updated =
    idx >= 0
      ? current.map((s) => (s.id === cleanSubject.id ? cleanSubject : s))
      : [...current, cleanSubject];
  writeDemoSubjects(updated);
}

export async function deleteSubjectPaper(subjectId: string): Promise<void> {
  cachedLobbyData = null;
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'examSubjects', subjectId));
    return;
  }

  const current = readDemoSubjects();
  writeDemoSubjects(current.filter((s) => s.id !== subjectId));
}

export async function seedSampleExamsToFirestore(): Promise<void> {
  cachedLobbyData = null;
  const keepExamIds = new Set(SAMPLE_EXAMS.map((e) => e.id));
  const keepSubjectIds = new Set(SAMPLE_SUBJECTS.map((s) => s.id));

  if (isFirebaseConfigured && db) {
    const [existingExamsSnap, existingSubjectsSnap] = await Promise.all([
      getDocs(collection(db, 'exams')),
      getDocs(collection(db, 'examSubjects')),
    ]);

    const refsToDelete = [
      ...existingExamsSnap.docs.filter((d) => !keepExamIds.has(d.id)).map((d) => d.ref),
      ...existingSubjectsSnap.docs
        .filter((d) => !keepSubjectIds.has(d.id))
        .map((d) => d.ref),
    ];

    for (let i = 0; i < refsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const ref of refsToDelete.slice(i, i + 400)) {
        batch.delete(ref);
      }
      await batch.commit();
    }

    for (const exam of SAMPLE_EXAMS) {
      await saveExam(exam);
    }
    for (const subject of SAMPLE_SUBJECTS) {
      await saveSubjectPaper(subject);
    }
    for (const fac of SAMPLE_FACULTY_ACCOUNTS) {
      await saveFacultyAccount(fac);
    }
    return;
  }

  writeDemoExams(SAMPLE_EXAMS.map(normalizeExamDefinition));
  writeDemoSubjects(SAMPLE_SUBJECTS.map(normalizeSubjectPaper));
  for (const fac of SAMPLE_FACULTY_ACCOUNTS) {
    await saveFacultyAccount(fac);
  }
}

function sleepWithJitter(baseMs: number): Promise<void> {
  const jitter = Math.floor(Math.random() * 300);
  return new Promise((resolve) => window.setTimeout(resolve, baseMs + jitter));
}

export function getPendingAttemptBackup(): Omit<ExamAttempt, 'id'> | null {
  try {
    const raw = sessionStorage.getItem(PENDING_ATTEMPT_KEY);
    return raw ? (JSON.parse(raw) as Omit<ExamAttempt, 'id'>) : null;
  } catch {
    return null;
  }
}

export function clearPendingAttemptBackup(): void {
  sessionStorage.removeItem(PENDING_ATTEMPT_KEY);
}

export async function submitExamAttempt(
  attempt: Omit<ExamAttempt, 'id'>
): Promise<ExamAttempt> {
  const cleanAttempt = stripUndefinedDeep(attempt);
  try {
    sessionStorage.setItem(PENDING_ATTEMPT_KEY, JSON.stringify(cleanAttempt));
  } catch {
    // Ignore storage quota errors
  }

  if (isFirebaseConfigured && db) {
    const retryDelays = [300, 900, 2000];
    let lastError: unknown = null;

    for (let attemptIdx = 0; attemptIdx <= retryDelays.length; attemptIdx++) {
      try {
        const docRef = await addDoc(collection(db, 'attempts'), cleanAttempt);
        clearPendingAttemptBackup();
        return {
          ...cleanAttempt,
          id: docRef.id,
        };
      } catch (err) {
        lastError = err;
        if (attemptIdx < retryDelays.length) {
          await sleepWithJitter(retryDelays[attemptIdx]);
        }
      }
    }

    throw lastError instanceof Error
      ? lastError
      : new Error('Network error while saving your exam attempt.');
  }

  const newAttempt: ExamAttempt = {
    ...cleanAttempt,
    id: `attempt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
  };
  const current = readDemoAttempts();
  writeDemoAttempts([newAttempt, ...current]);
  clearPendingAttemptBackup();
  return newAttempt;
}

export function subscribeAttempts(
  callback: (attempts: ExamAttempt[]) => void,
  onError?: (error: Error) => void,
  maxDocs = 1500
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(
      collection(db, 'attempts'),
      orderBy('submittedAt', 'desc'),
      limit(maxDocs)
    );
    return onSnapshot(
      q,
      (snapshot) => {
        const attempts: ExamAttempt[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<ExamAttempt, 'id'>),
          id: d.id,
        }));
        callback(attempts);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  attemptListeners.add(callback);
  callback(readDemoAttempts());
  return () => {
    attemptListeners.delete(callback);
  };
}

function buildAttemptLockId(
  examId: string,
  subjectId: string | undefined,
  candidateEmail: string
): string {
  const normalized = candidateEmail.trim().toLowerCase().replace(/[^a-z0-9]/g, '_');
  const scope = subjectId ? `${examId}__${subjectId}` : examId;
  return `${scope}__${normalized}`;
}

function readLocalLockCounts(): Record<string, number> {
  try {
    const raw = localStorage.getItem(LOCAL_ATTEMPT_LOCKS_KEY);
    return raw ? (JSON.parse(raw) as Record<string, number>) : {};
  } catch {
    return {};
  }
}

export async function getStudentAttemptCount(
  examId: string,
  candidateEmail: string,
  subjectId?: string
): Promise<number> {
  const lockId = buildAttemptLockId(examId, subjectId, candidateEmail);
  const localCounts = readLocalLockCounts();
  const localCount = localCounts[lockId] ?? 0;

  if (isFirebaseConfigured && db) {
    try {
      const snap = await getDoc(doc(db, 'attemptLocks', lockId));
      const remoteCount = snap.exists() ? Number(snap.data()?.count ?? 0) : 0;
      return Math.max(localCount, remoteCount);
    } catch {
      return localCount;
    }
  }

  const demoAttempts = readDemoAttempts().filter(
    (a) =>
      a.examId === examId &&
      (!subjectId || a.subjectId === subjectId) &&
      a.candidateEmail.trim().toLowerCase() === candidateEmail.trim().toLowerCase()
  ).length;

  return Math.max(localCount, demoAttempts);
}

export async function recordStudentAttemptStarted(
  examId: string,
  candidateEmail: string,
  subjectId?: string
): Promise<void> {
  const lockId = buildAttemptLockId(examId, subjectId, candidateEmail);
  const candidateKey = candidateEmail.trim().toLowerCase();

  try {
    const localCounts = readLocalLockCounts();
    localCounts[lockId] = (localCounts[lockId] ?? 0) + 1;
    localStorage.setItem(LOCAL_ATTEMPT_LOCKS_KEY, JSON.stringify(localCounts));
  } catch {
    // Ignore storage quota errors
  }

  if (isFirebaseConfigured && db) {
    try {
      await setDoc(
        doc(db, 'attemptLocks', lockId),
        {
          examId,
          subjectId: subjectId ?? null,
          candidateKey,
          count: increment(1),
          updatedAt: Date.now(),
        },
        { merge: true }
      );
    } catch {
      // Non-blocking fallback
    }
  }
}

function clearLocalAttemptLocksForDeleted(
  attemptsToDelete: ExamAttempt[],
  clearAllLocks = false
) {
  try {
    if (clearAllLocks) {
      localStorage.removeItem(LOCAL_ATTEMPT_LOCKS_KEY);
      return;
    }
    const localCounts = readLocalLockCounts();
    let changed = false;
    for (const attempt of attemptsToDelete) {
      const lockId = buildAttemptLockId(
        attempt.examId,
        attempt.subjectId,
        attempt.candidateEmail
      );
      if (lockId in localCounts) {
        const nextCount = (localCounts[lockId] ?? 0) - 1;
        if (nextCount <= 0) {
          delete localCounts[lockId];
        } else {
          localCounts[lockId] = nextCount;
        }
        changed = true;
      }
    }
    if (changed) {
      localStorage.setItem(LOCAL_ATTEMPT_LOCKS_KEY, JSON.stringify(localCounts));
    }
  } catch {
    // Ignore storage errors
  }
}

async function cleanupFirestoreAttemptLocks(
  attemptsToDelete: ExamAttempt[],
  clearAllLocks = false
): Promise<void> {
  if (!isFirebaseConfigured || !db) return;

  try {
    if (clearAllLocks) {
      const snap = await getDocs(collection(db, 'attemptLocks'));
      const docs = snap.docs;
      for (let i = 0; i < docs.length; i += 400) {
        const batch = writeBatch(db);
        for (const d of docs.slice(i, i + 400)) {
          batch.delete(d.ref);
        }
        await batch.commit();
      }
      return;
    }

    const countsByLockId = new Map<string, number>();
    for (const attempt of attemptsToDelete) {
      const lockId = buildAttemptLockId(
        attempt.examId,
        attempt.subjectId,
        attempt.candidateEmail
      );
      countsByLockId.set(lockId, (countsByLockId.get(lockId) ?? 0) + 1);
    }

    for (const [lockId, removedCount] of countsByLockId.entries()) {
      const lockRef = doc(db, 'attemptLocks', lockId);
      const snap = await getDoc(lockRef);
      if (!snap.exists()) continue;
      const currentCount = Number(snap.data()?.count ?? 0);
      const nextCount = currentCount - removedCount;
      if (nextCount <= 0) {
        await deleteDoc(lockRef);
      } else {
        await setDoc(
          lockRef,
          { count: nextCount, updatedAt: Date.now() },
          { merge: true }
        );
      }
    }
  } catch {
    // Non-blocking fallback if attemptLocks cannot be read/cleaned
  }
}

export async function deleteAttemptsBatch(
  attemptsToDelete: ExamAttempt[],
  clearAllLocks = false
): Promise<number> {
  if (attemptsToDelete.length === 0) return 0;

  if (isFirebaseConfigured && db) {
    for (let i = 0; i < attemptsToDelete.length; i += 400) {
      const batch = writeBatch(db);
      for (const attempt of attemptsToDelete.slice(i, i + 400)) {
        batch.delete(doc(db, 'attempts', attempt.id));
      }
      await batch.commit();
    }
    await cleanupFirestoreAttemptLocks(attemptsToDelete, clearAllLocks);
    clearLocalAttemptLocksForDeleted(attemptsToDelete, clearAllLocks);
    return attemptsToDelete.length;
  }

  const removeIds = new Set(attemptsToDelete.map((a) => a.id));
  const current = readDemoAttempts();
  writeDemoAttempts(current.filter((a) => !removeIds.has(a.id)));
  clearLocalAttemptLocksForDeleted(attemptsToDelete, clearAllLocks);
  return attemptsToDelete.length;
}

export async function deleteAttempt(
  attemptId: string,
  attemptMeta?: ExamAttempt
): Promise<void> {
  if (attemptMeta) {
    await deleteAttemptsBatch([attemptMeta], false);
    return;
  }

  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'attempts', attemptId));
    return;
  }

  const current = readDemoAttempts();
  writeDemoAttempts(current.filter((a) => a.id !== attemptId));
}

function readDemoFacultyAccounts(): FacultyAccount[] {
  try {
    const raw = localStorage.getItem(DEMO_FACULTY_DIR_KEY);
    return raw ? (JSON.parse(raw) as FacultyAccount[]) : [];
  } catch {
    return [];
  }
}

export function subscribeFacultyAccounts(
  callback: (accounts: FacultyAccount[]) => void,
  onError?: (error: Error) => void
): () => void {
  if (isFirebaseConfigured && db) {
    const q = query(collection(db, 'facultyAccounts'), orderBy('createdAt', 'desc'));
    return onSnapshot(
      q,
      (snapshot) => {
        const list: FacultyAccount[] = snapshot.docs.map((d) => ({
          ...(d.data() as Omit<FacultyAccount, 'id'>),
          id: d.id,
        }));
        callback(list);
      },
      (err) => {
        onError?.(err);
      }
    );
  }

  facultyListeners.add(callback);
  callback(readDemoFacultyAccounts());
  return () => {
    facultyListeners.delete(callback);
  };
}

export async function saveFacultyAccount(account: FacultyAccount): Promise<void> {
  const cleanAccount = stripUndefinedDeep(account);
  if (isFirebaseConfigured && db) {
    const { id, ...rest } = cleanAccount;
    await setDoc(doc(db, 'facultyAccounts', id), rest);
    return;
  }

  const current = readDemoFacultyAccounts();
  const updated = [cleanAccount, ...current.filter((a) => a.id !== cleanAccount.id)];
  localStorage.setItem(DEMO_FACULTY_DIR_KEY, JSON.stringify(updated));
  facultyListeners.forEach((cb) => cb(updated));
}

export async function deleteFacultyAccount(accountId: string): Promise<void> {
  if (isFirebaseConfigured && db) {
    await deleteDoc(doc(db, 'facultyAccounts', accountId));
    return;
  }

  const updated = readDemoFacultyAccounts().filter((a) => a.id !== accountId);
  localStorage.setItem(DEMO_FACULTY_DIR_KEY, JSON.stringify(updated));
  facultyListeners.forEach((cb) => cb(updated));
}

export function enrichAttemptsWithCounts(attempts: ExamAttempt[]): EnrichedAttempt[] {
  const chronological = [...attempts].sort((a, b) => a.submittedAt - b.submittedAt);

  const candidateTotalMap = new Map<string, number>();
  const examCandidateTotalMap = new Map<string, number>();

  for (const attempt of chronological) {
    const emailKey = attempt.candidateEmail.trim().toLowerCase();
    const subjectScope = attempt.subjectId || 'default';
    const examEmailKey = `${attempt.examId}::${subjectScope}::${emailKey}`;
    candidateTotalMap.set(emailKey, (candidateTotalMap.get(emailKey) ?? 0) + 1);
    examCandidateTotalMap.set(
      examEmailKey,
      (examCandidateTotalMap.get(examEmailKey) ?? 0) + 1
    );
  }

  const candidateRunning = new Map<string, number>();
  const examCandidateRunning = new Map<string, number>();
  const enrichedMap = new Map<string, EnrichedAttempt>();

  for (const attempt of chronological) {
    const emailKey = attempt.candidateEmail.trim().toLowerCase();
    const subjectScope = attempt.subjectId || 'default';
    const examEmailKey = `${attempt.examId}::${subjectScope}::${emailKey}`;

    const cNum = (candidateRunning.get(emailKey) ?? 0) + 1;
    candidateRunning.set(emailKey, cNum);

    const eNum = (examCandidateRunning.get(examEmailKey) ?? 0) + 1;
    examCandidateRunning.set(examEmailKey, eNum);

    enrichedMap.set(attempt.id, {
      ...attempt,
      attemptNumberForCandidate: cNum,
      totalAttemptsByCandidate: candidateTotalMap.get(emailKey) ?? cNum,
      attemptNumberForExam: eNum,
      totalAttemptsForExamByCandidate: examCandidateTotalMap.get(examEmailKey) ?? eNum,
    });
  }

  return attempts.map((a) => enrichedMap.get(a.id)!);
}
