import React from 'react';
import { ArrowRight, BookOpen, Info } from 'lucide-react';
import type { SiteCopy } from '../config/i18n';
import type { LanguageCourse } from '../config/languages';
import type { BookData, Chapter } from '../types';
import { DEFAULT_COURSE_ID } from '../config/languages';
import { buildCourseBookList, formatCourseLevelRange } from '../utils/books';

interface HomePageProps {
  copy: SiteCopy;
  courses: LanguageCourse[];
  booksData: Record<string, BookData>;
  chapters: Chapter[];
  onOpenCourse: (courseId: string) => void;
  onOpenInfo: () => void;
}

export const HomePage: React.FC<HomePageProps> = ({
  copy,
  courses,
  booksData,
  chapters,
  onOpenCourse,
  onOpenInfo,
}) => {
  const defaultCourse = courses[0];

  return (
    <div className="space-y-16 sm:space-y-20 py-4 sm:py-8">
      {/* Editorial Hero */}
      <section className="max-w-3xl space-y-6">
        <p className="text-xs font-mono text-blue-700 tracking-wide">
          {copy.home.kicker}
        </p>

        <h1 className="font-serif text-4xl sm:text-5xl lg:text-[3.4rem] font-semibold text-zinc-900 leading-[1.08] tracking-tight text-balance">
          {copy.home.headline}
        </h1>

        <p className="text-base sm:text-lg text-zinc-600 leading-relaxed max-w-2xl">
          {copy.home.subheadline}
        </p>

        <div className="pt-2 flex flex-wrap items-center gap-3">
          {defaultCourse && (
            <button
              type="button"
              onClick={() => onOpenCourse(defaultCourse.id)}
              className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-white bg-blue-700 hover:bg-blue-800 rounded-lg transition-colors whitespace-nowrap"
            >
              <BookOpen className="w-4 h-4" />
              {copy.home.primaryCta}
              <ArrowRight className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onOpenInfo}
            className="inline-flex items-center gap-2 px-5 py-3 text-sm font-medium text-zinc-800 bg-white border border-zinc-200 hover:bg-zinc-50 rounded-lg transition-colors whitespace-nowrap"
          >
            <Info className="w-4 h-4 text-blue-700" />
            {copy.home.secondaryCta}
          </button>
        </div>
      </section>

      {/* Available Language Courses */}
      <section className="pt-10 border-t border-zinc-200/80 space-y-6">
        <div className="max-w-2xl space-y-1.5">
          <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-zinc-900 tracking-tight">
            {copy.home.coursesHeading}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {copy.home.coursesSubtitle}
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {courses.map((course) => {
            const courseChapters = chapters.filter(
              (c) => (c.courseId || DEFAULT_COURSE_ID) === course.id,
            );
            const courseChapterCount = courseChapters.length;
            const courseBooks = buildCourseBookList(course.id, booksData, courseChapters);
            const rangeLabel = formatCourseLevelRange(courseBooks);

            return (
              <button
                key={course.id}
                type="button"
                onClick={() => onOpenCourse(course.id)}
                className="group text-left bg-white border border-zinc-200 hover:border-blue-300 rounded-xl p-6 flex flex-col justify-between gap-6 transition-colors focus-visible:outline-2 focus-visible:outline-blue-600"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-mono text-zinc-500">
                    <span className="font-medium text-blue-700">{course.shortLabel}</span>
                    <span aria-hidden="true">·</span>
                    <span>{rangeLabel}</span>
                  </div>
                  <h3 className="font-serif text-2xl font-semibold text-zinc-900 group-hover:text-blue-800 transition-colors">
                    {course.label}
                  </h3>
                  <p className="text-sm text-zinc-600 tabular-nums">
                    {courseChapterCount}{' '}
                    {courseChapterCount === 1
                      ? copy.home.chapterSingular
                      : copy.home.chapterPlural}
                  </p>
                </div>

                <div className="pt-4 border-t border-zinc-100 flex items-center justify-between text-xs font-medium text-blue-700">
                  <span>{copy.home.openCourseCta}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </div>
              </button>
            );
          })}
        </div>

        <p className="text-xs text-zinc-500 max-w-2xl">
          {copy.home.futureCoursesNote}
        </p>
      </section>

      {/* Editorial Method Overview */}
      <section className="pt-10 border-t border-zinc-200/80 space-y-8">
        <h2 className="font-serif text-2xl sm:text-3xl font-semibold text-zinc-900 tracking-tight">
          {copy.home.methodHeading}
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-10">
          {copy.home.pillars.map((pillar) => (
            <div key={pillar.title} className="space-y-2">
              <h3 className="text-base font-semibold text-zinc-900">
                {pillar.title}
              </h3>
              <p className="text-sm text-zinc-600 leading-relaxed">
                {pillar.body}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Access & Info Summary */}
      <section className="pt-10 border-t border-zinc-200/80 flex flex-col md:flex-row md:items-end justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <h2 className="font-serif text-2xl font-semibold text-zinc-900 tracking-tight">
            {copy.home.accessHeading}
          </h2>
          <p className="text-sm text-zinc-600 leading-relaxed">
            {copy.home.accessBody}
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenInfo}
          className="inline-flex items-center gap-2 text-sm font-medium text-blue-700 hover:text-blue-900 underline underline-offset-4 whitespace-nowrap shrink-0 self-start md:self-auto"
        >
          {copy.home.accessCta}
          <ArrowRight className="w-4 h-4" />
        </button>
      </section>

      {/* Minimal Footer */}
      <footer className="pt-8 border-t border-zinc-200 flex flex-wrap items-center justify-between gap-4 text-xs text-zinc-500">
        <div>
          <span className="font-serif font-semibold text-zinc-800">{copy.brandName}</span>
          <span className="mx-2" aria-hidden="true">·</span>
          <span>{copy.home.footerTagline}</span>
        </div>

        <div className="flex items-center gap-5">
          {defaultCourse && (
            <button
              type="button"
              onClick={() => onOpenCourse(defaultCourse.id)}
              className="hover:text-zinc-900 transition-colors"
            >
              {copy.nav.booksLabel}
            </button>
          )}
          <button
            type="button"
            onClick={onOpenInfo}
            className="hover:text-zinc-900 transition-colors"
          >
            {copy.nav.info}
          </button>
        </div>
      </footer>
    </div>
  );
};
