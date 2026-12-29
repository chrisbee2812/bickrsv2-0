import React, { useEffect, useRef } from 'react';
import {
  Headphones,
  Highlighter,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  ScrollText,
} from 'lucide-react';
import type { AudioTrackSpeed, ChapterAudio } from '../types';
import {
  formatTimestamp,
  getAvailableAudioSpeeds,
  normalizeAudioUrl,
} from '../utils/audioSync';

interface ChapterAudioPlayerProps {
  audio?: ChapterAudio;
  activeSpeed: AudioTrackSpeed;
  onChangeSpeed: (speed: AudioTrackSpeed) => void;
  currentTime: number;
  duration: number;
  isPlaying: boolean;
  playbackRate: number;
  autoScroll: boolean;
  highlightText: boolean;
  seekRequest: { time: number; seq: number } | null;
  syncedCount: number;
  totalTokens: number;
  onTimeChange: (time: number) => void;
  onDurationChange: (duration: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onPlaybackRateChange: (rate: number) => void;
  onToggleAutoScroll: () => void;
  onToggleHighlightText: () => void;
}

const ALL_SPEEDS: AudioTrackSpeed[] = ['slow', 'natural'];

export const ChapterAudioPlayer: React.FC<ChapterAudioPlayerProps> = ({
  audio,
  activeSpeed,
  onChangeSpeed,
  currentTime,
  duration,
  isPlaying,
  playbackRate,
  autoScroll,
  highlightText,
  seekRequest,
  syncedCount,
  totalTokens,
  onTimeChange,
  onDurationChange,
  onPlayingChange,
  onPlaybackRateChange,
  onToggleAutoScroll,
  onToggleHighlightText,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [audioError, setAudioError] = React.useState<string | null>(null);

  const availableSpeeds = getAvailableAudioSpeeds(audio);
  const track = audio?.[activeSpeed];
  const srcUrl = normalizeAudioUrl(track?.url || '');
  const hasActiveTrack = Boolean(srcUrl);

  // Reset error and sync element playback rate when track changes
  useEffect(() => {
    setAudioError(null);
    const el = audioRef.current;
    if (!el) return;
    el.pause();
    el.playbackRate = playbackRate;
    onPlayingChange(false);
    onTimeChange(0);
    onDurationChange(track?.duration || 0);
  }, [srcUrl, activeSpeed]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = audioRef.current;
    if (el) {
      el.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Handle external seek requests (e.g. clicking a synced word in the chapter)
  useEffect(() => {
    if (!seekRequest) return;
    const el = audioRef.current;
    if (!el || !hasActiveTrack) return;
    const target = Math.max(
      0,
      Math.min(seekRequest.time, Number.isFinite(el.duration) ? el.duration : seekRequest.time),
    );
    el.currentTime = target;
    onTimeChange(target);
  }, [seekRequest, hasActiveTrack, onTimeChange]);

  // Smoothly poll currentTime via requestAnimationFrame while playing for crisp word highlighting
  useEffect(() => {
    if (!isPlaying || !hasActiveTrack) return;
    let rafId = 0;
    const tick = () => {
      const el = audioRef.current;
      if (el) {
        onTimeChange(el.currentTime);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isPlaying, hasActiveTrack, onTimeChange]);

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el || !hasActiveTrack) return;
    setAudioError(null);
    if (el.paused) {
      try {
        await el.play();
      } catch {
        setAudioError('Could not play this audio file. Check that the link is publicly accessible.');
        onPlayingChange(false);
      }
    } else {
      el.pause();
    }
  };

  const skipBy = (delta: number) => {
    const el = audioRef.current;
    if (!el || !hasActiveTrack) return;
    const maxTime = Number.isFinite(el.duration)
      ? el.duration
      : duration || el.currentTime + Math.max(0, delta);
    const next = Math.max(0, Math.min(maxTime, el.currentTime + delta));
    el.currentTime = next;
    onTimeChange(next);
  };

  const handleScrub = (nextTime: number) => {
    const el = audioRef.current;
    if (!el || !hasActiveTrack) return;
    el.currentTime = nextTime;
    onTimeChange(nextTime);
  };

  const effectiveDuration = duration > 0 ? duration : Math.max(currentTime, 1);

  return (
    <div className="sticky top-15.25 z-20 px-6 sm:px-10 py-3 bg-[#FAF9F6]/95 backdrop-blur border-b border-zinc-200">
      {hasActiveTrack && (
        <audio
          ref={audioRef}
          src={srcUrl}
          preload="metadata"
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              onDurationChange(dur);
            }
            e.currentTarget.playbackRate = playbackRate;
          }}
          onPlay={() => onPlayingChange(true)}
          onPause={() => onPlayingChange(false)}
          onEnded={() => {
            onPlayingChange(false);
            onTimeChange(0);
          }}
          onTimeUpdate={(e) => {
            onTimeChange(e.currentTarget.currentTime);
          }}
          onError={() => {
            onPlayingChange(false);
            setAudioError('Unable to load this audio track. Verify the URL supports direct streaming.');
          }}
        />
      )}

      <div className="flex flex-wrap items-center gap-3">
        {/* Track speed switcher (Slow / Normal) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Headphones className={`w-3.5 h-3.5 ${availableSpeeds.length > 0 ? 'text-blue-700' : 'text-zinc-400'}`} />
          <div className="inline-flex p-0.5 bg-zinc-200/70 rounded-lg">
            {ALL_SPEEDS.map((speed) => {
              const isAvailable = availableSpeeds.includes(speed);
              const isSelected = activeSpeed === speed && isAvailable;
              const label = speed === 'slow' ? 'Slow' : 'Normal';
              return (
                <button
                  key={speed}
                  type="button"
                  disabled={!isAvailable}
                  onClick={() => onChangeSpeed(speed)}
                  title={
                    isAvailable
                      ? `Switch to ${label.toLowerCase()} pace audio`
                      : `No ${label.toLowerCase()} pace audio file linked yet`
                  }
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap disabled:opacity-40 disabled:cursor-not-allowed ${
                    isSelected
                      ? 'bg-white text-zinc-900 shadow-sm'
                      : 'text-zinc-600 hover:text-zinc-900'
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Transport buttons */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            disabled={!hasActiveTrack}
            onClick={() => skipBy(-5)}
            title="Back 5 seconds"
            aria-label="Back 5 seconds"
            className="p-1.5 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-lg transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            disabled={!hasActiveTrack}
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-blue-700 hover:bg-blue-800 text-white transition-colors shrink-0 disabled:bg-zinc-300 disabled:cursor-not-allowed"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            type="button"
            disabled={!hasActiveTrack}
            onClick={() => skipBy(5)}
            title="Forward 5 seconds"
            aria-label="Forward 5 seconds"
            className="p-1.5 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-lg transition-colors disabled:opacity-35 disabled:cursor-not-allowed"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Progress scrubber */}
        <div className="flex-1 min-w-37.5 flex items-center gap-2.5">
          <span className="text-[11px] font-mono tabular-nums text-zinc-500 w-9 text-right shrink-0">
            {formatTimestamp(currentTime, false)}
          </span>
          <input
            type="range"
            min={0}
            max={effectiveDuration}
            step={0.05}
            disabled={!hasActiveTrack}
            value={Math.min(currentTime, effectiveDuration)}
            onChange={(e) => handleScrub(Number(e.target.value))}
            aria-label="Seek audio position"
            className="flex-1 accent-blue-700 h-1.5 bg-zinc-200 rounded-lg cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
          />
          <span className="text-[11px] font-mono tabular-nums text-zinc-500 w-9 shrink-0">
            {formatTimestamp(duration, false)}
          </span>
        </div>

        {/* Playback rate, Highlight toggle & Auto-scroll */}
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <select
            value={playbackRate}
            disabled={!hasActiveTrack}
            onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
            aria-label="Playback speed"
            className="px-2 py-1 text-[11px] font-mono text-zinc-900 bg-white border border-zinc-300 rounded-md focus:outline-none focus:border-blue-600 disabled:opacity-45 disabled:cursor-not-allowed"
          >
            <option value={0.75}>0.75×</option>
            <option value={1}>1×</option>
            <option value={1.25}>1.25×</option>
          </select>

          <button
            type="button"
            disabled={!hasActiveTrack || syncedCount === 0}
            onClick={onToggleHighlightText}
            aria-pressed={highlightText}
            title="Highlight the current word or phrase while audio plays"
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
              highlightText && hasActiveTrack && syncedCount > 0
                ? 'bg-blue-50 border-blue-200 text-blue-800'
                : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            <Highlighter className="w-3 h-3" />
            Highlight
          </button>

          <button
            type="button"
            disabled={!hasActiveTrack || syncedCount === 0}
            onClick={onToggleAutoScroll}
            aria-pressed={autoScroll}
            title="Automatically scroll text to follow the audio"
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap disabled:opacity-45 disabled:cursor-not-allowed ${
              autoScroll && hasActiveTrack && syncedCount > 0
                ? 'bg-blue-50 border-blue-200 text-blue-800'
                : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            <ScrollText className="w-3 h-3" />
            Auto-scroll
          </button>
        </div>
      </div>

      {!hasActiveTrack && (
        <p className="mt-1.5 text-[11px] text-zinc-500">
          No audio file linked to this chapter yet.
        </p>
      )}

      {hasActiveTrack && syncedCount > 0 && !audioError && (
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
          <span>
            {syncedCount}/{totalTokens} segments synced
          </span>
          <span className="hidden sm:inline">
            {highlightText ? 'Highlighting on' : 'Highlighting off'} ·{' '}
            {autoScroll ? 'Auto-scroll on' : 'Auto-scroll off'}
          </span>
        </div>
      )}

      {audioError && (
        <p className="mt-1.5 text-[11px] font-medium text-red-700">{audioError}</p>
      )}
    </div>
  );
};
