import { memo } from 'react';
import { ChordDiagram, type DiagramDot } from '../components/ChordDiagram';
import { useI18n } from '../hooks/useI18n';
import { soundingMidi } from '../music/guitar';
import { describeGrip } from './describe';
import type { Grip } from './library';
import { parseChord, pitchOf } from './pattern';
import { chordText } from './text';

/** A grip as its picture: the finger on each note, the root filled, a bar for a finger that holds several strings. */
export function gripShape({ name, chart, fingers }: Grip) {
  const root = pitchOf(name.match(/^[A-G][#b]?/)![0]);
  const notes = parseChord(chart);
  const fingerOf = (string: number) => fingers[5 - string];
  const dots: DiagramDot[] = notes.map(note => ({
    position: { string: note.string, fret: note.fret }, label: note.fret === 0 ? '' : fingerOf(note.string), root: soundingMidi(note) % 12 === root,
  }));
  const barres = ['1', '2', '3', '4'].flatMap(finger => {
    const held = notes.filter(n => n.fret > 0 && fingerOf(n.string) === finger);
    if (held.length < 2 || held.some(n => n.fret !== held[0].fret)) return [];
    const strings = held.map(n => n.string);
    return [{ fret: held[0].fret, strings: [Math.max(...strings), Math.min(...strings)] as [number, number] }];
  });
  const frets = notes.map(n => n.fret);
  const [low, high] = [Math.min(...frets), Math.max(...frets)];
  const from = low <= 1 ? 0 : low;
  return {
    dots, barre: barres.sort((a, b) => (b.strings[0] - b.strings[1]) - (a.strings[0] - a.strings[1]))[0],
    frets: { from, to: high }, muted: [0, 1, 2, 3, 4, 5].filter(s => !notes.some(n => n.string === s)),
  };
}

/** The chords a part uses, each with its fingers. */
export const Grips = memo(function Grips({ grips }: { grips: readonly Grip[] }) {
  const { t, lang } = useI18n();
  const shapes = grips.map(gripShape);
  const columns = Math.max(4, ...shapes.map(s => s.frets.to - s.frets.from + 1));
  return (
    <ul className="practice-grips" aria-label={t('practice.grips')}>
      {grips.map((grip, i) => (
        <li key={grip.name + grip.chart}>
          <b className="readout">{chordText(grip.name, lang)}</b>
          <span className="visually-hidden">{describeGrip(grip, t)}</span>
          <ChordDiagram {...shapes[i]} columns={columns} fretLabel={n => t('reference.fretShort', { n })} />
        </li>
      ))}
    </ul>
  );
});
