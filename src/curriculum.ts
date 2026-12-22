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
  // Reading on the guitar (docs/ROADMAP.md, Module 5). Topic 9 shipped with
  // the first phase; topics 3–6 went before it, 7–8 will too, and topic 10 comes last.
  {
    id: 'reading', number: 5,
    games: ['notas-graves', 'primeira-posicao', 'pausas', 'colcheias', 'ponto-ligadura', 'formulas-compasso', 'notas-agudas', 'quinta-posicao'],
    topicKeys: ['key-signatures', 'measure-accidentals'],
  },
];

/**
 * The next topic Home suggests among the unplayed ones. Modules 1 and 2 come
 * first, in order. After them, Module 5 runs alongside Modules 3 and 4 instead
 * of after them, since reading is the learner's main goal: while both sides
 * have unplayed topics, the suggestion comes from the side not played most
 * recently (reading when neither has been played, or both at once), taking
 * that side's first unplayed topic (Module 3 before 4). When one side runs
 * out, the other continues. Module cards keep their numbers and order.
 *
 * `lastPlayed` gives a played topic's last play date (ISO, possibly '') and
 * undefined for a topic never played.
 */
export function nextUnplayed(
  lastPlayed: (id: GameId) => string | undefined, modules: readonly CourseModule[] = COURSE_MODULES,
): GameId | undefined {
  const games = (...ids: string[]) => modules.filter(m => ids.includes(m.id)).flatMap(m => m.games);
  const unplayed = (ids: readonly GameId[]) => ids.filter(id => lastPlayed(id) === undefined);
  const basics = unplayed(games('foundations', 'fretboard'));
  if (basics.length) return basics[0];
  const reading = games('reading');
  const chords = games('triads', 'sevenths');
  const [nextReading] = unplayed(reading);
  const [nextChord] = unplayed(chords);
  if (nextReading && nextChord) {
    const latest = (ids: readonly GameId[]) => ids.map(lastPlayed).filter((d): d is string => !!d).sort().pop() ?? '';
    return latest(reading) <= latest(chords) ? nextReading : nextChord;
  }
  // A module this order does not know yet still gets its topics suggested, last.
  return nextReading ?? nextChord ?? unplayed(modules.flatMap(m => m.games))[0];
}

/** The order of topics a learner who always follows the suggestion plays in. */
export function practiceOrder(modules: readonly CourseModule[] = COURSE_MODULES): GameId[] {
  const played = new Map<GameId, string>();
  for (let next = nextUnplayed(id => played.get(id), modules); next; next = nextUnplayed(id => played.get(id), modules)) {
    played.set(next, new Date(Date.UTC(2026, 0, 1) + played.size * 60_000).toISOString());
  }
  return [...played.keys()];
}
