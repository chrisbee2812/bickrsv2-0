import React, { useState } from 'react';
import { BookOpen, Eye, EyeOff, Pencil, GraduationCap } from 'lucide-react';
import type { Chapter } from '../types';
import { RichInlineText } from './RichInlineText';
import { InterlinearPair } from './InterlinearPair';

interface ChapterReaderProps {
  chapter: Chapter;
  bookTitle?: string;
  canEdit?: boolean;
  showTranslation: boolean;
  onToggleTranslation: () => void;
  onEditChapter: () => void;
  onGoToQuiz: () => void;
  enabledQuizCount: number;
}

export const ChapterReader: React.FC<ChapterReaderProps> = ({
  chapter,
  bookTitle,
  canEdit = false,
  showTranslation,
  onToggleTranslation,
  onEditChapter,
  onGoToQuiz,
  enabledQuizCount,
}) => {
  const [peekTokenId, setPeekTokenId] = useState<string | null>(null);

  const totalTokens = chapter.paragraphs.reduce((acc, p) => acc + p.tokens.length, 0);
  const alignedTokens = chapter.paragraphs.reduce(
    (acc, p) => acc + p.tokens.filter((t) => t.en.trim().length > 0).length,
    0,
  );

  return (
    <article className="bg-white border border-zinc-200/90 rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      {/* Chapter Header & Controls */}
      <div className="px-6 sm:px-10 pt-8 pb-6 border-b border-zinc-200">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-500 tabular-nums">
            <span className="font-medium text-blue-700">
              {chapter.level} · Part {chapter.part}
            </span>
            {bookTitle && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans font-medium text-zinc-700">{bookTitle}</span>
              </>
            )}
            <span aria-hidden="true">/</span>
            <span>Chapter {chapter.chapterNumber}</span>
            <span aria-hidden="true">·</span>
            <span>{totalTokens} segments</span>
            {totalTokens > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span>
                  {alignedTokens}/{totalTokens} glossed
                </span>
              </>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {canEdit && (
              <button
                type="button"
                onClick={onEditChapter}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200/80 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <Pencil className="w-3.5 h-3.5" />
                Edit &amp; Align
              </button>
            )}
            {enabledQuizCount > 0 && (
              <button
                type="button"
                onClick={onGoToQuiz}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Chapter Quiz ({enabledQuizCount})
              </button>
            )}
          </div>
        </div>

        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-zinc-900 tracking-tight [text-wrap:balance]">
          {chapter.title || 'Untitled Chapter'}
        </h1>
        {chapter.subtitle && (
          <p className="mt-2 text-base text-zinc-600 max-w-2xl">{chapter.subtitle}</p>
        )}

        {/* Reading Mode Bar */}
        <div className="mt-6 pt-5 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onToggleTranslation}
              aria-pressed={showTranslation}
              className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                showTranslation
                  ? 'bg-blue-50 border-blue-200 text-blue-800'
                  : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {showTranslation ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
              {showTranslation ? 'Inline Translation: On' : 'Inline Translation: Off'}
            </button>
          </div>

          {!showTranslation && totalTokens > 0 && (
            <span className="text-xs text-zinc-500">
              Tip: Click any French word or phrase to peek at its English gloss.
            </span>
          )}
        </div>
      </div>

      {/* Book Prose Area */}
      <div className="px-6 sm:px-10 py-8 sm:py-10">
        {chapter.paragraphs.length === 0 ? (
          <div className="py-12 text-center">
            <BookOpen className="w-8 h-8 text-zinc-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-zinc-700">
              No aligned French text has been added to this chapter yet.
            </p>
            {canEdit && (
              <>
                <p className="text-xs text-zinc-500 mt-1 mb-5">
                  Open the Alignment Studio to paste your French text and align English words or phrases above each segment.
                </p>
                <button
                  type="button"
                  onClick={onEditChapter}
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-700 text-white text-xs font-medium rounded-lg hover:bg-blue-800 transition-colors"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  Open Alignment Studio
                </button>
              </>
            )}
          </div>
        ) : (
          <div className="space-y-5 max-w-[74ch]">
            {chapter.paragraphs.map((paragraph) => (
              <p
                key={paragraph.id}
                className={
                  showTranslation
                    ? 'leading-[1.08] text-zinc-900'
                    : 'font-serif text-[19px] sm:text-[21px] leading-[1.48] text-zinc-900'
                }
              >
                {paragraph.tokens.map((token, idx) => {
                  const hasGloss = token.en.trim().length > 0;
                  const isPeeking = peekTokenId === token.id;

                  if (showTranslation) {
                    return (
                      <InterlinearPair
                        key={token.id}
                        en={token.en}
                        fr={token.fr}
                        className="group rounded px-1 py-0 -mx-0.5 hover:bg-blue-50/70 transition-colors"
                      />
                    );
                  }

                  return (
                    <React.Fragment key={token.id}>
                      <button
                        type="button"
                        onClick={() =>
                          setPeekTokenId((prev) => (prev === token.id ? null : token.id))
                        }
                        className={`relative inline text-left rounded px-0.5 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          isPeeking
                            ? 'bg-blue-100 text-blue-950'
                            : hasGloss
                              ? 'hover:bg-zinc-100 cursor-pointer'
                              : 'cursor-default'
                        }`}
                      >
                        <RichInlineText text={token.fr} />
                        {isPeeking && hasGloss && (
                          <span className="absolute left-1/2 -translate-x-1/2 bottom-full mb-1.5 z-20 px-2.5 py-1 bg-white border border-blue-200 text-blue-700 font-sans text-xs font-medium rounded-md shadow-lg whitespace-nowrap pointer-events-none">
                            <RichInlineText
                              text={token.en}
                              strongClassName="font-bold text-blue-700"
                            />
                          </span>
                        )}
                      </button>
                      {idx < paragraph.tokens.length - 1 ? ' ' : ''}
                    </React.Fragment>
                  );
                })}
              </p>
            ))}
          </div>
        )}
      </div>
    </article>
  );
};
