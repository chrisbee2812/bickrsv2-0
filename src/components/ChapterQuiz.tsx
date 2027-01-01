import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  GripVertical,
  Lightbulb,
  Loader2,
  MessageSquare,
  RotateCcw,
  Save,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import {
  EXERCISE_SECTIONS,
  QUIZ_GROUPS,
  type AiFrenchFeedback,
  type Chapter,
  type ChapterResponses,
  type CustomQuizBlock,
  type ExerciseSectionKey,
  type SectionMetadata,
} from '../types';
import {
  countWords,
  createDefaultQuizBlockData,
  evaluateTypedFrenchAnswer,
  getBlankResponseKey,
  getExpectedBlankAnswers,
  getGrammarTopicBlocks,
  normalizeFrenchAnswer,
  resolveSectionGroup,
  resolveSectionTitles,
  splitSentenceBlanks,
  type TypedAnswerResult,
} from '../utils/textAlignment';
import { checkFrenchWithAi } from '../services/aiChecker';
import { AiFeedbackCard } from './AiFeedbackCard';
import { ContentBlocksRenderer } from './ContentBlocksRenderer';
import { RichInlineText } from './RichInlineText';

interface ChapterQuizProps {
  chapter: Chapter;
  initialResponses: ChapterResponses;
  initialCompleted: ExerciseSectionKey[];
  onSaveProgress: (
    responses: ChapterResponses,
    completedSections: ExerciseSectionKey[],
  ) => Promise<void>;
  embeddedMode?: boolean;
  embeddedBlockId?: string;
  resetSignal?: number;
}

const EMPTY_RESPONSES: ChapterResponses = {};
const EMPTY_COMPLETED: ExerciseSectionKey[] = [];

