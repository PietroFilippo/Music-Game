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
