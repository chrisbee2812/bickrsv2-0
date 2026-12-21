import type { BookIntroSection } from '../types';
import { uid } from '../utils/textAlignment';

export function buildBookOneIntroTemplate(): BookIntroSection[] {
  return [
    {
      id: uid('intro'),
      title: 'Welcome to a New Way of Reading French',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Welcome to **dual-reading French**. Instead of flipping back and forth to a dictionary on every line, you read real French prose with the **English meaning aligned directly above** each word or phrase.',
        },
        {
          id: uid('blk'),
          type: 'interlinear',
          caption: 'Dual-Reading Format — English gloss above French prose',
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
      id: uid('intro'),
      title: 'How It Works',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Read each chapter twice: first with the **inline translation turned on** to absorb vocabulary effortlessly in context, then with the **translation toggled off** to test your natural reading flow.',
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'What Is Interlinear Reading?',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Interlinear reading places a smaller **word-by-word or phrase-by-phrase translation** directly above the French text so your eyes absorb meaning and French sentence structure together.',
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'Why This Method Works',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'list',
          ordered: false,
          items: [
            '**Zero dictionary friction:** Keep momentum through full paragraphs without losing the story thread.',
            '**Natural phrasing:** Multi-word expressions like **il y a** or **près de** stay grouped together so you learn real French chunks.',
            '**Active recall:** Toggle translations off on your second pass and complete the end-of-chapter exercises.',
          ],
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'How the Series Works',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'The series progresses systematically from **A1 Part 1** through **C2 Part 2**, with two books per CEFR level.',
        },
        {
          id: uid('blk'),
          type: 'table',
          hasHeader: true,
          headers: ['Level', 'Parts', 'Focus'],
          rows: [
            { cells: ['**A1 – A2**', 'Part 1 & Part 2', 'Everyday foundations, present, past & future'] },
            { cells: ['**B1 – B2**', 'Part 1 & Part 2', 'Independent stories, opinions & complex prose'] },
            { cells: ['**C1 – C2**', 'Part 1 & Part 2', 'Subtle idioms, rhetoric & literary mastery'] },
          ],
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'Who It Is For',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Designed for self-guided learners, returning students, and readers who want structured **graded stories** paired with targeted grammar and comprehension practice.',
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'How the Book Is Organised',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'list',
          ordered: true,
          items: [
            '**Book Introduction** — orientation, characters, and study plan.',
            '**Aligned Chapters** — French stories with toggleable inline English glosses.',
            '**End-of-Chapter Quizzes** — comprehension, vocabulary, grammar, and writing practice.',
          ],
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'The Story and Chapters Overview',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Add a summary of the chapters and recurring narrative arc for this book here.',
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'Meet the Characters',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'table',
          hasHeader: true,
          headers: ['Character', 'Role'],
          rows: [
            { cells: ['**Camille**', 'Young architect living in Lyon who loves morning cafés and sketching.'] },
          ],
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'What You Will Learn',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'list',
          ordered: false,
          items: [
            'Core everyday greetings and **polite café ordering** (*Je voudrais...*).',
            'Essential present-tense verbs and weather expressions.',
            'High-frequency nouns, prepositions of place, and descriptive adjectives.',
          ],
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'How to Use the Book',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Start with **Inline Translation: On**, read aloud to connect sound and meaning, then switch **Inline Translation: Off** and tap unfamiliar words only when needed before tackling the chapter quiz.',
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'Study Schedule',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'table',
          hasHeader: true,
          headers: ['Day', 'Activity'],
          rows: [
            { cells: ['**Day 1**', 'Read chapter with inline English on + review Useful Expressions'] },
            { cells: ['**Day 2**', 'Re-read in French only + complete Comprehension & Vocabulary'] },
            { cells: ['**Day 3**', 'Study Grammar notes + complete Transformation & Written prompts'] },
          ],
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'A Note on the Interlinear Format',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'English glosses reflect **meaning in context** rather than rigid literal word order so French idioms remain natural and understandable.',
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'After This Book',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Once you finish this part, continue directly to the next book in the series (**Part 2** or the next CEFR level) to expand your active vocabulary and tense range.',
        },
      ],
    },
    {
      id: uid('intro'),
      title: 'Begin Your Journey',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: '**Bonne lecture !** Turn to Chapter 1 whenever you are ready to begin.',
        },
      ],
    },
  ];
}

export function buildBookAppendixTemplate(): BookIntroSection[] {
  return [
    {
      id: uid('appx'),
      title: 'Appendix A — Quick Grammar Reference',
      subheading: 'Key structures and rules covered in this book',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'paragraph',
          text: 'Use this section for concise **grammar summaries** and side-by-side comparisons from the chapters.',
        },
        {
          id: uid('blk'),
          type: 'table',
          hasHeader: true,
          headers: ['Pattern', 'French Example', 'English Meaning'],
          rows: [
            { cells: ['**Il y a**', 'Il y a un café.', 'There is a café.'] },
          ],
        },
      ],
    },
    {
      id: uid('appx'),
      title: 'Appendix B — Verb Conjugation Tables',
      subheading: 'Essential verbs and irregular forms',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'table',
          hasHeader: true,
          headers: ['Pronoun', 'aller (to go)', 'avoir (to have)'],
          rows: [
            { cells: ['je', '**vais**', '**ai**'] },
            { cells: ['tu', '**vas**', '**as**'] },
            { cells: ['il / elle / on', '**va**', '**a**'] },
          ],
        },
      ],
    },
    {
      id: uid('appx'),
      title: 'Appendix C — Book Vocabulary Index',
      subheading: 'Core words and useful expressions for revision',
      enabled: true,
      blocks: [
        {
          id: uid('blk'),
          type: 'list',
          ordered: false,
          items: [
            '**le matin** — the morning',
            '**près de** — near',
            '**toujours** — always / still',
          ],
        },
      ],
    },
  ];
}
