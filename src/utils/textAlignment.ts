import { DEFAULT_COURSE_ID } from '../config/languages';
import {
  QUIZ_GROUPS,
  type AlignedParagraph,
  type AlignedToken,
  type CefrLevel,
  type Chapter,
  type ChapterExercises,
  type CompletezItem,
  type ContentBlock,
  type EnabledSectionsMap,
  type ExerciseSectionKey,
  type GrammarTopic,
  type PartNumber,
  type QuizGroup,
  type SectionMetadata,
} from '../types';

export function uid(prefix = 'id'): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}_${Date.now().toString(36)}`;
}

export function createDefaultEnabledSections(): EnabledSectionsMap {
  return {
    comprehension: true,
    reponds: true,
    choixMultiple: true,
    comprehensionChooseForm: false,
    vocabMatching: true,
    completez: true,
    association: false,
    categories: false,
    usefulExpressions: true,
    grammarLesson: true,
    grammarExercises: true,
    transformation: false,
    chooseForm: false,
    written: true,
    reviewPrevious: false,
    miniMission: false,
    afterArticle: false,
  };
}

export function createEmptyExercises(): ChapterExercises {
  return {
    comprehension: [],
    reponds: [],
    choixMultiple: [],
    comprehensionChooseForm: [],
    vocabMatching: [],
    completez: {
      allowWordReuse: false,
      wordBank: [],
      items: [],
    },
    association: [],
    categories: {
      categoryNames: ['Noms', 'Verbes', 'Adjectifs'],
      items: [],
    },
    usefulExpressions: [],
    grammarLesson: [],
    grammarExercises: [],
    transformation: [],
    chooseForm: [],
    written: [
      {
        id: uid('wr'),
        title: '',
        prompt: '',
        consignes: [
          'Utilisez le passé composé.',
          "Utilisez l'imparfait pour les descriptions.",
          'Employez au moins trois expressions étudiées dans ce chapitre.',
        ],
        guidance: '',
        minWords: 60,
        maxWords: 80,
        modelResponse: '',
      },
    ],
    reviewPrevious: [],
    miniMission: {
      title: '',
      scenario: '',
      task: '',
      tips: [],
      minWords: 30,
      maxWords: 50,
      exampleResponse: '',
    },
    afterArticle: {
      title: '',
      blocks: [],
    },
  };
}

export function createEmptyChapter(
  ownerId: string,
  level: CefrLevel = 'B1',
  part: PartNumber = 1,
  chapterNumber = 1,
  courseId: string = DEFAULT_COURSE_ID,
  options?: { bookKey?: string; actId?: string },
): Chapter {
  return {
    id: uid('ch'),
    ownerId,
    courseId,
    ...(options?.bookKey ? { bookKey: options.bookKey } : {}),
    ...(options?.actId ? { actId: options.actId } : {}),
    title: '',
    subtitle: '',
    level,
    part,
    chapterNumber,
    frenchRawText: '',
    englishRawText: '',
    paragraphs: [],
    enabledSections: createDefaultEnabledSections(),
    exercises: createEmptyExercises(),
  };
}

/**
 * Splits French prose into paragraphs and word tokens while preserving existing
 * English glosses for matching French tokens in order where possible.
 */
export function tokenizeFrenchText(
  frenchText: string,
  existingParagraphs: AlignedParagraph[] = [],
): AlignedParagraph[] {
  const rawParagraphs = frenchText
    .split(/\n\s*\n|\n/)
    .map((p) => p.trim())
    .filter((p) => p.length > 0);

  return rawParagraphs.map((paraText, pIdx) => {
    const words = paraText.split(/\s+/).filter(Boolean);
    const prevTokens = existingParagraphs[pIdx]?.tokens ?? [];
    const tokens: AlignedToken[] = words.map((word, wIdx) => {
      const prevMatch = prevTokens[wIdx];
      const keepPrev = prevMatch && prevMatch.fr === word;
      return {
        id: uid('tok'),
        fr: word,
        en: keepPrev ? prevMatch.en : '',
        ...(keepPrev && typeof prevMatch.audioSlow === 'number'
          ? { audioSlow: prevMatch.audioSlow }
          : {}),
        ...(keepPrev && typeof prevMatch.audioNatural === 'number'
          ? { audioNatural: prevMatch.audioNatural }
          : {}),
      };
    });
    return {
      id: existingParagraphs[pIdx]?.id || uid('para'),
      tokens,
    };
  });
}

/**
 * Merges token at `index` with the next token at `index + 1` into a single phrase token.
 */
export function mergeTokensAt(
  paragraphs: AlignedParagraph[],
  paraIdx: number,
  tokenIdx: number,
): AlignedParagraph[] {
  return paragraphs.map((para, pIndex) => {
    if (pIndex !== paraIdx) return para;
    if (tokenIdx < 0 || tokenIdx >= para.tokens.length - 1) return para;

    const current = para.tokens[tokenIdx];
    const next = para.tokens[tokenIdx + 1];
    const combinedEn = [current.en.trim(), next.en.trim()].filter(Boolean).join(' ');
    const merged: AlignedToken = {
      id: current.id,
      fr: `${current.fr} ${next.fr}`.trim(),
      en: combinedEn,
      ...(typeof current.audioSlow === 'number'
        ? { audioSlow: current.audioSlow }
        : typeof next.audioSlow === 'number'
          ? { audioSlow: next.audioSlow }
          : {}),
      ...(typeof current.audioNatural === 'number'
        ? { audioNatural: current.audioNatural }
        : typeof next.audioNatural === 'number'
          ? { audioNatural: next.audioNatural }
          : {}),
    };

    const nextTokens = [
      ...para.tokens.slice(0, tokenIdx),
      merged,
      ...para.tokens.slice(tokenIdx + 2),
    ];

    return { ...para, tokens: nextTokens };
  });
}

/**
 * Splits a multi-word phrase token back into individual whitespace-separated tokens.
 */
export function splitTokenAt(
  paragraphs: AlignedParagraph[],
  paraIdx: number,
  tokenIdx: number,
): AlignedParagraph[] {
  return paragraphs.map((para, pIndex) => {
    if (pIndex !== paraIdx) return para;
    const target = para.tokens[tokenIdx];
    if (!target) return para;

    const parts = target.fr.trim().split(/\s+/).filter(Boolean);
    if (parts.length <= 1) return para;

    const splitTokens: AlignedToken[] = parts.map((part, idx) => ({
      id: idx === 0 ? target.id : uid('tok'),
      fr: part,
      en: idx === 0 ? target.en : '',
      ...(idx === 0 && typeof target.audioSlow === 'number'
        ? { audioSlow: target.audioSlow }
        : {}),
      ...(idx === 0 && typeof target.audioNatural === 'number'
        ? { audioNatural: target.audioNatural }
        : {}),
    }));

    return {
      ...para,
      tokens: [
        ...para.tokens.slice(0, tokenIdx),
        ...splitTokens,
        ...para.tokens.slice(tokenIdx + 1),
      ],
    };
  });
}

/**
 * Splits a paragraph into two paragraphs right after `tokenIdx`.
 */
export function splitParagraphAfterToken(
  paragraphs: AlignedParagraph[],
  paraIdx: number,
  tokenIdx: number,
): AlignedParagraph[] {
  const target = paragraphs[paraIdx];
  if (!target || tokenIdx >= target.tokens.length - 1) return paragraphs;

  const first: AlignedParagraph = {
    id: target.id,
    tokens: target.tokens.slice(0, tokenIdx + 1),
  };
  const second: AlignedParagraph = {
    id: uid('para'),
    tokens: target.tokens.slice(tokenIdx + 1),
  };

  return [
    ...paragraphs.slice(0, paraIdx),
    first,
    second,
    ...paragraphs.slice(paraIdx + 1),
  ];
}

/**
 * Merges paragraph `paraIdx` with the following paragraph `paraIdx + 1`.
 */
export function mergeWithNextParagraph(
  paragraphs: AlignedParagraph[],
  paraIdx: number,
): AlignedParagraph[] {
  if (paraIdx < 0 || paraIdx >= paragraphs.length - 1) return paragraphs;
  const current = paragraphs[paraIdx];
  const next = paragraphs[paraIdx + 1];
  return [
    ...paragraphs.slice(0, paraIdx),
    { id: current.id, tokens: [...current.tokens, ...next.tokens] },
    ...paragraphs.slice(paraIdx + 2),
  ];
}

export function normalizeFrenchAnswer(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .replace(/[’‘`]/g, "'")
    .replace(/\s+/g, ' ');
}

