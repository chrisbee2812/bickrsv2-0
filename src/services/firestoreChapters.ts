import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import {
  QUIZ_GROUPS,
  type AlignedParagraph,
  type BookAct,
  type BookData,
  type BookIntroSection,
  type CefrLevel,
  type Chapter,
  type ChapterAudio,
  type ChapterAudioTrack,
  type ChapterExercises,
  type ChapterProgress,
  type ContentBlock,
  type CustomQuizBlock,
  type ExerciseSectionKey,
  type QuizGroup,
  type SectionTitleOverride,
  type SiteInfoPage,
  type TableRow,
} from '../types';
import { DEFAULT_COURSE_ID } from '../config/languages';

function sanitizeCourseId(courseId?: string): string {
  if (typeof courseId === 'string' && /^[a-z]{2}-[a-z]{2}$/.test(courseId.trim())) {
    return courseId.trim();
  }
  return DEFAULT_COURSE_ID;
}

function sanitizeAudioTrack(track?: ChapterAudioTrack): ChapterAudioTrack | undefined {
  if (!track || typeof track.url !== 'string') return undefined;
  const url = track.url.trim().slice(0, 2000);
  if (!url) return undefined;
  const cleaned: ChapterAudioTrack = { url };
  if (typeof track.fileName === 'string' && track.fileName.trim()) {
    cleaned.fileName = track.fileName.trim().slice(0, 160);
  }
  if (typeof track.label === 'string' && track.label.trim()) {
    cleaned.label = track.label.trim().slice(0, 60);
  }
  if (typeof track.duration === 'number' && Number.isFinite(track.duration) && track.duration >= 0) {
    cleaned.duration = Math.round(track.duration * 100) / 100;
  }
  return cleaned;
}

function sanitizeAudio(audio?: ChapterAudio): ChapterAudio | undefined {
  if (!audio || typeof audio !== 'object') return undefined;
  const slow = sanitizeAudioTrack(audio.slow);
  const natural = sanitizeAudioTrack(audio.natural);
  if (!slow && !natural) return undefined;
  const result: ChapterAudio = {};
  if (slow) result.slow = slow;
  if (natural) result.natural = natural;
  return result;
}

function sanitizeParagraphs(paragraphs: AlignedParagraph[] | undefined): AlignedParagraph[] {
  if (!Array.isArray(paragraphs)) return [];
  return paragraphs.slice(0, 200).map((para) => ({
    id: String(para.id || ''),
    tokens: Array.isArray(para.tokens)
      ? para.tokens.map((t) => {
          const cleanToken: AlignedParagraph['tokens'][number] = {
            id: String(t.id || ''),
            fr: String(t.fr ?? ''),
            en: String(t.en ?? ''),
          };
          if (typeof t.audioSlow === 'number' && Number.isFinite(t.audioSlow) && t.audioSlow >= 0) {
            cleanToken.audioSlow = Math.round(t.audioSlow * 100) / 100;
          }
          if (
            typeof t.audioNatural === 'number' &&
            Number.isFinite(t.audioNatural) &&
            t.audioNatural >= 0
          ) {
            cleanToken.audioNatural = Math.round(t.audioNatural * 100) / 100;
          }
          return cleanToken;
        })
      : [],
  }));
}

function normalizeTableRow(row: unknown): TableRow {
  if (Array.isArray(row)) {
    return { cells: row.map((cell) => String(cell ?? '')) };
  }
  if (row && typeof row === 'object' && Array.isArray((row as { cells?: unknown }).cells)) {
    return { cells: (row as { cells: unknown[] }).cells.map((cell) => String(cell ?? '')) };
  }
  return { cells: [] };
}