function deterministicShuffle<T>(items: T[], seedStr: string): T[] {
  const arr = [...items];
  let seed = 0;
  for (let i = 0; i < seedStr.length; i++) {
    seed = (seed * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  for (let i = arr.length - 1; i > 0; i--) {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const j = seed % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

type UnifiedQuizEntry =
  | {
      kind: 'builtin';
      id: string;
      sec: SectionMetadata;
      frenchTitle: string;
      englishSubtitle: string;
      introText: string;
      subsectionCode?: string;
    }
  | {
      kind: 'custom';
      id: string;
      block: CustomQuizBlock;
      sec: SectionMetadata;
      frenchTitle: string;
      englishSubtitle: string;
      introText: string;
      subsectionCode?: string;
    };

export const ChapterQuiz: React.FC<ChapterQuizProps> = ({
  chapter,
  initialResponses,
  initialCompleted,
  onSaveProgress,
  embeddedMode = false,
  embeddedBlockId,
  resetSignal = 0,
}) => {
  const [customResetCounts, setCustomResetCounts] = useState<Record<string, number>>({});

  const enabledSections = useMemo(
    () => EXERCISE_SECTIONS.filter((sec) => chapter.enabledSections[sec.key]),
    [chapter.enabledSections],
  );

  const enabledCustomBlocks = useMemo(
    () =>
      embeddedMode
        ? []
        : (chapter.exercises.customBlocks || []).filter((b) => b.enabled),
    [chapter.exercises.customBlocks, embeddedMode],
  );

  const unifiedGroups = useMemo(() => {
    return QUIZ_GROUPS.map((groupName) => {
      const builtins: UnifiedQuizEntry[] = enabledSections
        .filter((sec) => resolveSectionGroup(sec, chapter.exercises.sectionPlacements) === groupName)
        .map((sec) => {
          const titles = resolveSectionTitles(sec, chapter.exercises.sectionTitles);
          return {
            kind: 'builtin' as const,
            id: sec.key,
            sec: { ...sec, group: groupName },
            frenchTitle: titles.frenchTitle,
            englishSubtitle: titles.englishSubtitle,
            introText: chapter.exercises.sectionIntros?.[sec.key]?.trim() || '',
          };
        });

      const customs: UnifiedQuizEntry[] = enabledCustomBlocks
        .filter((b) => b.category === groupName)
        .map((b) => {
          const meta = EXERCISE_SECTIONS.find((s) => s.key === b.type)!;
          return {
            kind: 'custom' as const,
            id: b.id,
            block: b,
            sec: { ...meta, group: groupName },
            frenchTitle: b.frenchTitle?.trim() || meta.frenchTitle,
            englishSubtitle: b.englishSubtitle?.trim() || meta.englishSubtitle,
            introText: b.introText?.trim() || '',
          };
        });

      const entries = [...builtins, ...customs].map((entry, idx, arr) => ({
        ...entry,
        subsectionCode:
          arr.length > 1 ? String.fromCharCode(65 + Math.min(25, idx)) : undefined,
      }));

      return { groupName, entries };
    }).filter((g) => g.entries.length > 0);
  }, [
    enabledSections,
    enabledCustomBlocks,
    chapter.exercises.sectionPlacements,
    chapter.exercises.sectionTitles,
    chapter.exercises.sectionIntros,
  ]);

  const [responses, setResponses] = useState<ChapterResponses>(initialResponses);
  const [completed, setCompleted] = useState<ExerciseSectionKey[]>(initialCompleted);
  const [checkedSections, setCheckedSections] = useState<Record<string, boolean>>({});
  const [revealedModels, setRevealedModels] = useState<Record<string, boolean>>({});
  const [hideExpressionsEn, setHideExpressionsEn] = useState(false);

  // Associez (vocabMatching) drag & click pairing state
  const [selectedVocabFrId, setSelectedVocabFrId] = useState<string | null>(null);
  const [selectedVocabEnWord, setSelectedVocabEnWord] = useState<string | null>(null);
  const [draggedVocabPayload, setDraggedVocabPayload] = useState<{
    word: string;
    fromPairId?: string;
  } | null>(null);
  const [dragOverVocabPairId, setDragOverVocabPairId] = useState<string | null>(null);

  // Association (French-French) click state
  const [selectedAssocWordId, setSelectedAssocWordId] = useState<string | null>(null);

  // Complétez drag & click multi-blank state
  const [activeCompletezBlankKey, setActiveCompletezBlankKey] = useState<string | null>(null);
  const [selectedCompletezWord, setSelectedCompletezWord] = useState<string | null>(null);
  const [draggedCompletezPayload, setDraggedCompletezPayload] = useState<{
    word: string;
    fromBlankKey?: string;
  } | null>(null);
  const [dragOverCompletezBlankKey, setDragOverCompletezBlankKey] = useState<string | null>(null);

  // Catégories drag & click state
  const [selectedCategoryWordId, setSelectedCategoryWordId] = useState<string | null>(null);
  const [draggedCategoryWordId, setDraggedCategoryWordId] = useState<string | null>(null);
  const [dragOverCategory, setDragOverCategory] = useState<string | null>(null);

  // AI check state for Réponds aux questions, Production écrite & Une petite mission
  const [aiCheckingIds, setAiCheckingIds] = useState<Record<string, boolean>>({});
  const [aiErrors, setAiErrors] = useState<Record<string, string>>({});

  // Progressive attempt tracking for typed Pratique & Révision items
  const [practiceAttempts, setPracticeAttempts] = useState<Record<string, number>>({});
  const [practiceFeedback, setPracticeFeedback] = useState<Record<string, TypedAnswerResult>>({});
  const [reviewAttempts, setReviewAttempts] = useState<Record<string, number>>({});
  const [reviewFeedback, setReviewFeedback] = useState<Record<string, TypedAnswerResult>>({});

  const [savingNotice, setSavingNotice] = useState<string | null>(null);
  const responsesRef = useRef<ChapterResponses>(responses);
  const completedRef = useRef<ExerciseSectionKey[]>(completed);

  responsesRef.current = responses;
  completedRef.current = completed;

  useEffect(() => {
    setCheckedSections({});
    setAiCheckingIds({});
    setAiErrors({});
    setRevealedModels({});
    setPracticeAttempts({});
    setPracticeFeedback({});
    setReviewAttempts({});
    setReviewFeedback({});
  }, [chapter.id]);

  useEffect(() => {
    setResponses(initialResponses);
    setCompleted(initialCompleted);
  }, [chapter.id, initialResponses, initialCompleted]);

  useEffect(() => {
    if (embeddedMode && resetSignal > 0) {
      setResponses({});
      setCompleted([]);
      setCheckedSections({});
      setRevealedModels({});
      setAiErrors({});
    }
  }, [embeddedMode, resetSignal]);

  const chapterFrenchContext = useMemo(() => {
    if (chapter.frenchRawText?.trim()) return chapter.frenchRawText;
    return chapter.paragraphs
      .map((p) => p.tokens.map((t) => t.fr).join(' '))
      .join('\n\n');
  }, [chapter.frenchRawText, chapter.paragraphs]);

  const shuffledVocabEnglish = useMemo(
    () =>
      deterministicShuffle(
        chapter.exercises.vocabMatching.map((v) => v.english).filter(Boolean),
        `${chapter.id}_vocab`,
      ),
    [chapter.id, chapter.exercises.vocabMatching],
  );

  const shuffledAssocDescriptions = useMemo(
    () =>
      deterministicShuffle(
        chapter.exercises.association.map((a) => a.descriptionFr).filter(Boolean),
        `${chapter.id}_assoc`,
      ),
    [chapter.id, chapter.exercises.association],
  );

  // Compute remaining available counts for Associez English tiles
  const availableVocabCounts = useMemo(() => {
    const total = new Map<string, number>();
    for (const w of shuffledVocabEnglish) {
      total.set(w, (total.get(w) || 0) + 1);
    }
    const used = new Map<string, number>();
    for (const pair of chapter.exercises.vocabMatching) {
      const assigned = responses.vocabMatching?.[pair.id];
      if (assigned) {
        used.set(assigned, (used.get(assigned) || 0) + 1);
      }
    }
    return { total, used };
  }, [shuffledVocabEnglish, chapter.exercises.vocabMatching, responses.vocabMatching]);

  // Compute used counts for Complétez word bank
  const completezBankStats = useMemo(() => {
    const allowReuse = Boolean(chapter.exercises.completez.allowWordReuse);
    const total = new Map<string, number>();
    for (const word of chapter.exercises.completez.wordBank) {
      total.set(word, (total.get(word) || 0) + 1);
    }
    const used = new Map<string, number>();
    for (const item of chapter.exercises.completez.items) {
      const expectedCount = getExpectedBlankAnswers(
        item.sentenceWithBlank,
        item.answer,
        item.answers,
      ).length;
      for (let bIdx = 0; bIdx < expectedCount; bIdx++) {
        const key = getBlankResponseKey(item.id, bIdx);
        const val = responses.completez?.[key];
        if (val) {
          used.set(val, (used.get(val) || 0) + 1);
        }
      }
    }
    return { allowReuse, total, used };
  }, [chapter.exercises.completez, responses.completez]);

  const persistProgress = async (
    nextResponses: ChapterResponses,
    nextCompleted: ExerciseSectionKey[],
    notice?: string,
  ) => {
    await onSaveProgress(nextResponses, nextCompleted);
    if (notice) {
      setSavingNotice(notice);
      setTimeout(() => setSavingNotice(null), 2200);
    }
  };

  const markChecked = async (
    sectionKey: ExerciseSectionKey,
    nextResponses: ChapterResponses = responsesRef.current,
  ) => {
    setCheckedSections((prev) => ({ ...prev, [sectionKey]: true }));
    const currCompleted = completedRef.current;
    const nextCompleted = currCompleted.includes(sectionKey)
      ? currCompleted
      : [...currCompleted, sectionKey];
    setCompleted(nextCompleted);
    await persistProgress(nextResponses, nextCompleted);
  };

  const resetSection = async (sectionKey: ExerciseSectionKey) => {
    const nextResponses = { ...responses };
    if (sectionKey in nextResponses) {
      delete nextResponses[sectionKey as keyof ChapterResponses];
    }
    if (sectionKey === 'reponds') {
      delete nextResponses.repondsFeedback;
    }
    if (sectionKey === 'written') {
      delete nextResponses.writtenFeedback;
    }
    if (sectionKey === 'miniMission') {
      delete nextResponses.miniMissionFeedback;
    }
    if (sectionKey === 'grammarExercises') {
      setPracticeAttempts({});
      setPracticeFeedback({});
    }
    if (sectionKey === 'reviewPrevious') {
      setReviewAttempts({});
      setReviewFeedback({});
    }
    const nextCompleted = completed.filter((k) => k !== sectionKey);
    setResponses(nextResponses);
    setCompleted(nextCompleted);
    setCheckedSections((prev) => ({ ...prev, [sectionKey]: false }));
    await persistProgress(nextResponses, nextCompleted);
  };

  const assignVocabPair = (targetPairId: string, word: string, fromPairId?: string) => {
    setResponses((prev) => {
      const nextMap = { ...(prev.vocabMatching || {}) };
      const displacedTargetWord = nextMap[targetPairId];
      nextMap[targetPairId] = word;
      if (fromPairId && fromPairId !== targetPairId) {
        if (displacedTargetWord) {
          nextMap[fromPairId] = displacedTargetWord;
        } else {
          delete nextMap[fromPairId];
        }
      }
      return { ...prev, vocabMatching: nextMap };
    });
    setSelectedVocabFrId(null);
    setSelectedVocabEnWord(null);
  };

  const assignCompletezBlank = (
    targetBlankKey: string,
    word: string,
    fromBlankKey?: string,
  ) => {
    setResponses((prev) => {
      const nextMap = { ...(prev.completez || {}) };
      const existingAtTarget = nextMap[targetBlankKey];
      nextMap[targetBlankKey] = word;
      if (fromBlankKey && fromBlankKey !== targetBlankKey) {
        if (existingAtTarget) {
          nextMap[fromBlankKey] = existingAtTarget;
        } else {
          delete nextMap[fromBlankKey];
        }
      }
      return { ...prev, completez: nextMap };
    });
    setSelectedCompletezWord(null);
    setActiveCompletezBlankKey(null);
  };

  const handleCheckRepondsItemWithAi = async (itemId: string) => {
    const item = chapter.exercises.reponds.find((x) => x.id === itemId);
    const studentAnswer = responsesRef.current.reponds?.[itemId]?.trim() || '';
    if (!item) return;
    if (!studentAnswer) {
      setAiErrors((prev) => ({
        ...prev,
        [itemId]: 'Write your answer in French first, then click Check with AI.',
      }));
      return;
    }

    setAiErrors((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setAiCheckingIds((prev) => ({ ...prev, [itemId]: true }));

    try {
      const feedback: AiFrenchFeedback = await checkFrenchWithAi({
        mode: 'reponds',
        level: chapter.level,
        chapterTitle: chapter.title,
        chapterFrenchText: chapterFrenchContext,
        questionOrPrompt: item.question.trim() || 'Open reading comprehension question',
        sampleOrModelAnswer: item.sampleAnswer,
        studentAnswer,
      });

      const latest = responsesRef.current;
      const nextResponses: ChapterResponses = {
        ...latest,
        repondsFeedback: {
          ...(latest.repondsFeedback || {}),
          [itemId]: feedback,
        },
      };
      setResponses(nextResponses);
      try {
        await markChecked('reponds', nextResponses);
      } catch {
        // Keep AI feedback visible even if cloud progress sync fails
      }
    } catch (err) {
      setAiErrors((prev) => ({
        ...prev,
        [itemId]:
          err instanceof Error ? err.message : 'Unable to evaluate answer with AI right now.',
      }));
    } finally {
      setAiCheckingIds((prev) => ({ ...prev, [itemId]: false }));
    }
  };

  const handleCheckWrittenItemWithAi = async (itemId: string) => {
    const item = chapter.exercises.written.find((x) => x.id === itemId);
    const studentAnswer = responsesRef.current.written?.[itemId]?.trim() || '';
    if (!item) return;
    if (!studentAnswer) {
      setAiErrors((prev) => ({
        ...prev,
        [itemId]: 'Write your French text first, then click Check with AI.',
      }));
      return;
    }

    const prevFeedback = responsesRef.current.writtenFeedback?.[itemId];
    const nextAttempt = (prevFeedback?.attemptNumber || 0) + 1;
    const prevScore = prevFeedback?.overallScore;
    const chapterExpressions = chapter.exercises.usefulExpressions
      .filter((e) => e.french.trim())
      .map((e) => (e.english.trim() ? `${e.french} (${e.english})` : e.french));

    setAiErrors((prev) => {
      const next = { ...prev };
      delete next[itemId];
      return next;
    });
    setAiCheckingIds((prev) => ({ ...prev, [itemId]: true }));

    try {
      const feedback: AiFrenchFeedback = await checkFrenchWithAi({
        mode: 'written',
        level: chapter.level,
        chapterTitle: chapter.title,
        chapterFrenchText: chapterFrenchContext,
        chapterExpressions,
        questionOrPrompt: [item.title, item.prompt].filter(Boolean).join(' — ') || 'Guided French writing exercise',
        consignes: item.consignes,
        guidance: item.guidance,
        minWords: item.minWords,
        maxWords: item.maxWords,
        sampleOrModelAnswer: item.modelResponse,
        studentAnswer,
        attemptNumber: nextAttempt,
        previousScore: prevScore,
      });

      const latest = responsesRef.current;
      const nextResponses: ChapterResponses = {
        ...latest,
        writtenFeedback: {
          ...(latest.writtenFeedback || {}),
          [itemId]: feedback,
        },
      };
      setResponses(nextResponses);
      try {
        await markChecked('written', nextResponses);
      } catch {
        // Keep AI feedback visible even if cloud progress sync fails
      }
    } catch (err) {
      setAiErrors((prev) => ({
        ...prev,
        [itemId]:
          err instanceof Error ? err.message : 'Unable to evaluate writing with AI right now.',
      }));
    } finally {
      setAiCheckingIds((prev) => ({ ...prev, [itemId]: false }));
    }
  };

  const handleCheckMiniMissionWithAi = async () => {
    const mission = chapter.exercises.miniMission;
    const studentAnswer = responsesRef.current.miniMission?.trim() || '';
    const errKey = '__miniMission__';
    if (!mission) return;
    if (!studentAnswer) {
      setAiErrors((prev) => ({
        ...prev,
        [errKey]: 'Write your message in French first, then click Check with AI.',
      }));
      return;
    }

    const prevFeedback = responsesRef.current.miniMissionFeedback;
    const nextAttempt = (prevFeedback?.attemptNumber || 0) + 1;

    setAiErrors((prev) => {
      const next = { ...prev };
      delete next[errKey];
      return next;
    });
    setAiCheckingIds((prev) => ({ ...prev, [errKey]: true }));

    try {
      const feedback: AiFrenchFeedback = await checkFrenchWithAi({
        mode: 'mission',
        level: chapter.level,
        chapterTitle: chapter.title,
        chapterFrenchText: chapterFrenchContext,
        questionOrPrompt: [mission.title, mission.scenario, mission.task].filter(Boolean).join('\n'),
        consignes: mission.tips,
        minWords: mission.minWords,
        maxWords: mission.maxWords,
        sampleOrModelAnswer: mission.exampleResponse,
        studentAnswer,
        attemptNumber: nextAttempt,
      });

      const latest = responsesRef.current;
      const nextResponses: ChapterResponses = {
        ...latest,
        miniMissionFeedback: feedback,
      };
      setResponses(nextResponses);
      try {
        await markChecked('miniMission', nextResponses);
      } catch {
        // Keep AI feedback visible even if cloud progress sync fails
      }
    } catch (err) {
      setAiErrors((prev) => ({
        ...prev,
        [errKey]:
          err instanceof Error ? err.message : 'Unable to check your mission message right now.',
      }));
    } finally {
      setAiCheckingIds((prev) => ({ ...prev, [errKey]: false }));
    }
  };

  const recordTopicAccuracy = (topicName: string | undefined, isCorrect: boolean) => {
    const clean = topicName?.trim();
    if (!clean) return null;
    const prevStats = responsesRef.current.grammarTopicStats || {};
    const curr = prevStats[clean] || { correct: 0, attempts: 0 };
    return {
      ...prevStats,
      [clean]: {
        correct: curr.correct + (isCorrect ? 1 : 0),
        attempts: curr.attempts + 1,
        lastPracticedAt: new Date().toISOString(),
      },
    };
  };

  const totalEnabledCount = enabledSections.length + enabledCustomBlocks.length;
  const totalPracticedCount =
    completed.filter((k) => chapter.enabledSections[k]).length +
    enabledCustomBlocks.filter((b) =>
      completed.includes(b.id as unknown as ExerciseSectionKey),
    ).length;

  const handleSaveCustomBlock = async (
    blockId: string,
    nextBlockResp: ChapterResponses,
    blockCompleted: ExerciseSectionKey[],
  ) => {
    const isNowDone = blockCompleted.length > 0;
    const nextResponses: ChapterResponses = {
      ...responsesRef.current,
      customBlocks: {
        ...(responsesRef.current.customBlocks || {}),
        [blockId]: nextBlockResp,
      },
    };
    const keyAsSection = blockId as unknown as ExerciseSectionKey;
    const currCompleted = completedRef.current;
    const nextCompleted = isNowDone
      ? currCompleted.includes(keyAsSection)
        ? currCompleted
        : [...currCompleted, keyAsSection]
      : currCompleted.filter((k) => k !== keyAsSection);
    setResponses(nextResponses);
    setCompleted(nextCompleted);
    await persistProgress(nextResponses, nextCompleted);
  };

  const handleResetCustomBlock = async (blockId: string) => {
    const nextCustomMap = { ...(responsesRef.current.customBlocks || {}) };
    delete nextCustomMap[blockId];
    const nextResponses: ChapterResponses = { ...responsesRef.current };
    if (Object.keys(nextCustomMap).length > 0) {
      nextResponses.customBlocks = nextCustomMap;
    } else {
      delete nextResponses.customBlocks;
    }
    const keyAsSection = blockId as unknown as ExerciseSectionKey;
    const nextCompleted = completedRef.current.filter((k) => k !== keyAsSection);
    setResponses(nextResponses);
    setCompleted(nextCompleted);
    setCustomResetCounts((prev) => ({ ...prev, [blockId]: (prev[blockId] || 0) + 1 }));
    await persistProgress(nextResponses, nextCompleted);
  };

  if (!embeddedMode && totalEnabledCount === 0) {
    return (
      <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
        <h3 className="font-serif text-xl font-semibold text-zinc-900">
          No Quiz Sections Enabled
        </h3>
        <p className="text-sm text-zinc-500 mt-1">
          This chapter currently has all end-of-chapter exercises turned off. Use &ldquo;Edit &amp; Align&rdquo; to include the sections you want.
        </p>
      </div>
    );
  }

  return (
    <div className={embeddedMode ? '' : 'space-y-8'}>
      {/* Quiz Overview Header */}
      {!embeddedMode && (
        <div className="bg-white border border-zinc-200 rounded-xl px-6 sm:px-8 py-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-mono text-zinc-500 tabular-nums">
              End-of-Chapter Workbook · {totalPracticedCount}/{totalEnabledCount} sections practiced
            </div>
            <h2 className="font-serif text-2xl font-semibold text-zinc-900 mt-1">
              Exercices — {chapter.title || 'Chapter Quiz'}
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {savingNotice && (
              <span className="text-xs font-medium text-emerald-700">{savingNotice}</span>
            )}
            <button
              type="button"
              onClick={() => persistProgress(responses, completed, 'Progress saved')}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 rounded-lg transition-colors whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              Save All Answers
            </button>
          </div>
        </div>
      )}

      {/* Render Grouped Sections */}
      {unifiedGroups.map((group, groupIdx) => {
        const isMultiPartGroup =
          !embeddedMode &&
          (group.entries.length > 1 ||
            Boolean(group.entries[0]?.subsectionCode) ||
            (group.entries[0] && group.entries[0].frenchTitle !== group.groupName));

        const singleEntry = group.entries.length === 1 ? group.entries[0] : null;
        const singleIsResettable =
          singleEntry &&
          singleEntry.sec.key !== 'usefulExpressions' &&
          singleEntry.sec.key !== 'grammarLesson' &&
          singleEntry.sec.key !== 'afterArticle';

        return (
          <div
            key={embeddedBlockId || group.groupName}
            className={embeddedMode ? '' : 'bg-white border border-zinc-200 rounded-xl overflow-hidden'}
          >
            {/* Overarching Group Header */}
            {!embeddedMode && (
              <div className="px-6 sm:px-8 py-5 bg-zinc-50/70 border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-blue-700 tabular-nums">
                    Section {String(groupIdx + 1).padStart(2, '0')}
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-zinc-900 mt-0.5">
                    {group.groupName}
                  </h3>
                </div>

                {singleEntry && singleIsResettable && (
                  <button
                    type="button"
                    onClick={() =>
                      singleEntry.kind === 'custom'
                        ? handleResetCustomBlock(singleEntry.id)
                        : resetSection(singleEntry.sec.key)
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/60 rounded-md transition-colors whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Reset
                  </button>
                )}
              </div>
            )}

            <div className={embeddedMode ? '' : 'divide-y divide-zinc-200'}>
              {group.entries.map((entry) => {
                const sec = entry.sec;
                const isChecked = !!checkedSections[sec.key];
                const isDone =
                  entry.kind === 'custom'
                    ? completed.includes(entry.id as unknown as ExerciseSectionKey)
                    : completed.includes(sec.key);

                if (entry.kind === 'custom') {
                  const block = entry.block;
                  return (
                    <section
                      key={entry.id}
                      id={`quiz-${entry.id}`}
                      className="p-6 sm:p-8 space-y-5"
                    >
                      {(isMultiPartGroup || isDone) && (
                        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-zinc-100">
                          <div>
                            <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
                              {entry.subsectionCode && (
                                <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 font-semibold">
                                  {entry.subsectionCode}
                                </span>
                              )}
                              <span>{entry.englishSubtitle}</span>
                              {isDone && (
                                <>
                                  <span aria-hidden="true">·</span>
                                  <span className="text-emerald-700 font-medium">Completed</span>
                                </>
                              )}
                            </div>
                            {isMultiPartGroup && (
                              <h4 className="font-serif text-lg sm:text-xl font-semibold text-zinc-900 mt-1">
                                {entry.subsectionCode ? `${entry.subsectionCode}. ` : ''}
                                {entry.frenchTitle}
                              </h4>
                            )}
                          </div>

                          {group.entries.length > 1 &&
                            block.type !== 'usefulExpressions' &&
                            block.type !== 'grammarLesson' &&
                            block.type !== 'afterArticle' && (
                              <button
                                type="button"
                                onClick={() => handleResetCustomBlock(entry.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition-colors whitespace-nowrap"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                Reset
                              </button>
                            )}
                        </div>
                      )}

                      {entry.introText && (
                        <div className="px-4 py-3 bg-zinc-50/80 border border-zinc-200/80 rounded-lg text-sm leading-relaxed text-zinc-700 whitespace-pre-line">
                          <RichInlineText text={entry.introText} />
                        </div>
                      )}

                      <CustomBlockQuizRunner
                        chapter={chapter}
                        block={block}
                        initialResponses={
                          (responses.customBlocks?.[block.id] as ChapterResponses) ||
                          EMPTY_RESPONSES
                        }
                        isDone={isDone}
                        resetSignal={customResetCounts[block.id] || 0}
                        onSaveProgress={(nextResp, nextDone) =>
                          handleSaveCustomBlock(block.id, nextResp, nextDone)
                        }
                      />
                    </section>
                  );
                }

                return (
                  <section
                    key={sec.key}
                    id={`quiz-${sec.key}`}
                    className={embeddedMode ? 'space-y-5' : 'p-6 sm:p-8 space-y-5'}
                  >
                    {/* Subsection Header (shown clearly when inside multi-part group or with done/reset status) */}
                    {!embeddedMode && (isMultiPartGroup || isDone) && (
                      <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-zinc-100">
                        <div>
                          <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
                            {entry.subsectionCode && (
                              <span className="inline-flex items-center justify-center px-1.5 py-0.5 rounded bg-blue-50 border border-blue-200 text-blue-800 font-semibold">
                                {entry.subsectionCode}
                              </span>
                            )}
                            <span>{entry.englishSubtitle}</span>
                            {isDone && (
                              <>
                                <span aria-hidden="true">·</span>
                                <span className="text-emerald-700 font-medium">Completed</span>
                              </>
                            )}
                          </div>
                          {isMultiPartGroup && (
                            <h4 className="font-serif text-lg sm:text-xl font-semibold text-zinc-900 mt-1">
                              {entry.subsectionCode ? `${entry.subsectionCode}. ` : ''}
                              {entry.frenchTitle}
                            </h4>
                          )}
                        </div>

                        {group.entries.length > 1 &&
                          sec.key !== 'usefulExpressions' &&
                          sec.key !== 'grammarLesson' &&
                          sec.key !== 'afterArticle' && (
                            <button
                              type="button"
                              onClick={() => resetSection(sec.key)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded-md transition-colors whitespace-nowrap"
                            >
                              <RotateCcw className="w-3.5 h-3.5" />
                              Reset
                            </button>
                          )}
                      </div>
                    )}

                    {/* Optional Opening Context / Instructions */}
                    {!embeddedMode && entry.introText && (
                      <div className="px-4 py-3 bg-zinc-50/80 border border-zinc-200/80 rounded-lg text-sm leading-relaxed text-zinc-700 whitespace-pre-line">
                        <RichInlineText text={entry.introText} />
                      </div>
                    )}

                    {/* 1A. VRAI OU FAUX */}
                    {sec.key === 'comprehension' && (
                      <div className="space-y-4">
                        {chapter.exercises.comprehension.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No True/False statements added yet.
                          </p>
                        ) : (
                          <>
                            {chapter.exercises.comprehension.map((item, i) => {
                              const val = responses.comprehension?.[item.id] ?? null;
                              const correct = val !== null && val === item.isTrue;
                              return (
                                <div
                                  key={item.id}
                                  className="p-4 border border-zinc-200/80 rounded-lg space-y-3"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-3">
                                    <p className="text-sm font-medium text-zinc-900">
                                      <span className="font-mono text-xs text-zinc-400 mr-2">
                                        {i + 1}.
                                      </span>
                                      {item.statement}
                                    </p>
                                    <div className="flex items-center gap-2 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setResponses((prev) => ({
                                            ...prev,
                                            comprehension: {
                                              ...prev.comprehension,
                                              [item.id]: true,
                                            },
                                          }))
                                        }
                                        className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                                          val === true
                                            ? 'bg-blue-700 text-white border-blue-700'
                                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                                        }`}
                                      >
                                        Vrai
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setResponses((prev) => ({
                                            ...prev,
                                            comprehension: {
                                              ...prev.comprehension,
                                              [item.id]: false,
                                            },
                                          }))
                                        }
                                        className={`px-3.5 py-1.5 text-xs font-medium rounded-md border transition-colors ${
                                          val === false
                                            ? 'bg-blue-700 text-white border-blue-700'
                                            : 'bg-white text-zinc-700 border-zinc-200 hover:bg-zinc-50'
                                        }`}
                                      >
                                        Faux
                                      </button>
                                    </div>
                                  </div>

                                  {isChecked && (
                                    <div
                                      className={`flex items-start gap-2 text-xs font-medium ${
                                        correct ? 'text-emerald-700' : 'text-red-700'
                                      }`}
                                    >
                                      {correct ? (
                                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                      ) : (
                                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                      )}
                                      <div>
                                        <span>
                                          {correct
                                            ? 'Correct'
                                            : `Incorrect — Expected: ${
                                                item.isTrue ? 'Vrai' : 'Faux'
                                              }`}
                                        </span>
                                        {item.explanation && (
                                          <span className="text-zinc-600 font-normal ml-2">
                                            ({item.explanation})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}

                            <button
                              type="button"
                              onClick={() => markChecked('comprehension')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Vrai ou Faux
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 1B. REPONDS AUX QUESTIONS (AI-Checked) */}
                    {sec.key === 'reponds' && (
                      <div className="space-y-4">
                        {chapter.exercises.reponds.length === 0 ? (
                          <p className="text-xs text-zinc-500">No open questions added yet.</p>
                        ) : (
                          <>
                            {chapter.exercises.reponds.map((item, i) => {
                              const answerVal = responses.reponds?.[item.id] || '';
                              const isShown = !!revealedModels[item.id];
                              const aiFeedback = responses.repondsFeedback?.[item.id];
                              const isChecking = !!aiCheckingIds[item.id];
                              const aiError = aiErrors[item.id];

                              return (
                                <div
                                  key={item.id}
                                  className="p-4 border border-zinc-200/80 rounded-lg space-y-3"
                                >
                                  <p className="text-sm font-medium text-zinc-900">
                                    <span className="font-mono text-xs text-zinc-400 mr-2">
                                      {i + 1}.
                                    </span>
                                    {item.question}
                                  </p>
                                  <textarea
                                    rows={2}
                                    value={answerVal}
                                    onChange={(e) =>
                                      setResponses((prev) => ({
                                        ...prev,
                                        reponds: { ...prev.reponds, [item.id]: e.target.value },
                                      }))
                                    }
                                    placeholder="Écrivez votre réponse en français..."
                                    className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                                  />

                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <button
                                        type="button"
                                        disabled={isChecking}
                                        onClick={() => handleCheckRepondsItemWithAi(item.id)}
                                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
                                      >
                                        {isChecking ? (
                                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                        ) : (
                                          <Sparkles className="w-3.5 h-3.5" />
                                        )}
                                        {isChecking ? 'Checking...' : 'Check with AI'}
                                      </button>

                                      {item.sampleAnswer && (
                                        <button
                                          type="button"
                                          onClick={() =>
                                            setRevealedModels((prev) => ({
                                              ...prev,
                                              [item.id]: !prev[item.id],
                                            }))
                                          }
                                          className="text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:underline px-2 py-1"
                                        >
                                          {isShown ? 'Hide Model Answer' : 'Show Model Answer'}
                                        </button>
                                      )}
                                    </div>
                                  </div>

                                  {aiError && (
                                    <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                                      {aiError}
                                    </div>
                                  )}

                                  {aiFeedback && <AiFeedbackCard feedback={aiFeedback} />}

                                  {isShown && item.sampleAnswer && (
                                    <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-lg text-xs text-zinc-700">
                                      <span className="font-semibold text-zinc-900">Modèle : </span>
                                      {item.sampleAnswer}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() =>
                                markChecked('reponds').then(() =>
                                  setSavingNotice('Answers saved'),
                                )
                              }
                              className="px-4 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                            >
                              Save &amp; Mark Practiced
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 1C. CHOIX MULTIPLE */}
                    {sec.key === 'choixMultiple' && (
                      <div className="space-y-4">
                        {chapter.exercises.choixMultiple.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No multiple choice questions added yet.
                          </p>
                        ) : (
                          <>
                            {chapter.exercises.choixMultiple.map((item, i) => {
                              const picked = responses.choixMultiple?.[item.id] ?? null;
                              const correct = picked !== null && picked === item.correctIndex;

                              return (
                                <div
                                  key={item.id}
                                  className="p-4 border border-zinc-200/80 rounded-lg space-y-3"
                                >
                                  <p className="text-sm font-medium text-zinc-900">
                                    <span className="font-mono text-xs text-zinc-400 mr-2">
                                      {i + 1}.
                                    </span>
                                    {item.question}
                                  </p>
                                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {item.options
                                      .map((opt, optIdx) => ({ opt, optIdx }))
                                      .filter(({ opt }) => opt.trim().length > 0)
                                      .map(({ opt, optIdx }) => {
                                        const isSelected = picked === optIdx;
                                        return (
                                          <button
                                            key={optIdx}
                                            type="button"
                                            onClick={() =>
                                              setResponses((prev) => ({
                                                ...prev,
                                                choixMultiple: {
                                                  ...prev.choixMultiple,
                                                  [item.id]: optIdx,
                                                },
                                              }))
                                            }
                                            className={`px-3.5 py-2.5 text-left text-xs font-medium rounded-lg border transition-colors ${
                                              isSelected
                                                ? 'bg-blue-700 text-white border-blue-700'
                                                : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
                                            }`}
                                          >
                                            <span className="font-mono opacity-75 mr-1.5">
                                              {String.fromCharCode(65 + optIdx)}.
                                            </span>
                                            {opt}
                                          </button>
                                        );
                                      })}
                                  </div>
                                  {isChecked && (
                                    <div
                                      className={`flex items-center gap-2 text-xs font-medium ${
                                        correct ? 'text-emerald-700' : 'text-red-700'
                                      }`}
                                    >
                                      {correct ? (
                                        <>
                                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                                          <span>Correct</span>
                                        </>
                                      ) : (
                                        <>
                                          <XCircle className="w-4 h-4 shrink-0" />
                                          <span>
                                            Incorrect — Correct answer:{' '}
                                            {item.options[item.correctIndex]}
                                          </span>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => markChecked('choixMultiple')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Choix multiple
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 1D. FORME CORRECTE (Compréhension - Two Options, Optional) */}
                    {sec.key === 'comprehensionChooseForm' && (
                      <div className="space-y-4">
                        {(chapter.exercises.comprehensionChooseForm || []).length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No two-option choice sentences added yet.
                          </p>
                        ) : (
                          <>
                            {(chapter.exercises.comprehensionChooseForm || []).map((item, i) => {
                              const parts = splitSentenceBlanks(item.sentenceWithBlank);
                              const val = responses.comprehensionChooseForm?.[item.id] || '';
                              const twoOptions = item.options.slice(0, 2).filter((o) => o.trim().length > 0);
                              const correct =
                                val.trim().length > 0 &&
                                normalizeFrenchAnswer(val) ===
                                  normalizeFrenchAnswer(item.correctOption);

                              return (
                                <div
                                  key={item.id}
                                  className="p-4 border border-zinc-200/80 rounded-lg space-y-2.5"
                                >
                                  <div className="text-sm text-zinc-900 flex flex-wrap items-center gap-1.5 leading-relaxed">
                                    <span className="font-mono text-xs text-zinc-400 mr-1">
                                      {i + 1}.
                                    </span>
                                    {parts[0] && <span>{parts[0]}</span>}
                                    <span className="inline-flex items-center gap-1 bg-zinc-100 px-1.5 py-1 rounded-md border border-zinc-200/80">
                                      <span className="text-zinc-400 text-xs font-medium pl-0.5">(</span>
                                      {twoOptions.map((opt, optIdx) => (
                                        <React.Fragment key={`${item.id}_${optIdx}`}>
                                          {optIdx > 0 && (
                                            <span className="text-zinc-400 text-xs font-medium">/</span>
                                          )}
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setResponses((prev) => ({
                                                ...prev,
                                                comprehensionChooseForm: {
                                                  ...prev.comprehensionChooseForm,
                                                  [item.id]: opt,
                                                },
                                              }))
                                            }
                                            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                                              val === opt
                                                ? 'bg-blue-700 text-white'
                                                : 'text-zinc-800 hover:bg-white'
                                            }`}
                                          >
                                            {opt}
                                          </button>
                                        </React.Fragment>
                                      ))}
                                      <span className="text-zinc-400 text-xs font-medium pr-0.5">)</span>
                                    </span>
                                    {parts.length > 1 && <span>{parts.slice(1).join('___')}</span>}
                                  </div>

                                  {isChecked && (
                                    <div
                                      className={`flex items-start gap-1.5 text-xs font-medium ${
                                        correct ? 'text-emerald-700' : 'text-red-700'
                                      }`}
                                    >
                                      {correct ? (
                                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                      ) : (
                                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                      )}
                                      <div>
                                        <span>
                                          {correct
                                            ? 'Correct'
                                            : `Incorrect — Expected: ${item.correctOption}`}
                                        </span>
                                        {item.explanation && (
                                          <span className="text-zinc-600 font-normal ml-2">
                                            ({item.explanation})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => markChecked('comprehensionChooseForm')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Choices
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 2A. ASSOCIEZ (Tabular French <-> English Drag & Drop + Click Pairing) */}
                    {sec.key === 'vocabMatching' && (
                      <div className="space-y-4">
                        {chapter.exercises.vocabMatching.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No vocabulary pairs added yet.
                          </p>
                        ) : (
                          <>
                            <p className="text-xs text-zinc-500">
                              Drag each English translation from the right into its matching French row on the left (or click an English word and click a row).
                            </p>

                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                              {/* Tabular French -> Drop Slot Matching List */}
                              <div className="lg:col-span-8 border border-zinc-200 rounded-xl overflow-hidden bg-white">
                                <div className="grid grid-cols-12 bg-zinc-50 border-b border-zinc-200 px-4 py-2.5 text-[11px] font-mono font-semibold uppercase tracking-wide text-zinc-500">
                                  <div className="col-span-5">Français</div>
                                  <div className="col-span-7">English Match</div>
                                </div>
                                <div className="divide-y divide-zinc-100">
                                  {chapter.exercises.vocabMatching.map((pair, idx) => {
                                    const matchedEn = responses.vocabMatching?.[pair.id] || '';
                                    const isSelectedFr = selectedVocabFrId === pair.id;
                                    const isDragOver = dragOverVocabPairId === pair.id;
                                    const correct =
                                      isChecked &&
                                      normalizeFrenchAnswer(matchedEn) ===
                                        normalizeFrenchAnswer(pair.english);

                                    return (
                                      <div
                                        key={pair.id}
                                        className="grid grid-cols-12 items-center gap-3 px-4 py-2.5"
                                      >
                                        <div className="col-span-5 flex items-baseline gap-2 min-w-0">
                                          <span className="font-mono text-[11px] text-zinc-400 shrink-0">
                                            {idx + 1}.
                                          </span>
                                          <span className="font-serif text-base font-medium text-zinc-900 truncate">
                                            {pair.french}
                                          </span>
                                        </div>

                                        <div
                                          className="col-span-7"
                                          onDragOver={(e) => {
                                            e.preventDefault();
                                            setDragOverVocabPairId(pair.id);
                                          }}
                                          onDragLeave={() => setDragOverVocabPairId(null)}
                                          onDrop={(e) => {
                                            e.preventDefault();
                                            setDragOverVocabPairId(null);
                                            if (!draggedVocabPayload) return;
                                            assignVocabPair(
                                              pair.id,
                                              draggedVocabPayload.word,
                                              draggedVocabPayload.fromPairId,
                                            );
                                            setDraggedVocabPayload(null);
                                          }}
                                        >
                                          {matchedEn ? (
                                            <div
                                              draggable
                                              onDragStart={() =>
                                                setDraggedVocabPayload({
                                                  word: matchedEn,
                                                  fromPairId: pair.id,
                                                })
                                              }
                                              onDragEnd={() => {
                                                setDraggedVocabPayload(null);
                                                setDragOverVocabPairId(null);
                                              }}
                                              className={`flex items-center justify-between gap-2 px-3 py-2 rounded-lg border text-xs font-medium cursor-grab active:cursor-grabbing transition-colors ${
                                                isChecked
                                                  ? correct
                                                    ? 'border-emerald-300 bg-emerald-50 text-emerald-900'
                                                    : 'border-red-300 bg-red-50 text-red-900'
                                                  : isDragOver
                                                    ? 'border-blue-500 bg-blue-50 text-blue-900'
                                                    : 'border-blue-200 bg-blue-50/70 text-blue-900'
                                              }`}
                                            >
                                              <span className="flex items-center gap-1.5 min-w-0 truncate">
                                                <GripVertical className="w-3.5 h-3.5 opacity-45 shrink-0" />
                                                <span className="truncate">{matchedEn}</span>
                                              </span>
                                              <div className="flex items-center gap-1 shrink-0">
                                                {isChecked &&
                                                  (correct ? (
                                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                                                  ) : (
                                                    <span className="text-[11px] font-normal text-red-700 mr-1">
                                                      ({pair.english})
                                                    </span>
                                                  ))}
                                                <button
                                                  type="button"
                                                  onClick={() =>
                                                    setResponses((prev) => {
                                                      const nextMap = {
                                                        ...(prev.vocabMatching || {}),
                                                      };
                                                      delete nextMap[pair.id];
                                                      return { ...prev, vocabMatching: nextMap };
                                                    })
                                                  }
                                                  aria-label={`Clear match for ${pair.french}`}
                                                  className="p-0.5 text-zinc-400 hover:text-zinc-900 rounded"
                                                >
                                                  <X className="w-3.5 h-3.5" />
                                                </button>
                                              </div>
                                            </div>
                                          ) : (
                                            <button
                                              type="button"
                                              onClick={() => {
                                                if (selectedVocabEnWord) {
                                                  assignVocabPair(pair.id, selectedVocabEnWord);
                                                } else {
                                                  setSelectedVocabFrId((prev) =>
                                                    prev === pair.id ? null : pair.id,
                                                  );
                                                }
                                              }}
                                              className={`w-full px-3 py-2 text-left text-xs rounded-lg border border-dashed transition-colors ${
                                                isDragOver || isSelectedFr || selectedVocabEnWord
                                                  ? 'border-blue-500 bg-blue-50/70 text-blue-700 font-medium'
                                                  : 'border-zinc-300 bg-zinc-50/60 text-zinc-400 hover:border-blue-400'
                                              }`}
                                            >
                                              {selectedVocabEnWord
                                                ? `Place "${selectedVocabEnWord}" here`
                                                : isSelectedFr
                                                  ? 'Now click an English word on the right...'
                                                  : 'Drop English match here'}
                                            </button>
                                          )}
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              </div>

                              {/* English Tile Pool */}
                              <div className="lg:col-span-4 p-4 bg-zinc-50/70 border border-zinc-200 rounded-xl space-y-2.5">
                                <div className="text-[11px] font-mono font-semibold uppercase tracking-wide text-zinc-500">
                                  English Options
                                </div>
                                <div className="space-y-2">
                                  {shuffledVocabEnglish.map((enWord, idx) => {
                                    const totalCount =
                                      availableVocabCounts.total.get(enWord) || 0;
                                    const usedCount =
                                      availableVocabCounts.used.get(enWord) || 0;
                                    const remaining = totalCount - usedCount;
                                    const isAvailable = remaining > 0;
                                    const isSelectedEn = selectedVocabEnWord === enWord;

                                    return (
                                      <button
                                        key={`${enWord}-${idx}`}
                                        type="button"
                                        disabled={!isAvailable}
                                        draggable={isAvailable}
                                        onDragStart={() =>
                                          setDraggedVocabPayload({ word: enWord })
                                        }
                                        onDragEnd={() => {
                                          setDraggedVocabPayload(null);
                                          setDragOverVocabPairId(null);
                                        }}
                                        onClick={() => {
                                          if (!isAvailable) return;
                                          if (selectedVocabFrId) {
                                            assignVocabPair(selectedVocabFrId, enWord);
                                          } else {
                                            setSelectedVocabEnWord((prev) =>
                                              prev === enWord ? null : enWord,
                                            );
                                          }
                                        }}
                                        className={`w-full px-3 py-2 text-left text-xs font-medium rounded-lg border flex items-center justify-between gap-2 transition-colors ${
                                          !isAvailable
                                            ? 'border-zinc-200 bg-zinc-100/80 text-zinc-400 line-through cursor-default'
                                            : isSelectedEn
                                              ? 'border-blue-700 bg-blue-700 text-white cursor-pointer'
                                              : 'border-zinc-200 bg-white text-zinc-800 hover:border-blue-400 cursor-grab active:cursor-grabbing'
                                        }`}
                                      >
                                        <span className="flex items-center gap-1.5 min-w-0 truncate">
                                          {isAvailable && (
                                            <GripVertical className="w-3.5 h-3.5 opacity-45 shrink-0" />
                                          )}
                                          <span className="truncate">{enWord}</span>
                                        </span>
                                        {!isAvailable && (
                                          <span className="text-[10px] font-mono no-underline text-zinc-400 shrink-0">
                                            placed
                                          </span>
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => markChecked('vocabMatching')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Associez
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 2B. COMPLETEZ (Multi-blank Drag & Drop + Single-use or Reusable Word Bank) */}
                    {sec.key === 'completez' && (
                      <div className="space-y-4">
                        {chapter.exercises.completez.items.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No fill-in-the-blank items added yet.
                          </p>
                        ) : (
                          <>
                            {chapter.exercises.completez.wordBank.length > 0 && (
                              <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2.5">
                                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-zinc-500">
                                  <span>
                                    Drag words into the sentence blanks below (or click a blank, then click a word).
                                  </span>
                                  <span className="font-mono">
                                    {completezBankStats.allowReuse
                                      ? 'Words may be reused'
                                      : 'Each word used once'}
                                  </span>
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  {chapter.exercises.completez.wordBank.map((word, wIdx) => {
                                    const total = completezBankStats.total.get(word) || 0;
                                    const used = completezBankStats.used.get(word) || 0;
                                    const available =
                                      completezBankStats.allowReuse || used < total;
                                    const isSelectedWord = selectedCompletezWord === word;

                                    return (
                                      <button
                                        key={`${word}-${wIdx}`}
                                        type="button"
                                        disabled={!available}
                                        draggable={available}
                                        onDragStart={() =>
                                          setDraggedCompletezPayload({ word })
                                        }
                                        onDragEnd={() => {
                                          setDraggedCompletezPayload(null);
                                          setDragOverCompletezBlankKey(null);
                                        }}
                                        onClick={() => {
                                          if (!available) return;
                                          if (activeCompletezBlankKey) {
                                            assignCompletezBlank(activeCompletezBlankKey, word);
                                          } else {
                                            setSelectedCompletezWord((prev) =>
                                              prev === word ? null : word,
                                            );
                                          }
                                        }}
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                                          !available
                                            ? 'bg-zinc-100 border-zinc-200 text-zinc-400 line-through cursor-default'
                                            : isSelectedWord
                                              ? 'bg-blue-700 border-blue-700 text-white cursor-pointer'
                                              : 'bg-white border-zinc-200 text-zinc-800 hover:border-blue-500 cursor-grab active:cursor-grabbing'
                                        }`}
                                      >
                                        {available && (
                                          <GripVertical className="w-3 h-3 opacity-45" />
                                        )}
                                        {word}
                                      </button>
                                    );
                                  })}
                                </div>
                              </div>
                            )}

                            <div className="space-y-3">
                              {chapter.exercises.completez.items.map((item, i) => {
                                const parts = splitSentenceBlanks(item.sentenceWithBlank);
                                const expectedAnswers = getExpectedBlankAnswers(
                                  item.sentenceWithBlank,
                                  item.answer,
                                  item.answers,
                                );
                                const blankStatuses = expectedAnswers.map((expAns, bIdx) => {
                                  const key = getBlankResponseKey(item.id, bIdx);
                                  const val = responses.completez?.[key] || '';
                                  return (
                                    normalizeFrenchAnswer(val) ===
                                    normalizeFrenchAnswer(expAns)
                                  );
                                });
                                const allCorrect = blankStatuses.every(Boolean);

                                return (
                                  <div
                                    key={item.id}
                                    className="p-4 border border-zinc-200/80 rounded-lg space-y-2.5"
                                  >
                                    <div className="text-sm text-zinc-900 leading-loose flex flex-wrap items-center gap-1.5">
                                      <span className="font-mono text-xs text-zinc-400 mr-1">
                                        {i + 1}.
                                      </span>
                                      {parts.map((segment, segIdx) => {
                                        if (segIdx === parts.length - 1) {
                                          return <span key={segIdx}>{segment}</span>;
                                        }
                                        const blankKey = getBlankResponseKey(item.id, segIdx);
                                        const val = responses.completez?.[blankKey] || '';
                                        const isActiveBlank =
                                          activeCompletezBlankKey === blankKey;
                                        const isOver =
                                          dragOverCompletezBlankKey === blankKey;
                                        const isBlankCorrect = blankStatuses[segIdx];

                                        return (
                                          <React.Fragment key={segIdx}>
                                            <span>{segment}</span>
                                            <span
                                              onDragOver={(e) => {
                                                e.preventDefault();
                                                setDragOverCompletezBlankKey(blankKey);
                                              }}
                                              onDragLeave={() =>
                                                setDragOverCompletezBlankKey(null)
                                              }
                                              onDrop={(e) => {
                                                e.preventDefault();
                                                setDragOverCompletezBlankKey(null);
                                                if (!draggedCompletezPayload) return;
                                                assignCompletezBlank(
                                                  blankKey,
                                                  draggedCompletezPayload.word,
                                                  draggedCompletezPayload.fromBlankKey,
                                                );
                                                setDraggedCompletezPayload(null);
                                              }}
                                              className="inline-flex items-center align-middle"
                                            >
                                              {val ? (
                                                <span
                                                  draggable
                                                  onDragStart={() =>
                                                    setDraggedCompletezPayload({
                                                      word: val,
                                                      fromBlankKey: blankKey,
                                                    })
                                                  }
                                                  onDragEnd={() => {
                                                    setDraggedCompletezPayload(null);
                                                    setDragOverCompletezBlankKey(null);
                                                  }}
                                                  onClick={() => {
                                                    if (selectedCompletezWord) {
                                                      assignCompletezBlank(
                                                        blankKey,
                                                        selectedCompletezWord,
                                                      );
                                                    } else {
                                                      setActiveCompletezBlankKey((prev) =>
                                                        prev === blankKey ? null : blankKey,
                                                      );
                                                    }
                                                  }}
                                                  className={`inline-flex items-center gap-1 px-2.5 py-0.5 text-xs font-semibold rounded-md border cursor-grab active:cursor-grabbing ${
                                                    isChecked
                                                      ? isBlankCorrect
                                                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800'
                                                        : 'border-red-400 bg-red-50 text-red-800'
                                                      : isOver
                                                        ? 'border-blue-600 bg-blue-100 text-blue-900'
                                                        : 'border-blue-300 bg-blue-50 text-blue-900'
                                                  }`}
                                                >
                                                  <span>{val}</span>
                                                  <button
                                                    type="button"
                                                    onClick={(e) => {
                                                      e.stopPropagation();
                                                      setResponses((prev) => {
                                                        const nextMap = {
                                                          ...(prev.completez || {}),
                                                        };
                                                        delete nextMap[blankKey];
                                                        return { ...prev, completez: nextMap };
                                                      });
                                                    }}
                                                    aria-label="Return word to bank"
                                                    className="text-zinc-500 hover:text-zinc-900"
                                                  >
                                                    <X className="w-3 h-3" />
                                                  </button>
                                                </span>
                                              ) : (
                                                <button
                                                  type="button"
                                                  onClick={() => {
                                                    if (selectedCompletezWord) {
                                                      assignCompletezBlank(
                                                        blankKey,
                                                        selectedCompletezWord,
                                                      );
                                                    } else {
                                                      setActiveCompletezBlankKey((prev) =>
                                                        prev === blankKey ? null : blankKey,
                                                      );
                                                    }
                                                  }}
                                                  className={`min-w-20.5 px-2.5 py-0.5 text-xs font-medium rounded-md border border-dashed transition-colors ${
                                                    isOver ||
                                                    isActiveBlank ||
                                                    selectedCompletezWord
                                                      ? 'border-blue-600 bg-blue-50 text-blue-700'
                                                      : 'border-zinc-300 bg-zinc-50 text-zinc-400 hover:border-blue-400'
                                                  }`}
                                                >
                                                  {selectedCompletezWord
                                                    ? selectedCompletezWord
                                                    : isActiveBlank
                                                      ? 'pick word'
                                                      : '___'}
                                                </button>
                                              )}
                                            </span>
                                          </React.Fragment>
                                        );
                                      })}
                                    </div>

                                    {isChecked && (
                                      <div
                                        className={`flex items-center gap-1.5 text-xs font-medium ${
                                          allCorrect ? 'text-emerald-700' : 'text-red-700'
                                        }`}
                                      >
                                        {allCorrect ? (
                                          <>
                                            <CheckCircle2 className="w-3.5 h-3.5" />
                                            <span>Correct</span>
                                          </>
                                        ) : (
                                          <>
                                            <XCircle className="w-3.5 h-3.5" />
                                            <span>
                                              Expected: {expectedAnswers.join(' / ')}
                                            </span>
                                          </>
                                        )}
                                      </div>
                                    )}
                                  </div>
                                );
                              })}
                            </div>

                            <button
                              type="button"
                              onClick={() => markChecked('completez')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Complétez
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 2C. ASSOCIATION (Optional French-French) */}
                    {sec.key === 'association' && (
                      <div className="space-y-4">
                        {chapter.exercises.association.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No French associations added yet.
                          </p>
                        ) : (
                          <>
                            <p className="text-xs text-zinc-500">
                              Click a French word on the left, then click its French definition on the right.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div className="space-y-2.5">
                                {chapter.exercises.association.map((item) => {
                                  const chosenDesc =
                                    responses.association?.[item.id] || '';
                                  const isSelected = selectedAssocWordId === item.id;
                                  const correct =
                                    isChecked &&
                                    normalizeFrenchAnswer(chosenDesc) ===
                                      normalizeFrenchAnswer(item.descriptionFr);

                                  return (
                                    <div
                                      key={item.id}
                                      onClick={() =>
                                        setSelectedAssocWordId((prev) =>
                                          prev === item.id ? null : item.id,
                                        )
                                      }
                                      role="button"
                                      tabIndex={0}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter' || e.key === ' ') {
                                          e.preventDefault();
                                          setSelectedAssocWordId((prev) =>
                                            prev === item.id ? null : item.id,
                                          );
                                        }
                                      }}
                                      className={`p-3 rounded-lg border space-y-2 cursor-pointer transition-colors ${
                                        isSelected
                                          ? 'border-blue-600 bg-blue-50/70'
                                          : isChecked
                                            ? correct
                                              ? 'border-emerald-300 bg-emerald-50/50'
                                              : 'border-red-300 bg-red-50/50'
                                            : 'border-zinc-200 hover:bg-zinc-50'
                                      }`}
                                    >
                                      <div className="font-serif text-sm font-semibold text-zinc-900">
                                        {item.word}
                                      </div>
                                      <select
                                        value={chosenDesc}
                                        onClick={(e) => e.stopPropagation()}
                                        onChange={(e) =>
                                          setResponses((prev) => ({
                                            ...prev,
                                            association: {
                                              ...prev.association,
                                              [item.id]: e.target.value,
                                            },
                                          }))
                                        }
                                        className="w-full text-xs text-zinc-900 px-2 py-1.5 border border-zinc-200 rounded bg-white"
                                      >
                                        <option value="">Choisir une description...</option>
                                        {shuffledAssocDescriptions.map((desc) => (
                                          <option key={desc} value={desc}>
                                            {desc}
                                          </option>
                                        ))}
                                      </select>
                                    </div>
                                  );
                                })}
                              </div>

                              <div className="space-y-2.5">
                                {shuffledAssocDescriptions.map((desc) => (
                                  <button
                                    key={desc}
                                    type="button"
                                    onClick={() => {
                                      if (!selectedAssocWordId) return;
                                      setResponses((prev) => ({
                                        ...prev,
                                        association: {
                                          ...prev.association,
                                          [selectedAssocWordId]: desc,
                                        },
                                      }));
                                      setSelectedAssocWordId(null);
                                    }}
                                    className={`w-full p-3 text-left text-xs leading-relaxed rounded-lg border transition-colors ${
                                      selectedAssocWordId
                                        ? 'border-blue-300 bg-blue-50/30 hover:bg-blue-50'
                                        : 'border-zinc-200 bg-white text-zinc-700'
                                    }`}
                                  >
                                    {desc}
                                  </button>
                                ))}
                              </div>
                            </div>

                            <button
                              type="button"
                              onClick={() => markChecked('association')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Associations
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 2D. CATEGORIES (Optional Drag & Drop) */}
                    {sec.key === 'categories' && (
                      <div className="space-y-4">
                        {chapter.exercises.categories.items.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No words added for categorization yet.
                          </p>
                        ) : (
                          <>
                            <p className="text-xs text-zinc-500">
                              Drag and drop each word into its matching category below (or click a word, then click a category box).
                            </p>

                            <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-lg">
                              <div className="text-[11px] font-medium text-zinc-500 mb-2">
                                Word Pool
                              </div>
                              <div className="flex flex-wrap gap-2 min-h-9">
                                {chapter.exercises.categories.items
                                  .filter((item) => !responses.categories?.[item.id])
                                  .map((item) => {
                                    const selected = selectedCategoryWordId === item.id;
                                    return (
                                      <button
                                        key={item.id}
                                        type="button"
                                        draggable
                                        onDragStart={() =>
                                          setDraggedCategoryWordId(item.id)
                                        }
                                        onDragEnd={() => {
                                          setDraggedCategoryWordId(null);
                                          setDragOverCategory(null);
                                        }}
                                        onClick={() =>
                                          setSelectedCategoryWordId((prev) =>
                                            prev === item.id ? null : item.id,
                                          )
                                        }
                                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border cursor-grab active:cursor-grabbing transition-colors ${
                                          selected
                                            ? 'bg-blue-700 text-white border-blue-700'
                                            : 'bg-white text-zinc-800 border-zinc-200 hover:border-blue-400'
                                        }`}
                                      >
                                        <GripVertical className="w-3 h-3 opacity-50" />
                                        {item.word}
                                      </button>
                                    );
                                  })}
                                {chapter.exercises.categories.items.every(
                                  (item) => !!responses.categories?.[item.id],
                                ) && (
                                  <span className="text-xs text-zinc-400 italic">
                                    All words placed in categories.
                                  </span>
                                )}
                              </div>
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                              {chapter.exercises.categories.categoryNames.map((catName) => {
                                const placedItems =
                                  chapter.exercises.categories.items.filter(
                                    (item) => responses.categories?.[item.id] === catName,
                                  );
                                const isOver = dragOverCategory === catName;

                                return (
                                  <div
                                    key={catName}
                                    onDragOver={(e) => {
                                      e.preventDefault();
                                      setDragOverCategory(catName);
                                    }}
                                    onDragLeave={() => setDragOverCategory(null)}
                                    onDrop={(e) => {
                                      e.preventDefault();
                                      const wordId = draggedCategoryWordId;
                                      setDragOverCategory(null);
                                      setDraggedCategoryWordId(null);
                                      if (!wordId) return;
                                      setResponses((prev) => ({
                                        ...prev,
                                        categories: {
                                          ...prev.categories,
                                          [wordId]: catName,
                                        },
                                      }));
                                    }}
                                    onClick={() => {
                                      if (!selectedCategoryWordId) return;
                                      setResponses((prev) => ({
                                        ...prev,
                                        categories: {
                                          ...prev.categories,
                                          [selectedCategoryWordId]: catName,
                                        },
                                      }));
                                      setSelectedCategoryWordId(null);
                                    }}
                                    className={`p-4 rounded-xl border min-h-32.5 transition-colors ${
                                      isOver || selectedCategoryWordId
                                        ? 'border-blue-400 bg-blue-50/40'
                                        : 'border-zinc-200 bg-white'
                                    }`}
                                  >
                                    <div className="text-xs font-semibold text-zinc-900 pb-2 mb-3 border-b border-zinc-100">
                                      {catName}
                                    </div>
                                    <div className="flex flex-wrap gap-2">
                                      {placedItems.map((item) => {
                                        const correct = item.category === catName;
                                        return (
                                          <div
                                            key={item.id}
                                            draggable
                                            onDragStart={() =>
                                              setDraggedCategoryWordId(item.id)
                                            }
                                            onClick={(e) => e.stopPropagation()}
                                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-medium rounded-md border ${
                                              isChecked
                                                ? correct
                                                  ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                                                  : 'bg-red-50 border-red-300 text-red-800'
                                                : 'bg-zinc-50 border-zinc-200 text-zinc-800'
                                            }`}
                                          >
                                            <span>{item.word}</span>
                                            {isChecked &&
                                              (correct ? (
                                                <CheckCircle2 className="w-3 h-3" />
                                              ) : (
                                                <XCircle className="w-3 h-3" />
                                              ))}
                                            <button
                                              type="button"
                                              onClick={() =>
                                                setResponses((prev) => {
                                                  const nextCats = { ...prev.categories };
                                                  delete nextCats[item.id];
                                                  return { ...prev, categories: nextCats };
                                                })
                                              }
                                              aria-label={`Remove ${item.word} from ${catName}`}
                                              className="text-zinc-400 hover:text-zinc-900 ml-0.5"
                                            >
                                              ×
                                            </button>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>
                                );
                              })}
                            </div>

                            <button
                              type="button"
                              onClick={() => markChecked('categories')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Categories
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 3. EXPRESSIONS UTILES */}
                    {sec.key === 'usefulExpressions' && (
                      <div className="space-y-4">
                        {chapter.exercises.usefulExpressions.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No useful expressions added yet.
                          </p>
                        ) : (
                          <>
                            <div className="flex justify-end">
                              <button
                                type="button"
                                onClick={() => setHideExpressionsEn((prev) => !prev)}
                                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg"
                              >
                                {hideExpressionsEn ? (
                                  <Eye className="w-3.5 h-3.5" />
                                ) : (
                                  <EyeOff className="w-3.5 h-3.5" />
                                )}
                                {hideExpressionsEn
                                  ? 'Reveal Translations'
                                  : 'Hide Translations to Study'}
                              </button>
                            </div>
                            <div className="divide-y divide-zinc-100 border border-zinc-200 rounded-xl overflow-hidden">
                              {chapter.exercises.usefulExpressions.map((exp) => (
                                <div key={exp.id} className="p-4 space-y-2 bg-white">
                                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-baseline">
                                    <div className="sm:col-span-4 font-serif text-base font-semibold text-zinc-900">
                                      {exp.french}
                                    </div>
                                    <div className="sm:col-span-4 text-sm text-blue-800 font-medium">
                                      {hideExpressionsEn ? '••••••' : exp.english}
                                    </div>
                                    <div className="sm:col-span-4 text-xs text-zinc-600 leading-relaxed">
                                      {exp.note ? <RichInlineText text={exp.note} /> : ''}
                                    </div>
                                  </div>
                                  {exp.example && exp.example.trim().length > 0 && (
                                    <div className="px-3 py-2 bg-[#FAF9F6] border border-zinc-200/70 rounded-lg space-y-0.5">
                                      <div className="text-[10px] font-mono uppercase tracking-wide text-zinc-400">
                                        Example
                                      </div>
                                      <p className="font-serif text-sm text-zinc-900">
                                        <RichInlineText text={exp.example} />
                                      </p>
                                      {!hideExpressionsEn &&
                                        exp.exampleTranslation &&
                                        exp.exampleTranslation.trim().length > 0 && (
                                          <p className="text-xs text-zinc-600">
                                            {exp.exampleTranslation}
                                          </p>
                                        )}
                                    </div>
                                  )}
                                </div>
                              ))}
                            </div>
                          </>
                        )}
                      </div>
                    )}

                    {/* 4A. GRAMMAIRE (Context in English, Tables, Lists & Examples) */}
                    {sec.key === 'grammarLesson' && (
                      <div className="space-y-6">
                        {chapter.exercises.grammarLesson.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No grammar notes added yet.
                          </p>
                        ) : (
                          chapter.exercises.grammarLesson.map((topic) => {
                            const topicBlocks = getGrammarTopicBlocks(topic);
                            const visibleExamples = topic.examples.filter(
                              (ex) => ex.fr.trim().length > 0 || ex.en.trim().length > 0,
                            );

                            return (
                              <div
                                key={topic.id}
                                className="p-5 border border-zinc-200/80 rounded-xl space-y-4 bg-zinc-50/40"
                              >
                                {topic.title.trim().length > 0 && (
                                  <h5 className="font-serif text-lg font-semibold text-zinc-900">
                                    <RichInlineText text={topic.title} />
                                  </h5>
                                )}

                                <ContentBlocksRenderer blocks={topicBlocks} />

                                {visibleExamples.length > 0 && (
                                  <div className="space-y-2 pt-1">
                                    <div className="text-xs font-medium text-zinc-500">
                                      Examples
                                    </div>
                                    <div className="space-y-2">
                                      {visibleExamples.map((ex) => (
                                        <div
                                          key={ex.id}
                                          className="px-3.5 py-2.5 bg-white border border-zinc-200 rounded-lg"
                                        >
                                          <div className="font-serif text-sm font-medium text-zinc-900">
                                            <RichInlineText text={ex.fr} />
                                          </div>
                                          <div className="text-xs text-zinc-600 mt-0.5">
                                            <RichInlineText text={ex.en} />
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  </div>
                                )}
                              </div>
                            );
                          })
                        )}
                      </div>
                    )}

                    {/* 4B. PRATIQUE (Smart typed-answer checking: hint on 1st wrong attempt, reveal on 2nd) */}
                    {sec.key === 'grammarExercises' && (
                      <div className="space-y-4">
                        {chapter.exercises.grammarExercises.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No practice exercises added yet.
                          </p>
                        ) : (
                          <>
                            {chapter.exercises.grammarExercises.map((item, i) => {
                              const style = item.style || 'fillBlank';
                              const attempts = practiceAttempts[item.id] || 0;
                              const result = practiceFeedback[item.id];
                              const revealAnswer =
                                result === 'correct' ||
                                (attempts >= 2 && result && result !== 'empty');

                              const metaTags = (item.grammarTopic || item.difficulty) && (
                                <div className="flex flex-wrap items-center gap-2 text-[11px]">
                                  {item.grammarTopic && (
                                    <span className="font-mono text-zinc-500">
                                      {item.grammarTopic}
                                    </span>
                                  )}
                                  {item.difficulty && (
                                    <span
                                      className={`font-medium capitalize ${
                                        item.difficulty === 'easy'
                                          ? 'text-emerald-700'
                                          : item.difficulty === 'hard'
                                            ? 'text-amber-700'
                                            : 'text-zinc-500'
                                      }`}
                                    >
                                      · {item.difficulty}
                                    </span>
                                  )}
                                </div>
                              );

                              const checkSingleTypedItem = () => {
                                let evalResult: TypedAnswerResult = 'empty';
                                if (style === 'rewrite' || style === 'multipleChoice') {
                                  const val = responsesRef.current.grammarExercises?.[item.id] || '';
                                  evalResult = evaluateTypedFrenchAnswer(
                                    val,
                                    item.answer,
                                    item.acceptedAlternatives || [],
                                  );
                                } else {
                                  const expList = getExpectedBlankAnswers(
                                    item.sentenceWithBlank,
                                    item.answer,
                                    item.answers,
                                  );
                                  const results = expList.map((expAns, bIdx) => {
                                    const blankKey = getBlankResponseKey(item.id, bIdx);
                                    const val = responsesRef.current.grammarExercises?.[blankKey] || '';
                                    return evaluateTypedFrenchAnswer(
                                      val,
                                      expAns,
                                      bIdx === 0 ? item.acceptedAlternatives || [] : [],
                                    );
                                  });
                                  if (results.every((r) => r === 'correct')) evalResult = 'correct';
                                  else if (results.every((r) => r === 'empty')) evalResult = 'empty';
                                  else if (results.some((r) => r === 'grammar')) evalResult = 'grammar';
                                  else if (results.some((r) => r === 'accent')) evalResult = 'accent';
                                  else evalResult = 'typo';
                                }

                                if (evalResult === 'empty') {
                                  setPracticeFeedback((prev) => ({ ...prev, [item.id]: 'empty' }));
                                  return;
                                }

                                const nextAttempts = evalResult === 'correct' ? attempts + 1 : attempts + 1;
                                setPracticeAttempts((prev) => ({ ...prev, [item.id]: nextAttempts }));
                                setPracticeFeedback((prev) => ({ ...prev, [item.id]: evalResult }));

                                const nextStats = recordTopicAccuracy(
                                  item.grammarTopic,
                                  evalResult === 'correct',
                                );
                                if (nextStats) {
                                  const nextResp: ChapterResponses = {
                                    ...responsesRef.current,
                                    grammarTopicStats: nextStats,
                                  };
                                  setResponses(nextResp);
                                  persistProgress(nextResp, completedRef.current).catch(() => {});
                                }
                              };

                              const renderSmartFeedback = (expectedDisplay: string) => {
                                if (!result) return null;
                                if (result === 'empty') {
                                  return (
                                    <p className="text-xs text-zinc-500">
                                      Type your answer first, then click Check.
                                    </p>
                                  );
                                }
                                if (result === 'correct') {
                                  return (
                                    <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg space-y-1 text-xs">
                                      <div className="flex items-center gap-1.5 font-semibold text-emerald-800">
                                        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                        <span>Correct !</span>
                                      </div>
                                      {item.explanation && (
                                        <p className="text-emerald-900/80 leading-relaxed">
                                          {item.explanation}
                                        </p>
                                      )}
                                    </div>
                                  );
                                }

                                const isMinor = result === 'accent' || result === 'typo';
                                const statusText =
                                  result === 'accent'
                                    ? 'Minor accent error — check your French accents (é, è, ê, ç...).'
                                    : result === 'typo'
                                      ? 'Minor typing error — double-check your spelling.'
                                      : 'Check the grammar — review the tense, conjugation, or agreement.';

                                if (!revealAnswer) {
                                  return (
                                    <div
                                      className={`p-2.5 rounded-lg border space-y-1 text-xs ${
                                        isMinor
                                          ? 'bg-amber-50 border-amber-200 text-amber-900'
                                          : 'bg-red-50/70 border-red-200 text-red-900'
                                      }`}
                                    >
                                      <div className="flex items-center gap-1.5 font-semibold">
                                        <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                                        <span>{statusText}</span>
                                      </div>
                                      <p className="text-[11px] opacity-90">
                                        {item.hint
                                          ? `Hint: ${item.hint}`
                                          : 'Try once more before revealing the answer.'}
                                      </p>
                                    </div>
                                  );
                                }

                                return (
                                  <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg space-y-1 text-xs text-red-900">
                                    <div className="flex items-center gap-1.5 font-semibold">
                                      <XCircle className="w-3.5 h-3.5 shrink-0" />
                                      <span>Expected answer: {expectedDisplay}</span>
                                    </div>
                                    {item.acceptedAlternatives && item.acceptedAlternatives.length > 0 && (
                                      <p className="text-[11px] text-red-800/80">
                                        Also accepted: {item.acceptedAlternatives.join(', ')}
                                      </p>
                                    )}
                                    {item.explanation && (
                                      <p className="text-zinc-700 leading-relaxed">
                                        {item.explanation}
                                      </p>
                                    )}
                                  </div>
                                );
                              };

                              if (style === 'multipleChoice') {
                                const val = responses.grammarExercises?.[item.id] || '';
                                const parts = splitSentenceBlanks(item.sentenceWithBlank);

                                return (
                                  <div
                                    key={item.id}
                                    className="p-4 border border-zinc-200/80 rounded-lg space-y-2.5"
                                  >
                                    {metaTags}
                                    <div className="text-sm text-zinc-900 flex flex-wrap items-center gap-1.5">
                                      <span className="font-mono text-xs text-zinc-400 mr-1">
                                        {i + 1}.
                                      </span>
                                      <span>{parts[0]}</span>
                                      <span className="inline-flex flex-wrap items-center gap-1 bg-zinc-100 p-1 rounded-md">
                                        {(item.options || []).map((opt) => (
                                          <button
                                            key={opt}
                                            type="button"
                                            onClick={() => {
                                              setResponses((prev) => ({
                                                ...prev,
                                                grammarExercises: {
                                                  ...prev.grammarExercises,
                                                  [item.id]: opt,
                                                },
                                              }));
                                              setPracticeFeedback((prev) => {
                                                const next = { ...prev };
                                                delete next[item.id];
                                                return next;
                                              });
                                            }}
                                            className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                                              val === opt
                                                ? 'bg-blue-700 text-white'
                                                : 'text-zinc-700 hover:bg-white'
                                            }`}
                                          >
                                            {opt}
                                          </button>
                                        ))}
                                      </span>
                                      <span>{parts.slice(1).join('___')}</span>
                                      <button
                                        type="button"
                                        onClick={checkSingleTypedItem}
                                        className="ml-auto px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md"
                                      >
                                        {attempts >= 1 && result !== 'correct' ? 'Try again' : 'Check'}
                                      </button>
                                    </div>
                                    {renderSmartFeedback(item.answer)}
                                  </div>
                                );
                              }

                              if (style === 'rewrite') {
                                const val = responses.grammarExercises?.[item.id] || '';
                                return (
                                  <div
                                    key={item.id}
                                    className="p-4 border border-zinc-200/80 rounded-lg space-y-2.5"
                                  >
                                    {metaTags}
                                    <div className="text-sm text-zinc-900">
                                      <span className="font-mono text-xs text-zinc-400 mr-2">
                                        {i + 1}.
                                      </span>
                                      <span className="font-medium">
                                        {item.sentenceWithBlank}
                                      </span>
                                    </div>
                                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                      <input
                                        type="text"
                                        value={val}
                                        onChange={(e) => {
                                          setResponses((prev) => ({
                                            ...prev,
                                            grammarExercises: {
                                              ...prev.grammarExercises,
                                              [item.id]: e.target.value,
                                            },
                                          }));
                                          if (practiceFeedback[item.id] && practiceFeedback[item.id] !== 'correct') {
                                            setPracticeFeedback((prev) => {
                                              const next = { ...prev };
                                              delete next[item.id];
                                              return next;
                                            });
                                          }
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            checkSingleTypedItem();
                                          }
                                        }}
                                        placeholder="Écrivez votre réponse..."
                                        className="flex-1 min-w-50 px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
                                      />
                                      <button
                                        type="button"
                                        onClick={checkSingleTypedItem}
                                        className="px-3 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg shrink-0"
                                      >
                                        {attempts >= 1 && result !== 'correct' ? 'Try again' : 'Check'}
                                      </button>
                                    </div>
                                    {renderSmartFeedback(item.answer)}
                                  </div>
                                );
                              }

                              // Default fillBlank style (supports 1 or multiple ___ blanks)
                              const parts = splitSentenceBlanks(item.sentenceWithBlank);
                              const expectedAnswers = getExpectedBlankAnswers(
                                item.sentenceWithBlank,
                                item.answer,
                                item.answers,
                              );

                              return (
                                <div
                                  key={item.id}
                                  className="p-4 border border-zinc-200/80 rounded-lg space-y-2.5"
                                >
                                  {metaTags}
                                  <div className="text-sm text-zinc-900 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-xs text-zinc-400 mr-1">
                                      {i + 1}.
                                    </span>
                                    {parts.map((seg, segIdx) => {
                                      if (segIdx === parts.length - 1) {
                                        return <span key={segIdx}>{seg}</span>;
                                      }
                                      const blankKey = getBlankResponseKey(item.id, segIdx);
                                      const val = responses.grammarExercises?.[blankKey] || '';
                                      return (
                                        <React.Fragment key={segIdx}>
                                          <span>{seg}</span>
                                          <input
                                            type="text"
                                            value={val}
                                            onChange={(e) => {
                                              setResponses((prev) => ({
                                                ...prev,
                                                grammarExercises: {
                                                  ...prev.grammarExercises,
                                                  [blankKey]: e.target.value,
                                                },
                                              }));
                                              if (practiceFeedback[item.id] && practiceFeedback[item.id] !== 'correct') {
                                                setPracticeFeedback((prev) => {
                                                  const next = { ...prev };
                                                  delete next[item.id];
                                                  return next;
                                                });
                                              }
                                            }}
                                            onKeyDown={(e) => {
                                              if (e.key === 'Enter') {
                                                e.preventDefault();
                                                checkSingleTypedItem();
                                              }
                                            }}
                                            placeholder="..."
                                            className="w-40 px-2.5 py-1 text-sm font-medium text-zinc-900 placeholder:text-zinc-500 border border-zinc-300 rounded-md bg-white focus:outline-none focus:border-blue-600"
                                          />
                                        </React.Fragment>
                                      );
                                    })}
                                    <button
                                      type="button"
                                      onClick={checkSingleTypedItem}
                                      className="ml-auto px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md shrink-0"
                                    >
                                      {attempts >= 1 && result !== 'correct' ? 'Try again' : 'Check'}
                                    </button>
                                  </div>
                                  {renderSmartFeedback(expectedAnswers.join(' / '))}
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => {
                                const nextFeedback: Record<string, TypedAnswerResult> = {
                                  ...practiceFeedback,
                                };
                                const nextAttempts: Record<string, number> = {
                                  ...practiceAttempts,
                                };
                                let nextStats = responsesRef.current.grammarTopicStats;
                                for (const item of chapter.exercises.grammarExercises) {
                                  if (nextFeedback[item.id] === 'correct') continue;
                                  const style = item.style || 'fillBlank';
                                  let evalResult: TypedAnswerResult = 'empty';
                                  if (style === 'rewrite' || style === 'multipleChoice') {
                                    const val = responsesRef.current.grammarExercises?.[item.id] || '';
                                    evalResult = evaluateTypedFrenchAnswer(
                                      val,
                                      item.answer,
                                      item.acceptedAlternatives || [],
                                    );
                                  } else {
                                    const expList = getExpectedBlankAnswers(
                                      item.sentenceWithBlank,
                                      item.answer,
                                      item.answers,
                                    );
                                    const resList = expList.map((expAns, bIdx) => {
                                      const bk = getBlankResponseKey(item.id, bIdx);
                                      const val = responsesRef.current.grammarExercises?.[bk] || '';
                                      return evaluateTypedFrenchAnswer(
                                        val,
                                        expAns,
                                        bIdx === 0 ? item.acceptedAlternatives || [] : [],
                                      );
                                    });
                                    if (resList.every((r) => r === 'correct')) evalResult = 'correct';
                                    else if (resList.every((r) => r === 'empty')) evalResult = 'empty';
                                    else if (resList.some((r) => r === 'grammar')) evalResult = 'grammar';
                                    else if (resList.some((r) => r === 'accent')) evalResult = 'accent';
                                    else evalResult = 'typo';
                                  }
                                  if (evalResult !== 'empty') {
                                    nextAttempts[item.id] = (nextAttempts[item.id] || 0) + 1;
                                    nextFeedback[item.id] = evalResult;
                                    if (item.grammarTopic?.trim()) {
                                      const clean = item.grammarTopic.trim();
                                      const curr = (nextStats || {})[clean] || {
                                        correct: 0,
                                        attempts: 0,
                                      };
                                      nextStats = {
                                        ...(nextStats || {}),
                                        [clean]: {
                                          correct: curr.correct + (evalResult === 'correct' ? 1 : 0),
                                          attempts: curr.attempts + 1,
                                          lastPracticedAt: new Date().toISOString(),
                                        },
                                      };
                                    }
                                  }
                                }
                                setPracticeAttempts(nextAttempts);
                                setPracticeFeedback(nextFeedback);
                                const nextResp: ChapterResponses = {
                                  ...responsesRef.current,
                                  ...(nextStats ? { grammarTopicStats: nextStats } : {}),
                                };
                                setResponses(nextResp);
                                markChecked('grammarExercises', nextResp);
                              }}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check All Answers
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 4C. TRANSFORMATION (Optional) */}
                    {sec.key === 'transformation' && (
                      <div className="space-y-4">
                        {chapter.exercises.transformation.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No transformation exercises added yet.
                          </p>
                        ) : (
                          <>
                            {chapter.exercises.transformation.map((item, i) => {
                              const val = responses.transformation?.[item.id] || '';
                              const correct =
                                normalizeFrenchAnswer(val) ===
                                normalizeFrenchAnswer(item.targetAnswer);

                              return (
                                <div
                                  key={item.id}
                                  className="p-4 border border-zinc-200/80 rounded-lg space-y-2.5"
                                >
                                  <div className="text-xs font-medium text-blue-700">
                                    {i + 1}. {item.instruction}
                                  </div>
                                  <div className="font-serif text-base text-zinc-900">
                                    {item.sourceSentence}
                                  </div>
                                  <input
                                    type="text"
                                    value={val}
                                    onChange={(e) =>
                                      setResponses((prev) => ({
                                        ...prev,
                                        transformation: {
                                          ...prev.transformation,
                                          [item.id]: e.target.value,
                                        },
                                      }))
                                    }
                                    placeholder="Écrivez la phrase transformée..."
                                    className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                                  />
                                  {isChecked && (
                                    <div
                                      className={`flex items-center gap-1.5 text-xs font-medium ${
                                        correct ? 'text-emerald-700' : 'text-red-700'
                                      }`}
                                    >
                                      {correct ? (
                                        <>
                                          <CheckCircle2 className="w-3.5 h-3.5" />
                                          <span>Correct</span>
                                        </>
                                      ) : (
                                        <>
                                          <XCircle className="w-3.5 h-3.5" />
                                          <span>Expected: {item.targetAnswer}</span>
                                        </>
                                      )}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => markChecked('transformation')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Transformations
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 4D. FORME CORRECTE (Optional) */}
                    {sec.key === 'chooseForm' && (
                      <div className="space-y-4">
                        {chapter.exercises.chooseForm.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No form choice items added yet.
                          </p>
                        ) : (
                          <>
                            {chapter.exercises.chooseForm.map((item, i) => {
                              const parts = splitSentenceBlanks(item.sentenceWithBlank);
                              const val = responses.chooseForm?.[item.id] || '';
                              const correct =
                                normalizeFrenchAnswer(val) ===
                                normalizeFrenchAnswer(item.correctOption);

                              return (
                                <div
                                  key={item.id}
                                  className="p-4 border border-zinc-200/80 rounded-lg space-y-2.5"
                                >
                                  <div className="text-sm text-zinc-900 flex flex-wrap items-center gap-1.5">
                                    <span className="font-mono text-xs text-zinc-400 mr-1">
                                      {i + 1}.
                                    </span>
                                    <span>{parts[0]}</span>
                                    <span className="inline-flex items-center gap-1 bg-zinc-100 p-1 rounded-md">
                                      {item.options.map((opt) => (
                                        <button
                                          key={opt}
                                          type="button"
                                          onClick={() =>
                                            setResponses((prev) => ({
                                              ...prev,
                                              chooseForm: {
                                                ...prev.chooseForm,
                                                [item.id]: opt,
                                              },
                                            }))
                                          }
                                          className={`px-2.5 py-1 text-xs font-medium rounded transition-colors ${
                                            val === opt
                                              ? 'bg-blue-700 text-white'
                                              : 'text-zinc-700 hover:bg-white'
                                          }`}
                                        >
                                          {opt}
                                        </button>
                                      ))}
                                    </span>
                                    <span>{parts.slice(1).join('___')}</span>
                                  </div>

                                  {isChecked && (
                                    <div
                                      className={`flex items-start gap-1.5 text-xs font-medium ${
                                        correct ? 'text-emerald-700' : 'text-red-700'
                                      }`}
                                    >
                                      {correct ? (
                                        <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                                      ) : (
                                        <XCircle className="w-4 h-4 shrink-0 mt-0.5" />
                                      )}
                                      <div>
                                        <span>
                                          {correct
                                            ? 'Correct'
                                            : `Incorrect — Expected: ${item.correctOption}`}
                                        </span>
                                        {item.explanation && (
                                          <span className="text-zinc-600 font-normal ml-2">
                                            ({item.explanation})
                                          </span>
                                        )}
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => markChecked('chooseForm')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Check Form Choices
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 5. PRODUCTION ECRITE (5-Criterion Weighted AI Assessment — No Full Rewrite) */}
                    {sec.key === 'written' && (
                      <div className="space-y-5">
                        {chapter.exercises.written.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No writing exercises added yet.
                          </p>
                        ) : (
                          <>
                            {chapter.exercises.written.map((item, i) => {
                              const val = responses.written?.[item.id] || '';
                              const wc = countWords(val);
                              const minW = item.minWords || 60;
                              const maxW = item.maxWords;
                              const showModel = !!revealedModels[item.id];
                              const aiFeedback = responses.writtenFeedback?.[item.id];
                              const isChecking = !!aiCheckingIds[item.id];
                              const aiError = aiErrors[item.id];

                              const targetLabel = maxW
                                ? `${wc} / ${minW}–${maxW} words`
                                : `${wc} / ${minW}+ words`;

                              const inRange =
                                maxW !== undefined ? wc >= minW && wc <= maxW : wc >= minW;

                              return (
                                <div
                                  key={item.id}
                                  className="p-5 border border-zinc-200 rounded-xl space-y-3.5 bg-white"
                                >
                                  <div className="flex flex-wrap items-start justify-between gap-2">
                                    <div className="space-y-1 flex-1 min-w-50">
                                      <div className="text-xs font-mono text-blue-700">
                                        {chapter.exercises.written.length > 1
                                          ? `Exercice ${i + 1}`
                                          : 'Production écrite'}
                                      </div>
                                      {item.title && (
                                        <h5 className="font-serif text-lg font-semibold text-zinc-900">
                                          Sujet : {item.title}
                                        </h5>
                                      )}
                                      <p className="text-sm text-zinc-800 leading-relaxed whitespace-pre-line">
                                        {item.prompt}
                                      </p>
                                    </div>
                                    <span
                                      className={`text-xs font-mono tabular-nums shrink-0 px-2 py-0.5 rounded-md border ${
                                        inRange
                                          ? 'text-emerald-800 bg-emerald-50 border-emerald-200'
                                          : 'text-zinc-600 bg-zinc-50 border-zinc-200'
                                      }`}
                                    >
                                      {targetLabel}
                                    </span>
                                  </div>

                                  {item.consignes && item.consignes.length > 0 && (
                                    <div className="px-3.5 py-2.5 bg-[#FAF9F6] border border-zinc-200/80 rounded-lg space-y-1">
                                      <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                                        Consignes
                                      </div>
                                      <ul className="list-disc pl-4 space-y-0.5 text-xs text-zinc-700">
                                        {item.consignes.map((c, ci) => (
                                          <li key={ci}>{c}</li>
                                        ))}
                                      </ul>
                                    </div>
                                  )}

                                  {item.guidance && (
                                    <p className="text-xs text-zinc-500">{item.guidance}</p>
                                  )}

                                  <textarea
                                    rows={6}
                                    value={val}
                                    onChange={(e) =>
                                      setResponses((prev) => ({
                                        ...prev,
                                        written: { ...prev.written, [item.id]: e.target.value },
                                      }))
                                    }
                                    placeholder="Rédigez votre texte en français ici..."
                                    className="w-full px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
                                  />

                                  <div className="flex flex-wrap items-center gap-2">
                                    <button
                                      type="button"
                                      disabled={isChecking}
                                      onClick={() => handleCheckWrittenItemWithAi(item.id)}
                                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
                                    >
                                      {isChecking ? (
                                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      ) : (
                                        <Sparkles className="w-3.5 h-3.5" />
                                      )}
                                      {isChecking
                                        ? 'Evaluating...'
                                        : aiFeedback
                                          ? 'Revise & Resubmit'
                                          : 'Check with AI'}
                                    </button>

                                    {item.modelResponse && (
                                      <button
                                        type="button"
                                        onClick={() =>
                                          setRevealedModels((prev) => ({
                                            ...prev,
                                            [item.id]: !prev[item.id],
                                          }))
                                        }
                                        className="text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:underline px-2 py-1"
                                      >
                                        {showModel ? 'Hide Model Text' : 'Show Model Text'}
                                      </button>
                                    )}
                                  </div>

                                  {aiError && (
                                    <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                                      {aiError}
                                    </div>
                                  )}

                                  {aiFeedback && (
                                    <AiFeedbackCard feedback={aiFeedback} hideFullRewrite />
                                  )}

                                  {showModel && item.modelResponse && (
                                    <div className="mt-2 p-3 bg-zinc-50 border border-zinc-200 rounded-lg text-xs text-zinc-700 whitespace-pre-line">
                                      {item.modelResponse}
                                    </div>
                                  )}
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() =>
                                markChecked('written').then(() =>
                                  setSavingNotice('Written exercises saved'),
                                )
                              }
                              className="px-4 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                            >
                              Save Draft
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 5B. RÉVISION DES CHAPITRES PRÉCÉDENTS (Spaced retrieval) */}
                    {sec.key === 'reviewPrevious' && (
                      <div className="space-y-4">
                        {(!chapter.exercises.reviewPrevious ||
                          chapter.exercises.reviewPrevious.length === 0) ? (
                          <p className="text-xs text-zinc-500">
                            No review questions added yet.
                          </p>
                        ) : (
                          <>
                            {chapter.exercises.reviewPrevious.map((item, i) => {
                              const style = item.style || 'fillBlank';
                              const val = responses.reviewPrevious?.[item.id] || '';
                              const attempts = reviewAttempts[item.id] || 0;
                              const result = reviewFeedback[item.id];
                              const reveal =
                                result === 'correct' ||
                                (attempts >= 2 && result && result !== 'empty');

                              const checkReviewItem = (overrideChoice?: number) => {
                                if (style === 'multipleChoice') {
                                  const pickedIdx =
                                    overrideChoice !== undefined
                                      ? overrideChoice
                                      : val !== ''
                                        ? Number(val)
                                        : NaN;
                                  if (Number.isNaN(pickedIdx)) {
                                    setReviewFeedback((prev) => ({ ...prev, [item.id]: 'empty' }));
                                    return;
                                  }
                                  const isOk = pickedIdx === (item.correctIndex ?? 0);
                                  const evalRes: TypedAnswerResult = isOk ? 'correct' : 'grammar';
                                  setReviewAttempts((prev) => ({ ...prev, [item.id]: attempts + 1 }));
                                  setReviewFeedback((prev) => ({ ...prev, [item.id]: evalRes }));
                                  const nextStats = recordTopicAccuracy(item.topic, isOk);
                                  if (nextStats) {
                                    const nextResp = {
                                      ...responsesRef.current,
                                      grammarTopicStats: nextStats,
                                    };
                                    setResponses(nextResp);
                                    persistProgress(nextResp, completedRef.current).catch(() => {});
                                  }
                                  return;
                                }

                                const evalRes = evaluateTypedFrenchAnswer(
                                  val,
                                  item.answer || '',
                                  item.acceptedAlternatives || [],
                                );
                                if (evalRes === 'empty') {
                                  setReviewFeedback((prev) => ({ ...prev, [item.id]: 'empty' }));
                                  return;
                                }
                                setReviewAttempts((prev) => ({ ...prev, [item.id]: attempts + 1 }));
                                setReviewFeedback((prev) => ({ ...prev, [item.id]: evalRes }));
                                const nextStats = recordTopicAccuracy(
                                  item.topic,
                                  evalRes === 'correct',
                                );
                                if (nextStats) {
                                  const nextResp = {
                                    ...responsesRef.current,
                                    grammarTopicStats: nextStats,
                                  };
                                  setResponses(nextResp);
                                  persistProgress(nextResp, completedRef.current).catch(() => {});
                                }
                              };

                              return (
                                <div
                                  key={item.id}
                                  className="p-4 border border-zinc-200/80 rounded-lg space-y-2.5"
                                >
                                  {(item.sourceChapterNumber || item.topic) && (
                                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-zinc-500">
                                      {item.sourceChapterNumber && (
                                        <span>Ch. {item.sourceChapterNumber}</span>
                                      )}
                                      {item.sourceChapterNumber && item.topic && <span>·</span>}
                                      {item.topic && <span>{item.topic}</span>}
                                    </div>
                                  )}
                                  <p className="text-sm font-medium text-zinc-900">
                                    <span className="font-mono text-xs text-zinc-400 mr-2">
                                      {i + 1}.
                                    </span>
                                    {item.question}
                                  </p>

                                  {style === 'multipleChoice' ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                      {(item.options || [])
                                        .map((opt, optIdx) => ({ opt, optIdx }))
                                        .filter(({ opt }) => opt.trim().length > 0)
                                        .map(({ opt, optIdx }) => {
                                          const isSelected = val === String(optIdx);
                                          return (
                                            <button
                                              key={optIdx}
                                              type="button"
                                              onClick={() => {
                                                setResponses((prev) => ({
                                                  ...prev,
                                                  reviewPrevious: {
                                                    ...prev.reviewPrevious,
                                                    [item.id]: String(optIdx),
                                                  },
                                                }));
                                                checkReviewItem(optIdx);
                                              }}
                                              className={`px-3 py-2 text-left text-xs font-medium rounded-lg border transition-colors ${
                                                isSelected
                                                  ? 'bg-blue-700 text-white border-blue-700'
                                                  : 'bg-white text-zinc-800 border-zinc-200 hover:bg-zinc-50'
                                              }`}
                                            >
                                              <span className="font-mono opacity-75 mr-1.5">
                                                {String.fromCharCode(65 + optIdx)}.
                                              </span>
                                              {opt}
                                            </button>
                                          );
                                        })}
                                    </div>
                                  ) : (
                                    <div className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                                      <input
                                        type="text"
                                        value={val}
                                        onChange={(e) => {
                                          setResponses((prev) => ({
                                            ...prev,
                                            reviewPrevious: {
                                              ...prev.reviewPrevious,
                                              [item.id]: e.target.value,
                                            },
                                          }));
                                          if (reviewFeedback[item.id] && reviewFeedback[item.id] !== 'correct') {
                                            setReviewFeedback((prev) => {
                                              const next = { ...prev };
                                              delete next[item.id];
                                              return next;
                                            });
                                          }
                                        }}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            checkReviewItem();
                                          }
                                        }}
                                        placeholder="Votre réponse..."
                                        className="flex-1 min-w-50 px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => checkReviewItem()}
                                        className="px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg shrink-0"
                                      >
                                        {attempts >= 1 && result !== 'correct' ? 'Try again' : 'Check'}
                                      </button>
                                    </div>
                                  )}

                                  {result && result !== 'empty' && (
                                    result === 'correct' ? (
                                      <div className="p-2.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-900 space-y-1">
                                        <div className="flex items-center gap-1.5 font-semibold">
                                          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                                          <span>Correct !</span>
                                        </div>
                                        {item.explanation && <p>{item.explanation}</p>}
                                      </div>
                                    ) : !reveal ? (
                                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 space-y-1">
                                        <div className="flex items-center gap-1.5 font-semibold">
                                          <Lightbulb className="w-3.5 h-3.5 shrink-0" />
                                          <span>
                                            {result === 'accent'
                                              ? 'Minor accent error — check your accents.'
                                              : result === 'typo'
                                                ? 'Minor spelling typo — try again.'
                                                : 'Not quite — try again.'}
                                          </span>
                                        </div>
                                        {item.hint && <p className="text-[11px]">Hint: {item.hint}</p>}
                                      </div>
                                    ) : (
                                      <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-900 space-y-1">
                                        <div className="flex items-center gap-1.5 font-semibold">
                                          <XCircle className="w-3.5 h-3.5 shrink-0" />
                                          <span>
                                            Expected:{' '}
                                            {style === 'multipleChoice'
                                              ? item.options?.[item.correctIndex ?? 0] || ''
                                              : item.answer}
                                          </span>
                                        </div>
                                        {item.explanation && (
                                          <p className="text-zinc-700">{item.explanation}</p>
                                        )}
                                      </div>
                                    )
                                  )}
                                </div>
                              );
                            })}
                            <button
                              type="button"
                              onClick={() => markChecked('reviewPrevious')}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                            >
                              Save Review Progress
                            </button>
                          </>
                        )}
                      </div>
                    )}

                    {/* 5C. UNE PETITE MISSION (Optional real-life communication task) */}
                    {sec.key === 'miniMission' && (
                      <div className="space-y-4">
                        {!chapter.exercises.miniMission ||
                        (!chapter.exercises.miniMission.title?.trim() &&
                          !chapter.exercises.miniMission.task?.trim() &&
                          !chapter.exercises.miniMission.scenario?.trim()) ? (
                          <p className="text-xs text-zinc-500">
                            No mission added for this chapter.
                          </p>
                        ) : (
                          (() => {
                            const mission = chapter.exercises.miniMission!;
                            const val = responses.miniMission || '';
                            const wc = countWords(val);
                            const minW = mission.minWords || 30;
                            const maxW = mission.maxWords;
                            const errKey = '__miniMission__';
                            const isChecking = !!aiCheckingIds[errKey];
                            const aiError = aiErrors[errKey];
                            const missionFeedback = responses.miniMissionFeedback;
                            const showExample = !!revealedModels[errKey];

                            return (
                              <div className="p-5 border border-blue-200/80 bg-blue-50/20 rounded-xl space-y-3.5">
                                <div className="flex flex-wrap items-start justify-between gap-2">
                                  <div className="space-y-1 flex-1 min-w-50">
                                    <div className="inline-flex items-center gap-1.5 text-xs font-mono text-blue-700">
                                      <MessageSquare className="w-3.5 h-3.5" />
                                      Optional real-life task
                                    </div>
                                    {mission.title && (
                                      <h5 className="font-serif text-xl font-semibold text-zinc-900">
                                        {mission.title}
                                      </h5>
                                    )}
                                  </div>
                                  <span className="text-xs font-mono tabular-nums text-zinc-600 bg-white border border-zinc-200 px-2 py-0.5 rounded-md">
                                    {maxW ? `${wc} / ${minW}–${maxW} words` : `${wc} / ${minW}+ words`}
                                  </span>
                                </div>

                                {mission.scenario && (
                                  <p className="text-sm text-zinc-700 leading-relaxed">
                                    {mission.scenario}
                                  </p>
                                )}
                                {mission.task && (
                                  <p className="text-sm font-medium text-zinc-900 leading-relaxed">
                                    {mission.task}
                                  </p>
                                )}
                                {mission.tips && mission.tips.length > 0 && (
                                  <div className="px-3.5 py-2 bg-white border border-zinc-200/80 rounded-lg space-y-1">
                                    <div className="text-[11px] font-semibold uppercase tracking-wide text-zinc-500">
                                      Useful Phrases
                                    </div>
                                    <ul className="list-disc pl-4 text-xs text-zinc-700 space-y-0.5">
                                      {mission.tips.map((t, ti) => (
                                        <li key={ti}>{t}</li>
                                      ))}
                                    </ul>
                                  </div>
                                )}

                                <textarea
                                  rows={4}
                                  value={val}
                                  onChange={(e) =>
                                    setResponses((prev) => ({
                                      ...prev,
                                      miniMission: e.target.value,
                                    }))
                                  }
                                  placeholder="Écrivez votre message en français..."
                                  className="w-full px-3.5 py-2.5 text-sm leading-relaxed text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
                                />

                                <div className="flex flex-wrap items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isChecking}
                                    onClick={handleCheckMiniMissionWithAi}
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
                                  >
                                    {isChecking ? (
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                      <Sparkles className="w-3.5 h-3.5" />
                                    )}
                                    {isChecking
                                      ? 'Checking...'
                                      : missionFeedback
                                        ? 'Revise & Resubmit'
                                        : 'Check with AI'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      markChecked('miniMission').then(() =>
                                        setSavingNotice('Mission saved'),
                                      )
                                    }
                                    className="px-3.5 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg"
                                  >
                                    Save Message
                                  </button>
                                  {mission.exampleResponse && (
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setRevealedModels((prev) => ({
                                          ...prev,
                                          [errKey]: !prev[errKey],
                                        }))
                                      }
                                      className="text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:underline px-2 py-1"
                                    >
                                      {showExample ? 'Hide Example' : 'Show Example'}
                                    </button>
                                  )}
                                </div>

                                {aiError && (
                                  <div className="px-3 py-2 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
                                    {aiError}
                                  </div>
                                )}
                                {missionFeedback && (
                                  <AiFeedbackCard feedback={missionFeedback} hideFullRewrite />
                                )}
                                {showExample && mission.exampleResponse && (
                                  <div className="p-3 bg-white border border-zinc-200 rounded-lg text-xs text-zinc-700 whitespace-pre-line">
                                    {mission.exampleResponse}
                                  </div>
                                )}
                              </div>
                            );
                          })()
                        )}
                      </div>
                    )}

                    {/* 6. AFTER-CHAPTER ARTICLE & NOTES */}
                    {sec.key === 'afterArticle' && (
                      <div className="space-y-4">
                        {!chapter.exercises.afterArticle ||
                        chapter.exercises.afterArticle.blocks.length === 0 ? (
                          <p className="text-xs text-zinc-500">
                            No after-chapter article content added yet.
                          </p>
                        ) : (
                          <div className="space-y-4">
                            {chapter.exercises.afterArticle.title && (
                              <h5 className="font-serif text-xl font-semibold text-zinc-900">
                                <RichInlineText
                                  text={chapter.exercises.afterArticle.title}
                                />
                              </h5>
                            )}
                            <ContentBlocksRenderer
                              blocks={chapter.exercises.afterArticle.blocks}
                            />
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

interface CustomBlockQuizRunnerProps {
  chapter: Chapter;
  block: CustomQuizBlock;
  initialResponses: ChapterResponses;
  isDone: boolean;
  resetSignal: number;
  onSaveProgress: (
    responses: ChapterResponses,
    completedSections: ExerciseSectionKey[],
  ) => Promise<void>;
}

const CustomBlockQuizRunner: React.FC<CustomBlockQuizRunnerProps> = ({
  chapter,
  block,
  initialResponses,
  isDone,
  resetSignal,
  onSaveProgress,
}) => {
  const blockChapter = useMemo<Chapter>(
    () => ({
      ...chapter,
      enabledSections: {
        comprehension: false,
        reponds: false,
        choixMultiple: false,
        comprehensionChooseForm: false,
        vocabMatching: false,
        completez: false,
        association: false,
        categories: false,
        usefulExpressions: false,
        grammarLesson: false,
        grammarExercises: false,
        transformation: false,
        chooseForm: false,
        written: false,
        reviewPrevious: false,
        miniMission: false,
        afterArticle: false,
        [block.type]: true,
      },
      exercises: {
        ...chapter.exercises,
        [block.type]: block.data ?? createDefaultQuizBlockData(block.type),
        sectionPlacements: { [block.type]: block.category },
        sectionIntros: {},
        sectionTitles: {},
        customBlocks: [],
      },
    }),
    [chapter, block],
  );

  const initialCompleted = useMemo<ExerciseSectionKey[]>(
    () => (isDone ? [block.type] : EMPTY_COMPLETED),
    [isDone, block.type],
  );

  return (
    <ChapterQuiz
      chapter={blockChapter}
      initialResponses={initialResponses}
      initialCompleted={initialCompleted}
      onSaveProgress={onSaveProgress}
      embeddedMode
      embeddedBlockId={block.id}
      resetSignal={resetSignal}
    />
  );
};

