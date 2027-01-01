import React, { useRef, useState } from 'react';
import { Plus, Trash2, Check, ToggleLeft, ToggleRight, X } from 'lucide-react';
import {
  EXERCISE_SECTIONS,
  QUIZ_GROUPS,
  type ChapterExercises,
  type CustomQuizBlock,
  type EnabledSectionsMap,
  type ExerciseSectionKey,
  type GrammarPracticeStyle,
  type PracticeDifficulty,
  type QuizGroup,
  type ReviewQuestionItem,
} from '../types';
import {
  collectCompletezAnswerWords,
  createDefaultQuizBlockData,
  getBlankCount,
  getExpectedBlankAnswers,
  getGrammarTopicBlocks,
  resolveSectionGroup,
  resolveSectionTitles,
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

type SelectedTarget =
  | { kind: 'builtin'; key: ExerciseSectionKey }
  | { kind: 'custom'; id: string };

function getQuizTypePickerLabel(key: ExerciseSectionKey, fallbackTitle: string): string {
  switch (key) {
    case 'comprehensionChooseForm':
      return 'Forme correcte (2 options)';
    case 'chooseForm':
      return 'Forme correcte (multi-option)';
    default:
      return fallbackTitle;
  }
}

function getCountFromData(key: ExerciseSectionKey, data: unknown): number {
  if (!data) return 0;
  switch (key) {
    case 'completez':
      return Array.isArray((data as ChapterExercises['completez']).items)
        ? (data as ChapterExercises['completez']).items.length
        : 0;
    case 'categories':
      return Array.isArray((data as ChapterExercises['categories']).items)
        ? (data as ChapterExercises['categories']).items.length
        : 0;
    case 'miniMission': {
      const m = data as ChapterExercises['miniMission'];
      return m && (m.title?.trim() || m.task?.trim() || m.scenario?.trim()) ? 1 : 0;
    }
    case 'afterArticle':
      return Array.isArray((data as ChapterExercises['afterArticle'])?.blocks)
        ? (data as ChapterExercises['afterArticle'])!.blocks.length
        : 0;
    default:
      return Array.isArray(data) ? data.length : 0;
  }
}

export const ExerciseEditorPanel: React.FC<ExerciseEditorPanelProps> = ({
  enabledSections,
  exercises: rawExercises,
  onToggleSection,
  onChangeExercises: onChangeRawExercises,
}) => {
  const [selectedTarget, setSelectedTarget] = useState<SelectedTarget>({
    kind: 'builtin',
    key: 'comprehension',
  });
  const [addingToGroup, setAddingToGroup] = useState<QuizGroup | null>(null);
  const [extraBankDraft, setExtraBankDraft] = useState('');
  const completezInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const customBlocks = rawExercises.customBlocks || [];

  // Resolve active custom block if selected (fall back to built-in comprehension if deleted)
  const activeCustomBlock =
    selectedTarget.kind === 'custom'
      ? customBlocks.find((b) => b.id === selectedTarget.id) || null
      : null;

  const activeKey: ExerciseSectionKey = activeCustomBlock
    ? activeCustomBlock.type
    : selectedTarget.kind === 'builtin'
      ? selectedTarget.key
      : 'comprehension';

  const activeBaseMeta = EXERCISE_SECTIONS.find((s) => s.key === activeKey)!;

  // Virtual exercises adapter so ALL 15 existing editor panels work identically for custom blocks
  const exercises: ChapterExercises = activeCustomBlock
    ? ({
        ...rawExercises,
        [activeCustomBlock.type]:
          activeCustomBlock.data ?? createDefaultQuizBlockData(activeCustomBlock.type),
      } as ChapterExercises)
    : rawExercises;

  const onChangeExercises = (next: ChapterExercises) => {
    if (activeCustomBlock) {
      const updatedData = next[activeCustomBlock.type];
      onChangeRawExercises({
        ...rawExercises,
        customBlocks: customBlocks.map((b) =>
          b.id === activeCustomBlock.id ? { ...b, data: updatedData } : b,
        ),
      });
    } else {
      onChangeRawExercises(next);
    }
  };

  // Build unified sidebar entries per category (both built-in and custom blocks)
  const sidebarGroups = QUIZ_GROUPS.map((groupName) => {
    const builtinEntries = EXERCISE_SECTIONS.filter((sec) => {
      if (resolveSectionGroup(sec, rawExercises.sectionPlacements) !== groupName) {
        return false;
      }
      if (sec.hiddenByDefault) {
        const count = getCountFromData(sec.key, rawExercises[sec.key]);
        const isSelectedBuiltin =
          selectedTarget.kind === 'builtin' && selectedTarget.key === sec.key;
        return enabledSections[sec.key] || count > 0 || isSelectedBuiltin;
      }
      return true;
    }).map((sec) => {
      const titles = resolveSectionTitles(sec, rawExercises.sectionTitles);
      return {
        kind: 'builtin' as const,
        id: sec.key,
        type: sec.key,
        frenchTitle: titles.frenchTitle,
        englishSubtitle: titles.englishSubtitle,
        enabled: enabledSections[sec.key],
        count: getCountFromData(sec.key, rawExercises[sec.key]),
      };
    });

    const customEntries = customBlocks
      .filter((b) => b.category === groupName)
      .map((b) => {
        const meta = EXERCISE_SECTIONS.find((s) => s.key === b.type)!;
        return {
          kind: 'custom' as const,
          id: b.id,
          type: b.type,
          frenchTitle: b.frenchTitle?.trim() || meta.frenchTitle,
          englishSubtitle: b.englishSubtitle?.trim() || meta.englishSubtitle,
          enabled: b.enabled,
          count: getCountFromData(b.type, b.data),
        };
      });

    const combined = [...builtinEntries, ...customEntries].map((entry, idx, arr) => ({
      ...entry,
      subsectionCode:
        arr.length > 1 ? String.fromCharCode(65 + Math.min(25, idx)) : undefined,
    }));

    return { groupName, entries: combined };
  });

  const activeGroupName: QuizGroup = activeCustomBlock
    ? activeCustomBlock.category
    : resolveSectionGroup(activeBaseMeta, rawExercises.sectionPlacements);

  const activeSidebarEntry = sidebarGroups
    .flatMap((g) => g.entries)
    .find((e) =>
      activeCustomBlock
        ? e.kind === 'custom' && e.id === activeCustomBlock.id
        : e.kind === 'builtin' && e.id === activeKey,
    );

  const activeTitles = activeCustomBlock
    ? {
        frenchTitle: activeCustomBlock.frenchTitle ?? activeBaseMeta.frenchTitle,
        englishSubtitle:
          activeCustomBlock.englishSubtitle ?? activeBaseMeta.englishSubtitle,
      }
    : {
        frenchTitle:
          rawExercises.sectionTitles?.[activeKey]?.frenchTitle ??
          activeBaseMeta.frenchTitle,
        englishSubtitle:
          rawExercises.sectionTitles?.[activeKey]?.englishSubtitle ??
          activeBaseMeta.englishSubtitle,
      };

  const isTitleOverridden = activeCustomBlock
    ? Boolean(
        (activeCustomBlock.frenchTitle &&
          activeCustomBlock.frenchTitle.trim() !== activeBaseMeta.frenchTitle) ||
          (activeCustomBlock.englishSubtitle &&
            activeCustomBlock.englishSubtitle.trim() !== activeBaseMeta.englishSubtitle),
      )
    : Boolean(rawExercises.sectionTitles?.[activeKey]);

  const isCustomPlacement = activeCustomBlock
    ? activeCustomBlock.category !== activeBaseMeta.group
    : activeGroupName !== activeBaseMeta.group;

  const isEnabled = activeCustomBlock
    ? activeCustomBlock.enabled
    : enabledSections[activeKey];

  const activeSectionIntro = activeCustomBlock
    ? activeCustomBlock.introText || ''
    : rawExercises.sectionIntros?.[activeKey] || '';

  const totalSectionCount = sidebarGroups.reduce(
    (sum, group) => sum + group.entries.length,
    0,
  );

  const handleAddCustomBlock = (group: QuizGroup, type: ExerciseSectionKey) => {
    const meta = EXERCISE_SECTIONS.find((s) => s.key === type)!;
    const newBlock: CustomQuizBlock = {
      id: uid('cb'),
      category: group,
      type,
      enabled: true,
      frenchTitle: meta.frenchTitle,
      englishSubtitle: meta.englishSubtitle,
      data: createDefaultQuizBlockData(type),
    };
    onChangeRawExercises({
      ...rawExercises,
      customBlocks: [...customBlocks, newBlock],
    });
    setSelectedTarget({ kind: 'custom', id: newBlock.id });
    setAddingToGroup(null);
  };

  const handleToggleCustomBlock = (id: string) => {
    onChangeRawExercises({
      ...rawExercises,
      customBlocks: customBlocks.map((b) =>
        b.id === id ? { ...b, enabled: !b.enabled } : b,
      ),
    });
  };

  const handleDeleteCustomBlock = (id: string) => {
    onChangeRawExercises({
      ...rawExercises,
      customBlocks: customBlocks.filter((b) => b.id !== id),
    });
    if (selectedTarget.kind === 'custom' && selectedTarget.id === id) {
      setSelectedTarget({ kind: 'builtin', key: 'comprehension' });
    }
  };

  const handleChangePlacement = (nextGroup: QuizGroup) => {
    if (activeCustomBlock) {
      onChangeRawExercises({
        ...rawExercises,
        customBlocks: customBlocks.map((b) =>
          b.id === activeCustomBlock.id ? { ...b, category: nextGroup } : b,
        ),
      });
      return;
    }
    const nextPlacements = { ...(rawExercises.sectionPlacements || {}) };
    if (nextGroup === activeBaseMeta.group) {
      delete nextPlacements[activeKey];
    } else {
      nextPlacements[activeKey] = nextGroup;
    }
    onChangeRawExercises({
      ...rawExercises,
      sectionPlacements:
        Object.keys(nextPlacements).length > 0 ? nextPlacements : undefined,
    });
  };

  const handleChangeHeading = (field: 'frenchTitle' | 'englishSubtitle', value: string) => {
    if (activeCustomBlock) {
      onChangeRawExercises({
        ...rawExercises,
        customBlocks: customBlocks.map((b) =>
          b.id === activeCustomBlock.id ? { ...b, [field]: value } : b,
        ),
      });
      return;
    }
    const nextTitles = { ...(rawExercises.sectionTitles || {}) };
    const current = { ...(nextTitles[activeKey] || {}) };
    if (value.trim() === '' || value === activeBaseMeta[field]) {
      delete current[field];
    } else {
      current[field] = value;
    }
    if (Object.keys(current).length === 0) {
      delete nextTitles[activeKey];
    } else {
      nextTitles[activeKey] = current;
    }
    onChangeRawExercises({
      ...rawExercises,
      sectionTitles: Object.keys(nextTitles).length > 0 ? nextTitles : undefined,
    });
  };

  const handleResetHeading = () => {
    if (activeCustomBlock) {
      onChangeRawExercises({
        ...rawExercises,
        customBlocks: customBlocks.map((b) =>
          b.id === activeCustomBlock.id
            ? {
                ...b,
                frenchTitle: activeBaseMeta.frenchTitle,
                englishSubtitle: activeBaseMeta.englishSubtitle,
              }
            : b,
        ),
      });
      return;
    }
    const nextTitles = { ...(rawExercises.sectionTitles || {}) };
    delete nextTitles[activeKey];
    onChangeRawExercises({
      ...rawExercises,
      sectionTitles: Object.keys(nextTitles).length > 0 ? nextTitles : undefined,
    });
  };

  const handleChangeSectionIntro = (value: string) => {
    if (activeCustomBlock) {
      onChangeRawExercises({
        ...rawExercises,
        customBlocks: customBlocks.map((b) =>
          b.id === activeCustomBlock.id ? { ...b, introText: value } : b,
        ),
      });
      return;
    }
    const nextIntros = { ...(rawExercises.sectionIntros || {}) };
    if (value.length === 0) {
      delete nextIntros[activeKey];
    } else {
      nextIntros[activeKey] = value;
    }
    onChangeRawExercises({
      ...rawExercises,
      sectionIntros:
        Object.keys(nextIntros).length > 0 ? nextIntros : undefined,
    });
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Section Selector & Include/Exclude List */}
      <aside className="lg:col-span-4 bg-white border border-zinc-200 rounded-xl overflow-hidden">
        <div className="px-4 py-3.5 border-b border-zinc-200 bg-zinc-50/70">
          <h3 className="text-sm font-semibold text-zinc-900">
            Chapter Sections ({totalSectionCount})
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Toggle sections on/off, or click <span className="font-semibold text-zinc-700">+ Add</span> in any category to add any quiz type.
          </p>
        </div>

        <div className="divide-y divide-zinc-100">
          {sidebarGroups.map((group) => (
            <React.Fragment key={group.groupName}>
              <div className="px-4 py-2 bg-zinc-50/90 flex items-center justify-between gap-2">
                <span className="text-[11px] font-mono font-semibold uppercase tracking-wide text-zinc-500 truncate">
                  {group.groupName}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setAddingToGroup((prev) =>
                      prev === group.groupName ? null : group.groupName,
                    )
                  }
                  className="inline-flex items-center gap-0.5 px-2 py-0.5 text-[10px] font-semibold text-blue-700 bg-white border border-blue-200 hover:bg-blue-50 rounded transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3 h-3" />
                  Add
                </button>
              </div>

              {addingToGroup === group.groupName && (
                <div className="px-3 py-2.5 bg-blue-50/40 border-b border-blue-100 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-medium text-blue-900">
                      Add quiz type to {group.groupName}:
                    </span>
                    <button
                      type="button"
                      onClick={() => setAddingToGroup(null)}
                      className="text-zinc-400 hover:text-zinc-700 p-0.5"
                      aria-label="Close picker"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 gap-1 max-h-60 overflow-y-auto pr-1">
                    {EXERCISE_SECTIONS.map((opt) => (
                      <button
                        key={opt.key}
                        type="button"
                        onClick={() => handleAddCustomBlock(group.groupName, opt.key)}
                        className="text-left px-2.5 py-1.5 text-xs bg-white border border-zinc-200 hover:border-blue-400 hover:bg-blue-50/50 rounded-md transition-colors"
                      >
                        <div className="font-semibold text-zinc-900">
                          {getQuizTypePickerLabel(opt.key, opt.frenchTitle)}
                        </div>
                        <div className="text-[10px] text-zinc-500 truncate">
                          {opt.englishSubtitle}
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {group.entries.length === 0 && (
                <div className="px-4 py-2.5 text-[11px] text-zinc-400 italic">
                  No sections here yet — click + Add above.
                </div>
              )}

              {group.entries.map((entry) => {
                const active = activeCustomBlock
                  ? entry.kind === 'custom' && entry.id === activeCustomBlock.id
                  : entry.kind === 'builtin' && entry.id === activeKey;

                return (
                  <div
                    key={`${entry.kind}_${entry.id}`}
                    className={`flex items-center justify-between gap-2 px-4 py-2.5 transition-colors ${
                      active ? 'bg-blue-50/70' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() =>
                        setSelectedTarget(
                          entry.kind === 'custom'
                            ? { kind: 'custom', id: entry.id }
                            : { kind: 'builtin', key: entry.id as ExerciseSectionKey },
                        )
                      }
                      className="flex-1 min-w-0 text-left py-0.5"
                    >
                      <div className="flex items-center gap-1.5">
                        {entry.subsectionCode && (
                          <span className="inline-flex items-center justify-center w-4 h-4 rounded bg-zinc-100 text-[10px] font-mono font-semibold text-zinc-600 shrink-0">
                            {entry.subsectionCode}
                          </span>
                        )}
                        <span
                          className={`text-xs font-semibold truncate ${
                            active
                              ? 'text-blue-800'
                              : entry.enabled
                                ? 'text-zinc-900'
                                : 'text-zinc-400'
                          }`}
                        >
                          {entry.frenchTitle}
                        </span>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400 shrink-0">
                          ({entry.count})
                        </span>
                      </div>
                      <div className="text-[11px] text-zinc-500 truncate mt-0.5">
                        {entry.kind === 'custom' ? 'Added · ' : ''}
                        {entry.englishSubtitle}
                      </div>
                    </button>

                    <div className="flex items-center gap-0.5 shrink-0">
                      {entry.kind === 'custom' && (
                        <button
                          type="button"
                          onClick={() => handleDeleteCustomBlock(entry.id)}
                          aria-label={`Remove ${entry.frenchTitle}`}
                          title="Delete this added quiz block"
                          className="p-1 text-zinc-400 hover:text-red-600 rounded transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() =>
                          entry.kind === 'custom'
                            ? handleToggleCustomBlock(entry.id)
                            : onToggleSection(entry.id as ExerciseSectionKey)
                        }
                        aria-label={`${entry.enabled ? 'Exclude' : 'Include'} ${entry.frenchTitle}`}
                        title={entry.enabled ? 'Included in chapter' : 'Excluded from chapter'}
                        className={`shrink-0 p-1 rounded transition-colors ${
                          entry.enabled
                            ? 'text-blue-700 hover:bg-blue-100/60'
                            : 'text-zinc-400 hover:bg-zinc-100'
                        }`}
                      >
                        {entry.enabled ? (
                          <ToggleRight className="w-6 h-6" />
                        ) : (
                          <ToggleLeft className="w-6 h-6" />
                        )}
                      </button>
                    </div>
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
              {activeGroupName}
              {activeSidebarEntry?.subsectionCode
                ? ` · Section ${activeSidebarEntry.subsectionCode}`
                : ''}
              {activeCustomBlock
                ? ` · Added (${getQuizTypePickerLabel(activeBaseMeta.key, activeBaseMeta.frenchTitle)})`
                : ''}
            </div>
            <h3 className="font-serif text-xl font-semibold text-zinc-900 mt-0.5">
              {activeSidebarEntry?.subsectionCode
                ? `${activeSidebarEntry.subsectionCode}. `
                : ''}
              {activeTitles.frenchTitle.trim() || activeBaseMeta.frenchTitle}
            </h3>
            <p className="text-xs text-zinc-500">
              {activeTitles.englishSubtitle.trim() || activeBaseMeta.englishSubtitle}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {activeCustomBlock && (
              <button
                type="button"
                onClick={() => handleDeleteCustomBlock(activeCustomBlock.id)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 bg-red-50 border border-red-200 hover:bg-red-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>
            )}
            <button
              type="button"
              onClick={() =>
                activeCustomBlock
                  ? handleToggleCustomBlock(activeCustomBlock.id)
                  : onToggleSection(activeKey)
              }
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
        </div>

        {/* Section Heading Override, Category Placement & Opening Context */}
        <div className="mb-6 p-4 bg-zinc-50/70 border border-zinc-200 rounded-xl space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label className="text-xs font-medium text-zinc-700">
                  Section heading (default provided)
                </label>
                {isTitleOverridden && (
                  <button
                    type="button"
                    onClick={handleResetHeading}
                    className="text-[11px] font-medium text-blue-700 hover:underline whitespace-nowrap"
                  >
                    Reset default
                  </button>
                )}
              </div>
              <input
                type="text"
                maxLength={200}
                value={activeTitles.frenchTitle}
                onChange={(e) => handleChangeHeading('frenchTitle', e.target.value)}
                placeholder={activeBaseMeta.frenchTitle}
                className="w-full px-3 py-1.5 text-xs font-medium text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="space-y-1">
              <label className="block text-xs font-medium text-zinc-700">
                Subtitle (optional)
              </label>
              <input
                type="text"
                maxLength={300}
                value={activeTitles.englishSubtitle}
                onChange={(e) => handleChangeHeading('englishSubtitle', e.target.value)}
                placeholder={activeBaseMeta.englishSubtitle}
                className="w-full px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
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

        {/* 3. CHOIX MULTIPLE (4 options) */}
        {activeKey === 'choixMultiple' && (
          <div className="space-y-4">
            {exercises.choixMultiple.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-zinc-500">
                    Question {idx + 1} (4 choices)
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
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                />
                <div className="space-y-2">
                  {[0, 1, 2, 3].map((optIdx) => {
                    const typedIdx = optIdx as 0 | 1 | 2 | 3;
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
                          value={item.options[typedIdx] ?? ''}
                          onChange={(e) => {
                            const nextOpts = [0, 1, 2, 3].map((i) =>
                              i === typedIdx ? e.target.value : (item.options[i] ?? ''),
                            );
                            onChangeExercises({
                              ...exercises,
                              choixMultiple: exercises.choixMultiple.map((x) =>
                                x.id === item.id ? { ...x, options: nextOpts } : x,
                              ),
                            });
                          }}
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          className="flex-1 px-3 py-1.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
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
                    { id: uid('mc'), question: '', options: ['', '', '', ''], correctIndex: 0 },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add 4-Option Question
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
            <p className="text-xs text-zinc-500">
              Each expression includes the French phrase, English translation, explanation/info, and an example sentence showing it in use.
            </p>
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
                    placeholder="French expression..."
                    className="px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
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
                    className="px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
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
                  placeholder="Explanation / info (supports **bold** and *italic*)..."
                  className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={item.example || ''}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        usefulExpressions: exercises.usefulExpressions.map((x) =>
                          x.id === item.id ? { ...x, example: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="Example sentence in French..."
                    className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                  />
                  <input
                    type="text"
                    value={item.exampleTranslation || ''}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        usefulExpressions: exercises.usefulExpressions.map((x) =>
                          x.id === item.id ? { ...x, exampleTranslation: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="Optional English translation of example..."
                    className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                  />
                </div>
              </div>
            ))}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  usefulExpressions: [
                    ...exercises.usefulExpressions,
                    { id: uid('ue'), french: '', english: '', note: '', example: '', exampleTranslation: '' },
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
              Recommended: 10–12 typed-answer questions. Use <code className="px-1 bg-zinc-100 rounded">___</code> for blanks. On the learner’s first wrong attempt, the app detects typing/accent slips vs grammar errors and shows your hint before revealing the answer and explanation on the second attempt.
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
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={item.difficulty || 'medium'}
                        onChange={(e) =>
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id
                                ? { ...x, difficulty: e.target.value as PracticeDifficulty }
                                : x,
                            ),
                          })
                        }
                        aria-label={`Difficulty for item ${idx + 1}`}
                        className="px-2 py-1 text-xs font-medium border border-zinc-300 rounded-md bg-white focus:outline-none focus:border-blue-600 text-zinc-900"
                      >
                        <option value="easy">Easy</option>
                        <option value="medium">Medium</option>
                        <option value="hard">Hard</option>
                      </select>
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
                        className="px-2.5 py-1 text-xs font-medium border border-zinc-300 rounded-md bg-white focus:outline-none focus:border-blue-600 text-zinc-900"
                      >
                        <option value="fillBlank">Typed answer (___)</option>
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
                        : 'e.g. Hier, Thomas ___ (aller) au marché.'
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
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
                              ? `Expected answer for Blank ${bIdx + 1}`
                              : 'Expected answer (e.g. est allé)'
                          }
                          className="px-3 py-1.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                        />
                      ))}
                      <input
                        type="text"
                        value={(item.acceptedAlternatives || []).join(', ')}
                        onChange={(e) => {
                          const alts = e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id ? { ...x, acceptedAlternatives: alts } : x,
                            ),
                          });
                        }}
                        placeholder="Accepted alternatives (comma-separated, optional)"
                        className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                      />
                    </div>
                  ) : style === 'multipleChoice' ? (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                        className="px-3 py-1.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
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
                        className="px-3 py-1.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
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
                        className="px-3 py-1.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                      />
                      <input
                        type="text"
                        value={(item.acceptedAlternatives || []).join(', ')}
                        onChange={(e) => {
                          const alts = e.target.value
                            .split(',')
                            .map((s) => s.trim())
                            .filter(Boolean);
                          onChangeExercises({
                            ...exercises,
                            grammarExercises: exercises.grammarExercises.map((x) =>
                              x.id === item.id ? { ...x, acceptedAlternatives: alts } : x,
                            ),
                          });
                        }}
                        placeholder="Accepted alternatives (comma-separated, optional)"
                        className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                      />
                    </div>
                  )}

                  {/* Hint, Topic & Explanation */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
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
                      placeholder="Hint shown after 1st wrong attempt (e.g. completed action → passé composé)"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                    />
                    <input
                      type="text"
                      value={item.grammarTopic || ''}
                      onChange={(e) =>
                        onChangeExercises({
                          ...exercises,
                          grammarExercises: exercises.grammarExercises.map((x) =>
                            x.id === item.id ? { ...x, grammarTopic: e.target.value } : x,
                          ),
                        })
                      }
                      placeholder="Grammar topic (e.g. Passé composé vs imparfait)"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={item.explanation || ''}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        grammarExercises: exercises.grammarExercises.map((x) =>
                          x.id === item.id ? { ...x, explanation: e.target.value } : x,
                        ),
                      })
                    }
                    placeholder="Explanation revealed when solved or after 2nd attempt..."
                    className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                  />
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
                      acceptedAlternatives: [],
                      hint: '',
                      explanation: '',
                      grammarTopic: '',
                      difficulty: 'medium',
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

        {/* 13. PRODUCTION ECRITE (Structured prompt + 5-criterion AI assessment) */}
        {activeKey === 'written' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              Early B1 suggested target: 60–80 words (scaling up to 150–180 words by the end of the book). The AI evaluates 5 weighted criteria (Task 25%, Grammar 25%, Vocabulary 20%, Coherence 20%, Spelling 10%) without rewriting the student’s entire text.
            </p>
            {exercises.written.map((item, idx) => (
              <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3">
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
                <input
                  type="text"
                  value={item.title || ''}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      written: exercises.written.map((x) =>
                        x.id === item.id ? { ...x, title: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Sujet / Title (e.g. Un nouveau départ)"
                  className="w-full px-3 py-2 text-sm font-medium border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                />
                <textarea
                  rows={3}
                  value={item.prompt}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      written: exercises.written.map((x) =>
                        x.id === item.id ? { ...x, prompt: e.target.value } : x,
                      ),
                    })
                  }
                  placeholder="Scenario / Writing prompt (e.g. Imaginez que vous venez de déménager dans une nouvelle ville...)"
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                />
                <div className="space-y-1.5">
                  <label className="block text-[11px] font-medium text-zinc-600">
                    Consignes (one bullet per line)
                  </label>
                  <textarea
                    rows={3}
                    value={(item.consignes || []).join('\n')}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        written: exercises.written.map((x) =>
                          x.id === item.id
                            ? {
                                ...x,
                                consignes: e.target.value
                                  .split('\n')
                                  .map((line) => line.replace(/^[-•*]\s*/, '')),
                              }
                            : x,
                        ),
                      })
                    }
                    placeholder={'Utilisez le passé composé.\nUtilisez l’imparfait pour les descriptions.\nEmployez au moins trois expressions étudiées dans ce chapitre.'}
                    className="w-full px-3 py-2 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                  />
                </div>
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
                    placeholder="Extra guidance / focus for the AI evaluator..."
                    className="sm:col-span-6 px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                  />
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500 shrink-0">Min</span>
                    <input
                      type="number"
                      min={10}
                      max={1000}
                      value={item.minWords ?? 60}
                      onChange={(e) =>
                        onChangeExercises({
                          ...exercises,
                          written: exercises.written.map((x) =>
                            x.id === item.id
                              ? { ...x, minWords: Number(e.target.value) || 60 }
                              : x,
                          ),
                        })
                      }
                      className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                    />
                  </div>
                  <div className="sm:col-span-3 flex items-center gap-1.5">
                    <span className="text-[11px] text-zinc-500 shrink-0">Max</span>
                    <input
                      type="number"
                      min={10}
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
                      placeholder="80"
                      className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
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
                  placeholder="Optional reference/model response (kept hidden unless learner clicks Show Model Text)..."
                  className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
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
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Writing Exercise
            </button>
          </div>
        )}

        {/* 13B. RÉVISION DES CHAPITRES PRÉCÉDENTS (Optional, ~3 retrieval questions) */}
        {activeKey === 'reviewPrevious' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              Leave this section off for Chapter 1. From Chapter 2 onward, add around 3 short retrieval questions revisiting vocabulary or grammar from earlier chapters.
            </p>
            {(exercises.reviewPrevious || []).map((item, idx) => {
              const style = item.style || 'fillBlank';
              const updateItem = (patch: Partial<ReviewQuestionItem>) => {
                onChangeExercises({
                  ...exercises,
                  reviewPrevious: (exercises.reviewPrevious || []).map((x) =>
                    x.id === item.id ? { ...x, ...patch } : x,
                  ),
                });
              };
              return (
                <div key={item.id} className="p-4 border border-zinc-200 rounded-lg space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-mono text-zinc-500">
                      Review Question {idx + 1}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        value={style}
                        onChange={(e) => {
                          const nextStyle = e.target.value as 'fillBlank' | 'multipleChoice';
                          updateItem({
                            style: nextStyle,
                            ...(nextStyle === 'multipleChoice' && (!item.options || item.options.length === 0)
                              ? { options: ['', '', '', ''], correctIndex: 0 }
                              : {}),
                          });
                        }}
                        className="px-2.5 py-1 text-xs font-medium border border-zinc-300 rounded-md bg-white text-zinc-900 focus:outline-none focus:border-blue-600"
                      >
                        <option value="fillBlank">Typed answer / blank</option>
                        <option value="multipleChoice">Multiple choice (4 options)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          onChangeExercises({
                            ...exercises,
                            reviewPrevious: (exercises.reviewPrevious || []).filter(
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
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <input
                      type="number"
                      min={1}
                      max={999}
                      value={item.sourceChapterNumber ?? ''}
                      onChange={(e) =>
                        updateItem({
                          sourceChapterNumber: e.target.value ? Number(e.target.value) : undefined,
                        })
                      }
                      placeholder="From chapter # (optional)"
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                    />
                    <input
                      type="text"
                      value={item.topic || ''}
                      onChange={(e) => updateItem({ topic: e.target.value })}
                      placeholder="Topic (e.g. Vocabulary, Passé composé)"
                      className="sm:col-span-2 px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                    />
                  </div>
                  <input
                    type="text"
                    value={item.question}
                    onChange={(e) => updateItem({ question: e.target.value })}
                    placeholder={
                      style === 'fillBlank'
                        ? 'Sentence with ___ or short question...'
                        : 'Review question in French...'
                    }
                    className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                  />
                  {style === 'multipleChoice' ? (
                    <div className="space-y-2">
                      {[0, 1, 2, 3].map((optIdx) => {
                        const typedIdx = optIdx as 0 | 1 | 2 | 3;
                        return (
                          <div key={optIdx} className="flex items-center gap-2">
                            <input
                              type="radio"
                              name={`rev_correct_${item.id}`}
                              checked={(item.correctIndex ?? 0) === typedIdx}
                              onChange={() => updateItem({ correctIndex: typedIdx })}
                              aria-label={`Mark review option ${optIdx + 1} correct`}
                            />
                            <span className="text-xs font-mono text-zinc-500 w-5">
                              {String.fromCharCode(65 + optIdx)}.
                            </span>
                            <input
                              type="text"
                              value={item.options?.[typedIdx] ?? ''}
                              onChange={(e) => {
                                const nextOpts = [0, 1, 2, 3].map((i) =>
                                  i === typedIdx ? e.target.value : (item.options?.[i] ?? ''),
                                );
                                updateItem({ options: nextOpts });
                              }}
                              placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                              className="flex-1 px-3 py-1.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                            />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      <input
                        type="text"
                        value={item.answer || ''}
                        onChange={(e) => updateItem({ answer: e.target.value })}
                        placeholder="Expected answer..."
                        className="px-3 py-1.5 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                      />
                      <input
                        type="text"
                        value={(item.acceptedAlternatives || []).join(', ')}
                        onChange={(e) =>
                          updateItem({
                            acceptedAlternatives: e.target.value
                              .split(',')
                              .map((s) => s.trim())
                              .filter(Boolean),
                          })
                        }
                        placeholder="Accepted alternatives (comma-separated)"
                        className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                      />
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={item.hint || ''}
                      onChange={(e) => updateItem({ hint: e.target.value })}
                      placeholder="Optional hint shown after 1st wrong attempt..."
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                    />
                    <input
                      type="text"
                      value={item.explanation || ''}
                      onChange={(e) => updateItem({ explanation: e.target.value })}
                      placeholder="Optional explanation..."
                      className="px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                    />
                  </div>
                </div>
              );
            })}
            <button
              type="button"
              onClick={() =>
                onChangeExercises({
                  ...exercises,
                  reviewPrevious: [
                    ...(exercises.reviewPrevious || []),
                    {
                      id: uid('rev'),
                      topic: '',
                      style: 'fillBlank',
                      question: '',
                      answer: '',
                      acceptedAlternatives: [],
                      hint: '',
                      explanation: '',
                    },
                  ],
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
            >
              <Plus className="w-4 h-4" />
              Add Review Question
            </button>
          </div>
        )}

        {/* 13C. UNE PETITE MISSION (Optional real-life communication task) */}
        {activeKey === 'miniMission' && (
          <div className="space-y-4">
            <p className="text-xs text-zinc-500">
              An optional short real-life communication challenge connecting the story to everyday situations in France (e.g. inviting someone for coffee, reporting an apartment issue, explaining why you’re late).
            </p>
            <div className="p-4 border border-zinc-200 rounded-lg space-y-3">
              <input
                type="text"
                value={exercises.miniMission?.title || ''}
                onChange={(e) =>
                  onChangeExercises({
                    ...exercises,
                    miniMission: {
                      title: e.target.value,
                      scenario: exercises.miniMission?.scenario || '',
                      task: exercises.miniMission?.task || '',
                      tips: exercises.miniMission?.tips || [],
                      minWords: exercises.miniMission?.minWords ?? 30,
                      maxWords: exercises.miniMission?.maxWords ?? 50,
                      exampleResponse: exercises.miniMission?.exampleResponse || '',
                    },
                  })
                }
                placeholder="Mission title (e.g. Inviter quelqu’un à prendre un café)"
                className="w-full px-3 py-2 text-sm font-medium border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
              <textarea
                rows={2}
                value={exercises.miniMission?.scenario || ''}
                onChange={(e) =>
                  onChangeExercises({
                    ...exercises,
                    miniMission: {
                      title: exercises.miniMission?.title || '',
                      scenario: e.target.value,
                      task: exercises.miniMission?.task || '',
                      tips: exercises.miniMission?.tips || [],
                      minWords: exercises.miniMission?.minWords ?? 30,
                      maxWords: exercises.miniMission?.maxWords ?? 50,
                      exampleResponse: exercises.miniMission?.exampleResponse || '',
                    },
                  })
                }
                placeholder="Situation / context (e.g. You just moved next door to Thomas and Oscar and want to invite them for a coffee...)"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
              <textarea
                rows={2}
                value={exercises.miniMission?.task || ''}
                onChange={(e) =>
                  onChangeExercises({
                    ...exercises,
                    miniMission: {
                      title: exercises.miniMission?.title || '',
                      scenario: exercises.miniMission?.scenario || '',
                      task: e.target.value,
                      tips: exercises.miniMission?.tips || [],
                      minWords: exercises.miniMission?.minWords ?? 30,
                      maxWords: exercises.miniMission?.maxWords ?? 50,
                      exampleResponse: exercises.miniMission?.exampleResponse || '',
                    },
                  })
                }
                placeholder="What to write (e.g. Write a short, polite message suggesting a time and place.)"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
              <div className="space-y-1.5">
                <label className="block text-[11px] font-medium text-zinc-600">
                  Optional tips / useful phrases (one per line)
                </label>
                <textarea
                  rows={2}
                  value={(exercises.miniMission?.tips || []).join('\n')}
                  onChange={(e) =>
                    onChangeExercises({
                      ...exercises,
                      miniMission: {
                        title: exercises.miniMission?.title || '',
                        scenario: exercises.miniMission?.scenario || '',
                        task: exercises.miniMission?.task || '',
                        tips: e.target.value
                          .split('\n')
                          .map((line) => line.replace(/^[-•*]\s*/, '')),
                        minWords: exercises.miniMission?.minWords ?? 30,
                        maxWords: exercises.miniMission?.maxWords ?? 50,
                        exampleResponse: exercises.miniMission?.exampleResponse || '',
                      },
                    })
                  }
                  placeholder={'Ça vous dit de… ?\nOn pourrait se retrouver…'}
                  className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-2.5">
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500 shrink-0">Min words</span>
                  <input
                    type="number"
                    min={5}
                    max={500}
                    value={exercises.miniMission?.minWords ?? 30}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        miniMission: {
                          title: exercises.miniMission?.title || '',
                          scenario: exercises.miniMission?.scenario || '',
                          task: exercises.miniMission?.task || '',
                          tips: exercises.miniMission?.tips || [],
                          minWords: Number(e.target.value) || 30,
                          maxWords: exercises.miniMission?.maxWords,
                          exampleResponse: exercises.miniMission?.exampleResponse || '',
                        },
                      })
                    }
                    className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 bg-white"
                  />
                </div>
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-zinc-500 shrink-0">Max words</span>
                  <input
                    type="number"
                    min={5}
                    max={500}
                    value={exercises.miniMission?.maxWords ?? ''}
                    onChange={(e) =>
                      onChangeExercises({
                        ...exercises,
                        miniMission: {
                          title: exercises.miniMission?.title || '',
                          scenario: exercises.miniMission?.scenario || '',
                          task: exercises.miniMission?.task || '',
                          tips: exercises.miniMission?.tips || [],
                          minWords: exercises.miniMission?.minWords ?? 30,
                          maxWords: e.target.value ? Number(e.target.value) : undefined,
                          exampleResponse: exercises.miniMission?.exampleResponse || '',
                        },
                      })
                    }
                    placeholder="50"
                    className="w-full px-2.5 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
                  />
                </div>
              </div>
              <textarea
                rows={2}
                value={exercises.miniMission?.exampleResponse || ''}
                onChange={(e) =>
                  onChangeExercises({
                    ...exercises,
                    miniMission: {
                      title: exercises.miniMission?.title || '',
                      scenario: exercises.miniMission?.scenario || '',
                      task: exercises.miniMission?.task || '',
                      tips: exercises.miniMission?.tips || [],
                      minWords: exercises.miniMission?.minWords ?? 30,
                      maxWords: exercises.miniMission?.maxWords,
                      exampleResponse: e.target.value,
                    },
                  })
                }
                placeholder="Optional example message..."
                className="w-full px-3 py-1.5 text-xs border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
            </div>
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
