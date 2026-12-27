import type {
  AlignedParagraph,
  AlignedToken,
  AudioTrackSpeed,
  ChapterAudio,
} from '../types';

export function getTrackTimestampKey(
  speed: AudioTrackSpeed,
): 'audioSlow' | 'audioNatural' {
  return speed === 'slow' ? 'audioSlow' : 'audioNatural';
}

export function getTokenTimestamp(
  token: AlignedToken,
  speed: AudioTrackSpeed,
): number | undefined {
  const key = getTrackTimestampKey(speed);
  const val = token[key];
  return typeof val === 'number' && Number.isFinite(val) && val >= 0
    ? val
    : undefined;
}

/**
 * Normalizes common share links (e.g. Dropbox `?dl=0` -> `?raw=1`)
 * into playable direct audio URLs.
 */
export function normalizeAudioUrl(rawUrl: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return '';

  try {
    const parsed = new URL(trimmed);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('dropbox.com')) {
      parsed.searchParams.delete('dl');
      parsed.searchParams.set('raw', '1');
      return parsed.toString();
    }
  } catch {
    return trimmed;
  }

  return trimmed;
}

export function isLikelyGoogleDriveViewerUrl(rawUrl: string): boolean {
  const trimmed = (rawUrl || '').trim().toLowerCase();
  return trimmed.includes('drive.google.com/file/') || trimmed.includes('drive.google.com/open');
}

export function isPlayableAudioUrl(url: string | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (!trimmed) return false;
  return (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('blob:') ||
    trimmed.startsWith('/')
  );
}

export function formatTimestamp(seconds: number | undefined, showTenths = true): string {
  if (typeof seconds !== 'number' || !Number.isFinite(seconds) || seconds < 0) {
    return showTenths ? '0:00.0' : '0:00';
  }
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  const tenths = Math.floor((seconds - Math.floor(seconds)) * 10);
  const secStr = String(secs).padStart(2, '0');
  return showTenths ? `${mins}:${secStr}.${tenths}` : `${mins}:${secStr}`;
}

export function parseTimestamp(input: string): number | undefined {
  const trimmed = input.trim();
  if (!trimmed) return undefined;

  if (trimmed.includes(':')) {
    const parts = trimmed.split(':').map((p) => Number(p.trim()));
    if (parts.some((n) => !Number.isFinite(n) || n < 0)) return undefined;
    if (parts.length === 2) {
      const total = parts[0] * 60 + parts[1];
      return Math.round(total * 100) / 100;
    }
    if (parts.length === 3) {
      const total = parts[0] * 3600 + parts[1] * 60 + parts[2];
      return Math.round(total * 100) / 100;
    }
    return undefined;
  }

  const num = Number(trimmed);
  if (!Number.isFinite(num) || num < 0) return undefined;
  return Math.round(num * 100) / 100;
}

/**
 * Returns the ID of the word/phrase token whose start timestamp is the latest
 * timestamp <= currentTime (+ small tolerance).
 */
export function findActiveTokenId(
  paragraphs: AlignedParagraph[],
  currentTime: number,
  speed: AudioTrackSpeed,
): string | null {
  if (!Number.isFinite(currentTime) || currentTime < 0) return null;

  const tolerance = 0.06;
  let activeId: string | null = null;
  let bestTime = -1;

  for (const para of paragraphs) {
    for (const token of para.tokens) {
      const t = getTokenTimestamp(token, speed);
      if (t !== undefined && t <= currentTime + tolerance) {
        if (t >= bestTime) {
          bestTime = t;
          activeId = token.id;
        }
      }
    }
  }

  return activeId;
}

export function countSyncedTokens(
  paragraphs: AlignedParagraph[],
  speed: AudioTrackSpeed,
): number {
  let count = 0;
  for (const para of paragraphs) {
    for (const token of para.tokens) {
      if (getTokenTimestamp(token, speed) !== undefined) {
        count += 1;
      }
    }
  }
  return count;
}

export function getAvailableAudioSpeeds(audio?: ChapterAudio): AudioTrackSpeed[] {
  const speeds: AudioTrackSpeed[] = [];
  if (audio?.slow?.url?.trim()) speeds.push('slow');
  if (audio?.natural?.url?.trim()) speeds.push('natural');
  return speeds;
}
