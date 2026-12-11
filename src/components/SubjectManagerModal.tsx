import { useRef, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  Check,
  Save,
  Upload,
  Download,
  Layers,
  Settings2,
  ListChecks,
  Clock,
  ArrowUp,
  ArrowDown,
  Shuffle,
  Code2,
  BarChart3,
  FileSpreadsheet,
} from 'lucide-react';
import {
  CodingLanguage,
  CodingLanguageSetting,
  CodingTestCase,
  ExamDefinition,
  ExamQuestion,
  ExamSection,
  PaperStatus,
  QuestionType,
  SubjectPaper,
} from '../types/exam';
import {
  DEFAULT_QUESTION_TIME_SECONDS,
  SAMPLE_CODING_QUESTIONS,
  SAMPLE_CODING_SECTIONS,
  SAMPLE_DATASCIENCE_QUESTIONS,
  SAMPLE_DATASCIENCE_SECTIONS,
  SAMPLE_DIRTY_DATASET_CSV,
} from '../data/sampleExams';
import { inspectDatasetContent } from '../utils/datasetPreview';
import { slugifyExamId } from '../utils/formatters';
import { normalizeSubjectPaper } from '../utils/examPaper';
import { DEFAULT_STARTER_CODE } from '../utils/codeRunner';
import {
  parseQuestionsFromFileContent,
  SAMPLE_CSV_TEMPLATE,
  SAMPLE_JSON_TEMPLATE,
} from '../utils/questionFileParser';

interface SubjectManagerModalProps {
  initialSubject: SubjectPaper | null;
  exams: ExamDefinition[];
  defaultFacultyName: string;
  defaultFacultyEmail: string;
  isSuperAdmin: boolean;
  onClose: () => void;
  onSave: (subject: SubjectPaper) => Promise<void>;
}

type ModalTab = 'questions' | 'sections' | 'settings';

function createDefaultSection(defaultTime: number, index = 1): ExamSection {
  return {
    id: `sec_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    title: `Section ${index}: General`,
    description: '',
    sectionTimeLimitSeconds: null,
    defaultQuestionTimeSeconds: defaultTime,
    questionCountLimit: null,
  };
}

function createEmptyQuestion(sectionId: string, defaultTime: number): ExamQuestion {
  return {
    id: `q_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sectionId,
    type: 'mcq',
    question: '',
    options: ['', '', '', ''],
    correctIndex: 0,
    timeLimitSeconds: defaultTime,
    category: 'General',
  };
}

function createEmptyCodingQuestion(
  sectionId: string,
  language: CodingLanguageSetting = 'both'
): ExamQuestion {
  const initialLang: CodingLanguage = language === 'java' ? 'java' : 'python';
  return {
    id: `code_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sectionId,
    type: 'coding',
    language,
    defaultLanguage: initialLang,
    question: '',
    options: [],
    correctIndex: 0,
    starterCode: language === 'both' ? '' : DEFAULT_STARTER_CODE[initialLang],
    solutionCode: '',
    testCases: [
      {
        id: `tc_${Date.now()}_1`,
        input: '',
        expectedOutput: '',
        isHidden: false,
      },
    ],
    timeLimitSeconds: 180,
    category: 'Coding Problem',
  };
}

function createEmptyDataScienceQuestion(sectionId: string): ExamQuestion {
  return {
    id: `ds_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
    sectionId,
    type: 'datascience',
    question: '',
    options: [],
    correctIndex: 0,
    datasetFileName: 'dataset.csv',
    datasetContent: '',
    starterCode: `# Clean and analyze the mounted dataset below\ndf_clean = df.dropna().copy()\n`,
    solutionCode: '',
    testCases: [],
    timeLimitSeconds: 600,
    category: 'Data Cleaning & EDA',
  };
}

