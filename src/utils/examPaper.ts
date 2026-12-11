import {
  ExamDefinition,
  ExamQuestion,
  ExamSection,
  SubjectPaper,
} from '../types/exam';

export interface PaperItem {
  question: ExamQuestion;
  section: ExamSection;
  sectionIndex: number;
  questionIndexInSection: number;
  sectionTotalQuestions: number;
}

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function normalizeSectionsAndQuestions(
  rawSections: ExamSection[] | undefined,
  rawQuestions: ExamQuestion[] | undefined,
  defaultSecTime = 60
): { sections: ExamSection[]; questions: ExamQuestion[] } {
  const sectionsSource =
    Array.isArray(rawSections) && rawSections.length > 0
      ? rawSections
      : [
          {
            id: 'default-section',
            title: 'Section 1: General Assessment',
            description: '',
            sectionTimeLimitSeconds: null,
            defaultQuestionTimeSeconds: defaultSecTime,
            questionCountLimit: null,
          },
        ];

  const sections: ExamSection[] = sectionsSource.map((s) => ({
    ...s,
    sectionTimeLimitSeconds:
      s.sectionTimeLimitSeconds && s.sectionTimeLimitSeconds > 0
        ? s.sectionTimeLimitSeconds
        : null,
    defaultQuestionTimeSeconds: Math.max(
      5,
      Number(s.defaultQuestionTimeSeconds) || defaultSecTime
    ),
    questionCountLimit:
      s.questionCountLimit && s.questionCountLimit > 0 ? s.questionCountLimit : null,
  }));

  const sectionIds = new Set(sections.map((s) => s.id));
  const fallbackSectionId = sections[0].id;

  const questions: ExamQuestion[] = (rawQuestions ?? []).map((q) => ({
    ...q,
    type:
      q.type === 'datascience'
        ? 'datascience'
        : q.type === 'coding'
          ? 'coding'
          : 'mcq',
    sectionId:
      q.sectionId && sectionIds.has(q.sectionId) ? q.sectionId : fallbackSectionId,
    timeLimitSeconds: Math.max(5, Number(q.timeLimitSeconds) || defaultSecTime),
    options: Array.isArray(q.options) ? q.options : [],
    testCases: Array.isArray(q.testCases) ? q.testCases : [],
  }));

  return { sections, questions };
}

export function normalizeExamDefinition(exam: ExamDefinition): ExamDefinition {
  const defaultSecTime = exam.defaultQuestionTimeSeconds || 60;
  const { sections, questions } = normalizeSectionsAndQuestions(
    exam.sections,
    exam.questions,
    defaultSecTime
  );

  return {
    ...exam,
    defaultQuestionTimeSeconds: defaultSecTime,
    maxQuestionsToServe: exam.maxQuestionsToServe ?? null,
    shuffleQuestions: Boolean(exam.shuffleQuestions),
    maxAttemptsPerStudent:
      exam.maxAttemptsPerStudent && exam.maxAttemptsPerStudent > 0
        ? Math.floor(exam.maxAttemptsPerStudent)
        : null,
    startsAt: exam.startsAt && exam.startsAt > 0 ? exam.startsAt : null,
    endsAt: exam.endsAt && exam.endsAt > 0 ? exam.endsAt : null,
    registrationFields: Array.isArray(exam.registrationFields)
      ? exam.registrationFields
      : [],
    sections,
    questions,
  };
}

export function normalizeSubjectPaper(subject: SubjectPaper): SubjectPaper {
  const defaultSecTime = subject.defaultQuestionTimeSeconds || 60;
  const { sections, questions } = normalizeSectionsAndQuestions(
    subject.sections,
    subject.questions,
    defaultSecTime
  );
  const paperStatus =
    subject.paperStatus ?? (subject.isActive ? 'live' : 'draft');

  return {
    ...subject,
    defaultQuestionTimeSeconds: defaultSecTime,
    maxQuestionsToServe: subject.maxQuestionsToServe ?? null,
    shuffleQuestions: Boolean(subject.shuffleQuestions),
    maxAttemptsPerStudent:
      subject.maxAttemptsPerStudent && subject.maxAttemptsPerStudent > 0
        ? Math.floor(subject.maxAttemptsPerStudent)
        : null,
    paperStatus,
    isActive: paperStatus === 'live',
    sections,
    questions,
  };
}

