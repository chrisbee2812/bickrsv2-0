import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { BookMarked, BookOpen, Check, FileText, GraduationCap, Layers, Pencil, Plus, Sparkles, X } from 'lucide-react';
import { auth, signInWithGoogle, signOutUser, testConnection } from '../firebase';
import {
  EXERCISE_SECTIONS,
  LEVEL_PARTS,
  type BookIntroSection,
  type CefrLevel,
  type Chapter,
  type ChapterResponses,
  type ExerciseSectionKey,
  type PartNumber,
  type SiteInfoPage,
} from '../types';
import { createEmptyChapter } from '../utils/textAlignment';
import { buildSampleA1Chapter } from '../data/sampleChapters';
import {
  DEFAULT_COURSE_ID,
  getActiveCourses,
  getCourseById,
  getScopedBookKey,
} from '../config/languages';
import {
  DEFAULT_SITE_LOCALE,
  getActiveSiteLocales,
  getSiteCopy,
  type SiteLocale,
} from '../config/i18n';
import {
  deleteUserChapter,
  ensureUserProfile,
  fetchChapterProgress,
  fetchPublishedBooksData,
  fetchPublishedChapters,
  fetchPublishedSiteInfoPages,
  isAuthorUser,
  saveBookAppendixSections,
  saveBookIntroSections,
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
import { HomePage } from '../components/HomePage';
import { SiteInfoView } from '../components/SiteInfoView';

type WorkspaceMode = 'home' | 'info' | 'library' | 'intro' | 'appendix' | 'reader' | 'quiz' | 'editor';

function WorkbookShell() {
  const [authReady, setAuthReady] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [authError, setAuthError] = useState<string | null>(null);

  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [booksData, setBooksData] = useState<
    Record<
      string,
      {
        title: string;
        introSections: BookIntroSection[];
        appendixSections: BookIntroSection[];
      }
    >
  >({});
  const [editingBookTitle, setEditingBookTitle] = useState(false);
  const [bookTitleDraft, setBookTitleDraft] = useState('');
  const [savingBookMeta, setSavingBookMeta] = useState(false);

  const [siteInfoPages, setSiteInfoPages] = useState<Record<string, SiteInfoPage>>({});
  const [savingSiteInfo, setSavingSiteInfo] = useState(false);
  const [isEditingBookIntro, setIsEditingBookIntro] = useState(false);
  const [isEditingBookAppendix, setIsEditingBookAppendix] = useState(false);
  const [isEditingSiteInfo, setIsEditingSiteInfo] = useState(false);

  const [loadingChapters, setLoadingChapters] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [siteLocale, setSiteLocale] = useState<SiteLocale>(DEFAULT_SITE_LOCALE);
  const [selectedCourseId, setSelectedCourseId] = useState<string>(DEFAULT_COURSE_ID);
  const [selectedLevelPartKey, setSelectedLevelPartKey] = useState<string>('A1-1');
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
      let result: [
        Chapter[],
        Record<
          string,
          {
            title: string;
            introSections: BookIntroSection[];
            appendixSections: BookIntroSection[];
          }
        >,
        Record<string, SiteInfoPage>,
      ];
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
      if (list.length > 0) {
        setSelectedChapterId((prev) =>
          prev && list.some((c) => c.id === prev) ? prev : list[0].id,
        );
        setSelectedLevelPartKey((prev) => prev || `${list[0].level}-${list[0].part}`);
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

  const activeLevelPartMeta = useMemo(
    () => LEVEL_PARTS.find((lp) => lp.key === selectedLevelPartKey) || LEVEL_PARTS[0],
    [selectedLevelPartKey],
  );

  const scopedBookKey = useMemo(
    () => getScopedBookKey(activeLevelPartMeta.key, selectedCourseId),
    [activeLevelPartMeta.key, selectedCourseId],
  );

  const activeBookData = useMemo(
    () => booksData[scopedBookKey] || booksData[activeLevelPartMeta.key],
    [booksData, scopedBookKey, activeLevelPartMeta.key],
  );

  const chaptersInSelectedPart = useMemo(
    () =>
      courseChapters
        .filter(
          (c) =>
            c.level === activeLevelPartMeta.level && c.part === activeLevelPartMeta.part,
        )
        .sort((a, b) => a.chapterNumber - b.chapterNumber),
    [courseChapters, activeLevelPartMeta],
  );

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
    (level: CefrLevel = activeLevelPartMeta.level, part: PartNumber = activeLevelPartMeta.part) => {
      if (!user || !isAuthor) return;
      const existingInPart = courseChapters.filter((c) => c.level === level && c.part === part);
      const nextNum =
        existingInPart.length > 0
          ? Math.max(...existingInPart.map((c) => c.chapterNumber)) + 1
          : 1;
      const draft = createEmptyChapter(user.uid, level, part, nextNum, selectedCourseId);
      setSelectedLevelPartKey(`${level}-${part}`);
      setEditingChapter(draft);
      setIsNewChapter(true);
      setMode('editor');
    },
    [user, isAuthor, courseChapters, activeLevelPartMeta, selectedCourseId],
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
      setSelectedLevelPartKey(`${saved.level}-${saved.part}`);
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
      const remaining = chapters.filter((c) => c.id !== chapterId);
      setChapters(remaining);
      setEditingChapter(null);
      setSelectedChapterId(remaining[0]?.id || null);
      setMode(remaining.length > 0 ? 'reader' : 'library');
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
      setSelectedLevelPartKey('A1-1');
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
    if (!user || !isAuthor) return;
    setSavingBookMeta(true);
    try {
      const savedTitle = await saveBookTitle(
        user.uid,
        scopedBookKey,
        bookTitleDraft,
        selectedCourseId,
      );
      setBooksData((prev) => ({
        ...prev,
        [scopedBookKey]: {
          title: savedTitle,
          introSections: prev[scopedBookKey]?.introSections || [],
          appendixSections: prev[scopedBookKey]?.appendixSections || [],
        },
      }));
      setEditingBookTitle(false);
    } finally {
      setSavingBookMeta(false);
    }
  };

  const handleSaveBookIntroSections = async (sections: BookIntroSection[]) => {
    if (!user || !isAuthor) return;
    setSavingBookMeta(true);
    try {
      const currentTitle =
        activeBookData?.title?.trim() || activeLevelPartMeta.subtitle;
      const savedSections = await saveBookIntroSections(
        user.uid,
        scopedBookKey,
        currentTitle,
        sections,
        selectedCourseId,
      );
      setBooksData((prev) => ({
        ...prev,
        [scopedBookKey]: {
          title: prev[scopedBookKey]?.title || currentTitle,
          introSections: savedSections,
          appendixSections: prev[scopedBookKey]?.appendixSections || [],
        },
      }));
    } finally {
      setSavingBookMeta(false);
    }
  };

  const handleSaveBookAppendixSections = async (sections: BookIntroSection[]) => {
    if (!user || !isAuthor) return;
    setSavingBookMeta(true);
    try {
      const currentTitle =
        activeBookData?.title?.trim() || activeLevelPartMeta.subtitle;
      const savedSections = await saveBookAppendixSections(
        user.uid,
        scopedBookKey,
        currentTitle,
        sections,
        selectedCourseId,
      );
      setBooksData((prev) => ({
        ...prev,
        [scopedBookKey]: {
          title: prev[scopedBookKey]?.title || currentTitle,
          introSections: prev[scopedBookKey]?.introSections || [],
          appendixSections: savedSections,
        },
      }));
    } finally {
      setSavingBookMeta(false);
    }
  };

  const handleOpenCourse = (courseId: string) => {
    setSelectedCourseId(courseId);
    setEditingBookTitle(false);
    const matching = chapters.filter((c) => (c.courseId || DEFAULT_COURSE_ID) === courseId);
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
              chapters={courseChapters}
              booksData={booksData}
              courses={activeCourses}
              selectedCourseId={selectedCourseId}
              onSelectCourse={(courseId) => {
                setSelectedCourseId(courseId);
                setSelectedLevelPartKey('A1-1');
                setSelectedChapterId(null);
                setEditingBookTitle(false);
                setMode('library');
              }}
              selectedLevelPartKey={selectedLevelPartKey}
              selectedChapterId={selectedChapterId}
              isIntroActive={mode === 'intro'}
              isAppendixActive={mode === 'appendix'}
              canEdit={isAuthor}
              isSignedIn={Boolean(user)}
              userName={user?.displayName || user?.email || 'Learner'}
              onSelectLevelPart={(key) => {
                setSelectedLevelPartKey(key);
                setEditingBookTitle(false);
                setMode('library');
              }}
              onSelectIntro={(key) => {
                setSelectedLevelPartKey(key);
                setEditingBookTitle(false);
                setMode('intro');
              }}
              onSelectAppendix={(key) => {
                setSelectedLevelPartKey(key);
                setEditingBookTitle(false);
                setMode('appendix');
              }}
              onSelectChapter={(ch) => {
                setSelectedChapterId(ch.id);
                setSelectedLevelPartKey(`${ch.level}-${ch.part}`);
                setEditingBookTitle(false);
                setMode('reader');
              }}
              onCreateChapterInPart={(lvl, part) => handleStartNewChapter(lvl, part)}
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
              {mode === 'intro' && (
                <BookIntroView
                  variant="intro"
                  levelPartLabel={activeLevelPartMeta.label}
                  bookTitle={
                    activeBookData?.title?.trim() || activeLevelPartMeta.subtitle
                  }
                  sections={activeBookData?.introSections || []}
                  canEdit={isAuthor}
                  isSaving={savingBookMeta}
                  onSaveSections={handleSaveBookIntroSections}
                  onEditingChange={setIsEditingBookIntro}
                  onStartChapterOne={
                    chaptersInSelectedPart.length > 0
                      ? () => {
                          setSelectedChapterId(chaptersInSelectedPart[0].id);
                          setMode('reader');
                        }
                      : undefined
                  }
                />
              )}

              {/* BOOK APPENDIX VIEW */}
              {mode === 'appendix' && (
                <BookIntroView
                  variant="appendix"
                  levelPartLabel={activeLevelPartMeta.label}
                  bookTitle={
                    activeBookData?.title?.trim() || activeLevelPartMeta.subtitle
                  }
                  sections={activeBookData?.appendixSections || []}
                  canEdit={isAuthor}
                  isSaving={savingBookMeta}
                  onSaveSections={handleSaveBookAppendixSections}
                  onEditingChange={setIsEditingBookAppendix}
                  onStartChapterOne={
                    chaptersInSelectedPart.length > 0
                      ? () => {
                          setSelectedChapterId(chaptersInSelectedPart[0].id);
                          setMode('reader');
                        }
                      : undefined
                  }
                />
              )}

              {/* LIBRARY VIEW */}
              {mode === 'library' && (
                <div className="bg-white border border-zinc-200 rounded-xl p-6 sm:p-8 space-y-6">
                  <div className="flex flex-wrap items-start justify-between gap-4 pb-5 border-b border-zinc-200">
                    <div className="flex-1 min-w-60">
                      <div className="text-xs font-mono text-blue-700">
                        {activeLevelPartMeta.label}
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
                            placeholder="Enter book title (e.g. Premiers Pas en France)"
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
                            {activeBookData?.title?.trim() ||
                              activeLevelPartMeta.subtitle}
                          </h1>
                          {isAuthor && (
                            <button
                              type="button"
                              onClick={() => {
                                setBookTitleDraft(
                                  activeBookData?.title ??
                                    activeLevelPartMeta.subtitle,
                                );
                                setEditingBookTitle(true);
                              }}
                              title="Edit book title"
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-zinc-600 hover:text-zinc-900 bg-zinc-100 hover:bg-zinc-200/80 rounded-md transition-colors whitespace-nowrap"
                            >
                              <Pencil className="w-3 h-3" />
                              Rename Book
                            </button>
                          )}
                        </div>
                      )}

                      <p className="text-sm text-zinc-500 mt-1">
                        {chaptersInSelectedPart.length} chapter
                        {chaptersInSelectedPart.length === 1 ? '' : 's'} in this book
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
                        {(activeBookData?.introSections || []).filter(
                          (s) => s.enabled,
                        ).length}
                        )
                      </button>
                      <button
                        type="button"
                        onClick={() => setMode('appendix')}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <BookMarked className="w-3.5 h-3.5 text-blue-700" />
                        Book Appendix (
                        {(activeBookData?.appendixSections || []).filter(
                          (s) => s.enabled,
                        ).length}
                        )
                      </button>
                      {isAuthor && courseChapters.length === 0 && selectedCourseId === DEFAULT_COURSE_ID && (
                        <button
                          type="button"
                          disabled={isSaving}
                          onClick={handleLoadSampleChapter}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Sparkles className="w-3.5 h-3.5 text-blue-700" />
                          Load Sample A1 Chapter
                        </button>
                      )}
                      {isAuthor && (
                        <button
                          type="button"
                          onClick={() =>
                            handleStartNewChapter(
                              activeLevelPartMeta.level,
                              activeLevelPartMeta.part,
                            )
                          }
                          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <Plus className="w-3.5 h-3.5" />
                          Add Chapter to {activeLevelPartMeta.label}
                        </button>
                      )}
                    </div>
                  </div>

                  {chaptersInSelectedPart.length === 0 ? (
                    <div className="py-12 text-center">
                      <Layers className="w-8 h-8 text-zinc-300 mx-auto mb-3" />
                      <p className="text-sm font-medium text-zinc-800">
                        No chapters in {activeLevelPartMeta.label} yet.
                      </p>
                      <p className="text-xs text-zinc-500 mt-1 max-w-md mx-auto">
                        {isAuthor
                          ? 'Create your first chapter with French text, align your English translation word-by-word or phrase-by-phrase, and enable any of the 13 exercise sections.'
                          : 'Chapters for this book part will appear here once published.'}
                      </p>
                    </div>
                  ) : (
                    <div className="divide-y divide-zinc-100">
                      {chaptersInSelectedPart.map((ch) => {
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
                            className="py-4 flex flex-wrap items-center justify-between gap-4"
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-mono text-zinc-500 tabular-nums">
                                Chapter {ch.chapterNumber} · {tokenCount} segments · {enabledCount}{' '}
                                quiz sections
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
                      })}
                    </div>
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
                        booksData[
                          getScopedBookKey(
                            `${activeChapter.level}-${activeChapter.part}`,
                            activeChapter.courseId || selectedCourseId,
                          )
                        ]?.title?.trim() ||
                        booksData[`${activeChapter.level}-${activeChapter.part}`]?.title?.trim() ||
                        LEVEL_PARTS.find(
                          (lp) =>
                            lp.level === activeChapter.level && lp.part === activeChapter.part,
                        )?.subtitle
                      }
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
                          <button
                            type="button"
                            onClick={handleLoadSampleChapter}
                            className="px-4 py-2 text-xs font-medium text-zinc-800 bg-zinc-100 hover:bg-zinc-200 rounded-lg"
                          >
                            Load Sample A1 Chapter
                          </button>
                          <button
                            type="button"
                            onClick={() => handleStartNewChapter('A1', 1)}
                            className="px-4 py-2 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                          >
                            Create Chapter
                          </button>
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

      {(mode === 'quiz' ||
        mode === 'editor' ||
        (isAuthor &&
          ((mode === 'intro' && isEditingBookIntro) ||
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