function normalizeContentBlocks(blocks: ContentBlock[] | undefined): ContentBlock[] {
  if (!Array.isArray(blocks)) return [];
  return blocks.map((block) => {
    if (block.type === 'table') {
      const headers = Array.isArray(block.headers) ? block.headers.map((h) => String(h ?? '')) : [];
      const rows = Array.isArray(block.rows) ? block.rows.map(normalizeTableRow) : [];
      return {
        id: block.id,
        type: 'table',
        hasHeader: Boolean(block.hasHeader),
        headers,
        rows,
      };
    }
    if (block.type === 'list') {
      return {
        id: block.id,
        type: 'list',
        ordered: Boolean(block.ordered),
        items: Array.isArray(block.items) ? block.items.map((it) => String(it ?? '')) : [],
      };
    }
    if (block.type === 'interlinear') {
      return {
        id: block.id,
        type: 'interlinear',
        ...(block.caption ? { caption: String(block.caption) } : {}),
        tokens: Array.isArray(block.tokens)
          ? block.tokens.map((t) => ({
              id: t.id,
              fr: String(t.fr ?? ''),
              en: String(t.en ?? ''),
            }))
          : [],
      };
    }
    if (block.type === 'subheading') {
      return {
        id: block.id,
        type: 'subheading',
        text: String(block.text ?? ''),
      };
    }
    return {
      id: block.id,
      type: 'paragraph',
      text: String(block.text ?? ''),
    };
  });
}

function normalizeIntroSections(sections: BookIntroSection[] | undefined): BookIntroSection[] {
  if (!Array.isArray(sections)) return [];
  return sections.slice(0, 40).map((sec) => ({
    id: sec.id,
    title: String(sec.title ?? '').slice(0, 200),
    ...(typeof sec.subheading === 'string' && sec.subheading.trim().length > 0
      ? { subheading: sec.subheading.slice(0, 250) }
      : {}),
    enabled: Boolean(sec.enabled),
    blocks: normalizeContentBlocks(sec.blocks),
  }));
}

const VALID_LEVELS: readonly CefrLevel[] = ['A1', 'A2', 'B1', 'B2', 'C1', 'C2'];

function sanitizeBookKey(bookKey: string): string {
  const cleaned = bookKey.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64);
  return cleaned || 'book_default';
}

function sanitizeOptionalId(val?: string): string | undefined {
  if (typeof val !== 'string') return undefined;
  const cleaned = val.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128);
  return cleaned || undefined;
}

function normalizeActs(acts: BookAct[] | undefined): BookAct[] {
  if (!Array.isArray(acts)) return [];
  return acts
    .filter((a) => a && typeof a === 'object' && typeof a.id === 'string' && a.id.trim().length > 0)
    .slice(0, 50)
    .map((a, idx) => {
      const cleanId = a.id.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 128) || `act_${idx + 1}`;
      const num =
        typeof a.number === 'number' && Number.isFinite(a.number) && a.number >= 1
          ? Math.min(999, Math.floor(a.number))
          : idx + 1;
      const cleanTitle = String(a.title ?? '').trim().slice(0, 160) || `Act ${num}`;
      const cleanSub = typeof a.subtitle === 'string' ? a.subtitle.trim().slice(0, 250) : '';
      return {
        id: cleanId,
        number: num,
        title: cleanTitle,
        ...(cleanSub ? { subtitle: cleanSub } : {}),
      };
    });
}

