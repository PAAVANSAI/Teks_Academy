import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ShieldAlert,
  Maximize2,
  Clock,
  FileText,
  ArrowRight,
  CheckCircle2,
  Lock,
  EyeOff,
  Ban,
  Layers,
  RefreshCw,
  CalendarClock,
  ShieldCheck,
  BookOpen,
  GraduationCap,
  Code2,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import {
  fetchActiveLobbyDataOnce,
  getStudentAttemptCount,
  recordStudentAttemptStarted,
} from '../firebase/examService';
import { ExamDefinition, SubjectPaper } from '../types/exam';
import {
  getEffectiveQuestionCount,
  getEffectiveSubjectQuestionCount,
  normalizeExamDefinition,
  normalizeSubjectPaper,
} from '../utils/examPaper';
import { formatCountdown, formatDurationMMSS } from '../utils/formatters';

export const ACTIVE_SESSION_STORAGE_KEY = 'cloudassess_active_session';

export function ExamLobbyPage() {
  const { examId: routeExamId, subjectId: routeSubjectId } = useParams<{
    examId?: string;
    subjectId?: string;
  }>();
  const navigate = useNavigate();

  const [exams, setExams] = useState<ExamDefinition[]>([]);
  const [subjects, setSubjects] = useState<SubjectPaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>('');

  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [rulesAccepted, setRulesAccepted] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  const loadLobby = useCallback(
    async (forceRefresh = false) => {
      try {
        if (forceRefresh) setRefreshing(true);
        const { exams: activeExams, subjects: activeSubjects } =
          await fetchActiveLobbyDataOnce(forceRefresh);

        setExams(activeExams);
        setSubjects(activeSubjects);

        const nextExamId =
          routeExamId && activeExams.some((e) => e.id === routeExamId)
            ? routeExamId
            : activeExams[0]?.id ?? '';

        setSelectedExamId((prev) =>
          prev && activeExams.some((e) => e.id === prev) ? prev : nextExamId
        );

        const effectiveExamId =
          selectedExamId && activeExams.some((e) => e.id === selectedExamId)
            ? selectedExamId
            : nextExamId;

        const matchingSubjects = activeSubjects.filter(
          (s) => s.examId === effectiveExamId
        );
        if (routeSubjectId && matchingSubjects.some((s) => s.id === routeSubjectId)) {
          setSelectedSubjectId(routeSubjectId);
        } else if (matchingSubjects.length > 0) {
          setSelectedSubjectId((prev) =>
            prev && matchingSubjects.some((s) => s.id === prev)
              ? prev
              : matchingSubjects[0].id
          );
        } else {
          setSelectedSubjectId('');
        }

        setError(null);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unable to load assessments.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [routeExamId, routeSubjectId, selectedExamId]
  );

  useEffect(() => {
    void loadLobby(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeExamId, routeSubjectId]);

  // Update selectedSubjectId automatically when switching exams
  const subjectsForExam = useMemo(
    () => subjects.filter((s) => s.examId === selectedExamId),
    [subjects, selectedExamId]
  );
  useEffect(() => {
    if (subjectsForExam.length === 0) {
      setSelectedSubjectId('');
      return;
    }
    if (!subjectsForExam.some((s) => s.id === selectedSubjectId)) {
      setSelectedSubjectId(subjectsForExam[0].id);
    }
  }, [selectedExamId, subjectsForExam, selectedSubjectId]);

  const hasScheduledExam = exams.some((e) => e.startsAt || e.endsAt);
  useEffect(() => {
    if (!hasScheduledExam) return;
    const interval = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, [hasScheduledExam]);

  const getScheduleState = (exam: ExamDefinition) => {
    if (exam.startsAt && nowMs < exam.startsAt) {
      return {
        status: 'upcoming' as const,
        label: `Opens in ${formatCountdown(exam.startsAt - nowMs)}`,
      };
    }
    if (exam.endsAt && nowMs > exam.endsAt) {
      return {
        status: 'closed' as const,
        label: 'Assessment window closed',
      };
    }
    if (exam.endsAt) {
      return {
        status: 'open' as const,
        label: `Closes in ${formatCountdown(exam.endsAt - nowMs)}`,
      };
    }
    return { status: 'open' as const, label: null };
  };

  const selectedExam = exams.find((e) => e.id === selectedExamId) ?? null;
  const normalizedSelectedExam = selectedExam
    ? normalizeExamDefinition(selectedExam)
    : null;
  const selectedSubject =
    subjectsForExam.find((s) => s.id === selectedSubjectId) ?? null;
  const normalizedSelectedSubject = selectedSubject
    ? normalizeSubjectPaper(selectedSubject)
    : null;

  const selectedSchedule = normalizedSelectedExam
    ? getScheduleState(normalizedSelectedExam)
    : null;
  const fullscreenSupported =
    typeof document !== 'undefined' && Boolean(document.documentElement.requestFullscreen);

  const effectiveQuestionCount = normalizedSelectedSubject
    ? getEffectiveSubjectQuestionCount(normalizedSelectedSubject)
    : normalizedSelectedExam
      ? getEffectiveQuestionCount(normalizedSelectedExam)
      : 0;

  const effectiveMaxAttempts =
    normalizedSelectedSubject?.maxAttemptsPerStudent ??
    normalizedSelectedExam?.maxAttemptsPerStudent ??
    null;

  const handleStartExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedExam) {
      setError('Please select an active assessment.');
      return;
    }
    if (subjectsForExam.length > 0 && !selectedSubject) {
      setError('Please select your Subject before starting the exam.');
      return;
    }
    if (effectiveQuestionCount === 0) {
      setError('The selected subject/assessment currently has 0 questions.');
      return;
    }
    if (!candidateName.trim()) {
      setError('Please enter your full name.');
      return;
    }
    if (!candidateEmail.trim()) {
      setError('Please enter your Roll Number, Email, or Student ID.');
      return;
    }

    if (!rulesAccepted) {
      setError('You must acknowledge the strict exam lockdown rules before starting.');
      return;
    }

    if (selectedSchedule && selectedSchedule.status !== 'open') {
      setError(
        selectedSchedule.status === 'upcoming'
          ? `This assessment is not open yet (${selectedSchedule.label}).`
          : 'This assessment window has already closed.'
      );
      return;
    }

    setStarting(true);
    try {
      // Request fullscreen IMMEDIATELY inside the user click gesture before any async Firestore reads
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      }

      if (effectiveMaxAttempts && effectiveMaxAttempts > 0) {
        const usedAttempts = await getStudentAttemptCount(
          selectedExam.id,
          candidateEmail.trim(),
          selectedSubject?.id
        );
        if (usedAttempts >= effectiveMaxAttempts) {
          if (document.fullscreenElement) {
            await document.exitFullscreen().catch(() => {});
          }
          setError(
            `Attempt limit reached: You have already used ${usedAttempts} of ${effectiveMaxAttempts} allowed attempt${
              effectiveMaxAttempts === 1 ? '' : 's'
            } for this subject.`
          );
          setStarting(false);
          return;
        }
      }

      await recordStudentAttemptStarted(
        selectedExam.id,
        candidateEmail.trim(),
        selectedSubject?.id
      );

      const sessionPayload = {
        examId: selectedExam.id,
        subjectId: selectedSubject?.id,
        subjectName: selectedSubject?.subjectName,
        facultyName: selectedSubject?.facultyName,
        facultyEmail: selectedSubject?.facultyEmail,
        candidateName: candidateName.trim(),
        candidateEmail: candidateEmail.trim(),
        startedAt: Date.now(),
      };

      sessionStorage.setItem(
        ACTIVE_SESSION_STORAGE_KEY,
        JSON.stringify(sessionPayload)
      );

      navigate(`/exam/${selectedExam.id}/active`, {
        state: sessionPayload,
        replace: true,
      });
    } catch {
      setError(
        'Fullscreen permission was denied by your browser. Fullscreen mode is mandatory to begin this assessment.'
      );
      setStarting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:py-12">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: 'easeOut' }}
          className="mb-8 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"
        >
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-sm">
              <Lock className="h-3.5 w-3.5 text-slate-900" />
              Teks Academy Proctored Assessment Portal
            </span>
            <h1 className="mt-3 text-3xl font-bold tracking-tight text-slate-900 sm:text-4xl">
              Select Exam, Subject & Enter Details
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-slate-600 sm:text-base">
              Choose the active exam and your enrolled subject below. You will only see
              questions uploaded by your subject faculty.
            </p>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-end">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                fullscreenSupported
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                  : 'border-rose-200 bg-rose-50 text-rose-700'
              }`}
            >
              <span
                className={`h-2 w-2 rounded-full ${
                  fullscreenSupported ? 'bg-emerald-500' : 'bg-rose-500'
                }`}
              />
              {fullscreenSupported ? 'Fullscreen Ready' : 'Fullscreen Unsupported'}
            </span>
          </div>
        </motion.div>

        <div className="grid gap-8 lg:grid-cols-12">
          {/* Left Column: Exam Event -> Subject Selector -> Lockdown Rules */}
          <div className="space-y-6 lg:col-span-7">
            {/* Step 1: Active Exam Event */}
            <section className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  1. Active Exam Event ({exams.length})
                </h2>
                <button
                  type="button"
                  onClick={() => void loadLobby(true)}
                  disabled={refreshing}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3 w-3 ${refreshing ? 'animate-spin' : ''}`} />
                  Refresh
                </button>
              </div>

              {loading ? (
                <div className="h-28 animate-pulse rounded-2xl border border-slate-200 bg-white p-5" />
              ) : exams.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    No active exams available right now.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Institute admins/faculty can activate an exam from the Admin Portal.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {exams.map((rawExam, index) => {
                    const exam = normalizeExamDefinition(rawExam);
                    const isSelected = exam.id === selectedExamId;
                    const examSubjectCount = subjects.filter(
                      (s) => s.examId === exam.id
                    ).length;
                    const sch = getScheduleState(exam);

                    return (
                      <motion.button
                        key={exam.id}
                        type="button"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.22, delay: Math.min(index * 0.05, 0.2) }}
                        whileTap={{ scale: 0.995 }}
                        onClick={() => setSelectedExamId(exam.id)}
                        className={`w-full rounded-2xl border p-5 text-left transition-all duration-150 ${
                          isSelected
                            ? 'border-slate-900 bg-white ring-2 ring-slate-900/10 shadow-md shadow-slate-200/60'
                            : 'border-slate-200 bg-white hover:border-slate-300 hover:shadow-sm'
                        }`}
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-base font-bold text-slate-900">
                            {exam.title}
                          </h3>
                          {isSelected && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-slate-900 px-2.5 py-0.5 text-[10px] font-semibold text-white">
                              <CheckCircle2 className="h-3 w-3" />
                              Selected Exam
                            </span>
                          )}
                        </div>
                        <p className="mt-1.5 text-xs leading-relaxed text-slate-600 sm:text-sm">
                          {exam.description}
                        </p>

                        <div className="mt-3 flex flex-wrap items-center gap-2 text-xs font-medium text-slate-600">
                          <span className="inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1">
                            <BookOpen className="h-3.5 w-3.5 text-slate-500" />
                            {examSubjectCount > 0
                              ? `${examSubjectCount} Subject${examSubjectCount === 1 ? '' : 's'}`
                              : `${getEffectiveQuestionCount(exam)} Questions`}
                          </span>
                          {sch.label && (
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 font-mono text-[11px] font-semibold ${
                                sch.status === 'upcoming'
                                  ? 'bg-amber-50 text-amber-800 ring-1 ring-amber-200'
                                  : sch.status === 'closed'
                                    ? 'bg-rose-50 text-rose-700 ring-1 ring-rose-200'
                                    : 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              }`}
                            >
                              <CalendarClock className="h-3.5 w-3.5" />
                              {sch.label}
                            </span>
                          )}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Step 2: Select Subject (Faculty Question Paper) */}
            {selectedExam && subjectsForExam.length > 0 ? (
              <section className="space-y-3">
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  2. Select Your Subject ({subjectsForExam.length})
                </h2>

                <div className="grid gap-3 sm:grid-cols-2">
                  {subjectsForExam.map((rawSubj) => {
                    const subj = normalizeSubjectPaper(rawSubj);
                    const isSubjSelected = subj.id === selectedSubjectId;
                    const qCount = getEffectiveSubjectQuestionCount(subj);
                    const hasCoding = subj.questions.some((q) => q.type === 'coding');
                    const avgSec =
                      subj.questions.reduce((acc, q) => acc + q.timeLimitSeconds, 0) /
                      Math.max(1, subj.questions.length);

                    return (
                      <motion.button
                        key={subj.id}
                        type="button"
                        whileTap={{ scale: 0.99 }}
                        onClick={() => setSelectedSubjectId(subj.id)}
                        className={`flex flex-col justify-between rounded-2xl border p-4 text-left transition-all ${
                          isSubjSelected
                            ? 'border-slate-900 bg-slate-900 text-white shadow-md'
                            : 'border-slate-200 bg-white text-slate-900 hover:border-slate-400'
                        }`}
                      >
                        <div>
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="text-sm font-bold leading-snug">
                              {subj.subjectName}
                            </h3>
                            {isSubjSelected && (
                              <CheckCircle2 className="h-4 w-4 shrink-0 text-white" />
                            )}
                          </div>
                          <p
                            className={`mt-1 inline-flex items-center gap-1 text-xs ${
                              isSubjSelected ? 'text-slate-300' : 'text-slate-500'
                            }`}
                          >
                            <GraduationCap className="h-3.5 w-3.5" />
                            {subj.facultyName}
                          </p>
                          {subj.description && (
                            <p
                              className={`mt-2 line-clamp-2 text-[11px] leading-relaxed ${
                                isSubjSelected ? 'text-slate-300' : 'text-slate-600'
                              }`}
                            >
                              {subj.description}
                            </p>
                          )}
                        </div>

                        <div className="mt-3 flex flex-wrap items-center gap-1.5 text-[11px] font-medium">
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                              isSubjSelected
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Layers className="h-3 w-3" />
                            {subj.sections.length} Sec
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                              isSubjSelected
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <FileText className="h-3 w-3" />
                            {qCount} Qs
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                              isSubjSelected
                                ? 'bg-white/15 text-white'
                                : 'bg-slate-100 text-slate-700'
                            }`}
                          >
                            <Clock className="h-3 w-3" />
                            {Math.round(avgSec)}s/Q
                          </span>
                          {hasCoding && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                                isSubjSelected
                                  ? 'bg-emerald-500/30 text-emerald-100'
                                  : 'bg-emerald-50 text-emerald-700'
                              }`}
                            >
                              <Code2 className="h-3 w-3" />
                              Coding IDE
                            </span>
                          )}
                          {subj.maxAttemptsPerStudent && (
                            <span
                              className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 ${
                                isSubjSelected
                                  ? 'bg-white/15 text-white'
                                  : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              <ShieldCheck className="h-3 w-3" />
                              Max {subj.maxAttemptsPerStudent}
                            </span>
                          )}
                        </div>
                      </motion.button>
                    );
                  })}
                </div>
              </section>
            ) : selectedExam && effectiveQuestionCount === 0 ? (
              <section className="rounded-2xl border border-dashed border-amber-300 bg-amber-50/70 p-5 text-xs text-amber-900">
                <p className="font-semibold">
                  No live subjects have been published for &ldquo;{selectedExam.title}&rdquo; yet.
                </p>
                <p className="mt-1 text-amber-800">
                  Once your faculty publishes a subject paper and the Super Admin makes it live, it will appear right here.
                </p>
              </section>
            ) : null}

            {/* Strict Lockdown Rules */}
            <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-rose-50 text-rose-600">
                  <ShieldAlert className="h-4 w-4" />
                </div>
                <h2 className="text-base font-bold text-slate-900">
                  Strict Exam Lockdown Rules
                </h2>
              </div>

              <ul className="mt-4 space-y-3 text-xs leading-relaxed text-slate-600 sm:text-sm">
                <li className="flex items-start gap-2.5">
                  <Maximize2 className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
                  <span>
                    <strong>Mandatory Fullscreen:</strong> Clicking Start Exam automatically
                    switches your browser into fullscreen mode. Exiting fullscreen immediately
                    terminates and submits your attempt.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <EyeOff className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
                  <span>
                    <strong>Zero Tab-Switching / Focus Loss:</strong> Switching tabs,
                    minimizing the browser, or clicking outside the exam window immediately
                    locks the session and logs a violation.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
                  <span>
                    <strong>Section & Per-Question Timers:</strong> Each question (and timed
                    section) counts down automatically. When time runs out, your selection is
                    locked and the exam advances forward—you cannot go back.
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Ban className="mt-0.5 h-4 w-4 shrink-0 text-slate-700" />
                  <span>
                    <strong>Navigation & Clipboard Disabled:</strong> Right-click menus,
                    copy/paste shortcuts, and browser back-navigation are disabled while active.
                  </span>
                </li>
              </ul>
            </section>
          </div>

          {/* Right Column: Student Registration Form */}
          <div className="lg:col-span-5">
            <motion.form
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.28, delay: 0.06 }}
              onSubmit={handleStartExam}
              className="sticky top-24 rounded-2xl border border-slate-200 bg-white p-6 shadow-md shadow-slate-200/50 sm:p-7"
            >
              <h2 className="text-lg font-bold text-slate-900">Student Registration</h2>
              <p className="mt-1 text-xs text-slate-500">
                Your marks and subject result sheet will be reported to your faculty under your Name & Roll No.
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                  {error}
                </div>
              )}

              <div className="mt-5 space-y-4">
                <div>
                  <label
                    htmlFor="candidateName"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Full Name <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="candidateName"
                    type="text"
                    required
                    value={candidateName}
                    onChange={(e) => setCandidateName(e.target.value)}
                    placeholder="e.g. Alex Rivera"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="candidateEmail"
                    className="block text-xs font-semibold text-slate-700"
                  >
                    Roll Number / Email / Student ID <span className="text-rose-600">*</span>
                  </label>
                  <input
                    id="candidateEmail"
                    type="text"
                    required
                    value={candidateEmail}
                    onChange={(e) => setCandidateEmail(e.target.value)}
                    placeholder="e.g. 22CS045 or alex.rivera@college.edu"
                    className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 transition-colors focus:border-slate-900 focus:outline-none"
                  />
                </div>

                {normalizedSelectedExam && (
                  <div className="space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                        Exam & Subject Paper
                      </p>
                      <p className="mt-0.5 text-sm font-semibold text-slate-900">
                        {normalizedSelectedExam.title}
                      </p>
                      {normalizedSelectedSubject ? (
                        <p className="mt-0.5 text-xs font-semibold text-slate-800">
                          Subject: {normalizedSelectedSubject.subjectName}{' '}
                          <span className="font-normal text-slate-500">
                            ({normalizedSelectedSubject.facultyName})
                          </span>
                        </p>
                      ) : null}
                      <p className="mt-0.5 text-xs text-slate-600">
                        {effectiveQuestionCount} questions •{' '}
                        {(normalizedSelectedSubject?.sections ??
                          normalizedSelectedExam.sections ??
                          []).length}{' '}
                        section(s)
                      </p>
                    </div>

                    <div className="space-y-1 border-t border-slate-200 pt-2">
                      {(
                        normalizedSelectedSubject?.sections ??
                        normalizedSelectedExam.sections ??
                        []
                      ).map((sec, sIdx) => (
                        <div
                          key={sec.id}
                          className="flex items-center justify-between text-[11px] text-slate-600"
                        >
                          <span className="truncate font-medium">
                            {sIdx + 1}. {sec.title}
                          </span>
                          <span className="ml-2 shrink-0 font-mono text-slate-500">
                            {sec.sectionTimeLimitSeconds
                              ? `${formatDurationMMSS(sec.sectionTimeLimitSeconds)} cap`
                              : `${sec.defaultQuestionTimeSeconds}s/Q`}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-xs leading-relaxed text-slate-700 transition-colors hover:bg-slate-50">
                  <input
                    type="checkbox"
                    checked={rulesAccepted}
                    onChange={(e) => setRulesAccepted(e.target.checked)}
                    className="mt-0.5 h-4 w-4 shrink-0 rounded border-slate-300 accent-slate-900"
                  />
                  <span>
                    I understand that exiting fullscreen, switching tabs, or losing focus will
                    immediately terminate and submit my assessment.
                  </span>
                </label>

                <motion.button
                  type="submit"
                  whileTap={{ scale: 0.99 }}
                  disabled={
                    !selectedExam ||
                    effectiveQuestionCount === 0 ||
                    (subjectsForExam.length > 0 && !selectedSubject) ||
                    starting ||
                    (selectedSchedule !== null && selectedSchedule.status !== 'open')
                  }
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-slate-900 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition-all hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <Maximize2 className="h-4 w-4" />
                  <span>
                    {selectedSchedule?.status === 'upcoming'
                      ? selectedSchedule.label
                      : selectedSchedule?.status === 'closed'
                        ? 'Assessment Closed'
                        : selectedExam && effectiveQuestionCount === 0
                          ? 'Waiting for Live Subject'
                          : starting
                            ? 'Entering Fullscreen...'
                            : 'Start Exam'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </motion.button>
              </div>
            </motion.form>
          </div>
        </div>
      </main>
    </div>
  );
}
