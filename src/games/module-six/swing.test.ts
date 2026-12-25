import { describe, expect, it } from 'vitest';
import { lineProblems, proseCounts } from '../../music/timing';
import type { Choice } from '../fretboard/model';
import { rhythmInWords } from '../module-five/counting';
import { createQuestionGroups } from './questions';
import {
  BEAT, bestGuess, checkTapping, checkTopic, choiceOf, countOf, drawingRules, expectLine, farthestNote, picks, rhythmOf, rhythmVisual, success, tally,
  tapOf, tokens,
} from './rhythm.fixtures';
import { SWING_HEAR_ITEMS, SWING_RING_LINES, SWING_TAP_LINES, SWING_TEMPO } from './swing';

// Every answer is recomputed from the rhythm text, without the timing model (rhythm.fixtures.ts).
const [ringed, heard, tapped] = createQuestionGroups('swing', 'en', 'letter');
const RHYTHMS = [...SWING_RING_LINES, ...SWING_TAP_LINES].map(l => l.rhythm).concat(SWING_HEAR_ITEMS.flatMap(i => [i.rhythm, i.other]));

describe('swing and shuffle: every line', () => {
  it('swings eighths only: never a line with sixteenths or dotted eighths, whose reading is not settled', () => {
    for (const { rhythm, swing } of [...SWING_RING_LINES, ...SWING_TAP_LINES, ...SWING_HEAR_ITEMS]) {
      if (swing) expect(rhythm).not.toMatch(/16|8d/);
      expect(tokens(rhythm).some(t => t.tie), rhythm).toBe(false);
    }
    for (const rhythm of RHYTHMS) expect(tokens(rhythm).reduce((sum, t) => sum + t.length, 0), rhythm).toBe(4 * BEAT);
  });

  it('draws the mark on the marked lines, says so to screen readers, and plays each as it is marked', () => {
    expect(SWING_TEMPO).toBeLessThanOrEqual(80);
    for (const q of [...ringed, ...tapped]) {
      expectLine(q, SWING_TEMPO);
      const { line, label } = rhythmVisual(q.answer.visual);
      expect(label.includes('marked swing'), q.id).toBe(!!line.swing);
    }
    expect(ringed.filter(q => q.id.endsWith('swing')).every(q => rhythmVisual(q.answer.visual).line.swing)).toBe(true);
  });
});

describe('swing and shuffle: where the ringed note sounds', () => {
  const NAMES = { 0: 'On the beat', 6: 'Halfway through the beat', 8: 'On the last third of the beat', 9: 'On the last quarter of the beat' } as Record<number, string>;
  const parts = (q: (typeof ringed)[number]) => {
    const [, ring, mark] = q.id.split('-')[2].match(/^(\d+)(swing)?$/)!;
    const ts = tokens(rhythmOf(q));
    return { ts, ring: Number(ring) - 1, note: ts[Number(ring) - 1], swing: !!mark };
  };

  it('is the written place, or the last third where the mark moves an eighth', () => {
    expect(ringed).toHaveLength(SWING_RING_LINES.length);
    for (const q of ringed) {
      const { note, ring, swing } = parts(q);
      expect(note.rest, q.id).toBe(false);
      expect(rhythmVisual(q.answer.visual).highlight, q.id).toBe(ring);
      const { choices, correct } = choiceOf(q);
      const into = note.onset % BEAT;
      const sounds = swing && !note.triplet && into === 6 ? 8 : into;
      expect(choices.find(c => c.value === correct)!.label, q.id).toBe(NAMES[sounds]);
      // The four places, always in the order of time, each wrong one with its reason.
      expect(choices.map(c => c.label), q.id).toEqual(Object.values(NAMES));
      for (const c of choices) expect(!!c.why, `${q.id}: ${c.value}`).toBe(c.value !== correct);
      expect(q.explanation, q.id).toContain(`Counted: ${proseCounts(countOf(rhythmOf(q)), 'en')}. `);
    }
  });

  it('cannot be answered from the mark alone, the note alone or a habit', () => {
    const answer = (q: (typeof ringed)[number]) => choiceOf(q).correct;
    const share = tally(ringed.map(answer));
    expect(share).toEqual({ beat: 7, half: 5, third: 8, quarter: 4 });
    // The mark says two places are possible, and the rest is up to the note.
    expect(bestGuess(ringed, answer, q => parts(q).swing)).toBeLessThanOrEqual(0.45);
    expect(bestGuess(ringed, answer, q => parts(q).ring)).toBeLessThanOrEqual(0.5);
    expect(bestGuess(ringed, answer, q => parts(q).note.text)).toBeLessThanOrEqual(0.6);
    // The same line and ring, marked and not: only the mark tells.
    const twins = ringed.filter(q => parts(q).swing && ringed.some(o => o.id === q.id.replace('swing', '')));
    expect(twins.length).toBeGreaterThanOrEqual(4);
    for (const q of twins) expect(answer(q)).not.toBe(answer(ringed.find(o => o.id === q.id.replace('swing', ''))!));
  });
});