function normalizeExercises(exercises: ChapterExercises): ChapterExercises {
  return {
    ...exercises,
    comprehensionChooseForm: Array.isArray(exercises.comprehensionChooseForm)
      ? exercises.comprehensionChooseForm.map((item) => ({
          id: item.id,
          sentenceWithBlank: String(item.sentenceWithBlank ?? ''),
          options:
            Array.isArray(item.options) && item.options.length >= 2
              ? [String(item.options[0] ?? ''), String(item.options[1] ?? '')]
              : Array.isArray(item.options) && item.options.length === 1
                ? [String(item.options[0] ?? ''), '']
                : ['', ''],
          correctOption: String(item.correctOption ?? ''),
          ...(item.explanation ? { explanation: String(item.explanation) } : {}),
        }))
      : [],
    completez: {
      allowWordReuse: Boolean(exercises.completez?.allowWordReuse),
      wordBank: Array.isArray(exercises.completez?.wordBank)
        ? exercises.completez.wordBank.map((w) => String(w ?? ''))
        : [],
      items: Array.isArray(exercises.completez?.items)
        ? exercises.completez.items.map((item) => ({
            id: item.id,
            sentenceWithBlank: String(item.sentenceWithBlank ?? ''),
            answer: String(item.answer ?? ''),
            ...(Array.isArray(item.answers)
              ? { answers: item.answers.map((a) => String(a ?? '')) }
              : {}),
          }))
        : [],
    },
    usefulExpressions: (exercises.usefulExpressions || []).map((item) => ({
      id: item.id,
      french: String(item.french ?? ''),
      english: String(item.english ?? ''),
      ...(item.note ? { note: String(item.note) } : {}),
      ...(item.example ? { example: String(item.example) } : {}),
      ...(item.exampleTranslation ? { exampleTranslation: String(item.exampleTranslation) } : {}),
    })),
    grammarLesson: (exercises.grammarLesson || []).map((topic) => ({
      id: topic.id,
      title: String(topic.title ?? ''),
      explanation: String(topic.explanation ?? ''),
      ...(Array.isArray(topic.blocks)
        ? { blocks: normalizeContentBlocks(topic.blocks) }
        : {}),
      conjugationHeaders: Array.isArray(topic.conjugationHeaders)
        ? topic.conjugationHeaders.map((h) => String(h ?? ''))
        : [],
      conjugationRows: Array.isArray(topic.conjugationRows)
        ? topic.conjugationRows.map(normalizeTableRow)
        : [],
      examples: Array.isArray(topic.examples)
        ? topic.examples.map((ex) => ({
            id: ex.id,
            fr: String(ex.fr ?? ''),
            en: String(ex.en ?? ''),
          }))
        : [],
    })),
    grammarExercises: (exercises.grammarExercises || []).map((item) => ({
      id: item.id,
      ...(item.style ? { style: item.style } : {}),
      sentenceWithBlank: String(item.sentenceWithBlank ?? ''),
      answer: String(item.answer ?? ''),
      ...(Array.isArray(item.answers)
        ? { answers: item.answers.map((a) => String(a ?? '')) }
        : {}),
      ...(Array.isArray(item.acceptedAlternatives)
        ? {
            acceptedAlternatives: item.acceptedAlternatives
              .map((a) => String(a ?? '').trim())
              .filter(Boolean),
          }
        : {}),
      ...(Array.isArray(item.options)
        ? { options: item.options.map((o) => String(o ?? '')) }
        : {}),
      ...(item.hint ? { hint: String(item.hint) } : {}),
      ...(item.explanation ? { explanation: String(item.explanation) } : {}),
      ...(item.grammarTopic ? { grammarTopic: String(item.grammarTopic) } : {}),
      ...(item.difficulty ? { difficulty: item.difficulty } : {}),
    })),
    written: (exercises.written || []).map((item) => ({
      id: item.id,
      ...(item.title ? { title: String(item.title) } : {}),
      prompt: String(item.prompt ?? ''),
      ...(Array.isArray(item.consignes)
        ? { consignes: item.consignes.map((c) => String(c ?? '').trim()).filter(Boolean) }
        : {}),
      ...(item.guidance ? { guidance: String(item.guidance) } : {}),
      ...(typeof item.minWords === 'number' ? { minWords: item.minWords } : {}),
      ...(typeof item.maxWords === 'number' ? { maxWords: item.maxWords } : {}),
      ...(item.modelResponse ? { modelResponse: String(item.modelResponse) } : {}),
    })),
    reviewPrevious: Array.isArray(exercises.reviewPrevious)
      ? exercises.reviewPrevious.map((item) => ({
          id: item.id,
          ...(typeof item.sourceChapterNumber === 'number'
            ? { sourceChapterNumber: item.sourceChapterNumber }
            : {}),
          ...(item.topic ? { topic: String(item.topic) } : {}),
          style: item.style === 'multipleChoice' ? 'multipleChoice' : 'fillBlank',
          question: String(item.question ?? ''),
          ...(Array.isArray(item.options)
            ? { options: item.options.map((o) => String(o ?? '')) }
            : {}),
          ...(typeof item.correctIndex === 'number'
            ? { correctIndex: item.correctIndex }
            : {}),
          ...(item.answer !== undefined ? { answer: String(item.answer ?? '') } : {}),
          ...(Array.isArray(item.acceptedAlternatives)
            ? {
                acceptedAlternatives: item.acceptedAlternatives
                  .map((a) => String(a ?? '').trim())
                  .filter(Boolean),
              }
            : {}),
          ...(item.hint ? { hint: String(item.hint) } : {}),
          ...(item.explanation ? { explanation: String(item.explanation) } : {}),
        }))
      : [],
    ...(exercises.miniMission
      ? {
          miniMission: {
            title: String(exercises.miniMission.title ?? ''),
            scenario: String(exercises.miniMission.scenario ?? ''),
            task: String(exercises.miniMission.task ?? ''),
            ...(Array.isArray(exercises.miniMission.tips)
              ? { tips: exercises.miniMission.tips.map((t) => String(t ?? '').trim()).filter(Boolean) }
              : {}),
            ...(typeof exercises.miniMission.minWords === 'number'
              ? { minWords: exercises.miniMission.minWords }
              : {}),
            ...(typeof exercises.miniMission.maxWords === 'number'
              ? { maxWords: exercises.miniMission.maxWords }
              : {}),
            ...(exercises.miniMission.exampleResponse
              ? { exampleResponse: String(exercises.miniMission.exampleResponse) }
              : {}),
          },
        }
      : {}),
    afterArticle: exercises.afterArticle
      ? {
          title: String(exercises.afterArticle.title ?? ''),
          blocks: normalizeContentBlocks(exercises.afterArticle.blocks),
        }
      : { title: '', blocks: [] },
    ...(exercises.sectionPlacements && typeof exercises.sectionPlacements === 'object'
      ? {
          sectionPlacements: Object.fromEntries(
            Object.entries(exercises.sectionPlacements).filter(
              ([, val]) =>
                typeof val === 'string' &&
                (QUIZ_GROUPS as readonly string[]).includes(val),
            ),
          ) as Partial<Record<ExerciseSectionKey, QuizGroup>>,
        }
      : {}),
    ...(exercises.sectionIntros && typeof exercises.sectionIntros === 'object'
      ? {
          sectionIntros: Object.fromEntries(
            Object.entries(exercises.sectionIntros)
              .filter(([, val]) => typeof val === 'string' && val.trim().length > 0)
              .map(([k, val]) => [k, String(val).slice(0, 4000)]),
          ) as Partial<Record<ExerciseSectionKey, string>>,
        }
      : {}),
    ...(exercises.sectionTitles && typeof exercises.sectionTitles === 'object'
      ? {
          sectionTitles: Object.fromEntries(
            Object.entries(exercises.sectionTitles)
              .filter(([, val]) => val && typeof val === 'object')
              .map(([k, val]) => {
                const entry = val as SectionTitleOverride;
                const cleaned: SectionTitleOverride = {};
                if (typeof entry.frenchTitle === 'string' && entry.frenchTitle.trim()) {
                  cleaned.frenchTitle = entry.frenchTitle.trim().slice(0, 200);
                }
                if (typeof entry.englishSubtitle === 'string' && entry.englishSubtitle.trim()) {
                  cleaned.englishSubtitle = entry.englishSubtitle.trim().slice(0, 300);
                }
                return [k, cleaned];
              })
              .filter(([, val]) => Object.keys(val as object).length > 0),
          ) as Partial<Record<ExerciseSectionKey, SectionTitleOverride>>,
        }
      : {}),
    ...(Array.isArray(exercises.customBlocks)
      ? {
          customBlocks: exercises.customBlocks
            .filter(
              (b): b is CustomQuizBlock =>
                Boolean(b && typeof b === 'object' && typeof b.id === 'string' && typeof b.type === 'string'),
            )
            .slice(0, 40)
            .map((b) => ({
              id: b.id,
              category: (QUIZ_GROUPS as readonly string[]).includes(b.category)
                ? b.category
                : 'Compréhension de lecture',
              type: b.type,
              enabled: Boolean(b.enabled),
              ...(typeof b.frenchTitle === 'string' && b.frenchTitle.trim()
                ? { frenchTitle: b.frenchTitle.slice(0, 200) }
                : {}),
              ...(typeof b.englishSubtitle === 'string' && b.englishSubtitle.trim()
                ? { englishSubtitle: b.englishSubtitle.slice(0, 300) }
                : {}),
              ...(typeof b.introText === 'string' && b.introText.trim()
                ? { introText: b.introText.slice(0, 4000) }
                : {}),
              data: b.data ?? [],
            })),
        }
      : {}),
  };
}

