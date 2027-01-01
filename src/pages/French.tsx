import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BookMarked, BookOpen, Check, FileText, GraduationCap, Layers, Pencil, Plus, Sparkles, X } from 'lucide-react';
import { auth, signInWithGoogle, signOutUser, testConnection } from '../firebase';
import {
  EXERCISE_SECTIONS,
  type BookAct,
  type BookData,
  type BookIntroSection,
  type CefrLevel,
  type Chapter,
  type ChapterResponses,
  type ExerciseSectionKey,
  type SiteInfoPage,
} from '../types';
import { createEmptyChapter } from '../utils/textAlignment';
import { buildSampleA1Chapter } from '../data/sampleChapters';
import {
  DEFAULT_COURSE_ID,
  getActiveCourses,
  getCourseById,
} from '../config/languages';
import {
  buildCourseBookList,
  getActDisplayTitle,
  getBookDisplayTitle,
  getChapterBookKey,
  inferBookLevel,
} from '../utils/books';
import {
  DEFAULT_SITE_LOCALE,
  getActiveSiteLocales,
  getSiteCopy,
  type SiteLocale,
} from '../config/i18n';
import {
  deleteBookMetadata,
  deleteUserChapter,
  ensureUserProfile,
  fetchChapterProgress,
  fetchPublishedBooksData,
  fetchPublishedChapters,
  fetchPublishedSiteInfoPages,
  isAuthorUser,
  saveBookAppendixSections,
  saveBookIntroSections,
  saveBookMetadata,
  saveBookTitle,
  saveChapterProgress,
  saveSiteInfoPage,
  saveUserChapter,
  syncLegacyAuthorContent,
} from '../services/firestoreChapters';
import { ErrorBoundary } from '../components/ErrorBoundary';
import { CurriculumSidebar } from '../components/CurriculumSidebar';
import { ChapterReader } from '../components/ChapterReader';
import { ChapterQuiz } from '../components/ChapterQuiz';
import { ChapterEditor } from '../components/ChapterEditor';
import { FrenchAccentBar } from '../components/FrenchAccentBar';
import { BookIntroView } from '../components/BookIntroView';
import { BookEditorModal } from '../components/BookEditorModal';
import { HomePage } from '../components/HomePage';
import { SiteInfoView } from '../components/SiteInfoView';

type WorkspaceMode = 'home' | 'info' | 'library' | 'intro' | 'appendix' | 'reader' | 'quiz' | 'editor';

function WorkbookShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [booksData, setBooksData] = useState<Record<string, BookData>>({});
  const [editingBookTitle, setEditingBookTitle] = useState(false);
  const [bookTitleDraft, setBookTitleDraft] = useState('');
  const [savingBookMeta, setSavingBookMeta] = useState(false);
  const [bookModalState, setBookModalState] = useState<{
    mode: 'create' | 'edit';
    book?: BookData;
  } | null>(null);

  const [siteInfoPages, setSiteInfoPages] = useState<Record<string, SiteInfoPage>>({});
  const [savingSiteInfo, setSavingSiteInfo] = useState(false);
  const [isEditingBookIntro, setIsEditingBookIntro] = useState(false);
  const [isEditingBookAppendix, setIsEditingBookAppendix] = useState(false);
  const [isEditingSiteInfo, setIsEditingSiteInfo] = useState(false);

  const [loadingChapters, setLoadingChapters] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [siteLocale, setSiteLocale] = useState<SiteLocale>(DEFAULT_SITE_LOCALE);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(DEFAULT_COURSE_ID);
  const [selectedBookKey, setSelectedBookKey] = useState<string | null>(null);
  const [selectedChapterId, setSelectedChapterId] = useState<string | null>(null);
  const [mode, setMode] = useState<WorkspaceMode>('home');
  const [showTranslation, setShowTranslation] = useState(true);

  const activeSiteLocales = useMemo(() => getActiveSiteLocales(), []);
  const siteCopy = useMemo(() => getSiteCopy(siteLocale), [siteLocale]);
  const activeCourses = useMemo(() => getActiveCourses(), []);
  const activeCourse = useMemo(
    () => getCourseById(selectedCourseId),
    [selectedCourseId],
  );

  // Editor state
  const [editingChapter, setEditingChapter] = useState<Chapter | null>(null);
  const [isNewChapter, setIsNewChapter] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  // Progress state for active chapter
  const [chapterResponses, setChapterResponses] = useState<ChapterResponses>({});
  const [completedSections, setCompletedSections] = useState<ExerciseSectionKey[]>([]);

  const isAuthor = useMemo(() => isAuthorUser(user), [user]);

  const loadWorkbook = useCallback(async (currentUser: User | null) => {
    setLoadingChapters(true);
    setSyncError(null);
    const attemptLoad = async () => {
      if (currentUser) {
        await ensureUserProfile(currentUser);
        if (isAuthorUser(currentUser)) {
          await syncLegacyAuthorContent(currentUser.uid);
        }
      }
      return Promise.all([
        fetchPublishedChapters(),
        fetchPublishedBooksData(),
        fetchPublishedSiteInfoPages(),
      ]);
    };

    try {
      let result: [Chapter[], Record<string, BookData>, Record<string, SiteInfoPage>];
      try {
        result = await attemptLoad();
      } catch (firstErr) {
        const msg = firstErr instanceof Error ? firstErr.message : String(firstErr);
        if (msg.includes('offline') || msg.includes('unavailable')) {
          await new Promise((r) => setTimeout(r, 1200));
          result = await attemptLoad();
        } else {
          throw firstErr;
        }
      }

      const [list, books, infoPages] = result;
      setChapters(list);
      setBooksData(books);
      setSiteInfoPages(infoPages);

      const defaultCourseBooks = buildCourseBookList(
        DEFAULT_COURSE_ID,
        books,
        list.filter((c) => (c.courseId || DEFAULT_COURSE_ID) === DEFAULT_COURSE_ID),
      );
      const firstBookKey =
        defaultCourseBooks[0]?.bookKey ||
        (list[0] ? getChapterBookKey(list[0], DEFAULT_COURSE_ID) : null);

      setSelectedBookKey((prev) =>
        prev && (Boolean(books[prev]) || defaultCourseBooks.some((b) => b.bookKey === prev))
          ? prev
          : firstBookKey,
      );

      if (list.length > 0) {
        setSelectedChapterId((prev) =>
          prev && list.some((c) => c.id === prev) ? prev : list[0].id,
        );
        setMode((prev) => (prev === 'editor' && !isAuthorUser(currentUser) ? 'home' : prev));
      } else {
        setMode((prev) =>
          prev === 'home' || prev === 'info' || prev === 'intro' || prev === 'appendix'
            ? prev
            : 'home',
        );
      }
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : 'Could not reach Cloud Firestore. Please check your connection and retry.',
      );
    } finally {
      setLoadingChapters(false);
    }
  }, []);

  useEffect(() => {
    testConnection();
    const unsubscribe = onAuthStateChanged(auth, async (currentUser) => {
      setUser(currentUser);
      setAuthReady(true);
      if (!isAuthorUser(currentUser)) {
        setEditingChapter(null);
        setEditingBookTitle(false);
        setBookModalState(null);
      }
      await loadWorkbook(currentUser);
    });
    return unsubscribe;
  }, [loadWorkbook]);

  const courseChapters = useMemo(
    () =>
      chapters.filter(
        (c) => (c.courseId || DEFAULT_COURSE_ID) === selectedCourseId,
      ),
    [chapters, selectedCourseId],
  );

  const activeChapter = useMemo(
    () => courseChapters.find((c) => c.id === selectedChapterId) || null,
    [courseChapters, selectedChapterId],
  );

  // Load progress when switching chapters
  useEffect(() => {
    if (!authReady || !user || !activeChapter) {
      setChapterResponses({});
      setCompletedSections([]);
      return;
    }
    let cancelled = false;
    fetchChapterProgress(user.uid, activeChapter.id).then((progress) => {
      if (cancelled) return;
      if (progress) {
        setChapterResponses(progress.responses || {});
        setCompletedSections(progress.completedSections || []);
      } else {
        setChapterResponses({});
        setCompletedSections([]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authReady, user, activeChapter]);

  const courseBooks = useMemo(
    () => buildCourseBookList(selectedCourseId, booksData, courseChapters),
    [selectedCourseId, booksData, courseChapters],
  );

  const activeBook = useMemo(
    () => courseBooks.find((b) => b.bookKey === selectedBookKey) || courseBooks[0] || null,
    [courseBooks, selectedBookKey],
  );

  const activeBookTitle = useMemo(
    () => (activeBook ? getBookDisplayTitle(activeBook) : 'Books'),
    [activeBook],
  );

  const activeBookLevel = useMemo(
    () => (activeBook ? inferBookLevel(activeBook.bookKey, activeBook.level) : 'B1'),
    [activeBook],
  );

  const activeBookChapters = useMemo(() => {
    if (!activeBook) return [];
    return courseChapters
      .filter((c) => getChapterBookKey(c, selectedCourseId) === activeBook.bookKey)
      .sort((a, b) => a.chapterNumber - b.chapterNumber);
  }, [courseChapters, activeBook, selectedCourseId]);

  const activeChapterBook = useMemo(() => {
    if (!activeChapter) return null;
    const key = getChapterBookKey(activeChapter, selectedCourseId);
    return courseBooks.find((b) => b.bookKey === key) || null;
  }, [activeChapter, courseBooks, selectedCourseId]);

  const activeChapterActLabel = useMemo(() => {
    if (!activeChapter?.actId || !activeChapterBook?.acts?.length) return undefined;
    const act = activeChapterBook.acts.find((a) => a.id === activeChapter.actId);
    return act ? getActDisplayTitle(act) : undefined;
  }, [activeChapter, activeChapterBook]);

  const enabledQuizCount = useMemo(() => {
    if (!activeChapter) return 0;
    const baseCount = EXERCISE_SECTIONS.filter((s) => activeChapter.enabledSections[s.key]).length;
    const customCount = (activeChapter.exercises.customBlocks || []).filter((b) => b.enabled).length;
    return baseCount + customCount;
  }, [activeChapter]);

  const handleSignIn = async () => {
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    }
  };

  const handleStartNewChapter = useCallback(
    (bookKey?: string, actId?: string) => {
      if (!user || !isAuthor) return;
      const targetBookKey = bookKey || activeBook?.bookKey;
      if (!targetBookKey) {
        setBookModalState({ mode: 'create' });
        return;
      }
      const targetBook = courseBooks.find((b) => b.bookKey === targetBookKey) || activeBook;
      const targetLevel = targetBook
        ? inferBookLevel(targetBook.bookKey, targetBook.level)
        : 'B1';
      const existingInBook = courseChapters.filter(
        (c) => getChapterBookKey(c, selectedCourseId) === targetBookKey,
      );
      const relevant = actId
        ? existingInBook.filter((c) => c.actId === actId)
        : existingInBook;
      const nextNum =
        relevant.length > 0
          ? Math.max(...relevant.map((c) => c.chapterNumber)) + 1
          : 1;
      const draft = createEmptyChapter(user.uid, targetLevel, 1, nextNum, selectedCourseId, {
        bookKey: targetBookKey,
        actId,
      });
      setSelectedBookKey(targetBookKey);
      setEditingChapter(draft);
      setIsNewChapter(true);
      setMode('editor');
    },
    [user, isAuthor, activeBook, courseBooks, courseChapters, selectedCourseId],
  );

  const handleEditActiveChapter = () => {
    if (!activeChapter || !isAuthor) return;
    setEditingChapter(structuredClone(activeChapter));
    setIsNewChapter(false);
    setMode('editor');
  };

  const handleSaveChapter = async (chapterToSave: Chapter) => {
    if (!user || !isAuthor) return;
    setIsSaving(true);
    try {
      const saved = await saveUserChapter(user.uid, chapterToSave, isNewChapter);
      setChapters((prev) => {
        const exists = prev.some((c) => c.id === saved.id);
        return exists ? prev.map((c) => (c.id === saved.id ? saved : c)) : [...prev, saved];
      });
      setSelectedChapterId(saved.id);
      setSelectedBookKey(getChapterBookKey(saved, selectedCourseId));
      setEditingChapter(null);
      setIsNewChapter(false);
      setMode('reader');
    } finally {
      setIsSaving(false);
    }
  };

  const handleDeleteChapter = async (chapterId: string) => {
    if (!user || !isAuthor) return;
    setIsSaving(true);
    try {
      await deleteUserChapter(user.uid, chapterId);
      const deleted = chapters.find((c) => c.id === chapterId);
      const deletedBookKey = deleted
        ? getChapterBookKey(deleted, selectedCourseId)
        : activeBook?.bookKey;
      const remaining = chapters.filter((c) => c.id !== chapterId);
      const remainingInBook = remaining.filter(
        (c) =>
          (c.courseId || DEFAULT_COURSE_ID) === selectedCourseId &&
          getChapterBookKey(c, selectedCourseId) === deletedBookKey,
      );
      setChapters(remaining);
      setEditingChapter(null);
      if (remainingInBook.length > 0) {
        setSelectedChapterId(remainingInBook[0].id);
        setMode('reader');
      } else {
        setSelectedChapterId(remaining[0]?.id || null);
        setMode('library');
      }
    } finally {
      setIsSaving(false);
    }
  };

  const handleLoadSampleChapter = async () => {
    if (!user || !isAuthor) return;
    setIsSaving(true);
    try {
      const sample = buildSampleA1Chapter(user.uid);
      const saved = await saveUserChapter(user.uid, sample, true);
      setChapters((prev) => [...prev, saved]);
      setSelectedChapterId(saved.id);
      setSelectedBookKey(getChapterBookKey(saved, selectedCourseId));
      setMode('reader');
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveProgress = async (
    nextResponses: ChapterResponses,
    nextCompleted: ExerciseSectionKey[],
  ) => {
    if (!activeChapter) return;
    setChapterResponses(nextResponses);
    setCompletedSections(nextCompleted);
    if (user) {
      await saveChapterProgress(user.uid, activeChapter.id, nextResponses, nextCompleted);
    }
  };

  const handleSaveBookTitle = async () => {
    if (!user || !isAuthor || !activeBook) return;
    const targetKey = activeBook.bookKey;
    setSavingBookMeta(true);
    try {
      const savedTitle = await saveBookTitle(
        user.uid,
        targetKey,
        bookTitleDraft,
        selectedCourseId,
      );
      setBooksData((prev) => ({
        ...prev,
        [targetKey]: {
          ...activeBook,
          ...prev[targetKey],
          bookKey: targetKey,
          courseId: selectedCourseId,
          title: savedTitle,
          introSections: prev[targetKey]?.introSections || activeBook.introSections || [],
          appendixSections:
            prev[targetKey]?.appendixSections || activeBook.appendixSections || [],
        },
      }));
      setEditingBookTitle(false);
    } finally {
      setSavingBookMeta(false);
    }
  };

  const handleSaveBookIntroSections = async (sections: BookIntroSection[]) => {
    if (!user || !isAuthor || !activeBook) return;
    const targetKey = activeBook.bookKey;
    setSavingBookMeta(true);
    try {
      const currentTitle = activeBookTitle;
      const savedSections = await saveBookIntroSections(
        user.uid,
        targetKey,
        currentTitle,
        sections,
        selectedCourseId,
      );
      setBooksData((prev) => ({
        ...prev,
        [targetKey]: {
          ...activeBook,
          ...prev[targetKey],
          bookKey: targetKey,
          courseId: selectedCourseId,
          title: prev[targetKey]?.title || currentTitle,
          introSections: savedSections,
          appendixSections:
            prev[targetKey]?.appendixSections || activeBook.appendixSections || [],
        },
      }));
    } finally {
      setSavingBookMeta(false);
    }
  };

  const handleSaveBookAppendixSections = async (sections: BookIntroSection[]) => {
    if (!user || !isAuthor || !activeBook) return;
    const targetKey = activeBook.bookKey;
    setSavingBookMeta(true);
    try {
      const currentTitle = activeBookTitle;
      const savedSections = await saveBookAppendixSections(
        user.uid,
        targetKey,
        currentTitle,
        sections,
        selectedCourseId,
      );
      setBooksData((prev) => ({
        ...prev,
        [targetKey]: {
          ...activeBook,
          ...prev[targetKey],
          bookKey: targetKey,
          courseId: selectedCourseId,
          title: prev[targetKey]?.title || currentTitle,
          introSections: prev[targetKey]?.introSections || activeBook.introSections || [],
          appendixSections: savedSections,
        },
      }));
    } finally {
      setSavingBookMeta(false);
    }
  };

  const handleSaveBookModal = async (payload: {
    bookKey: string;
    title: string;
    subtitle: string;
    level: CefrLevel;
    order: number;
    acts: BookAct[];
  }) => {
    if (!user || !isAuthor) return;
    setSavingBookMeta(true);
    try {
      const existing = booksData[payload.bookKey];
      const saved = await saveBookMetadata(user.uid, {
        ...payload,
        courseId: selectedCourseId,
        introSections: existing?.introSections || [],
        appendixSections: existing?.appendixSections || [],
      });
      setBooksData((prev) => ({
        ...prev,
        [saved.bookKey]: saved,
      }));
      setSelectedBookKey(saved.bookKey);
      setEditingBookTitle(false);
      setBookModalState(null);
      setMode('library');
    } finally {
      setSavingBookMeta(false);
    }
  };

  const handleDeleteBook = async (bookKey: string) => {
    if (!user || !isAuthor) return;
    setSavingBookMeta(true);
    try {
      await deleteBookMetadata(bookKey);
      const nextBooksData = { ...booksData };
      delete nextBooksData[bookKey];
      setBooksData(nextBooksData);
      const remaining = buildCourseBookList(selectedCourseId, nextBooksData, courseChapters);
      setSelectedBookKey(remaining[0]?.bookKey || null);
      setEditingBookTitle(false);
      setBookModalState(null);
      setMode('library');
    } finally {
      setSavingBookMeta(false);
    }
  };

  const handleOpenCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    setEditingBookTitle(false);
    const matching = chapters.filter((c) => (c.courseId || DEFAULT_COURSE_ID) === courseId);
    const nextCourseBooks = buildCourseBookList(courseId, booksData, matching);
    setSelectedBookKey(nextCourseBooks[0]?.bookKey || null);
    if (matching.length > 0) {
      setSelectedChapterId((prev) =>
        prev && matching.some((c) => c.id === prev) ? prev : matching[0].id,
      );
    } else {
      setSelectedChapterId(null);
    }
    setMode('library');
  };

  const handleSaveSiteInfo = async (next: {
    title: string;
    subtitle: string;
    sections: BookIntroSection[];
  }) => {
    if (!user || !isAuthor) return;
    setSavingSiteInfo(true);
    try {
      const saved = await saveSiteInfoPage(user.uid, siteLocale, next);
      setSiteInfoPages((prev) => ({ ...prev, [saved.locale]: saved }));
    } finally {
      setSavingSiteInfo(false);
    }
  };

  const isCourseMode =
    mode === 'library' ||
    mode === 'intro' ||
    mode === 'appendix' ||
    mode === 'reader' ||
    mode === 'quiz' ||
    mode === 'editor';

  return (
    <div className="min-h-screen bg-[#FAF9F6] flex flex-col">
      {/* Strict 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-6 px-6 sm:px-8 py-3.5 bg-white/95 backdrop-blur border-b border-zinc-200">
        <button
          type="button"
          onClick={() => setMode('home')}
          className="font-serif text-lg font-semibold tracking-tight text-zinc-900 whitespace-nowrap shrink-0 text-left"
        >
          {siteCopy.brandName}
        </button>

        <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-zinc-600">
          <button
            type="button"
            onClick={() => setMode('home')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-zinc-900 ${
              mode === 'home' ? 'text-zinc-900 underline underline-offset-4' : ''
            }`}
          >
            {siteCopy.nav.home}
          </button>
          <button
            type="button"
            onClick={() => setMode('info')}
            className={`transition-colors whitespace-nowrap shrink-0 hover:text-zinc-900 ${
              mode === 'info' ? 'text-zinc-900 underline underline-offset-4' : ''
            }`}
          >
            {siteCopy.nav.info}
          </button>
          {!isCourseMode ? (
            <button
              type="button"
              onClick={() => handleOpenCourse(selectedCourseId)}
              className="transition-colors whitespace-nowrap shrink-0 hover:text-zinc-900"
            >
              {activeCourse.targetName} {siteCopy.nav.booksLabel}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setMode('library')}
                className={`transition-colors whitespace-nowrap shrink-0 hover:text-zinc-900 ${
                  mode === 'library' ? 'text-zinc-900 underline underline-offset-4' : ''
                }`}
              >
                {siteCopy.nav.library}
              </button>
              <button
                type="button"
                onClick={() => setMode('intro')}
                className={`transition-colors whitespace-nowrap shrink-0 hover:text-zinc-900 ${
                  mode === 'intro' ? 'text-zinc-900 underline underline-offset-4' : ''
                }`}
              >
                {siteCopy.nav.introduction}
              </button>
              <button
                type="button"
                disabled={!activeChapter}
                onClick={() => setMode('reader')}
                className={`transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 hover:text-zinc-900 ${
                  mode === 'reader' ? 'text-zinc-900 underline underline-offset-4' : ''
                }`}
              >
                {siteCopy.nav.readChapter}
              </button>
              <button
                type="button"
                disabled={!activeChapter}
                onClick={() => setMode('quiz')}
                className={`transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 hover:text-zinc-900 ${
                  mode === 'quiz' ? 'text-zinc-900 underline underline-offset-4' : ''
                }`}
              >
                {siteCopy.nav.quiz}
              </button>
              <button
                type="button"
                onClick={() => setMode('appendix')}
                className={`transition-colors whitespace-nowrap shrink-0 hover:text-zinc-900 ${
                  mode === 'appendix' ? 'text-zinc-900 underline underline-offset-4' : ''
                }`}
              >
                {siteCopy.nav.appendix}
              </button>
              {isAuthor && (
                <button
                  type="button"
                  disabled={!activeChapter}
                  onClick={handleEditActiveChapter}
                  className={`transition-colors whitespace-nowrap shrink-0 disabled:opacity-40 hover:text-zinc-900 ${
                    mode === 'editor' && !isNewChapter ? 'text-zinc-900 underline underline-offset-4' : ''
                  }`}
                >
                  {siteCopy.nav.alignAndEdit}
                </button>
              )}
            </>
          )}
        </nav>

        <div className="flex items-center gap-2 shrink-0">
          {/* Automatically appears once more than one interface language is enabled in src/config/i18n.ts */}
          {activeSiteLocales.length > 1 && (
            <select
              value={siteLocale}
              onChange={(e) => setSiteLocale(e.target.value as SiteLocale)}
              aria-label="Site language"
              className="px-2 py-1.5 text-xs font-medium text-zinc-900 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
            >
              {activeSiteLocales.map((loc) => (
                <option key={loc.code} value={loc.code}>
                  {loc.nativeLabel}
                </option>
              ))}
            </select>
          )}
          {isAuthor && isCourseMode ? (
            <button
              type="button"
              onClick={() => handleStartNewChapter()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              {siteCopy.nav.newChapter}
            </button>
          ) : !user ? (
            <button
              type="button"
              onClick={handleSignIn}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              {siteCopy.nav.signIn}
            </button>
          ) : null}
        </div>
      </header>

      {/* Compact mobile top links when on Home or Info */}
      {!isCourseMode && (
        <div className="md:hidden bg-white border-b border-zinc-200 px-4 py-2 flex items-center gap-2 overflow-x-auto">
          <button
            type="button"
            onClick={() => setMode('home')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              mode === 'home' ? 'bg-zinc-900 text-white' : 'text-zinc-600'
            }`}
          >
            {siteCopy.nav.home}
          </button>
          <button
            type="button"
            onClick={() => setMode('info')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
              mode === 'info' ? 'bg-zinc-900 text-white' : 'text-zinc-600'
            }`}
          >
            {siteCopy.nav.info}
          </button>
          <button
            type="button"
            onClick={() => handleOpenCourse(selectedCourseId)}
            className="px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap text-blue-700"
          >
            {activeCourse.targetName} {siteCopy.nav.booksLabel}
          </button>
        </div>
      )}

      {authError && (
        <div className="max-w-350 w-full mx-auto px-4 sm:px-8 pt-3">
          <p className="text-xs font-medium text-red-700">{authError}</p>
        </div>
      )}

      {/* Main Content Workspace */}
      <main className="flex-1 max-w-350 w-full mx-auto px-4 sm:px-8 pt-6 sm:pt-8 pb-24">
        {mode === 'home' ? (
          <HomePage
            copy={siteCopy}
            courses={activeCourses}
            booksData={booksData}
            chapters={chapters}
            onOpenCourse={handleOpenCourse}
            onOpenInfo={() => setMode('info')}
          />
        ) : mode === 'info' ? (
          <SiteInfoView
            locale={siteLocale}
            copy={siteCopy}
            page={siteInfoPages[siteLocale] || siteInfoPages[DEFAULT_SITE_LOCALE] || null}
            canEdit={isAuthor}
            isSaving={savingSiteInfo}
            onSavePage={handleSaveSiteInfo}
            onExploreBooks={() => handleOpenCourse(selectedCourseId)}
            onEditingChange={setIsEditingSiteInfo}
          />
        ) : !authReady || loadingChapters ? (
          <div className="bg-white border border-zinc-200 rounded-xl p-12 text-center text-sm text-zinc-500">
            Loading workbook...
          </div>
        ) : syncError ? (
          <div className="bg-white border border-red-200 rounded-xl p-8 max-w-xl mx-auto text-center space-y-3">
            <h2 className="font-serif text-xl font-semibold text-zinc-900">
              Unable to connect to the workbook
            </h2>
            <p className="text-xs text-zinc-600">
              Firestore could not be reached right now. Check your internet connection and try again.
            </p>
            <button
              type="button"
              onClick={() => loadWorkbook(user)}
              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
            >
              Retry Connection
            </button>
          </div>
        ) : isAuthor && mode === 'editor' && editingChapter ? (
          <ChapterEditor
            initialChapter={editingChapter}
            books={courseBooks}
            course={activeCourse}
            isNew={isNewChapter}
            isSaving={isSaving}
            onSave={handleSaveChapter}
            onCancel={() => {
              setEditingChapter(null);
              setMode(activeChapter ? 'reader' : 'library');
            }}
            onDelete={!isNewChapter ? handleDeleteChapter : undefined}
          />
        ) : (
          <div className="flex flex-col lg:flex-row gap-6 items-start">
            <CurriculumSidebar
              books={courseBooks}
              chapters={courseChapters}
              courses={activeCourses}
              selectedCourseId={selectedCourseId}
              onSelectCourse={(courseId) => {
                setSelectedCourseId(courseId);
                const nextBooks = buildCourseBookList(
                  courseId,
                  booksData,
                  chapters.filter((c) => (c.courseId || DEFAULT_COURSE_ID) === courseId),
                );
                setSelectedBookKey(nextBooks[0]?.bookKey || null);
                setSelectedChapterId(null);
                setEditingBookTitle(false);
                setMode('library');
              }}
              selectedBookKey={activeBook?.bookKey || null}
              selectedChapterId={selectedChapterId}
              isIntroActive={mode === 'intro'}
              isAppendixActive={mode === 'appendix'}
              canEdit={isAuthor}
              isSignedIn={Boolean(user)}
              userName={user?.displayName || user?.email || 'Learner'}
              onSelectBook={(key) => {
                setSelectedBookKey(key);
                setEditingBookTitle(false);
                setMode('library');
              }}
              onSelectIntro={(key) => {
                setSelectedBookKey(key);
                setEditingBookTitle(false);
                setMode('intro');
              }}
              onSelectAppendix={(key) => {
                setSelectedBookKey(key);
                setEditingBookTitle(false);
                setMode('appendix');
              }}
              onSelectChapter={(ch) => {
                setSelectedChapterId(ch.id);
                setSelectedBookKey(getChapterBookKey(ch, selectedCourseId));
                setEditingBookTitle(false);
                setMode('reader');
              }}
              onCreateBook={() => setBookModalState({ mode: 'create' })}
              onCreateChapterInBook={(bookKey, actId) => handleStartNewChapter(bookKey, actId)}
              onSignIn={handleSignIn}
              onSignOut={signOutUser}
            />

            <div className="flex-1 min-w-0 w-full space-y-6">
              {/* Mobile Mode Switcher */}
              <div className="flex md:hidden items-center gap-1 p-1 bg-zinc-100 rounded-lg overflow-x-auto">
                <button
                  type="button"
                  onClick={() => setMode('library')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                    mode === 'library' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                  }`}
                >
                  Library
                </button>
                <button
                  type="button"
                  onClick={() => setMode('intro')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                    mode === 'intro' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                  }`}
                >
                  Intro
                </button>
                {activeChapter && (
                  <>
                    <button
                      type="button"
                      onClick={() => setMode('reader')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                        mode === 'reader' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                      }`}
                    >
                      Read
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('quiz')}
                      className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                        mode === 'quiz' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                      }`}
                    >
                      Quiz ({enabledQuizCount})
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={() => setMode('appendix')}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap ${
                    mode === 'appendix' ? 'bg-white text-zinc-900 shadow-sm' : 'text-zinc-600'
                  }`}
                >
                  Appendix
                </button>
              </div>

              {/* BOOK INTRODUCTION VIEW */}
              {mode === 'intro' && activeBook && (
                <BookIntroView
                  variant="intro"
                  levelPartLabel={activeBookLevel}
                  bookTitle={activeBookTitle}
                  sections={activeBook.introSections || []}
                  canEdit={isAuthor}
                  isSaving={savingBookMeta}
                  onSaveSections={handleSaveBookIntroSections}
                  onEditingChange={setIsEditingBookIntro}
                  onStartChapterOne={
                    activeBookChapters.length > 0
                      ? () => {
                          setSelectedChapterId(activeBookChapters[0].id);
                          setMode('reader');
                        }
                      : undefined
                  }
                />
              )}
              {mode === 'intro' && !activeBook && (
                <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm text-zinc-700">Create a book first to add its introduction.</p>
                  {isAuthor && (
                    <button
                      type="button"
                      onClick={() => setBookModalState({ mode: 'create' })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create First Book
                    </button>
                  )}
                </div>
              )}

              {/* BOOK APPENDIX VIEW */}
              {mode === 'appendix' && activeBook && (
                <BookIntroView
                  variant="appendix"
                  levelPartLabel={activeBookLevel}
                  bookTitle={activeBookTitle}
                  sections={activeBook.appendixSections || []}
                  canEdit={isAuthor}
                  isSaving={savingBookMeta}
                  onSaveSections={handleSaveBookAppendixSections}
                  onEditingChange={setIsEditingBookAppendix}
                  onStartChapterOne={
                    activeBookChapters.length > 0
                      ? () => {
                          setSelectedChapterId(activeBookChapters[0].id);
                          setMode('reader');
                        }
                      : undefined
                  }
                />
              )}
              {mode === 'appendix' && !activeBook && (
                <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center space-y-3">
                  <p className="text-sm text-zinc-700">Create a book first to add its appendix.</p>
                  {isAuthor && (
                    <button
                      type="button"
                      onClick={() => setBookModalState({ mode: 'create' })}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Create First Book
                    </button>
                  )}
                </div>
              )}

              {/* LIBRARY VIEW */}
              {mode === 'library' && (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
                  {!activeBook ? (
                    <div className="py-12 text-center space-y-4">
                      <Layers className="w-9 h-9 text-zinc-300 mx-auto" />
                      <div className="space-y-1">
                        <h1 className="font-serif text-2xl font-semibold text-zinc-900">
                          No books yet
                        </h1>
                        <p className="text-sm text-zinc-500 max-w-md mx-auto">
                          {isAuthor
                            ? 'Create your first book (for example B1), optionally split it into acts, and add chapters as you write.'
                            : 'Published books for this language will appear here soon.'}
                        </p>
                      </div>
                      {isAuthor && (
                        <div className="flex flex-wrap items-center justify-center gap-2.5 pt-2">
                          <button
                            type="button"
                            onClick={() => setBookModalState({ mode: 'create' })}
                            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" />
                            Create First Book
                          </button>
                          {selectedCourseId === DEFAULT_COURSE_ID && (
                            <button
                              type="button"
                              disabled={isSaving}
                              onClick={handleLoadSampleChapter}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                            >
                              <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                              Load Sample A1 Chapter
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-200">
                        <div className="flex-1 min-w-60">
                          <div className="text-xs font-mono text-blue-700">
                            {activeBookLevel}
                            {activeBook.acts && activeBook.acts.length > 0
                              ? ` · ${activeBook.acts.length} act${activeBook.acts.length === 1 ? '' : 's'}`
                              : ''}
                          </div>

                          {isAuthor && editingBookTitle ? (
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              <input
                                type="text"
                                maxLength={200}
                                autoFocus
                                value={bookTitleDraft}
                                onChange={(e) => setBookTitleDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    handleSaveBookTitle();
                                  } else if (e.key === 'Escape') {
                                    setEditingBookTitle(false);
                                  }
                                }}
                                placeholder="Enter book title"
                                className="flex-1 min-w-55 max-w-md px-3 py-1.5 font-serif text-lg text-zinc-900 placeholder:text-zinc-500 bg-white border border-blue-400 rounded-lg focus:outline-none focus:border-blue-600"
                              />
                              <button
                                type="button"
                                disabled={savingBookMeta}
                                onClick={handleSaveBookTitle}
                                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg disabled:opacity-60"
                              >
                                <Check className="w-3.5 h-3.5" />
                                Save
                              </button>
                              <button
                                type="button"
                                onClick={() => setEditingBookTitle(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-zinc-600 hover:bg-zinc-100 rounded-lg"
                              >
                                <X className="w-3.5 h-3.5" />
                                Cancel
                              </button>
                            </div>
                          ) : (
                            <div className="mt-1 flex flex-wrap items-center gap-2.5">
                              <h1 className="font-serif text-2xl sm:text-3xl font-semibold text-zinc-900">
                                {activeBookTitle}
                              </h1>
                              {isAuthor && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setBookTitleDraft(activeBook.title ?? activeBookTitle);
                                      setEditingBookTitle(true);
                                    }}
                                    title="Rename book title"
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200/80 rounded-md transition-colors whitespace-nowrap"
                                  >
                                    <Pencil className="w-3 h-3" />
                                    Rename
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBookModalState({ mode: 'edit', book: activeBook })
                                    }
                                    className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 hover:text-blue-900 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors whitespace-nowrap"
                                  >
                                    <Layers className="w-3 h-3" />
                                    Edit Book &amp; Acts
                                  </button>
                                </>
                              )}
                            </div>
                          )}

                          {activeBook.subtitle && (
                            <p className="text-sm text-zinc-600 mt-1">{activeBook.subtitle}</p>
                          )}

                          <p className="text-xs text-zinc-500 mt-1.5">
                            {activeBookChapters.length} chapter
                            {activeBookChapters.length === 1 ? '' : 's'} in this book
                          </p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setMode('intro')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <FileText className="w-3.5 h-3.5 text-blue-700" />
                            Book Introduction (
                            {(activeBook.introSections || []).filter((s) => s.enabled).length})
                          </button>
                          <button
                            type="button"
                            onClick={() => setMode('appendix')}
                            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                          >
                            <BookMarked className="w-3.5 h-3.5 text-blue-700" />
                            Book Appendix (
                            {(activeBook.appendixSections || []).filter((s) => s.enabled).length})
                          </button>
                          {isAuthor && (
                            <button
                              type="button"
                              onClick={() =>
                                handleStartNewChapter(
                                  activeBook.bookKey,
                                  activeBook.acts?.[0]?.id,
                                )
                              }
                              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              Add Chapter
                            </button>
                          )}
                        </div>
                      </div>

                      {(() => {
                        const acts = activeBook.acts || [];
                        const renderChapterRow = (ch: Chapter) => {
                          const enabledCount =
                            EXERCISE_SECTIONS.filter((s) => ch.enabledSections[s.key]).length +
                            (ch.exercises.customBlocks || []).filter((b) => b.enabled).length;
                          const tokenCount = ch.paragraphs.reduce(
                            (acc, p) => acc + p.tokens.length,
                            0,
                          );

                          return (
                            <div
                              key={ch.id}
                              className="py-3.5 flex flex-wrap items-center justify-between gap-4"
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-mono text-zinc-500 tabular-nums">
                                  Chapter {ch.chapterNumber} · {tokenCount} segments ·{' '}
                                  {enabledCount} quiz sections
                                </div>
                                <h3 className="font-serif text-lg font-semibold text-zinc-900 mt-0.5">
                                  {ch.title}
                                </h3>
                                {ch.subtitle && (
                                  <p className="text-xs text-zinc-500 mt-0.5">{ch.subtitle}</p>
                                )}
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedChapterId(ch.id);
                                    setMode('reader');
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg"
                                >
                                  <BookOpen className="w-3.5 h-3.5" />
                                  Read
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setSelectedChapterId(ch.id);
                                    setMode('quiz');
                                  }}
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg"
                                >
                                  <GraduationCap className="w-3.5 h-3.5" />
                                  Quiz
                                </button>
                              </div>
                            </div>
                          );
                        };

                        if (acts.length > 0) {
                          const actIds = new Set(acts.map((a) => a.id));
                          const unassigned = activeBookChapters.filter(
                            (ch) => !ch.actId || !actIds.has(ch.actId),
                          );
                          return (
                            <div className="space-y-5">
                              {acts.map((act) => {
                                const actChapters = activeBookChapters.filter(
                                  (ch) => ch.actId === act.id,
                                );
                                return (
                                  <section
                                    key={act.id}
                                    className="border border-zinc-200 rounded-xl overflow-hidden"
                                  >
                                    <div className="px-4 sm:px-5 py-3 bg-[#FAF9F6] border-b border-zinc-200 flex flex-wrap items-center justify-between gap-3">
                                      <div className="min-w-0">
                                        <h2 className="font-serif text-lg font-semibold text-zinc-900">
                                          {getActDisplayTitle(act)}
                                        </h2>
                                        {act.subtitle && (
                                          <p className="text-xs text-zinc-600 mt-0.5">
                                            {act.subtitle}
                                          </p>
                                        )}
                                      </div>
                                      <div className="flex items-center gap-3 shrink-0">
                                        <span className="text-xs text-zinc-500 tabular-nums">
                                          {actChapters.length} chapter
                                          {actChapters.length === 1 ? '' : 's'}
                                        </span>
                                        {isAuthor && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              handleStartNewChapter(activeBook.bookKey, act.id)
                                            }
                                            className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                                          >
                                            <Plus className="w-3.5 h-3.5" />
                                            Add Chapter
                                          </button>
                                        )}
                                      </div>
                                    </div>
                                    <div className="px-4 sm:px-5">
                                      {actChapters.length === 0 ? (
                                        <p className="py-5 text-xs text-zinc-500">
                                          {isAuthor
                                            ? 'No chapters in this act yet. Use “Add Chapter” above to start.'
                                            : 'Chapters for this act will appear once published.'}
                                        </p>
                                      ) : (
                                        <div className="divide-y divide-zinc-100">
                                          {actChapters.map(renderChapterRow)}
                                        </div>
                                      )}
                                    </div>
                                  </section>
                                );
                              })}

                              {unassigned.length > 0 && (
                                <section className="border border-dashed border-zinc-300 rounded-xl overflow-hidden">
                                  <div className="px-4 sm:px-5 py-3 bg-zinc-50 border-b border-zinc-200 flex items-center justify-between">
                                    <h2 className="font-serif text-base font-semibold text-zinc-800">
                                      Unassigned Chapters
                                    </h2>
                                    <span className="text-xs text-zinc-500 tabular-nums">
                                      {unassigned.length} chapter
                                      {unassigned.length === 1 ? '' : 's'}
                                    </span>
                                  </div>
                                  <div className="px-4 sm:px-5 divide-y divide-zinc-100">
                                    {unassigned.map(renderChapterRow)}
                                  </div>
                                </section>
                              )}

                              {isAuthor && (
                                <div className="flex justify-end">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBookModalState({ mode: 'edit', book: activeBook })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                                  >
                                    <Layers className="w-3.5 h-3.5" />
                                    Manage or Add Acts
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        }

                        if (activeBookChapters.length === 0) {
                          return (
                            <div className="py-12 text-center space-y-3">
                              <Layers className="w-8 h-8 text-zinc-300 mx-auto" />
                              <div className="space-y-1">
                                <p className="text-sm font-medium text-zinc-800">
                                  No chapters in {activeBookTitle} yet.
                                </p>
                                <p className="text-xs text-zinc-500 max-w-md mx-auto">
                                  {isAuthor
                                    ? 'Add chapters directly here, or split this book into acts first (for example, 6 acts with ~5 chapters each).'
                                    : 'Chapters for this book will appear here once published.'}
                                </p>
                              </div>
                              {isAuthor && (
                                <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setBookModalState({ mode: 'edit', book: activeBook })
                                    }
                                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg"
                                  >
                                    <Layers className="w-3.5 h-3.5 text-blue-700" />
                                    Organize into Acts
                                  </button>
                                </div>
                              )}
                            </div>
                          );
                        }

                        return (
                          <div className="space-y-3">
                            {isAuthor && (
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBookModalState({ mode: 'edit', book: activeBook })
                                  }
                                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-zinc-700 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors"
                                >
                                  <Layers className="w-3.5 h-3.5" />
                                  Organize into Acts
                                </button>
                              </div>
                            )}
                            <div className="divide-y divide-zinc-100">
                              {activeBookChapters.map(renderChapterRow)}
                            </div>
                          </div>
                        );
                      })()}
                    </>
                  )}
                </div>
              )}

              {/* READER VIEW */}
              {mode === 'reader' && (
                <>
                  {activeChapter ? (
                    <ChapterReader
                      chapter={activeChapter}
                      course={activeCourse}
                      bookTitle={
                        activeChapterBook
                          ? getBookDisplayTitle(activeChapterBook)
                          : activeBookTitle
                      }
                      actLabel={activeChapterActLabel}
                      canEdit={isAuthor}
                      showTranslation={showTranslation}
                      onToggleTranslation={() => setShowTranslation((prev) => !prev)}
                      onEditChapter={handleEditActiveChapter}
                      onGoToQuiz={() => setMode('quiz')}
                      enabledQuizCount={enabledQuizCount}
                    />
                  ) : (
                    <div className="bg-white border border-zinc-200 rounded-xl p-10 text-center">
                      <p className="text-sm font-medium text-zinc-700">
                        {isAuthor
                          ? 'Select a chapter from the curriculum or create a new one.'
                          : 'Select a book introduction or published chapter from the curriculum.'}
                      </p>
                      {isAuthor && (
                        <div className="mt-4 flex justify-center gap-3">
                          {activeBook ? (
                            <button
                              type="button"
                              onClick={() => handleStartNewChapter(activeBook.bookKey)}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                            >
                              Create Chapter
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setBookModalState({ mode: 'create' })}
                              className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                            >
                              Create First Book
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}

              {/* QUIZ VIEW */}
              {mode === 'quiz' && activeChapter && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => setMode('reader')}
                      className="text-xs font-medium text-blue-700 hover:underline"
                    >
                      ← Back to Chapter Reading
                    </button>
                    {isAuthor && (
                      <button
                        type="button"
                        onClick={handleEditActiveChapter}
                        className="text-xs font-medium text-zinc-600 hover:text-zinc-900"
                      >
                        Configure Sections &amp; Questions
                      </button>
                    )}
                  </div>
                  <ChapterQuiz
                    chapter={activeChapter}
                    initialResponses={chapterResponses}
                    initialCompleted={completedSections}
                    onSaveProgress={handleSaveProgress}
                  />
                </div>
              )}
            </div>
          </div>
        )}
      </main>

      {isAuthor && bookModalState && (
        <BookEditorModal
          mode={bookModalState.mode}
          initialBook={bookModalState.book}
          defaultOrder={courseBooks.length + 1}
          chapterCountInBook={
            bookModalState.book
              ? courseChapters.filter(
                  (c) =>
                    getChapterBookKey(c, selectedCourseId) ===
                    bookModalState.book!.bookKey,
                ).length
              : 0
          }
          isSaving={savingBookMeta}
          onSave={handleSaveBookModal}
          onDelete={bookModalState.mode === 'edit' ? handleDeleteBook : undefined}
          onClose={() => setBookModalState(null)}
        />
      )}

      {(mode === 'quiz' ||
        mode === 'editor' ||
        (isAuthor &&
          (Boolean(bookModalState) ||
            (mode === 'intro' && isEditingBookIntro) ||
            (mode === 'appendix' && isEditingBookAppendix) ||
            (mode === 'info' && isEditingSiteInfo) ||
            (mode === 'library' && editingBookTitle)))) && <FrenchAccentBar />}
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <WorkbookShell />
    </ErrorBoundary>
  );
}
