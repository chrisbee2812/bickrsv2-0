import React, { useEffect, useRef } from 'react';
import {
  Headphones,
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
  seekRequest: { time: number; seq: number } | null;
  playCommand?: { speed: AudioTrackSpeed; action: 'play' | 'pause'; seq: number } | null;
  syncedCount: number;
  totalTokens: number;
  onTimeChange: (time: number) => void;
  onDurationChange: (duration: number) => void;
  onPlayingChange: (playing: boolean) => void;
  onPlaybackRateChange: (rate: number) => void;
  onToggleAutoScroll: () => void;
}

export const ChapterAudioPlayer: React.FC<ChapterAudioPlayerProps> = ({
  audio,
  activeSpeed,
  onChangeSpeed,
  currentTime,
  duration,
  isPlaying,
  playbackRate,
  autoScroll,
  seekRequest,
  playCommand,
  syncedCount,
  totalTokens,
  onTimeChange,
  onDurationChange,
  onPlayingChange,
  onPlaybackRateChange,
  onToggleAutoScroll,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const pendingPlaySeqRef = useRef<number | null>(null);
  const lastHandledPlaySeqRef = useRef<number | null>(null);
  const [audioError, setAudioError] = React.useState<string | null>(null);

  const availableSpeeds = getAvailableAudioSpeeds(audio);
  const track = audio?.[activeSpeed];
  const srcUrl = normalizeAudioUrl(track?.url || '');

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

    // If a header button switched tracks and requested immediate playback, start once src updates
    if (pendingPlaySeqRef.current !== null && srcUrl) {
      pendingPlaySeqRef.current = null;
      el.load();
      el.play().catch(() => {
        setAudioError('Could not play this audio file. Check that the link is publicly accessible.');
        onPlayingChange(false);
      });
    }
  }, [srcUrl, activeSpeed]); // eslint-disable-line react-hooks/exhaustive-deps

  // Handle play/pause commands triggered from inline chapter header buttons
  useEffect(() => {
    if (!playCommand || playCommand.seq === lastHandledPlaySeqRef.current) return;
    lastHandledPlaySeqRef.current = playCommand.seq;
    const el = audioRef.current;

    if (playCommand.action === 'pause') {
      pendingPlaySeqRef.current = null;
      el?.pause();
      return;
    }

    if (playCommand.speed !== activeSpeed) {
      pendingPlaySeqRef.current = playCommand.seq;
      onChangeSpeed(playCommand.speed);
      return;
    }

    if (el && srcUrl) {
      setAudioError(null);
      el.play().catch(() => {
        setAudioError('Could not play this audio file. Check that the link is publicly accessible.');
        onPlayingChange(false);
      });
    }
  }, [playCommand, activeSpeed, srcUrl, onChangeSpeed, onPlayingChange]);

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
    if (!el) return;
    const target = Math.max(0, Math.min(seekRequest.time, Number.isFinite(el.duration) ? el.duration : seekRequest.time));
    el.currentTime = target;
    onTimeChange(target);
  }, [seekRequest, onTimeChange]);

  // Smoothly poll currentTime via requestAnimationFrame while playing for crisp word highlighting
  useEffect(() => {
    if (!isPlaying) return;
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
  }, [isPlaying, onTimeChange]);

  if (availableSpeeds.length === 0 || !srcUrl) {
    return null;
  }

  const togglePlay = async () => {
    const el = audioRef.current;
    if (!el) return;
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
    if (!el) return;
    const maxTime = Number.isFinite(el.duration) ? el.duration : duration || el.currentTime + Math.max(0, delta);
    const next = Math.max(0, Math.min(maxTime, el.currentTime + delta));
    el.currentTime = next;
    onTimeChange(next);
  };

  const handleScrub = (nextTime: number) => {
    const el = audioRef.current;
    if (!el) return;
    el.currentTime = nextTime;
    onTimeChange(nextTime);
  };

  const effectiveDuration = duration > 0 ? duration : Math.max(currentTime, 1);

  return (
    <div className="sticky top-15.25 z-20 px-6 sm:px-10 py-3 bg-[#FAF9F6]/95 backdrop-blur border-b border-zinc-200">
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

      <div className="flex flex-wrap items-center gap-3">
        {/* Track speed switcher (Slow / Natural) */}
        <div className="flex items-center gap-1.5 shrink-0">
          <Headphones className="w-3.5 h-3.5 text-blue-700" />
          <div className="inline-flex p-0.5 bg-zinc-200/70 rounded-lg">
            {availableSpeeds.map((speed) => {
              const isSelected = activeSpeed === speed;
              const label =
                speed === 'slow'
                  ? audio?.slow?.label?.trim() || 'Slow'
                  : audio?.natural?.label?.trim() || 'Natural';
              return (
                <button
                  key={speed}
                  type="button"
                  onClick={() => onChangeSpeed(speed)}
                  className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors whitespace-nowrap ${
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
            onClick={() => skipBy(-5)}
            title="Back 5 seconds"
            aria-label="Back 5 seconds"
            className="p-1.5 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-lg transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={togglePlay}
            aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-blue-700 hover:bg-blue-800 text-white transition-colors shrink-0"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
          </button>
          <button
            type="button"
            onClick={() => skipBy(5)}
            title="Forward 5 seconds"
            aria-label="Forward 5 seconds"
            className="p-1.5 text-zinc-600 hover:text-zinc-900 hover:bg-zinc-200/70 rounded-lg transition-colors"
          >
            <RotateCw className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Progress scrubber */}
        <div className="flex-1 min-w-40 flex items-center gap-2.5">
          <span className="text-[11px] font-mono tabular-nums text-zinc-500 w-9 text-right shrink-0">
            {formatTimestamp(currentTime, false)}
          </span>
          <input
            type="range"
            min={0}
            max={effectiveDuration}
            step={0.05}
            value={Math.min(currentTime, effectiveDuration)}
            onChange={(e) => handleScrub(Number(e.target.value))}
            aria-label="Seek audio position"
            className="flex-1 accent-blue-700 h-1.5 bg-zinc-200 rounded-lg cursor-pointer"
          />
          <span className="text-[11px] font-mono tabular-nums text-zinc-500 w-9 shrink-0">
            {formatTimestamp(duration, false)}
          </span>
        </div>

        {/* Playback rate & Auto-scroll */}
        <div className="flex items-center gap-2 shrink-0">
          <select
            value={playbackRate}
            onChange={(e) => onPlaybackRateChange(Number(e.target.value))}
            aria-label="Playback speed"
            className="px-2 py-1 text-[11px] font-mono text-zinc-700 bg-white border border-zinc-200 rounded-md focus:outline-none focus:border-blue-600"
          >
            <option value={0.75}>0.75×</option>
            <option value={1}>1×</option>
            <option value={1.25}>1.25×</option>
          </select>

          <button
            type="button"
            onClick={onToggleAutoScroll}
            aria-pressed={autoScroll}
            title="Automatically scroll text to follow the audio"
            className={`inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-md border transition-colors whitespace-nowrap ${
              autoScroll
                ? 'bg-blue-50 border-blue-200 text-blue-800'
                : 'bg-white border-zinc-200 text-zinc-600 hover:bg-zinc-50'
            }`}
          >
            <ScrollText className="w-3 h-3" />
            Auto-scroll
          </button>
        </div>
      </div>

      {syncedCount > 0 && !audioError && (
        <div className="mt-1.5 flex items-center justify-between text-[11px] text-zinc-500">
          <span>
            {syncedCount}/{totalTokens} segments synced for highlighting
          </span>
          <span className="hidden sm:inline">
            {autoScroll ? 'Text follows playback automatically' : 'Auto-scroll paused'}
          </span>
        </div>
      )}

      {audioError && (
        <p className="mt-1.5 text-[11px] font-medium text-red-700">{audioError}</p>
      )}
    </div>
  );
};
