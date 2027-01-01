export type SiteLocale = 'en' | 'fr' | 'es';

export interface SiteLocaleMeta {
  code: SiteLocale;
  label: string;
  nativeLabel: string;
  enabled: boolean;
}

export const DEFAULT_SITE_LOCALE: SiteLocale = 'en';

/**
 * Supported interface languages for the Home and Info pages.
 * Only English (`en`) is enabled today. To offer the site in another
 * language later, flip `enabled: true` and review its translations below.
 */
export const SITE_LOCALES: SiteLocaleMeta[] = [
  { code: 'en', label: 'English', nativeLabel: 'English', enabled: true },
  { code: 'fr', label: 'French', nativeLabel: 'Français', enabled: false },
  { code: 'es', label: 'Spanish', nativeLabel: 'Español', enabled: false },
];

export function getActiveSiteLocales(): SiteLocaleMeta[] {
  return SITE_LOCALES.filter((loc) => loc.enabled);
}

export interface SiteCopy {
  brandName: string;
  nav: {
    home: string;
    info: string;
    library: string;
    introduction: string;
    readChapter: string;
    quiz: string;
    appendix: string;
    alignAndEdit: string;
    signIn: string;
    newChapter: string;
    backToHome: string;
    booksLabel: string;
  };
  home: {
    kicker: string;
    headline: string;
    subheadline: string;
    primaryCta: string;
    secondaryCta: string;
    coursesHeading: string;
    coursesSubtitle: string;
    openCourseCta: string;
    chapterSingular: string;
    chapterPlural: string;
    levelsRange: string;
    futureCoursesNote: string;
    methodHeading: string;
    pillars: {
      title: string;
      body: string;
    }[];
    accessHeading: string;
    accessBody: string;
    accessCta: string;
    footerTagline: string;
  };
  info: {
    kicker: string;
    defaultTitle: string;
    defaultSubtitle: string;
    editButton: string;
    saveButton: string;
    savingButton: string;
    cancelButton: string;
    loadStarterButton: string;
    addSectionButton: string;
    exploreCoursesCta: string;
    emptyReaderMessage: string;
    hiddenLabel: string;
  };
  access: {
    chapterTierLabel: string;
    tierDefault: string;
    tierFree: string;
    tierPaid: string;
    tierHint: string;
    lockedTitle: string;
    lockedBody: string;
    backToFreeChapters: string;
  };
}