export function buildCandidatePaperFromSections(
  sections: ExamSection[],
  questions: ExamQuestion[],
  shuffleQuestions = false,
  maxQuestionsToServe: number | null = null
): PaperItem[] {
  const items: PaperItem[] = [];

  sections.forEach((section, secIdx) => {
    let secQuestions = questions.filter((q) => q.sectionId === section.id);
    if (secQuestions.length === 0) return;

    if (shuffleQuestions) {
      secQuestions = shuffleArray(secQuestions);
    }

    if (section.questionCountLimit && section.questionCountLimit > 0) {
      secQuestions = secQuestions.slice(0, section.questionCountLimit);
    }

    secQuestions.forEach((question, qIdx) => {
      items.push({
        question,
        section,
        sectionIndex: secIdx,
        questionIndexInSection: qIdx,
        sectionTotalQuestions: secQuestions.length,
      });
    });
  });

  const capped =
    maxQuestionsToServe && maxQuestionsToServe > 0
      ? items.slice(0, maxQuestionsToServe)
      : items;

  const countsBySection = new Map<string, number>();
  for (const item of capped) {
    countsBySection.set(
      item.section.id,
      (countsBySection.get(item.section.id) ?? 0) + 1
    );
  }

  const runningInSection = new Map<string, number>();
  return capped.map((item) => {
    const idxInSec = runningInSection.get(item.section.id) ?? 0;
    runningInSection.set(item.section.id, idxInSec + 1);
    return {
      ...item,
      questionIndexInSection: idxInSec,
      sectionTotalQuestions: countsBySection.get(item.section.id) ?? 1,
    };
  });
}

export function buildCandidatePaperForSubject(rawSubject: SubjectPaper): PaperItem[] {
  const subject = normalizeSubjectPaper(rawSubject);
  return buildCandidatePaperFromSections(
    subject.sections,
    subject.questions,
    Boolean(subject.shuffleQuestions),
    subject.maxQuestionsToServe ?? null
  );
}

export function buildCandidatePaper(rawExam: ExamDefinition): PaperItem[] {
  const exam = normalizeExamDefinition(rawExam);
  return buildCandidatePaperFromSections(
    exam.sections ?? [],
    exam.questions ?? [],
    Boolean(exam.shuffleQuestions),
    exam.maxQuestionsToServe ?? null
  );
}

export function getEffectiveCountFromSections(
  sections: ExamSection[],
  questions: ExamQuestion[],
  maxQuestionsToServe: number | null = null
): number {
  let total = 0;
  for (const sec of sections) {
    const count = questions.filter((q) => q.sectionId === sec.id).length;
    total +=
      sec.questionCountLimit && sec.questionCountLimit > 0
        ? Math.min(count, sec.questionCountLimit)
        : count;
  }
  if (maxQuestionsToServe && maxQuestionsToServe > 0) {
    return Math.min(total, maxQuestionsToServe);
  }
  return total;
}

export function getEffectiveSubjectQuestionCount(rawSubject: SubjectPaper): number {
  const subject = normalizeSubjectPaper(rawSubject);
  return getEffectiveCountFromSections(
    subject.sections,
    subject.questions,
    subject.maxQuestionsToServe ?? null
  );
}

export function getEffectiveQuestionCount(rawExam: ExamDefinition): number {
  const exam = normalizeExamDefinition(rawExam);
  return getEffectiveCountFromSections(
    exam.sections ?? [],
    exam.questions ?? [],
    exam.maxQuestionsToServe ?? null
  );
}
