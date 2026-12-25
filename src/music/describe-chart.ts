import type { Language } from '../types';
import { chordText } from '../practice/text';
import { chartLine, eventsOf, jumpText, type Chart, type ChartSign } from './chart';
import { drawnSigns } from './keys';
import { accidentalWords, describeEvent, describeSignature, staffPlace } from './staff-place';
import { beamGroups, countSyllable, isRest, METERS, tripletsOf, writtenKey } from './timing';

// A chart in words, for screen readers: measure by measure, what is written on
// the staff, over it and under it. Signs are told by their look where naming
// one is the question, and by their name everywhere else.

export interface ChartDescription {
  /** The ringed value. */
  ringed?: { measure: number; event: number };
  /** The ringed sign: every sign is then told by its look. */
  ringedSign?: { measure: number; sign: ChartSign };
  /** The measure with a dashed frame. */
  marked?: number;
  /** The measures whose notes are read one by one; the others say only how many they have. All of them when it is left out. */
  detail?: readonly number[];
}

const NUMBERS = { pt: ['', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis'], en: ['', 'one', 'two', 'three', 'four', 'five', 'six'] };

export function describeChart(chart: Chart, language: Language, { ringed, ringedSign, marked, detail }: ChartDescription = {}): string {
  const pt = language === 'pt';
  const text = (a: string, b: string) => (pt ? a : b);
  const look = ringedSign !== undefined;
  const signs = drawnSigns(chartLine(chart));
  const line = chartLine(chart);
  const { measures } = chart;
  const sign = (kind: ChartSign, m: number, words: string) => (ringedSign?.measure === m && ringedSign.sign === kind ? `${words} (${text('circulado', 'ringed')})` : words);

  /** Where a symbol comes in: "on beat 3", or "on the “&” of 4" for a chord that is pushed. */
  const onBeat = (beat: number) => {
    const whole = Math.floor(beat);
    if (beat === whole) return text(`no tempo ${whole}`, `on beat ${whole}`);
    const syllable = countSyllable(Math.round((beat - 1) * METERS[chart.meter].beat), chart.meter, language);
    return text(`no “${syllable}” do ${whole}`, `on the “${syllable}” of ${whole}`);
  };

  const measureText = (m: number): string => {
    const data = measures[m];
    const parts: string[] = [];
    if (data.start) {
      parts.push(sign('start', m, look ? text('duas barras com dois pontos à direita', 'two bar lines with two dots at their right') : text('abre a repetição', 'a repeat opens')));
    }
    if (data.segno) parts.push(sign('segno', m, look ? text('um S inclinado, cortado por um traço, com dois pontos', 'a slanted S crossed by a stroke, with two dots') : 'segno'));
    if (data.coda) parts.push(sign('coda', m, look ? text('um círculo cortado por uma cruz e a palavra Coda', 'a circle crossed by a cross, and the word Coda') : text('começa a coda', 'the coda starts')));
    if (data.ending) {
      const number = data.ending.join(text(' e ', ' and '));
      parts.push(sign('ending', m, look ? text(`um colchete em cima com o número ${number}`, `a bracket above with the number ${number}`) : text(`chave da vez ${number}`, `ending ${number}`)));
    }
    const events = data.content === 'same' ? [] : eventsOf(chart, m);
    if (data.chords.length) {
      const chords = data.chords.map((c, i) => `${chordText(c.symbol, language)}${i === 0 && c.beat === 1 ? '' : ` ${onBeat(c.beat)}`}`);
      parts.push(sign('chord', m, `${text(chords.length > 1 ? 'cifras' : 'cifra', chords.length > 1 ? 'chord symbols' : 'chord symbol')} ${chords.join(', ')}`));
    } else if (measures.some(c => c.chords.length)) parts.push(text('sem cifra', 'no chord symbol'));
    const at = (i: number) => (ringed?.measure === m && ringed.event === i ? text(', circulada', ', ringed') : '');
    if (data.content === 'same') parts.push(sign('same', m, look ? text('um traço inclinado com um ponto de cada lado', 'a slanted stroke with a dot on each side') : text('repete o compasso anterior', 'repeats the measure before')));
    else if (data.content === 'slashes') {
      const ring = ringed?.measure === m ? text(`, a ${ringed.event + 1}ª circulada`, `, number ${ringed.event + 1} ringed`) : '';
      parts.push(sign('slashes', m, text(`${NUMBERS.pt[events.length]} barras inclinadas sem haste, uma por tempo`, `${NUMBERS.en[events.length]} slashes without stems, one per beat`)) + ring);
    } else {
      const beams = new Set(beamGroups({ meter: chart.meter, measures: [events] }).flat());
      const strummed = 'strums' in data.content;
      // A 3 over some values changes their lengths, so it is told as part of each.
      const three = new Map(tripletsOf({ meter: chart.meter, measures: [events] }).triplets.flatMap(({ flats }) =>
        flats.map((flat, k): [number, string] => [flat, text(`, ${k + 1}ª de ${flats.length} figuras marcadas com um 3`, `, ${k + 1}${['st', 'nd', 'rd'][k] ?? 'th'} of ${flats.length} values marked with a 3`)])));
      if (strummed || !detail || detail.includes(m)) {
        const first = line.measures.slice(0, m).reduce((sum, e) => sum + e.length, 0);
        const values = events.map((event, i) => {
          const figure = `${describeEvent(event, language, beams.has(i))}${three.get(i) ?? ''}`;
          if (isRest(event) || strummed) return `${i + 1}) ${figure}${at(i)}`;
          const key = writtenKey(event);
          const drawn = signs[first + i];
          const accidental = drawn.sign ? `, ${accidentalWords(`${key[0]}${drawn.sign}/4`, language)}` : '';
          return `${i + 1}) ${figure}, ${staffPlace(key, language)}${accidental}${at(i)}`;
        });
        parts.push(sign('strums', m, `${strummed ? text('barras inclinadas com haste', 'slashes with stems') : text('notas', 'notes')}: ${values.join('; ')}`));
      } else {
        const count = events.filter(event => !isRest(event)).length;
        parts.push(text(`melodia de ${count} ${count === 1 ? 'nota' : 'notas'}`, `a melody of ${count} ${count === 1 ? 'note' : 'notes'}`));
      }
    }
    if (data.toCoda) {
      parts.push(sign('toCoda', m, look ? text('as palavras To Coda e um círculo cortado por uma cruz', 'the words To Coda and a circle crossed by a cross') : 'To Coda'));
    }
    if (data.end) {
      const times = data.end > 2 ? text(`, com ${data.end}x escrito em cima`, `, with ${data.end}x written above`) : '';
      parts.push(sign('end', m, (look ? text('duas barras com dois pontos à esquerda', 'two bar lines with two dots at their left') : text('fecha a repetição', 'the repeat closes')) + times));
    }
    if (data.fine) parts.push(sign('fine', m, text('a palavra Fine no fim', 'the word Fine at its end')));
    if (data.jump) parts.push(sign('jump', m, text(`${jumpText(data.jump)} no fim`, `${jumpText(data.jump)} at its end`)));
    const framed = marked === m ? text(', com uma moldura tracejada', ', in a dashed frame') : '';
    return `${text('Compasso', 'Measure')} ${m + 1}${framed}: ${parts.join('; ')}.`;
  };
  const key = chart.key && chart.key !== 'C' ? `, ${describeSignature(chart.key, language)}` : '';
  const swing = chart.swing ? text(', com a indicação de swing', ', marked swing') : '';
  return `${text(`Partitura de ${measures.length} compassos em ${chart.meter}`, `Chart of ${measures.length} measures in ${chart.meter}`)}${key}${swing}. ${measures.map((_, m) => measureText(m)).join(' ')}`;
}
