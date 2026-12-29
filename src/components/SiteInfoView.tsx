import React, { useEffect, useState } from 'react';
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
import type { SiteCopy } from '../config/i18n';
import type { BookIntroSection, SiteInfoPage } from '../types';
import { uid } from '../utils/textAlignment';
import { buildDefaultSiteInfoSections } from '../data/siteInfoTemplates';
import { ContentBlocksEditor } from './ContentBlocksEditor';
import { ContentBlocksRenderer } from './ContentBlocksRenderer';
import { RichInlineText } from './RichInlineText';

interface SiteInfoViewProps {
  locale: string;
  copy: SiteCopy;
  page: SiteInfoPage | null;
  canEdit: boolean;
  isSaving: boolean;
  onSavePage: (next: {
    title: string;
    subtitle: string;
    sections: BookIntroSection[];
  }) => Promise<void>;
  onExploreBooks: () => void;
  onEditingChange?: (editing: boolean) => void;
}

export const SiteInfoView: React.FC<SiteInfoViewProps> = ({
  locale,
  copy,
  page,
  canEdit,
  isSaving,
  onSavePage,
  onExploreBooks,
  onEditingChange,
}) => {
  const resolvedTitle = page?.title?.trim() || copy.info.defaultTitle;
  const resolvedSubtitle = page?.subtitle?.trim() || copy.info.defaultSubtitle;
  const effectiveSections =
    page && page.sections.length > 0
      ? page.sections
      : locale === 'en'
        ? buildDefaultSiteInfoSections()
        : [];

  const [editing, setEditing] = useState(false);
  const [titleDraft, setTitleDraft] = useState(resolvedTitle);
  const [subtitleDraft, setSubtitleDraft] = useState(resolvedSubtitle);
  const [sectionsDraft, setSectionsDraft] = useState<BookIntroSection[]>(effectiveSections);

  useEffect(() => {
    setTitleDraft(page?.title?.trim() || copy.info.defaultTitle);
    setSubtitleDraft(page?.subtitle?.trim() || copy.info.defaultSubtitle);
    setSectionsDraft(
      page && page.sections.length > 0
        ? page.sections
        : locale === 'en'
          ? buildDefaultSiteInfoSections()
          : [],
    );
    if (!canEdit) {
      setEditing(false);
    }
  }, [page, locale, canEdit, copy.info.defaultTitle, copy.info.defaultSubtitle]);

  useEffect(() => {
    onEditingChange?.(Boolean(canEdit && editing));
    return () => {
      onEditingChange?.(false);
    };
  }, [canEdit, editing, onEditingChange]);

  const visibleSections = effectiveSections.filter((s) => s.enabled);

  const handleAddSection = () => {
    setSectionsDraft((prev) => [
      ...prev,
      {
        id: uid('info'),
        title: 'New Guide Section',
        enabled: true,
        blocks: [{ id: uid('blk'), type: 'paragraph', text: '' }],
      },
    ]);
  };

  const handleMoveSection = (idx: number, dir: -1 | 1) => {
    const target = idx + dir;
    if (target < 0 || target >= sectionsDraft.length) return;
    const next = [...sectionsDraft];
    [next[idx], next[target]] = [next[target], next[idx]];
    setSectionsDraft(next);
  };

  const handleSave = async () => {
    await onSavePage({
      title: titleDraft.trim() || copy.info.defaultTitle,
      subtitle: subtitleDraft.trim(),
      sections: sectionsDraft,
    });
    setEditing(false);
  };

  return (
    <div className="bg-white border border-zinc-200 rounded-xl overflow-hidden">
      {/* Header */}
      <div className="px-6 sm:px-10 pt-8 pb-6 border-b border-zinc-200 flex flex-wrap items-start justify-between gap-4">
        <div className="max-w-2xl">
          <div className="text-xs font-mono text-blue-700">
            {copy.info.kicker}
          </div>
          <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-zinc-900 mt-1 tracking-tight">
            {resolvedTitle}
          </h1>
          {resolvedSubtitle && (
            <p className="text-sm sm:text-base text-zinc-600 mt-2 leading-relaxed">
              {resolvedSubtitle}
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!editing || !canEdit ? (
            <>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setTitleDraft(resolvedTitle);
                    setSubtitleDraft(resolvedSubtitle);
                    setSectionsDraft(effectiveSections);
                    setEditing(true);
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  {copy.info.editButton}
                </button>
              )}
              <button
                type="button"
                onClick={onExploreBooks}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
              >
                <BookOpen className="w-3.5 h-3.5" />
                {copy.info.exploreCoursesCta}
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => {
                  setTitleDraft(resolvedTitle);
                  setSubtitleDraft(resolvedSubtitle);
                  setSectionsDraft(effectiveSections);
                  setEditing(false);
                }}
                className="px-3.5 py-2 text-xs font-medium text-zinc-700 hover:bg-zinc-100 rounded-lg transition-colors whitespace-nowrap"
              >
                {copy.info.cancelButton}
              </button>
              <button
                type="button"
                disabled={isSaving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap"
              >
                <Save className="w-3.5 h-3.5" />
                {isSaving ? copy.info.savingButton : copy.info.saveButton}
              </button>
            </>
          )}
        </div>
      </div>

      {/* READ VIEW */}
      {(!editing || !canEdit) && (
        <div className="px-6 sm:px-10 py-8 sm:py-10">
          {visibleSections.length === 0 ? (
            <div className="py-12 text-center text-sm text-zinc-500">
              {copy.info.emptyReaderMessage}
            </div>
          ) : (
            <div className="max-w-[74ch] divide-y divide-zinc-200/80">
              {visibleSections.map((sec) => (
                <section key={sec.id} className="py-8 first:pt-0 last:pb-0 space-y-4">
                  <div className="space-y-1">
                    <h2 className="font-serif text-2xl font-semibold text-zinc-900">
                      <RichInlineText text={sec.title} />
                    </h2>
                    {sec.subheading && (
                      <p className="text-sm text-zinc-500">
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
      )}

      {/* AUTHOR EDIT VIEW */}
      {editing && canEdit && (
        <div className="px-6 sm:px-10 py-6 space-y-6 bg-zinc-50/40">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-white border border-zinc-200 rounded-xl p-5">
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Page Title
              </label>
              <input
                type="text"
                maxLength={200}
                value={titleDraft}
                onChange={(e) => setTitleDraft(e.target.value)}
                className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">
                Page Subtitle
              </label>
              <input
                type="text"
                maxLength={300}
                value={subtitleDraft}
                onChange={(e) => setSubtitleDraft(e.target.value)}
                className="w-full px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-zinc-500">
              Changes here apply once across the whole site for this language (currently <span className="font-mono">{locale}</span>), so you don’t have to duplicate them in every book.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSectionsDraft(buildDefaultSiteInfoSections())}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg"
              >
                <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                {copy.info.loadStarterButton}
              </button>
              <button
                type="button"
                onClick={handleAddSection}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 rounded-lg"
              >
                <Plus className="w-3.5 h-3.5" />
                {copy.info.addSectionButton}
              </button>
            </div>
          </div>

          <div className="space-y-5">
            {sectionsDraft.map((sec, idx) => (
              <div
                key={sec.id}
                className={`bg-white border rounded-xl p-5 space-y-4 ${
                  sec.enabled ? 'border-zinc-200' : 'border-zinc-200/70 opacity-75'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-zinc-100">
                  <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
                    <span>Section {idx + 1}</span>
                    {!sec.enabled && (
                      <span className="text-amber-700">· {copy.info.hiddenLabel}</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0}
                      onClick={() => handleMoveSection(idx, -1)}
                      title="Move section up"
                      className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sectionsDraft.length - 1}
                      onClick={() => handleMoveSection(idx, 1)}
                      title="Move section down"
                      className="p-1.5 text-zinc-500 hover:text-zinc-900 hover:bg-zinc-100 rounded disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSectionsDraft((prev) =>
                          prev.map((s) =>
                            s.id === sec.id ? { ...s, enabled: !s.enabled } : s,
                          ),
                        )
                      }
                      title={sec.enabled ? 'Hide from readers' : 'Show to readers'}
                      className="p-1.5 text-zinc-500 hover:text-blue-700 hover:bg-blue-50 rounded"
                    >
                      {sec.enabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setSectionsDraft((prev) => prev.filter((s) => s.id !== sec.id))
                      }
                      title="Delete section"
                      className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                      Section Heading
                    </label>
                    <input
                      type="text"
                      maxLength={200}
                      value={sec.title}
                      onChange={(e) =>
                        setSectionsDraft((prev) =>
                          prev.map((s) =>
                            s.id === sec.id ? { ...s, title: e.target.value } : s,
                          ),
                        )
                      }
                      className="w-full px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-zinc-600 mb-1">
                      Subheading (Optional)
                    </label>
                    <input
                      type="text"
                      maxLength={250}
                      value={sec.subheading || ''}
                      onChange={(e) =>
                        setSectionsDraft((prev) =>
                          prev.map((s) =>
                            s.id === sec.id ? { ...s, subheading: e.target.value } : s,
                          ),
                        )
                      }
                      className="w-full px-3 py-1.5 text-sm text-zinc-900 placeholder:text-zinc-400 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                  </div>
                </div>

                <ContentBlocksEditor
                  blocks={sec.blocks}
                  onChange={(nextBlocks) =>
                    setSectionsDraft((prev) =>
                      prev.map((s) =>
                        s.id === sec.id ? { ...s, blocks: nextBlocks } : s,
                      ),
                    )
                  }
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
