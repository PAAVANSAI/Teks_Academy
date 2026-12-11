import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCheck,
  Layers,
  Loader2,
  RefreshCw,
  Shield,
  Timer,
  WifiOff,
} from 'lucide-react';
import { ACTIVE_SESSION_STORAGE_KEY } from './ExamLobbyPage';
import { QuestionCard } from '../components/QuestionCard';
import { QuestionTimerBar } from '../components/QuestionTimerBar';
import { ExamCompletionScreen } from '../components/ExamCompletionScreen';
import { useExamLockdown } from '../hooks/useExamLockdown';
import { fetchExamAndSubjectOnce, submitExamAttempt } from '../firebase/examService';
import {
  buildCandidatePaper,
  buildCandidatePaperForSubject,
  PaperItem,
} from '../utils/examPaper';
import { DEFAULT_STARTER_CODE, runTestCases } from '../utils/codeRunner';
import {
  buildDefaultColabCells,
  ColabNotebookCell,
  combineColabCells,
  MountedDatasetFile,
  resetColabKernel,
  runColabCell,
  runDataScienceTestCases,
  sanitizeDatasetFileName,
} from '../utils/dataScienceRunner';
import { formatDurationMMSS } from '../utils/formatters';
import {
  CodingLanguage,
  ExamAttempt,
  ExamDefinition,
  QuestionAnswerRecord,
  SubjectPaper,
  SubmissionStatus,
  TestCaseResult,
} from '../types/exam';

const CodingConsoleCard = lazy(() =>
  import('../components/CodingConsoleCard').then((m) => ({
    default: m.CodingConsoleCard,
  }))
);

const DataScienceColabCard = lazy(() =>
  import('../components/DataScienceColabCard').then((m) => ({
    default: m.DataScienceColabCard,
  }))
);

interface CandidateSessionState {
  examId: string;
  subjectId?: string;
  subjectName?: string;
  facultyName?: string;
  facultyEmail?: string;
  candidateName: string;
  candidateEmail: string;
  candidateMetadata?: Record<string, string>;
  startedAt: number;
}

