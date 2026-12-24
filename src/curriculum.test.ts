import { describe, expect, it } from 'vitest';
import { COURSE_MODULES, nextUnplayed, practiceOrder } from './curriculum';
import { GAME_IDS, type GameId } from './types';

const module = (id: string, number: number, games: string[]) => ({ id, number, games: games as GameId[], topicKeys: [] });
const [foundations, fretboard] = COURSE_MODULES;
const BASICS = [...foundations.games, ...fretboard.games];
const CHARTS = [
  'semicolcheias', 'colcheia-pontuada', 'articulacoes', 'tercinas', 'swing',
  'ligados-bends', 'cifras-ritmo', 'repeticoes', 'partitura-inteira',
];

/** Plays topics in the given order, a minute apart, and returns their last-play lookup. */
function playedInOrder(ids: GameId[]) {
  const dates = new Map(ids.map((id, i) => [id, new Date(Date.UTC(2026, 9, 1) + i * 60_000).toISOString()]));
  return (id: GameId) => dates.get(id);
}

describe('course modules', () => {
  it('puts every game in exactly one module, numbered in order', () => {
    const games = COURSE_MODULES.flatMap(m => m.games);
    expect([...games].sort()).toEqual([...GAME_IDS].sort());
    expect(COURSE_MODULES.map(m => m.number)).toEqual([1, 2, 3, 4, 5, 6]);
  });

  it('lists Module 5 with its ten topics in course order', () => {
    expect(COURSE_MODULES.find(m => m.id === 'reading')).toEqual({
      id: 'reading', number: 5,
      games: ['notas-graves', 'primeira-posicao', 'pausas', 'colcheias', 'ponto-ligadura', 'formulas-compasso',
        'armaduras', 'acidentes-compasso', 'notas-agudas', 'quinta-posicao'],
      topicKeys: [],
    });
  });

  it('lists Module 6 with its nine topics in course order', () => {
    expect(COURSE_MODULES.find(m => m.id === 'charts')).toEqual({ id: 'charts', number: 6, games: CHARTS, topicKeys: [] });
  });
});

describe('next unplayed topic', () => {
  it('runs Modules 1 and 2, then alternates reading topics with Modules 3 and 4, reading first, and ends with Module 6', () => {
    expect(practiceOrder()).toEqual([
      ...BASICS,
      'notas-graves', 'triades', 'primeira-posicao', 'inversoes-triades', 'pausas', 'arpejos-triades',
      'colcheias', 'triades-progressoes', 'ponto-ligadura', 'tetrades', 'formulas-compasso', 'tetrades-formacoes',
      'armaduras', 'arpejos-tetrades', 'acidentes-compasso', 'tetrades-aplicacao', 'notas-agudas', 'quinta-posicao', ...CHARTS,
    ]);
    expect([...practiceOrder()].sort()).toEqual([...GAME_IDS].sort());
  });

  it('starts with Module 1 and finishes Module 2 before anything else', () => {
    expect(nextUnplayed(() => undefined)).toBe('som-partitura');
    expect(nextUnplayed(playedInOrder([...BASICS.slice(0, -1), 'notas-graves', 'triades']))).toBe('leitura-braco');
  });

  it('alternates by the side played last, not by fixed slots', () => {
    // Triads came first: a reading topic is next, then the chord side again.
    expect(nextUnplayed(playedInOrder([...BASICS, 'triades']))).toBe('notas-graves');
    expect(nextUnplayed(playedInOrder([...BASICS, 'triades', 'notas-graves']))).toBe('inversoes-triades');
    // Two reading topics in a row: the chord side is next.
    expect(nextUnplayed(playedInOrder([...BASICS, 'notas-graves', 'primeira-posicao']))).toBe('triades');
    // Topics replayed later count by their last play.
    const replayed = playedInOrder([...BASICS, 'notas-graves', 'triades', 'notas-graves']);
    expect(nextUnplayed(id => (id === 'notas-graves' ? '2026-12-01T00:00:00.000Z' : replayed(id)))).toBe('inversoes-triades');
  });

  it('lets the other side continue when one runs out', () => {
    const modules = [
      module('foundations', 1, ['pauta-i']), module('fretboard', 2, ['notas-braco']),
      module('triads', 3, ['triades']), module('sevenths', 4, []),
      module('reading', 5, ['notas-graves', 'primeira-posicao', 'notas-agudas']),
    ];
    expect(practiceOrder(modules)).toEqual(['pauta-i', 'notas-braco', 'notas-graves', 'triades', 'primeira-posicao', 'notas-agudas']);
    const allChords = [...BASICS, 'triades', 'inversoes-triades', 'arpejos-triades', 'triades-progressoes',
      'tetrades', 'tetrades-formacoes', 'arpejos-tetrades', 'tetrades-aplicacao'] as GameId[];
    expect(nextUnplayed(playedInOrder(allChords))).toBe('notas-graves');
    expect(nextUnplayed(playedInOrder([...allChords, 'notas-graves']))).toBe('primeira-posicao');
  });

  it('suggests the topics of a module it does not know last, and nothing once all are played', () => {
    const modules = [module('foundations', 1, ['pauta-i']), module('extra', 6, ['clave-sol'])];
    expect(practiceOrder(modules)).toEqual(['pauta-i', 'clave-sol']);
    expect(nextUnplayed(playedInOrder([...GAME_IDS]))).toBeUndefined();
  });
});
