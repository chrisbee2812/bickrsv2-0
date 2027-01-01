import type { Chapter } from '../types';
import { uid } from '../utils/textAlignment';

export function buildSampleA1Chapter(ownerId: string): Chapter {
  return {
    id: uid('ch_sample'),
    ownerId,
    title: 'Un matin à Lyon',
    subtitle: 'Premier chapitre — Au café du coin avec Camille',
    level: 'A1',
    part: 1,
    chapterNumber: 1,
    frenchRawText:
      "Le matin, Camille marche vite vers le petit café près de la rivière. Il fait frais mais le soleil brille déjà dans le ciel bleu.\n\nElle entre dans le café et sourit au serveur. « Bonjour ! Je voudrais un café crème et un croissant chaud, s'il vous plaît », dit-elle poliment. Il y a une table libre près de la fenêtre, alors Camille s'assoit et ouvre son livre préféré.",
    englishRawText:
      'In the morning, Camille walks quickly toward the small café near the river. It is cool, yet the sun is already shining in the blue sky.\n\nShe enters the café and smiles at the waiter. "Hello! I would like a coffee with cream and a warm croissant, please," she says politely. There is a free table near the window, so Camille sits down and opens her favorite book.',
    paragraphs: [
      {
        id: 'p_1',
        tokens: [
          { id: 't_1', fr: 'Le matin,', en: 'In the morning,' },
          { id: 't_2', fr: 'Camille', en: 'Camille' },
          { id: 't_3', fr: 'marche', en: 'walks' },
          { id: 't_4', fr: 'vite', en: 'quickly' },
          { id: 't_5', fr: 'vers', en: 'toward' },
          { id: 't_6', fr: 'le petit café', en: 'the small café' },
          { id: 't_7', fr: 'près de', en: 'near' },
          { id: 't_8', fr: 'la rivière.', en: 'the river.' },
          { id: 't_9', fr: 'Il fait frais', en: 'It is cool' },
          { id: 't_10', fr: 'mais', en: 'but' },
          { id: 't_11', fr: 'le soleil', en: 'the sun' },
          { id: 't_12', fr: 'brille déjà', en: 'is already shining' },
          { id: 't_13', fr: 'dans', en: 'in' },
          { id: 't_14', fr: 'le ciel bleu.', en: 'the blue sky.' },
        ],
      },
      {
        id: 'p_2',
        tokens: [
          { id: 't_15', fr: 'Elle', en: 'She' },
          { id: 't_16', fr: 'entre dans', en: 'enters' },
          { id: 't_17', fr: 'le café', en: 'the café' },
          { id: 't_18', fr: 'et', en: 'and' },
          { id: 't_19', fr: 'sourit', en: 'smiles' },
          { id: 't_20', fr: 'au serveur.', en: 'at the waiter.' },
          { id: 't_21', fr: '« Bonjour !', en: '"Hello!' },
          { id: 't_22', fr: 'Je voudrais', en: 'I would like' },
          { id: 't_23', fr: 'un café crème', en: 'a coffee with cream' },
          { id: 't_24', fr: 'et', en: 'and' },
          { id: 't_25', fr: 'un croissant chaud,', en: 'a warm croissant,' },
          { id: 't_26', fr: "s'il vous plaît »,", en: 'please,"' },
          { id: 't_27', fr: 'dit-elle', en: 'she says' },
          { id: 't_28', fr: 'poliment.', en: 'politely.' },
          { id: 't_29', fr: 'Il y a', en: 'There is' },
          { id: 't_30', fr: 'une table libre', en: 'a free table' },
          { id: 't_31', fr: 'près de', en: 'near' },
          { id: 't_32', fr: 'la fenêtre,', en: 'the window,' },
          { id: 't_33', fr: 'alors', en: 'so' },
          { id: 't_34', fr: 'Camille', en: 'Camille' },
          { id: 't_35', fr: "s'assoit", en: 'sits down' },
          { id: 't_36', fr: 'et', en: 'and' },
          { id: 't_37', fr: 'ouvre', en: 'opens' },
          { id: 't_38', fr: 'son livre préféré.', en: 'her favorite book.' },
        ],
      },
    ],
    enabledSections: {
      comprehension: true,
      reponds: true,
      choixMultiple: true,
      comprehensionChooseForm: false,
      vocabMatching: true,
      completez: true,
      association: true,
      categories: true,
      usefulExpressions: true,
      grammarLesson: true,
      grammarExercises: true,
      transformation: true,
      chooseForm: true,
      written: true,
      reviewPrevious: false,
      miniMission: false,
      afterArticle: true,
    },
    exercises: {
      comprehension: [
        {
          id: 'tf_1',
          statement: 'Camille marche lentement vers le café.',
          isTrue: false,
          explanation: 'Le texte dit : « Camille marche vite ».',
        },
        {
          id: 'tf_2',
          statement: 'Le petit café se trouve près de la rivière.',
          isTrue: true,
          explanation: 'Oui, le café est « près de la rivière ».',
        },
        {
          id: 'tf_3',
          statement: 'Camille commande un thé vert et une tartine.',
          isTrue: false,
          explanation: 'Elle commande un café crème et un croissant chaud.',
        },
      ],
      reponds: [
        {
          id: 'rq_1',
          question: 'Quel temps fait-il ce matin-là à Lyon ?',
          sampleAnswer: 'Il fait frais, mais le soleil brille dans le ciel bleu.',
        },
        {
          id: 'rq_2',
          question: 'Où Camille s’assoit-elle dans le café, et que fait-elle ensuite ?',
          sampleAnswer: 'Elle s’assoit à une table libre près de la fenêtre et elle ouvre son livre préféré.',
        },
      ],
      choixMultiple: [
        {
          id: 'mc_1',
          question: 'À qui Camille sourit-elle en entrant ?',
          options: ['Au serveur', 'À son amie', 'Au boulanger', 'À son voisin'],
          correctIndex: 0,
        },
        {
          id: 'mc_2',
          question: 'Comment Camille parle-t-elle au serveur ?',
          options: ['Rapidement', 'Poliment', 'Tristement', 'Fortement'],
          correctIndex: 1,
        },
        {
          id: 'mc_3',
          question: 'Que commande-t-elle avec son café crème ?',
          options: [
            'Un pain au chocolat',
            'Une brioche fraîche',
            'Un croissant chaud',
            'Une tartine beurrée',
          ],
          correctIndex: 2,
        },
      ],
      comprehensionChooseForm: [],
      vocabMatching: [
        { id: 'vm_1', french: 'la rivière', english: 'the river' },
        { id: 'vm_2', french: 'le serveur', english: 'the waiter' },
        { id: 'vm_3', french: 'la fenêtre', english: 'the window' },
        { id: 'vm_4', french: 'le soleil', english: 'the sun' },
        { id: 'vm_5', french: 'poliment', english: 'politely' },
      ],
      completez: {
        allowWordReuse: false,
        wordBank: ['marche', 'fenêtre', 'chaud', 'rivière', 'ouvre', 'soleil'],
        items: [
          {
            id: 'cp_1',
            sentenceWithBlank: 'Le café est près de la ___ et le ___ brille.',
            answer: 'rivière',
            answers: ['rivière', 'soleil'],
          },
          { id: 'cp_2', sentenceWithBlank: 'Camille commande un croissant ___.', answer: 'chaud', answers: ['chaud'] },
          { id: 'cp_3', sentenceWithBlank: 'Elle trouve une table libre près de la ___.', answer: 'fenêtre', answers: ['fenêtre'] },
          { id: 'cp_4', sentenceWithBlank: 'Puis elle ___ son livre préféré.', answer: 'ouvre', answers: ['ouvre'] },
        ],
      },
      association: [
        {
          id: 'as_1',
          word: 'le serveur',
          descriptionFr: 'La personne qui travaille dans un café et apporte les boissons.',
        },
        {
          id: 'as_2',
          word: 'le croissant',
          descriptionFr: 'Une pâtisserie française en forme de lune qu’on mange souvent au petit déjeuner.',
        },
        {
          id: 'as_3',
          word: 'la fenêtre',
          descriptionFr: 'Une ouverture dans un mur qui laisse entrer la lumière du soleil.',
        },
      ],
      categories: {
        categoryNames: ['Noms', 'Verbes', 'Adjectifs & Adverbes'],
        items: [
          { id: 'cat_1', word: 'rivière', category: 'Noms' },
          { id: 'cat_2', word: 'croissant', category: 'Noms' },
          { id: 'cat_3', word: 'marche', category: 'Verbes' },
          { id: 'cat_4', word: 'sourit', category: 'Verbes' },
          { id: 'cat_5', word: 'vite', category: 'Adjectifs & Adverbes' },
          { id: 'cat_6', word: 'poliment', category: 'Adjectifs & Adverbes' },
        ],
      },
      usefulExpressions: [
        {
          id: 'ue_1',
          french: 'Je voudrais...',
          english: 'I would like...',
          note: 'Polite form used when ordering in a café or shop.',
        },
        {
          id: 'ue_2',
          french: "s'il vous plaît",
          english: 'please',
          note: 'Formal / polite request phrase.',
        },
        {
          id: 'ue_3',
          french: 'Il y a',
          english: 'There is / There are',
          note: 'Invariable expression for stating existence.',
        },
        {
          id: 'ue_4',
          french: 'Il fait frais',
          english: 'It is cool (weather)',
          note: 'Weather expressions use il fait + adjective.',
        },
      ],
      grammarLesson: [
        {
          id: 'gr_1',
          title: 'Polite Ordering with « vouloir » (Conditionnel : je voudrais)',
          explanation: '',
          blocks: [
            {
              id: 'gr_blk_1',
              type: 'paragraph',
              text: 'In French, using the present tense « je veux » (I want) with a stranger or waiter sounds abrupt. Instead, use the conditional « je voudrais » (I would like) followed by « s’il vous plaît ».',
            },
            {
              id: 'gr_blk_2',
              type: 'table',
              hasHeader: true,
              headers: ['Pronom', 'Présent (direct)', 'Conditionnel (poli)'],
              rows: [
                { cells: ['Je', 'veux', 'voudrais'] },
                { cells: ['Tu', 'veux', 'voudrais'] },
                { cells: ['Il / Elle', 'veut', 'voudrait'] },
                { cells: ['Nous', 'voulons', 'voudrions'] },
                { cells: ['Vous', 'voulez', 'voudriez'] },
              ],
            },
          ],
          examples: [
            { id: 'ex_1', fr: "Je voudrais un café crème, s'il vous plaît.", en: 'I would like a coffee with cream, please.' },
            { id: 'ex_2', fr: 'Nous voudrions une table près de la fenêtre.', en: 'We would like a table near the window.' },
          ],
        },
      ],
      grammarExercises: [
        {
          id: 'ge_1',
          sentenceWithBlank: 'Bonjour monsieur, je ___ un thé chaud, s’il vous plaît.',
          answer: 'voudrais',
          hint: 'vouloir (conditionnel de politesse)',
        },
        {
          id: 'ge_2',
          sentenceWithBlank: 'Camille ___ dans le café et regarde autour d’elle.',
          answer: 'entre',
          hint: 'entrer (présent, 3e personne du singulier)',
        },
        {
          id: 'ge_3',
          sentenceWithBlank: 'Le soleil ___ dans le ciel bleu.',
          answer: 'brille',
          hint: 'briller (présent)',
        },
      ],
      transformation: [
        {
          id: 'tr_1',
          instruction: 'Passez au passé composé (Change to passé composé)',
          sourceSentence: 'Camille entre dans le café.',
          targetAnswer: 'Camille est entrée dans le café.',
        },
        {
          id: 'tr_2',
          instruction: 'Passez au futur proche (aller + infinitif)',
          sourceSentence: 'Elle ouvre son livre préféré.',
          targetAnswer: 'Elle va ouvrir son livre préféré.',
        },
      ],
      chooseForm: [
        {
          id: 'cf_1',
          sentenceWithBlank: 'Ce croissant est ___ que celui d’hier.',
          options: ['meilleur', 'mieux'],
          correctOption: 'meilleur',
          explanation: '« Meilleur » modifies a noun (croissant), whereas « mieux » modifies a verb.',
        },
        {
          id: 'cf_2',
          sentenceWithBlank: 'Camille parle français ___ chaque matin.',
          options: ['meilleur', 'mieux'],
          correctOption: 'mieux',
          explanation: '« Mieux » is an adverb modifying the verb « parle ».',
        },
      ],
      written: [
        {
          id: 'wr_1',
          prompt: 'Décrivez votre matin idéal dans un café (où vous êtes, le temps qu’il fait, et ce que vous commandez).',
          guidance: 'Utilisez « Il fait... », « Je voudrais... », et deux adjectifs.',
          minWords: 20,
          maxWords: 30,
          modelResponse:
            'Le matin, il fait beau et chaud. Je marche vers un petit café calme. Je voudrais un chocolat chaud et un croissant frais, s’il vous plaît.',
        },
        {
          id: 'wr_2',
          prompt: 'Inventez un court dialogue (4 répliques) entre un client et un serveur dans un café français.',
          guidance: 'Commencez par « Bonjour » et terminez par « Merci beaucoup ».',
          minWords: 20,
          maxWords: 30,
          modelResponse:
            '— Bonjour ! Je voudrais un café noir, s’il vous plaît.\n— Bien sûr, voici votre café.\n— Merci beaucoup ! Bonne journée.\n— À vous aussi !',
        },
      ],
    },
  };
}
