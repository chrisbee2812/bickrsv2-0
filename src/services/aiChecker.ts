import type { AiFrenchFeedback, CefrLevel } from '../types';

export interface CheckFrenchParams {
  mode: 'reponds' | 'written' | 'mission';
  level: CefrLevel;
  targetLanguage?: string;
  nativeLanguage?: string;
  chapterTitle: string;
  chapterFrenchText: string;
  chapterExpressions?: string[];
  questionOrPrompt: string;
  consignes?: string[];
  sampleOrModelAnswer?: string;
  guidance?: string;
  minWords?: number;
  maxWords?: number;
  studentAnswer: string;
  attemptNumber?: number;
  previousScore?: number;
}

export async function checkFrenchWithAi(
  params: CheckFrenchParams,
): Promise<AiFrenchFeedback> {
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 50000);

  try {
    const response = await fetch('/api/ai/check-french', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(params),
      signal: controller.signal,
    });

    const data = (await response.json().catch(() => ({}))) as
      | (AiFrenchFeedback & { error?: string })
      | { error?: string };

    if (!response.ok) {
      throw new Error(
        (data && 'error' in data && data.error) ||
          'Unable to evaluate your French answer right now.',
      );
    }

    return data as AiFrenchFeedback;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('The AI tutor took too long to respond. Please try again.');
    }
    throw err;
  } finally {
    clearTimeout(timeoutId);
  }
}
