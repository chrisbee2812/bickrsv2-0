import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Save,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type { BookIntroSection } from '../types';
import { uid } from '../utils/textAlignment';
import {
  buildBookAppendixTemplate,
  buildBookOneIntroTemplate,
} from '../data/bookIntroTemplates';
import { ContentBlocksEditor } from './ContentBlocksEditor';
import { ContentBlocksRenderer } from './ContentBlocksRenderer';
import { RichInlineText } from './RichInlineText';

interface BookIntroViewProps {
  variant?: 'intro' | 'appendix';
  levelPartLabel: string;
  bookTitle: string;
  sections: BookIntroSection[];
  canEdit?: boolean;
  isSaving: boolean;
  onSaveSections: (sections: BookIntroSection[]) => Promise<void>;
  onStartChapterOne?: () => void;
  onEditingChange?: (editing: boolean) => void;
}

export const BookIntroView: React.FC<BookIntroViewProps> = ({
  variant = 'intro',
  levelPartLabel,
  bookTitle,
  sections,
  canEdit = false,
  isSaving,
  onSaveSections,
  onStartChapterOne,
  onEditingChange,
}) => {
  const isAppendix = variant === 'appendix';
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState<BookIntroSection[]>(sections);

  React.useEffect(() => {
    setDraft(sections);
    if (!canEdit) {
      setEditing(false);
    } else if (sections.length === 0) {
      setEditing(true);
    } else {
      setEditing(false);
    }
  }, [sections, canEdit, variant]);

  React.useEffect(() => {
    onEditingChange?.(Boolean(canEdit && editing));
    return () => {
      onEditingChange?.(false);
    };
  }, [canEdit, editing, onEditingChange]);

  const visibleSections = sections.filter((s) => s.enabled);

  const handleLoadStarterTemplate = () => {
    setDraft(isAppendix ? buildBookAppendixTemplate() : buildBookOneIntroTemplate());
    setEditing(true);
  };

  const handleAddSection = () => {
    setDraft((prev) => {
      const nextLetter = String.fromCharCode(65 + Math.min(25, prev.length));
      return [
        ...prev,
        {
          id: uid(isAppendix ? 'appx' : 'intro'),
          title: isAppendix ? `Appendix ${nextLetter}` : 'New Introduction Section',
          enabled: true,
          blocks: [{ id: uid('blk'), type: 'paragraph', text: '' }],
        },
      ];
    });
  };

  const handleMoveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= draft.length) return;
    const next = [...draft];
    [next[idx], next[target]] = [next[target], next[idx]];
    setDraft(next);
  };

  const handleSave = async () => {
    await onSaveSections(draft);
    setEditing(false);
  };

  return (
    <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-6 sm:px-10 pt-8 pb-6 border-b border-zinc-200 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="text-xs font-mono text-blue-700">
            {levelPartLabel} · {isAppendix ? 'Book Appendix' : 'Book Introduction'}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-zinc-900 mt-1">
            {bookTitle}
          </h1>
          <p className="text-sm text-zinc-500 mt-1">
            {isAppendix
              ? 'Reference appendices (Appendix A, B, C, etc.), grammar summaries, verb tables, and glossaries for this book.'
              : 'Front matter, reading guide, and introduction sections tailored to this book.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editing || !canEdit ? (
            <>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(sections);
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {isAppendix ? 'Edit Appendix' : 'Edit Introduction'}
                </button>
              )}
              {onStartChapterOne && (
                <button
                  type="button"
                  onClick={onStartChapterOne}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  Open Chapter 1
                </button>
              )}
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleLoadStarterTemplate}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                {isAppendix
                  ? 'Load Appendix A, B & C Starter'
                  : 'Load Book 1 Starter Template'}
              </button>
              {sections.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setDraft(sections);
                    setEditing(false);
                  }}
                  className="px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap"
                >
                  Cancel
                </button>
              )}
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving
                  ? 'Saving...'
                  : isAppendix
                    ? 'Save Appendix'
                    : 'Save Introduction'}
              </button>
            </>
          )}
        </div>
      </div>

      {/* READER MODE */}
      {!editing || !canEdit ? (
        <div className="px-6 sm:px-10 py-8 sm:py-10">
          {visibleSections.length === 0 ? (
            <div className="py-10 text-center">
              <p className="text-sm font-medium text-zinc-800">
                {isAppendix
                  ? 'No appendix sections are available for this book yet.'
                  : 'No introduction sections are available for this book yet.'}
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => setEditing(true)}
                  className="mt-4 inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {isAppendix ? 'Create Appendix' : 'Create Introduction'}
                </button>
              )}
            </div>
          ) : (
            <div className="space-y-10 max-w-3xl">
              {visibleSections.map((sec) => (
                <section
                  key={sec.id}
                  className="pb-8 border-b border-zinc-100 last:border-b-0 last:pb-0 space-y-4"
                >
                  <div>
                    <h2 className="font-serif text-2xl font-semibold text-zinc-900">
                      <RichInlineText text={sec.title} />
                    </h2>
                    {sec.subheading && sec.subheading.trim().length > 0 && (
                      <p className="text-base sm:text-lg font-medium text-zinc-500 mt-1">
                        <RichInlineText text={sec.subheading} />
                      </p>
                    )}
                  </div>
                  <ContentBlocksRenderer blocks={sec.blocks} />
                </section>
              ))}
            </div>
          )}
        </div>
      ) : (
        /* EDITOR MODE */
        <div className="px-6 sm:px-10 py-8 space-y-6 bg-zinc-50/40">
          {draft.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-3">
              <p className="text-sm font-medium text-zinc-800">
                {isAppendix
                  ? "This book doesn\u2019t have an appendix yet."
                  : "This book doesn\u2019t have an introduction yet."}
              </p>
              <p className="text-xs text-zinc-500 max-w-md mx-auto">
                {isAppendix
                  ? 'Start with an Appendix A, B & C template (Grammar Reference, Verb Tables, Vocabulary Index) or add custom appendix sections one by one.'
                  : 'Start with the full 15-section Book 1 template (Welcome to a New Way of Reading French, How It Works, Interlinear Reading, Series Overview, Characters, Study Schedule, etc.) or add custom sections one by one.'}
              </p>
              <div className="pt-2 flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={handleLoadStarterTemplate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  {isAppendix
                    ? 'Load Appendix A, B & C Template'
                    : 'Load Book 1 Starter Template (15 Sections)'}
                </button>
                <button
                  type="button"
                  onClick={handleAddSection}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Blank Section
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {draft.map((sec, sIdx) => (
                <div
                  key={sec.id}
                  className="bg-white border border-zinc-200 rounded-xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-zinc-100">
                    <div className="flex-1 min-w-60 space-y-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-xs font-mono text-zinc-400 tabular-nums shrink-0">
                          {String(sIdx + 1).padStart(2, '0')}.
                        </span>
                        <input
                          type="text"
                          value={sec.title}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev.map((s) =>
                                s.id === sec.id ? { ...s, title: e.target.value } : s,
                              ),
                            )
                          }
                          placeholder={
                            isAppendix
                              ? 'Appendix section heading (e.g. Appendix A — Verb Tables)...'
                              : 'Introduction section heading...'
                          }
                          className="flex-1 px-3 py-1.5 font-serif text-lg font-semibold text-zinc-900 border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <div className="pl-7">
                        <input
                          type="text"
                          value={sec.subheading || ''}
                          onChange={(e) =>
                            setDraft((prev) =>
                              prev.map((s) =>
                                s.id === sec.id ? { ...s, subheading: e.target.value } : s,
                              ),
                            )
                          }
                          placeholder="Optional subheading (leave blank if none needed)..."
                          className="w-full px-3 py-1.5 text-sm text-zinc-900 border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) =>
                            prev.map((s) =>
                              s.id === sec.id ? { ...s, enabled: !s.enabled } : s,
                            ),
                          )
                        }
                        className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-md border ${
                          sec.enabled
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                            : 'bg-zinc-100 border-zinc-200 text-zinc-500'
                        }`}
                      >
                        {sec.enabled ? (
                          <Eye className="w-3.5 h-3.5" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" />
                        )}
                        {sec.enabled ? 'Included' : 'Hidden'}
                      </button>

                      <button
                        type="button"
                        disabled={sIdx === 0}
                        onClick={() => handleMoveSection(sIdx, -1)}
                        className="p-1.5 text-zinc-400 hover:text-zinc-800 disabled:opacity-30 rounded"
                        title="Move section up"
                      >
                        <ArrowUp className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        disabled={sIdx === draft.length - 1}
                        onClick={() => handleMoveSection(sIdx, 1)}
                        className="p-1.5 text-zinc-400 hover:text-zinc-800 disabled:opacity-30 rounded"
                        title="Move section down"
                      >
                        <ArrowDown className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setDraft((prev) => prev.filter((s) => s.id !== sec.id))
                        }
                        className="p-1.5 text-zinc-400 hover:text-red-600 rounded"
                        title="Delete section"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <ContentBlocksEditor
                    blocks={sec.blocks}
                    onChange={(nextBlocks) =>
                      setDraft((prev) =>
                        prev.map((s) =>
                          s.id === sec.id ? { ...s, blocks: nextBlocks } : s,
                        ),
                      )
                    }
                  />
                </div>
              ))}

              <button
                type="button"
                onClick={handleAddSection}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors"
              >
                <Plus className="w-4 h-4" />
                {isAppendix ? 'Add Appendix Section' : 'Add Introduction Section'}
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
