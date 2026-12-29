import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Headphones,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  RotateCw,
  Timer,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { getDownloadURL, getStorage, ref as storageRef, uploadBytes } from 'firebase/storage';
import { app } from '../firebase';
import type {
  AlignedParagraph,
  AudioTrackSpeed,
  ChapterAudio,
} from '../types';
import {
  countSyncedTokens,
  findActiveTokenId,
  formatTimestamp,
  getTokenTimestamp,
  getTrackTimestampKey,
  isLikelyGoogleDriveViewerUrl,
  isPlayableAudioUrl,
  normalizeAudioUrl,
  parseTimestamp,
} from '../utils/audioSync';

interface AudioSyncEditorProps {
  chapterId: string;
  targetLangName: string;
  audio?: ChapterAudio;
  paragraphs: AlignedParagraph[];
  onChangeAudio: (next: ChapterAudio) => void;
  onChangeParagraphs: (next: AlignedParagraph[]) => void;
}

export const AudioSyncEditor: React.FC<AudioSyncEditorProps> = ({
  chapterId,
  targetLangName,
  audio,
  paragraphs,
  onChangeAudio,
  onChangeParagraphs,
}) => {
  const [activeSpeed, setActiveSpeed] = useState<AudioTrackSpeed>('slow');
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [stampMode, setStampMode] = useState(false);
  const [nextTokenId, setNextTokenId] = useState<string | null>(null);
  const [uploading, setUploading] = useState<Record<AudioTrackSpeed, boolean>>({
    slow: false,
    natural: false,
  });
  const [uploadNotice, setUploadNotice] = useState<Record<AudioTrackSpeed, string | null>>({
    slow: null,
    natural: null,
  });
  const [localPreviewUrls, setLocalPreviewUrls] = useState<Record<AudioTrackSpeed, string | null>>({
    slow: null,
    natural: null,
  });
  const [audioError, setAudioError] = useState<string | null>(null);
  const [confirmClearAll, setConfirmClearAll] = useState(false);
  const [editingStampText, setEditingStampText] = useState<Record<string, string>>({});

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const fileInputSlowRef = useRef<HTMLInputElement | null>(null);
  const fileInputNaturalRef = useRef<HTMLInputElement | null>(null);

  const flatTokens = useMemo(
    () =>
      paragraphs.flatMap((p, pIdx) =>
        p.tokens.map((t, tIdx) => ({ token: t, pIdx, tIdx })),
      ),
    [paragraphs],
  );

  const currentTrack = audio?.[activeSpeed];
  const resolvedUrl =
    localPreviewUrls[activeSpeed] ||
    normalizeAudioUrl(currentTrack?.url || '');
  const canPlay = isPlayableAudioUrl(resolvedUrl);

  const syncedCount = useMemo(
    () => countSyncedTokens(paragraphs, activeSpeed),
    [paragraphs, activeSpeed],
  );

  const activeTokenId = useMemo(
    () => findActiveTokenId(paragraphs, currentTime, activeSpeed),
    [paragraphs, currentTime, activeSpeed],
  );

  // Pick a sensible next token to stamp when switching tracks or entering stamp mode
  const effectiveNextTokenId = useMemo(() => {
    if (nextTokenId && flatTokens.some((ft) => ft.token.id === nextTokenId)) {
      return nextTokenId;
    }
    const firstUnstamped = flatTokens.find(
      (ft) => getTokenTimestamp(ft.token, activeSpeed) === undefined,
    );
    return firstUnstamped?.token.id || flatTokens[0]?.token.id || null;
  }, [nextTokenId, flatTokens, activeSpeed]);

  const effectiveNextToken = useMemo(
    () => flatTokens.find((ft) => ft.token.id === effectiveNextTokenId)?.token || null,
    [flatTokens, effectiveNextTokenId],
  );

  // Cleanup blob URLs on unmount
  useEffect(() => {
    return () => {
      if (localPreviewUrls.slow) URL.revokeObjectURL(localPreviewUrls.slow);
      if (localPreviewUrls.natural) URL.revokeObjectURL(localPreviewUrls.natural);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reset player state when switching between Slow and Natural tracks
  useEffect(() => {
    setIsPlaying(false);
    setCurrentTime(0);
    setDuration(0);
    setAudioError(null);
    setConfirmClearAll(false);
    setEditingStampText({});
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  }, [activeSpeed]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate, resolvedUrl]);

  const setTokenTimestamp = (tokenId: string, seconds: number | undefined) => {
    const key = getTrackTimestampKey(activeSpeed);
    const nextParagraphs = paragraphs.map((para) => ({
      ...para,
      tokens: para.tokens.map((tok) => {
        if (tok.id !== tokenId) return tok;
        if (seconds === undefined) {
          const clone = { ...tok };
          delete clone[key];
          return clone;
        }
        return { ...tok, [key]: Math.round(seconds * 100) / 100 };
      }),
    }));
    onChangeParagraphs(nextParagraphs);
  };

  const stampTokenNow = (tokenId: string, advance = true) => {
    const t = audioRef.current ? audioRef.current.currentTime : currentTime;
    const rounded = Math.round(t * 100) / 100;
    setTokenTimestamp(tokenId, rounded);
    setEditingStampText((prev) => {
      const next = { ...prev };
      delete next[tokenId];
      return next;
    });

    if (advance) {
      const idx = flatTokens.findIndex((ft) => ft.token.id === tokenId);
      if (idx >= 0 && idx < flatTokens.length - 1) {
        setNextTokenId(flatTokens[idx + 1].token.id);
      } else {
        setNextTokenId(null);
      }
    }
  };

  const handleTogglePlay = async () => {
    const el = audioRef.current;
    if (!el || !canPlay) return;
    setAudioError(null);
    if (isPlaying) {
      el.pause();
    } else {
      try {
        await el.play();
      } catch {
        setAudioError(
          'Could not play this audio URL. Make sure it is a direct link to an MP3, M4A, WAV, or OGG file.',
        );
      }
    }
  };

  const handleSeek = (seconds: number) => {
    const el = audioRef.current;
    const clamped = Math.max(0, Math.min(duration || 99999, seconds));
    setCurrentTime(clamped);
    if (el) {
      el.currentTime = clamped;
    }
  };

  // Keyboard shortcuts when Stamp Mode is active (Space = stamp next word, arrows = -2s/+2s)
  useEffect(() => {
    if (!stampMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);
      if (isTyping) return;

      if (e.code === 'Space' && effectiveNextTokenId) {
        e.preventDefault();
        stampTokenNow(effectiveNextTokenId, true);
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleSeek((audioRef.current?.currentTime ?? currentTime) - 2);
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleSeek((audioRef.current?.currentTime ?? currentTime) + 2);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stampMode, effectiveNextTokenId, currentTime, activeSpeed, paragraphs]);

  const handleUpdateTrackUrl = (speed: AudioTrackSpeed, rawUrl: string) => {
    const trimmed = rawUrl.trim();
    if (!trimmed) {
      const next = { ...(audio || {}) };
      delete next[speed];
      onChangeAudio(next);
      return;
    }
    onChangeAudio({
      ...(audio || {}),
      [speed]: {
        ...(audio?.[speed] || {}),
        url: rawUrl,
        label: speed === 'slow' ? 'Slow pace' : 'Natural pace',
      },
    });
  };

  const handleRemoveTrack = (speed: AudioTrackSpeed) => {
    if (localPreviewUrls[speed]) {
      URL.revokeObjectURL(localPreviewUrls[speed]!);
      setLocalPreviewUrls((prev) => ({ ...prev, [speed]: null }));
    }
    setUploadNotice((prev) => ({ ...prev, [speed]: null }));
    const next = { ...(audio || {}) };
    delete next[speed];
    onChangeAudio(next);
  };

  const handleFileUpload = async (speed: AudioTrackSpeed, file: File) => {
    setUploadNotice((prev) => ({ ...prev, [speed]: null }));
    setUploading((prev) => ({ ...prev, [speed]: true }));
    const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 80);

    try {
      const storage = getStorage(app);
      const ref = storageRef(storage, `chapters/${chapterId}/${speed}_${Date.now()}_${safeName}`);
      await uploadBytes(ref, file, {
        contentType: file.type || 'audio/mpeg',
      });
      const downloadUrl = await getDownloadURL(ref);

      if (localPreviewUrls[speed]) {
        URL.revokeObjectURL(localPreviewUrls[speed]!);
        setLocalPreviewUrls((prev) => ({ ...prev, [speed]: null }));
      }

      onChangeAudio({
        ...(audio || {}),
        [speed]: {
          url: downloadUrl,
          fileName: file.name,
          label: speed === 'slow' ? 'Slow pace' : 'Natural pace',
        },
      });
      setActiveSpeed(speed);
      setUploadNotice((prev) => ({
        ...prev,
        [speed]: `Uploaded "${file.name}" and linked to this chapter.`,
      }));
    } catch (err) {
      const code = (err as { code?: string })?.code;
      const reason =
        code === 'storage/unauthorized'
          ? 'Storage security rules blocked the upload (check your Firebase Storage rules).'
          : code === 'storage/bucket-not-found' || code === 'storage/project-not-found'
            ? 'Firebase Storage bucket has not been enabled yet.'
            : `Firebase Storage isn't enabled for direct uploads yet${code ? ` (${code})` : ''}.`;
      // Load locally in-browser so the author can still stamp word timestamps immediately
      const previewUrl = URL.createObjectURL(file);
      setLocalPreviewUrls((prev) => {
        if (prev[speed]) URL.revokeObjectURL(prev[speed]!);
        return { ...prev, [speed]: previewUrl };
      });
      setActiveSpeed(speed);
      setUploadNotice((prev) => ({
        ...prev,
        [speed]:
          `${reason} "${file.name}" is loaded temporarily inside this editor only (it won't save to the chapter reader) — enable Firebase Storage or paste a hosted MP3/M4A URL above.`,
      }));
    } finally {
      setUploading((prev) => ({ ...prev, [speed]: false }));
    }
  };

  const handleClearAllTimestamps = () => {
    const key = getTrackTimestampKey(activeSpeed);
    const nextParagraphs = paragraphs.map((para) => ({
      ...para,
      tokens: para.tokens.map((tok) => {
        const clone = { ...tok };
        delete clone[key];
        return clone;
      }),
    }));
    onChangeParagraphs(nextParagraphs);
    setEditingStampText({});
    setNextTokenId(flatTokens[0]?.token.id || null);
    setConfirmClearAll(false);
  };

  const renderTrackCard = (speed: AudioTrackSpeed, title: string, desc: string) => {
    const track = audio?.[speed];
    const isSelected = activeSpeed === speed;
    const isUploading = uploading[speed];
    const notice = uploadNotice[speed];
    const hasLocalOnly = Boolean(localPreviewUrls[speed]);
    const synced = countSyncedTokens(paragraphs, speed);
    const fileRef = speed === 'slow' ? fileInputSlowRef : fileInputNaturalRef;
    const showGDriveWarning = Boolean(track?.url && isLikelyGoogleDriveViewerUrl(track.url));

    return (
      <div
        className={`rounded-xl border p-4 space-y-3 transition-colors ${
          isSelected
            ? 'bg-blue-50/40 border-blue-300'
            : 'bg-white border-zinc-200 hover:border-zinc-300'
        }`}
      >
        <div className="flex flex-wrap items-start justify-between gap-2">
          <button
            type="button"
            onClick={() => setActiveSpeed(speed)}
            className="text-left flex-1 min-w-40"
          >
            <div className="flex items-center gap-2">
              <Headphones
                className={`w-4 h-4 ${isSelected ? 'text-blue-700' : 'text-zinc-400'}`}
              />
              <span className="text-sm font-semibold text-zinc-900">{title}</span>
              {isSelected && (
                <span className="text-[10px] font-mono uppercase tracking-wide px-1.5 py-0.5 rounded bg-blue-100 text-blue-800">
                  Active
                </span>
              )}
            </div>
            <p className="text-xs text-zinc-500 mt-0.5">{desc}</p>
          </button>

          <span className="text-[11px] font-mono tabular-nums text-zinc-500">
            {synced}/{flatTokens.length} synced
          </span>
        </div>

        <div className="space-y-2">
          <label className="block text-[11px] font-medium text-zinc-600">
            Direct Audio File URL (MP3, M4A, WAV, or OGG)
          </label>
          <div className="flex gap-2">
            <input
              type="url"
              value={track?.url || ''}
              onChange={(e) => handleUpdateTrackUrl(speed, e.target.value)}
              onFocus={() => setActiveSpeed(speed)}
              placeholder="https://example.com/audio/chapter-1-slow.mp3"
              className="flex-1 min-w-0 px-3 py-1.5 text-xs text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
            {(track?.url || hasLocalOnly) && (
              <button
                type="button"
                onClick={() => handleRemoveTrack(speed)}
                title={`Remove ${title} audio`}
                className="p-1.5 text-zinc-400 hover:text-red-600 hover:bg-red-50 rounded-lg border border-zinc-200"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          {showGDriveWarning && (
            <p className="text-[11px] text-amber-800 bg-amber-50 border border-amber-200 rounded-md px-2.5 py-1.5">
              Google Drive share pages usually block direct audio playback. Use a direct MP3/M4A link (for example Dropbox, Cloudflare R2, S3, or Firebase Storage).
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="audio/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) {
                handleFileUpload(speed, file);
              }
              e.target.value = '';
            }}
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg disabled:opacity-60"
          >
            {isUploading ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Upload className="w-3.5 h-3.5 text-blue-700" />
            )}
            {isUploading ? 'Uploading...' : 'Upload Audio File'}
          </button>

          {track?.fileName && (
            <span className="text-[11px] text-zinc-500 truncate max-w-45">
              {track.fileName}
            </span>
          )}
          {hasLocalOnly && !track?.url && (
            <span className="text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 rounded px-2 py-0.5">
              Local preview only (not saved)
            </span>
          )}
        </div>

        {notice && (
          <p
            className={`text-[11px] leading-relaxed rounded-md px-2.5 py-1.5 border ${
              hasLocalOnly && !track?.url
                ? 'text-amber-900 bg-amber-50/70 border-amber-200'
                : 'text-emerald-900 bg-emerald-50/60 border-emerald-200'
            }`}
          >
            {notice}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Hidden audio element driving preview & live stamping */}
      {canPlay && (
        <audio
          ref={audioRef}
          src={resolvedUrl}
          preload="metadata"
          onPlay={() => setIsPlaying(true)}
          onPause={() => setIsPlaying(false)}
          onEnded={() => setIsPlaying(false)}
          onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => {
            const dur = e.currentTarget.duration;
            if (Number.isFinite(dur) && dur > 0) {
              setDuration(dur);
              if (currentTrack?.url && !localPreviewUrls[activeSpeed]) {
                const roundedDur = Math.round(dur * 10) / 10;
                if (currentTrack.duration !== roundedDur) {
                  onChangeAudio({
                    ...(audio || {}),
                    [activeSpeed]: { ...currentTrack, duration: roundedDur },
                  });
                }
              }
            }
          }}
          onError={() =>
            setAudioError(
              'Audio could not be loaded from this URL. Check that it points directly to a public MP3, M4A, WAV, or OGG file.',
            )
          }
        />
      )}

      {/* Dual Audio Track Configuration */}
      <div className="bg-white border border-zinc-200 rounded-xl p-5 space-y-4">
        <div>
          <h3 className="text-sm font-semibold text-zinc-900">
            Chapter Audio Tracks (Slow &amp; Natural Pace)
          </h3>
          <p className="text-xs text-zinc-500 mt-0.5">
            Link up to two audio recordings for this chapter. Select either track below to manually link timestamps to each {targetLangName.toLowerCase()} word or phrase for live highlighting and auto-scrolling.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {renderTrackCard(
            'slow',
            'Slow Pace',
            'Clear, slower narration for careful listening and learners.',
          )}
          {renderTrackCard(
            'natural',
            'Natural Pace',
            'Everyday native reading speed for fluency practice.',
          )}
        </div>
      </div>

      {/* Sticky Sync Control Bar */}
      <div className="sticky top-15.5 z-20 bg-white/95 backdrop-blur border border-zinc-200 rounded-xl p-4 shadow-sm space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs font-mono font-semibold text-blue-700 uppercase">
              Syncing: {activeSpeed === 'slow' ? 'Slow Pace' : 'Natural Pace'}
            </span>
            <span className="text-xs text-zinc-400">·</span>
            <span className="text-xs font-mono tabular-nums text-zinc-600">
              {syncedCount}/{flatTokens.length} segments linked
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setStampMode((prev) => !prev)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                stampMode
                  ? 'bg-blue-700 text-white border-blue-700'
                  : 'bg-zinc-50 text-zinc-700 border-zinc-200 hover:bg-zinc-100'
              }`}
            >
              <Timer className="w-3.5 h-3.5" />
              {stampMode ? 'Tap-to-Stamp: On (Space)' : 'Enable Tap-to-Stamp'}
            </button>

            {syncedCount > 0 &&
              (confirmClearAll ? (
                <div className="inline-flex items-center gap-1">
                  <button
                    type="button"
                    onClick={handleClearAllTimestamps}
                    className="px-2.5 py-1.5 text-xs font-medium text-white bg-red-600 hover:bg-red-700 rounded-lg"
                  >
                    Clear All
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClearAll(false)}
                    className="px-2 py-1.5 text-xs text-zinc-600 hover:bg-zinc-100 rounded-lg"
                  >
                    Cancel
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setConfirmClearAll(true)}
                  className="px-2.5 py-1.5 text-xs font-medium text-zinc-500 hover:text-red-700 hover:bg-red-50 rounded-lg"
                >
                  Clear Timestamps
                </button>
              ))}
          </div>
        </div>

        {/* Transport Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={!canPlay}
              onClick={() => handleSeek(currentTime - 2)}
              title="Back 2 seconds"
              className="p-2 text-zinc-600 hover:bg-zinc-100 rounded-lg disabled:opacity-40"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={!canPlay}
              onClick={handleTogglePlay}
              className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-40 transition-colors"
              aria-label={isPlaying ? 'Pause audio' : 'Play audio'}
            >
              {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4 ml-0.5" />}
            </button>
            <button
              type="button"
              disabled={!canPlay}
              onClick={() => handleSeek(currentTime + 2)}
              title="Forward 2 seconds"
              className="p-2 text-zinc-600 hover:bg-zinc-100 rounded-lg disabled:opacity-40"
            >
              <RotateCw className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="flex-1 min-w-45 flex items-center gap-2.5">
            <span className="text-xs font-mono tabular-nums text-zinc-700 w-12 text-right">
              {formatTimestamp(currentTime, true)}
            </span>
            <input
              type="range"
              min={0}
              max={duration || 1}
              step={0.05}
              value={Math.min(currentTime, duration || 1)}
              disabled={!canPlay}
              onChange={(e) => handleSeek(Number(e.target.value))}
              className="flex-1 accent-blue-700 disabled:opacity-40"
            />
            <span className="text-xs font-mono tabular-nums text-zinc-500 w-12">
              {formatTimestamp(duration, true)}
            </span>
          </div>

          <div className="inline-flex rounded-lg border border-zinc-200 overflow-hidden text-xs">
            {[0.75, 1, 1.25].map((rate) => (
              <button
                key={rate}
                type="button"
                onClick={() => setPlaybackRate(rate)}
                className={`px-2 py-1 font-mono transition-colors ${
                  playbackRate === rate
                    ? 'bg-zinc-900 text-white'
                    : 'bg-white text-zinc-600 hover:bg-zinc-50'
                }`}
              >
                {rate}×
              </button>
            ))}
          </div>
        </div>

        {/* Live Next-Word Stamp Strip */}
        {effectiveNextToken && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100">
            <div className="text-xs text-zinc-600 flex flex-wrap items-center gap-1.5">
              <span>Next to stamp:</span>
              <span className="font-serif text-sm font-semibold text-zinc-900 px-2 py-0.5 bg-zinc-100 rounded">
                {effectiveNextToken.fr}
              </span>
              {effectiveNextToken.en && (
                <span className="text-zinc-400">({effectiveNextToken.en})</span>
              )}
            </div>

            <button
              type="button"
              disabled={!canPlay}
              onClick={() => stampTokenNow(effectiveNextToken.id, true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium text-white bg-zinc-900 hover:bg-zinc-800 disabled:opacity-40 rounded-lg transition-colors"
            >
              <Timer className="w-3.5 h-3.5" />
              Stamp at {formatTimestamp(currentTime, true)}
            </button>
          </div>
        )}

        {audioError && (
          <p className="text-xs font-medium text-red-700 bg-red-50 border border-red-200 rounded-lg px-3 py-2">
            {audioError}
          </p>
        )}

        {!canPlay && (
          <p className="text-xs text-zinc-500">
            Paste a direct audio URL or upload a file above to play audio and stamp timestamps live. You can also type timestamps manually (e.g. <code className="px-1 bg-zinc-100 rounded">4.2</code> or <code className="px-1 bg-zinc-100 rounded">0:12.5</code>) in any box below.
          </p>
        )}
      </div>

      {/* Word-by-Word Timestamp Workbench */}
      {flatTokens.length === 0 ? (
        <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center text-sm text-zinc-500">
          Add and align your {targetLangName} text in Step 2 first, then return here to link audio timestamps to each segment.
        </div>
      ) : (
        <div className="space-y-4">
          {paragraphs.map((para, pIdx) => (
            <div
              key={para.id}
              className="bg-white border border-zinc-200 rounded-xl p-5 space-y-3"
            >
              <div className="text-xs font-mono text-zinc-500 pb-2 border-b border-zinc-100">
                Paragraph {pIdx + 1}
              </div>

              <div className="flex flex-wrap gap-2">
                {para.tokens.map((tok) => {
                  const ts = getTokenTimestamp(tok, activeSpeed);
                  const isActive = activeTokenId === tok.id;
                  const isNext = effectiveNextTokenId === tok.id;
                  const inputVal =
                    editingStampText[tok.id] !== undefined
                      ? editingStampText[tok.id]
                      : ts !== undefined
                        ? formatTimestamp(ts, true)
                        : '';

                  return (
                    <div
                      key={tok.id}
                      className={`p-2 rounded-lg border min-w-34.5 max-w-57.5 space-y-1.5 transition-colors ${
                        isActive
                          ? 'bg-blue-50 border-blue-400 ring-1 ring-blue-300'
                          : isNext && stampMode
                            ? 'bg-amber-50/60 border-amber-300'
                            : ts !== undefined
                              ? 'bg-emerald-50/30 border-emerald-200/80'
                              : 'bg-zinc-50/70 border-zinc-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setNextTokenId(tok.id);
                          if (ts !== undefined && canPlay) {
                            handleSeek(ts);
                          }
                        }}
                        className="w-full text-left"
                        title={
                          ts !== undefined
                            ? `Jump audio to ${formatTimestamp(ts, true)}`
                            : 'Select as next word to stamp'
                        }
                      >
                        <div className="font-serif text-sm font-medium text-zinc-900 truncate">
                          {tok.fr}
                        </div>
                        {tok.en && (
                          <div className="text-[11px] text-zinc-500 truncate">
                            {tok.en}
                          </div>
                        )}
                      </button>

                      <div className="flex items-center gap-1">
                        <input
                          type="text"
                          value={inputVal}
                          placeholder="0:00.0"
                          onChange={(e) => {
                            const val = e.target.value;
                            setEditingStampText((prev) => ({ ...prev, [tok.id]: val }));
                          }}
                          onBlur={(e) => {
                            const parsed = parseTimestamp(e.target.value);
                            if (e.target.value.trim() === '') {
                              setTokenTimestamp(tok.id, undefined);
                            } else if (parsed !== undefined) {
                              setTokenTimestamp(tok.id, parsed);
                            }
                            setEditingStampText((prev) => {
                              const next = { ...prev };
                              delete next[tok.id];
                              return next;
                            });
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              (e.currentTarget as HTMLInputElement).blur();
                            }
                          }}
                          aria-label={`Audio timestamp for ${tok.fr}`}
                          className="w-16 px-1.5 py-1 text-[11px] font-mono text-zinc-900 placeholder:text-zinc-500 bg-white border border-zinc-300 rounded focus:outline-none focus:border-blue-600"
                        />

                        <button
                          type="button"
                          disabled={!canPlay}
                          onClick={() => stampTokenNow(tok.id, true)}
                          title={`Stamp current time (${formatTimestamp(currentTime, true)})`}
                          className="p-1 text-blue-700 hover:bg-blue-100 rounded disabled:opacity-35"
                        >
                          <Timer className="w-3.5 h-3.5" />
                        </button>

                        {ts !== undefined && (
                          <button
                            type="button"
                            onClick={() => {
                              setTokenTimestamp(tok.id, undefined);
                              setEditingStampText((prev) => {
                                const next = { ...prev };
                                delete next[tok.id];
                                return next;
                              });
                            }}
                            title="Clear timestamp"
                            className="p-1 text-zinc-400 hover:text-red-600 rounded"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        )}

                        {ts !== undefined && (
                          <CheckCircle2 className="w-3 h-3 text-emerald-600 shrink-0 ml-auto" />
                        )}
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
  );
};
