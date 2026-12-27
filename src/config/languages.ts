export type LanguageCode = 'fr' | 'en' | 'es' | 'de' | 'it' | 'pt';

export interface LanguageCourse {
  id: string;
  targetLang: LanguageCode;
  nativeLang: LanguageCode;
  label: string;
  shortLabel: string;
  brandTitle: string;
  targetName: string;
  targetNativeName: string;
  nativeName: string;
  aiTutorRole: string;
  enabled: boolean;
}

export const DEFAULT_COURSE_ID = 'fr-en';

/**
 * Registry of supported language learning pairs.
 * Currently only French for English speakers (`fr-en`) is active.
 * To unlock another pair in the future, flip `enabled: true` here.
 */
export const LANGUAGE_COURSES: LanguageCourse[] = [
  {
    id: 'fr-en',
    targetLang: 'fr',
    nativeLang: 'en',
    label: 'French (for English speakers)',
    shortLabel: 'FR → EN',
    brandTitle: 'Atelier Français',
    targetName: 'French',
    targetNativeName: 'Français',
    nativeName: 'English',
    aiTutorRole: 'French tutor',
    enabled: true,
  },
  {
    id: 'en-fr',
    targetLang: 'en',
    nativeLang: 'fr',
    label: 'English (for French speakers)',
    shortLabel: 'EN → FR',
    brandTitle: 'English Atelier',
    targetName: 'English',
    targetNativeName: 'English',
    nativeName: 'French',
    aiTutorRole: 'English tutor',
    enabled: false,
  },
  {
    id: 'es-en',
    targetLang: 'es',
    nativeLang: 'en',
    label: 'Spanish (for English speakers)',
    shortLabel: 'ES → EN',
    brandTitle: 'Taller Español',
    targetName: 'Spanish',
    targetNativeName: 'Español',
    nativeName: 'English',
    aiTutorRole: 'Spanish tutor',
    enabled: false,
  },
  {
    id: 'en-es',
    targetLang: 'en',
    nativeLang: 'es',
    label: 'English (for Spanish speakers)',
    shortLabel: 'EN → ES',
    brandTitle: 'English Taller',
    targetName: 'English',
    targetNativeName: 'English',
    nativeName: 'Spanish',
    aiTutorRole: 'English tutor',
    enabled: false,
  },
];

export function getActiveCourses(): LanguageCourse[] {
  return LANGUAGE_COURSES.filter((c) => c.enabled);
}

export function getCourseById(courseId?: string | null): LanguageCourse {
  if (courseId) {
    const found = LANGUAGE_COURSES.find((c) => c.id === courseId);
    if (found) return found;
  }
  return LANGUAGE_COURSES[0];
}

/**
 * Keeps legacy book keys (`A1-1` .. `C2-2`) unchanged for the default `fr-en`
 * course while namespacing future language pairs (e.g. `es-en__A1-1`).
 */
export function getScopedBookKey(
  levelPartKey: string,
  courseId: string = DEFAULT_COURSE_ID,
): string {
  if (!courseId || courseId === DEFAULT_COURSE_ID) {
    return levelPartKey;
  }
  return `${courseId}__${levelPartKey}`;
}

export function getBookCourseId(bookKey: string, explicitCourseId?: string): string {
  if (explicitCourseId) return explicitCourseId;
  const idx = bookKey.indexOf('__');
  if (idx > 0) {
    return bookKey.slice(0, idx);
  }
  return DEFAULT_COURSE_ID;
}
