import React, { useState } from 'react';
import { BookMarked, BookOpen, ChevronDown, ChevronRight, FileText, Headphones, LogIn, LogOut, Plus } from 'lucide-react';
import {
  CEFR_LEVELS,
  LEVEL_PARTS,
  type BookIntroSection,
  type CefrLevel,
  type Chapter,
  type PartNumber,
} from '../types';
import {
  DEFAULT_COURSE_ID,
  getScopedBookKey,
  type LanguageCourse,
} from '../config/languages';
import { getAvailableAudioSpeeds } from '../utils/audioSync';

interface CurriculumSidebarProps {
  chapters: Chapter[];
  booksData: Record<
    string,
    {
      title: string;
      introSections: BookIntroSection[];
      appendixSections?: BookIntroSection[];
    }
  >;
  courses?: LanguageCourse[];
  selectedCourseId?: string;
  onSelectCourse?: (courseId: string) => void;
  selectedLevelPartKey: string;
  selectedChapterId: string | null;
  isIntroActive: boolean;
  isAppendixActive?: boolean;
  canEdit?: boolean;
  isSignedIn?: boolean;
  userName: string;
  onSelectLevelPart: (key: string) => void;
  onSelectIntro: (key: string) => void;
  onSelectAppendix: (key: string) => void;
  onSelectChapter: (chapter: Chapter) => void;
  onCreateChapterInPart: (level: CefrLevel, part: PartNumber) => void;
  onSignIn: () => void;
  onSignOut: () => void;
}

export const CurriculumSidebar: React.FC<CurriculumSidebarProps> = ({
  chapters,
  booksData,
  courses = [],
  selectedCourseId = DEFAULT_COURSE_ID,
  onSelectCourse,
  selectedLevelPartKey,
  selectedChapterId,
  isIntroActive,
  isAppendixActive = false,
  canEdit = false,
  isSignedIn = false,
  userName,
  onSelectLevelPart,
  onSelectIntro,
  onSelectAppendix,
  onSelectChapter,
  onCreateChapterInPart,
  onSignIn,
  onSignOut,
}) => {
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeLevelPart =
    LEVEL_PARTS.find((lp) => lp.key === selectedLevelPartKey) || LEVEL_PARTS[0];
  const activeChapterObj = selectedChapterId
    ? chapters.find((c) => c.id === selectedChapterId)
    : undefined;
  const mobileSummaryLabel = isIntroActive
    ? 'Book Introduction'
    : isAppendixActive
      ? 'Book Appendix'
      : activeChapterObj
        ? `${activeChapterObj.chapterNumber}. ${activeChapterObj.title || 'Untitled'}`
        : activeLevelPart.label;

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
            Chapters &amp; Books · {activeLevelPart.label}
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
      <div className="hidden lg:block px-5 py-4 border-b border-zinc-200 bg-zinc-50/70 space-y-2">
        <div>
          <div className="text-xs font-medium text-zinc-500">Curriculum</div>
          <h2 className="font-serif text-lg font-semibold text-zinc-900 mt-0.5">
            A1 – C2 Book Parts
          </h2>
        </div>

        {/* Rendered automatically once more than one language course is enabled */}
        {courses.length > 1 && onSelectCourse && (
          <select
            value={selectedCourseId}
            onChange={(e) => onSelectCourse(e.target.value)}
            aria-label="Select language course"
            className="w-full px-2.5 py-1.5 text-xs font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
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
        {courses.length > 1 && onSelectCourse && (
          <div className="lg:hidden px-4 py-2.5 border-b border-zinc-100 bg-zinc-50/40">
            <select
              value={selectedCourseId}
              onChange={(e) => onSelectCourse(e.target.value)}
              aria-label="Select language course"
              className="w-full px-2.5 py-1.5 text-xs font-medium text-zinc-800 bg-white border border-zinc-200 rounded-lg focus:outline-none focus:border-blue-600"
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.label}
                </option>
              ))}
            </select>
          </div>
        )}

      <div className="divide-y divide-zinc-100 max-h-[60vh] lg:max-h-[68vh] overflow-y-auto">
        {CEFR_LEVELS.map((level) => {
          const partsForLevel = LEVEL_PARTS.filter((lp) => lp.level === level);
          return (
            <div key={level} className="py-2">
              <div className="px-5 py-1.5 text-[11px] font-mono font-medium text-zinc-400">
                Level {level}
              </div>
              {partsForLevel.map((lp) => {
                const partChapters = chapters
                  .filter((c) => c.level === lp.level && c.part === lp.part)
                  .sort((a, b) => a.chapterNumber - b.chapterNumber);
                const isActivePart = selectedLevelPartKey === lp.key;
                const scopedKey = getScopedBookKey(lp.key, selectedCourseId);
                const displayBookTitle =
                  booksData[scopedKey]?.title?.trim() ||
                  booksData[lp.key]?.title?.trim() ||
                  lp.subtitle;

                return (
                  <div key={lp.key} className="px-2">
                    <div
                      className={`flex items-center justify-between gap-1 rounded-lg px-3 py-2 transition-colors ${
                        isActivePart ? 'bg-blue-50/80 text-blue-900' : 'hover:bg-zinc-50'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => onSelectLevelPart(lp.key)}
                        className="flex-1 min-w-0 flex items-center justify-between text-left"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-semibold truncate">{lp.label}</div>
                          <div className="text-[11px] text-zinc-500 truncate">
                            {displayBookTitle}
                          </div>
                        </div>
                        <span className="text-[11px] font-mono tabular-nums text-zinc-400 ml-2 shrink-0">
                          {partChapters.length}
                        </span>
                      </button>

                      {canEdit && (
                        <button
                          type="button"
                          onClick={() => {
                            setMobileOpen(false);
                            onCreateChapterInPart(lp.level, lp.part);
                          }}
                          title={`Add chapter to ${lp.label}`}
                          aria-label={`Add chapter to ${lp.label}`}
                          className="p-1 text-zinc-400 hover:text-blue-700 hover:bg-white rounded transition-colors shrink-0"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {isActivePart && (
                      <div className="mt-1 mb-2 pl-3 space-y-0.5">
                        <button
                          type="button"
                          onClick={() => {
                            setMobileOpen(false);
                            onSelectIntro(lp.key);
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

                        {partChapters.map((ch) => {
                          const isSelected =
                            !isIntroActive && !isAppendixActive && selectedChapterId === ch.id;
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
                        })}

                        <button
                          type="button"
                          onClick={() => {
                            setMobileOpen(false);
                            onSelectAppendix(lp.key);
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
              })}
            </div>
          );
        })}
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