export const AUTHOR_EMAIL = 'chrisb2812@gmail.com';

export function isAuthorUser(user: User | null): boolean {
  return Boolean(
    user &&
      user.emailVerified &&
      user.email?.toLowerCase() === AUTHOR_EMAIL,
  );
}

export async function ensureUserProfile(user: User): Promise<void> {
  const path = `users/${user.uid}`;
  const ref = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        uid: user.uid,
        displayName: (user.displayName || 'French Learner').slice(0, 120),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchPublishedChapters(): Promise<Chapter[]> {
  const path = 'chapters';
  try {
    const q = query(
      collection(db, 'chapters'),
      where('isPublished', '==', true),
      limit(250),
    );
    const snapshot = await getDocs(q);
    return snapshot.docs
      .map((d) => {
        const raw = d.data() as Omit<Chapter, 'id'>;
        return {
          ...raw,
          id: d.id,
          exercises: normalizeExercises(raw.exercises),
        };
      })
      .sort((a, b) => a.chapterNumber - b.chapterNumber);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchPublishedBooksData(): Promise<Record<string, BookData>> {
  const path = 'books';
  try {
    const q = query(
      collection(db, 'books'),
      where('isPublished', '==', true),
      limit(60),
    );
    const snapshot = await getDocs(q);
    const result: Record<string, BookData> = {};
    snapshot.docs.forEach((d) => {
      const data = d.data() as Partial<BookData>;
      const key = typeof data.bookKey === 'string' && data.bookKey ? data.bookKey : d.id;
      result[key] = {
        bookKey: key,
        title: typeof data.title === 'string' ? data.title : '',
        ...(typeof data.subtitle === 'string' && data.subtitle.trim()
          ? { subtitle: data.subtitle.trim() }
          : {}),
        ...(data.courseId ? { courseId: data.courseId } : {}),
        ...(data.level && VALID_LEVELS.includes(data.level) ? { level: data.level } : {}),
        ...(typeof data.order === 'number' && Number.isFinite(data.order)
          ? { order: Math.max(0, Math.min(9999, Math.floor(data.order))) }
          : {}),
        acts: normalizeActs(data.acts),
        introSections: normalizeIntroSections(data.introSections),
        appendixSections: normalizeIntroSections(data.appendixSections),
      };
    });
    return result;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

/**
 * Migrates any existing books or chapters saved in the author's legacy
 * users/{uid}/books and users/{uid}/chapters collections into top-level
 * published /books and /chapters so nothing is lost and readers can view them read-only.
 */
export async function syncLegacyAuthorContent(userId: string): Promise<void> {
  try {
    const [legacyBooksSnap, legacyChaptersSnap, publishedBooksSnap, publishedChaptersSnap] =
      await Promise.all([
        getDocs(query(collection(db, 'users', userId, 'books'), where('ownerId', '==', userId), limit(24))),
        getDocs(query(collection(db, 'users', userId, 'chapters'), where('ownerId', '==', userId), limit(100))),
        getDocs(query(collection(db, 'books'), where('isPublished', '==', true), limit(24))),
        getDocs(query(collection(db, 'chapters'), where('isPublished', '==', true), limit(100))),
      ]);

    const publishedBookIds = new Set(publishedBooksSnap.docs.map((d) => d.id));
    const publishedChapterIds = new Set(publishedChaptersSnap.docs.map((d) => d.id));

    for (const legacyBook of legacyBooksSnap.docs) {
      if (!publishedBookIds.has(legacyBook.id)) {
        const data = legacyBook.data() as {
          bookKey?: string;
          title?: string;
          introSections?: BookIntroSection[];
          appendixSections?: BookIntroSection[];
        };
        const bookKey = data.bookKey || legacyBook.id;
        await setDoc(doc(db, 'books', bookKey), {
          ownerId: userId,
          bookKey,
          title: typeof data.title === 'string' ? data.title.slice(0, 200) : '',
          introSections: normalizeIntroSections(data.introSections),
          appendixSections: normalizeIntroSections(data.appendixSections),
          isPublished: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const legacyCh of legacyChaptersSnap.docs) {
      if (!publishedChapterIds.has(legacyCh.id)) {
        const raw = legacyCh.data() as Omit<Chapter, 'id'>;
        const payload = sanitizeChapterPayload(userId, { ...raw, id: legacyCh.id });
        await setDoc(doc(db, 'chapters', legacyCh.id), {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
  } catch {
    // Non-fatal if legacy collections are empty or offline; main fetch handles errors
  }
}

function sanitizeChapterPayload(userId: string, chapter: Chapter) {
  const cleanAudio = sanitizeAudio(chapter.audio);
  const accessTier =
    chapter.accessTier === 'free' || chapter.accessTier === 'paid'
      ? chapter.accessTier
      : undefined;
  const cleanBookKey = chapter.bookKey ? sanitizeBookKey(chapter.bookKey) : undefined;
  const cleanActId = sanitizeOptionalId(chapter.actId);
  const cleanPart = chapter.part === 2 ? 2 : 1;
  return {
    ownerId: userId,
    courseId: sanitizeCourseId(chapter.courseId),
    ...(cleanBookKey ? { bookKey: cleanBookKey } : {}),
    ...(cleanActId ? { actId: cleanActId } : {}),
    title: chapter.title.trim().slice(0, 200),
    subtitle: (chapter.subtitle || '').trim().slice(0, 300),
    level: chapter.level,
    part: cleanPart as 1 | 2,
    chapterNumber: Math.max(1, Math.min(999, Math.floor(chapter.chapterNumber || 1))),
    frenchRawText: (chapter.frenchRawText || '').slice(0, 50000),
    englishRawText: (chapter.englishRawText || '').slice(0, 50000),
    paragraphs: sanitizeParagraphs(chapter.paragraphs),
    enabledSections: chapter.enabledSections,
    exercises: normalizeExercises(chapter.exercises),
    ...(cleanAudio ? { audio: cleanAudio } : {}),
    ...(accessTier ? { accessTier } : {}),
    isPublished: true,
  };
}

export async function saveUserChapter(
  userId: string,
  chapter: Chapter,
  isNew: boolean,
): Promise<Chapter> {
  const path = `chapters/${chapter.id}`;
  const ref = doc(db, 'chapters', chapter.id);
  const payload = sanitizeChapterPayload(userId, chapter);

  try {
    if (isNew) {
      await setDoc(ref, {
        ...payload,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const existing = await getDoc(ref);
      if (!existing.exists()) {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, {
          courseId: payload.courseId,
          bookKey: payload.bookKey ?? deleteField(),
          actId: payload.actId ?? deleteField(),
          title: payload.title,
          subtitle: payload.subtitle,
          level: payload.level,
          part: payload.part,
          chapterNumber: payload.chapterNumber,
          frenchRawText: payload.frenchRawText,
          englishRawText: payload.englishRawText,
          paragraphs: payload.paragraphs,
          enabledSections: payload.enabledSections,
          exercises: payload.exercises,
          audio: payload.audio || {},
          accessTier: payload.accessTier ?? deleteField(),
          isPublished: true,
          updatedAt: serverTimestamp(),
        });
      }
    }
    return {
      ...chapter,
      ...payload,
      bookKey: payload.bookKey,
      actId: payload.actId,
      audio: payload.audio,
    };
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteUserChapter(_userId: string, chapterId: string): Promise<void> {
  const path = `chapters/${chapterId}`;
  try {
    await deleteDoc(doc(db, 'chapters', chapterId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchChapterProgress(
  userId: string,
  chapterId: string,
): Promise<ChapterProgress | null> {
  const path = `users/${userId}/progress/${chapterId}`;
  try {
    const snap = await getDoc(doc(db, 'users', userId, 'progress', chapterId));
    if (!snap.exists()) return null;
    return snap.data() as ChapterProgress;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveChapterProgress(
  userId: string,
  chapterId: string,
  responses: ChapterProgress['responses'],
  completedSections: ExerciseSectionKey[],
): Promise<void> {
  const path = `users/${userId}/progress/${chapterId}`;
  const ref = doc(db, 'users', userId, 'progress', chapterId);
  const boundedCompleted = completedSections.slice(0, 20);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: userId,
        chapterId,
        responses,
        completedSections: boundedCompleted,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        responses,
        completedSections: boundedCompleted,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBookTitle(
  userId: string,
  bookKey: string,
  title: string,
  courseId: string = DEFAULT_COURSE_ID,
): Promise<string> {
  const path = `books/${bookKey}`;
  const ref = doc(db, 'books', bookKey);
  const clampedTitle = title.trim().slice(0, 200);
  const cleanCourseId = sanitizeCourseId(courseId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: userId,
        bookKey,
        courseId: cleanCourseId,
        title: clampedTitle,
        introSections: [],
        appendixSections: [],
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        courseId: cleanCourseId,
        title: clampedTitle,
        isPublished: true,
        updatedAt: serverTimestamp(),
      });
    }
    return clampedTitle;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBookIntroSections(
  userId: string,
  bookKey: string,
  fallbackTitle: string,
  introSections: BookIntroSection[],
  courseId: string = DEFAULT_COURSE_ID,
): Promise<BookIntroSection[]> {
  const path = `books/${bookKey}`;
  const ref = doc(db, 'books', bookKey);
  const normalizedSections = normalizeIntroSections(introSections);
  const cleanCourseId = sanitizeCourseId(courseId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: userId,
        bookKey,
        courseId: cleanCourseId,
        title: fallbackTitle.trim().slice(0, 200),
        introSections: normalizedSections,
        appendixSections: [],
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        courseId: cleanCourseId,
        introSections: normalizedSections,
        isPublished: true,
        updatedAt: serverTimestamp(),
      });
    }
    return normalizedSections;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBookAppendixSections(
  userId: string,
  bookKey: string,
  fallbackTitle: string,
  appendixSections: BookIntroSection[],
  courseId: string = DEFAULT_COURSE_ID,
): Promise<BookIntroSection[]> {
  const path = `books/${bookKey}`;
  const ref = doc(db, 'books', bookKey);
  const normalizedSections = normalizeIntroSections(appendixSections);
  const cleanCourseId = sanitizeCourseId(courseId);
  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: userId,
        bookKey,
        courseId: cleanCourseId,
        title: fallbackTitle.trim().slice(0, 200),
        introSections: [],
        appendixSections: normalizedSections,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        courseId: cleanCourseId,
        appendixSections: normalizedSections,
        isPublished: true,
        updatedAt: serverTimestamp(),
      });
    }
    return normalizedSections;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveBookMetadata(
  userId: string,
  book: {
    bookKey: string;
    courseId?: string;
    title: string;
    subtitle?: string;
    level?: CefrLevel;
    order?: number;
    acts?: BookAct[];
    introSections?: BookIntroSection[];
    appendixSections?: BookIntroSection[];
  },
): Promise<BookData> {
  const cleanKey = sanitizeBookKey(book.bookKey);
  const path = `books/${cleanKey}`;
  const ref = doc(db, 'books', cleanKey);
  const cleanCourseId = sanitizeCourseId(book.courseId);
  const cleanTitle = book.title.trim().slice(0, 200);
  const cleanSubtitle = (book.subtitle || '').trim().slice(0, 300);
  const cleanLevel = book.level && VALID_LEVELS.includes(book.level) ? book.level : 'B1';
  const cleanOrder =
    typeof book.order === 'number' && Number.isFinite(book.order)
      ? Math.max(0, Math.min(9999, Math.floor(book.order)))
      : 100;
  const cleanActs = normalizeActs(book.acts);
  const cleanIntro = normalizeIntroSections(book.introSections);
  const cleanAppendix = normalizeIntroSections(book.appendixSections);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: userId,
        bookKey: cleanKey,
        courseId: cleanCourseId,
        title: cleanTitle,
        ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
        level: cleanLevel,
        order: cleanOrder,
        acts: cleanActs,
        introSections: cleanIntro,
        appendixSections: cleanAppendix,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        courseId: cleanCourseId,
        title: cleanTitle,
        subtitle: cleanSubtitle ? cleanSubtitle : deleteField(),
        level: cleanLevel,
        order: cleanOrder,
        acts: cleanActs,
        isPublished: true,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      bookKey: cleanKey,
      courseId: cleanCourseId,
      title: cleanTitle,
      ...(cleanSubtitle ? { subtitle: cleanSubtitle } : {}),
      level: cleanLevel,
      order: cleanOrder,
      acts: cleanActs,
      introSections: existing.exists()
        ? normalizeIntroSections((existing.data() as Partial<BookData>).introSections)
        : cleanIntro,
      appendixSections: existing.exists()
        ? normalizeIntroSections((existing.data() as Partial<BookData>).appendixSections)
        : cleanAppendix,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteBookMetadata(bookKey: string): Promise<void> {
  const cleanKey = sanitizeBookKey(bookKey);
  const path = `books/${cleanKey}`;
  try {
    await deleteDoc(doc(db, 'books', cleanKey));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function fetchPublishedSiteInfoPages(): Promise<Record<string, SiteInfoPage>> {
  const path = 'siteInfo';
  try {
    const q = query(
      collection(db, 'siteInfo'),
      where('isPublished', '==', true),
      limit(20),
    );
    const snapshot = await getDocs(q);
    const result: Record<string, SiteInfoPage> = {};
    snapshot.docs.forEach((d) => {
      const data = d.data() as {
        locale?: string;
        title?: string;
        subtitle?: string;
        sections?: BookIntroSection[];
        isPublished?: boolean;
      };
      const loc = typeof data.locale === 'string' && data.locale ? data.locale : d.id;
      result[loc] = {
        locale: loc,
        title: typeof data.title === 'string' ? data.title : '',
        subtitle: typeof data.subtitle === 'string' ? data.subtitle : '',
        sections: normalizeIntroSections(data.sections),
        isPublished: Boolean(data.isPublished),
      };
    });
    return result;
  } catch {
    // Gracefully fall back to built-in default guide if siteInfo isn't created yet
    return {};
  }
}

export async function saveSiteInfoPage(
  userId: string,
  locale: string,
  data: {
    title: string;
    subtitle: string;
    sections: BookIntroSection[];
  },
): Promise<SiteInfoPage> {
  const cleanLocale = /^[a-z]{2}(-[a-zA-Z]{2})?$/.test(locale.trim())
    ? locale.trim().toLowerCase()
    : 'en';
  const path = `siteInfo/${cleanLocale}`;
  const ref = doc(db, 'siteInfo', cleanLocale);
  const title = data.title.trim().slice(0, 200);
  const subtitle = data.subtitle.trim().slice(0, 300);
  const sections = normalizeIntroSections(data.sections);

  try {
    const existing = await getDoc(ref);
    if (!existing.exists()) {
      await setDoc(ref, {
        ownerId: userId,
        locale: cleanLocale,
        title,
        subtitle,
        sections,
        isPublished: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        title,
        subtitle,
        sections,
        isPublished: true,
        updatedAt: serverTimestamp(),
      });
    }
    return {
      locale: cleanLocale,
      title,
      subtitle,
      sections,
      isPublished: true,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

