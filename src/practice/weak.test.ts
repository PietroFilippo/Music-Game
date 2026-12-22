import { describe, expect, it } from 'vitest';
import { REVIEW_TOPICS } from '../review/registry';
import { recordAttempt } from '../store/attempts';
import type { GameId } from '../types';
import { needsWork, noteAsked, weakNotes } from './weak';

describe('what the quizzes were missed on', () => {
  it('reads the note from the id of a question', () => {
    expect(['f/4', 'find-bb/3', 'finger-6-a/3', 'staff-tab-e/3', 'phrase-e3.f#3.g3.a3-2', 'tap-G-f/4', 'real-Bb-e/5', 'tap-D-g/4'].map(noteAsked))
      .toEqual(['f/4', 'bb/3', 'a/3', 'e/3', 'f#/3', 'f#/4', 'eb/5', 'g/4']);
    // About a move, a key or a rhythm, not about one note.
    expect(['move-e/4-f/4', 'key-G-major', 'tap-C-q.q.q.q-c#4.d4.e4.c#4-4', 'constructor', 'tap-Q-f/4', 'phrase-e3-9'].map(noteAsked)).toEqual(Array(6).fill(undefined));
  });

  it('finds the note that the question shows, in every topic that shows one', () => {
    // Questions about more than one note, or about a sign that moves it.
    const others = /^(move|from|ottava|clef8)-/;
    let checked = 0;
    for (const topic of ['pauta-i', 'clave-sol', 'nome-notas', 'sustenidos-bemois', 'notas-graves', 'primeira-posicao', 'notas-agudas', 'quinta-posicao'] as GameId[]) {
      for (const { id, answer } of REVIEW_TOPICS[topic]!('en', 'letter')) {
        if (!('visual' in answer) || answer.visual?.kind !== 'staff' || others.test(id)) continue;
        expect(noteAsked(id), `${topic} ${id}`).toBe(answer.visual.vexKey);
        checked++;
      }
    }
    expect(checked).toBeGreaterThan(150);
    expect(noteAsked('written-3:2')).toBe('e/4');
  });

  it('is what was missed the last time, until it is answered right', () => {
    recordAttempt('primeira-posicao', 'find-bb/3', 'wrong', 900);
    recordAttempt('quinta-posicao', 'find-a/5', 'timeout', 900);
    recordAttempt('nome-notas', 'e/4', 'correct', 900);
    expect(weakNotes()).toEqual(['bb/3', 'a/5']);
    recordAttempt('quinta-posicao', 'find-a/5', 'correct', 900);
    expect(weakNotes()).toEqual(['bb/3']);
  });

  it('asks for an exercise after a few misses, not after one', () => {
    ['qr.q.h-1', 'q.8.8.h-2', 'h.q.q-1'].forEach((id, i) => {
      expect(needsWork('read-rhythm')).toBe(false);
      recordAttempt(i ? 'colcheias' : 'pausas', `on-${id}`, 'wrong', 900);
    });
    expect(needsWork('read-rhythm')).toBe(true);
    expect(needsWork('pressure')).toBe(false);
  });
});
