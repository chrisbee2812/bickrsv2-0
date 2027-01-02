import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Eye, EyeOff, Headphones, Pencil, GraduationCap } from 'lucide-react';
import type { AudioTrackSpeed, Chapter } from '../types';
import { getCourseById, type LanguageCourse } from '../config/languages';
import {
  countSyncedTokens,
  findActiveTokenId,
  getAvailableAudioSpeeds,
  getTokenTimestamp,
} from '../utils/audioSync';
import { RichInlineText } from './RichInlineText';
import { InterlinearPair } from './InterlinearPair';
import { ChapterAudioPlayer } from './ChapterAudioPlayer';

interface ChapterReaderProps {
  chapter: Chapter;
  course?: LanguageCourse;
  bookTitle?: string;
  actLabel?: string;
  canEdit?: boolean;
  showTranslation: boolean;
  onToggleTranslation: () => void;
  onEditChapter: () => void;
  onGoToQuiz: () => void;
  enabledQuizCount: number;
}

export const ChapterReader: React.FC<ChapterReaderProps> = ({
  chapter,
  course,
  bookTitle,
  actLabel,
  canEdit = false,
  showTranslation,
  onToggleTranslation,
  onEditChapter,
  onGoToQuiz,
  enabledQuizCount,
}) => {
  const activeCourse = course || getCourseById(chapter.courseId);
  const availableSpeeds = useMemo(
    () => getAvailableAudioSpeeds(chapter.audio),
    [chapter.audio],
  );

  const [peekTokenId, setPeekTokenId] = useState<string | null>(null);
  const [activeSpeed, setActiveSpeed] = useState<AudioTrackSpeed>(
    availableSpeeds[0] || 'slow',
  );
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [autoScroll, setAutoScroll] = useState(true);
  const [highlightText, setHighlightText] = useState(true);
  const [hideChapterText, setHideChapterText] = useState(false);
  const [seekRequest, setSeekRequest] = useState<{ time: number; seq: number } | null>(null);
  const lastScrolledTokenRef = useRef<string | null>(null);

  // Reset audio state cleanly when switching chapters or when available tracks change
  useEffect(() => {
    setPeekTokenId(null);
    setActiveSpeed(availableSpeeds[0] || 'slow');
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setSeekRequest(null);
    setHideChapterText(false);
    lastScrolledTokenRef.current = null;
  }, [chapter.id, availableSpeeds.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleTimeChange = useCallback((t: number) => {
    setCurrentTime(t);
  }, []);

  const handleDurationChange = useCallback((d: number) => {
    setDuration(d);
  }, []);

  const handlePlayingChange = useCallback((playing: boolean) => {
    setIsPlaying(playing);
  }, []);

  const totalTokens = chapter.paragraphs.reduce((acc, p) => acc + p.tokens.length, 0);
  const alignedTokens = chapter.paragraphs.reduce(
    (acc, p) => acc + p.tokens.filter((t) => t.en.trim().length > 0).length,
    0,
  );
  const hasAudio = availableSpeeds.length > 0;
  const syncedCount = useMemo(
    () => (hasAudio ? countSyncedTokens(chapter.paragraphs, activeSpeed) : 0),
    [chapter.paragraphs, activeSpeed, hasAudio],
  );

  const activeTokenId = useMemo(() => {
    if (!hasAudio || syncedCount === 0) return null;
    if (!isPlaying && currentTime <= 0.01) return null;
    return findActiveTokenId(chapter.paragraphs, currentTime, activeSpeed);
  }, [hasAudio, syncedCount, isPlaying, currentTime, chapter.paragraphs, activeSpeed]);

  // Smooth auto-scroll to keep the currently spoken word comfortably visible
  useEffect(() => {
    if (!autoScroll || !isPlaying || !activeTokenId || hideChapterText) return;
    if (lastScrolledTokenRef.current === activeTokenId) return;
    lastScrolledTokenRef.current = activeTokenId;

    const el = document.querySelector<HTMLElement>(
      `[data-token-id="${CSS.escape(activeTokenId)}"]`,
    );
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const viewH = window.innerHeight || document.documentElement.clientHeight;
    const safeTop = 180;
    const safeBottom = viewH - 130;

    if (rect.top < safeTop || rect.bottom > safeBottom) {
      el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }, [activeTokenId, autoScroll, isPlaying, hideChapterText]);

  const handleSeekToToken = (time: number) => {
    setSeekRequest((prev) => ({ time, seq: (prev?.seq || 0) + 1 }));
  };

  return (
    <article className="bg-white border border-zinc-200/90 rounded-xl shadow-[0_1px_2px_rgba(0,0,0,0.03)]">
      {/* Chapter Header & Controls */}
      <div className="px-6 sm:px-10 pt-8 pb-6 border-b border-zinc-200">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-zinc-500 tabular-nums">
            <span className="font-medium text-blue-700">{chapter.level}</span>
            {bookTitle && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans font-medium text-zinc-700">{bookTitle}</span>
              </>
            )}
            {actLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-sans text-zinc-600">{actLabel}</span>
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

        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-zinc-900 tracking-tight text-balance">
          {chapter.title || 'Untitled Chapter'}
        </h1>
        {chapter.subtitle && (
          <p className="mt-2 text-base text-zinc-600 max-w-2xl">{chapter.subtitle}</p>
        )}

        {/* Reading Mode Bar */}
        <div className="mt-6 pt-5 border-t border-zinc-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {!hideChapterText && (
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
            )}

            {hasAudio && (
              <button
                type="button"
                onClick={() => setHideChapterText((prev) => !prev)}
                aria-pressed={hideChapterText}
                className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  hideChapterText
                    ? 'bg-zinc-900 border-zinc-900 text-white'
                    : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
                }`}
              >
                <Headphones className="w-3.5 h-3.5" />
                {hideChapterText ? 'Show Chapter Text' : 'Hide Chapter Text (Listen Only)'}
              </button>
            )}
          </div>

          {hideChapterText ? (
            <span className="text-xs text-zinc-500">
              Listening-only mode active — toggle text back on anytime to check your comprehension.
            </span>
          ) : !showTranslation && totalTokens > 0 ? (
            <span className="text-xs text-zinc-500">
              Tip: Click any {activeCourse.targetName} word or phrase to peek at its {activeCourse.nativeName} gloss.
            </span>
          ) : (
            hasAudio &&
            syncedCount > 0 && (
              <span className="text-xs text-zinc-500">
                Tip: Click any synced word to jump the audio to that spot.
              </span>
            )
          )}
        </div>
      </div>

      {/* Always-visible Sticky Audio Bar */}
      <ChapterAudioPlayer
        audio={chapter.audio}
        activeSpeed={activeSpeed}
        onChangeSpeed={(speed) => {
          setActiveSpeed(speed);
          lastScrolledTokenRef.current = null;
        }}
        currentTime={currentTime}
        duration={duration}
        isPlaying={isPlaying}
        playbackRate={playbackRate}
        autoScroll={autoScroll}
        highlightText={highlightText}
        seekRequest={seekRequest}
        syncedCount={syncedCount}
        totalTokens={totalTokens}
        onTimeChange={handleTimeChange}
        onDurationChange={handleDurationChange}
        onPlayingChange={handlePlayingChange}
        onPlaybackRateChange={setPlaybackRate}
        onToggleAutoScroll={() => setAutoScroll((prev) => !prev)}
        onToggleHighlightText={() => setHighlightText((prev) => !prev)}
      />

      {/* Book Prose Area */}
      <div className="px-6 sm:px-10 py-8 sm:py-10">
        {hasAudio && hideChapterText ? (
          <div className="py-16 text-center max-w-md mx-auto space-y-4">
            <div className="w-12 h-12 rounded-full bg-zinc-100 flex items-center justify-center mx-auto">
              <Headphones className="w-6 h-6 text-zinc-700" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-serif text-xl font-semibold text-zinc-900">
                Listening-only mode
              </h2>
              <p className="text-sm text-zinc-600 leading-relaxed">
                The chapter text is hidden so you can practise listening purely by ear. Use the player above to pause, replay, or switch speeds.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setHideChapterText(false)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
            >
              <Eye className="w-3.5 h-3.5" />
              Show Chapter Text
            </button>
          </div>
        ) : chapter.paragraphs.length === 0 ? (
          <div className="py-12 text-center">
            <BookOpen className="w-8 h-8 text-zinc-300 mx-auto mb-3" />
            <p className="text-sm font-medium text-zinc-700">
              No aligned {activeCourse.targetName} text has been added to this chapter yet.
            </p>
            {canEdit && (
              <>
                <p className="text-xs text-zinc-500 mt-1 mb-5">
                  Open the Alignment Studio to paste your {activeCourse.targetName} text and align {activeCourse.nativeName} words or phrases above each segment.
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
          <div className="space-y-7 max-w-[74ch]">
            {chapter.paragraphs.map((paragraph) => (
              <p
                key={paragraph.id}
                className={
                  showTranslation
                    ? 'flex flex-wrap items-end gap-x-2.5 gap-y-2.5 leading-[1.08] text-zinc-900'
                    : 'font-serif text-[19px] sm:text-[21px] leading-[1.48] text-zinc-900 indent-6 sm:indent-8'
                }
              >
                {paragraph.tokens.map((token, idx) => {
                  const hasGloss = token.en.trim().length > 0;
                  const isPeeking = peekTokenId === token.id;
                  const isHighlighted = highlightText && activeTokenId === token.id;
                  const tokenTimestamp = hasAudio
                    ? getTokenTimestamp(token, activeSpeed)
                    : undefined;

                  if (showTranslation) {
                    return (
                      <InterlinearPair
                        key={token.id}
                        dataTokenId={token.id}
                        en={token.en}
                        fr={token.fr}
                        highlighted={isHighlighted}
                        onClick={
                          tokenTimestamp !== undefined
                            ? () => handleSeekToToken(tokenTimestamp)
                            : undefined
                        }
                        title={
                          tokenTimestamp !== undefined
                            ? `Jump audio to ${token.fr}`
                            : undefined
                        }
                        className={`group rounded px-1 py-0 transition-colors ${
                          idx === 0 ? 'ml-6 sm:ml-8' : ''
                        } ${
                          tokenTimestamp !== undefined
                            ? 'cursor-pointer hover:bg-blue-50/70'
                            : 'hover:bg-blue-50/70'
                        }`}
                      />
                    );
                  }

                  return (
                    <React.Fragment key={token.id}>
                      <button
                        type="button"
                        data-token-id={token.id}
                        onClick={() =>
                          setPeekTokenId((prev) => (prev === token.id ? null : token.id))
                        }
                        className={`relative inline text-left rounded px-0.5 scroll-mt-40 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600 ${
                          isHighlighted
                            ? 'bg-blue-100/95 ring-1 ring-blue-300 text-blue-950'
                            : isPeeking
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
