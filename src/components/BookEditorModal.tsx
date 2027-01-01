import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookOpen,
  Layers,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import {
  CEFR_LEVELS,
  type BookAct,
  type BookData,
  type CefrLevel,
} from '../types';
import { buildActTemplate, createAct, inferBookLevel } from '../utils/books';
import { uid } from '../utils/textAlignment';

interface BookEditorModalProps {
  mode: 'create' | 'edit';
  initialBook?: BookData;
  defaultOrder?: number;
  chapterCountInBook?: number;
  isSaving: boolean;
  onSave: (book: {
    bookKey: string;
    title: string;
    subtitle: string;
    level: CefrLevel;
    order: number;
    acts: BookAct[];
  }) => Promise<void>;
  onDelete?: (bookKey: string) => Promise<void>;
  onClose: () => void;
}

export const BookEditorModal: React.FC<BookEditorModalProps> = ({
  mode,
  initialBook,
  defaultOrder = 1,
  chapterCountInBook = 0,
  isSaving,
  onSave,
  onDelete,
  onClose,
}) => {
  const [title, setTitle] = useState(initialBook?.title || '');
  const [subtitle, setSubtitle] = useState(initialBook?.subtitle || '');
  const [level, setLevel] = useState<CefrLevel>(
    initialBook ? inferBookLevel(initialBook.bookKey, initialBook.level) : 'B1',
  );
  const [order, setOrder] = useState<number>(
    typeof initialBook?.order === 'number' ? initialBook.order : defaultOrder,
  );
  const [acts, setActs] = useState<BookAct[]>(
    initialBook?.acts ? initialBook.acts.map((a) => ({ ...a })) : [],
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const renumberActs = (list: BookAct[]) =>
    list.map((act, idx) => ({ ...act, number: idx + 1 }));

  const handleAddAct = () => {
    setActs((prev) => [...prev, createAct(prev.length + 1)]);
  };

  const handleApplySixActTemplate = () => {
    setActs(buildActTemplate(6));
  };

  const handleClearActs = () => {
    setActs([]);
  };

  const handleMoveAct = (idx: number, dir: -1 | 1) => {
    setActs((prev) => {
      const target = idx + dir;
      if (target < 0 || target >= prev.length) return prev;
      const next = [...prev];
      [next[idx], next[target]] = [next[target], next[idx]];
      return renumberActs(next);
    });
  };

  const handleUpdateAct = (id: string, field: 'title' | 'subtitle', value: string) => {
    setActs((prev) =>
      prev.map((a) => (a.id === id ? { ...a, [field]: value } : a)),
    );
  };

  const handleDeleteAct = (id: string) => {
    setActs((prev) => renumberActs(prev.filter((a) => a.id !== id)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setErrorMsg('Please enter a book title.');
      return;
    }
    setErrorMsg(null);
    const bookKey =
      mode === 'edit' && initialBook ? initialBook.bookKey : uid('book');
    await onSave({
      bookKey,
      title: title.trim(),
      subtitle: subtitle.trim(),
      level,
      order: Math.max(0, Math.min(9999, Math.floor(order || 0))),
      acts: renumberActs(
        acts.map((a, idx) => ({
          ...a,
          title: a.title.trim() || `Act ${idx + 1}`,
          subtitle: a.subtitle?.trim() || undefined,
        })),
      ),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-zinc-950/45 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="book-editor-title"
    >
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-2xl max-h-[90vh] bg-white border border-zinc-200 rounded-xl shadow-xl flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-6 py-4 border-b border-zinc-200 flex items-center justify-between gap-4 bg-zinc-50/70">
          <div className="flex items-center gap-2.5">
            <BookOpen className="w-4 h-4 text-blue-700" />
            <h2
              id="book-editor-title"
              className="font-serif text-xl font-semibold text-zinc-900"
            >
              {mode === 'create' ? 'Create New Book' : 'Book Settings & Acts'}
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {errorMsg && (
            <div className="px-3.5 py-2.5 bg-red-50 border border-red-200 rounded-lg text-xs font-medium text-red-800">
              {errorMsg}
            </div>
          )}

          {/* Core Book Fields */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            <div className="sm:col-span-6">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Book Title
              </label>
              <input
                type="text"
                maxLength={200}
                autoFocus
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. L'Étranger de Lyon"
                className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                CEFR Level
              </label>
              <select
                value={level}
                onChange={(e) => setLevel(e.target.value as CefrLevel)}
                className="w-full px-3 py-2 text-sm text-zinc-900 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
              >
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-3">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Display Order
              </label>
              <input
                type="number"
                min={0}
                max={9999}
                value={order}
                onChange={(e) => setOrder(Math.max(0, Number(e.target.value) || 0))}
                className="w-full px-3 py-2 text-sm font-mono text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-zinc-700 mb-1.5">
              Subtitle or Story Premise (Optional)
            </label>
            <input
              type="text"
              maxLength={300}
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="e.g. Original B1 novel following Claire across six acts"
              className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            <p className="text-[11px] text-zinc-500 mt-1">
              Tip: Lower display order numbers appear first, so you can insert an A1 or A2 prequel book before B1 later.
            </p>
          </div>

          {/* Flexible Acts Section */}
          <div className="pt-4 border-t border-zinc-200 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900 flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-blue-700" />
                  Acts / Sections ({acts.length})
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Optional. Add as many or as few acts as this book needs — chapters can be grouped inside acts or placed directly in the book.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {acts.length === 0 && (
                  <button
                    type="button"
                    onClick={handleApplySixActTemplate}
                    className="px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Start with 6 Acts
                  </button>
                )}
                {acts.length > 0 && mode === 'create' && (
                  <button
                    type="button"
                    onClick={handleClearActs}
                    className="px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:text-zinc-900 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    No Acts
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleAddAct}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add Act
                </button>
              </div>
            </div>

            {acts.length === 0 ? (
              <div className="px-4 py-5 bg-zinc-50 border border-dashed border-zinc-300 rounded-lg text-center">
                <p className="text-xs text-zinc-600">
                  No acts configured — chapters will sit directly inside this book. You can add acts anytime.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {acts.map((act, idx) => (
                  <div
                    key={act.id}
                    className="p-3 bg-zinc-50/70 border border-zinc-200 rounded-lg flex flex-col sm:flex-row sm:items-center gap-2"
                  >
                    <span className="text-xs font-mono font-medium text-zinc-500 w-12 shrink-0">
                      Act {idx + 1}
                    </span>
                    <div className="flex-1 grid grid-cols-1 sm:grid-cols-2 gap-2 min-w-0">
                      <input
                        type="text"
                        maxLength={160}
                        value={act.title}
                        onChange={(e) => handleUpdateAct(act.id, 'title', e.target.value)}
                        placeholder={`Act ${idx + 1} title`}
                        className="px-2.5 py-1.5 text-xs font-medium text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-md focus:outline-none focus:border-blue-600"
                      />
                      <input
                        type="text"
                        maxLength={250}
                        value={act.subtitle || ''}
                        onChange={(e) => handleUpdateAct(act.id, 'subtitle', e.target.value)}
                        placeholder="Short note (optional)"
                        className="px-2.5 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-md focus:outline-none focus:border-blue-600"
                      />
                    </div>
                    <div className="flex items-center gap-0.5 shrink-0 self-end sm:self-auto">
                      <button
                        type="button"
                        disabled={idx === 0}
                        onClick={() => handleMoveAct(idx, -1)}
                        title="Move act up"
                        className="p-1 text-zinc-500 hover:text-zinc-900 disabled:opacity-30 rounded hover:bg-zinc-200/70"
                      >
                        <ArrowUp className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === acts.length - 1}
                        onClick={() => handleMoveAct(idx, 1)}
                        title="Move act down"
                        className="p-1 text-zinc-500 hover:text-zinc-900 disabled:opacity-30 rounded hover:bg-zinc-200/70"
                      >
                        <ArrowDown className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteAct(act.id)}
                        title="Remove act (chapters inside will stay in this book unassigned)"
                        className="p-1 text-zinc-500 hover:text-red-600 rounded hover:bg-red-50"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
                <p className="text-[11px] text-zinc-500">
                  Removing an act never deletes its chapters — they simply become unassigned inside the book.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-zinc-200 bg-zinc-50/70 flex flex-wrap items-center justify-between gap-3">
          <div>
            {mode === 'edit' && initialBook && onDelete && (
              <>
                {chapterCountInBook > 0 ? (
                  <span className="text-[11px] text-zinc-500">
                    Move or delete the {chapterCountInBook} chapter{chapterCountInBook === 1 ? '' : 's'} before deleting this book.
                  </span>
                ) : confirmDelete ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={isSaving}
                      onClick={() => onDelete(initialBook.bookKey)}
                      className="px-3 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
                    >
                      Confirm Delete Book
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmDelete(false)}
                      className="px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-200 rounded-lg"
                    >
                      Cancel
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(true)}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Book
                  </button>
                )}
              </>
            )}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-200/70 rounded-lg transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSaving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors"
            >
              <Save className="w-3.5 h-3.5" />
              {isSaving
                ? 'Saving...'
                : mode === 'create'
                  ? 'Create Book'
                  : 'Save Book'}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
