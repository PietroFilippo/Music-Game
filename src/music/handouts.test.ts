import { describe, expect, it } from 'vitest';
import { SEVENTHS } from './chords';
import { soundingMidi } from './guitar';
import {
  CAGED_SHAPES, HANDOUT_ROOTS, HANDOUT_SEVENTH_ORDER, HANDOUT_TRIADS, parseChart, SEVENTH_FORMATIONS,
  seventhVoicing, triadArpeggio, type CagedShape, type HandoutShape, type HandoutTriad,
} from './handouts';
import type { LetterNote, SpelledNote } from './notes';

const note = (letter: LetterNote, accidental: SpelledNote['accidental'] = ''): SpelledNote => ({ letter, accidental });
/** "string:fret" with the string numbered as on the guitar, 1 = high E. */
const cells = (shape: HandoutShape, onlyRoots = false) => shape.dots
  .filter(d => !onlyRoots || d.toneIndex === 0)
  .map(d => `${d.position.string + 1}:${d.position.fret}`).sort();
const list = (s: string) => s.split(' ').sort();

// Every dot of Arpejos de Tríades.pdf, read in the key that puts each diagram
// in the frets shown; `roots` are the diagram's hollow circles.
const TRIAD_HANDOUT: Record<HandoutTriad, Record<CagedShape, { root: SpelledNote; dots: string; roots: string }>> = {
  major: {
    A: { root: note('C'), dots: '6:3 5:3 4:2 4:5 3:5 2:5 1:3', roots: '5:3 3:5' },
    G: { root: note('A'), dots: '6:5 5:4 4:2 3:2 2:2 2:5 1:5', roots: '6:5 3:2 1:5' },
    E: { root: note('G'), dots: '6:3 5:2 5:5 4:5 3:4 2:3 1:3', roots: '6:3 4:5 1:3' },
    D: { root: note('A'), dots: '6:9 5:7 4:7 3:6 3:9 2:10 1:9', roots: '4:7 2:10' },
    C: { root: note('A'), dots: '6:9 6:12 5:12 4:11 3:9 2:10 1:9 1:12', roots: '5:12 2:10' },
  },
  minor: {
    A: { root: note('A'), dots: '6:0 5:0 5:3 4:2 3:2 2:1 1:0', roots: '5:0 3:2' },
    G: { root: note('G'), dots: '6:3 5:1 4:0 3:0 3:3 2:3 1:3', roots: '6:3 3:0 1:3' },
    E: { root: note('E'), dots: '6:0 6:3 5:2 4:2 3:0 2:0 1:0 1:3', roots: '6:0 4:2 1:0' },
    D: { root: note('D'), dots: '6:1 5:0 4:0 4:3 3:2 2:3 1:1', roots: '4:0 2:3' },
    C: { root: note('C'), dots: '6:3 5:3 4:1 3:0 2:1 2:4 1:3', roots: '5:3 2:1' },
  },
};

describe('triad arpeggios from the handout', () => {
  for (const quality of HANDOUT_TRIADS) {
    for (const shape of CAGED_SHAPES) {
      it(`draws the ${shape} shape of the ${quality} triad as printed`, () => {
        const printed = TRIAD_HANDOUT[quality][shape];
        const drawn = triadArpeggio(printed.root, quality, shape);
        expect(cells(drawn)).toEqual(list(printed.dots));
        expect(cells(drawn, true)).toEqual(list(printed.roots));
      });
    }
  }

  it('keeps every shape on the neck and complete in all twelve keys', () => {
    for (const root of HANDOUT_ROOTS) {
      for (const quality of HANDOUT_TRIADS) {
        for (const shape of CAGED_SHAPES) {
          const drawn = triadArpeggio(root, quality, shape);
          const frets = drawn.dots.map(d => d.position.fret);
          expect(Math.min(...frets)).toBeGreaterThanOrEqual(0);
          expect(Math.max(...frets)).toBeLessThanOrEqual(15);
          // Every string is used and every chord tone is there.
          expect(new Set(drawn.dots.map(d => d.position.string)).size).toBe(6);
          expect(new Set(drawn.dots.map(d => d.toneIndex))).toEqual(new Set([0, 1, 2]));
          expect(drawn.dots.some(d => d.toneIndex === 0 && d.position.string === drawn.rootString)).toBe(true);
          // Placed as low as it fits: an octave lower would leave the neck.
          expect(drawn.frets.from - 12).toBeLessThan(0);
        }
      }
    }
  });

  it('climbs the neck in the handout order, each shape meeting the next', () => {
    for (const root of HANDOUT_ROOTS) {
      for (const quality of HANDOUT_TRIADS) {
        const windows = CAGED_SHAPES.map(shape => triadArpeggio(root, quality, shape).frets);
        windows.forEach((current, i) => {
          const next = windows[(i + 1) % windows.length];
          const step = (next.from - current.from + 12) % 12;
          expect(step).toBeGreaterThan(0);
          expect(step).toBeLessThanOrEqual(current.to - current.from);
        });
      }
    }
  });
});

