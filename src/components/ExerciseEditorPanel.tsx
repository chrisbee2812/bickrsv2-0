import React, { useRef, useState } from 'react';
import { Plus, Trash2, Check, ToggleLeft, ToggleRight, X } from 'lucide-react';
import {
  EXERCISE_SECTIONS,
  QUIZ_GROUPS,
  type ChapterExercises,
  type EnabledSectionsMap,
  type ExerciseSectionKey,
  type GrammarPracticeStyle,
  type QuizGroup,
} from '../types';
import {
  collectCompletezAnswerWords,
  getBlankCount,
  getExpectedBlankAnswers,
  getGrammarTopicBlocks,
  groupExerciseSections,
  resolveSectionGroup,
  splitSentenceBlanks,
  syncCompletezWordBank,
  uid,
} from '../utils/textAlignment';
import { ContentBlocksEditor } from './ContentBlocksEditor';

interface ExerciseEditorPanelProps {
  enabledSections: EnabledSectionsMap;
  exercises: ChapterExercises;
  onToggleSection: (key: ExerciseSectionKey) => void;
  onChangeExercises: (next: ChapterExercises) => void;
}

export const ExerciseEditorPanel: React.FC<ExerciseEditorPanelProps> = ({
  enabledSections,
  exercises,
  onToggleSection,
  onChangeExercises,
}) => {
  const [activeKey, setActiveKey] = useState<ExerciseSectionKey>('comprehension');
  const [extraBankDraft, setExtraBankDraft] = useState('');
  const completezInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const activeBaseMeta = EXERCISE_SECTIONS.find((s) => s.key === activeKey)!;
  const groupedAllSections = groupExerciseSections(
    EXERCISE_SECTIONS,
    exercises.sectionPlacements,
  );
  const activeGroupName = resolveSectionGroup(
    activeBaseMeta,
    exercises.sectionPlacements,
  );
  const activeMeta =
    groupedAllSections
      .flatMap((g) => g.sections)
      .find((s) => s.key === activeKey) || activeBaseMeta;
  const isCustomPlacement = activeGroupName !== activeBaseMeta.group;
  const isEnabled = enabledSections[activeKey];
  const activeSectionIntro = exercises.sectionIntros?.[activeKey] || '';

  const handleChangePlacement = (nextGroup: QuizGroup) => {
    const nextPlacements = { ...(exercises.sectionPlacements || {}) };
    if (nextGroup === activeBaseMeta.group) {
      delete nextPlacements[activeKey];
    } else {
      nextPlacements[activeKey] = nextGroup;
    }
    onChangeExercises({
      ...exercises,
      sectionPlacements:
        Object.keys(nextPlacements).length > 0 ? nextPlacements : undefined,
    });
  };

  const handleChangeSectionIntro = (value: string) => {
    const nextIntros = { ...(exercises.sectionIntros || {}) };
    if (value.length === 0) {
      delete nextIntros[activeKey];
    } else {
      nextIntros[activeKey] = value;
    }
    onChangeExercises({
      ...exercises,
      sectionIntros:
        Object.keys(nextIntros).length > 0 ? nextIntros : undefined,
    });
  };

  const getItemCount = (key: ExerciseSectionKey): number => {
    switch (key) {
      case 'comprehension':
        return exercises.comprehension.length;
      case 'reponds':
        return exercises.reponds.length;
      case 'choixMultiple':
        return exercises.choixMultiple.length;
      case 'comprehensionChooseForm':
        return exercises.comprehensionChooseForm?.length || 0;
      case 'vocabMatching':
        return exercises.vocabMatching.length;
      case 'completez':
        return exercises.completez.items.length;
      case 'association':
        return exercises.association.length;
      case 'categories':
        return exercises.categories.items.length;
      case 'usefulExpressions':
        return exercises.usefulExpressions.length;
      case 'grammarLesson':
        return exercises.grammarLesson.length;
      case 'grammarExercises':
        return exercises.grammarExercises.length;
      case 'transformation':
        return exercises.transformation.length;
      case 'chooseForm':
        return exercises.chooseForm.length;
      case 'written':
        return exercises.written.length;
      case 'afterArticle':
        return exercises.afterArticle?.blocks.length || 0;
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Section Selector & Include/Exclude List */}
      <aside className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-zinc-200 bg-zinc-50/70">
          <h3 className="text-sm font-semibold text-zinc-900">
            Chapter Sections ({EXERCISE_SECTIONS.length})
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Toggle which sections appear at the end of this chapter.
          </p>
        </div>

        <div className="divide-y divide-zinc-100">
          {groupedAllSections.map((group) => (
            <React.Fragment key={group.groupName}>
              <div className="px-4 py-2 bg-zinc-50/90 text-[11px] font-mono font-semibold uppercase tracking-wide text-zinc-500">
                {group.groupName}
              </div>
              {group.sections.map((sec) => {
                const active = activeKey === sec.key;
                const enabled = enabledSections[sec.key];
                const count = getItemCount(sec.key);

                return (
                  <div
                    key={sec.key}
                    className={`flex items-center justify-between gap-2 px-4 py-2.5 transition-colors ${
                      active ? 'bg-blue-50/70' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => setActiveKey(sec.key)}
                      className="flex-1 min-w-0 text-left py-0.5"
                    >
                      <div className="flex items-center gap-1.5">
                        {sec.subsectionCode && (
                          <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-zinc-100 text-[10px] font-mono font-semibold text-zinc-600 shrink-0">
                            {sec.subsectionCode}
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold truncate ${
                            active ? 'text-blue-800' : enabled ? 'text-zinc-900' : 'text-zinc-400'
                          }`}
                        >
                          {sec.frenchTitle}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
                          ({count})
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                        {sec.englishSubtitle}
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleSection(sec.key)}
                      aria-label={`${enabled ? 'Exclude' : 'Include'} ${sec.frenchTitle}`}
                      title={enabled ? 'Included in chapter' : 'Excluded from chapter'}
                      className={`shrink-0 p-1 rounded transition-colors ${
                        enabled ? 'text-blue-700 hover:bg-blue-100/60' : 'text-zinc-400 hover:bg-zinc-100'
                      }`}
                    >
                      {enabled ? (
                        <ToggleRight className="w-6 h-6" />
                      ) : (
                        <ToggleLeft className="w-6 h-6" />
                      )}
                    </button>
                  </div>
                );
              })}
            </React.Fragment>
          ))}
        </div>
      </aside>

      {/* Active Section Editor */}
      <div className="lg:col-span-8 bg-white border border-zinc-200 rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-4 pb-4 mb-5 border-b border-zinc-200">
          <div>
            <div className="text-xs font-mono text-zinc-500">
              {activeMeta.group}
              {activeMeta.subsectionCode ? ` · Section ${activeMeta.subsectionCode}` : ''}
            </div>
            <h3 className="font-serif text-xl font-semibold text-zinc-900 mt-0.5">
              {activeMeta.subsectionCode ? `${activeMeta.subsectionCode}. ` : ''}
              {activeMeta.frenchTitle}
            </h3>
            <p className="text-xs text-zinc-500">{activeMeta.englishSubtitle}</p>
          </div>

          <button
            type="button"
            onClick={() => onToggleSection(activeKey)}
            className={`inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
              isEnabled
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-zinc-100 border-zinc-200 text-zinc-600'
            }`}
          >
            {isEnabled ? <Check className="w-3.5 h-3.5" /> : null}
            {isEnabled ? 'Included in Chapter' : 'Excluded (Click to Include)'}
          </button>
        </div>

        {/* Category Placement & Optional Opening Context */}
        <div className="mb-6 p-4 bg-zinc-50/70 border border-zinc-200 rounded-xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label className="text-xs font-medium text-zinc-700">
              Place under category
            </label>
            <div className="flex items-center gap-2">
              <select
                value={activeGroupName}
                onChange={(e) => handleChangePlacement(e.target.value as QuizGroup)}
                className="px-3 py-1.5 text-xs font-medium text-zinc-900 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
              >
                {QUIZ_GROUPS.map((group) => (
                  <option key={group} value={group}>
                    {group}
                  </option>
                ))}
              </select>
              {isCustomPlacement && (
                <button
                  type="button"
                  onClick={() => handleChangePlacement(activeBaseMeta.group)}
                  className="text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap"
                >
                  Reset
                </button>
              )}
            </div>
          </div>

          <div className="space-y-1">
            <label className="block text-xs font-medium text-zinc-700">
              Opening context / instructions (optional)
            </label>
            <textarea
              rows={2}
              maxLength={4000}
              value={activeSectionIntro}
              onChange={(e) => handleChangeSectionIntro(e.target.value)}
              placeholder="Optional text displayed at the start of this quiz section (supports **bold**)."
              className="w-full px-3 py-2 text-xs leading-relaxed text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {!isEnabled && (
          <div className="mb-5 px-4 py-3 bg-zinc-50 border border-zinc-200 rounded-lg text-xs text-zinc-600">
            This section is currently excluded from the reader view for this chapter. You can still edit its items or re-enable it anytime.
          </div>
        )}

        {/* 1. COMPREHENSION DE LECTURE (True / False) */}
        {activeKey === 'comprehension' && (
          <div className="space-y-4">
            {exercises.comprehension.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono text-zinc-500">Statement {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        comprehension: exercises.comprehension.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                    aria-label="Remove statement"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.statement}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      comprehension: exercises.comprehension.map((x) =>
                        x.id === item.id ? { ...x, statement: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="French statement from the chapter..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
                <div className="flex flex-wrap items-center gap-3">
                  <span className="text-xs font-medium text-zinc-600">Correct Answer:</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        comprehension: exercises.comprehension.map((x) =>
                          x.id === item.id ? { ...x, isTrue: true } : x,
                        ),
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                      item.isTrue
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-zinc-700 border-zinc-200'
                    }`}
                  >
                    Vrai (True)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        comprehension: exercises.comprehension.map((x) =>
                          x.id === item.id ? { ...x, isTrue: false } : x,
                        ),
                      })
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded-md border ${
                      !item.isTrue
                        ? 'bg-blue-700 text-white border-blue-700'
                        : 'bg-white text-zinc-700 border-zinc-200'
                    }`}
                  >
                    Faux (False)
                  </button>
                </div>
                <input
                  type="text"
                  value={item.explanation || ''}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      comprehension: exercises.comprehension.map((x) =>
                        x.id === item.id ? { ...x, explanation: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Optional explanation shown after checking..."
                  className="w-full px-3 py-1.5 text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  comprehension: [
                    ...exercises.comprehension,
                    { id: uid('tf'), statement: '', isTrue: true, explanation: '' },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add True / False Statement
            </button>
          </div>
        )}

        {/* 2. REPONDS AUX QUESTIONS */}
        {activeKey === 'reponds' && (
          <div className="space-y-4">
            {exercises.reponds.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500">Question {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        reponds: exercises.reponds.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.question}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      reponds: exercises.reponds.map((x) =>
                        x.id === item.id ? { ...x, question: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Question in French..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
                <textarea
                  rows={2}
                  value={item.sampleAnswer}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      reponds: exercises.reponds.map((x) =>
                        x.id === item.id ? { ...x, sampleAnswer: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Model answer in French..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  reponds: [...exercises.reponds, { id: uid('rq'), question: '', sampleAnswer: '' }],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Question
            </button>
          </div>
        )}

        {/* 3. CHOIX MULTIPLE (Strictly 3 options) */}
        {activeKey === 'choixMultiple' && (
          <div className="space-y-4">
            {exercises.choixMultiple.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500">
                    Question {idx + 1} (3 choices)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        choixMultiple: exercises.choixMultiple.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.question}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      choixMultiple: exercises.choixMultiple.map((x) =>
                        x.id === item.id ? { ...x, question: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Multiple choice question in French..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
                <div className="space-y-2">
                  {[0, 1, 2].map((optIdx) => {
                    const typedIdx = optIdx as 0 | 1 | 2;
                    return (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`mc_correct_${item.id}`}
                          checked={item.correctIndex === typedIdx}
                          onChange={() =>
                            onChangeExercises({
                              ...exercises,
                              choixMultiple: exercises.choixMultiple.map((x) =>
                                x.id === item.id ? { ...x, correctIndex: typedIdx } : x,
                              ),
                            })
                          }
                          aria-label={`Mark option ${optIdx + 1} correct`}
                        />
                        <span className="text-xs font-mono text-zinc-500 w-5">
                          {String.fromCharCode(65 + optIdx)}.
                        </span>
                        <input
                          type="text"
                          value={item.options[typedIdx]}
                          onChange={(e) => {
                            const nextOpts: [string, string, string] = [...item.options] as [
                              string,
                              string,
                              string,
                            ];
                            nextOpts[typedIdx] = e.target.value;
                            onChangeExercises({
                              ...exercises,
                              choixMultiple: exercises.choixMultiple.map((x) =>
                                x.id === item.id ? { ...x, options: nextOpts } : x,
                              ),
                            });
                          }}
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          className="flex-1 px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  choixMultiple: [
                    ...exercises.choixMultiple,
                    { id: uid('mc'), question: '', options: ['', '', ''], correctIndex: 0 },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add 3-Option Question
            </button>
          </div>
        )}

        {/* 3B. COMPREHENSION CHOOSE THE CORRECT FORM (2 OPTIONS, OPTIONAL) */}
        {activeKey === 'comprehensionChooseForm' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              Enter a sentence with <span className="font-mono">___</span> where the two word options belong (e.g. <span className="font-mono">Lucas est ___.</span>), enter both words below, and mark the correct one.
            </p>
            {(exercises.comprehensionChooseForm || []).map((item, idx) => {
              const opt0 = item.options[0] ?? '';
              const opt1 = item.options[1] ?? '';
              const isOpt0Correct = item.correctOption === opt0 && opt0.length > 0;
              const isOpt1Correct = item.correctOption === opt1 && opt1.length > 0 && !isOpt0Correct;
              const previewParts = splitSentenceBlanks(item.sentenceWithBlank || '___');

              const updateItem = (nextPatch: Partial<typeof item>) => {
                onChangeExercises({
                  ...exercises,
                  comprehensionChooseForm: (exercises.comprehensionChooseForm || []).map((x) =>
                    x.id === item.id ? { ...x, ...nextPatch } : x,
                  ),
                });
              };

              return (
                <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3 bg-white">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-zinc-500">
                      Sentence {idx + 1} (use ___ for the choice)
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeExercises({
                          ...exercises,
                          comprehensionChooseForm: (
                            exercises.comprehensionChooseForm || []
                          ).filter((x) => x.id !== item.id),
                        })
                      }
                      className="text-zinc-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={item.sentenceWithBlank}
                    onChange={(e) => updateItem({ sentenceWithBlank: e.target.value })}
                    placeholder="e.g. Lucas est ___."
                    className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {[0, 1].map((optIdx) => {
                      const val = item.options[optIdx] ?? '';
                      const isCorrect = optIdx === 0 ? isOpt0Correct : isOpt1Correct;
                      return (
                        <div key={optIdx} className="flex items-center gap-1.5">
                          <input
                            type="text"
                            value={val}
                            onChange={(e) => {
                              const nextVal = e.target.value;
                              const nextOptions = [item.options[0] ?? '', item.options[1] ?? ''];
                              const prevVal = nextOptions[optIdx];
                              nextOptions[optIdx] = nextVal;
                              const shouldUpdateCorrect =
                                item.correctOption === prevVal ||
                                (!item.correctOption && optIdx === 0);
                              updateItem({
                                options: nextOptions,
                                ...(shouldUpdateCorrect ? { correctOption: nextVal } : {}),
                              });
                            }}
                            placeholder={optIdx === 0 ? 'Option 1 (e.g. nouveau)' : 'Option 2 (e.g. nouvelle)'}
                            className="flex-1 min-w-0 px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                          />
                          <button
                            type="button"
                            disabled={!val.trim()}
                            onClick={() => updateItem({ correctOption: val })}
                            className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border whitespace-nowrap shrink-0 transition-colors disabled:opacity-40 ${
                              isCorrect
                                ? 'bg-emerald-600 text-white border-emerald-600'
                                : 'bg-white text-zinc-600 border-zinc-200 hover:bg-zinc-50'
                            }`}
                          >
                            {isCorrect ? 'Correct' : 'Set Correct'}
                          </button>
                        </div>
                      );
                    })}
                  </div>

                  {(item.sentenceWithBlank.trim() || opt0.trim() || opt1.trim()) && (
                    <div className="px-3 py-2 bg-zinc-50 border border-zinc-200/70 rounded-lg text-xs text-zinc-600">
                      <span className="font-mono text-[10px] uppercase text-zinc-400 mr-2">Preview:</span>
                      <span className="text-zinc-900 font-medium">
                        {previewParts[0]}({opt0.trim() || 'option 1'} / {opt1.trim() || 'option 2'})
                        {previewParts.slice(1).join('___')}
                      </span>
                    </div>
                  )}

                  <input
                    type="text"
                    value={item.explanation || ''}
                    onChange={(e) => updateItem({ explanation: e.target.value })}
                    placeholder="Optional explanation shown after checking..."
                    className="w-full px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  comprehensionChooseForm: [
                    ...(exercises.comprehensionChooseForm || []),
                    {
                      id: uid('ccf'),
                      sentenceWithBlank: '',
                      options: ['', ''],
                      correctOption: '',
                      explanation: '',
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Two-Option Sentence
            </button>
          </div>
        )}

        {/* 4. VOCAB MATCHING */}
        {activeKey === 'vocabMatching' && (
          <div className="space-y-3">
            {exercises.vocabMatching.map((pair, idx) => (
              <div key={pair.id} className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    value={pair.french}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        vocabMatching: exercises.vocabMatching.map((x) =>
                          x.id === pair.id ? { ...x, french: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder={`French word ${idx + 1}`}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />
                </div>
                <div className="sm:col-span-5">
                  <input
                    type="text"
                    value={pair.english}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        vocabMatching: exercises.vocabMatching.map((x) =>
                          x.id === pair.id ? { ...x, english: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder={`English translation ${idx + 1}`}
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />
                </div>
                <div className="sm:col-span-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        vocabMatching: exercises.vocabMatching.filter((x) => x.id !== pair.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1.5"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  vocabMatching: [
                    ...exercises.vocabMatching,
                    { id: uid('vm'), french: '', english: '' },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Vocabulary Pair
            </button>
          </div>
        )}

        {/* 5. COMPLETEZ */}
        {activeKey === 'completez' && (() => {
          const allowReuse = Boolean(exercises.completez.allowWordReuse);
          const answerWords = collectCompletezAnswerWords(exercises.completez.items);
          const answerCountMap = new Map<string, number>();
          for (const w of answerWords) {
            answerCountMap.set(w, (answerCountMap.get(w) || 0) + 1);
          }

          const updateCompletezItems = (
            nextItems: typeof exercises.completez.items,
            nextAllowReuse = allowReuse,
          ) => {
            onChangeExercises({
              ...exercises,
              completez: {
                ...exercises.completez,
                allowWordReuse: nextAllowReuse,
                wordBank: syncCompletezWordBank(
                  exercises.completez.items,
                  nextItems,
                  exercises.completez.wordBank,
                  nextAllowReuse,
                ),
                items: nextItems,
              },
            });
          };

          const handleAddExtraBankWords = () => {
            const additions = extraBankDraft
              .split(',')
              .map((w) => w.trim())
              .filter(Boolean);
            if (additions.length === 0) return;
            const nextBank = allowReuse
              ? Array.from(new Set([...exercises.completez.wordBank, ...additions]))
              : [...exercises.completez.wordBank, ...additions];
            onChangeExercises({
              ...exercises,
              completez: {
                ...exercises.completez,
                wordBank: nextBank,
              },
            });
            setExtraBankDraft('');
          };

          // Track which chips come from phrase answers vs extra decoys
          const seenAnswerCounts = new Map<string, number>();

          return (
            <div className="space-y-5">
              {/* Auto-synced Word Bank + Usage Rule */}
              <div className="p-4 bg-zinc-50/70 border border-zinc-200 rounded-xl space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold text-zinc-900">
                      Word / Phrase Bank
                    </div>
                    <p className="text-[11px] text-zinc-500 mt-0.5">
                      Automatically built from every &ldquo;Correct Word / Phrase&rdquo; below. Add optional decoy words if needed.
                    </p>
                  </div>

                  <div className="inline-flex p-1 bg-white rounded-lg border border-zinc-200 shrink-0">
                    <button
                      type="button"
                      onClick={() => updateCompletezItems(exercises.completez.items, false)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        !allowReuse
                          ? 'bg-zinc-900 text-white'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Use once
                    </button>
                    <button
                      type="button"
                      onClick={() => updateCompletezItems(exercises.completez.items, true)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors ${
                        allowReuse
                          ? 'bg-zinc-900 text-white'
                          : 'text-zinc-600 hover:text-zinc-900'
                      }`}
                    >
                      Allow reuse
                    </button>
                  </div>
                </div>

                {/* Live Bank Chips */}
                <div className="flex flex-wrap gap-1.5 min-h-8 p-2.5 bg-white border border-zinc-200 rounded-lg">
                  {exercises.completez.wordBank.length === 0 ? (
                    <span className="text-xs text-zinc-400 italic">
                      Fill in any &ldquo;Correct Word / Phrase&rdquo; box below to populate the word bank...
                    </span>
                  ) : (
                    exercises.completez.wordBank.map((word, wbIdx) => {
                      const expectedMax = answerCountMap.get(word) || 0;
                      const seenSoFar = seenAnswerCounts.get(word) || 0;
                      const isAnswerWord = seenSoFar < expectedMax;
                      if (isAnswerWord) {
                        seenAnswerCounts.set(word, seenSoFar + 1);
                      }

                      return (
                        <span
                          key={`${word}-${wbIdx}`}
                          className={`inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium rounded-md border ${
                            isAnswerWord
                              ? 'bg-blue-50/70 border-blue-200 text-blue-900'
                              : 'bg-zinc-100 border-zinc-200 text-zinc-700'
                          }`}
                        >
                          <span>{word}</span>
                          {!isAnswerWord && (
                            <button
                              type="button"
                              onClick={() =>
                                onChangeExercises({
                                  ...exercises,
                                  completez: {
                                    ...exercises.completez,
                                    wordBank: exercises.completez.wordBank.filter(
                                      (_, idx) => idx !== wbIdx,
                                    ),
                                  },
                                })
                              }
                              title="Remove extra decoy word"
                              className="text-zinc-400 hover:text-red-600 ml-0.5"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          )}
                        </span>
                      );
                    })
                  )}
                </div>

                {/* Add Optional Extra Decoy Words */}
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={extraBankDraft}
                    onChange={(e) => setExtraBankDraft(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddExtraBankWords();
                      }
                    }}
                    placeholder="Optional extra decoy word(s), comma-separated..."
                    className="flex-1 min-w-50 px-3 py-1.5 text-xs bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400"
                  />
                  <button
                    type="button"
                    onClick={handleAddExtraBankWords}
                    className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-100 rounded-lg"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Extra Word
                  </button>
                </div>
              </div>

              {/* Phrases List */}
              <div className="space-y-3">
                {exercises.completez.items.map((item, idx) => {
                  const expectedAnswers = getExpectedBlankAnswers(
                    item.sentenceWithBlank,
                    item.answer,
                    item.answers,
                  );
                  const parts = splitSentenceBlanks(item.sentenceWithBlank);
                  const blankCount = getBlankCount(item.sentenceWithBlank);
                  const detectedRawBlanks = parts.length - 1;

                  const handleInsertBlank = () => {
                    const inputEl = completezInputRefs.current[item.id];
                    let nextSentence = '';
                    if (
                      inputEl &&
                      typeof inputEl.selectionStart === 'number' &&
                      typeof inputEl.selectionEnd === 'number'
                    ) {
                      const start = inputEl.selectionStart;
                      const end = inputEl.selectionEnd;
                      const before = item.sentenceWithBlank.slice(0, start);
                      const after = item.sentenceWithBlank.slice(end);
                      const padLeft = before.length > 0 && !before.endsWith(' ') ? ' ' : '';
                      const padRight = after.length > 0 && !after.startsWith(' ') ? ' ' : '';
                      nextSentence = `${before}${padLeft}___${padRight}${after}`;
                    } else {
                      nextSentence = item.sentenceWithBlank
                        ? `${item.sentenceWithBlank} ___`
                        : '___';
                    }

                    const nextCount = getBlankCount(nextSentence);
                    const nextAnswers = Array.from(
                      { length: nextCount },
                      (_, bIdx) => expectedAnswers[bIdx] ?? '',
                    );
                    const nextItems = exercises.completez.items.map((x) =>
                      x.id === item.id
                        ? {
                            ...x,
                            sentenceWithBlank: nextSentence,
                            answer: nextAnswers[0] || '',
                            answers: nextAnswers,
                          }
                        : x,
                    );
                    updateCompletezItems(nextItems);
                  };

                  return (
                    <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-mono text-zinc-500">
                          Phrase {idx + 1} · {blankCount} blank{blankCount > 1 ? 's' : ''} (type ___ for each blank)
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={handleInsertBlank}
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded"
                          >
                            <Plus className="w-3 h-3" />
                            Insert Blank (___)
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              updateCompletezItems(
                                exercises.completez.items.filter((x) => x.id !== item.id),
                              )
                            }
                            className="text-zinc-400 hover:text-red-600 p-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <input
                        ref={(el) => {
                          completezInputRefs.current[item.id] = el;
                        }}
                        type="text"
                        value={item.sentenceWithBlank}
                        onChange={(e) => {
                          const nextSentence = e.target.value;
                          const nextCount = getBlankCount(nextSentence);
                          const nextAnswers = Array.from(
                            { length: nextCount },
                            (_, bIdx) => expectedAnswers[bIdx] ?? '',
                          );
                          const nextItems = exercises.completez.items.map((x) =>
                            x.id === item.id
                              ? {
                                  ...x,
                                  sentenceWithBlank: nextSentence,
                                  answer: nextAnswers[0] || '',
                                  answers: nextAnswers,
                                }
                              : x,
                          );
                          updateCompletezItems(nextItems);
                        }}
                        placeholder="e.g. Le café est près de la ___ et le ___ brille."
                        className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                      />

                      {detectedRawBlanks > 0 && (
                        <div className="px-3 py-2 bg-zinc-50 border border-zinc-200/70 rounded-lg text-xs text-zinc-700 leading-relaxed flex flex-wrap items-center gap-1">
                          {parts.map((seg, segIdx) => (
                            <React.Fragment key={segIdx}>
                              <span>{seg}</span>
                              {segIdx < parts.length - 1 && (
                                <span className="inline-flex items-center px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 font-mono text-[11px] font-semibold">
                                  Blank {segIdx + 1}
                                  {expectedAnswers[segIdx]?.trim()
                                    ? `: ${expectedAnswers[segIdx].trim()}`
                                    : ''}
                                </span>
                              )}
                            </React.Fragment>
                          ))}
                        </div>
                      )}

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {expectedAnswers.map((ansVal, bIdx) => (
                          <div key={bIdx} className="space-y-1">
                            <label className="block text-[11px] font-medium text-zinc-600">
                              {blankCount > 1
                                ? `Blank ${bIdx + 1} — Correct Word / Phrase`
                                : 'Correct Word / Phrase'}
                            </label>
                            <input
                              type="text"
                              value={ansVal}
                              onChange={(e) => {
                                const nextAnswers = expectedAnswers.map((v, vi) =>
                                  vi === bIdx ? e.target.value : v,
                                );
                                const nextItems = exercises.completez.items.map((x) =>
                                  x.id === item.id
                                    ? {
                                        ...x,
                                        answer: nextAnswers[0] || '',
                                        answers: nextAnswers,
                                      }
                                    : x,
                                );
                                updateCompletezItems(nextItems);
                              }}
                              placeholder={
                                blankCount > 1
                                  ? `Correct word for Blank ${bIdx + 1}`
                                  : 'Correct word/phrase (auto-adds to bank)'
                              }
                              className="w-full px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                            />
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })}
                <button
                  type="button"
                  onClick={() =>
                    updateCompletezItems([
                      ...exercises.completez.items,
                      { id: uid('cp'), sentenceWithBlank: '', answer: '', answers: [''] },
                    ])
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  Add Complétez Sentence
                </button>
              </div>
            </div>
          );
        })()}

        {/* 6. ASSOCIATION (All in French) */}
        {activeKey === 'association' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              Enter each French word and its French definition or description.
            </p>
            {exercises.association.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500">Item {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        association: exercises.association.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.word}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      association: exercises.association.map((x) =>
                        x.id === item.id ? { ...x, word: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="French word..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
                <input
                  type="text"
                  value={item.descriptionFr}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      association: exercises.association.map((x) =>
                        x.id === item.id ? { ...x, descriptionFr: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Description in French..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  association: [
                    ...exercises.association,
                    { id: uid('as'), word: '', descriptionFr: '' },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add French Association
            </button>
          </div>
        )}

        {/* 7. CATEGORIES (Drag & Drop) */}
        {activeKey === 'categories' && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Categories (comma-separated)
              </label>
              <input
                type="text"
                value={exercises.categories.categoryNames.join(', ')}
                onChange={(e) =>
                  onChangeExercises({
                    ...exercises,
                    categories: {
                      ...exercises.categories,
                      categoryNames: e.target.value
                        .split(',')
                        .map((c) => c.trim())
                        .filter(Boolean),
                    },
                  })
                }
                placeholder="e.g. Noms, Verbes, Adjectifs"
                className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
              />
            </div>

            <div className="space-y-2.5">
              {exercises.categories.items.map((item) => (
                <div key={item.id} className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                  <div className="sm:col-span-5">
                    <input
                      type="text"
                      value={item.word}
                      onChange={(e) =>
                        onChangeExercises({
                          ...exercises,
                          categories: {
                            ...exercises.categories,
                            items: exercises.categories.items.map((x) =>
                              x.id === item.id ? { ...x, word: e.target.value } : x,
                            ),
                          },
                        })
                      }
                      placeholder="Word to sort..."
                      className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                    />
                  </div>
                  <div className="sm:col-span-5">
                    <select
                      value={item.category}
                      onChange={(e) =>
                        onChangeExercises({
                          ...exercises,
                          categories: {
                            ...exercises.categories,
                            items: exercises.categories.items.map((x) =>
                              x.id === item.id ? { ...x, category: e.target.value } : x,
                            ),
                          },
                        })
                      }
                      className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg bg-white focus:outline-none focus:border-blue-600 text-zinc-900"
                    >
                      <option value="">Select category...</option>
                      {exercises.categories.categoryNames.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="sm:col-span-1 flex justify-end">
                    <button
                      type="button"
                      onClick={() =>
                        onChangeExercises({
                          ...exercises,
                          categories: {
                            ...exercises.categories,
                            items: exercises.categories.items.filter((x) => x.id !== item.id),
                          },
                        })
                      }
                      className="text-zinc-400 hover:text-red-600 p-1.5"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={() =>
                  onChangeExercises({
                    ...exercises,
                    categories: {
                      ...exercises.categories,
                      items: [
                        ...exercises.categories.items,
                        {
                          id: uid('cat'),
                          word: '',
                          category: exercises.categories.categoryNames[0] || '',
                        },
                      ],
                    },
                  })
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                Add Word to Categorize
              </button>
            </div>
          </div>
        )}

        {/* 8. USEFUL EXPRESSIONS */}
        {activeKey === 'usefulExpressions' && (
          <div className="space-y-4">
            {exercises.usefulExpressions.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500">Expression {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        usefulExpressions: exercises.usefulExpressions.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={item.french}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        usefulExpressions: exercises.usefulExpressions.map((x) =>
                          x.id === item.id ? { ...x, french: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="French phrase from chapter..."
                    className="px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />
                  <input
                    type="text"
                    value={item.english}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        usefulExpressions: exercises.usefulExpressions.map((x) =>
                          x.id === item.id ? { ...x, english: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="English translation..."
                    className="px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />
                </div>
                <input
                  type="text"
                  value={item.note || ''}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      usefulExpressions: exercises.usefulExpressions.map((x) =>
                        x.id === item.id ? { ...x, note: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Explanation & context (supports **bold**)..."
                  className="w-full px-3 py-1.5 text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  usefulExpressions: [
                    ...exercises.usefulExpressions,
                    { id: uid('ue'), french: '', english: '', note: '' },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Useful Expression
            </button>
          </div>
        )}

        {/* 9. GRAMMAR LESSON */}
        {activeKey === 'grammarLesson' && (
          <div className="space-y-5">
            {exercises.grammarLesson.map((topic, tIdx) => {
              const topicBlocks = getGrammarTopicBlocks(topic);

              return (
                <div key={topic.id} className="p-4 border border-zinc-200 rounded-lg space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono text-zinc-500">Grammar Topic {tIdx + 1}</span>
                    <button
                      type="button"
                      onClick={() =>
                        onChangeExercises({
                          ...exercises,
                          grammarLesson: exercises.grammarLesson.filter((x) => x.id !== topic.id),
                        })
                      }
                      className="text-zinc-400 hover:text-red-600 p-1"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>

                  <input
                    type="text"
                    value={topic.title}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        grammarLesson: exercises.grammarLesson.map((x) =>
                          x.id === topic.id ? { ...x, title: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="Topic title (e.g. Present tense of avoir, or Polite conditional)"
                    className="w-full px-3 py-2 text-sm font-medium border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />

                  <div className="space-y-2">
                    <div className="text-xs font-medium text-zinc-700">
                      Grammar Content (Subheadings, Paragraphs, Lists &amp; Tables)
                    </div>
                    <ContentBlocksEditor
                      blocks={topicBlocks}
                      onChange={(nextBlocks) =>
                        onChangeExercises({
                          ...exercises,
                          grammarLesson: exercises.grammarLesson.map((x) =>
                            x.id === topic.id
                              ? {
                                  ...x,
                                  explanation: '',
                                  conjugationHeaders: [],
                                  conjugationRows: [],
                                  blocks: nextBlocks,
                                }
                              : x,
                          ),
                        })
                      }
                    />
                  </div>

                  {/* Examples */}
                  <div className="pt-2 border-t border-zinc-100 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-medium text-zinc-700">Examples</span>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeExercises({
                            ...exercises,
                            grammarLesson: exercises.grammarLesson.map((x) =>
                              x.id === topic.id
                                ? {
                                    ...x,
                                    examples: [...x.examples, { id: uid('ex'), fr: '', en: '' }],
                                  }
                                : x,
                            ),
                          })
                        }
                        className="text-xs font-medium text-blue-700 hover:underline"
                      >
                        + Add Example
                      </button>
                    </div>
                    {topic.examples.map((ex) => (
                      <div key={ex.id} className="grid grid-cols-1 sm:grid-cols-11 gap-2 items-center">
                        <input
                          type="text"
                          value={ex.fr}
                          onChange={(e) =>
                            onChangeExercises({
                              ...exercises,
                              grammarLesson: exercises.grammarLesson.map((x) =>
                                x.id === topic.id
                                  ? {
                                      ...x,
                                      examples: x.examples.map((eItem) =>
                                        eItem.id === ex.id
                                          ? { ...eItem, fr: e.target.value }
                                          : eItem,
                                      ),
                                    }
                                  : x,
                              ),
                            })
                          }
                          placeholder="French example..."
                          className="sm:col-span-5 px-3 py-1.5 text-xs border border-zinc-200 rounded text-zinc-900 placeholder:text-zinc-400 bg-white"
                        />
                        <input
                          type="text"
                          value={ex.en}
                          onChange={(e) =>
                            onChangeExercises({
                              ...exercises,
                              grammarLesson: exercises.grammarLesson.map((x) =>
                                x.id === topic.id
                                  ? {
                                      ...x,
                                      examples: x.examples.map((eItem) =>
                                        eItem.id === ex.id
                                          ? { ...eItem, en: e.target.value }
                                          : eItem,
                                      ),
                                    }
                                  : x,
                              ),
                            })
                          }
                          placeholder="English translation..."
                          className="sm:col-span-5 px-3 py-1.5 text-xs border border-zinc-200 rounded text-zinc-900 placeholder:text-zinc-400 bg-white"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            onChangeExercises({
                              ...exercises,
                              grammarLesson: exercises.grammarLesson.map((x) =>
                                x.id === topic.id
                                  ? {
                                      ...x,
                                      examples: x.examples.filter((eItem) => eItem.id !== ex.id),
                                    }
                                  : x,
                              ),
                            })
                          }
                          className="sm:col-span-1 text-zinc-400 hover:text-red-600 p-1 justify-self-end"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}

            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  grammarLesson: [
                    ...exercises.grammarLesson,
                    {
                      id: uid('gr'),
                      title: '',
                      explanation: '',
                      blocks: [{ id: uid('blk'), type: 'paragraph', text: '' }],
                      examples: [{ id: uid('ex'), fr: '', en: '' }],
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Grammar Topic
            </button>
          </div>
        )}

        {/* 10. PRATIQUE (Grammar Practice — flexible quiz styles) */}
        {activeKey === 'grammarExercises' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              Defaults to filling blanks in a phrase (supports one or multiple <code className="px-1 bg-zinc-100 rounded">___</code> blanks), or switch any item to Multiple Choice / Rewrite as levels progress.
            </p>
            {exercises.grammarExercises.map((item, idx) => {
              const style: GrammarPracticeStyle = item.style || 'fillBlank';
              const expectedAnswers = getExpectedBlankAnswers(
                item.sentenceWithBlank,
                item.answer,
                item.answers,
              );
              const blankCount = getBlankCount(item.sentenceWithBlank);

              return (
                <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono text-zinc-500">
                      Item {idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      <select
                        value={style}
                        onChange={(e) => {
                          const nextStyle = e.target.value as GrammarPracticeStyle;
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id
                                ? {
                                    ...x,
                                    style: nextStyle,
                                    options:
                                      nextStyle === 'multipleChoice' && (!x.options || x.options.length === 0)
                                        ? ['option 1', 'option 2']
                                        : x.options,
                                  }
                                : x,
                            ),
                          });
                        }}
                        aria-label={`Practice style for item ${idx + 1}`}
                        className="px-2.5 py-1 text-xs font-medium border border-zinc-200 rounded-md bg-zinc-50 focus:outline-none focus:border-blue-600 text-zinc-900"
                      >
                        <option value="fillBlank">Fill in the blank (___)</option>
                        <option value="multipleChoice">Choose from options</option>
                        <option value="rewrite">Rewrite / Full sentence</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.filter(
                              (x) => x.id !== item.id,
                            ),
                          })
                        }
                        className="text-zinc-400 hover:text-red-600 p-1"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <input
                    type="text"
                    value={item.sentenceWithBlank}
                    onChange={(e) => {
                      const nextSentence = e.target.value;
                      const nextCount = getBlankCount(nextSentence);
                      const nextAnswers = Array.from(
                        { length: nextCount },
                        (_, bIdx) => expectedAnswers[bIdx] ?? '',
                      );
                      onChangeExercises({
                        ...exercises,
                        grammarExercises: exercises.grammarExercises.map((x) =>
                          x.id === item.id
                            ? {
                                ...x,
                                sentenceWithBlank: nextSentence,
                                ...(style === 'fillBlank'
                                  ? {
                                      answer: nextAnswers[0] || '',
                                      answers: nextAnswers,
                                    }
                                  : {}),
                              }
                            : x,
                        ),
                      });
                    }}
                    placeholder={
                      style === 'rewrite'
                        ? 'Prompt or sentence to rewrite...'
                        : 'e.g. Camille ___ dans le café. (use ___ for blanks)'
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />

                  {style === 'fillBlank' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {expectedAnswers.map((ansVal, bIdx) => (
                        <input
                          key={bIdx}
                          type="text"
                          value={ansVal}
                          onChange={(e) => {
                            const nextAnswers = expectedAnswers.map((v, vi) =>
                              vi === bIdx ? e.target.value : v,
                            );
                            onChangeExercises({
                              ...exercises,
                              grammarExercises: exercises.grammarExercises.map((x) =>
                                x.id === item.id
                                  ? {
                                      ...x,
                                      answer: nextAnswers[0] || '',
                                      answers: nextAnswers,
                                    }
                                  : x,
                              ),
                            });
                          }}
                          placeholder={
                            blankCount > 1
                              ? `Correct word for Blank ${bIdx + 1}`
                              : 'Correct word (e.g. entre)'
                          }
                          className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                        />
                      ))}
                      <input
                        type="text"
                        value={item.hint || ''}
                        onChange={(e) =>
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id ? { ...x, hint: e.target.value } : x,
                            ),
                          })
                        }
                        placeholder="Optional verb/hint (e.g. entrer — présent)"
                        className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                      />
                    </div>
                  ) : style === 'multipleChoice' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <input
                        type="text"
                        value={(item.options || []).join(', ')}
                        onChange={(e) => {
                          const opts = e.target.value
                            .split(',')
                            .map((o) => o.trim())
                            .filter(Boolean);
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id ? { ...x, options: opts } : x,
                            ),
                          });
                        }}
                        placeholder="Options (comma-separated)"
                        className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                      />
                      <input
                        type="text"
                        value={item.answer}
                        onChange={(e) =>
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id ? { ...x, answer: e.target.value } : x,
                            ),
                          })
                        }
                        placeholder="Correct option"
                        className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                      />
                      <input
                        type="text"
                        value={item.hint || ''}
                        onChange={(e) =>
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id ? { ...x, hint: e.target.value } : x,
                            ),
                          })
                        }
                        placeholder="Optional grammar hint"
                        className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                      />
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={item.answer}
                        onChange={(e) =>
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id ? { ...x, answer: e.target.value } : x,
                            ),
                          })
                        }
                        placeholder="Expected rewritten sentence..."
                        className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                      />
                      <input
                        type="text"
                        value={item.hint || ''}
                        onChange={(e) =>
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id ? { ...x, hint: e.target.value } : x,
                            ),
                          })
                        }
                        placeholder="Optional instruction / tense hint"
                        className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                      />
                    </div>
                  )}
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  grammarExercises: [
                    ...exercises.grammarExercises,
                    {
                      id: uid('ge'),
                      style: 'fillBlank',
                      sentenceWithBlank: '',
                      answer: '',
                      answers: [''],
                      hint: '',
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Practice Item
            </button>
          </div>
        )}

        {/* 11. TRANSFORMATION */}
        {activeKey === 'transformation' && (
          <div className="space-y-4">
            {exercises.transformation.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500">Transformation {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        transformation: exercises.transformation.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.instruction}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      transformation: exercises.transformation.map((x) =>
                        x.id === item.id ? { ...x, instruction: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Instruction (e.g. Passez au passé composé)"
                  className="w-full px-3 py-1.5 text-xs font-medium border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
                <input
                  type="text"
                  value={item.sourceSentence}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      transformation: exercises.transformation.map((x) =>
                        x.id === item.id ? { ...x, sourceSentence: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Original sentence..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
                <input
                  type="text"
                  value={item.targetAnswer}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      transformation: exercises.transformation.map((x) =>
                        x.id === item.id ? { ...x, targetAnswer: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Expected transformed sentence..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  transformation: [
                    ...exercises.transformation,
                    { id: uid('tr'), instruction: '', sourceSentence: '', targetAnswer: '' },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Transformation Exercise
            </button>
          </div>
        )}

        {/* 12. CHOOSE THE CORRECT FORM */}
        {activeKey === 'chooseForm' && (
          <div className="space-y-4">
            {exercises.chooseForm.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500">
                    Sentence {idx + 1} (use ___ for the form choice)
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        chooseForm: exercises.chooseForm.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <input
                  type="text"
                  value={item.sentenceWithBlank}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      chooseForm: exercises.chooseForm.map((x) =>
                        x.id === item.id ? { ...x, sentenceWithBlank: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="e.g. Ce café est ___ que l'autre."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={item.options.join(', ')}
                    onChange={(e) => {
                      const opts = e.target.value
                        .split(',')
                        .map((o) => o.trim())
                        .filter(Boolean);
                      onChangeExercises({
                        ...exercises,
                        chooseForm: exercises.chooseForm.map((x) =>
                          x.id === item.id ? { ...x, options: opts } : x,
                        ),
                      });
                    }}
                    placeholder="Choices (comma-separated, e.g. meilleur, mieux)"
                    className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />
                  <input
                    type="text"
                    value={item.correctOption}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        chooseForm: exercises.chooseForm.map((x) =>
                          x.id === item.id ? { ...x, correctOption: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="Correct option (e.g. meilleur)"
                    className="px-3 py-1.5 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />
                </div>
                <input
                  type="text"
                  value={item.explanation || ''}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      chooseForm: exercises.chooseForm.map((x) =>
                        x.id === item.id ? { ...x, explanation: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Optional grammar explanation..."
                  className="w-full px-3 py-1.5 text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  chooseForm: [
                    ...exercises.chooseForm,
                    {
                      id: uid('cf'),
                      sentenceWithBlank: '',
                      options: ['meilleur', 'mieux'],
                      correctOption: 'meilleur',
                      explanation: '',
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Form Choice Sentence
            </button>
          </div>
        )}

        {/* 13. PRODUCTION ECRITE (2+ written questions, AI-checked) */}
        {activeKey === 'written' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              Guided French writing prompts (typically 2 exercises starting at 20–30 words and scaling up in higher books). Learners can submit their writing for instant AI feedback.
            </p>
            {exercises.written.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500">Exercice {idx + 1}</span>
                  <button
                    type="button"
                    onClick={() =>
                      onChangeExercises({
                        ...exercises,
                        written: exercises.written.filter((x) => x.id !== item.id),
                      })
                    }
                    className="text-zinc-400 hover:text-red-600 p-1"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <textarea
                  rows={2}
                  value={item.prompt}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      written: exercises.written.map((x) =>
                        x.id === item.id ? { ...x, prompt: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Writing prompt in French or English..."
                  className="w-full px-3 py-2 text-sm border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                  <input
                    type="text"
                    value={item.guidance || ''}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        written: exercises.written.map((x) =>
                          x.id === item.id ? { ...x, guidance: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="Guidance / grammar focus (also guides the AI checker)..."
                    className="sm:col-span-6 px-3 py-1.5 text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                  />
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500 shrink-0">Min</span>
                    <input
                      type="number"
                      min={5}
                      max={1000}
                      value={item.minWords ?? 20}
                      onChange={(e) =>
                        onChangeExercises({
                          ...exercises,
                          written: exercises.written.map((x) =>
                            x.id === item.id
                              ? { ...x, minWords: Number(e.target.value) || 20 }
                              : x,
                          ),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500 shrink-0">Max</span>
                    <input
                      type="number"
                      min={5}
                      max={1500}
                      value={item.maxWords ?? ''}
                      onChange={(e) =>
                        onChangeExercises({
                          ...exercises,
                          written: exercises.written.map((x) =>
                            x.id === item.id
                              ? {
                                  ...x,
                                  maxWords: e.target.value ? Number(e.target.value) : undefined,
                                }
                              : x,
                          ),
                        })
                      }
                      placeholder="30"
                      className="w-full px-2.5 py-1.5 text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                    />
                  </div>
                </div>
                <textarea
                  rows={2}
                  value={item.modelResponse || ''}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      written: exercises.written.map((x) =>
                        x.id === item.id ? { ...x, modelResponse: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Optional example / model response..."
                  className="w-full px-3 py-1.5 text-xs border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
                />
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  written: [
                    ...exercises.written,
                    { id: uid('wr'), prompt: '', guidance: '', minWords: 20, maxWords: 30, modelResponse: '' },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Writing Exercise
            </button>
          </div>
        )}

        {/* 14. AFTER-CHAPTER ARTICLE & NOTES */}
        {activeKey === 'afterArticle' && (
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Article Title
              </label>
              <input
                type="text"
                value={exercises.afterArticle?.title || ''}
                onChange={(e) =>
                  onChangeExercises({
                    ...exercises,
                    afterArticle: {
                      title: e.target.value,
                      blocks: exercises.afterArticle?.blocks || [],
                    },
                  })
                }
                placeholder="e.g. Note culturelle — Les cafés lyonnais"
                className="w-full px-3 py-2 text-sm font-medium border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-400 bg-white"
              />
            </div>

            <ContentBlocksEditor
              blocks={exercises.afterArticle?.blocks || []}
              onChange={(nextBlocks) =>
                onChangeExercises({
                  ...exercises,
                  afterArticle: {
                    title: exercises.afterArticle?.title || '',
                    blocks: nextBlocks,
                  },
                })
              }
            />
          </div>
        )}
      </div>
    </div>
  );
};
