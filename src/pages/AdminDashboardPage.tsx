import { useDeferredValue, useEffect, useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  Users,
  Award,
  CheckCircle2,
  ShieldAlert,
  Search,
  LogOut,
  Plus,
  Lock,
  Copy,
  Check,
  Edit3,
  Trash2,
  Database,
  Radio,
  FileSpreadsheet,
  BookOpen,
  GraduationCap,
  CalendarClock,
  UserPlus,
  Send,
  Rocket,
  PauseCircle,
  Clock3,
  Code2,
  ArrowUpDown,
  BarChart3,
} from 'lucide-react';
import { Navbar } from '../components/Navbar';
import { MetricCard } from '../components/MetricCard';
import {
  AttemptsTable,
  SortDirection,
  SortField,
} from '../components/AttemptsTable';
import { CandidateBreakdownModal } from '../components/CandidateBreakdownModal';
import { ExamManagerModal } from '../components/ExamManagerModal';
import { SubjectManagerModal } from '../components/SubjectManagerModal';
import { AnalyticsCharts } from '../components/AnalyticsCharts';
import {
  DeleteModalState,
  ResultsDeleteModal,
} from '../components/ResultsDeleteModal';
import {
  AdminUser,
  createFacultyAuthAccount,
  DEMO_ACCOUNTS,
  fetchSuperAdminEmails,
  loginAdmin,
  logoutAdmin,
  PRIMARY_SUPER_ADMIN_EMAIL,
  saveSuperAdminEmails,
  subscribeAdminAuth,
} from '../firebase/auth';
import { isFirebaseConfigured } from '../firebase/config';
import {
  deleteAttemptsBatch,
  deleteExam,
  deleteFacultyAccount,
  deleteSubjectPaper,
  enrichAttemptsWithCounts,
  saveExam,
  saveFacultyAccount,
  saveSubjectPaper,
  seedSampleExamsToFirestore,
  subscribeAttempts,
  subscribeExams,
  subscribeFacultyAccounts,
  subscribeSubjects,
} from '../firebase/examService';
import {
  EnrichedAttempt,
  ExamAttempt,
  ExamDefinition,
  FacultyAccount,
  PaperStatus,
  SubjectPaper,
} from '../types/exam';
import {
  getEffectiveSubjectQuestionCount,
  normalizeExamDefinition,
  normalizeSubjectPaper,
} from '../utils/examPaper';
import {
  createSampleCodingSubjectPaper,
  createSampleDataScienceSubjectPaper,
} from '../data/sampleExams';
import { formatTimestamp, slugifyExamId } from '../utils/formatters';
import {
  exportAllAttemptsExcel,
  exportMarksSummaryExcel,
} from '../utils/excelExport';

type AdminTab = 'analytics' | 'subjects' | 'exams' | 'faculties';