export function ActiveExamPage() {
  const { examId } = useParams<{ examId: string }>();
  const location = useLocation();
  const navigate = useNavigate();

  const [session] = useState<CandidateSessionState | null>(() => {
    const navState = location.state as CandidateSessionState | null;
    if (navState?.candidateName && navState?.candidateEmail && navState?.examId) {
      return navState;
    }
    try {
      const raw = sessionStorage.getItem(ACTIVE_SESSION_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as CandidateSessionState;
      if (parsed.examId === examId) return parsed;
      return null;
    } catch {
      return null;
    }
  });

  const [exam, setExam] = useState<ExamDefinition | null>(null);
  const [subject, setSubject] = useState<SubjectPaper | null>(null);
  const [paperItems, setPaperItems] = useState<PaperItem[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);

  // Coding & Data Science Colab question state
  const [activeCodingLang, setActiveCodingLang] = useState<CodingLanguage>('python');
  const [codeValue, setCodeValue] = useState<string>('');
  const [dsCells, setDsCells] = useState<ColabNotebookCell[]>([]);
  const [dsMountedFiles, setDsMountedFiles] = useState<MountedDatasetFile[]>([]);
  const [codingResults, setCodingResults] = useState<TestCaseResult[] | null>(null);
  const [gradingCode, setGradingCode] = useState(false);

  const [timeLeft, setTimeLeft] = useState<number>(60);
  const [sectionTimeLeft, setSectionTimeLeft] = useState<number | null>(null);
  const [sectionBanner, setSectionBanner] = useState<string | null>(null);
  const [completedAttempt, setCompletedAttempt] = useState<ExamAttempt | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [pendingRetryPayload, setPendingRetryPayload] = useState<Omit<
    ExamAttempt,
    'id'
  > | null>(null);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  // Refs prevent stale closures inside timer intervals and DOM lockdown listeners
  const examRef = useRef<ExamDefinition | null>(null);
  const paperRef = useRef<PaperItem[]>([]);
  const currentIndexRef = useRef(0);
  const selectedIndexRef = useRef<number | null>(null);
  const activeCodingLangRef = useRef<CodingLanguage>('python');
  const codeDraftsRef = useRef<Record<CodingLanguage, string>>({
    python: DEFAULT_STARTER_CODE.python,
    java: DEFAULT_STARTER_CODE.java,
  });
  const codeValueRef = useRef<string>('');
  const dsCellsRef = useRef<ColabNotebookCell[]>([]);
  const dsMountedFilesRef = useRef<MountedDatasetFile[]>([]);
  const codingResultsRef = useRef<TestCaseResult[] | null>(null);
  const questionDeadlineRef = useRef<number>(Date.now() + 60_000);
  const sectionDeadlineRef = useRef<number | null>(null);
  const timeLeftRef = useRef<number>(60);
  const sectionTimeLeftRef = useRef<number | null>(null);
  const answersRef = useRef<QuestionAnswerRecord[]>([]);
  const examStartRef = useRef<number>(session?.startedAt ?? Date.now());
  const questionStartRef = useRef<number>(Date.now());
  const hasSubmittedRef = useRef(false);

  examRef.current = exam;
  paperRef.current = paperItems;
  currentIndexRef.current = currentIndex;
  selectedIndexRef.current = selectedIndex;
  activeCodingLangRef.current = activeCodingLang;
  codeValueRef.current = codeValue;
  dsCellsRef.current = dsCells;
  dsMountedFilesRef.current = dsMountedFiles;
  codingResultsRef.current = codingResults;

  useEffect(() => {
    if (!session) {
      navigate(examId ? `/exam/${examId}` : '/', { replace: true });
    }
  }, [session, examId, navigate]);

  const showSectionToast = useCallback((sectionTitle: string) => {
    setSectionBanner(sectionTitle);
    window.setTimeout(() => {
      setSectionBanner((prev) => (prev === sectionTitle ? null : prev));
    }, 2800);
  }, []);

  const getInitialLanguageForQuestion = useCallback(
    (item: PaperItem): CodingLanguage => {
      if (item.question.language === 'java') return 'java';
      if (item.question.language === 'python') return 'python';
      return item.question.defaultLanguage === 'java' ? 'java' : 'python';
    },
    []
  );

  const initQuestionState = useCallback(
    (item: PaperItem) => {
      if (item.question.type === 'coding') {
        const lang = getInitialLanguageForQuestion(item);
        const customStarter = item.question.starterCode?.trim()
          ? item.question.starterCode
          : null;

        const drafts: Record<CodingLanguage, string> = {
          python:
            lang === 'python' && customStarter
              ? customStarter
              : DEFAULT_STARTER_CODE.python,
          java:
            lang === 'java' && customStarter
              ? customStarter
              : DEFAULT_STARTER_CODE.java,
        };

        codeDraftsRef.current = drafts;
        setActiveCodingLang(lang);
        activeCodingLangRef.current = lang;
        setCodeValue(drafts[lang]);
        codeValueRef.current = drafts[lang];
        setCodingResults(null);
        codingResultsRef.current = null;
      } else if (item.question.type === 'datascience') {
        const starterCells = buildDefaultColabCells(
          item.question.datasetFileName,
          item.question.starterCode
        );
        const initialFiles: MountedDatasetFile[] =
          !item.question.datasetRequireManualLoad && item.question.datasetContent?.trim()
            ? [
                {
                  fileName: sanitizeDatasetFileName(item.question.datasetFileName),
                  content: item.question.datasetContent,
                },
              ]
            : [];
        setDsCells(starterCells);
        dsCellsRef.current = starterCells;
        setDsMountedFiles(initialFiles);
        dsMountedFilesRef.current = initialFiles;
        setCodingResults(null);
        codingResultsRef.current = null;
      } else {
        setSelectedIndex(null);
        selectedIndexRef.current = null;
      }
    },
    [getInitialLanguageForQuestion]
  );

  const handleCodingLanguageChange = useCallback((nextLang: CodingLanguage) => {
    const prevLang = activeCodingLangRef.current;
    codeDraftsRef.current[prevLang] = codeValueRef.current;
    const nextCode = codeDraftsRef.current[nextLang] ?? DEFAULT_STARTER_CODE[nextLang];
    setActiveCodingLang(nextLang);
    activeCodingLangRef.current = nextLang;
    setCodeValue(nextCode);
    codeValueRef.current = nextCode;
    setCodingResults(null);
    codingResultsRef.current = null;
  }, []);

  const handleResetCodingQuestion = useCallback(
    (item: PaperItem) => {
      const lang = activeCodingLangRef.current;
      const defaultForQuestion = getInitialLanguageForQuestion(item);
      const resetCode =
        lang === defaultForQuestion && item.question.starterCode?.trim()
          ? item.question.starterCode
          : DEFAULT_STARTER_CODE[lang];
      codeDraftsRef.current[lang] = resetCode;
      setCodeValue(resetCode);
      codeValueRef.current = resetCode;
      setCodingResults(null);
      codingResultsRef.current = null;
    },
    [getInitialLanguageForQuestion]
  );

  useEffect(() => {
    if (!examId) return;
    let cancelled = false;

    void (async () => {
      try {
        const { exam: foundExam, subject: foundSubject } =
          await fetchExamAndSubjectOnce(examId, session?.subjectId);
        if (cancelled) return;

        if (!foundExam) {
          setLoadError('This assessment could not be found or is no longer available.');
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
          return;
        }

        if (session?.subjectId && !foundSubject) {
          setLoadError('The selected subject paper could not be loaded.');
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
          return;
        }

        const resolvedPaper = foundSubject
          ? buildCandidatePaperForSubject(foundSubject)
          : buildCandidatePaper(foundExam);

        if (resolvedPaper.length === 0) {
          setLoadError('This subject paper has no configured questions to serve.');
          if (document.fullscreenElement) {
            document.exitFullscreen().catch(() => {});
          }
          return;
        }

        const firstQTime = resolvedPaper[0].question.timeLimitSeconds;
        const firstSecTime = resolvedPaper[0].section.sectionTimeLimitSeconds;
        const now = Date.now();

        setExam(foundExam);
        setSubject(foundSubject);
        setPaperItems(resolvedPaper);
        paperRef.current = resolvedPaper;
        initQuestionState(resolvedPaper[0]);
        timeLeftRef.current = firstQTime;
        sectionTimeLeftRef.current = firstSecTime;
        questionDeadlineRef.current = now + firstQTime * 1000;
        sectionDeadlineRef.current =
          firstSecTime !== null ? now + firstSecTime * 1000 : null;
        setTimeLeft(firstQTime);
        setSectionTimeLeft(firstSecTime);
        questionStartRef.current = now;
      } catch (err) {
        if (!cancelled) {
          setLoadError(
            err instanceof Error ? err.message : 'Unable to load assessment.'
          );
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [examId, session?.subjectId, initQuestionState]);

  const buildRecordForItem = useCallback(
    (
      item: PaperItem,
      chosen: number | null,
      timedOut: boolean,
      elapsedOverride?: number,
      codingOverride?: {
        language?: CodingLanguage;
        code: string;
        results: TestCaseResult[];
        dsCells?: ColabNotebookCell[];
      }
    ): QuestionAnswerRecord => {
      const q = item.question;
      const elapsed =
        elapsedOverride !== undefined
          ? elapsedOverride
          : Math.min(
              q.timeLimitSeconds,
              Math.max(1, Math.round((Date.now() - questionStartRef.current) / 1000))
            );

      if (q.type === 'datascience') {
        const cells = codingOverride?.dsCells ?? [];
        const results = codingOverride?.results ?? [];
        const totalTests = q.testCases?.length ?? 0;
        const passedTests = results.filter((r) => r.passed).length;
        const hasExecuted = cells.some((c) => Boolean(c.result));
        const hasErrors = cells.some((c) => Boolean(c.result && c.result.exitCode !== 0));
        const combinedCode = codingOverride?.code ?? '';

        const collectedOutputs: string[] = [];
        const collectedCharts: string[] = [];
        let chartBytes = 0;

        cells.forEach((cell, cIdx) => {
          const r = cell.result;
          if (!r) return;
          const parts: string[] = [];
          if (r.stdout.trim()) parts.push(r.stdout.trim());
          if (r.dataframe) {
            parts.push(
              `[DataFrame: ${r.dataframe.totalRows} rows x ${r.dataframe.totalCols} cols]`
            );
          } else if (r.resultText.trim()) {
            parts.push(r.resultText.trim());
          }
          if (r.stderr.trim()) parts.push(`Error: ${r.stderr.trim()}`);
          if (parts.length > 0) {
            collectedOutputs.push(`--- Cell [${cIdx + 1}] ---\n${parts.join('\n')}`);
          }
          for (const chart of r.charts) {
            if (collectedCharts.length >= 3) break;
            if (chartBytes + chart.length > 220_000) break;
            collectedCharts.push(chart);
            chartBytes += chart.length;
          }
        });

        const isCorrect =
          totalTests > 0
            ? passedTests === totalTests
            : hasExecuted && !hasErrors && combinedCode.trim().length > 0;

        return {
          questionId: q.id,
          questionType: 'datascience',
          sectionId: item.section.id,
          sectionTitle: item.section.title,
          questionText: q.question,
          options: [],
          selectedIndex: null,
          correctIndex: 0,
          codingLanguage: 'python',
          submittedCode: combinedCode,
          ...(q.solutionCode ? { solutionCode: q.solutionCode } : {}),
          ...(q.datasetFileName
            ? { datasetFileName: sanitizeDatasetFileName(q.datasetFileName) }
            : {}),
          ...(collectedOutputs.length > 0
            ? { dsOutputText: collectedOutputs.join('\n\n').slice(0, 6000) }
            : {}),
          ...(collectedCharts.length > 0 ? { dsCharts: collectedCharts } : {}),
          passedTests,
          totalTests,
          testResults: results,
          isCorrect,
          timeSpentSeconds:
            timedOut && elapsedOverride === undefined ? q.timeLimitSeconds : elapsed,
          timeLimitSeconds: q.timeLimitSeconds,
          timedOut,
        };
      }

      if (q.type === 'coding') {
        const lang: CodingLanguage = codingOverride?.language ?? activeCodingLangRef.current;
        const results = codingOverride?.results ?? [];
        const totalTests = q.testCases?.length ?? 0;
        const passedTests = results.filter((r) => r.passed).length;
        const allPassed = totalTests > 0 && passedTests === totalTests;

        return {
          questionId: q.id,
          questionType: 'coding',
          sectionId: item.section.id,
          sectionTitle: item.section.title,
          questionText: q.question,
          options: [],
          selectedIndex: null,
          correctIndex: 0,
          codingLanguage: lang,
          submittedCode: codingOverride?.code ?? '',
          ...(q.solutionCode ? { solutionCode: q.solutionCode } : {}),
          passedTests,
          totalTests,
          testResults: results,
          isCorrect: allPassed,
          timeSpentSeconds:
            timedOut && elapsedOverride === undefined ? q.timeLimitSeconds : elapsed,
          timeLimitSeconds: q.timeLimitSeconds,
          timedOut,
        };
      }

      return {
        questionId: q.id,
        questionType: 'mcq',
        sectionId: item.section.id,
        sectionTitle: item.section.title,
        questionText: q.question,
        options: q.options,
        selectedIndex: chosen,
        correctIndex: q.correctIndex,
        isCorrect: chosen !== null && chosen === q.correctIndex,
        timeSpentSeconds:
          timedOut && elapsedOverride === undefined ? q.timeLimitSeconds : elapsed,
        timeLimitSeconds: q.timeLimitSeconds,
        timedOut,
      };
    },
    []
  );

  const persistAttempt = useCallback(async (payload: Omit<ExamAttempt, 'id'>) => {
    setSubmitting(true);
    setSubmitError(null);
    try {
      const saved = await submitExamAttempt(payload);
      setPendingRetryPayload(null);
      setCompletedAttempt(saved);
    } catch (err) {
      setPendingRetryPayload(payload);
      setSubmitError(
        err instanceof Error
          ? err.message
          : 'Temporary connection issue while submitting. Your answers are safely saved locally—click Retry Submission.'
      );
    } finally {
      setSubmitting(false);
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    }
  }, []);

  const finalizeExam = useCallback(
    async (status: SubmissionStatus, violationReason: string | null) => {
      if (hasSubmittedRef.current || !examRef.current || !session) return;
      hasSubmittedRef.current = true;

      const activeExam = examRef.current;
      const paper = paperRef.current;
      const finalAnswers = [...answersRef.current];

      if (
        finalAnswers.length <= currentIndexRef.current &&
        paper[currentIndexRef.current]
      ) {
        const curItem = paper[currentIndexRef.current];
        if (curItem.question.type === 'datascience') {
          let results = codingResultsRef.current ?? [];
          const cells = dsCellsRef.current;
          const combined = combineColabCells(cells);
          if (status === 'Completed' && (curItem.question.testCases?.length ?? 0) > 0) {
            try {
              results = await runDataScienceTestCases(
                combined,
                curItem.question.testCases ?? [],
                dsMountedFilesRef.current
              );
            } catch {
              // keep cached results
            }
          }
          finalAnswers.push(
            buildRecordForItem(curItem, null, false, undefined, {
              language: 'python',
              code: combined,
              results,
              dsCells: cells,
            })
          );
        } else if (curItem.question.type === 'coding') {
          let results = codingResultsRef.current ?? [];
          const lang = activeCodingLangRef.current;
          // On clean finish or timeout, run full grading if not already graded
          if (status === 'Completed' && (curItem.question.testCases?.length ?? 0) > 0) {
            try {
              results = await runTestCases(
                lang,
                codeValueRef.current,
                curItem.question.testCases ?? []
              );
            } catch {
              // keep cached results
            }
          }
          finalAnswers.push(
            buildRecordForItem(curItem, null, false, undefined, {
              language: lang,
              code: codeValueRef.current,
              results,
            })
          );
        } else {
          finalAnswers.push(
            buildRecordForItem(curItem, selectedIndexRef.current, false)
          );
        }
      }

      for (let i = finalAnswers.length; i < paper.length; i++) {
        finalAnswers.push(buildRecordForItem(paper[i], null, false, 0));
      }

      const score = finalAnswers.filter((a) => a.isCorrect).length;
      const totalQuestions = paper.length;
      const percentage = Math.round((score / Math.max(1, totalQuestions)) * 100);
      const totalTimeSeconds = Math.max(
        1,
        Math.round((Date.now() - examStartRef.current) / 1000)
      );

      sessionStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);

      const resolvedSubjectId = subject?.id ?? session.subjectId;
      const resolvedSubjectName = subject?.subjectName ?? session.subjectName;
      const resolvedFacultyName = subject?.facultyName ?? session.facultyName;
      const resolvedFacultyEmail = subject?.facultyEmail ?? session.facultyEmail;

      await persistAttempt({
        examId: activeExam.id,
        examTitle: activeExam.title,
        ...(resolvedSubjectId ? { subjectId: resolvedSubjectId } : {}),
        ...(resolvedSubjectName ? { subjectName: resolvedSubjectName } : {}),
        ...(resolvedFacultyName ? { facultyName: resolvedFacultyName } : {}),
        ...(resolvedFacultyEmail ? { facultyEmail: resolvedFacultyEmail } : {}),
        candidateName: session.candidateName,
        candidateEmail: session.candidateEmail,
        candidateMetadata: session.candidateMetadata ?? {},
        score,
        totalQuestions,
        percentage,
        totalTimeSeconds,
        status,
        violationReason,
        submittedAt: Date.now(),
        answers: finalAnswers,
      });
    },
    [buildRecordForItem, persistAttempt, session, subject]
  );

  const handleAdvanceQuestion = useCallback(
    async (timedOut: boolean) => {
      const paper = paperRef.current;
      if (!paper.length || hasSubmittedRef.current || gradingCode) return;

      const idx = currentIndexRef.current;
      const currentItem = paper[idx];
      if (!currentItem) return;

      let record: QuestionAnswerRecord;
      if (currentItem.question.type === 'datascience') {
        const allTests = currentItem.question.testCases ?? [];
        let cells = dsCellsRef.current;
        const combined = combineColabCells(cells);
        let results = codingResultsRef.current ?? [];

        if (!timedOut) {
          setGradingCode(true);
          try {
            if (!cells.some((c) => Boolean(c.result)) && combined.trim()) {
              await resetColabKernel(dsMountedFilesRef.current);
              const executedCells: ColabNotebookCell[] = [];
              for (const cell of cells) {
                const res = await runColabCell(
                  cell.code,
                  dsMountedFilesRef.current
                );
                executedCells.push({ ...cell, result: res });
                if (res.exitCode !== 0) break;
              }
              if (executedCells.length < cells.length) {
                executedCells.push(...cells.slice(executedCells.length));
              }
              cells = executedCells;
              dsCellsRef.current = executedCells;
            }

            if (allTests.length > 0) {
              results = await runDataScienceTestCases(
                combined,
                allTests,
                dsMountedFilesRef.current
              );
            }
          } catch {
            // preserve existing cells/results if runtime fails
          } finally {
            setGradingCode(false);
          }
        }

        record = buildRecordForItem(currentItem, null, timedOut, undefined, {
          language: 'python',
          code: combined,
          results,
          dsCells: cells,
        });
      } else if (currentItem.question.type === 'coding') {
        const lang = activeCodingLangRef.current;
        const allTests = currentItem.question.testCases ?? [];
        let results = codingResultsRef.current ?? [];

        if (allTests.length > 0 && !timedOut) {
          setGradingCode(true);
          try {
            const cachedById = new Map(
              (codingResultsRef.current ?? []).map((r) => [r.testCaseId, r])
            );
            const missingTests = allTests.filter((tc) => !cachedById.has(tc.id));
            if (missingTests.length === 0 && (codingResultsRef.current?.length ?? 0) > 0) {
              results = codingResultsRef.current!;
            } else if (missingTests.length < allTests.length && cachedById.size > 0) {
              const newlyRun = await runTestCases(lang, codeValueRef.current, missingTests);
              const newMap = new Map(newlyRun.map((r) => [r.testCaseId, r]));
              results = allTests.map(
                (tc) => cachedById.get(tc.id) ?? newMap.get(tc.id)!
              );
            } else {
              results = await runTestCases(lang, codeValueRef.current, allTests);
            }
          } finally {
            setGradingCode(false);
          }
        }
        record = buildRecordForItem(currentItem, null, timedOut, undefined, {
          language: lang,
          code: codeValueRef.current,
          results,
        });
      } else {
        record = buildRecordForItem(
          currentItem,
          selectedIndexRef.current,
          timedOut
        );
      }

      if (hasSubmittedRef.current) return;
      answersRef.current = [...answersRef.current, record];

      const nextIndex = idx + 1;
      if (nextIndex >= paper.length) {
        void finalizeExam('Completed', null);
        return;
      }

      const nextItem = paper[nextIndex];
      const enteringNewSection = nextItem.section.id !== currentItem.section.id;
      const now = Date.now();
      const nextQTime = nextItem.question.timeLimitSeconds;

      initQuestionState(nextItem);
      setCurrentIndex(nextIndex);
      currentIndexRef.current = nextIndex;
      timeLeftRef.current = nextQTime;
      questionDeadlineRef.current = now + nextQTime * 1000;
      setTimeLeft(nextQTime);

      if (enteringNewSection) {
        const nextSecTime = nextItem.section.sectionTimeLimitSeconds;
        sectionTimeLeftRef.current = nextSecTime;
        sectionDeadlineRef.current =
          nextSecTime !== null ? now + nextSecTime * 1000 : null;
        setSectionTimeLeft(nextSecTime);
        showSectionToast(nextItem.section.title);
      }
      questionStartRef.current = now;
    },
    [buildRecordForItem, finalizeExam, gradingCode, initQuestionState, showSectionToast]
  );

  const handleSectionTimeout = useCallback(() => {
    const paper = paperRef.current;
    if (!paper.length || hasSubmittedRef.current) return;

    const idx = currentIndexRef.current;
    const currentItem = paper[idx];
    if (!currentItem) return;

    const activeSectionId = currentItem.section.id;
    const newRecords: QuestionAnswerRecord[] = [
      currentItem.question.type === 'datascience'
        ? buildRecordForItem(currentItem, null, true, undefined, {
            language: 'python',
            code: combineColabCells(dsCellsRef.current),
            results: codingResultsRef.current ?? [],
            dsCells: dsCellsRef.current,
          })
        : currentItem.question.type === 'coding'
          ? buildRecordForItem(currentItem, null, true, undefined, {
              language: activeCodingLangRef.current,
              code: codeValueRef.current,
              results: codingResultsRef.current ?? [],
            })
          : buildRecordForItem(currentItem, selectedIndexRef.current, true),
    ];

    let nextSectionFirstIdx = -1;
    for (let i = idx + 1; i < paper.length; i++) {
      if (paper[i].section.id === activeSectionId) {
        newRecords.push(buildRecordForItem(paper[i], null, true, 0));
      } else {
        nextSectionFirstIdx = i;
        break;
      }
    }

    answersRef.current = [...answersRef.current, ...newRecords];

    if (nextSectionFirstIdx === -1) {
      void finalizeExam('Completed', null);
      return;
    }

    const nextItem = paper[nextSectionFirstIdx];
    const now = Date.now();
    const nextQTime = nextItem.question.timeLimitSeconds;
    const nextSecTime = nextItem.section.sectionTimeLimitSeconds;

    initQuestionState(nextItem);
    setCurrentIndex(nextSectionFirstIdx);
    currentIndexRef.current = nextSectionFirstIdx;
    timeLeftRef.current = nextQTime;
    sectionTimeLeftRef.current = nextSecTime;
    questionDeadlineRef.current = now + nextQTime * 1000;
    sectionDeadlineRef.current =
      nextSecTime !== null ? now + nextSecTime * 1000 : null;
    setTimeLeft(nextQTime);
    setSectionTimeLeft(nextSecTime);
    questionStartRef.current = now;
    showSectionToast(nextItem.section.title);
  }, [buildRecordForItem, finalizeExam, initQuestionState, showSectionToast]);

  const handleViolation = useCallback(
    (reason: string) => {
      void finalizeExam('Auto-Terminated', reason);
    },
    [finalizeExam]
  );

  const isLockdownActive = Boolean(
    exam &&
      paperItems.length > 0 &&
      session &&
      !completedAttempt &&
      !submitting &&
      !pendingRetryPayload
  );

  useExamLockdown({
    isActive: isLockdownActive,
    onViolation: handleViolation,
  });

  const advanceRef = useRef(handleAdvanceQuestion);
  advanceRef.current = handleAdvanceQuestion;
  const sectionTimeoutRef = useRef(handleSectionTimeout);
  sectionTimeoutRef.current = handleSectionTimeout;

  const currentItem = paperItems[currentIndex];
  const activeSectionId = currentItem?.section.id ?? '';
  const hasSectionTimer = currentItem?.section.sectionTimeLimitSeconds !== null;
  const isDataScienceQuestion = currentItem?.question.type === 'datascience';
  const isCodingQuestion = currentItem?.question.type === 'coding';
  const isWideWorkspace = isCodingQuestion || isDataScienceQuestion;

  useEffect(() => {
    if (
      !exam ||
      !paperItems.length ||
      completedAttempt ||
      submitting ||
      gradingCode ||
      pendingRetryPayload
    ) {
      return;
    }

    const timer = window.setInterval(() => {
      if (hasSubmittedRef.current) return;
      const now = Date.now();

      if (hasSectionTimer && sectionDeadlineRef.current !== null) {
        const remainingSec = Math.max(
          0,
          Math.ceil((sectionDeadlineRef.current - now) / 1000)
        );
        if (remainingSec !== sectionTimeLeftRef.current) {
          sectionTimeLeftRef.current = remainingSec;
          setSectionTimeLeft(remainingSec);
        }
        if (remainingSec <= 0) {
          sectionTimeoutRef.current();
          return;
        }
      }

      const remainingQ = Math.max(
        0,
        Math.ceil((questionDeadlineRef.current - now) / 1000)
      );
      if (remainingQ !== timeLeftRef.current) {
        timeLeftRef.current = remainingQ;
        setTimeLeft(remainingQ);
      }
      if (remainingQ <= 0) {
        void advanceRef.current(true);
      }
    }, 250);

    return () => window.clearInterval(timer);
  }, [
    currentIndex,
    activeSectionId,
    hasSectionTimer,
    exam,
    paperItems.length,
    completedAttempt,
    submitting,
    gradingCode,
    pendingRetryPayload,
  ]);

  // MCQ keyboard selection shortcuts (disabled for coding & Data Science Colab questions)
  useEffect(() => {
    if (!isLockdownActive || !currentItem || isWideWorkspace) {
      return;
    }

    const handleKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const key = e.key.toLowerCase();
      const optionCount = currentItem.question.options.length;

      const map: Record<string, number> = {
        '1': 0,
        a: 0,
        '2': 1,
        b: 1,
        '3': 2,
        c: 2,
        '4': 3,
        d: 3,
      };
      if (key in map && map[key] < optionCount) {
        const idx = map[key];
        setSelectedIndex(idx);
        selectedIndexRef.current = idx;
        return;
      }

      if (key === 'enter') {
        e.preventDefault();
        void advanceRef.current(false);
      }
    };

    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isLockdownActive, currentItem]);

  if (loadError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <p className="text-base font-bold text-slate-900">Unable to Start Assessment</p>
          <p className="mt-2 text-xs text-slate-600">{loadError}</p>
          <button
            type="button"
            onClick={() => navigate('/', { replace: true })}
            className="mt-5 rounded-xl bg-slate-900 px-5 py-2.5 text-xs font-semibold text-white hover:bg-slate-800"
          >
            Return to Lobby
          </button>
        </div>
      </div>
    );
  }

  if (pendingRetryPayload) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
        <div className="w-full max-w-md rounded-2xl border border-amber-200 bg-white p-6 text-center shadow-md">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100 text-amber-700">
            <WifiOff className="h-6 w-6" />
          </div>
          <h2 className="text-lg font-bold text-slate-900">
            Connection Interrupted During Submission
          </h2>
          <p className="mt-2 text-xs leading-relaxed text-slate-600">
            {submitError ||
              'Your responses and score are preserved safely in this browser. Click below to retry uploading to the server.'}
          </p>
          <button
            type="button"
            disabled={submitting}
            onClick={() => void persistAttempt(pendingRetryPayload)}
            className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
          >
            <RefreshCw className={`h-4 w-4 ${submitting ? 'animate-spin' : ''}`} />
            {submitting ? 'Retrying...' : 'Retry Submission'}
          </button>
        </div>
      </div>
    );
  }

  if (!session || !exam || paperItems.length === 0 || !currentItem) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 text-sm text-slate-500">
        Initializing secure exam environment...
      </div>
    );
  }

  if (completedAttempt) {
    return (
      <ExamCompletionScreen
        attempt={completedAttempt}
        onReturnToLobby={() => navigate('/', { replace: true })}
      />
    );
  }

  const isLastQuestion = currentIndex === paperItems.length - 1;
  const overallProgressRatio = (currentIndex + 1) / paperItems.length;
  const isSectionWarning = sectionTimeLeft !== null && sectionTimeLeft < 20;

  return (
    <div className="exam-locked flex min-h-screen flex-col bg-gradient-to-b from-slate-50 to-slate-100/70">
      {/* Distraction-free Exam Top Bar */}
      <header className="border-b border-slate-200 bg-white/95 backdrop-blur-sm">
        <div
          className={`mx-auto flex flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6 ${
            isWideWorkspace ? 'max-w-7xl' : 'max-w-4xl'
          }`}
        >
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[11px] font-semibold text-white">
                <Shield className="h-3 w-3" />
                Lockdown Active
              </span>
              <span className="font-mono text-xs font-semibold text-slate-600">
                Question {currentIndex + 1} of {paperItems.length}
              </span>
              {sectionTimeLeft !== null && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold ${
                    isSectionWarning
                      ? 'animate-pulse bg-rose-100 text-rose-700 ring-1 ring-rose-300'
                      : 'bg-slate-100 text-slate-800'
                  }`}
                >
                  <Timer className="h-3 w-3" />
                  Section Time: {formatDurationMMSS(sectionTimeLeft)}
                </span>
              )}
            </div>

            <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg">
              {exam.title}
              {(subject?.subjectName ?? session.subjectName) && (
                <span className="ml-2 font-medium text-slate-500">
                  — {subject?.subjectName ?? session.subjectName}
                </span>
              )}
            </h1>

            <div className="flex items-center gap-1.5 text-xs text-slate-500">
              <Layers className="h-3.5 w-3.5 text-slate-400" />
              <span className="font-semibold text-slate-700">
                {currentItem.section.title}
              </span>
              <span>
                ({currentItem.questionIndexInSection + 1} of{' '}
                {currentItem.sectionTotalQuestions} in section)
              </span>
            </div>
          </div>

          <div className="w-full sm:w-64">
            <QuestionTimerBar
              timeLeft={timeLeft}
              totalTime={currentItem.question.timeLimitSeconds}
            />
          </div>
        </div>

        <div className="h-1 w-full overflow-hidden bg-slate-100">
          <motion.div
            className="h-full w-full origin-left bg-slate-900"
            initial={false}
            animate={{ scaleX: overallProgressRatio }}
            transition={{ duration: 0.3, ease: 'easeOut' }}
          />
        </div>
      </header>

      <AnimatePresence>
        {sectionBanner && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="mx-auto mt-4 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-4 py-1.5 text-xs font-semibold text-slate-800 shadow-sm"
          >
            <Layers className="h-3.5 w-3.5 text-slate-900" />
            Now Entering: {sectionBanner}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Stage (Expands cleanly for Split-Screen Coding IDE & Colab Notebook) */}
      <main
        className={`mx-auto flex w-full flex-1 flex-col justify-center px-4 py-6 sm:px-6 ${
          isWideWorkspace ? 'max-w-7xl' : 'max-w-3xl'
        }`}
      >
        <AnimatePresence mode="wait">
          {isDataScienceQuestion ? (
            <Suspense
              key={`suspense-ds-${currentItem.question.id}`}
              fallback={
                <div className="flex h-80 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
                  Loading Google Colab Data Science environment...
                </div>
              }
            >
              <DataScienceColabCard
                key={currentItem.question.id}
                question={currentItem.question}
                questionNumber={currentIndex + 1}
                cells={dsCells}
                onCellsChange={(nextCells) => {
                  setDsCells(nextCells);
                  dsCellsRef.current = nextCells;
                }}
                mountedFiles={dsMountedFiles}
                onMountedFilesChange={(nextFiles) => {
                  setDsMountedFiles(nextFiles);
                  dsMountedFilesRef.current = nextFiles;
                }}
                onResetNotebook={() => {
                  const fresh = buildDefaultColabCells(
                    currentItem.question.datasetFileName,
                    currentItem.question.starterCode
                  );
                  setDsCells(fresh);
                  dsCellsRef.current = fresh;
                  setCodingResults(null);
                  codingResultsRef.current = null;
                }}
                testResults={codingResults}
                onTestResultsChange={(res) => {
                  setCodingResults(res);
                  codingResultsRef.current = res;
                }}
              />
            </Suspense>
          ) : isCodingQuestion ? (
            <Suspense
              key={`suspense-${currentItem.question.id}`}
              fallback={
                <div className="flex h-80 items-center justify-center rounded-2xl border border-slate-200 bg-white text-sm text-slate-500">
                  Loading live coding IDE...
                </div>
              }
            >
              <CodingConsoleCard
                key={currentItem.question.id}
                question={currentItem.question}
                questionNumber={currentIndex + 1}
                language={activeCodingLang}
                canSwitchLanguage={
                  currentItem.question.language === 'both' ||
                  !currentItem.question.language
                }
                onLanguageChange={handleCodingLanguageChange}
                code={codeValue}
                onCodeChange={(val) => {
                  setCodeValue(val);
                  codeValueRef.current = val;
                  codeDraftsRef.current[activeCodingLangRef.current] = val;
                }}
                onResetCode={() => handleResetCodingQuestion(currentItem)}
                testResults={codingResults}
                onTestResultsChange={(res) => {
                  setCodingResults(res);
                  codingResultsRef.current = res;
                }}
              />
            </Suspense>
          ) : (
            <QuestionCard
              key={currentItem.question.id}
              question={currentItem.question}
              questionNumber={currentIndex + 1}
              selectedIndex={selectedIndex}
              onSelect={(idx) => {
                setSelectedIndex(idx);
                selectedIndexRef.current = idx;
              }}
            />
          )}
        </AnimatePresence>

        {/* Action Footer (Forward-only navigation) */}
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
          <p className="text-xs text-slate-500">
            Candidate: <strong className="text-slate-700">{session.candidateName}</strong> •{' '}
            {isWideWorkspace ? (
              'Run & verify your cells before submitting • Forward-only navigation'
            ) : (
              <>
                Keys{' '}
                <kbd className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px]">
                  A–D
                </kbd>{' '}
                to select,{' '}
                <kbd className="rounded bg-slate-200/70 px-1.5 py-0.5 font-mono text-[10px]">
                  Enter
                </kbd>{' '}
                to advance
              </>
            )}
          </p>

          <motion.button
            type="button"
            whileTap={{ scale: 0.985 }}
            disabled={submitting || gradingCode}
            onClick={() => void handleAdvanceQuestion(false)}
            className="inline-flex items-center gap-2 rounded-xl bg-slate-900 px-6 py-3 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-slate-800 disabled:opacity-50"
          >
            {gradingCode ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Grading Test Cases...</span>
              </>
            ) : isLastQuestion ? (
              <>
                <CheckCheck className="h-4 w-4" />
                <span>{submitting ? 'Submitting...' : 'Submit Exam'}</span>
              </>
            ) : (
              <>
                <span>
                  {isDataScienceQuestion
                    ? 'Submit Notebook & Next Question'
                    : isCodingQuestion
                      ? 'Submit Code & Next Question'
                      : 'Lock & Next Question'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </>
            )}
          </motion.button>
        </div>
      </main>
    </div>
  );
}
