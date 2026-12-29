import type { Chapter } from '../types';

export type AccessTier = 'free' | 'paid';
export type SubscriptionStatus = 'free' | 'active' | 'trialing' | 'past_due' | 'canceled';

/**
 * Global switch for future subscription gating.
 * Keep `false` while books are free/in development so every chapter stays accessible.
 * When billing is integrated later, flip this to `true` and supply real server-verified
 * subscription status from the user's account profile.
 */
export const SUBSCRIPTIONS_ENABLED = false;

/** Default number of opening chapters per book available as free previews once subscriptions turn on. */
export const FREE_CHAPTERS_PER_BOOK = 1;

/**
 * Resolves whether a chapter belongs to the free preview or paid subscriber tier.
 * Authors can override the default per chapter via `chapter.accessTier`.
 */
export function getEffectiveChapterAccess(
  chapter: Pick<Chapter, 'chapterNumber' | 'accessTier'>,
): AccessTier {
  if (chapter.accessTier === 'free' || chapter.accessTier === 'paid') {
    return chapter.accessTier;
  }
  return chapter.chapterNumber <= FREE_CHAPTERS_PER_BOOK ? 'free' : 'paid';
}

export function isPaidSubscription(status?: SubscriptionStatus | null): boolean {
  return status === 'active' || status === 'trialing';
}

export function canUserAccessChapter(
  chapter: Pick<Chapter, 'chapterNumber' | 'accessTier'>,
  options: {
    isAuthor: boolean;
    subscriptionStatus?: SubscriptionStatus | null;
    subscriptionsEnabled?: boolean;
  },
): boolean {
  const gatingActive = options.subscriptionsEnabled ?? SUBSCRIPTIONS_ENABLED;
  if (!gatingActive) return true;
  if (options.isAuthor) return true;
  if (getEffectiveChapterAccess(chapter) === 'free') return true;
  return isPaidSubscription(options.subscriptionStatus);
}
