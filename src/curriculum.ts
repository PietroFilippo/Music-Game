import type { GameId } from './types';

interface CourseModule {
  id: string;
  number: number;
  games: readonly GameId[];
  /** Topics still to be built; shown as a preview under the module. */
  topicKeys: readonly string[];
}

// Modules 2–4 follow the proposed guitar-focused roadmap.
// Keep each game in one module so the menu and future progress summaries agree.
export const COURSE_MODULES: readonly CourseModule[] = [
  {
    id: 'foundations', number: 1,
    games: [
      'pauta-i', 'pauta-ii', 'claves', 'clave-sol', 'nome-notas',
      'notacao-alfabetica', 'nome-figuras', 'notas-descendentes',
      'propriedades-som', 'notas-teclado',
    ],
    topicKeys: [],
  },
  {
    id: 'fretboard', number: 2, games: ['cordas-afinacao', 'notas-braco', 'sustenidos-bemois', 'oitavas', 'intervalos', 'escalas', 'leitura-braco'],
    topicKeys: [],
  },
  {
    id: 'triads', number: 3, games: ['triades', 'inversoes-triades', 'arpejos-triades', 'triades-progressoes'],
    topicKeys: [],
  },
  {
    id: 'sevenths', number: 4, games: ['tetrades', 'tetrades-formacoes', 'arpejos-tetrades', 'tetrades-aplicacao'],
    topicKeys: [],
  },
  // Reading on the guitar (docs/ROADMAP.md, Module 5). Topic 9 ships with the
  // first phase; later phases insert topics 3–8 before it and add topic 10.
  {
    id: 'reading', number: 5, games: ['notas-graves', 'primeira-posicao', 'notas-agudas'],
    topicKeys: ['rests', 'eighths', 'dots-ties', 'time-signatures', 'key-signatures', 'measure-accidentals', 'fifth-position'],
  },
];

/**
 * The order Home suggests unplayed topics in: Modules 1 and 2, then Module 5
 * alongside Modules 3 and 4, since reading is the learner's main goal. After
 * Module 2 it alternates one reading topic with the next chord topic (Module 3,
 * then 4), starting with reading; when one side runs out, the other continues.
 * Module cards keep their numbers and order.
 */
export function practiceOrder(modules: readonly CourseModule[] = COURSE_MODULES): GameId[] {
  const games = (...ids: string[]) => modules.filter(m => ids.includes(m.id)).flatMap(m => m.games);
  const reading = games('reading');
  const chords = games('triads', 'sevenths');
  const alternated = Array.from({ length: Math.max(reading.length, chords.length) }, (_, i) => [reading[i], chords[i]])
    .flat().filter((id): id is GameId => id !== undefined);
  const placed = new Set<GameId>([...games('foundations', 'fretboard'), ...alternated]);
  // A module this order does not know yet still gets its topics suggested, last.
  const rest = modules.flatMap(m => m.games).filter(id => !placed.has(id));
  return [...games('foundations', 'fretboard'), ...alternated, ...rest];
}

export const PRACTICE_ORDER: readonly GameId[] = practiceOrder();