function downloadTextFile(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function SubjectManagerModal({
  initialSubject,
  exams,
  defaultFacultyName,
  defaultFacultyEmail,
  isSuperAdmin,
  onClose,
  onSave,
}: SubjectManagerModalProps) {
  const normalizedInitial = initialSubject
    ? normalizeSubjectPaper(initialSubject)
    : null;
  const isEditing = Boolean(normalizedInitial);

  const initialDefaultSec = createDefaultSection(DEFAULT_QUESTION_TIME_SECONDS, 1);

  const [activeTab, setActiveTab] = useState<ModalTab>('questions');
  const [examId, setExamId] = useState(
    normalizedInitial?.examId ?? exams[0]?.id ?? ''
  );
  const [subjectName, setSubjectName] = useState(
    normalizedInitial?.subjectName ?? ''
  );
  const [description, setDescription] = useState(
    normalizedInitial?.description ?? ''
  );
  const [facultyName, setFacultyName] = useState(
    normalizedInitial?.facultyName ?? defaultFacultyName
  );
  const [facultyEmail, setFacultyEmail] = useState(
    normalizedInitial?.facultyEmail ?? defaultFacultyEmail
  );
  const [defaultTime, setDefaultTime] = useState(
    normalizedInitial?.defaultQuestionTimeSeconds ?? DEFAULT_QUESTION_TIME_SECONDS
  );
  const [maxQuestionsToServe, setMaxQuestionsToServe] = useState<string>(
    normalizedInitial?.maxQuestionsToServe
      ? String(normalizedInitial.maxQuestionsToServe)
      : ''
  );
  const [maxAttemptsPerStudent, setMaxAttemptsPerStudent] = useState<string>(
    normalizedInitial?.maxAttemptsPerStudent
      ? String(normalizedInitial.maxAttemptsPerStudent)
      : ''
  );
  const [shuffleQuestions, setShuffleQuestions] = useState<boolean>(
    Boolean(normalizedInitial?.shuffleQuestions)
  );
  const [paperStatus, setPaperStatus] = useState<PaperStatus>(
    normalizedInitial?.paperStatus ?? 'draft'
  );

  const [sections, setSections] = useState<ExamSection[]>(
    normalizedInitial?.sections.length
      ? normalizedInitial.sections
      : [initialDefaultSec]
  );

  const [questions, setQuestions] = useState<ExamQuestion[]>(
    normalizedInitial?.questions.length
      ? normalizedInitial.questions
      : [createEmptyQuestion(initialDefaultSec.id, DEFAULT_QUESTION_TIME_SECONDS)]
  );

  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [uploadMode, setUploadMode] = useState<'append' | 'replace'>('append');
  const [uploadTargetSectionId, setUploadTargetSectionId] = useState<string>(
    normalizedInitial?.sections[0]?.id ?? initialDefaultSec.id
  );
  const [uploadNotice, setUploadNotice] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAddSection = () => {
    setSections((prev) => [
      ...prev,
      createDefaultSection(defaultTime, prev.length + 1),
    ]);
  };

  const handleUpdateSection = (secId: string, patch: Partial<ExamSection>) => {
    setSections((prev) =>
      prev.map((s) => (s.id === secId ? { ...s, ...patch } : s))
    );
  };

  const handleMoveSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= sections.length) return;
    setSections((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleRemoveSection = (secId: string) => {
    if (sections.length <= 1) return;
    const remaining = sections.filter((s) => s.id !== secId);
    const fallbackId = remaining[0].id;
    setSections(remaining);
    setQuestions((prev) =>
      prev.map((q) => (q.sectionId === secId ? { ...q, sectionId: fallbackId } : q))
    );
    if (uploadTargetSectionId === secId) setUploadTargetSectionId(fallbackId);
    if (sectionFilter === secId) setSectionFilter('all');
  };

  const handleApplyTimerToSection = (secId: string, seconds: number) => {
    const safe = Math.max(5, seconds || 60);
    setQuestions((prev) =>
      prev.map((q) => (q.sectionId === secId ? { ...q, timeLimitSeconds: safe } : q))
    );
  };

  const handleApplyDefaultTimerToAll = () => {
    const safe = Math.max(5, Number(defaultTime) || 60);
    setSections((prev) =>
      prev.map((s) => ({ ...s, defaultQuestionTimeSeconds: safe }))
    );
    setQuestions((prev) => prev.map((q) => ({ ...q, timeLimitSeconds: safe })));
  };

  const handleQuestionChange = (qId: string, patch: Partial<ExamQuestion>) => {
    setQuestions((prev) =>
      prev.map((q) => (q.id === qId ? { ...q, ...patch } : q))
    );
  };

  const handleOptionChange = (qId: string, optIdx: number, value: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const nextOptions = [...q.options];
        nextOptions[optIdx] = value;
        return { ...q, options: nextOptions };
      })
    );
  };

  const handleAddQuestion = () => {
    const targetSecId =
      sectionFilter !== 'all'
        ? sectionFilter
        : sections[0]?.id ?? initialDefaultSec.id;
    const sec = sections.find((s) => s.id === targetSecId);
    setQuestions((prev) => [
      ...prev,
      createEmptyQuestion(
        targetSecId,
        sec?.defaultQuestionTimeSeconds ?? defaultTime
      ),
    ]);
  };

  const handleAddCodingQuestion = () => {
    const targetSecId =
      sectionFilter !== 'all'
        ? sectionFilter
        : sections[0]?.id ?? initialDefaultSec.id;
    setQuestions((prev) => [
      ...prev,
      createEmptyCodingQuestion(targetSecId, 'both'),
    ]);
  };

  const handleAddDataScienceQuestion = () => {
    const targetSecId =
      sectionFilter !== 'all'
        ? sectionFilter
        : sections[0]?.id ?? initialDefaultSec.id;
    setQuestions((prev) => [...prev, createEmptyDataScienceQuestion(targetSecId)]);
  };

  const handleLoadSampleDataScienceLab = () => {
    const existingIds = new Set(sections.map((s) => s.id));
    const mergedSections = [...sections];
    const secMap = new Map<string, string>();

    for (const sampleSec of SAMPLE_DATASCIENCE_SECTIONS) {
      if (existingIds.has(sampleSec.id)) {
        secMap.set(sampleSec.id, sampleSec.id);
      } else {
        const newId = `sec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
        mergedSections.push({ ...sampleSec, id: newId });
        secMap.set(sampleSec.id, newId);
      }
    }

    const clonedQuestions: ExamQuestion[] = SAMPLE_DATASCIENCE_QUESTIONS.map((q) => ({
      ...q,
      id: `ds_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sectionId: secMap.get(q.sectionId) ?? mergedSections[0].id,
      testCases: q.testCases?.map((tc) => ({
        ...tc,
        id: `tc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      })),
    }));

    setSections(mergedSections);
    setQuestions((prev) => {
      const isOnlyStarterBlank =
        prev.length === 1 &&
        !prev[0].question.trim() &&
        prev[0].options.every((o) => !o.trim());
      return isOnlyStarterBlank ? clonedQuestions : [...prev, ...clonedQuestions];
    });
    setUploadNotice(
      'Added 2 Data Science Colab Notebook tasks (Data Cleaning + Visualization) with "sales_dirty.csv".'
    );
  };

  const handleDatasetFileUpload = async (
    qId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      let content = '';
      let finalName = file.name;
      if (/\.(xlsx|xls)$/i.test(file.name)) {
        const XLSX = await import('xlsx');
        const buf = await file.arrayBuffer();
        const wb = XLSX.read(buf, { type: 'array' });
        const firstSheet = wb.SheetNames[0];
        if (!firstSheet) {
          setError(`Excel workbook "${file.name}" has no sheets.`);
          return;
        }
        content = XLSX.utils.sheet_to_csv(wb.Sheets[firstSheet]);
        finalName = file.name.replace(/\.(xlsx|xls)$/i, '.csv');
      } else {
        content = await file.text();
      }
      if (content.length > 450_000) {
        setError(
          `Dataset "${finalName}" is too large (${Math.round(
            content.length / 1024
          )} KB). Keep datasets under 450 KB so the exam loads quickly for students.`
        );
        return;
      }
      handleQuestionChange(qId, {
        datasetFileName: finalName,
        datasetContent: content,
      });
      setUploadNotice(`Attached dataset "${finalName}" (${Math.round(content.length / 1024) || 1} KB).`);
    } catch {
      setError(`Could not read dataset file "${file.name}".`);
    } finally {
      e.target.value = '';
    }
  };

  const handleLoadSampleCodingTests = () => {
    const existingIds = new Set(sections.map((s) => s.id));
    const mergedSections = [...sections];
    const secMap = new Map<string, string>();

    for (const sampleSec of SAMPLE_CODING_SECTIONS) {
      if (existingIds.has(sampleSec.id)) {
        secMap.set(sampleSec.id, sampleSec.id);
      } else {
        const newId = `sec_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`;
        mergedSections.push({ ...sampleSec, id: newId });
        secMap.set(sampleSec.id, newId);
      }
    }

    const clonedQuestions: ExamQuestion[] = SAMPLE_CODING_QUESTIONS.map((q) => ({
      ...q,
      id: `code_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      sectionId: secMap.get(q.sectionId) ?? mergedSections[0].id,
      testCases: q.testCases?.map((tc) => ({
        ...tc,
        id: `tc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
      })),
    }));

    setSections(mergedSections);
    setQuestions((prev) => {
      const isOnlyStarterBlank =
        prev.length === 1 &&
        !prev[0].question.trim() &&
        prev[0].options.every((o) => !o.trim());
      return isOnlyStarterBlank ? clonedQuestions : [...prev, ...clonedQuestions];
    });
    setUploadNotice(
      'Added 4 sample Python 3 & Java 21 compiler test questions (with sample + hidden test cases).'
    );
  };

  const handleAddTestCase = (qId: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const nextCases: CodingTestCase[] = [
          ...(q.testCases ?? []),
          {
            id: `tc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
            input: '',
            expectedOutput: '',
            isHidden: false,
          },
        ];
        return { ...q, testCases: nextCases };
      })
    );
  };

  const handleUpdateTestCase = (
    qId: string,
    tcId: string,
    patch: Partial<CodingTestCase>
  ) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        return {
          ...q,
          testCases: (q.testCases ?? []).map((tc) =>
            tc.id === tcId ? { ...tc, ...patch } : tc
          ),
        };
      })
    );
  };

  const handleRemoveTestCase = (qId: string, tcId: string) => {
    setQuestions((prev) =>
      prev.map((q) => {
        if (q.id !== qId) return q;
        const remaining = (q.testCases ?? []).filter((tc) => tc.id !== tcId);
        return q.type === 'datascience' || remaining.length > 0
          ? { ...q, testCases: remaining }
          : q;
      })
    );
  };

  const handleRemoveQuestion = (qId: string) => {
    if (questions.length <= 1) return;
    setQuestions((prev) => prev.filter((q) => q.id !== qId));
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    setUploadNotice(null);
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const content = await file.text();
      const fallbackSection =
        sections.find((s) => s.id === uploadTargetSectionId) ?? sections[0];

      const result = parseQuestionsFromFileContent(
        file.name,
        content,
        fallbackSection,
        Math.max(5, Number(defaultTime) || 60)
      );

      const mergedSections = uploadMode === 'replace' ? [] : [...sections];
      const titleToExistingSection = new Map<string, ExamSection>();
      mergedSections.forEach((s) =>
        titleToExistingSection.set(s.title.trim().toLowerCase(), s)
      );

      const importedSecIdToMergedId = new Map<string, string>();
      for (const impSec of result.sections) {
        const key = impSec.title.trim().toLowerCase();
        const existing = titleToExistingSection.get(key);
        if (existing) {
          importedSecIdToMergedId.set(impSec.id, existing.id);
        } else {
          mergedSections.push(impSec);
          titleToExistingSection.set(key, impSec);
          importedSecIdToMergedId.set(impSec.id, impSec.id);
        }
      }

      const remappedQuestions = result.questions.map((q) => ({
        ...q,
        sectionId:
          importedSecIdToMergedId.get(q.sectionId) ??
          mergedSections[0]?.id ??
          fallbackSection.id,
      }));

      setSections(mergedSections.length ? mergedSections : [fallbackSection]);

      if (uploadMode === 'replace') {
        setQuestions(remappedQuestions);
      } else {
        setQuestions((prev) => {
          const isOnlyStarterBlank =
            prev.length === 1 &&
            !prev[0].question.trim() &&
            prev[0].options.every((o) => !o.trim());
          return isOnlyStarterBlank
            ? remappedQuestions
            : [...prev, ...remappedQuestions];
        });
      }

      const warnText =
        result.warnings.length > 0
          ? ` (${result.warnings.length} skipped rows: ${result.warnings[0]})`
          : '';
      setUploadNotice(
        `Imported ${remappedQuestions.length} questions across ${result.sections.length} section(s) from "${file.name}".${warnText}`
      );
      setSectionFilter('all');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to parse question file.');
    } finally {
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const saveWithStatus = async (targetStatus: PaperStatus) => {
    setError(null);

    if (!examId) {
      setError('Please select which Shared Exam Event this subject belongs to.');
      setActiveTab('settings');
      return;
    }
    if (!subjectName.trim()) {
      setError('Subject Name is required.');
      setActiveTab('settings');
      return;
    }
    if (!facultyName.trim() || !facultyEmail.trim()) {
      setError('Faculty Name and Faculty Email are required.');
      setActiveTab('settings');
      return;
    }

    for (let i = 0; i < sections.length; i++) {
      if (!sections[i].title.trim()) {
        setError(`Section ${i + 1} title cannot be empty.`);
        setActiveTab('sections');
        return;
      }
    }

    for (let i = 0; i < questions.length; i++) {
      const q = questions[i];
      if (!q.question.trim()) {
        setError(`Question ${i + 1} prompt cannot be empty.`);
        setActiveTab('questions');
        return;
      }
      if (q.type === 'coding') {
        const cases = q.testCases ?? [];
        if (cases.length === 0 || cases.some((tc) => !tc.expectedOutput.trim())) {
          setError(
            `Coding Question ${i + 1} needs at least 1 test case with Expected Output.`
          );
          setActiveTab('questions');
          return;
        }
      } else if (q.type === 'datascience') {
        if (!q.datasetContent?.trim()) {
          setError(
            `Data Science Question ${i + 1} needs an uploaded or pasted CSV/JSON dataset.`
          );
          setActiveTab('questions');
          return;
        }
        const cases = q.testCases ?? [];
        if (cases.some((tc) => !tc.expectedOutput.trim())) {
          setError(
            `Data Science Question ${i + 1} has an empty Expected Output check—fill it or remove that check.`
          );
          setActiveTab('questions');
          return;
        }
      } else if (q.options.some((opt) => !opt.trim())) {
        setError(`All options in Question ${i + 1} must be filled in.`);
        setActiveTab('questions');
        return;
      }
      if (q.timeLimitSeconds < 5) {
        setError(`Question ${i + 1} timer must be at least 5 seconds.`);
        setActiveTab('questions');
        return;
      }
    }

    const parsedMaxQuestions = maxQuestionsToServe.trim()
      ? Math.max(1, Number(maxQuestionsToServe))
      : null;
    const parsedMaxAttempts = maxAttemptsPerStudent.trim()
      ? Math.max(1, Math.floor(Number(maxAttemptsPerStudent)))
      : null;

    setSaving(true);
    try {
      const payload: SubjectPaper = {
        id: normalizedInitial?.id ?? slugifyExamId(`subj-${subjectName}`),
        examId,
        subjectName: subjectName.trim(),
        description: description.trim(),
        facultyName: facultyName.trim(),
        facultyEmail: facultyEmail.trim().toLowerCase(),
        defaultQuestionTimeSeconds: Math.max(5, Number(defaultTime) || 60),
        maxQuestionsToServe: parsedMaxQuestions,
        maxAttemptsPerStudent: parsedMaxAttempts,
        shuffleQuestions,
        paperStatus: targetStatus,
        isActive: targetStatus === 'live',
        createdAt: normalizedInitial?.createdAt ?? Date.now(),
        sections: sections.map((s) => ({
          ...s,
          title: s.title.trim(),
          description: s.description?.trim() ?? '',
          sectionTimeLimitSeconds:
            s.sectionTimeLimitSeconds && s.sectionTimeLimitSeconds > 0
              ? Math.round(s.sectionTimeLimitSeconds)
              : null,
          defaultQuestionTimeSeconds: Math.max(
            5,
            Number(s.defaultQuestionTimeSeconds) || defaultTime
          ),
          questionCountLimit:
            s.questionCountLimit && s.questionCountLimit > 0
              ? Math.round(s.questionCountLimit)
              : null,
        })),
        questions: questions.map((q) => {
          const normalizedType: QuestionType =
            q.type === 'datascience'
              ? 'datascience'
              : q.type === 'coding'
                ? 'coding'
                : 'mcq';
          const isCodeOrDs =
            normalizedType === 'coding' || normalizedType === 'datascience';
          return {
            ...q,
            type: normalizedType,
            question: q.question.trim(),
            category: q.category?.trim() || subjectName.trim(),
            options: isCodeOrDs ? [] : q.options.map((o) => o.trim()),
            testCases: isCodeOrDs ? q.testCases ?? [] : [],
            timeLimitSeconds: Math.max(5, Number(q.timeLimitSeconds) || defaultTime),
          };
        }),
      };

      await onSave(payload);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save subject paper.');
    } finally {
      setSaving(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await saveWithStatus(paperStatus);
  };

  const visibleQuestions =
    sectionFilter === 'all'
      ? questions
      : questions.filter((q) => q.sectionId === sectionFilter);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
          <div>
            <h2 className="text-lg font-bold text-slate-900">
              {isEditing
                ? `Edit Subject Paper — ${normalizedInitial?.subjectName}`
                : 'Add Subject & Question Paper'}
            </h2>
            <p className="text-xs text-slate-500">
              Attach your subject questions to a shared institute exam event with custom sections & timers.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Header Info Strip (Read-only for Faculty so they never feel overwhelmed) */}
        {isSuperAdmin ? (
          <div className="grid gap-3 border-b border-slate-200 bg-slate-50/80 px-6 py-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Shared Exam Event
              </label>
              <select
                value={examId}
                onChange={(e) => setExamId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              >
                {exams.map((ex) => (
                  <option key={ex.id} value={ex.id}>
                    {ex.title}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Subject Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={subjectName}
                onChange={(e) => setSubjectName(e.target.value)}
                placeholder="e.g. Database Management Systems"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-900"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600">
                Faculty Name <span className="text-rose-600">*</span>
              </label>
              <input
                type="text"
                value={facultyName}
                onChange={(e) => setFacultyName(e.target.value)}
                placeholder="e.g. Prof. Meera Nair"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900"
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50 px-6 py-3 text-xs">
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-white px-2.5 py-1 font-semibold text-slate-800 ring-1 ring-slate-200">
                Exam: {exams.find((e) => e.id === examId)?.title ?? examId}
              </span>
              <span className="rounded-md bg-slate-900 px-2.5 py-1 font-semibold text-white">
                Subject: {subjectName}
              </span>
            </div>
            <span className="text-slate-500">Faculty: {facultyName}</span>
          </div>
        )}

        {/* Modal Tabs */}
        <div className="flex items-center gap-1 border-b border-slate-200 bg-slate-50 px-6 pt-2">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
              activeTab === 'questions'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <ListChecks className="h-3.5 w-3.5" />
            Questions & File Upload ({questions.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sections')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
              activeTab === 'sections'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            Sections & Timers ({sections.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`inline-flex items-center gap-1.5 border-b-2 px-4 py-2.5 text-xs font-semibold transition-colors ${
              activeTab === 'settings'
                ? 'border-slate-900 text-slate-900'
                : 'border-transparent text-slate-500 hover:text-slate-800'
            }`}
          >
            <Settings2 className="h-3.5 w-3.5" />
            Paper Limits & Faculty Details
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-1 flex-col overflow-hidden">
          <div className="flex-1 space-y-6 overflow-y-auto p-6">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
                {error}
              </div>
            )}

            {uploadNotice && (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
                {uploadNotice}
              </div>
            )}

            {/* TAB 1: SETTINGS */}
            {activeTab === 'settings' && (
              <div className="space-y-5">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-semibold text-slate-700">
                      Subject Description (Shown to students on subject card)
                    </label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Topics covered in this subject paper..."
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700">
                      Faculty Email (Used to scope your results)
                    </label>
                    <input
                      type="email"
                      value={facultyEmail}
                      disabled={!isSuperAdmin}
                      onChange={(e) => setFacultyEmail(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm text-slate-900 disabled:bg-slate-100 disabled:text-slate-600"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
                    <label className="block text-xs font-semibold text-slate-800">
                      Max Attempts Per Student (For This Subject)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={maxAttemptsPerStudent}
                      onChange={(e) => setMaxAttemptsPerStudent(e.target.value)}
                      placeholder="Inherit exam / Unlimited"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-mono text-xs text-slate-900"
                    />
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <label className="block text-xs font-semibold text-slate-800">
                      Default Timer Per Question (seconds)
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={5}
                        max={600}
                        value={defaultTime}
                        onChange={(e) => setDefaultTime(Number(e.target.value))}
                        className="w-28 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                      />
                      <button
                        type="button"
                        onClick={handleApplyDefaultTimerToAll}
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        Apply to all {questions.length} Qs
                      </button>
                    </div>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
                    <label className="block text-xs font-semibold text-slate-800">
                      Number of Questions to Serve
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={500}
                      value={maxQuestionsToServe}
                      onChange={(e) => setMaxQuestionsToServe(e.target.value)}
                      placeholder={`All (${questions.length} in bank)`}
                      className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm text-slate-900"
                    />
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs font-semibold text-slate-800">
                    <input
                      type="checkbox"
                      checked={shuffleQuestions}
                      onChange={(e) => setShuffleQuestions(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                    />
                    <Shuffle className="h-4 w-4 text-slate-600" />
                    Shuffle questions within each section per student
                  </label>

                  {isSuperAdmin ? (
                    <div className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5">
                      <span className="text-xs font-semibold text-slate-800">
                        Paper Status
                      </span>
                      <select
                        value={paperStatus}
                        onChange={(e) =>
                          setPaperStatus(e.target.value as PaperStatus)
                        }
                        className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-900"
                      >
                        <option value="draft">Preparing (Draft)</option>
                        <option value="submitted">Submitted by Faculty</option>
                        <option value="live">Live for Students</option>
                      </select>
                    </div>
                  ) : (
                    <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-xs text-slate-600">
                      When your questions are ready, click <strong className="mx-1 text-slate-900">Save &amp; Publish Paper</strong> below so the Super Admin can make it live.
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* TAB 2: SECTIONS */}
            {activeTab === 'sections' && (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">
                      Subject Paper Sections ({sections.length})
                    </h3>
                    <p className="text-xs text-slate-500">
                      Configure independent section timers and question limits for this subject.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleAddSection}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Section
                  </button>
                </div>

                <div className="space-y-3">
                  {sections.map((sec, idx) => {
                    const secQuestionCount = questions.filter(
                      (q) => q.sectionId === sec.id
                    ).length;

                    return (
                      <div
                        key={sec.id}
                        className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <span className="rounded-md bg-slate-900 px-2 py-0.5 font-mono text-xs font-bold text-white">
                              Section {idx + 1}
                            </span>
                            <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-slate-600 ring-1 ring-slate-200">
                              {secQuestionCount} question{secQuestionCount === 1 ? '' : 's'}
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              disabled={idx === 0}
                              onClick={() => handleMoveSection(idx, -1)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-30"
                            >
                              <ArrowUp className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              disabled={idx === sections.length - 1}
                              onClick={() => handleMoveSection(idx, 1)}
                              className="rounded-lg p-1.5 text-slate-500 hover:bg-white disabled:opacity-30"
                            >
                              <ArrowDown className="h-3.5 w-3.5" />
                            </button>
                            {sections.length > 1 && (
                              <button
                                type="button"
                                onClick={() => handleRemoveSection(sec.id)}
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-2">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600">
                              Section Title
                            </label>
                            <input
                              type="text"
                              value={sec.title}
                              onChange={(e) =>
                                handleUpdateSection(sec.id, { title: e.target.value })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600">
                              Description (Optional)
                            </label>
                            <input
                              type="text"
                              value={sec.description ?? ''}
                              onChange={(e) =>
                                handleUpdateSection(sec.id, {
                                  description: e.target.value,
                                })
                              }
                              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                            />
                          </div>
                        </div>

                        <div className="grid gap-3 sm:grid-cols-3">
                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600">
                              Overall Section Timer (seconds)
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={7200}
                              value={sec.sectionTimeLimitSeconds ?? ''}
                              onChange={(e) =>
                                handleUpdateSection(sec.id, {
                                  sectionTimeLimitSeconds: e.target.value
                                    ? Number(e.target.value)
                                    : null,
                                })
                              }
                              placeholder="No cap (per-question only)"
                              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600">
                              Questions to Pick from Section
                            </label>
                            <input
                              type="number"
                              min={0}
                              max={500}
                              value={sec.questionCountLimit ?? ''}
                              onChange={(e) =>
                                handleUpdateSection(sec.id, {
                                  questionCountLimit: e.target.value
                                    ? Number(e.target.value)
                                    : null,
                                })
                              }
                              placeholder={`All (${secQuestionCount})`}
                              className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-slate-900"
                            />
                          </div>

                          <div>
                            <label className="block text-[11px] font-semibold text-slate-600">
                              Default Question Timer (sec)
                            </label>
                            <div className="mt-1 flex items-center gap-1.5">
                              <input
                                type="number"
                                min={5}
                                max={600}
                                value={sec.defaultQuestionTimeSeconds}
                                onChange={(e) =>
                                  handleUpdateSection(sec.id, {
                                    defaultQuestionTimeSeconds: Number(e.target.value),
                                  })
                                }
                                className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-mono text-xs text-slate-900"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  handleApplyTimerToSection(
                                    sec.id,
                                    sec.defaultQuestionTimeSeconds
                                  )
                                }
                                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                Apply to Qs
                              </button>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* TAB 3: QUESTIONS & BULK UPLOAD */}
            {activeTab === 'questions' && (
              <div className="space-y-5">
                <div className="space-y-3 rounded-2xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                        <Upload className="h-4 w-4 text-slate-700" />
                        Upload Subject Questions (.CSV or .JSON)
                      </h3>
                      <p className="mt-0.5 text-xs text-slate-500">
                        Upload your subject&apos;s question bank with options, correct answers, sections, and timers.
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            'subject-questions-template.csv',
                            SAMPLE_CSV_TEMPLATE,
                            'text/csv'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Download className="h-3 w-3" />
                        CSV Template
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          downloadTextFile(
                            'subject-questions-template.json',
                            SAMPLE_JSON_TEMPLATE,
                            'application/json'
                          )
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                      >
                        <Download className="h-3 w-3" />
                        JSON Template
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <select
                      value={uploadMode}
                      onChange={(e) =>
                        setUploadMode(e.target.value as 'append' | 'replace')
                      }
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700"
                    >
                      <option value="append">Append to current questions</option>
                      <option value="replace">Replace existing questions</option>
                    </select>

                    <select
                      value={uploadTargetSectionId}
                      onChange={(e) => setUploadTargetSectionId(e.target.value)}
                      className="rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700"
                    >
                      {sections.map((s) => (
                        <option key={s.id} value={s.id}>
                          Default section: {s.title}
                        </option>
                      ))}
                    </select>

                    <input
                      ref={fileInputRef}
                      type="file"
                      accept=".csv,.json,text/csv,application/json"
                      onChange={handleFileUpload}
                      className="hidden"
                      id="subject-file-upload"
                    />
                    <label
                      htmlFor="subject-file-upload"
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Upload className="h-3.5 w-3.5" />
                      Choose CSV / JSON File
                    </label>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <h3 className="text-sm font-bold text-slate-900">
                      Questions ({visibleQuestions.length})
                    </h3>
                    <select
                      value={sectionFilter}
                      onChange={(e) => setSectionFilter(e.target.value)}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-700"
                    >
                      <option value="all">All Sections ({questions.length})</option>
                      {sections.map((s) => (
                        <option key={s.id} value={s.id}>
                          {s.title} (
                          {questions.filter((q) => q.sectionId === s.id).length})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleAddQuestion}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add MCQ
                    </button>
                    <button
                      type="button"
                      onClick={handleAddCodingQuestion}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-slate-800"
                    >
                      <Code2 className="h-3.5 w-3.5" />
                      Add Coding (Python / Java)
                    </button>
                    <button
                      type="button"
                      onClick={handleAddDataScienceQuestion}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                    >
                      <BarChart3 className="h-3.5 w-3.5" />
                      Add Data Science (Colab)
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSampleCodingTests}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                    >
                      Load Sample Python + Java Tests
                    </button>
                    <button
                      type="button"
                      onClick={handleLoadSampleDataScienceLab}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1.5 text-xs font-semibold text-indigo-800 hover:bg-indigo-100"
                    >
                      Load Sample Data Science Lab
                    </button>
                  </div>
                </div>

                <div className="space-y-3">
                  {visibleQuestions.map((q, idx) => (
                    <div
                      key={q.id}
                      className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-xs font-bold text-slate-700">
                            Q{idx + 1}
                          </span>
                          <select
                            value={q.type ?? 'mcq'}
                            onChange={(e) => {
                              const nextType = e.target.value as QuestionType;
                              if (nextType === 'coding') {
                                const langSetting: CodingLanguageSetting =
                                  q.language ?? 'both';
                                const fallbackLang: CodingLanguage =
                                  langSetting === 'java' ? 'java' : 'python';
                                handleQuestionChange(q.id, {
                                  type: 'coding',
                                  language: langSetting,
                                  defaultLanguage: q.defaultLanguage ?? fallbackLang,
                                  starterCode:
                                    q.starterCode ||
                                    (langSetting === 'both'
                                      ? ''
                                      : DEFAULT_STARTER_CODE[fallbackLang]),
                                  testCases:
                                    q.testCases && q.testCases.length > 0
                                      ? q.testCases
                                      : [
                                          {
                                            id: `tc_${Date.now()}`,
                                            input: '',
                                            expectedOutput: '',
                                            isHidden: false,
                                          },
                                        ],
                                  timeLimitSeconds: Math.max(q.timeLimitSeconds, 180),
                                });
                              } else if (nextType === 'datascience') {
                                handleQuestionChange(q.id, {
                                  type: 'datascience',
                                  datasetFileName: q.datasetFileName || 'dataset.csv',
                                  datasetContent: q.datasetContent || '',
                                  starterCode:
                                    q.starterCode ||
                                    '# Clean and analyze the mounted dataset below\ndf_clean = df.dropna().copy()\n',
                                  testCases: q.testCases ?? [],
                                  timeLimitSeconds: Math.max(q.timeLimitSeconds, 600),
                                });
                              } else {
                                handleQuestionChange(q.id, {
                                  type: 'mcq',
                                  options:
                                    q.options.length >= 2
                                      ? q.options
                                      : ['', '', '', ''],
                                });
                              }
                            }}
                            className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-semibold text-slate-800"
                          >
                            <option value="mcq">MCQ</option>
                            <option value="coding">Coding</option>
                            <option value="datascience">Data Science (Colab)</option>
                          </select>
                          <select
                            value={q.sectionId}
                            onChange={(e) =>
                              handleQuestionChange(q.id, { sectionId: e.target.value })
                            }
                            className="max-w-[220px] rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700"
                          >
                            {sections.map((s) => (
                              <option key={s.id} value={s.id}>
                                {s.title}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="flex items-center gap-2">
                          <input
                            type="text"
                            value={q.category ?? ''}
                            onChange={(e) =>
                              handleQuestionChange(q.id, { category: e.target.value })
                            }
                            placeholder="Topic"
                            className="w-28 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                          />
                          <div className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5 text-slate-400" />
                            <input
                              type="number"
                              min={5}
                              max={3600}
                              value={q.timeLimitSeconds}
                              onChange={(e) =>
                                handleQuestionChange(q.id, {
                                  timeLimitSeconds: Number(e.target.value),
                                })
                              }
                              className="w-16 rounded-lg border border-slate-200 bg-white px-2 py-1 font-mono text-xs text-slate-800"
                            />
                            <span className="text-[11px] text-slate-500">sec</span>
                          </div>
                          {questions.length > 1 && (
                            <button
                              type="button"
                              onClick={() => handleRemoveQuestion(q.id)}
                              className="rounded-lg p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          )}
                        </div>
                      </div>

                      <textarea
                        rows={2}
                        value={q.question}
                        onChange={(e) =>
                          handleQuestionChange(q.id, { question: e.target.value })
                        }
                        placeholder="Enter question prompt..."
                        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
                      />

                      {q.type === 'datascience' ? (
                        (() => {
                          const preview = inspectDatasetContent(
                            q.datasetContent ?? '',
                            q.datasetFileName ?? 'dataset.csv',
                            3
                          );
                          return (
                            <div className="space-y-3 rounded-xl border border-indigo-200 bg-white p-3.5">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="flex items-center gap-2">
                                  <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
                                  <span className="text-xs font-bold text-slate-800">
                                    Faculty Dataset (pandas • numpy • matplotlib • seaborn)
                                  </span>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      handleQuestionChange(q.id, {
                                        datasetFileName: 'sales_dirty.csv',
                                        datasetContent: SAMPLE_DIRTY_DATASET_CSV,
                                      })
                                    }
                                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-2.5 py-1 text-[11px] font-semibold text-indigo-800 hover:bg-indigo-100"
                                  >
                                    Load Sample Dirty CSV
                                  </button>

                                  <input
                                    type="file"
                                    accept=".csv,.tsv,.json,.txt,.xlsx,.xls"
                                    id={`ds-upload-${q.id}`}
                                    onChange={(e) => void handleDatasetFileUpload(q.id, e)}
                                    className="hidden"
                                  />
                                  <label
                                    htmlFor={`ds-upload-${q.id}`}
                                    className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-slate-900 px-3 py-1 text-[11px] font-semibold text-white hover:bg-slate-800"
                                  >
                                    <Upload className="h-3 w-3" />
                                    Upload CSV / Excel / JSON
                                  </label>
                                </div>
                              </div>

                              <div className="grid gap-3 sm:grid-cols-3">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600">
                                    Dataset Filename (used in pd.read_csv)
                                  </label>
                                  <input
                                    type="text"
                                    value={q.datasetFileName ?? 'dataset.csv'}
                                    onChange={(e) =>
                                      handleQuestionChange(q.id, {
                                        datasetFileName: e.target.value,
                                      })
                                    }
                                    placeholder="e.g. sales_dirty.csv"
                                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 font-mono text-xs text-slate-900"
                                  />
                                </div>

                                <div className="sm:col-span-2 flex items-end">
                                  {q.datasetContent?.trim() ? (
                                    <div className="w-full rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-[11px] font-medium text-emerald-900">
                                      Mounted: <strong className="font-mono">{q.datasetFileName || 'dataset.csv'}</strong> •{' '}
                                      {preview.totalRows} rows × {preview.totalCols} cols ({preview.missingCells} missing, {preview.duplicateRows} duplicates)
                                    </div>
                                  ) : (
                                    <div className="w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-[11px] font-medium text-amber-800">
                                      Upload a CSV/JSON file or paste raw CSV data below.
                                    </div>
                                  )}
                                </div>
                              </div>

                              <div>
                                <div className="flex flex-wrap items-center justify-between gap-2">
                                  <label className="block text-[11px] font-semibold text-slate-600">
                                    Dataset Raw CSV / JSON Content
                                  </label>
                                  <label className="flex cursor-pointer items-center gap-1.5 text-[11px] font-medium text-indigo-800">
                                    <input
                                      type="checkbox"
                                      checked={Boolean(q.datasetRequireManualLoad)}
                                      onChange={(e) =>
                                        handleQuestionChange(q.id, {
                                          datasetRequireManualLoad: e.target.checked,
                                        })
                                      }
                                      className="accent-indigo-600"
                                    />
                                    Require student to Copy &amp; Paste/Load dataset into Colab
                                  </label>
                                </div>
                                <textarea
                                  rows={4}
                                  value={q.datasetContent ?? ''}
                                  onChange={(e) =>
                                    handleQuestionChange(q.id, {
                                      datasetContent: e.target.value,
                                    })
                                  }
                                  placeholder="OrderID,Name,Region,Sales&#10;1,Ananya,South,15000&#10;..."
                                  className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-50 p-2 font-mono text-[11px] text-slate-900"
                                />
                              </div>

                              <div className="grid gap-3 sm:grid-cols-2">
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600">
                                    Starter Notebook Cell 2 Code (Optional)
                                  </label>
                                  <textarea
                                    rows={4}
                                    value={q.starterCode ?? ''}
                                    onChange={(e) =>
                                      handleQuestionChange(q.id, {
                                        starterCode: e.target.value,
                                      })
                                    }
                                    placeholder="# Students automatically get pd, np, plt, sns & df loaded in Cell 1..."
                                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-900 p-2.5 font-mono text-xs text-slate-100"
                                  />
                                </div>
                                <div>
                                  <label className="block text-[11px] font-semibold text-slate-600">
                                    Reference Solution (for PDF Answer Key)
                                  </label>
                                  <textarea
                                    rows={4}
                                    value={q.solutionCode ?? ''}
                                    onChange={(e) =>
                                      handleQuestionChange(q.id, {
                                        solutionCode: e.target.value,
                                      })
                                    }
                                    placeholder="Paste clean pandas/matplotlib/seaborn solution..."
                                    className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-900 p-2.5 font-mono text-xs text-emerald-200"
                                  />
                                </div>
                              </div>

                              <div className="space-y-2">
                                <div className="flex items-center justify-between">
                                  <span className="text-xs font-bold text-slate-700">
                                    Optional Output Auto-Checks ({(q.testCases ?? []).length}) — leave 0 for EDA/Plot Review
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => handleAddTestCase(q.id)}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                                  >
                                    <Plus className="h-3 w-3" />
                                    Add Output Check
                                  </button>
                                </div>

                                {(q.testCases ?? []).map((tc, tcIdx) => (
                                  <div
                                    key={tc.id}
                                    className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-12"
                                  >
                                    <div className="sm:col-span-10">
                                      <span className="text-[10px] font-semibold uppercase text-slate-500">
                                        Check #{tcIdx + 1} Expected stdout *
                                      </span>
                                      <textarea
                                        rows={2}
                                        value={tc.expectedOutput}
                                        onChange={(e) =>
                                          handleUpdateTestCase(q.id, tc.id, {
                                            expectedOutput: e.target.value,
                                          })
                                        }
                                        placeholder="e.g. Rows: 10&#10;Total: 215200.00"
                                        className="mt-0.5 w-full rounded border border-slate-200 bg-white p-1.5 font-mono text-[11px] text-slate-900"
                                      />
                                    </div>
                                    <div className="flex flex-col items-end justify-between sm:col-span-2">
                                      <label className="flex items-center gap-1 text-[11px] font-medium text-slate-700">
                                        <input
                                          type="checkbox"
                                          checked={tc.isHidden}
                                          onChange={(e) =>
                                            handleUpdateTestCase(q.id, tc.id, {
                                              isHidden: e.target.checked,
                                            })
                                          }
                                          className="accent-slate-900"
                                        />
                                        Hidden
                                      </label>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveTestCase(q.id, tc.id)}
                                        className="text-[11px] font-semibold text-rose-600 hover:underline"
                                      >
                                        Remove
                                      </button>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          );
                        })()
                      ) : q.type === 'coding' ? (
                        <div className="space-y-3 rounded-xl border border-slate-200 bg-white p-3.5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-semibold text-slate-700">
                                Allowed Language:
                              </span>
                              <select
                                value={q.language ?? 'both'}
                                onChange={(e) => {
                                  const nextLang = e.target.value as CodingLanguageSetting;
                                  handleQuestionChange(q.id, {
                                    language: nextLang,
                                    defaultLanguage:
                                      nextLang === 'java' ? 'java' : 'python',
                                    starterCode:
                                      nextLang === 'both'
                                        ? ''
                                        : DEFAULT_STARTER_CODE[nextLang],
                                  });
                                }}
                                className="rounded-lg border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-semibold text-slate-900"
                              >
                                <option value="both">
                                  Student Choice (Python 3 or Java 17)
                                </option>
                                <option value="python">Python 3 Only (In-Browser)</option>
                                <option value="java">Java Only (Cloud Compiler)</option>
                              </select>
                            </div>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600">
                                Starter Code Template (Optional)
                              </label>
                              <textarea
                                rows={4}
                                value={q.starterCode ?? ''}
                                onChange={(e) =>
                                  handleQuestionChange(q.id, {
                                    starterCode: e.target.value,
                                  })
                                }
                                placeholder="Leave blank for automatic Python & Java starter templates..."
                                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-900 p-2.5 font-mono text-xs text-slate-100"
                              />
                            </div>
                            <div>
                              <label className="block text-[11px] font-semibold text-slate-600">
                                Reference Solution (Optional — for Student PDF Answer Key)
                              </label>
                              <textarea
                                rows={4}
                                value={q.solutionCode ?? ''}
                                onChange={(e) =>
                                  handleQuestionChange(q.id, {
                                    solutionCode: e.target.value,
                                  })
                                }
                                placeholder="Paste working solution for PDF Answer Key..."
                                className="mt-1 w-full rounded-lg border border-slate-200 bg-slate-900 p-2.5 font-mono text-xs text-emerald-200"
                              />
                            </div>
                          </div>

                          <div className="space-y-2">
                            <div className="flex items-center justify-between">
                              <span className="text-xs font-bold text-slate-700">
                                Test Cases ({(q.testCases ?? []).length})
                              </span>
                              <button
                                type="button"
                                onClick={() => handleAddTestCase(q.id)}
                                className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-semibold text-slate-700 hover:bg-slate-100"
                              >
                                <Plus className="h-3 w-3" />
                                Add Test Case
                              </button>
                            </div>

                            {(q.testCases ?? []).map((tc, tcIdx) => (
                              <div
                                key={tc.id}
                                className="grid gap-2 rounded-lg border border-slate-200 bg-slate-50 p-2.5 sm:grid-cols-12"
                              >
                                <div className="sm:col-span-5">
                                  <span className="text-[10px] font-semibold uppercase text-slate-500">
                                    #{tcIdx + 1} Input (stdin)
                                  </span>
                                  <textarea
                                    rows={2}
                                    value={tc.input}
                                    onChange={(e) =>
                                      handleUpdateTestCase(q.id, tc.id, {
                                        input: e.target.value,
                                      })
                                    }
                                    placeholder="e.g. 5&#10;1 2 3 4 6"
                                    className="mt-0.5 w-full rounded border border-slate-200 bg-white p-1.5 font-mono text-[11px] text-slate-900"
                                  />
                                </div>
                                <div className="sm:col-span-5">
                                  <span className="text-[10px] font-semibold uppercase text-slate-500">
                                    Expected Output *
                                  </span>
                                  <textarea
                                    rows={2}
                                    value={tc.expectedOutput}
                                    onChange={(e) =>
                                      handleUpdateTestCase(q.id, tc.id, {
                                        expectedOutput: e.target.value,
                                      })
                                    }
                                    placeholder="e.g. 12"
                                    className="mt-0.5 w-full rounded border border-slate-200 bg-white p-1.5 font-mono text-[11px] text-slate-900"
                                  />
                                </div>
                                <div className="flex flex-col items-end justify-between sm:col-span-2">
                                  <label className="flex items-center gap-1 text-[11px] font-medium text-slate-700">
                                    <input
                                      type="checkbox"
                                      checked={tc.isHidden}
                                      onChange={(e) =>
                                        handleUpdateTestCase(q.id, tc.id, {
                                          isHidden: e.target.checked,
                                        })
                                      }
                                      className="accent-slate-900"
                                    />
                                    Hidden
                                  </label>
                                  {(q.testCases ?? []).length > 1 && (
                                    <button
                                      type="button"
                                      onClick={() => handleRemoveTestCase(q.id, tc.id)}
                                      className="text-[11px] font-semibold text-rose-600 hover:underline"
                                    >
                                      Remove
                                    </button>
                                  )}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ) : (
                        <div className="grid gap-2 sm:grid-cols-2">
                          {q.options.map((opt, optIdx) => {
                            const isCorrect = q.correctIndex === optIdx;
                            return (
                              <div
                                key={optIdx}
                                className={`flex items-center gap-2 rounded-lg border bg-white px-2.5 py-1.5 ${
                                  isCorrect
                                    ? 'border-emerald-500 ring-1 ring-emerald-200'
                                    : 'border-slate-200'
                                }`}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    handleQuestionChange(q.id, { correctIndex: optIdx })
                                  }
                                  className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-xs font-bold transition-colors ${
                                    isCorrect
                                      ? 'bg-emerald-600 text-white'
                                      : 'bg-slate-100 text-slate-500 hover:bg-slate-200'
                                  }`}
                                >
                                  {isCorrect ? (
                                    <Check className="h-3.5 w-3.5" />
                                  ) : (
                                    String.fromCharCode(65 + optIdx)
                                  )}
                                </button>
                                <input
                                  type="text"
                                  value={opt}
                                  onChange={(e) =>
                                    handleOptionChange(q.id, optIdx, e.target.value)
                                  }
                                  placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                                  className="w-full bg-transparent text-xs text-slate-900 focus:outline-none"
                                />
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50 px-6 py-4">
            <p className="text-xs text-slate-500">
              {sections.length} section{sections.length === 1 ? '' : 's'} •{' '}
              {questions.length} question{questions.length === 1 ? '' : 's'} in bank
              {maxQuestionsToServe ? ` (serving ${maxQuestionsToServe})` : ''}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Cancel
              </button>
              {isSuperAdmin ? (
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  <Save className="h-3.5 w-3.5" />
                  {saving ? 'Saving...' : 'Save Subject Paper'}
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() =>
                      void saveWithStatus(
                        paperStatus === 'live' ? 'live' : 'draft'
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-800 hover:bg-slate-100 disabled:opacity-60"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {paperStatus === 'live' ? 'Save Updates' : 'Save Draft'}
                  </button>
                  {paperStatus !== 'live' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void saveWithStatus('submitted')}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-5 py-2 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                    >
                      <Check className="h-3.5 w-3.5" />
                      {saving ? 'Publishing...' : 'Save & Publish Paper'}
                    </button>
                  )}
                </>
              )}
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