export function stripFrenchDiacritics(value: string): string {
  return normalizeFrenchAnswer(value)
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/œ/g, 'oe')
    .replace(/æ/g, 'ae');
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  const prev = Array.from({ length: n + 1 }, (_, j) => j);
  const curr = new Array<number>(n + 1).fill(0);
  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1] + 1, prev[j] + 1, prev[j - 1] + cost);
    }
    for (let j = 0; j <= n; j++) prev[j] = curr[j];
  }
  return prev[n];
}

export type TypedAnswerResult = 'correct' | 'typo' | 'accent' | 'grammar' | 'empty';

/**
 * Evaluates a learner's typed French answer against the expected answer and any
 * accepted alternatives, distinguishing minor typing/accent slips from actual
 * grammatical mistakes (wrong tense, stem, ending, or auxiliary).
 */
export function evaluateTypedFrenchAnswer(
  userInput: string,
  expectedAnswer: string,
  acceptedAlternatives: string[] = [],
): TypedAnswerResult {
  const normUser = normalizeFrenchAnswer(userInput);
  if (!normUser) return 'empty';

  const candidates = [expectedAnswer, ...acceptedAlternatives]
    .map((c) => c.trim())
    .filter(Boolean);

  if (candidates.length === 0) return 'grammar';

  // Exact normalized match
  for (const cand of candidates) {
    if (normUser === normalizeFrenchAnswer(cand)) {
      return 'correct';
    }
  }

  // Accent / diacritic only mismatch (e.g. "mange" vs "mangé")
  const userNoAccents = stripFrenchDiacritics(normUser);
  for (const cand of candidates) {
    if (userNoAccents === stripFrenchDiacritics(cand)) {
      return 'accent';
    }
  }

  // Minor typing error (1 char off on >= 4-char answer, or 2 chars off on >= 9-char phrase)
  // Avoid flagging genuine French conjugation endings (e.g. "parle" vs "parla", "suis" vs "sais")
  for (const cand of candidates) {
    const normCand = normalizeFrenchAnswer(cand);
    const maxLen = Math.max(normUser.length, normCand.length);
    const dist = levenshteinDistance(userNoAccents, stripFrenchDiacritics(normCand));
    if (
      (maxLen >= 5 && dist === 1 && normUser.slice(-2) === normCand.slice(-2)) ||
      (maxLen >= 10 && dist <= 2)
    ) {
      return 'typo';
    }
  }

  return 'grammar';
}

