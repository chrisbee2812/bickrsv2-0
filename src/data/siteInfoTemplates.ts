import type { BookIntroSection } from '../types';
import { uid } from '../utils/textAlignment';

/**
 * Shared site-wide guide sections moved out of individual books so
 * method, audio, CEFR structure, and study tips only need to be maintained once.
 */
export function buildDefaultSiteInfoSections(): BookIntroSection[] {
  return [
    {
      id: uid('info'),
      title: 'Welcome to Language Workshop',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Welcome to **Language Workshop** — a dual-reading approach to learning languages through graded stories. Instead of flipping back and forth to a dictionary on every line, you read real prose with the **meaning aligned directly above** each word or phrase.',
        },
        {
          id: uid('blk'),
          type: 'interlinear',
          caption: 'Example Interlinear Format — translation above the target language',
          tokens: [
            { id: uid('tok'), fr: 'Le matin,', en: 'In the morning,' },
            { id: uid('tok'), fr: 'Camille', en: 'Camille' },
            { id: uid('tok'), fr: 'marche vite', en: 'walks quickly' },
            { id: uid('tok'), fr: 'vers', en: 'toward' },
            { id: uid('tok'), fr: 'le petit café.', en: 'the small café.' },
          ],
        },
      ],
    },
    {
      id: uid('info'),
      title: 'How Interlinear Reading Works',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Interlinear reading places a compact **word-by-word or phrase-by-phrase gloss** directly above the story text so your eyes absorb meaning and natural sentence structure together.',
        },
        {
          id: uid('blk'),
          type: 'list',
          ordered: false,
          items: [
            '**Zero dictionary friction:** Keep momentum through full paragraphs without losing the story thread.',
            '**Natural phrasing:** Idioms and multi-word expressions stay grouped together so you learn real chunks of language.',
            '**Active recall:** Toggle inline translations off on your second pass and tap individual words only when you need a reminder.',
          ],
        },
      ],
    },
    {
      id: uid('info'),
      title: 'Using Slow & Natural Audio',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Each chapter supports two optional audio tracks inside the player bar: a **Slow** pace recording for careful listening and a **Normal** pace recording for natural fluency.',
        },
        {
          id: uid('blk'),
          type: 'list',
          ordered: false,
          items: [
            'Use the **Highlight** toggle inside the audio bar to turn live word-by-word highlighting on or off while listening.',
            'Use **Auto-scroll** to let the page follow along automatically during playback.',
            'Click any synced word in inline translation mode to jump the audio straight to that moment.',
          ],
        },
      ],
    },
    {
      id: uid('info'),
      title: 'How the CEFR Series Is Organized',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Every language course progresses from **A1 Part 1** through **C2 Part 2**, with two books per CEFR level so vocabulary and grammar build smoothly.',
        },
        {
          id: uid('blk'),
          type: 'table',
          hasHeader: true,
          headers: ['Level', 'Books', 'Focus'],
          rows: [
            { cells: ['**A1 – A2**', 'Part 1 & Part 2', 'Everyday foundations, present, past & future'] },
            { cells: ['**B1 – B2**', 'Part 1 & Part 2', 'Independent stories, opinions & complex prose'] },
            { cells: ['**C1 – C2**', 'Part 1 & Part 2', 'Subtle idioms, rhetoric & literary mastery'] },
          ],
        },
      ],
    },
    {
      id: uid('info'),
      title: 'Recommended Study Routine',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'table',
          hasHeader: true,
          headers: ['Pass', 'Recommended Activity'],
          rows: [
            { cells: ['**Pass 1**', 'Read with Inline Translation **On** (and optionally listen at **Slow** pace).'] },
            { cells: ['**Pass 2**', 'Turn Inline Translation **Off**, listen at **Normal** pace, and tap unfamiliar words only when needed.'] },
            { cells: ['**Pass 3**', 'Complete the end-of-chapter quiz: comprehension, vocabulary, grammar, and guided writing.'] },
          ],
        },
      ],
    },
    {
      id: uid('info'),
      title: 'Free Previews & Future Subscriptions',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Language Workshop is structured to support **free preview chapters** (such as Chapter 1 of each book) alongside full-access **subscriptions** in the future as the library grows.',
        },
      ],
    },
  ];
}