describe('swing and shuffle: listen and pick how it is written', () => {
  const read = (c: Choice) => ({ rhythm: c.value.replace('.swing', '').replace(/\./g, ' '), swing: c.value.endsWith('.swing') });
  const heardAt = (c: Choice) => picks(read(c).rhythm, 4, read(c).swing);

  it('offers two rhythms, each with the mark and without it', () => {
    expect(heard).toHaveLength(SWING_HEAR_ITEMS.length);
    heard.forEach((q, i) => {
      const item = SWING_HEAR_ITEMS[i];
      const { visual, choices, correct } = choiceOf(q);
      if (visual.kind !== 'listen') throw new Error('expected a listening question');
      const right = choices.find(c => c.value === correct)!;
      expect(read(right), q.id).toEqual({ rhythm: item.rhythm, swing: item.swing });
      expect(q.id).toBe(`hear-${item.rhythm.replace(/ /g, '.')}-${item.swing ? 'swing' : 'straight'}`);
      expect(new Set(choices.map(c => `${read(c).rhythm} ${read(c).swing}`)))
        .toEqual(new Set([item.rhythm, item.other].flatMap(r => [`${r} true`, `${r} false`])));
      expect(visual.rhythm.tempo, q.id).toBe(SWING_TEMPO);
      expect(visual.rhythm.notes.map(n => (n.start - 192) / 4), q.id).toEqual(heardAt(right));
      expect(visual.label).not.toMatch(/swing|eighth/i);
      // A sixth of a beat apart at the least: straight from swung, and one rhythm from the other.
      choices.forEach((a, k) => choices.slice(k + 1).forEach(b => expect(farthestNote(heardAt(a), heardAt(b)), `${q.id}: ${a.value} / ${b.value}`).toBeGreaterThanOrEqual(2)));
      for (const c of choices) {
        expect(!!c.notation!.swing, c.value).toBe(read(c).swing);
        expect(lineProblems(c.notation!)).toEqual([]);
        expect(c.label.toLowerCase()).toBe(`${read(c).swing ? 'swung' : 'straight'}: ${rhythmInWords(c.notation!, 'en').toLowerCase()}`);
        expect(!!c.why, c.value).toBe(c !== right);
        // Stems down, so that the word over the staff has its room.
        for (const e of c.notation!.measures.flat()) if (!e.rest) expect(['1:0', '1:1']).toContain(`${e.position!.string}:${e.position!.fret}`);
      }
      expect(rhythmVisual(q.feedbackVisual), q.id).toMatchObject({ counts: true, line: right.notation });
      expect(q.extraSeconds, q.id).toBe(Math.round(16 * (60 / SWING_TEMPO)));
    });
    expect(tally(SWING_HEAR_ITEMS.map(i => String(i.swing)))).toEqual({ true: 9, false: 9 });
  });

  it('lets no look of the drawings pick the right one', () => {
    for (const [name, rule] of drawingRules()) {
      expect(success(heard, (c, all) => rule(read(c).rhythm, all.map(o => read(o).rhythm))), name).toBeLessThanOrEqual(0.4);
    }
    expect(success(heard, c => (read(c).swing ? 1 : 0))).toBe(0.25);
  });
});

describe('swing and shuffle: tap it as marked', () => {
  it('is judged against its other reading: straight where it is marked, swung where it is not', () => {
    expect(tapped).toHaveLength(SWING_TAP_LINES.length);
    checkTapping(tapped, { tempo: SWING_TEMPO, closest: 60 / SWING_TEMPO / 3 });
    for (const q of tapped) {
      const { line, rival } = tapOf(q);
      expect(!!rival!.line.swing, q.id).toBe(!line.swing);
      expect(q.explanation, q.id).toContain(line.swing ? 'on the last third of the beat' : 'exactly halfway');
    }
    expect(tally(SWING_TAP_LINES.map(l => (l.swing ? 'marked' : 'plain')))).toEqual({ marked: 9, plain: 8 });
  });
});

describe('swing and shuffle: the topic', () => {
  it('has the same questions in every language, and decks that vary', () => checkTopic('swing'));
});