export const SITE_COPY: Record<SiteLocale, SiteCopy> = {
  en: {
    brandName: 'Language Workshop',
    nav: {
      home: 'Home',
      info: 'Info',
      library: 'Library',
      introduction: 'Introduction',
      readChapter: 'Read Chapter',
      quiz: 'Chapter Quiz',
      appendix: 'Appendix',
      alignAndEdit: 'Align & Edit',
      signIn: 'Sign In',
      newChapter: 'New Chapter',
      backToHome: 'All Courses',
      booksLabel: 'Books',
    },
    home: {
      kicker: 'Interlinear Graded Readers · Original Stories',
      headline: 'Read real stories in a new language without losing the thread.',
      subheadline:
        'Language Workshop pairs word-by-word and phrase-by-phrase inline translations with slow and natural paced audio, word highlighting, and structured chapter exercises.',
      primaryCta: 'Explore French Books',
      secondaryCta: 'How It Works & Info',
      coursesHeading: 'Available Book Series',
      coursesSubtitle:
        'Choose a language pair to browse its graded books, acts, chapters, audio recordings, and end-of-chapter quizzes.',
      openCourseCta: 'Open Books',
      chapterSingular: 'chapter',
      chapterPlural: 'chapters',
      levelsRange: 'Flexible CEFR series',
      futureCoursesNote:
        'Built to expand — additional language pairs (such as English for French speakers and Spanish) can be added here as they become available.',
      methodHeading: 'How Language Workshop Is Built',
      pillars: [
        {
          title: '01. Interlinear Reading',
          body: 'See the meaning directly above each word or phrase as you read, then switch inline translations off and tap individual segments only when you need a hint.',
        },
        {
          title: '02. Slow & Natural Audio',
          body: 'Listen to slow, learner-friendly narration or natural native pace while following along with optional live word highlighting and smooth auto-scrolling.',
        },
        {
          title: '03. Active Practice',
          body: 'Reinforce each chapter with comprehension checks, drag-and-drop vocabulary exercises, flexible grammar notes, and guided writing feedback.',
        },
      ],
      accessHeading: 'Start Free, Grow at Your Own Pace',
      accessBody:
        'The platform is organized so introductory chapters can be offered free as previews while full book access can be expanded into a subscription plan in the future. Read the Info page once for the full method guide that applies across every book.',
      accessCta: 'Read the Full Info Guide',
      footerTagline: 'Graded interlinear reading, audio, and workbook practice.',
    },
    info: {
      kicker: 'Language Workshop · Method & Guide',
      defaultTitle: 'How Language Workshop Works',
      defaultSubtitle:
        'One shared guide covering interlinear reading, audio sync, CEFR levels, and study habits across all book series.',
      editButton: 'Edit Info Page',
      saveButton: 'Save Info Page',
      savingButton: 'Saving...',
      cancelButton: 'Cancel',
      loadStarterButton: 'Load Starter Guide',
      addSectionButton: 'Add Section',
      exploreCoursesCta: 'Browse Available Books',
      emptyReaderMessage: 'Site guide sections will appear here once published.',
      hiddenLabel: 'Hidden from readers',
    },
    access: {
      chapterTierLabel: 'Access Tier (Future Subscriptions)',
      tierDefault: 'Default (Chapter 1 free)',
      tierFree: 'Always Free Preview',
      tierPaid: 'Subscribers Only',
      tierHint: 'Subscriptions are currently disabled, so all chapters are open to readers right now.',
      lockedTitle: 'Subscriber Chapter',
      lockedBody:
        'The opening chapter of each book is available as a free preview. Subscribe to unlock the remaining chapters and full exercises.',
      backToFreeChapters: 'Return to Book Library',
    },
  },
  // Starter scaffolds for future site languages (kept disabled in SITE_LOCALES until ready)
  fr: {
    brandName: 'Language Workshop',
    nav: {
      home: 'Accueil',
      info: 'Infos',
      library: 'Bibliothèque',
      introduction: 'Introduction',
      readChapter: 'Lire le chapitre',
      quiz: 'Exercices',
      appendix: 'Annexe',
      alignAndEdit: 'Aligner & Modifier',
      signIn: 'Connexion',
      newChapter: 'Nouveau chapitre',
      backToHome: 'Tous les cours',
      booksLabel: 'Livres',
    },
    home: {
      kicker: 'Lectures progressives interlinéaires · A1 à C2',
      headline: 'Lisez de vraies histoires dans une nouvelle langue sans perdre le fil.',
      subheadline:
        'Language Workshop associe des traductions mot à mot et phrase par phrase à un audio lent et naturel, un surlignage synchronisé et des exercices structurés.',
      primaryCta: 'Découvrir les livres',
      secondaryCta: 'Comment ça marche',
      coursesHeading: 'Séries de livres disponibles',
      coursesSubtitle:
        'Choisissez une paire de langues pour parcourir les livres progressifs A1–C2, les chapitres, l’audio et les exercices.',
      openCourseCta: 'Ouvrir les livres',
      chapterSingular: 'chapitre',
      chapterPlural: 'chapitres',
      levelsRange: 'A1 – C2 · 12 volumes',
      futureCoursesNote:
        'Conçu pour évoluer — d’autres paires de langues seront ajoutées ici au fil du temps.',
      methodHeading: 'La méthode Language Workshop',
      pillars: [
        {
          title: '01. Lecture interlinéaire',
          body: 'Consultez la traduction directement au-dessus de chaque mot ou groupe de mots, puis masquez-la pour lire naturellement.',
        },
        {
          title: '02. Audio lent & naturel',
          body: 'Écoutez une narration lente ou à rythme naturel avec surlignage synchronisé et défilement automatique en option.',
        },
        {
          title: '03. Pratique active',
          body: 'Consolidez chaque chapitre grâce aux exercices de compréhension, vocabulaire, grammaire et expression écrite.',
        },
      ],
      accessHeading: 'Commencez gratuitement, progressez à votre rythme',
      accessBody:
        'Le premier chapitre de chaque livre peut être proposé gratuitement tandis que les chapitres suivants seront débloqués par abonnement à l’avenir.',
      accessCta: 'Lire le guide complet',
      footerTagline: 'Lecture interlinéaire, audio et cahier d’exercices.',
    },
    info: {
      kicker: 'Language Workshop · Guide',
      defaultTitle: 'Comment fonctionne Language Workshop',
      defaultSubtitle: 'Un guide commun à toutes les séries de livres.',
      editButton: 'Modifier la page',
      saveButton: 'Enregistrer',
      savingButton: 'Enregistrement...',
      cancelButton: 'Annuler',
      loadStarterButton: 'Charger le guide de départ',
      addSectionButton: 'Ajouter une section',
      exploreCoursesCta: 'Voir les livres',
      emptyReaderMessage: 'Le guide apparaîtra ici une fois publié.',
      hiddenLabel: 'Masqué aux lecteurs',
    },
    access: {
      chapterTierLabel: 'Accès (abonnements futurs)',
      tierDefault: 'Par défaut (chapitre 1 gratuit)',
      tierFree: 'Aperçu toujours gratuit',
      tierPaid: 'Abonnés uniquement',
      tierHint: 'Les abonnements sont actuellement désactivés : tous les chapitres sont ouverts.',
      lockedTitle: 'Chapitre réservé aux abonnés',
      lockedBody: 'Le premier chapitre de chaque livre est gratuit.',
      backToFreeChapters: 'Retour à la bibliothèque',
    },
  },
  es: {
    brandName: 'Language Workshop',
    nav: {
      home: 'Inicio',
      info: 'Información',
      library: 'Biblioteca',
      introduction: 'Introducción',
      readChapter: 'Leer capítulo',
      quiz: 'Ejercicios',
      appendix: 'Apéndice',
      alignAndEdit: 'Alinear y editar',
      signIn: 'Iniciar sesión',
      newChapter: 'Nuevo capítulo',
      backToHome: 'Todos los cursos',
      booksLabel: 'Libros',
    },
    home: {
      kicker: 'Lecturas graduadas interlineales · A1 a C2',
      headline: 'Lee historias reales en otro idioma sin perder el hilo.',
      subheadline:
        'Language Workshop combina traducciones interlineales palabra por palabra y frase por frase con audio lento y natural, resaltado sincronizado y ejercicios guiados.',
      primaryCta: 'Explorar libros',
      secondaryCta: 'Cómo funciona',
      coursesHeading: 'Series de libros disponibles',
      coursesSubtitle:
        'Elige un par de idiomas para explorar sus libros A1–C2, capítulos, audios y ejercicios.',
      openCourseCta: 'Abrir libros',
      chapterSingular: 'capítulo',
      chapterPlural: 'capítulos',
      levelsRange: 'A1 – C2 · 12 tomos',
      futureCoursesNote:
        'Preparado para crecer: pronto podrán añadirse nuevos pares de idiomas.',
      methodHeading: 'Cómo está diseñado Language Workshop',
      pillars: [
        {
          title: '01. Lectura interlineal',
          body: 'Ve el significado encima de cada palabra o frase y ocúltalo cuando quieras leer de forma natural.',
        },
        {
          title: '02. Audio lento y natural',
          body: 'Escucha a ritmo lento o natural con resaltado opcional y desplazamiento automático.',
        },
        {
          title: '03. Práctica activa',
          body: 'Refuerza cada capítulo con comprensión, vocabulario, gramática y escritura.',
        },
      ],
      accessHeading: 'Empieza gratis y avanza a tu ritmo',
      accessBody:
        'La plataforma está preparada para ofrecer el primer capítulo de cada libro gratis y el resto mediante suscripción en el futuro.',
      accessCta: 'Leer la guía completa',
      footerTagline: 'Lectura interlineal, audio y cuaderno de ejercicios.',
    },
    info: {
      kicker: 'Language Workshop · Guía',
      defaultTitle: 'Cómo funciona Language Workshop',
      defaultSubtitle: 'Una guía compartida para todas las colecciones.',
      editButton: 'Editar página',
      saveButton: 'Guardar',
      savingButton: 'Guardando...',
      cancelButton: 'Cancelar',
      loadStarterButton: 'Cargar guía inicial',
      addSectionButton: 'Añadir sección',
      exploreCoursesCta: 'Explorar libros',
      emptyReaderMessage: 'La guía aparecerá aquí cuando se publique.',
      hiddenLabel: 'Oculto para lectores',
    },
    access: {
      chapterTierLabel: 'Nivel de acceso (suscripciones futuras)',
      tierDefault: 'Predeterminado (capítulo 1 gratis)',
      tierFree: 'Vista previa gratuita',
      tierPaid: 'Solo suscriptores',
      tierHint: 'Las suscripciones están desactivadas actualmente: todos los capítulos están abiertos.',
      lockedTitle: 'Capítulo para suscriptores',
      lockedBody: 'El primer capítulo de cada libro es gratuito.',
      backToFreeChapters: 'Volver a la biblioteca',
    },
  },
};

export function getSiteCopy(locale: SiteLocale = DEFAULT_SITE_LOCALE): SiteCopy {
  return SITE_COPY[locale] || SITE_COPY[DEFAULT_SITE_LOCALE];
}
