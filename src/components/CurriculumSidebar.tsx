import React, { useState } from 'react';
import {
  BookMarked,
  BookOpen,
  ChevronDown,
  ChevronRight,
  FileText,
  Headphones,
  LogIn,
  LogOut,
  Plus,
} from 'lucide-react';
import type { BookData, Chapter } from '../types';
import { DEFAULT_COURSE_ID, type LanguageCourse } from '../config/languages';
import { getAvailableAudioSpeeds } from '../utils/audioSync';
import {
  getActDisplayTitle,
  getBookDisplayTitle,
  getChapterBookKey,
  inferBookLevel,
} from '../utils/books';

interface CurriculumSidebarProps {
  books: BookData[];
  chapters: Chapter[];
  courses?: LanguageCourse[];
  selectedCourseId?: string;
  onSelectCourse?: (courseId: string) => void;
  selectedBookKey: string | null;
  selectedChapterId: string | null;
  isIntroActive: boolean;
  isAppendixActive?: boolean;
  canEdit?: boolean;
  isSignedIn?: boolean;
  userName: string;
  onSelectBook: (bookKey: string) => void;
  onSelectIntro: (bookKey: string) => void;
  onSelectAppendix: (bookKey: string) => void;
  onSelectChapter: (chapter: Chapter) => void;
  onCreateBook: () => void;
  onCreateChapterInBook: (bookKey: string, actId?: string) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const CurriculumSidebar: React.FC<CurriculumSidebarProps> = ({
  books,
  chapters,
  courses = [],
  selectedCourseId = DEFAULT_COURSE_ID,
  onSelectCourse,
  selectedBookKey,
  selectedChapterId,
  isIntroActive,
  isAppendixActive = false,
  canEdit = false,
  isSignedIn = false,
  userName,
  onSelectBook,
  onSelectIntro,
  onSelectAppendix,
  onSelectChapter,
  onCreateBook,
  onCreateChapterInBook,
  onSignIn,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeBook = books.find((b) => b.bookKey === selectedBookKey) || books[0];
  const activeChapterObj = selectedChapterId
    ? chapters.find((c) => c.id === selectedChapterId)
    : undefined;

  const activeBookLabel = activeBook
    ? `${inferBookLevel(activeBook.bookKey, activeBook.level)} · ${getBookDisplayTitle(activeBook)}`
    : 'No books yet';

  const mobileSummaryLabel = isIntroActive
    ? 'Book Introduction'
    : isAppendixActive
      ? 'Book Appendix'
      : activeChapterObj
        ? `${activeChapterObj.chapterNumber}. ${activeChapterObj.title || 'Untitled'}`
        : activeBook
          ? getBookDisplayTitle(activeBook)
          : 'Browse Books';

  const renderChapterButton = (ch: Chapter) => {
    const isSelected = !isIntroActive && !isAppendixActive && selectedChapterId === ch.id;
    const hasAudio = getAvailableAudioSpeeds(ch.audio).length > 0;
    return (
      <button
        key={ch.id}
        type="button"
        onClick={() => {
          setMobileOpen(false);
          onSelectChapter(ch);
        }}
        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-left text-xs transition-colors ${
          isSelected
            ? 'bg-zinc-900 text-white font-medium'
            : 'text-zinc-700 hover:bg-zinc-100'
        }`}
      >
        <span className="flex items-center gap-1.5 min-w-0">
          <BookOpen className="w-3 h-3 shrink-0 opacity-70" />
          <span className="truncate">
            {ch.chapterNumber}. {ch.title || 'Untitled'}
          </span>
        </span>
        <span className="flex items-center gap-1 shrink-0">
          {hasAudio && (
            <Headphones
              className={`w-3 h-3 ${isSelected ? 'text-blue-300' : 'text-blue-600/80'}`}
              aria-label="Audio available"
            />
          )}
          <ChevronRight className="w-3 h-3 opacity-60" />
        </span>
      </button>
    );
  };

  return (
    <aside className="w-full lg:w-72 shrink-0 bg-white border border-zinc-200 rounded-xl overflow-hidden flex flex-col">
      {/* Mobile collapsible dropdown trigger */}
      <button
        type="button"
        onClick={() => setMobileOpen((prev) => !prev)}
        aria-expanded={mobileOpen}
        aria-controls="curriculum-menu-body"
        className="lg:hidden w-full px-4 py-3 bg-zinc-50/70 hover:bg-zinc-100/70 flex items-center justify-between gap-3 text-left transition-colors"
      >
        <div className="min-w-0">
          <div className="text-[11px] font-medium text-zinc-500 truncate">
            {activeBookLabel}
          </div>
          <div className="font-serif text-base font-semibold text-zinc-900 truncate">
            {mobileSummaryLabel}
          </div>
        </div>
        <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 shrink-0">
          {mobileOpen ? 'Close' : 'Browse'}
          <ChevronDown
            className={`w-4 h-4 transition-transform ${mobileOpen ? 'rotate-180' : ''}`}
          />
        </span>
      </button>

      {/* Desktop permanent header */}
      <div className="hidden lg:block px-5 py-4 border-b border-zinc-200 bg-zinc-50/70 space-y-2.5">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="text-xs font-medium text-zinc-500">Series</div>
            <h2 className="font-serif text-lg font-semibold text-zinc-900 mt-0.5">
              Books &amp; Chapters
            </h2>
          </div>
          {canEdit && (
            <button
              type="button"
              onClick={onCreateBook}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" />
              New Book
            </button>
          )}
        </div>

        {/* Rendered automatically once more than one language course is enabled */}
        {courses.length > 1 && onSelectCourse && (
          <select
            value={selectedCourseId}
            onChange={(e) => onSelectCourse(e.target.value)}
            aria-label="Select language course"
            className="w-full px-2.5 py-1.5 text-xs font-medium text-zinc-900 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
          >
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.label}
              </option>
            ))}
          </select>
        )}
      </div>

      {/* Collapsible body on mobile, always shown on desktop */}
      <div
        id="curriculum-menu-body"
        className={`${mobileOpen ? 'flex flex-col border-t border-zinc-200 lg:border-t-0' : 'hidden lg:flex lg:flex-col'} flex-1`}
      >
        {(courses.length > 1 && onSelectCourse) || canEdit ? (
          <div className="lg:hidden px-4 py-2.5 border-b border-zinc-100 bg-zinc-50/40 flex flex-wrap items-center gap-2">
            {courses.length > 1 && onSelectCourse && (
              <select
                value={selectedCourseId}
                onChange={(e) => onSelectCourse(e.target.value)}
                aria-label="Select language course"
                className="flex-1 min-w-40 px-2.5 py-1.5 text-xs font-medium text-zinc-900 bg-white border border-zinc-300 rounded-lg focus:outline-none focus:border-blue-600"
              >
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.label}
                  </option>
                ))}
              </select>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onCreateBook();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                New Book
              </button>
            )}
          </div>
        ) : null}

        <div className="divide-y divide-zinc-100 max-h-[60vh] lg:max-h-[68vh] overflow-y-auto">
          {books.length === 0 ? (
            <div className="px-5 py-8 text-center space-y-2.5">
              <p className="text-xs text-zinc-500">
                {canEdit
                  ? 'No books yet. Create your first book (e.g. B1 with 6 acts) to begin.'
                  : 'Books will appear here once published.'}
              </p>
              {canEdit && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onCreateBook();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Create First Book
                </button>
              )}
            </div>
          ) : (
            books.map((book) => {
              const level = inferBookLevel(book.bookKey, book.level);
              const bookTitle = getBookDisplayTitle(book);
              const bookChapters = chapters
                .filter((c) => getChapterBookKey(c, selectedCourseId) === book.bookKey)
                .sort((a, b) => a.chapterNumber - b.chapterNumber);
              const isActiveBook = selectedBookKey === book.bookKey;
              const acts = (book.acts || []).slice().sort((a, b) => a.number - b.number);
              const validActIds = new Set(acts.map((a) => a.id));
              const unassignedChapters = bookChapters.filter(
                (ch) => !ch.actId || !validActIds.has(ch.actId),
              );

              return (
                <div key={book.bookKey} className="p-2">
                  <div
                    className={`flex items-center justify-between gap-1 rounded-lg px-3 py-2 transition-colors ${
                      isActiveBook ? 'bg-blue-50/80 text-blue-900' : 'hover:bg-zinc-50'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => onSelectBook(book.bookKey)}
                      className="flex-1 min-w-0 flex items-center justify-between gap-2 text-left"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-semibold text-blue-700 bg-blue-100/80 px-1.5 py-0.5 rounded shrink-0">
                            {level}
                          </span>
                          <span className="text-xs font-semibold truncate text-zinc-900">
                            {bookTitle}
                          </span>
                        </div>
                        {acts.length > 0 && (
                          <div className="text-[11px] text-zinc-500 mt-0.5 pl-0.5">
                            {acts.length} act{acts.length === 1 ? '' : 's'}
                          </div>
                        )}
                      </div>
                      <span className="text-[11px] font-mono tabular-nums text-zinc-500 shrink-0">
                        {bookChapters.length}
                      </span>
                    </button>

                    {canEdit && (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          onCreateChapterInBook(book.bookKey, acts[0]?.id);
                        }}
                        title={`Add chapter to ${bookTitle}`}
                        aria-label={`Add chapter to ${bookTitle}`}
                        className="p-1 text-zinc-400 hover:text-blue-700 hover:bg-white rounded transition-colors shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  {isActiveBook && (
                    <div className="mt-1.5 mb-1 pl-2 space-y-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          onSelectIntro(book.bookKey);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-left text-xs transition-colors ${
                          isIntroActive
                            ? 'bg-zinc-900 text-white font-medium'
                            : 'text-blue-800 hover:bg-blue-50/70'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <FileText className="w-3 h-3 shrink-0 opacity-80" />
                          <span className="truncate">Book Introduction</span>
                        </span>
                        <ChevronRight className="w-3 h-3 shrink-0 opacity-60" />
                      </button>

                      {acts.length > 0 ? (
                        <>
                          {acts.map((act) => {
                            const actChapters = bookChapters.filter((ch) => ch.actId === act.id);
                            return (
                              <div key={act.id} className="pt-1.5">
                                <div className="flex items-center justify-between gap-1 px-2.5 py-1">
                                  <span className="text-[11px] font-medium text-zinc-500 truncate">
                                    {getActDisplayTitle(act)}
                                  </span>
                                  <div className="flex items-center gap-1 shrink-0">
                                    <span className="text-[10px] font-mono tabular-nums text-zinc-400">
                                      {actChapters.length}
                                    </span>
                                    {canEdit && (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setMobileOpen(false);
                                          onCreateChapterInBook(book.bookKey, act.id);
                                        }}
                                        title={`Add chapter to ${getActDisplayTitle(act)}`}
                                        aria-label={`Add chapter to ${getActDisplayTitle(act)}`}
                                        className="p-0.5 text-zinc-400 hover:text-blue-700 rounded hover:bg-blue-50"
                                      >
                                        <Plus className="w-3 h-3" />
                                      </button>
                                    )}
                                  </div>
                                </div>
                                <div className="pl-2 space-y-0.5">
                                  {actChapters.map(renderChapterButton)}
                                </div>
                              </div>
                            );
                          })}

                          {unassignedChapters.length > 0 && (
                            <div className="pt-1.5">
                              <div className="px-2.5 py-1 text-[11px] font-medium text-zinc-400">
                                Unassigned Chapters
                              </div>
                              <div className="pl-2 space-y-0.5">
                                {unassignedChapters.map(renderChapterButton)}
                              </div>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="space-y-0.5">
                          {bookChapters.map(renderChapterButton)}
                        </div>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          onSelectAppendix(book.bookKey);
                        }}
                        className={`w-full flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-left text-xs transition-colors ${
                          isAppendixActive
                            ? 'bg-zinc-900 text-white font-medium'
                            : 'text-blue-800 hover:bg-blue-50/70'
                        }`}
                      >
                        <span className="flex items-center gap-1.5 min-w-0">
                          <BookMarked className="w-3 h-3 shrink-0 opacity-80" />
                          <span className="truncate">Book Appendix</span>
                        </span>
                        <ChevronRight className="w-3 h-3 shrink-0 opacity-60" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        <div className="mt-auto px-5 py-3.5 border-t border-zinc-200 bg-zinc-50/50 flex items-center justify-between gap-2">
          <span className="text-xs text-zinc-600 truncate">
            {isSignedIn ? userName : 'Reader mode'}
          </span>
          {isSignedIn ? (
            <button
              type="button"
              onClick={onSignOut}
              className="inline-flex items-center gap-1 text-xs font-medium text-zinc-500 hover:text-zinc-900 transition-colors whitespace-nowrap shrink-0"
            >
              <LogOut className="w-3.5 h-3.5" />
              Sign out
            </button>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="inline-flex items-center gap-1 text-xs font-medium text-blue-700 hover:text-blue-900 transition-colors whitespace-nowrap shrink-0"
            >
              <LogIn className="w-3.5 h-3.5" />
              Sign in
            </button>
          )}
        </div>
      </div>
    </aside>
  );
};
