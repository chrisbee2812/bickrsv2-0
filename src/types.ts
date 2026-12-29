export type CefrLevel = 'A1' | 'A2' | 'B1' | 'B2' | 'C1' | 'C2';
export type PartNumber = 1 | 2;

export const CEFR_LEVELS: CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

export const LEVEL_PARTS: { level: CefrLevel; part: PartNumber; key: string; label: string; subtitle: string }[] = [
  { level: 'A1', part: 1, key: 'A1-1', label: 'A1 · Part 1', subtitle: 'First Foundations' },
  { level: 'A1', part: 2, key: 'A1-2', label: 'A1 · Part 2', subtitle: 'Everyday Basics' },
  { level: 'A2', part: 1, key: 'A2-1', label: 'A2 · Part 1', subtitle: 'Daily Routines' },
  { level: 'A2', part: 2, key: 'A2-2', label: 'A2 · Part 2', subtitle: 'Past & Future' },
  { level: 'B1', part: 1, key: 'B1-1', label: 'B1 · Part 1', subtitle: 'Independent Stories' },
  { level: 'B1', part: 2, key: 'B1-2', label: 'B1 · Part 2', subtitle: 'Opinions & Nuance' },
  { level: 'B2', part: 1, key: 'B2-1', label: 'B2 · Part 1', subtitle: 'Complex Narratives' },
  { level: 'B2', part: 2, key: 'B2-2', label: 'B2 · Part 2', subtitle: 'Arguments & Style' },
  { level: 'C1', part: 1, key: 'C1-1', label: 'C1 · Part 1', subtitle: 'Advanced Prose' },
  { level: 'C1', part: 2, key: 'C1-2', label: 'C1 · Part 2', subtitle: 'Subtle Idioms' },
  { level: 'C2', part: 1, key: 'C2-1', label: 'C2 · Part 1', subtitle: 'Literary Mastery' },
  { level: 'C2', part: 2, key: 'C2-2', label: 'C2 · Part 2', subtitle: 'Precision & Rhetoric' },
];

export type AudioTrackSpeed = 'slow' | 'natural';

export interface ChapterAudioTrack {
  url: string;
  fileName?: string;
  label?: string;
  duration?: number;
}

export interface ChapterAudio {
  slow?: ChapterAudioTrack;
  natural?: ChapterAudioTrack;
}

export interface AlignedToken {
  id: string;
  fr: string;
  en: string;
  audioSlow?: number;
  audioNatural?: number;
}

export interface AlignedParagraph {
  id: string;
  tokens: AlignedToken[];
}

export type ExerciseSectionKey =
  | 'comprehension'
  | 'reponds'
  | 'choixMultiple'
  | 'comprehensionChooseForm'
  | 'vocabMatching'
  | 'completez'
  | 'association'
  | 'categories'
  | 'usefulExpressions'
  | 'grammarLesson'
  | 'grammarExercises'
  | 'transformation'
  | 'chooseForm'
  | 'written'
  | 'afterArticle';

export const QUIZ_GROUPS = [
  'Compréhension de lecture',
  'Exercices de vocabulaire',
  'Expressions utiles',
  'Grammaire',
  'Production écrite',
  'Article & Notes',
] as const;

export type QuizGroup = (typeof QUIZ_GROUPS)[number];

export interface SectionMetadata {
  key: ExerciseSectionKey;
  frenchTitle: string;
  englishSubtitle: string;
  group: QuizGroup;
  subsectionCode?: string;
}