export function countWords(text: string): number {
  const trimmed = text.trim();
  if (!trimmed) return 0;
  return trimmed.split(/\s+/).length;
}

export function getBlankResponseKey(itemId: string, blankIdx: number): string {
  return blankIdx === 0 ? itemId : `${itemId}__${blankIdx}`;
}

export function splitSentenceBlanks(sentenceWithBlank: string): string[] {
  return sentenceWithBlank.split(/_{2,}/);
}

export function getBlankCount(sentenceWithBlank: string): number {
  return Math.max(1, splitSentenceBlanks(sentenceWithBlank).length - 1);
}

export function getExpectedBlankAnswers(
  sentenceWithBlank: string,
  answer: string,
  answers?: string[],
): string[] {
  const count = getBlankCount(sentenceWithBlank);
  const source =
    Array.isArray(answers) && answers.length > 0 ? answers : [answer || ''];
  return Array.from({ length: count }, (_, idx) => source[idx] ?? '');
}

export function collectCompletezAnswerWords(items: CompletezItem[]): string[] {
  const collected: string[] = [];
  for (const item of items) {
    const ansList = getExpectedBlankAnswers(
      item.sentenceWithBlank,
      item.answer,
      item.answers,
    );
    for (const raw of ansList) {
      const trimmed = raw.trim();
      if (trimmed) collected.push(trimmed);
    }
  }
  return collected;
}

export function syncCompletezWordBank(
  prevItems: CompletezItem[],
  nextItems: CompletezItem[],
  currentWordBank: string[],
  allowWordReuse: boolean,
): string[] {
  const prevCounts = new Map<string, number>();
  for (const word of collectCompletezAnswerWords(prevItems)) {
    prevCounts.set(word, (prevCounts.get(word) || 0) + 1);
  }

  // Keep any manually added extra decoy words not explained by prevItems
  const extraDecoys: string[] = [];
  const consumed = new Map<string, number>();
  for (const word of currentWordBank) {
    const prevAllowed = prevCounts.get(word) || 0;
    const usedSoFar = consumed.get(word) || 0;
    if (usedSoFar < prevAllowed) {
      consumed.set(word, usedSoFar + 1);
    } else if (word.trim()) {
      extraDecoys.push(word.trim());
    }
  }

  const nextAnswerWords = collectCompletezAnswerWords(nextItems);
  if (allowWordReuse) {
    return Array.from(new Set([...nextAnswerWords, ...extraDecoys]));
  }
  return [...nextAnswerWords, ...extraDecoys];
}

