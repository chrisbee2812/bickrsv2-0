import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Eye, EyeOff, Pause, Pencil, Play, GraduationCap } from 'lucide-react';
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
  const [seekRequest, setSeekRequest] = useState<{ time: number; seq: number } | null>(null);
  const [playCommand, setPlayCommand] = useState<{
    speed: AudioTrackSpeed;
    action: 'play' | 'pause';
    seq: number;
  } | null>(null);
  const lastScrolledTokenRef = useRef<string | null>(null);

  const hasSlowAudio = availableSpeeds.includes('slow');
  const hasNormalAudio = availableSpeeds.includes('natural');

  // Reset audio state cleanly when switching chapters or when available tracks change
  useEffect(() => {
    setPeekTokenId(null);
    setActiveSpeed(availableSpeeds[0] || 'slow');
    setCurrentTime(0);
    setDuration(0);
    setIsPlaying(false);
    setSeekRequest(null);
    setPlayCommand(null);
    lastScrolledTokenRef.current = null;
  }, [chapter.id, availableSpeeds.join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleHeaderAudioClick = (speed: AudioTrackSpeed) => {
    if (!availableSpeeds.includes(speed)) return;
    lastScrolledTokenRef.current = null;
    if (isPlaying && activeSpeed === speed) {
      setPlayCommand((prev) => ({ speed, action: 'pause', seq: (prev?.seq || 0) + 1 }));
    } else {
      setPlayCommand((prev) => ({ speed, action: 'play', seq: (prev?.seq || 0) + 1 }));
    }
  };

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
    if (!autoScroll || !isPlaying || !activeTokenId) return;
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
  }, [activeTokenId, autoScroll, isPlaying]);

  const handleSeekToToken = (time: number) => {
    setSeekRequest((prev) => ({ time, seq: (prev?.seq || 0) + 1 }));
  };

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

        <h1 className="font-serif text-3xl sm:text-4xl font-semibold text-zinc-900 tracking-tight text-balance">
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

            <button
              type="button"
              disabled={!hasSlowAudio}
              onClick={() => handleHeaderAudioClick('slow')}
              title={
                hasSlowAudio
                  ? isPlaying && activeSpeed === 'slow'
                    ? 'Pause slow pace audio'
                    : 'Play slow pace audio'
                  : 'No slow audio file linked to this chapter yet'
              }
              aria-pressed={hasSlowAudio && isPlaying && activeSpeed === 'slow'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-400 disabled:border-zinc-200 ${
                hasSlowAudio && isPlaying && activeSpeed === 'slow'
                  ? 'bg-blue-700 border-blue-700 text-white hover:bg-blue-800'
                  : hasSlowAudio && activeSpeed === 'slow'
                    ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100/80'
                    : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {isPlaying && activeSpeed === 'slow' ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              {isPlaying && activeSpeed === 'slow' ? 'Pause Slow' : 'Play Slow'}
            </button>

            <button
              type="button"
              disabled={!hasNormalAudio}
              onClick={() => handleHeaderAudioClick('natural')}
              title={
                hasNormalAudio
                  ? isPlaying && activeSpeed === 'natural'
                    ? 'Pause normal speed audio'
                    : 'Play normal speed audio'
                  : 'No normal speed audio file linked to this chapter yet'
              }
              aria-pressed={hasNormalAudio && isPlaying && activeSpeed === 'natural'}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 disabled:opacity-45 disabled:cursor-not-allowed disabled:bg-zinc-50 disabled:text-zinc-400 disabled:border-zinc-200 ${
                hasNormalAudio && isPlaying && activeSpeed === 'natural'
                  ? 'bg-blue-700 border-blue-700 text-white hover:bg-blue-800'
                  : hasNormalAudio && activeSpeed === 'natural'
                    ? 'bg-blue-50 border-blue-200 text-blue-800 hover:bg-blue-100/80'
                    : 'bg-white border-zinc-200 text-zinc-700 hover:bg-zinc-50'
              }`}
            >
              {isPlaying && activeSpeed === 'natural' ? (
                <Pause className="w-3.5 h-3.5" />
              ) : (
                <Play className="w-3.5 h-3.5" />
              )}
              {isPlaying && activeSpeed === 'natural' ? 'Pause Normal' : 'Play Normal'}
            </button>
          </div>

          {!showTranslation && totalTokens > 0 ? (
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

      {/* Sticky Audio Bar (renders only when at least one track is linked) */}
      {hasAudio && (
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
          seekRequest={seekRequest}
          playCommand={playCommand}
          syncedCount={syncedCount}
          totalTokens={totalTokens}
          onTimeChange={handleTimeChange}
          onDurationChange={handleDurationChange}
          onPlayingChange={handlePlayingChange}
          onPlaybackRateChange={setPlaybackRate}
          onToggleAutoScroll={() => setAutoScroll((prev) => !prev)}
        />
      )}

      {/* Book Prose Area */}
      <div className="px-6 sm:px-10 py-8 sm:py-10">
        {chapter.paragraphs.length === 0 ? (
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
                  const isHighlighted = activeTokenId === token.id;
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
                        className={`group rounded px-1 py-0 -mx-0.5 transition-colors ${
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