export const EXERCISE_SECTIONS: SectionMetadata[] = [
  {
    key: 'comprehension',
    frenchTitle: 'Vrai ou Faux',
    englishSubtitle: 'True or false statements',
    group: 'Compréhension de lecture',
    subsectionCode: 'A',
  },
  {
    key: 'reponds',
    frenchTitle: 'Réponds aux questions',
    englishSubtitle: 'Open-ended questions (AI-checked)',
    group: 'Compréhension de lecture',
    subsectionCode: 'B',
  },
  {
    key: 'choixMultiple',
    frenchTitle: 'Choix multiple',
    englishSubtitle: 'Three options per question',
    group: 'Compréhension de lecture',
    subsectionCode: 'C',
  },
  {
    key: 'comprehensionChooseForm',
    frenchTitle: 'Forme correcte',
    englishSubtitle: 'Two-option choice (optional)',
    group: 'Compréhension de lecture',
    subsectionCode: 'D',
  },
  {
    key: 'vocabMatching',
    frenchTitle: 'Associez',
    englishSubtitle: 'Associez le français et l’anglais',
    group: 'Exercices de vocabulaire',
    subsectionCode: 'A',
  },
  {
    key: 'completez',
    frenchTitle: 'Complétez',
    englishSubtitle: 'Complétez les phrases avec le bon mot',
    group: 'Exercices de vocabulaire',
    subsectionCode: 'B',
  },
  {
    key: 'association',
    frenchTitle: 'Association',
    englishSubtitle: 'Match French word to French definition (optional)',
    group: 'Exercices de vocabulaire',
    subsectionCode: 'C',
  },
  {
    key: 'categories',
    frenchTitle: 'Catégories',
    englishSubtitle: 'Sort words into categories (optional)',
    group: 'Exercices de vocabulaire',
    subsectionCode: 'D',
  },
  {
    key: 'usefulExpressions',
    frenchTitle: 'Expressions utiles',
    englishSubtitle: 'French expressions with translation & explanation',
    group: 'Expressions utiles',
  },
  {
    key: 'grammarLesson',
    frenchTitle: 'Grammaire',
    englishSubtitle: 'Explanations in English with examples',
    group: 'Grammaire',
    subsectionCode: 'A',
  },
  {
    key: 'grammarExercises',
    frenchTitle: 'Pratique',
    englishSubtitle: 'Fill-in-the-blank & grammar practice',
    group: 'Grammaire',
    subsectionCode: 'B',
  },
  {
    key: 'transformation',
    frenchTitle: 'Transformation',
    englishSubtitle: 'Change sentences between tenses (optional)',
    group: 'Grammaire',
    subsectionCode: 'C',
  },
  {
    key: 'chooseForm',
    frenchTitle: 'Forme correcte',
    englishSubtitle: 'Choose the right form (optional)',
    group: 'Grammaire',
    subsectionCode: 'D',
  },
  {
    key: 'written',
    frenchTitle: 'Production écrite',
    englishSubtitle: 'Guided writing prompts (AI-checked)',
    group: 'Production écrite',
  },
  {
    key: 'afterArticle',
    frenchTitle: 'Article & Notes',
    englishSubtitle: 'After-chapter article with lists and tables',
    group: 'Article & Notes',
  },
];

export type EnabledSectionsMap = Record<ExerciseSectionKey, boolean>;

export interface TableRow {
  cells: string[];
}

export type ContentBlock =
  | {
      id: string;
      type: 'subheading';
      text: string;
    }
  | {
      id: string;
      type: 'paragraph';
      text: string;
    }
  | {
      id: string;
      type: 'list';
      ordered: boolean;
      items: string[];
    }
  | {
      id: string;
      type: 'table';
      hasHeader: boolean;
      headers: string[];
      rows: TableRow[];
    }
  | {
      id: string;
      type: 'interlinear';
      caption?: string;
      tokens: AlignedToken[];
    };

export interface BookIntroSection {
  id: string;
  title: string;
  subheading?: string;
  enabled: boolean;
  blocks: ContentBlock[];
}

export interface BookData {
  bookKey: string;
  courseId?: string;
  title: string;
  introSections: BookIntroSection[];
  appendixSections?: BookIntroSection[];
}

export interface TrueFalseItem {
  id: string;
  statement: string;
  isTrue: boolean;
  explanation?: string;
}

export interface OpenQuestionItem {
  id: string;
  question: string;
  sampleAnswer: string;
}

export interface MultipleChoiceItem {
  id: string;
  question: string;
  options: [string, string, string];
  correctIndex: 0 | 1 | 2;
}

export interface VocabPairItem {
  id: string;
  french: string;
  english: string;
}

export interface CompletezItem {
  id: string;
  sentenceWithBlank: string;
  answer: string;
  answers?: string[];
}

export interface AssociationItem {
  id: string;
  word: string;
  descriptionFr: string;
}

export interface CategoryWordItem {
  id: string;
  word: string;
  category: string;
}

export interface UsefulExpressionItem {
  id: string;
  french: string;
  english: string;
  note?: string;
}

export interface GrammarExample {
  id: string;
  fr: string;
  en: string;
}

export interface GrammarTopic {
  id: string;
  title: string;
  explanation: string;
  conjugationHeaders?: string[];
  conjugationRows?: TableRow[];
  blocks?: ContentBlock[];
  examples: GrammarExample[];
}

