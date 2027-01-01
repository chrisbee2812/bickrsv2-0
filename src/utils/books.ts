import {
  CEFR_LEVELS,
  LEVEL_PARTS,
  type BookAct,
  type BookData,
  type CefrLevel,
  type Chapter,
} from '../types';
import {
  DEFAULT_COURSE_ID,
  getBookCourseId,
  getScopedBookKey,
} from '../config/languages';
import { uid } from './textAlignment';

const LEGACY_BOOK_KEY_RE = /^([a-z]{2}-[a-z]{2}__)?(A1|A2|B1|B2|C1|C2)-([12])$/;

export function isLegacyBookKey(bookKey: string): boolean {
  return LEGACY_BOOK_KEY_RE.test(bookKey);
}

export function inferBookLevel(bookKey: string, explicit?: CefrLevel): CefrLevel {
  if (explicit && CEFR_LEVELS.includes(explicit)) return explicit;
  const match = bookKey.match(LEGACY_BOOK_KEY_RE);
  if (match && CEFR_LEVELS.includes(match[2] as CefrLevel)) {
    return match[2] as CefrLevel;
  }
  return 'B1';
}

export function getChapterBookKey(
  chapter: Chapter,
  fallbackCourseId: string = DEFAULT_COURSE_ID,
): string {
  if (chapter.bookKey && chapter.bookKey.trim().length > 0) {
    return chapter.bookKey.trim();
  }
  const legacyBase = `${chapter.level}-${chapter.part}`;
  return getScopedBookKey(legacyBase, chapter.courseId || fallbackCourseId);
}

export function getBookDisplayTitle(book: BookData): string {
  if (book.title?.trim()) return book.title.trim();
  const legacy = LEVEL_PARTS.find((lp) => lp.key === book.bookKey);
  if (legacy) return legacy.subtitle;
  return `${inferBookLevel(book.bookKey, book.level)} Book`;
}

export function getActDisplayTitle(act: BookAct): string {
  const cleanTitle = act.title?.trim();
  if (cleanTitle) return cleanTitle;
  return `Act ${act.number}`;
}

export function createAct(number: number, title = '', subtitle = ''): BookAct {
  return {
    id: uid('act'),
    number,
    title: title.trim() || `Act ${number}`,
    ...(subtitle.trim() ? { subtitle: subtitle.trim() } : {}),
  };
}

export function buildActTemplate(count: number): BookAct[] {
  const safeCount = Math.max(0, Math.min(50, Math.floor(count)));
  return Array.from({ length: safeCount }, (_, idx) => createAct(idx + 1));
}

export function buildCourseBookList(
  courseId: string,
  booksData: Record<string, BookData>,
  courseChapters: Chapter[],
): BookData[] {
  const map = new Map<string, BookData>();

  // 1. Add all persisted books belonging to this course
  Object.values(booksData).forEach((book) => {
    const resolvedCourse = getBookCourseId(book.bookKey, book.courseId);
    if (resolvedCourse !== courseId) return;
    map.set(book.bookKey, {
      ...book,
      courseId: resolvedCourse,
      level: inferBookLevel(book.bookKey, book.level),
      acts: Array.isArray(book.acts) ? [...book.acts].sort((a, b) => a.number - b.number) : [],
    });
  });

  // 2. Auto-surface any legacy/orphaned book keys referenced by existing chapters
  courseChapters.forEach((ch) => {
    const key = getChapterBookKey(ch, courseId);
    if (map.has(key)) return;
    const legacyMeta = LEVEL_PARTS.find((lp) => lp.key === `${ch.level}-${ch.part}`);
    map.set(key, {
      bookKey: key,
      courseId,
      title: legacyMeta ? legacyMeta.subtitle : `${ch.level} Book`,
      level: ch.level,
      acts: [],
      introSections: [],
      appendixSections: [],
    });
  });

  return Array.from(map.values()).sort((a, b) => {
    const orderA = typeof a.order === 'number' ? a.order : 1000;
    const orderB = typeof b.order === 'number' ? b.order : 1000;
    if (orderA !== orderB) return orderA - orderB;

    const lvlA = CEFR_LEVELS.indexOf(inferBookLevel(a.bookKey, a.level));
    const lvlB = CEFR_LEVELS.indexOf(inferBookLevel(b.bookKey, b.level));
    if (lvlA !== lvlB) return lvlA - lvlB;

    return getBookDisplayTitle(a).localeCompare(getBookDisplayTitle(b));
  });
}

export function formatCourseLevelRange(books: BookData[]): string {
  if (books.length === 0) return 'Flexible CEFR series';
  const levels = Array.from(
    new Set(books.map((b) => inferBookLevel(b.bookKey, b.level))),
  ).sort((a, b) => CEFR_LEVELS.indexOf(a) - CEFR_LEVELS.indexOf(b));

  const levelLabel =
    levels.length === 1 ? levels[0] : `${levels[0]} – ${levels[levels.length - 1]}`;
  const bookLabel = books.length === 1 ? '1 book' : `${books.length} books`;
  return `${levelLabel} · ${bookLabel}`;
}
