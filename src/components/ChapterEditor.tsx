import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  Combine,
  CornerDownLeft,
  Eye,
  Plus,
  Save,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  CEFR_LEVELS,
  type BookData,
  type CefrLevel,
  type Chapter,
  type ExerciseSectionKey,
} from '../types';
import {
  mergeTokensAt,
  mergeWithNextParagraph,
  splitParagraphAfterToken,
  splitTokenAt,
  tokenizeFrenchText,
  uid,
} from '../utils/textAlignment';
import { ExerciseEditorPanel } from './ExerciseEditorPanel';
import { InterlinearPair } from './InterlinearPair';
import { AudioSyncEditor } from './AudioSyncEditor';
import { getCourseById, type LanguageCourse } from '../config/languages';
import { getAvailableAudioSpeeds } from '../utils/audioSync';
import {
  getActDisplayTitle,
  getBookDisplayTitle,
  getChapterBookKey,
  inferBookLevel,
} from '../utils/books';

interface ChapterEditorProps {
  initialChapter: Chapter;
  books: BookData[];
  course?: LanguageCourse;
  isNew: boolean;
  isSaving: boolean;
  onSave: (chapter: Chapter) => Promise<void>;
  onCancel: () => void;
  onDelete?: (chapterId: string) => Promise<void>;
}

type EditorTab = 'text' | 'align' | 'audio' | 'exercises';

