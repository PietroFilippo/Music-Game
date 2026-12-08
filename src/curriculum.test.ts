import { describe, expect, it } from 'vitest';
import { COURSE_MODULES, PRACTICE_ORDER, practiceOrder } from './curriculum';
import { GAME_IDS, type GameId } from './types';

const module = (id: string, number: number, games: string[]) => ({ id, number, games: games as GameId[], topicKeys: [] });

describe('course modules', () => {
  it('puts every game in exactly one module, numbered in order', () => {
    const games = COURSE_MODULES.flatMap(m => m.games);
    expect([...games].sort()).toEqual([...GAME_IDS].sort());
    expect(COURSE_MODULES.map(m => m.number)).toEqual([1, 2, 3, 4, 5]);
  });

  it('lists Module 5 with its built topics and the seven still to come', () => {
    expect(COURSE_MODULES.find(m => m.id === 'reading')).toEqual({
      id: 'reading', number: 5, games: ['notas-graves', 'primeira-posicao', 'notas-agudas'],
      topicKeys: ['rests', 'eighths', 'dots-ties', 'time-signatures', 'key-signatures', 'measure-accidentals', 'fifth-position'],
    });
  });
});

describe('practice order', () => {
  it('runs Modules 1 and 2, then alternates reading topics with Modules 3 and 4, reading first', () => {
    const [foundations, fretboard] = COURSE_MODULES;
    expect(PRACTICE_ORDER).toEqual([
      ...foundations.games, ...fretboard.games,
      'notas-graves', 'triades', 'primeira-posicao', 'inversoes-triades', 'notas-agudas', 'arpejos-triades',
      'triades-progressoes', 'tetrades', 'tetrades-formacoes', 'arpejos-tetrades', 'tetrades-aplicacao',
    ]);
    expect([...PRACTICE_ORDER].sort()).toEqual([...GAME_IDS].sort());
  });

  it('lets the reading side continue when the chord topics run out', () => {
    const order = practiceOrder([
      module('foundations', 1, ['pauta-i']), module('fretboard', 2, ['notas-braco']),
      module('triads', 3, ['triades']), module('sevenths', 4, []),
      module('reading', 5, ['notas-graves', 'primeira-posicao', 'notas-agudas']),
    ]);
    expect(order).toEqual(['pauta-i', 'notas-braco', 'notas-graves', 'triades', 'primeira-posicao', 'notas-agudas']);
  });

  it('suggests the topics of a module it does not know last', () => {
    const order = practiceOrder([module('foundations', 1, ['pauta-i']), module('extra', 6, ['claves'])]);
    expect(order).toEqual(['pauta-i', 'claves']);
  });
});