export function AdminDashboardPage() {
  const [adminUser, setAdminUser] = useState<AdminUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  // Login form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  // Live data state
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [exams, setExams] = useState<ExamDefinition[]>([]);
  const [subjects, setSubjects] = useState<SubjectPaper[]>([]);
  const [isExamFallback, setIsExamFallback] = useState(false);
  const [isSubjectFallback, setIsSubjectFallback] = useState(false);
  const isFallbackSample = isExamFallback || isSubjectFallback;
  const [dataError, setDataError] = useState<string | null>(null);

  // Filters & sorting
  const [activeTab, setActiveTab] = useState<AdminTab>('subjects');
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [examFilter, setExamFilter] = useState<string>('all');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [sortField, setSortField] = useState<SortField>('submittedAt');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');

  // Modals & feedback
  const [inspectedAttempt, setInspectedAttempt] =
    useState<EnrichedAttempt | null>(null);
  const [deleteModalState, setDeleteModalState] =
    useState<DeleteModalState | null>(null);
  const [editingExam, setEditingExam] = useState<ExamDefinition | null>(null);
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectPaper | null>(null);
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);
  const [bannerMessage, setBannerMessage] = useState<string | null>(null);

  // Super Admin role & faculty + subject creation state
  const [superAdminEmails, setSuperAdminEmails] = useState<string[]>([]);
  const [isRolesLockedInStore, setIsRolesLockedInStore] = useState(false);
  const [newAdminEmailInput, setNewAdminEmailInput] = useState('');
  const [savingRoles, setSavingRoles] = useState(false);

  const [facultyAccounts, setFacultyAccounts] = useState<FacultyAccount[]>([]);
  const [facName, setFacName] = useState('');
  const [facEmail, setFacEmail] = useState('');
  const [facPassword, setFacPassword] = useState('');
  const [facSubjectName, setFacSubjectName] = useState('');
  const [facExamId, setFacExamId] = useState('');
  const [creatingFaculty, setCreatingFaculty] = useState(false);
  const [facultyMsg, setFacultyMsg] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  useEffect(() => {
    const unsubscribe = subscribeAdminAuth((user) => {
      setAdminUser(user);
      setAuthLoading(false);
      if (user) {
        setActiveTab(user.role === 'super_admin' ? 'subjects' : 'subjects');
      }
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!adminUser || adminUser.role !== 'super_admin') return;
    void fetchSuperAdminEmails().then(({ emails, isConfiguredInStore }) => {
      setSuperAdminEmails(emails);
      setIsRolesLockedInStore(isConfiguredInStore);
    });
  }, [adminUser]);

  useEffect(() => {
    if (!adminUser) return;

    const unsubAttempts = subscribeAttempts(
      (data) => {
        setAttempts(data);
        setDataError(null);
      },
      (err) => setDataError(`Attempts listener error: ${err.message}`)
    );

    const unsubExams = subscribeExams(
      (data, fallbackFlag) => {
        setExams(data);
        setIsExamFallback(fallbackFlag);
        setFacExamId((prev) =>
          prev && data.some((e) => e.id === prev) ? prev : data[0]?.id ?? ''
        );
      },
      (err) => setDataError(`Exams listener error: ${err.message}`)
    );

    const unsubSubjects = subscribeSubjects(
      (data, fallbackFlag) => {
        setSubjects(data);
        setIsSubjectFallback(fallbackFlag);
      },
      (err) => setDataError(`Subjects listener error: ${err.message}`)
    );

    const unsubFaculties =
      adminUser.role === 'super_admin'
        ? subscribeFacultyAccounts((list) => setFacultyAccounts(list))
        : () => {};

    return () => {
      unsubAttempts();
      unsubExams();
      unsubSubjects();
      unsubFaculties();
    };
  }, [adminUser]);

  const isSuperAdmin = adminUser?.role === 'super_admin';
  const userEmailLower = adminUser?.email?.trim().toLowerCase() ?? '';

  const normalizedSubjects = useMemo(
    () => subjects.map(normalizeSubjectPaper),
    [subjects]
  );

  // Scope Subjects & Attempts strictly to the signed-in faculty unless Super Admin
  const visibleSubjects = useMemo(() => {
    if (isSuperAdmin) return normalizedSubjects;
    return normalizedSubjects.filter(
      (s) => s.facultyEmail.trim().toLowerCase() === userEmailLower
    );
  }, [isSuperAdmin, normalizedSubjects, userEmailLower]);

  const ownedSubjectIds = useMemo(
    () => new Set(visibleSubjects.map((s) => s.id)),
    [visibleSubjects]
  );

  const scopedAttempts = useMemo(() => {
    if (isSuperAdmin) return attempts;
    return attempts.filter(
      (a) =>
        (a.facultyEmail && a.facultyEmail.trim().toLowerCase() === userEmailLower) ||
        (a.subjectId && ownedSubjectIds.has(a.subjectId))
    );
  }, [attempts, isSuperAdmin, ownedSubjectIds, userEmailLower]);

  const enrichedAttempts = useMemo(
    () => enrichAttemptsWithCounts(scopedAttempts),
    [scopedAttempts]
  );

  const filteredAndSortedAttempts = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();

    const filtered = enrichedAttempts.filter((a) => {
      if (examFilter !== 'all' && a.examId !== examFilter) return false;
      if (subjectFilter !== 'all' && a.subjectId !== subjectFilter) return false;
      if (statusFilter !== 'all' && a.status !== statusFilter) return false;
      if (query) {
        const metaStr = a.candidateMetadata
          ? Object.values(a.candidateMetadata).join(' ')
          : '';
        const hay = `${a.candidateName} ${a.candidateEmail} ${metaStr} ${a.examTitle} ${
          a.subjectName ?? ''
        } ${a.facultyName ?? ''} ${a.violationReason ?? ''}`.toLowerCase();
        if (!hay.includes(query)) return false;
      }
      return true;
    });

    const naturalCompare = (a: string, b: string) =>
      a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });

    return [...filtered].sort((a, b) => {
      const mul = sortDirection === 'asc' ? 1 : -1;
      if (sortField === 'percentage') return (a.percentage - b.percentage) * mul;
      if (sortField === 'totalTimeSeconds')
        return (a.totalTimeSeconds - b.totalTimeSeconds) * mul;
      if (sortField === 'candidateEmail') {
        const cmp = naturalCompare(
          a.candidateEmail.trim(),
          b.candidateEmail.trim()
        );
        if (cmp !== 0) return cmp * mul;
        return naturalCompare(a.examTitle, b.examTitle);
      }
      if (sortField === 'candidateName') {
        const cmp = naturalCompare(
          a.candidateName.trim(),
          b.candidateName.trim()
        );
        if (cmp !== 0) return cmp * mul;
        return naturalCompare(a.candidateEmail.trim(), b.candidateEmail.trim());
      }
      if (sortField === 'examTitle') {
        const examCmp = naturalCompare(a.examTitle, b.examTitle);
        if (examCmp !== 0) return examCmp * mul;
        const subjCmp = naturalCompare(
          a.subjectName ?? '',
          b.subjectName ?? ''
        );
        if (subjCmp !== 0) return subjCmp * mul;
        return naturalCompare(a.candidateEmail.trim(), b.candidateEmail.trim());
      }
      return (a.submittedAt - b.submittedAt) * mul;
    });
  }, [
    enrichedAttempts,
    examFilter,
    subjectFilter,
    statusFilter,
    deferredSearchQuery,
    sortField,
    sortDirection,
  ]);

  const metrics = useMemo(() => {
    const scope = filteredAndSortedAttempts;
    const totalAttempts = scope.length;
    const uniqueCandidates = new Set(
      scope.map((a) => a.candidateEmail.trim().toLowerCase())
    ).size;

    const avgScore =
      totalAttempts > 0
        ? Math.round(
            scope.reduce((sum, a) => sum + a.percentage, 0) / totalAttempts
          )
        : 0;

    const completedCount = scope.filter((a) => a.status === 'Completed').length;
    const completionRate =
      totalAttempts > 0 ? Math.round((completedCount / totalAttempts) * 100) : 0;

    const violationCount = scope.filter(
      (a) => a.status === 'Auto-Terminated'
    ).length;

    return {
      totalAttempts,
      uniqueCandidates,
      avgScore,
      completionRate,
      violationCount,
    };
  }, [filteredAndSortedAttempts]);

  const showNotice = (msg: string) => {
    setBannerMessage(msg);
    window.setTimeout(() => {
      setBannerMessage((prev) => (prev === msg ? null : prev));
    }, 4500);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection(
        field === 'percentage' || field === 'submittedAt' ? 'desc' : 'asc'
      );
    }
  };

  const handleConfirmDeleteSingle = async (
    targetAttempt: EnrichedAttempt,
    deleteAllForStudentInPaper: boolean
  ) => {
    const emailLower = targetAttempt.candidateEmail.trim().toLowerCase();
    const subjectScope = targetAttempt.subjectId || '';
    const targets = deleteAllForStudentInPaper
      ? scopedAttempts.filter(
          (a) =>
            a.examId === targetAttempt.examId &&
            (a.subjectId || '') === subjectScope &&
            a.candidateEmail.trim().toLowerCase() === emailLower
        )
      : [targetAttempt];

    const removed = await deleteAttemptsBatch(targets, false);
    showNotice(
      `Deleted ${removed} mark record${removed === 1 ? '' : 's'} for ${targetAttempt.candidateName} (${targetAttempt.candidateEmail}).`
    );
  };

  const handleConfirmClearInstitute = async (scope: 'filtered' | 'all') => {
    const targets =
      scope === 'filtered' ? filteredAndSortedAttempts : scopedAttempts;
    const isFullClear = scope === 'all' && isSuperAdmin;
    const removed = await deleteAttemptsBatch(targets, isFullClear);
    showNotice(
      `Cleared ${removed} Institute result record${removed === 1 ? '' : 's'}.`
    );
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      await loginAdmin(email, password);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Authentication failed.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleCopyUrl = async (id: string, url: string) => {
    await navigator.clipboard.writeText(url);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSeedDefaultInstitute = async () => {
    setSeeding(true);
    try {
      await seedSampleExamsToFirestore();
      setIsExamFallback(false);
      setIsSubjectFallback(false);
      showNotice(
        'Loaded "TCRA (Teks Career Readiness Assessment)" with Python (Sindhu, Ramya), Java (Saketh Sir), and AWS (Paavan Sai Sir)!'
      );
      setActiveTab('subjects');
    } finally {
      setSeeding(false);
    }
  };

  const handleAddSampleCodingToExam = async (targetExam: ExamDefinition) => {
    setSeeding(true);
    try {
      const codingSubject = createSampleCodingSubjectPaper(
        targetExam.id,
        adminUser?.displayName || 'Coding Lab Coordinator',
        adminUser?.email || PRIMARY_SUPER_ADMIN_EMAIL
      );
      await saveSubjectPaper(codingSubject);
      showNotice(
        `Added live "Java & Python Compiler Test Lab" (4 questions) to "${targetExam.title}"!`
      );
      setActiveTab('subjects');
    } finally {
      setSeeding(false);
    }
  };

  const handleAddSampleDataScienceToExam = async (targetExam: ExamDefinition) => {
    setSeeding(true);
    try {
      const dsSubject = createSampleDataScienceSubjectPaper(
        targetExam.id,
        adminUser?.displayName || 'Data Science Faculty',
        adminUser?.email || PRIMARY_SUPER_ADMIN_EMAIL
      );
      await saveSubjectPaper(dsSubject);
      showNotice(
        `Added live "Data Science (Colab Lab)" with "sales_dirty.csv" to "${targetExam.title}"!`
      );
      setActiveTab('subjects');
    } finally {
      setSeeding(false);
    }
  };

  const handleLockSuperAdminRoles = async (emailsToSave: string[]) => {
    setSavingRoles(true);
    try {
      await saveSuperAdminEmails(emailsToSave);
      setSuperAdminEmails(emailsToSave);
      setIsRolesLockedInStore(true);
      showNotice('Super Admin roles updated in database.');
    } finally {
      setSavingRoles(false);
    }
  };

  const handleUpdateSubjectStatus = async (
    subj: SubjectPaper,
    nextStatus: PaperStatus
  ) => {
    if (
      (nextStatus === 'submitted' || nextStatus === 'live') &&
      subj.questions.length === 0
    ) {
      showNotice(
        `"${subj.subjectName}" has 0 questions yet. Add questions before publishing.`
      );
      return;
    }

    await saveSubjectPaper({
      ...subj,
      paperStatus: nextStatus,
      isActive: nextStatus === 'live',
    });

    if (nextStatus === 'submitted') {
      showNotice(
        `"${subj.subjectName}" published to Super Admin! It will go live once the Super Admin enables it.`
      );
    } else if (nextStatus === 'live') {
      showNotice(`"${subj.subjectName}" is now LIVE for students!`);
    } else {
      showNotice(`"${subj.subjectName}" paused (hidden from students).`);
    }
  };

  const handleCreateFacultyAndSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    setFacultyMsg(null);

    const cleanName = facName.trim();
    const cleanEmail = facEmail.trim().toLowerCase();
    const cleanSubject = facSubjectName.trim();
    const targetExamId = facExamId || exams[0]?.id || '';

    if (!cleanName || !cleanEmail) {
      setFacultyMsg({ type: 'error', text: 'Faculty Name and Email are required.' });
      return;
    }
    if (facPassword.length < 6) {
      setFacultyMsg({
        type: 'error',
        text: 'Password must be at least 6 characters (Firebase requirement).',
      });
      return;
    }
    if (!cleanSubject) {
      setFacultyMsg({
        type: 'error',
        text: 'Assigned Subject Name is required.',
      });
      return;
    }
    if (!targetExamId) {
      setFacultyMsg({
        type: 'error',
        text: 'Please create a Shared Exam Event first before assigning a subject.',
      });
      return;
    }

    setCreatingFaculty(true);
    try {
      await createFacultyAuthAccount(cleanEmail, facPassword, cleanName);
      const id = cleanEmail.replace(/[^a-z0-9]/g, '_');
      await saveFacultyAccount({
        id,
        name: cleanName,
        email: cleanEmail,
        subjectHint: cleanSubject,
        createdAt: Date.now(),
        createdBy: adminUser?.email ?? undefined,
      });

      const defaultSecId = `sec_${Date.now()}`;
      await saveSubjectPaper({
        id: slugifyExamId(`subj-${cleanSubject}`),
        examId: targetExamId,
        subjectName: cleanSubject,
        description: `Question paper prepared by ${cleanName}.`,
        facultyName: cleanName,
        facultyEmail: cleanEmail,
        defaultQuestionTimeSeconds: 60,
        maxQuestionsToServe: null,
        shuffleQuestions: false,
        maxAttemptsPerStudent: null,
        paperStatus: 'draft',
        isActive: false,
        createdAt: Date.now(),
        sections: [
          {
            id: defaultSecId,
            title: 'Section 1: Core Questions',
            description: '',
            sectionTimeLimitSeconds: null,
            defaultQuestionTimeSeconds: 60,
            questionCountLimit: null,
          },
        ],
        questions: [],
      });

      setFacultyMsg({
        type: 'success',
        text: `Created login for ${cleanName} (${cleanEmail}) and assigned "${cleanSubject}". They can sign in at ${window.location.origin}/faculty to prepare and publish their questions.`,
      });
      setFacName('');
      setFacEmail('');
      setFacPassword('');
      setFacSubjectName('');
    } catch (err) {
      setFacultyMsg({
        type: 'error',
        text:
          err instanceof Error ? err.message : 'Unable to create faculty account.',
      });
    } finally {
      setCreatingFaculty(false);
    }
  };

  if (authLoading) {
    return (
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <div className="flex h-[70vh] items-center justify-center text-sm text-slate-500">
          Verifying faculty / administrator session...
        </div>
      </div>
    );
  }

  if (!adminUser) {
    return (
      <div className="min-h-screen bg-gradient-to-b from-slate-50 via-white to-slate-50">
        <Navbar />
        <main className="mx-auto flex max-w-lg flex-col justify-center px-4 py-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-md shadow-slate-200/50">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Faculty & Super Admin Login
                </h1>
                <p className="text-xs text-slate-500">
                  {isFirebaseConfigured
                    ? 'Sign in with your Super Admin or Faculty credentials'
                    : 'Local Demo Mode — test Super Admin or Faculty workflow'}
                </p>
              </div>
            </div>

            {!isFirebaseConfigured && (
              <div className="mb-5 space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-950">
                <p className="font-semibold">
                  Demo Mode Quick-Fill Accounts (Click one to test):
                </p>
                <div className="grid gap-2">
                  {DEMO_ACCOUNTS.map((acc) => (
                    <button
                      key={acc.email}
                      type="button"
                      onClick={() => {
                        setEmail(acc.email);
                        setPassword(acc.password);
                      }}
                      className="flex items-center justify-between rounded-lg border border-amber-300/70 bg-white px-3 py-2 text-left transition-colors hover:bg-amber-100/50"
                    >
                      <div>
                        <span className="font-semibold text-slate-900">{acc.label}</span>
                        <span className="block font-mono text-[11px] text-slate-600">
                          {acc.email} / {acc.password}
                        </span>
                      </div>
                      <span className="rounded bg-amber-900 px-2 py-0.5 text-[10px] font-semibold text-white">
                        Fill
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            {loginError && (
              <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-800">
                {loginError}
              </div>
            )}

            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="TeksacademyD@gmail.com or faculty@teksacademy.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Password
                </label>
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={loggingIn}
                className="w-full rounded-xl bg-slate-900 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-50"
              >
                {loggingIn ? 'Signing in...' : 'Sign In to Portal'}
              </button>
            </form>
          </div>
        </main>
      </div>
    );
  }

  const submittedCount = visibleSubjects.filter(
    (s) => s.paperStatus === 'submitted'
  ).length;
  const liveCount = visibleSubjects.filter((s) => s.paperStatus === 'live').length;
  const draftCount = visibleSubjects.filter((s) => s.paperStatus === 'draft').length;

  return (
    <div className="min-h-screen bg-slate-50">
      <Navbar />

      <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
        {/* Top Header */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-2xl font-bold tracking-tight text-slate-900">
                {isSuperAdmin
                  ? 'Super Admin Command Center'
                  : `Welcome, ${adminUser.displayName}`}
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isSuperAdmin
                    ? 'bg-slate-900 text-white'
                    : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                }`}
              >
                <GraduationCap className="h-3 w-3" />
                {isSuperAdmin ? 'Super Admin' : 'Faculty Workspace'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <Radio className="h-3 w-3 animate-pulse" />
                Live Sync
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {isSuperAdmin
                ? `Signed in as ${adminUser.email} • Create exams, add faculty & subjects, and make published papers live`
                : 'Prepare your assigned question paper, publish it to the Super Admin when ready, and download student marks.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin && (
              <>
                <button
                  type="button"
                  disabled={seeding}
                  onClick={() => void handleSeedDefaultInstitute()}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-300 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-50"
                >
                  <Database className="h-3.5 w-3.5" />
                  {seeding ? 'Loading TCRA...' : 'Load TCRA Exam & Papers'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingExam(null);
                    setIsExamModalOpen(true);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
                >
                  <CalendarClock className="h-3.5 w-3.5" />
                  New Shared Exam
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('faculties')}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  Add Faculty & Subject
                </button>
              </>
            )}

            <button
              type="button"
              onClick={() => void logoutAdmin()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </div>

        {bannerMessage && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-900"
          >
            {bannerMessage}
          </motion.div>
        )}

        {dataError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {dataError}
          </div>
        )}

        {isSuperAdmin && isFallbackSample && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Your Firestore database does not have TCRA exams/subjects saved yet.
              </p>
              <p className="text-xs text-slate-500">
                Click &ldquo;Seed TCRA Exam &amp; Papers&rdquo; to load TCRA (Teks Career Readiness Assessment) with Python (Sindhu, Ramya), Java (Saketh Sir), and AWS (Paavan Sai Sir).
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDefaultInstitute}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Database className="h-3.5 w-3.5" />
              {seeding ? 'Seeding...' : 'Seed TCRA Exam & Papers'}
            </button>
          </div>
        )}

        {/* Role-Tailored Navigation Tabs */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveTab('subjects')}
            className={`relative whitespace-nowrap px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === 'subjects'
                ? 'text-slate-900'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {isSuperAdmin
              ? `Control Room & Make Live (${visibleSubjects.length})`
              : `My Question Papers (${visibleSubjects.length})`}
            {isSuperAdmin && submittedCount > 0 && (
              <span className="ml-2 rounded-full bg-indigo-600 px-2 py-0.5 text-[10px] font-bold text-white">
                {submittedCount} ready
              </span>
            )}
            {activeTab === 'subjects' && (
              <motion.div
                layoutId="adminTabUnderline"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
              />
            )}
          </button>

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('faculties')}
              className={`relative whitespace-nowrap px-4 py-2.5 text-sm font-semibold transition-colors ${
                activeTab === 'faculties'
                  ? 'text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Add Faculty & Subjects ({facultyAccounts.length})
              {activeTab === 'faculties' && (
                <motion.div
                  layoutId="adminTabUnderline"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
                />
              )}
            </button>
          )}

          {isSuperAdmin && (
            <button
              type="button"
              onClick={() => setActiveTab('exams')}
              className={`relative whitespace-nowrap px-4 py-2.5 text-sm font-semibold transition-colors ${
                activeTab === 'exams'
                  ? 'text-slate-900'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              Shared Exam Events ({exams.length})
              {activeTab === 'exams' && (
                <motion.div
                  layoutId="adminTabUnderline"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
                />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`relative whitespace-nowrap px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === 'analytics'
                ? 'text-slate-900'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {isSuperAdmin
              ? `Institute Results & Excel (${scopedAttempts.length})`
              : `Student Results & Excel (${scopedAttempts.length})`}
            {activeTab === 'analytics' && (
              <motion.div
                layoutId="adminTabUnderline"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
              />
            )}
          </button>
        </div>

        {/* TAB 1: SUBJECT PAPERS (CONTROL ROOM FOR SUPER ADMIN / CALM WORKSPACE FOR FACULTY) */}
        {activeTab === 'subjects' && (
          <div className="mt-6 space-y-5">
            {/* Status overview strip */}
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 font-semibold text-amber-800 ring-1 ring-amber-200">
                  <Clock3 className="h-3.5 w-3.5" />
                  {draftCount} Preparing (Draft)
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 font-semibold text-indigo-800 ring-1 ring-indigo-200">
                  <Send className="h-3.5 w-3.5" />
                  {submittedCount} Published by Faculty
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 font-semibold text-emerald-800 ring-1 ring-emerald-200">
                  <Rocket className="h-3.5 w-3.5" />
                  {liveCount} Live for Students
                </span>
              </div>

              {isSuperAdmin && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={exams.length === 0 || seeding}
                    onClick={() => exams[0] && void handleAddSampleCodingToExam(exams[0])}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-40"
                  >
                    <Code2 className="h-3.5 w-3.5" />
                    + Add Python &amp; Java Test Lab
                  </button>
                  <button
                    type="button"
                    disabled={exams.length === 0}
                    onClick={() => {
                      setEditingSubject(null);
                      setIsSubjectModalOpen(true);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50 disabled:opacity-40"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Assign Another Subject
                  </button>
                </div>
              )}
            </div>

            {visibleSubjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <p className="text-base font-semibold text-slate-900">
                  {isSuperAdmin
                    ? 'No subjects assigned yet.'
                    : 'No subject has been assigned to your account yet.'}
                </p>
                <p className="mx-auto mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                  {isSuperAdmin
                    ? 'Go to "Add Faculty & Subjects" to create a faculty login and assign their subject, then they can upload questions.'
                    : 'Please ask your Institute Super Admin to assign your subject under your login email. As soon as it is assigned, it will appear right here.'}
                </p>
                {isSuperAdmin && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('faculties')}
                    className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    Add Faculty & Assign Subject
                  </button>
                )}
              </div>
            ) : (
              <div className="space-y-4">
                {visibleSubjects.map((subj) => {
                  const parentExam = exams.find((e) => e.id === subj.examId);
                  const servedCount = getEffectiveSubjectQuestionCount(subj);
                  const shareUrl = `${window.location.origin}/exam/${subj.examId}/${subj.id}`;
                  const status = subj.paperStatus ?? 'draft';

                  const statusBadge =
                    status === 'live'
                      ? {
                          label: 'Live for Students',
                          cls: 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200',
                        }
                      : status === 'submitted'
                        ? {
                            label: isSuperAdmin
                              ? 'Published by Faculty — Ready to Make Live'
                              : 'Published — Waiting for Super Admin',
                            cls: 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200',
                          }
                        : {
                            label: 'Preparing (Draft)',
                            cls: 'bg-amber-50 text-amber-800 ring-1 ring-amber-200',
                          };

                  return (
                    <div
                      key={subj.id}
                      className={`rounded-2xl border bg-white p-5 shadow-sm transition-all ${
                        status === 'submitted' && isSuperAdmin
                          ? 'border-indigo-300 ring-2 ring-indigo-100'
                          : status === 'live'
                            ? 'border-emerald-200'
                            : 'border-slate-200'
                      }`}
                    >
                      <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2.5 py-0.5 text-[11px] font-semibold text-slate-700">
                              <BookOpen className="h-3 w-3" />
                              {parentExam?.title ?? subj.examId}
                            </span>
                            <span
                              className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${statusBadge.cls}`}
                            >
                              {statusBadge.label}
                            </span>
                          </div>

                          <div>
                            <h3 className="text-lg font-bold text-slate-900">
                              {subj.subjectName}
                            </h3>
                            <p className="text-xs text-slate-600">
                              Faculty: <strong>{subj.facultyName}</strong> (
                              {subj.facultyEmail})
                            </p>
                          </div>

                          {/* Simple 3-step visual progress for Faculty clarity */}
                          <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-medium">
                            <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-700">
                              <CheckCircle2 className="h-3 w-3" />
                              1. Assigned
                            </span>
                            <span className="text-slate-300">→</span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                                subj.questions.length > 0
                                  ? 'bg-emerald-50 text-emerald-700'
                                  : 'bg-amber-50 text-amber-800'
                              }`}
                            >
                              2. {subj.questions.length} Question
                              {subj.questions.length === 1 ? '' : 's'} Prepared (
                              {servedCount} served)
                            </span>
                            <span className="text-slate-300">→</span>
                            <span
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 ${
                                status === 'live'
                                  ? 'bg-emerald-600 text-white'
                                  : status === 'submitted'
                                    ? 'bg-indigo-600 text-white'
                                    : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              3.{' '}
                              {status === 'live'
                                ? 'Live Now'
                                : status === 'submitted'
                                  ? 'Published to Admin'
                                  : 'Not Published Yet'}
                            </span>
                          </div>
                        </div>

                        {/* Role-appropriate Action Buttons */}
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubject(subj);
                              setIsSubjectModalOpen(true);
                            }}
                            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            {isSuperAdmin ? 'Inspect / Edit' : 'Prepare / Edit Questions'}
                          </button>

                          {/* Faculty Publish CTA */}
                          {!isSuperAdmin && status === 'draft' && (
                            <button
                              type="button"
                              disabled={subj.questions.length === 0}
                              onClick={() =>
                                void handleUpdateSubjectStatus(subj, 'submitted')
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Send className="h-3.5 w-3.5" />
                              Publish Paper to Admin
                            </button>
                          )}

                          {/* Super Admin Make Live / Pause Controls */}
                          {isSuperAdmin && status !== 'live' && (
                            <button
                              type="button"
                              disabled={subj.questions.length === 0}
                              onClick={() =>
                                void handleUpdateSubjectStatus(subj, 'live')
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:cursor-not-allowed disabled:opacity-40"
                            >
                              <Rocket className="h-3.5 w-3.5" />
                              Make Live
                            </button>
                          )}

                          {isSuperAdmin && status === 'live' && (
                            <button
                              type="button"
                              onClick={() =>
                                void handleUpdateSubjectStatus(subj, 'submitted')
                              }
                              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
                            >
                              <PauseCircle className="h-3.5 w-3.5" />
                              Pause Live
                            </button>
                          )}

                          {status === 'live' && (
                            <button
                              type="button"
                              onClick={() => void handleCopyUrl(subj.id, shareUrl)}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                            >
                              {copiedId === subj.id ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                                  Copied Link
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  Copy Student Link
                                </>
                              )}
                            </button>
                          )}

                          {isSuperAdmin && (
                            <button
                              type="button"
                              onClick={() => {
                                if (
                                  window.confirm(
                                    `Delete subject "${subj.subjectName}"? Existing student marks remain in analytics.`
                                  )
                                ) {
                                  void deleteSubjectPaper(subj.id);
                                }
                              }}
                              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: ADD FACULTY & ASSIGN SUBJECTS (SUPER ADMIN) */}
        {activeTab === 'faculties' && isSuperAdmin && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateFacultyAndSubject}
              className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:col-span-5"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Add Faculty &amp; Assign Subject
                  </h3>
                  <p className="text-xs text-slate-500">
                    Creates the faculty login and places their assigned subject in their workspace immediately.
                  </p>
                </div>
              </div>

              {facultyMsg && (
                <div
                  className={`rounded-xl border px-3.5 py-2.5 text-xs font-medium ${
                    facultyMsg.type === 'success'
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                      : 'border-rose-200 bg-rose-50 text-rose-800'
                  }`}
                >
                  {facultyMsg.text}
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Shared Exam Event <span className="text-rose-600">*</span>
                </label>
                <select
                  value={facExamId}
                  onChange={(e) => setFacExamId(e.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                >
                  {exams.length === 0 ? (
                    <option value="">Create a Shared Exam first</option>
                  ) : (
                    exams.map((ex) => (
                      <option key={ex.id} value={ex.id}>
                        {ex.title}
                      </option>
                    ))
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Subject Name to Assign <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={facSubjectName}
                  onChange={(e) => setFacSubjectName(e.target.value)}
                  placeholder="e.g. Core Java & OOP"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Faculty Full Name <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={facName}
                  onChange={(e) => setFacName(e.target.value)}
                  placeholder="e.g. Prof. Meera Nair"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Faculty Login Email <span className="text-rose-600">*</span>
                </label>
                <input
                  type="email"
                  required
                  value={facEmail}
                  onChange={(e) => setFacEmail(e.target.value)}
                  placeholder="meera.faculty@teksacademy.com"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700">
                  Temporary Password (min 6 chars) <span className="text-rose-600">*</span>
                </label>
                <input
                  type="text"
                  required
                  minLength={6}
                  value={facPassword}
                  onChange={(e) => setFacPassword(e.target.value)}
                  placeholder="e.g. Faculty@2026"
                  className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 font-mono text-sm text-slate-900"
                />
              </div>

              <button
                type="submit"
                disabled={creatingFaculty || exams.length === 0}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {creatingFaculty
                  ? 'Creating Faculty & Subject...'
                  : 'Create Faculty & Assign Subject'}
              </button>
            </form>

            <div className="space-y-3 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-sm font-bold text-slate-900">
                  Registered Faculty Accounts ({facultyAccounts.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyUrl(
                      'faculty-portal-url',
                      `${window.location.origin}/faculty`
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  {copiedId === 'faculty-portal-url' ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                      Copied Faculty Login URL
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Faculty Login URL
                    </>
                  )}
                </button>
              </div>

              {facultyAccounts.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                  <p className="text-sm font-semibold text-slate-800">
                    No faculty credentials created yet.
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Use the form on the left to create a faculty login and assign their subject.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {facultyAccounts.map((fac) => {
                    const facSubjects = normalizedSubjects.filter(
                      (s) =>
                        s.facultyEmail.trim().toLowerCase() ===
                        fac.email.trim().toLowerCase()
                    );
                    return (
                      <div
                        key={fac.id}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                      >
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-slate-900">{fac.name}</p>
                          <p className="font-mono text-xs text-slate-600">{fac.email}</p>
                          <div className="flex flex-wrap gap-1.5 pt-0.5">
                            {facSubjects.length > 0 ? (
                              facSubjects.map((fs) => (
                                <span
                                  key={fs.id}
                                  className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700"
                                >
                                  {fs.subjectName} ({fs.paperStatus})
                                </span>
                              ))
                            ) : fac.subjectHint ? (
                              <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600">
                                {fac.subjectHint}
                              </span>
                            ) : null}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSubject({
                                id: slugifyExamId('subj'),
                                examId: exams[0]?.id ?? '',
                                subjectName: '',
                                description: '',
                                facultyName: fac.name,
                                facultyEmail: fac.email,
                                defaultQuestionTimeSeconds: 60,
                                paperStatus: 'draft',
                                isActive: false,
                                createdAt: Date.now(),
                                sections: [
                                  {
                                    id: `sec_${Date.now()}`,
                                    title: 'Section 1: Core Questions',
                                    description: '',
                                    sectionTimeLimitSeconds: null,
                                    defaultQuestionTimeSeconds: 60,
                                    questionCountLimit: null,
                                  },
                                ],
                                questions: [],
                              });
                              setIsSubjectModalOpen(true);
                            }}
                            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            + Assign Subject
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              if (
                                window.confirm(
                                  `Remove "${fac.name}" from the directory list?`
                                )
                              ) {
                                void deleteFacultyAccount(fac.id);
                              }
                            }}
                            className="rounded-lg border border-rose-200 px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 3: SHARED EXAM EVENTS (SUPER ADMIN) */}
        {activeTab === 'exams' && isSuperAdmin && (
          <div className="mt-6 space-y-4">
            <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Super Admin Role Lock ({PRIMARY_SUPER_ADMIN_EMAIL})
                  </h3>
                  <p className="text-xs text-slate-500">
                    Only emails listed below can create/edit Shared Exams, add Faculty accounts, or make papers Live. All other accounts sign in strictly as Faculty.
                  </p>
                </div>
                {!isRolesLockedInStore && adminUser.email && (
                  <button
                    type="button"
                    disabled={savingRoles}
                    onClick={() =>
                      void handleLockSuperAdminRoles([
                        PRIMARY_SUPER_ADMIN_EMAIL,
                        adminUser.email!.toLowerCase(),
                      ])
                    }
                    className="shrink-0 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {savingRoles
                      ? 'Saving...'
                      : 'Save Role Lock to Firestore'}
                  </button>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {superAdminEmails.map((em) => (
                  <span
                    key={em}
                    className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs text-slate-800"
                  >
                    {em}
                    {em !== PRIMARY_SUPER_ADMIN_EMAIL && superAdminEmails.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          void handleLockSuperAdminRoles(
                            superAdminEmails.filter((x) => x !== em)
                          )
                        }
                        className="text-slate-400 hover:text-rose-600"
                        title="Remove Co-Admin"
                      >
                        ×
                      </button>
                    )}
                  </span>
                ))}

                <div className="flex items-center gap-1.5">
                  <input
                    type="email"
                    value={newAdminEmailInput}
                    onChange={(e) => setNewAdminEmailInput(e.target.value)}
                    placeholder="Add co-admin email..."
                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs text-slate-900"
                  />
                  <button
                    type="button"
                    disabled={savingRoles || !newAdminEmailInput.trim()}
                    onClick={() => {
                      const next = newAdminEmailInput.trim().toLowerCase();
                      setNewAdminEmailInput('');
                      void handleLockSuperAdminRoles([...superAdminEmails, next]);
                    }}
                    className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                  >
                    Add
                  </button>
                </div>
              </div>
            </div>

            {exams.map((rawExam) => {
              const exam = normalizeExamDefinition(rawExam);
              const attachedSubjects = normalizedSubjects.filter(
                (s) => s.examId === exam.id
              );
              const shareUrl = `${window.location.origin}/exam/${exam.id}`;

              return (
                <div
                  key={exam.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-slate-900">{exam.title}</h3>
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                          exam.isActive
                            ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {exam.isActive ? 'Open' : 'Hidden'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{exam.description}</p>
                    <p className="font-mono text-xs text-slate-500">
                      {attachedSubjects.length} Assigned Subject
                      {attachedSubjects.length === 1 ? '' : 's'} (
                      {attachedSubjects.filter((s) => s.paperStatus === 'live').length} live) •{' '}
                      {exam.maxAttemptsPerStudent
                        ? `Max ${exam.maxAttemptsPerStudent} attempt(s)`
                        : 'Unlimited attempts'}
                      {exam.startsAt ? ` • Opens ${formatTimestamp(exam.startsAt)}` : ''}
                      {exam.endsAt ? ` • Closes ${formatTimestamp(exam.endsAt)}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={() => void handleAddSampleCodingToExam(exam)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      + Add Python &amp; Java Tests
                    </button>
                    <button
                      type="button"
                      disabled={seeding}
                      onClick={() => void handleAddSampleDataScienceToExam(exam)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      + Add Data Science Colab Lab
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyUrl(exam.id, shareUrl)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {copiedId === exam.id ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-600" />
                          Copied Link
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy Exam Link
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() =>
                        void saveExam({ ...exam, isActive: !exam.isActive })
                      }
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      {exam.isActive ? 'Hide Exam' : 'Show Exam'}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingExam(exam);
                        setIsExamModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      Edit Settings
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (
                          window.confirm(
                            `Delete shared exam "${exam.title}"? Existing attempt logs remain in analytics.`
                          )
                        ) {
                          void deleteExam(exam.id);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* TAB 4: STUDENT RESULTS & EXCEL EXPORT */}
        {activeTab === 'analytics' && (
          <div className="mt-6 space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <MetricCard
                label="Total Attempts"
                value={metrics.totalAttempts}
                subtext={`${metrics.uniqueCandidates} unique student${
                  metrics.uniqueCandidates === 1 ? '' : 's'
                }`}
                icon={Users}
              />
              <MetricCard
                label="Average Score"
                value={`${metrics.avgScore}%`}
                subtext="Across filtered results"
                icon={Award}
              />
              <MetricCard
                label="Completion Rate"
                value={`${metrics.completionRate}%`}
                subtext="Cleanly submitted sessions"
                icon={CheckCircle2}
                tone="emerald"
              />
              <MetricCard
                label="Violation Count"
                value={metrics.violationCount}
                subtext="Auto-terminated sessions"
                icon={ShieldAlert}
                tone={metrics.violationCount > 0 ? 'rose' : 'default'}
              />
            </div>

            <AnalyticsCharts attempts={filteredAndSortedAttempts} />

            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by student name, roll no/ID, or subject..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={examFilter}
                  onChange={(e) => setExamFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">All Exams</option>
                  {exams.map((exam) => (
                    <option key={exam.id} value={exam.id}>
                      {exam.title}
                    </option>
                  ))}
                </select>

                <select
                  value={subjectFilter}
                  onChange={(e) => setSubjectFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">
                    {isSuperAdmin ? 'All Subjects' : 'All My Subjects'}
                  </option>
                  {visibleSubjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.subjectName}
                    </option>
                  ))}
                </select>

                <select
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value)}
                  className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="Completed">Completed Only</option>
                  <option value="Auto-Terminated">Auto-Terminated Only</option>
                </select>

                <div className="inline-flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50">
                  <select
                    value={sortField}
                    onChange={(e) => {
                      const nextField = e.target.value as SortField;
                      setSortField(nextField);
                      setSortDirection(
                        nextField === 'percentage' || nextField === 'submittedAt'
                          ? 'desc'
                          : 'asc'
                      );
                    }}
                    aria-label="Sort results by"
                    className="bg-transparent px-3 py-2 text-xs font-semibold text-slate-700 focus:outline-none"
                  >
                    <option value="submittedAt">Sort: Submitted Time</option>
                    <option value="candidateEmail">Sort: Roll Number / ID</option>
                    <option value="examTitle">Sort: Exam &amp; Subject</option>
                    <option value="candidateName">Sort: Student Name</option>
                    <option value="percentage">Sort: Score (%)</option>
                    <option value="totalTimeSeconds">Sort: Time Taken</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'))
                    }
                    title={`Order: ${sortDirection === 'asc' ? 'Ascending' : 'Descending'} (click to flip)`}
                    className="inline-flex items-center gap-1 border-l border-slate-200 bg-white px-2.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                  >
                    <ArrowUpDown className="h-3.5 w-3.5" />
                    {sortDirection === 'asc' ? 'Asc' : 'Desc'}
                  </button>
                </div>

                <button
                  type="button"
                  disabled={filteredAndSortedAttempts.length === 0}
                  onClick={() =>
                    exportMarksSummaryExcel(
                      filteredAndSortedAttempts,
                      isSuperAdmin ? 'institute-marks-sheet' : 'subject-marks-sheet'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-800 disabled:opacity-40"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  Download Excel (.xlsx)
                </button>

                <button
                  type="button"
                  disabled={filteredAndSortedAttempts.length === 0}
                  onClick={() =>
                    exportAllAttemptsExcel(
                      filteredAndSortedAttempts,
                      'all-student-attempts'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  All Attempts (.xlsx)
                </button>

                {isSuperAdmin && (
                  <button
                    type="button"
                    disabled={enrichedAttempts.length === 0}
                    onClick={() =>
                      setDeleteModalState({
                        mode: 'clear-institute',
                        allAttempts: enrichedAttempts,
                        filteredAttempts: filteredAndSortedAttempts,
                        isFiltered:
                          filteredAndSortedAttempts.length < enrichedAttempts.length,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition-colors hover:bg-rose-100 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Clear Institute Results
                  </button>
                )}
              </div>
            </div>

            <AttemptsTable
              attempts={filteredAndSortedAttempts}
              sortField={sortField}
              sortDirection={sortDirection}
              onSort={handleSort}
              onInspect={(attempt) => setInspectedAttempt(attempt)}
              onDeleteAttempt={(attempt) =>
                setDeleteModalState({ mode: 'single-student', attempt })
              }
            />
          </div>
        )}
      </main>

      <CandidateBreakdownModal
        attempt={inspectedAttempt}
        onClose={() => setInspectedAttempt(null)}
        onDeleteAttempt={(attempt) => {
          setInspectedAttempt(null);
          setDeleteModalState({ mode: 'single-student', attempt });
        }}
      />

      <ResultsDeleteModal
        state={deleteModalState}
        onClose={() => setDeleteModalState(null)}
        onConfirmDeleteSingle={handleConfirmDeleteSingle}
        onConfirmClearInstitute={handleConfirmClearInstitute}
      />

      {isExamModalOpen && (
        <ExamManagerModal
          initialExam={editingExam}
          createdByEmail={adminUser.email ?? undefined}
          onClose={() => setIsExamModalOpen(false)}
          onSave={saveExam}
        />
      )}

      {isSubjectModalOpen && (
        <SubjectManagerModal
          initialSubject={editingSubject}
          exams={exams}
          defaultFacultyName={adminUser.displayName}
          defaultFacultyEmail={adminUser.email ?? ''}
          isSuperAdmin={isSuperAdmin}
          onClose={() => setIsSubjectModalOpen(false)}
          onSave={saveSubjectPaper}
        />
      )}
    </div>
  );
}
