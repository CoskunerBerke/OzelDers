export interface SiteSettings {
  studentName: string;
  teacherName: string;
  gradeLabel: string;
  welcomeNote: string;
}

export interface VocabItem {
  id: string;
  word: string;
  meaning: string;
  example: string;
  exampleTr?: string;
  note?: string;
}

export interface GrammarTable {
  headers: string[];
  rows: string[][];
}

export interface GrammarSection {
  id: string;
  title: string;
  summary: string;
  formula?: string;
  table?: GrammarTable;
  examples: { en: string; tr: string }[];
  tip?: string;
}

export interface FillBlankItem {
  id: string;
  /** Use ___ for each blank in the sentence */
  sentence: string;
  /** Optional hint shown after or below the sentence, e.g. "(+)" or "(keep)" */
  hint?: string;
  /** Accepted answer per blank; use "|" inside a string for alternatives, e.g. "hasn't got|has not got" */
  answers: string[];
  explanation?: string;
}

export interface MultipleChoiceItem {
  id: string;
  question: string;
  options: string[];
  correctIndex: number;
  explanation?: string;
}

export interface ReadingTrueFalseItem {
  id: string;
  statement: string;
  answer: boolean;
  explanation?: string;
}

export interface ReadingQuestionItem {
  id: string;
  question: string;
  options?: string[];
  correctIndex?: number;
  sampleAnswer?: string;
  acceptedKeywords?: string[];
}

export interface ReadingPassage {
  id: string;
  title: string;
  text: string;
  vocabularyHelp?: { word: string; meaning: string }[];
  trueFalse: ReadingTrueFalseItem[];
  questions: ReadingQuestionItem[];
}

export interface HomeworkUnit {
  id: string;
  title: string;
  subtitle: string;
  topicTag: string;
  /** "en" (default) enables English TTS & True/False labels; "tr" uses Turkish labels & hides English TTS */
  language?: "en" | "tr";
  published: boolean;
  createdAt: string;
  updatedAt: string;
  dueDate?: string;
  teacherNote?: string;
  vocabulary: VocabItem[];
  wordBankForBlanks?: string[];
  grammar: GrammarSection[];
  fillBlanks: FillBlankItem[];
  multipleChoice: MultipleChoiceItem[];
  reading?: ReadingPassage;
}

export interface SubmissionDetail {
  section: "fillBlank" | "multipleChoice" | "readingTF" | "readingQ";
  questionId: string;
  prompt: string;
  studentAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
}

export interface StudentSubmission {
  id: string;
  unitId: string;
  unitTitle: string;
  studentName: string;
  submittedAt: string;
  totalQuestions: number;
  correctCount: number;
  scorePercent: number;
  details: SubmissionDetail[];
}

export type StorageMode = "upstash-redis" | "local-file" | "memory-ephemeral";

export interface SystemStatus {
  storageMode: StorageMode;
  usingDefaultPassword: boolean;
}
