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
  Power,
  Database,
  Radio,
  FileSpreadsheet,
  BookOpen,
  GraduationCap,
  CalendarClock,
  UserPlus,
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
  AdminUser,
  createFacultyAuthAccount,
  DEMO_ACCOUNTS,
  fetchSuperAdminEmails,
  loginAdmin,
  logoutAdmin,
  saveSuperAdminEmails,
  subscribeAdminAuth,
} from '../firebase/auth';
import { isFirebaseConfigured } from '../firebase/config';
import {
  deleteAttempt,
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
  SubjectPaper,
} from '../types/exam';
import {
  getEffectiveSubjectQuestionCount,
  normalizeExamDefinition,
  normalizeSubjectPaper,
} from '../utils/examPaper';
import { formatTimestamp } from '../utils/formatters';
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
  const [activeTab, setActiveTab] = useState<AdminTab>('analytics');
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
  const [editingExam, setEditingExam] = useState<ExamDefinition | null>(null);
  const [isExamModalOpen, setIsExamModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<SubjectPaper | null>(null);
  const [isSubjectModalOpen, setIsSubjectModalOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [seeding, setSeeding] = useState(false);

  // Super Admin role & faculty account creation state
  const [superAdminEmails, setSuperAdminEmails] = useState<string[]>([]);
  const [isRolesLockedInStore, setIsRolesLockedInStore] = useState(false);
  const [newAdminEmailInput, setNewAdminEmailInput] = useState('');
  const [savingRoles, setSavingRoles] = useState(false);

  const [facultyAccounts, setFacultyAccounts] = useState<FacultyAccount[]>([]);
  const [facName, setFacName] = useState('');
  const [facEmail, setFacEmail] = useState('');
  const [facPassword, setFacPassword] = useState('');
  const [facSubjectHint, setFacSubjectHint] = useState('');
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
        setActiveTab(user.role === 'super_admin' ? 'exams' : 'subjects');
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

  // Scope Subjects & Attempts strictly to the signed-in faculty unless Super Admin
  const visibleSubjects = useMemo(() => {
    if (isSuperAdmin) return subjects;
    return subjects.filter(
      (s) => s.facultyEmail.trim().toLowerCase() === userEmailLower
    );
  }, [isSuperAdmin, subjects, userEmailLower]);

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

    return [...filtered].sort((a, b) => {
      const mul = sortDirection === 'asc' ? 1 : -1;
      if (sortField === 'percentage') return (a.percentage - b.percentage) * mul;
      if (sortField === 'totalTimeSeconds')
        return (a.totalTimeSeconds - b.totalTimeSeconds) * mul;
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

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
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
    } finally {
      setSavingRoles(false);
    }
  };

  const handleCreateFaculty = async (e: React.FormEvent) => {
    e.preventDefault();
    setFacultyMsg(null);

    const cleanName = facName.trim();
    const cleanEmail = facEmail.trim().toLowerCase();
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

    setCreatingFaculty(true);
    try {
      await createFacultyAuthAccount(cleanEmail, facPassword, cleanName);
      const id = cleanEmail.replace(/[^a-z0-9]/g, '_');
      await saveFacultyAccount({
        id,
        name: cleanName,
        email: cleanEmail,
        subjectHint: facSubjectHint.trim(),
        createdAt: Date.now(),
        createdBy: adminUser?.email ?? undefined,
      });

      setFacultyMsg({
        type: 'success',
        text: `Created Faculty login for ${cleanName} (${cleanEmail}). They can now sign in at ${window.location.origin}/faculty.`,
      });
      setFacName('');
      setFacEmail('');
      setFacPassword('');
      setFacSubjectHint('');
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
      <div className="min-h-screen bg-slate-50">
        <Navbar />
        <main className="mx-auto flex max-w-lg flex-col justify-center px-4 py-12">
          <div className="rounded-2xl border border-slate-200 bg-white p-7 shadow-sm">
            <div className="mb-5 flex items-center gap-3">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-900 text-white">
                <Lock className="h-5 w-5" />
              </div>
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Faculty & Institute Admin Login
                </h1>
                <p className="text-xs text-slate-500">
                  {isFirebaseConfigured
                    ? 'Sign in with your Faculty or Institute Admin Firebase account'
                    : 'Local Demo Mode — test Super Admin or individual Faculty views'}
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
                  Faculty / Admin Email
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="faculty@institute.edu"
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
                  ? 'Super Admin — Create & Manage Exams'
                  : 'Faculty Portal — Subjects, Exams & Results'}
              </h1>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                  isSuperAdmin
                    ? 'bg-slate-900 text-white'
                    : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200'
                }`}
              >
                <GraduationCap className="h-3 w-3" />
                {isSuperAdmin ? 'Super Admin' : 'Faculty'}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-700 ring-1 ring-emerald-200">
                <Radio className="h-3 w-3 animate-pulse" />
                Live Sync
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-500">
              Signed in as <strong className="text-slate-700">{adminUser.displayName}</strong>{' '}
              ({adminUser.email})
              {isSuperAdmin
                ? ' • Create shared exams; faculties upload questions and conduct them'
                : ' • Add your subject questions, conduct exams, and download student marks'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {isSuperAdmin ? (
              <button
                type="button"
                onClick={() => {
                  setEditingExam(null);
                  setIsExamModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800"
              >
                <CalendarClock className="h-4 w-4" />
                New Shared Exam
              </button>
            ) : (
              <button
                type="button"
                disabled={exams.length === 0}
                onClick={() => {
                  setEditingSubject(null);
                  setIsSubjectModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white shadow-sm hover:bg-slate-800 disabled:opacity-50"
              >
                <Plus className="h-4 w-4" />
                Add Subject & Questions
              </button>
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

        {dataError && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            {dataError}
          </div>
        )}

        {isFallbackSample && (
          <div className="mt-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-900">
                Your Firestore database does not have institute exams/subjects saved yet.
              </p>
              <p className="text-xs text-slate-500">
                Seed the sample Shared Exam & 2 Faculty Subjects (AWS Cloud + Python & DSA) to customize or add your own.
              </p>
            </div>
            <button
              type="button"
              disabled={seeding}
              onClick={handleSeedDefaultInstitute}
              className="inline-flex shrink-0 items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Database className="h-3.5 w-3.5" />
              {seeding ? 'Seeding...' : 'Seed Institute Sample Exam'}
            </button>
          </div>
        )}

        {/* Section Tabs */}
        <div className="mt-6 flex items-center gap-2 overflow-x-auto border-b border-slate-200">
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
              Faculty Credentials ({facultyAccounts.length})
              {activeTab === 'faculties' && (
                <motion.div
                  layoutId="adminTabUnderline"
                  className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
                />
              )}
            </button>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('subjects')}
            className={`relative whitespace-nowrap px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === 'subjects'
                ? 'text-slate-900'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {isSuperAdmin ? 'Faculty Subjects Overview' : 'My Subjects & Conduct Exam'} (
            {visibleSubjects.length})
            {activeTab === 'subjects' && (
              <motion.div
                layoutId="adminTabUnderline"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
              />
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('analytics')}
            className={`relative whitespace-nowrap px-4 py-2.5 text-sm font-semibold transition-colors ${
              activeTab === 'analytics'
                ? 'text-slate-900'
                : 'text-slate-500 hover:text-slate-800'
            }`}
          >
            {isSuperAdmin ? 'Institute Results & Analytics' : 'My Student Results & Excel'} (
            {scopedAttempts.length})
            {activeTab === 'analytics' && (
              <motion.div
                layoutId="adminTabUnderline"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-slate-900"
              />
            )}
          </button>
        </div>

        {/* TAB 1: STUDENT MARKS & LIVE ANALYTICS */}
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

            {/* Search, Filter & Excel Download Toolbar */}
            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm lg:flex-row lg:items-center">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search by student name, roll no/ID, department, or subject..."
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
                  title="Download Excel (.xlsx) marks sheet with 1 row per student"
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
                  title="Download every attempt log including violations as Excel (.xlsx)"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  All Attempts (.xlsx)
                </button>
              </div>
            </div>

            <AttemptsTable
              attempts={filteredAndSortedAttempts}
              sortField={sortField}
              sortDirection={sortDirection}
              onSort={handleSort}
              onInspect={(attempt) => setInspectedAttempt(attempt)}
              onDeleteAttempt={(id) => {
                if (window.confirm('Delete this student attempt record?')) {
                  void deleteAttempt(id);
                }
              }}
            />
          </div>
        )}

        {/* TAB 2: FACULTY SUBJECT PAPERS */}
        {activeTab === 'subjects' && (
          <div className="mt-6 space-y-4">
            {!isSuperAdmin && exams.length > 0 && (
              <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Available Shared Exams (Created by Super Admin)
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {exams.map((ex) => (
                    <span
                      key={ex.id}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                        ex.isActive
                          ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      <CalendarClock className="h-3.5 w-3.5" />
                      {ex.title} ({ex.isActive ? 'Open' : 'Inactive'})
                    </span>
                  ))}
                </div>
              </div>
            )}

            {visibleSubjects.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <p className="text-sm font-semibold text-slate-800">
                  {exams.length === 0
                    ? 'Waiting for Super Admin to create a Shared Exam Event.'
                    : isSuperAdmin
                      ? 'No faculty subjects added yet.'
                      : 'No subject papers created under your account yet.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {exams.length === 0
                    ? 'Once the Institute Super Admin creates an Exam Event, faculties can add their subject questions here.'
                    : isSuperAdmin
                      ? 'Faculties log in with their own accounts to add their subjects, upload questions, and conduct exams.'
                      : 'Click "Add Subject & Questions" above to create your subject, upload CSV/JSON questions, and copy your student exam link.'}
                </p>
              </div>
            ) : (
              visibleSubjects.map((rawSubj) => {
                const subj = normalizeSubjectPaper(rawSubj);
                const parentExam = exams.find((e) => e.id === subj.examId);
                const servedCount = getEffectiveSubjectQuestionCount(subj);
                const shareUrl = `${window.location.origin}/exam/${subj.examId}/${subj.id}`;

                return (
                  <div
                    key={subj.id}
                    className="flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:flex-row sm:items-center"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                          <BookOpen className="h-3 w-3" />
                          {parentExam?.title ?? subj.examId}
                        </span>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${
                            subj.isActive
                              ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {subj.isActive ? 'Active' : 'Inactive'}
                        </span>
                      </div>

                      <h3 className="text-base font-bold text-slate-900">
                        {subj.subjectName}
                      </h3>
                      <p className="text-xs text-slate-600">
                        Faculty: <strong>{subj.facultyName}</strong> ({subj.facultyEmail})
                      </p>
                      <p className="font-mono text-xs text-slate-500">
                        {subj.sections.length} Section{subj.sections.length === 1 ? '' : 's'} •{' '}
                        {servedCount} served ({subj.questions.length} in bank) •{' '}
                        {subj.defaultQuestionTimeSeconds}s default/Q
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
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
                            Copy Subject Link
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          void saveSubjectPaper({ ...subj, isActive: !subj.isActive })
                        }
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Power className="h-3.5 w-3.5" />
                        {subj.isActive ? 'Deactivate' : 'Activate'}
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setEditingSubject(subj);
                          setIsSubjectModalOpen(true);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        Edit / Upload Qs
                      </button>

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
                    </div>
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* TAB 3: SHARED EXAM EVENTS (SUPER ADMIN) */}
        {activeTab === 'exams' && isSuperAdmin && (
          <div className="mt-6 space-y-4">
            {/* Super Admin Role Lock / Co-Admin Management */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-900">
                    Super Admin Role Assignment
                  </h3>
                  <p className="text-xs text-slate-500">
                    Only emails listed below can create/edit Shared Exams. All other Firebase Auth accounts sign in strictly as Faculty (to add questions, conduct their exam, and view their own students&apos; marks).
                  </p>
                </div>
                {!isRolesLockedInStore && adminUser.email && (
                  <button
                    type="button"
                    disabled={savingRoles}
                    onClick={() =>
                      void handleLockSuperAdminRoles([
                        adminUser.email!.toLowerCase(),
                      ])
                    }
                    className="shrink-0 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {savingRoles
                      ? 'Saving...'
                      : 'Lock Me as Super Admin (Enable Faculty Scoping)'}
                  </button>
                )}
              </div>

              {isRolesLockedInStore && (
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {superAdminEmails.map((em) => (
                    <span
                      key={em}
                      className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 font-mono text-xs text-slate-800"
                    >
                      {em}
                      {superAdminEmails.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            void handleLockSuperAdminRoles(
                              superAdminEmails.filter((x) => x !== em)
                            )
                          }
                          className="text-slate-400 hover:text-rose-600"
                          title="Remove Super Admin"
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
                        void handleLockSuperAdminRoles([
                          ...superAdminEmails,
                          next,
                        ]);
                      }}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-40"
                    >
                      Add
                    </button>
                  </div>
                </div>
              )}
            </div>

            {exams.map((rawExam) => {
              const exam = normalizeExamDefinition(rawExam);
              const attachedSubjects = subjects.filter((s) => s.examId === exam.id);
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
                        {exam.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600">{exam.description}</p>
                    <p className="font-mono text-xs text-slate-500">
                      {attachedSubjects.length} Faculty Subject
                      {attachedSubjects.length === 1 ? '' : 's'} •{' '}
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
                          Copy Shared Exam Link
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
                      <Power className="h-3.5 w-3.5" />
                      {exam.isActive ? 'Deactivate' : 'Activate'}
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

        {/* TAB 4: FACULTY CREDENTIALS MANAGEMENT (SUPER ADMIN) */}
        {activeTab === 'faculties' && isSuperAdmin && (
          <div className="mt-6 grid gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleCreateFaculty}
              className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4 lg:col-span-5"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-white">
                  <UserPlus className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Create Faculty Login
                  </h3>
                  <p className="text-xs text-slate-500">
                    Create email & password credentials directly—without leaving this dashboard.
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
                  Subject / Department Note (Optional)
                </label>
                <input
                  type="text"
                  value={facSubjectHint}
                  onChange={(e) => setFacSubjectHint(e.target.value)}
                  placeholder="e.g. AWS Cloud & DevOps"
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
                disabled={creatingFaculty}
                className="w-full rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800 disabled:opacity-50"
              >
                {creatingFaculty ? 'Creating Faculty Account...' : 'Create Faculty Account'}
              </button>
            </form>

            <div className="space-y-3 lg:col-span-7">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Registered Faculty Accounts ({facultyAccounts.length})
                </h3>
                <button
                  type="button"
                  onClick={() =>
                    void handleCopyUrl('faculty-portal-url', `${window.location.origin}/faculty`)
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
                    Use the form on the left to generate login credentials for each faculty member.
                  </p>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {facultyAccounts.map((fac) => (
                    <div
                      key={fac.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="text-sm font-bold text-slate-900">{fac.name}</p>
                          {fac.subjectHint && (
                            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
                              {fac.subjectHint}
                            </span>
                          )}
                        </div>
                        <p className="mt-0.5 font-mono text-xs text-slate-600">
                          {fac.email}
                        </p>
                      </div>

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
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      <CandidateBreakdownModal
        attempt={inspectedAttempt}
        onClose={() => setInspectedAttempt(null)}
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
          canEditFacultyEmail={isSuperAdmin}
          onClose={() => setIsSubjectModalOpen(false)}
          onSave={saveSubjectPaper}
        />
      )}
    </div>
  );
}