export type GrammarPracticeStyle = 'fillBlank' | 'multipleChoice' | 'rewrite';

export interface GrammarExerciseItem {
  id: string;
  style?: GrammarPracticeStyle;
  sentenceWithBlank: string;
  answer: string;
  answers?: string[];
  options?: string[];
  hint?: string;
}

export interface TransformationItem {
  id: string;
  instruction: string;
  sourceSentence: string;
  targetAnswer: string;
}

export interface ChooseFormItem {
  id: string;
  sentenceWithBlank: string;
  options: string[];
  correctOption: string;
  explanation?: string;
}

export interface WrittenPromptItem {
  id: string;
  prompt: string;
  guidance?: string;
  minWords?: number;
  maxWords?: number;
  modelResponse?: string;
}

export interface AfterArticleData {
  title: string;
  blocks: ContentBlock[];
}

export interface ChapterExercises {
  comprehension: TrueFalseItem[];
  reponds: OpenQuestionItem[];
  choixMultiple: MultipleChoiceItem[];
  comprehensionChooseForm?: ChooseFormItem[];
  vocabMatching: VocabPairItem[];
  completez: {
    allowWordReuse?: boolean;
    wordBank: string[];
    items: CompletezItem[];
  };
  association: AssociationItem[];
  categories: {
    categoryNames: string[];
    items: CategoryWordItem[];
  };
  usefulExpressions: UsefulExpressionItem[];
  grammarLesson: GrammarTopic[];
  grammarExercises: GrammarExerciseItem[];
  transformation: TransformationItem[];
  chooseForm: ChooseFormItem[];
  written: WrittenPromptItem[];
  afterArticle?: AfterArticleData;
  sectionPlacements?: Partial<Record<ExerciseSectionKey, QuizGroup>>;
  sectionIntros?: Partial<Record<ExerciseSectionKey, string>>;
  sectionTitles?: Partial<Record<ExerciseSectionKey, SectionTitleOverride>>;
  customBlocks?: CustomQuizBlock[];
}

export interface SectionTitleOverride {
  frenchTitle?: string;
  englishSubtitle?: string;
}

export interface CustomQuizBlock {
  id: string;
  category: QuizGroup;
  type: ExerciseSectionKey;
  enabled: boolean;
  frenchTitle?: string;
  englishSubtitle?: string;
  introText?: string;
  data: unknown;
}

export interface Chapter {
  id: string;
  ownerId: string;
  courseId?: string;
  title: string;
  subtitle: string;
  level: CefrLevel;
  part: PartNumber;
  chapterNumber: number;
  frenchRawText: string;
  englishRawText: string;
  paragraphs: AlignedParagraph[];
  audio?: ChapterAudio;
  accessTier?: 'free' | 'paid';
  enabledSections: EnabledSectionsMap;
  exercises: ChapterExercises;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SiteInfoPage {
  locale: string;
  title: string;
  subtitle: string;
  sections: BookIntroSection[];
  isPublished?: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AiCorrectionItem {
  original: string;
  corrected: string;
  explanation: string;
}

export interface AiFrenchFeedback {
  verdict: 'excellent' | 'good' | 'needs_work';
  scoreLabel: string;
  comprehensionCheck: string;
  strengths: string;
  corrections: AiCorrectionItem[];
  correctedVersion: string;
  nextTip: string;
  checkedAt?: string;
}

export interface ChapterResponses {
  comprehension?: Record<string, boolean | null>;
  reponds?: Record<string, string>;
  repondsFeedback?: Record<string, AiFrenchFeedback>;
  choixMultiple?: Record<string, number | null>;
  comprehensionChooseForm?: Record<string, string>;
  vocabMatching?: Record<string, string>;
  completez?: Record<string, string>;
  association?: Record<string, string>;
  categories?: Record<string, string>;
  grammarExercises?: Record<string, string>;
  transformation?: Record<string, string>;
  chooseForm?: Record<string, string>;
  written?: Record<string, string>;
  writtenFeedback?: Record<string, AiFrenchFeedback>;
  customBlocks?: Record<string, ChapterResponses>;
}

export interface ChapterProgress {
  ownerId: string;
  chapterId: string;
  responses: ChapterResponses;
  completedSections: ExerciseSectionKey[];
  createdAt?: unknown;
  updatedAt?: unknown;
}