export const ChapterEditor: React.FC<ChapterEditorProps> = ({
  initialChapter,
  books,
  course,
  isNew,
  isSaving,
  onSave,
  onCancel,
  onDelete,
}) => {
  const [draft, setDraft] = useState<Chapter>(initialChapter);
  const activeCourse = course || getCourseById(draft.courseId);
  const targetName = activeCourse.targetName;
  const nativeName = activeCourse.nativeName;
  const audioTrackCount = getAvailableAudioSpeeds(draft.audio).length;
  const activeBookKey = getChapterBookKey(draft, activeCourse.id);
  const selectedBook = books.find((b) => b.bookKey === activeBookKey) || books[0];
  const bookActs = (selectedBook?.acts || []).slice().sort((a, b) => a.number - b.number);
  const selectedAct = bookActs.find((a) => a.id === draft.actId);
  const [tab, setTab] = useState<EditorTab>('text');
  const [previewInterlinear, setPreviewInterlinear] = useState(false);
  const [validationMsg, setValidationMsg] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const glossInputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  const allTokenIds = draft.paragraphs.flatMap((p) => p.tokens.map((t) => t.id));

  const handleTokenizeFromRaw = () => {
    const nextParagraphs = tokenizeFrenchText(draft.frenchRawText, draft.paragraphs);
    setDraft((prev) => ({ ...prev, paragraphs: nextParagraphs }));
    setTab('align');
  };

  const handleUpdateToken = (
    paraIdx: number,
    tokenIdx: number,
    field: 'fr' | 'en',
    value: string,
  ) => {
    setDraft((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, pi) =>
        pi === paraIdx
          ? {
              ...p,
              tokens: p.tokens.map((t, ti) => (ti === tokenIdx ? { ...t, [field]: value } : t)),
            }
          : p,
      ),
    }));
  };

  const handleDeleteToken = (paraIdx: number, tokenIdx: number) => {
    setDraft((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs
        .map((p, pi) =>
          pi === paraIdx
            ? { ...p, tokens: p.tokens.filter((_, ti) => ti !== tokenIdx) }
            : p,
        )
        .filter((p) => p.tokens.length > 0),
    }));
  };

  const handleAddToken = (paraIdx: number) => {
    const newId = uid('tok');
    setDraft((prev) => ({
      ...prev,
      paragraphs: prev.paragraphs.map((p, pi) =>
        pi === paraIdx
          ? { ...p, tokens: [...p.tokens, { id: newId, fr: 'mot', en: '' }] }
          : p,
      ),
    }));
  };

  const handleSaveClick = async () => {
    if (!draft.title.trim()) {
      setValidationMsg('Please enter a chapter title before saving.');
      setTab('text');
      return;
    }
    setValidationMsg(null);
    await onSave(draft);
  };

  const handleToggleSection = (key: ExerciseSectionKey) => {
    setDraft((prev) => ({
      ...prev,
      enabledSections: {
        ...prev.enabledSections,
        [key]: !prev.enabledSections[key],
      },
    }));
  };

  const focusNextGloss = (currentTokenId: string) => {
    const idx = allTokenIds.indexOf(currentTokenId);
    if (idx >= 0 && idx < allTokenIds.length - 1) {
      const nextId = allTokenIds[idx + 1];
      glossInputRefs.current[nextId]?.focus();
    }
  };

  return (
    <div className="space-y-6">
      {/* Editor Header Bar */}
      <div className="bg-white border border-zinc-200 rounded-xl px-6 py-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back
          </button>
          <div>
            <h2 className="font-serif text-xl font-semibold text-zinc-900">
              {isNew ? 'New Book Chapter' : `Editing: ${draft.title || 'Untitled Chapter'}`}
            </h2>
            <p className="text-xs text-zinc-500">
              {draft.level}
              {selectedBook ? ` · ${getBookDisplayTitle(selectedBook)}` : ''}
              {selectedAct ? ` · ${getActDisplayTitle(selectedAct)}` : ''} · Chapter{' '}
              {draft.chapterNumber}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!isNew && onDelete && (
            <>
              {confirmDelete ? (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => onDelete(draft.id)}
                    className="px-3 py-2 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Confirm Delete
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(false)}
                    className="px-3 py-2 text-xs font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-red-700 hover:bg-red-50 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Delete
                </button>
              )}
            </>
          )}

          <button
            type="button"
            disabled={isSaving}
            onClick={handleSaveClick}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
          >
            <Save className="w-3.5 h-3.5" />
            {isSaving ? 'Saving...' : 'Save Chapter'}
          </button>
        </div>
      </div>

      {validationMsg && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 text-red-800 text-xs font-medium rounded-lg">
          {validationMsg}
        </div>
      )}

      {/* Segmented Editor Tabs */}
      <div className="inline-flex flex-wrap p-1 bg-zinc-100 rounded-lg border border-zinc-200/70">
        <button
          type="button"
          onClick={() => setTab('text')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'text'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          1. Chapter Info &amp; Raw Text
        </button>
        <button
          type="button"
          onClick={() => setTab('align')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'align'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          2. Word &amp; Phrase Alignment ({allTokenIds.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('audio')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'audio'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          3. Audio &amp; Word Sync ({audioTrackCount}/2)
        </button>
        <button
          type="button"
          onClick={() => setTab('exercises')}
          className={`px-4 py-2 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
            tab === 'exercises'
              ? 'bg-white text-zinc-900 shadow-sm'
              : 'text-zinc-600 hover:text-zinc-900'
          }`}
        >
          4. End-of-Chapter Quiz &amp; Sections
        </button>
      </div>

      {/* TAB 1: METADATA & RAW TEXT */}
      {tab === 'text' && (
        <div className="bg-white border border-zinc-200 rounded-xl p-6 space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
            {books.length > 0 && (
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">Book</label>
                <select
                  value={selectedBook?.bookKey || ''}
                  onChange={(e) => {
                    const nextKey = e.target.value;
                    const nextBook = books.find((b) => b.bookKey === nextKey);
                    const firstActId = nextBook?.acts?.[0]?.id;
                    setDraft((prev) => {
                      const next: Chapter = {
                        ...prev,
                        bookKey: nextKey,
                        level: nextBook ? inferBookLevel(nextBook.bookKey, nextBook.level) : prev.level,
                      };
                      if (firstActId) {
                        next.actId = firstActId;
                      } else {
                        delete next.actId;
                      }
                      return next;
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:border-blue-600 text-zinc-900"
                >
                  {books.map((b) => (
                    <option key={b.bookKey} value={b.bookKey}>
                      {inferBookLevel(b.bookKey, b.level)} — {getBookDisplayTitle(b)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {bookActs.length > 0 && (
              <div className={books.length > 0 ? 'sm:col-span-4' : 'sm:col-span-5'}>
                <label className="block text-xs font-medium text-zinc-700 mb-1.5">Act</label>
                <select
                  value={draft.actId || ''}
                  onChange={(e) => {
                    const val = e.target.value;
                    setDraft((prev) => {
                      if (!val) {
                        const next = { ...prev };
                        delete next.actId;
                        return next;
                      }
                      return { ...prev, actId: val };
                    });
                  }}
                  className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:border-blue-600 text-zinc-900"
                >
                  <option value="">No act (direct chapter)</option>
                  {bookActs.map((act) => (
                    <option key={act.id} value={act.id}>
                      {getActDisplayTitle(act)}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className={bookActs.length > 0 ? 'sm:col-span-3' : 'sm:col-span-2'}>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">CEFR Level</label>
              <select
                value={draft.level}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, level: e.target.value as CefrLevel }))
                }
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:border-blue-600 text-zinc-900"
              >
                {CEFR_LEVELS.map((lvl) => (
                  <option key={lvl} value={lvl}>
                    {lvl}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">Chapter #</label>
              <input
                type="number"
                min={1}
                max={999}
                value={draft.chapterNumber}
                onChange={(e) =>
                  setDraft((prev) => ({
                    ...prev,
                    chapterNumber: Math.max(1, Number(e.target.value) || 1),
                  }))
                }
                className="w-full px-3 py-2 text-sm font-mono border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
            </div>

            <div className={bookActs.length > 0 ? 'sm:col-span-10' : books.length > 0 ? 'sm:col-span-3' : 'sm:col-span-8'}>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Chapter Title
              </label>
              <input
                type="text"
                maxLength={200}
                value={draft.title}
                onChange={(e) => setDraft((prev) => ({ ...prev, title: e.target.value }))}
                placeholder="e.g. Un matin à Lyon"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
            <div className="md:col-span-8">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Subtitle or Chapter Summary (Optional)
              </label>
              <input
                type="text"
                maxLength={300}
                value={draft.subtitle}
                onChange={(e) => setDraft((prev) => ({ ...prev, subtitle: e.target.value }))}
                placeholder="e.g. Ordering at a café and describing the morning weather"
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
            </div>

            <div className="md:col-span-4">
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Access Tier (Future Subscriptions)
              </label>
              <select
                value={draft.accessTier || 'default'}
                onChange={(e) => {
                  const val = e.target.value;
                  setDraft((prev) => {
                    if (val === 'default') {
                      const next = { ...prev };
                      delete next.accessTier;
                      return next;
                    }
                    return { ...prev, accessTier: val as 'free' | 'paid' };
                  });
                }}
                className="w-full px-3 py-2 text-sm border border-zinc-300 rounded-lg bg-white focus:outline-none focus:border-blue-600 text-zinc-900"
              >
                <option value="default">Default (Chapter 1 free)</option>
                <option value="free">Always Free Preview</option>
                <option value="paid">Subscribers Only</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                {targetName} Chapter Text
              </label>
              <textarea
                rows={10}
                value={draft.frenchRawText}
                onChange={(e) => setDraft((prev) => ({ ...prev, frenchRawText: e.target.value }))}
                placeholder={`Enter or paste your ${targetName} chapter paragraphs here. Separate paragraphs with a blank line.`}
                className="w-full px-3.5 py-3 font-serif text-base leading-relaxed border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1.5">
                Manual {nativeName} Translation (Full Reference)
              </label>
              <textarea
                rows={10}
                value={draft.englishRawText}
                onChange={(e) => setDraft((prev) => ({ ...prev, englishRawText: e.target.value }))}
                placeholder={`Manually enter your ${nativeName} translation here for reference while aligning word-by-word and phrase-by-phrase.`}
                className="w-full px-3.5 py-3 text-sm leading-relaxed border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600 text-zinc-900 placeholder:text-zinc-500 bg-white"
              />
            </div>
          </div>

          <div className="pt-2 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-zinc-500">
              Next step: tokenize your {targetName} text so you can merge idioms/phrases and enter exact {nativeName} glosses above each segment.
            </p>
            <button
              type="button"
              onClick={handleTokenizeFromRaw}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Process {targetName} Text for Alignment
            </button>
          </div>
        </div>
      )}

      {/* TAB 2: WORD-BY-WORD & PHRASE-BY-PHRASE ALIGNMENT WORKBENCH */}
      {tab === 'align' && (
        <div className="space-y-5">
          {/* Reference & Tools Bar */}
          <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-zinc-900">
                  Interlinear Alignment Workbench
                </h3>
                <p className="text-xs text-zinc-500 mt-0.5">
                  Use <strong>Merge →</strong> to combine words into phrases (e.g. &ldquo;Il&rdquo; + &ldquo;y&rdquo; + &ldquo;a&rdquo; → &ldquo;Il y a&rdquo;), or <strong>Split</strong> to separate them. Press <kbd className="px-1.5 py-0.5 bg-zinc-100 border border-zinc-200 rounded text-[10px] font-mono">Enter</kbd> to jump to the next English box.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setPreviewInterlinear((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                    previewInterlinear
                      ? 'bg-blue-50 border-blue-200 text-blue-800'
                      : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                  }`}
                >
                  <Eye className="w-3.5 h-3.5" />
                  {previewInterlinear ? 'Hide Live Preview' : 'Preview Book View'}
                </button>
              </div>
            </div>

            {draft.englishRawText.trim().length > 0 && (
              <div className="p-3.5 bg-zinc-50 border border-zinc-200/80 rounded-lg">
                <div className="text-[11px] font-medium text-zinc-500 mb-1">
                  Your Manual English Reference
                </div>
                <p className="text-xs text-zinc-700 leading-relaxed whitespace-pre-line">
                  {draft.englishRawText}
                </p>
              </div>
            )}
          </div>

          {previewInterlinear && draft.paragraphs.length > 0 && (
            <div className="bg-white border border-blue-200 rounded-xl p-6">
              <div className="text-xs font-medium text-blue-700 mb-3">
                Live Interlinear Reading Preview
              </div>
              <div className="space-y-7 max-w-[74ch]">
                {draft.paragraphs.map((p) => (
                  <p key={p.id} className="flex flex-wrap items-end gap-x-2.5 gap-y-2.5 leading-[1.08]">
                    {p.tokens.map((t, tIdx) => (
                      <InterlinearPair
                        key={t.id}
                        en={t.en}
                        fr={t.fr}
                        className={tIdx === 0 ? 'ml-6 sm:ml-8' : ''}
                        enClassName="text-[11px] font-sans font-medium text-blue-700 leading-none mb-0"
                        frClassName="font-serif text-lg leading-[1.06] text-zinc-900"
                      />
                    ))}
                  </p>
                ))}
              </div>
            </div>
          )}

          {draft.paragraphs.length === 0 ? (
            <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
              <p className="text-sm font-medium text-zinc-800">
                No French segments processed yet.
              </p>
              <p className="text-xs text-zinc-500 mt-1 mb-4">
                Enter French prose in Step 1 and click &ldquo;Process French Text for Alignment&rdquo;, or start a blank paragraph below.
              </p>
              <div className="flex justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setTab('text')}
                  className="px-3.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg"
                >
                  Go to Raw Text
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setDraft((prev) => ({
                      ...prev,
                      paragraphs: [{ id: uid('para'), tokens: [{ id: uid('tok'), fr: 'Bonjour', en: 'Hello' }] }],
                    }))
                  }
                  className="px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  Start Blank Paragraph
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              {draft.paragraphs.map((para, paraIdx) => (
                <div
                  key={para.id}
                  className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-zinc-100 pb-2.5">
                    <span className="text-xs font-mono text-zinc-500">
                      Paragraph {paraIdx + 1} · {para.tokens.length} segments
                    </span>
                    <div className="flex items-center gap-2">
                      {paraIdx < draft.paragraphs.length - 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            setDraft((prev) => ({
                              ...prev,
                              paragraphs: mergeWithNextParagraph(prev.paragraphs, paraIdx),
                            }))
                          }
                          className="text-xs text-zinc-600 hover:text-zinc-900 px-2 py-1 rounded hover:bg-zinc-100"
                        >
                          Merge with next ¶
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleAddToken(paraIdx)}
                        className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:bg-blue-50 px-2.5 py-1 rounded"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        Add Segment
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-2.5">
                    {para.tokens.map((token, tokenIdx) => {
                      const isMultiWord = token.fr.trim().includes(' ');
                      const canMergeNext = tokenIdx < para.tokens.length - 1;
                      const canSplitPara = tokenIdx < para.tokens.length - 1;

                      return (
                        <div
                          key={token.id}
                          className="flex flex-col bg-zinc-50/70 border border-zinc-200 rounded-lg p-2 min-w-33 max-w-65 focus-within:border-blue-500 focus-within:bg-blue-50/20 transition-colors"
                        >
                          {/* English Gloss Above French */}
                          <input
                            ref={(el) => {
                              glossInputRefs.current[token.id] = el;
                            }}
                            type="text"
                            value={token.en}
                            onChange={(e) =>
                              handleUpdateToken(paraIdx, tokenIdx, 'en', e.target.value)
                            }
                            onKeyDown={(e) => {
                              if (e.key === 'Enter') {
                                e.preventDefault();
                                focusNextGloss(token.id);
                              }
                            }}
                            placeholder="English gloss"
                            aria-label={`English gloss for ${token.fr}`}
                            className="w-full px-2 py-1 text-xs font-medium text-blue-800 bg-white border border-zinc-200 rounded focus:outline-none focus:border-blue-600 mb-1.5 placeholder:text-zinc-500"
                          />

                          {/* French Word or Phrase */}
                          <input
                            type="text"
                            value={token.fr}
                            onChange={(e) =>
                              handleUpdateToken(paraIdx, tokenIdx, 'fr', e.target.value)
                            }
                            aria-label="French segment"
                            className="w-full px-2 py-1 font-serif text-sm font-medium text-zinc-900 bg-transparent border border-transparent hover:border-zinc-200 focus:bg-white focus:border-blue-600 rounded focus:outline-none placeholder:text-zinc-500"
                          />

                          {/* Alignment Actions */}
                          <div className="mt-1.5 pt-1.5 border-t border-zinc-200/70 flex items-center justify-between gap-1 text-[11px]">
                            <div className="flex items-center gap-1">
                              {canMergeNext && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      paragraphs: mergeTokensAt(
                                        prev.paragraphs,
                                        paraIdx,
                                        tokenIdx,
                                      ),
                                    }))
                                  }
                                  title="Merge with next French word into a phrase"
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-zinc-600 hover:text-blue-700 hover:bg-white rounded transition-colors"
                                >
                                  <Combine className="w-3 h-3" />
                                  Merge
                                </button>
                              )}
                              {isMultiWord && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      paragraphs: splitTokenAt(
                                        prev.paragraphs,
                                        paraIdx,
                                        tokenIdx,
                                      ),
                                    }))
                                  }
                                  title="Split phrase back into words"
                                  className="inline-flex items-center gap-0.5 px-1.5 py-0.5 text-zinc-600 hover:text-amber-700 hover:bg-white rounded transition-colors"
                                >
                                  <Scissors className="w-3 h-3" />
                                  Split
                                </button>
                              )}
                            </div>

                            <div className="flex items-center gap-0.5">
                              {canSplitPara && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setDraft((prev) => ({
                                      ...prev,
                                      paragraphs: splitParagraphAfterToken(
                                        prev.paragraphs,
                                        paraIdx,
                                        tokenIdx,
                                      ),
                                    }))
                                  }
                                  title="Start new paragraph after this segment"
                                  className="p-1 text-zinc-400 hover:text-zinc-800 rounded"
                                >
                                  <CornerDownLeft className="w-3 h-3" />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDeleteToken(paraIdx, tokenIdx)}
                                title="Remove segment"
                                className="p-1 text-zinc-400 hover:text-red-600 rounded"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: AUDIO & WORD SYNC */}
      {tab === 'audio' && (
        <AudioSyncEditor
          chapterId={draft.id}
          targetLangName={targetName}
          audio={draft.audio}
          paragraphs={draft.paragraphs}
          onChangeAudio={(nextAudio) => setDraft((prev) => ({ ...prev, audio: nextAudio }))}
          onChangeParagraphs={(nextParagraphs) =>
            setDraft((prev) => ({ ...prev, paragraphs: nextParagraphs }))
          }
        />
      )}

      {/* TAB 4: END-OF-CHAPTER QUIZ & EXERCISES */}
      {tab === 'exercises' && (
        <ExerciseEditorPanel
          enabledSections={draft.enabledSections}
          exercises={draft.exercises}
          onToggleSection={handleToggleSection}
          onChangeExercises={(next) => setDraft((prev) => ({ ...prev, exercises: next }))}
        />
      )}
    </div>
  );
};
