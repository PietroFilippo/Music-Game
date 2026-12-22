import { describe, expect, it } from 'vitest';
import { soundingMidi, vexKeyToMidi } from '../music/guitar';
import { triadArpeggio, type CagedShape } from '../music/handouts';
import { spelledPitchClass, type Accidental, type LetterNote, type SpelledNote } from '../music/notes';
import { scaleNotes } from '../music/scales';
import { exerciseOf, type Part } from './library';
import { placeBars, pitchOf, type Bar } from './pattern';
import { drawKey, keyRoot, namesIn } from './shapes';
import { writtenKeys } from './staff-room';

const PITCHES = Array.from({ length: 12 }, (_, i) => i);
const spelled = (name: string): SpelledNote => ({ letter: name[0] as LetterNote, accidental: name.slice(1) as Accidental });
const text = (n: SpelledNote) => `${n.letter}${n.accidental}`;
const each = (id: 'scale-any-key' | 'arpeggio-any-key') => exerciseOf(id).parts.flatMap(part => PITCHES.map(pitch => ({ part, pitch, name: `${part.id} from ${pitch}`, bars: part.inKey!(pitch) })));

/** What holds wherever a shape is played. */
function checkPlace(bars: Bar[], pitch: number) {
  const events = placeBars(bars);
  const frets = events.map(e => e.notes[0].fret);
  // On fretted notes only, and as low as that allows.
  expect(Math.min(...frets)).toBeGreaterThanOrEqual(1);
  expect(Math.min(...frets)).toBeLessThanOrEqual(12);
  expect(Math.max(...frets)).toBeLessThanOrEqual(17);
  expect(soundingMidi(events[0].notes[0]) % 12).toBe(pitch);
  expect(soundingMidi(events.at(-1)!.notes[0]) % 12).toBe(pitch);
  // The staff names the note that the tab plays.
  for (const e of events) expect(vexKeyToMidi(writtenKeys(e, bars)[0])).toBe(soundingMidi(e.notes[0]) + 12);
  // On one string, a higher fret is never a lower finger's.
  for (const a of events) {
    for (const b of events.filter(o => o.bar === a.bar && o.notes[0].string === a.notes[0].string && o.notes[0].fret > a.notes[0].fret)) {
      expect(Number(b.finger), `${a.notes[0].fret} ${b.notes[0].fret}`).toBeGreaterThanOrEqual(Number(a.finger));
    }
  }
}

describe('shapes in any key', () => {
  it.each(each('scale-any-key'))('$name is that scale, with each letter once', ({ part, pitch, bars }) => {
    checkPlace(bars, pitch);
    const root = spelled(keyRoot(pitch, part.keyNames!));
    const names = scaleNotes(root, part.keyNames as 'major' | 'minor').map(text);
    const wanted = part.id.startsWith('pentatonic') ? names.filter((_, i) => i !== 1 && i !== 5) : names;
    expect(namesIn(bars).split(' ')).toEqual(wanted);
  });

  it.each(each('arpeggio-any-key'))('$name is the teacher’s shape, major and then minor', ({ part, pitch, bars }) => {
    checkPlace(bars, pitch);
    const root = keyRoot(pitch, 'root');
    const shape = part.id.slice(-1).toUpperCase() as CagedShape;
    (['major', 'minor'] as const).forEach((quality, i) => {
      const half = bars.slice(i * 2, i * 2 + 2);
      expect(half[0].events[0].chord).toBe(quality === 'major' ? root : `${root}m`);
      expect(half[0].root).toBe(root);
      expect(pitchOf(half[0].root!)).toBe(pitch);
      const dots = triadArpeggio(spelled(root), quality, shape).dots.map(d => d.position);
      const mine = new Map(half.flatMap(b => b.events.map(e => [`${e.notes[0].string}:${e.notes[0].fret}`, e.notes[0]] as const)));
      // The same frets, or all of them an octave away.
      const by = Math.min(...[...mine.values()].map(p => p.fret)) - Math.min(...dots.map(p => p.fret));
      expect(by % 12).toBe(0);
      expect([...mine.keys()].sort()).toEqual(dots.map(p => `${p.string}:${p.fret + by}`).sort());
      // A third, whatever its size, is written on the third letter.
      const letters = [...new Set(half.flatMap(b => b.events.map(e => writtenKeys({ ...e, bar: 0 }, [b])[0][0].toUpperCase())))];
      const from = 'CDEFGAB'.indexOf(root[0]);
      expect(letters.sort()).toEqual([0, 2, 4].map(n => 'CDEFGAB'[(from + n) % 7]).sort());
    });
  });

  it('draws another key, and none that takes the hand past fret 14', () => {
    for (const part of [...exerciseOf('scale-any-key').parts, ...exerciseOf('arpeggio-any-key').parts]) {
      const drawn = new Set(Array.from({ length: 200 }, () => drawKey(part.inKey!, 9)));
      expect(drawn.has(9)).toBe(false);
      expect(drawn.size, part.id).toBeGreaterThanOrEqual(6);
      for (const pitch of drawn) expect(Math.max(...placeBars(part.inKey!(pitch)).map(e => e.notes[0].fret))).toBeLessThanOrEqual(14);
    }
  });

  it('names each key once', () => {
    for (const names of ['major', 'minor', 'root'] as const) {
      expect(PITCHES.map(p => spelledPitchClass(spelled(keyRoot(p, names))))).toEqual(PITCHES);
    }
  });

  it('keeps one tab for the example of a part and the key of A', () => {
    const { parts } = exerciseOf('arpeggio-any-key');
    parts.forEach((part: Part) => expect(part.bars).toEqual(part.inKey!(9)));
  });
});