export function getGrammarTopicBlocks(topic: GrammarTopic): ContentBlock[] {
  if (Array.isArray(topic.blocks)) {
    return topic.blocks;
  }

  const blocks: ContentBlock[] = [];
  if (topic.explanation && topic.explanation.trim().length > 0) {
    blocks.push({
      id: `${topic.id}_intro`,
      type: 'paragraph',
      text: topic.explanation,
    });
  }

  if (
    Array.isArray(topic.conjugationHeaders) &&
    topic.conjugationHeaders.length > 0 &&
    Array.isArray(topic.conjugationRows) &&
    topic.conjugationRows.length > 0
  ) {
    blocks.push({
      id: `${topic.id}_table`,
      type: 'table',
      hasHeader: true,
      headers: topic.conjugationHeaders,
      rows: topic.conjugationRows,
    });
  }

  return blocks;
}

export function resolveSectionGroup(
  sec: SectionMetadata,
  placements?: Partial<Record<ExerciseSectionKey, QuizGroup>>,
): QuizGroup {
  const custom = placements?.[sec.key];
  if (custom && (QUIZ_GROUPS as readonly string[]).includes(custom)) {
    return custom;
  }
  return sec.group;
}

export interface DynamicSectionGroup {
  groupName: QuizGroup;
  sections: SectionMetadata[];
}

/**
 * Groups quiz sections by their effective category placement (default or custom)
 * in canonical category order and assigns clean alphabetical subsection codes (A, B, C...)
 * whenever a category holds multiple sections.
 */
export function createDefaultQuizBlockData(type: ExerciseSectionKey): unknown {
  switch (type) {
    case 'comprehension':
    case 'reponds':
    case 'choixMultiple':
    case 'comprehensionChooseForm':
    case 'vocabMatching':
    case 'association':
    case 'usefulExpressions':
    case 'grammarLesson':
    case 'grammarExercises':
    case 'transformation':
    case 'chooseForm':
    case 'written':
    case 'reviewPrevious':
      return [];
    case 'completez':
      return { allowWordReuse: false, wordBank: [], items: [] };
    case 'categories':
      return { categoryNames: ['Noms', 'Verbes', 'Adjectifs'], items: [] };
    case 'miniMission':
      return { title: '', scenario: '', task: '', tips: [], minWords: 30, maxWords: 50 };
    case 'afterArticle':
      return { title: '', blocks: [] };
  }
}

export function resolveSectionTitles(
  sec: SectionMetadata,
  overrides?: Partial<Record<ExerciseSectionKey, { frenchTitle?: string; englishSubtitle?: string }>>,
): { frenchTitle: string; englishSubtitle: string } {
  const custom = overrides?.[sec.key];
  return {
    frenchTitle: custom?.frenchTitle?.trim() || sec.frenchTitle,
    englishSubtitle: custom?.englishSubtitle?.trim() || sec.englishSubtitle,
  };
}

export function groupExerciseSections(
  sections: SectionMetadata[],
  placements?: Partial<Record<ExerciseSectionKey, QuizGroup>>,
): DynamicSectionGroup[] {
  const byGroup = new Map<QuizGroup, SectionMetadata[]>();
  for (const g of QUIZ_GROUPS) {
    byGroup.set(g, []);
  }
  for (const sec of sections) {
    const targetGroup = resolveSectionGroup(sec, placements);
    byGroup.get(targetGroup)!.push(sec);
  }

  const groups: DynamicSectionGroup[] = [];
  for (const g of QUIZ_GROUPS) {
    const list = byGroup.get(g)!;
    if (list.length === 0) continue;
    const withCodes = list.map((sec, idx) => ({
      ...sec,
      group: g,
      subsectionCode:
        list.length > 1 ? String.fromCharCode(65 + Math.min(25, idx)) : undefined,
    }));
    groups.push({ groupName: g, sections: withCodes });
  }
  return groups;
}