describe('seventh-chord voicings from the handout', () => {
  const degreeNumbers = (shape: HandoutShape) => shape.dots.map(d => [1, 3, 5, 7][d.toneIndex]);

  it('has the four rows of the handout with seven qualities each', () => {
    expect(SEVENTH_FORMATIONS.map(f => `${f.formula.join('-')}@${f.rootString + 1}`))
      .toEqual(['1-7-3-5@6', '1-5-7-3@4', '1-3-5-7@5', '1-5-7-3@5']);
    for (const f of SEVENTH_FORMATIONS) expect(Object.keys(f.shapes).sort()).toEqual([...HANDOUT_SEVENTH_ORDER].sort());
  });

  it('spells familiar shapes in C', () => {
    const c = note('C');
    const chart = (id: string, quality: Parameters<typeof seventhVoicing>[2]) => {
      const shape = seventhVoicing(c, SEVENTH_FORMATIONS.find(f => f.id === id)!, quality);
      return [5, 4, 3, 2, 1, 0].map(s => shape.dots.find(d => d.position.string === s)?.position.fret ?? 'x').join(' ');
    };
    expect(chart('1735-6', 'maj7')).toBe('8 x 9 9 8 x');
    expect(chart('1735-6', 'dim7')).toBe('8 x 7 8 7 x');
    expect(chart('1573-4', 'dom7')).toBe('x x 10 12 11 12');
    expect(chart('1357-5', 'maj7')).toBe('x 3 2 0 0 x');
    expect(chart('1357-5', 'm7')).toBe('x 3 1 3 1 x');
    expect(chart('1573-5', 'm7')).toBe('x 3 5 3 4 x');
  });

  it('keeps the root in the bass and the printed degree order in every key', () => {
    for (const root of HANDOUT_ROOTS) {
      for (const formation of SEVENTH_FORMATIONS) {
        for (const quality of HANDOUT_SEVENTH_ORDER) {
          const played = parseChart(formation.shapes[quality]).filter(o => o !== null).length;
          const shape = seventhVoicing(root, formation, quality);
          // Every printed dot is a chord tone.
          expect(shape.dots).toHaveLength(played);
          expect(shape.dots[0].toneIndex).toBe(0);
          expect(shape.dots[0].position.string).toBe(formation.rootString);
          // Pitch order follows string order: each voice is above the one below.
          shape.dots.forEach((d, i) => i > 0 && expect(d.position.string).toBeLessThan(shape.dots[i - 1].position.string));
          const frets = shape.dots.map(d => d.position.fret);
          expect(Math.min(...frets)).toBeGreaterThanOrEqual(0);
          expect(Math.max(...frets) - Math.min(...frets)).toBeLessThanOrEqual(5);
          if (formation.redrawn?.includes(quality)) {
            // Drawn by hand without the fifth: R–3–♭7–R or R–♭3–♭7–R.
            expect(degreeNumbers(shape)).toEqual([1, 3, 7, 1]);
          } else {
            expect(degreeNumbers(shape)).toEqual([...formation.formula]);
          }
        }
      }
    }
  });

  it('names the degrees of each quality', () => {
    const shape = seventhVoicing(note('B'), SEVENTH_FORMATIONS[0], 'dim7');
    expect(shape.dots.map(d => d.degree)).toEqual(['R', '♭♭7', '♭3', '♭5']);
    expect(SEVENTHS.dim7.tones[3].degree).toBe('♭♭7');
  });

  it('places barres where the handout draws them', () => {
    const c = note('C');
    const row3 = seventhVoicing(c, SEVENTH_FORMATIONS[2], 'm7');
    expect(row3.barre).toEqual({ fret: 1, strings: [3, 1] });
    expect(row3.dots.filter(d => d.position.fret === 1).map(d => d.position.string)).toEqual([3, 1]);
    const row4 = seventhVoicing(c, SEVENTH_FORMATIONS[3], 'dom7');
    expect(row4.barre).toEqual({ fret: 3, strings: [4, 2] });
    expect(seventhVoicing(c, SEVENTH_FORMATIONS[0], 'maj7').barre).toBeUndefined();
    // On the open A string the barre would sit behind the nut: Am7 is simply x0201x.
    const am7 = seventhVoicing(note('A'), SEVENTH_FORMATIONS[3], 'm7');
    expect(am7.dots.map(d => `${d.position.string + 1}:${d.position.fret}`)).toEqual(['5:0', '4:2', '3:0', '2:1']);
    expect(am7.barre).toBeUndefined();
  });

  it('sorts dots by sounding pitch', () => {
    const shape = triadArpeggio(note('E'), 'minor', 'E');
    const pitches = shape.dots.map(d => soundingMidi(d.position));
    expect(pitches).toEqual([...pitches].sort((a, b) => a - b));
  });
});
