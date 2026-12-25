import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { timingInSeconds, type RhythmLine } from '../music/timing';
import { placeBars } from '../practice/pattern';
import { rhythmLine } from '../games/module-six/rhythm';
import { SettingsProvider } from '../SettingsContext';
import { ModuleSixLesson } from './module-six';
import { handStrokes, patternSound, SHUFFLE, type FineRhythmLessonId } from './module-six-rhythm';

// VexFlow needs a real layout engine: the drawings stand in as named images, and keep the lines they were given.
const drawn: RhythmLine[] = [];
vi.mock('../components/MeasureNotation', () => ({
  MeasureNotation: ({ line, label, tab, counts }: { line: RhythmLine; label: string; tab?: boolean; counts?: boolean }) => {
    drawn.push(line);
    return <div role="img" aria-label={label}>{`Measure${tab ? ' with tab' : ''}${counts ? ' counted' : ''}`}</div>;
  },
}));

const IDS: FineRhythmLessonId[] = ['semicolcheias', 'colcheia-pontuada', 'tercinas', 'swing'];

function open(id: FineRhythmLessonId, language: 'pt' | 'en', steps = 0) {
  localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation: 'letter' }));
  render(<SettingsProvider><ModuleSixLesson id={id} onExit={() => {}} onPractice={() => {}} /></SettingsProvider>);
  const next = () => {
    drawn.length = 0;
    fireEvent.click(screen.getByRole('button', { name: language === 'pt' ? 'Próxima' : 'Next' }));
  };
  for (let i = 0; i < steps; i++) next();
  const copy = () => document.querySelector('main .lesson-text')!;
  // The syllables of a beat are joined by hyphens that do not break.
  const written = () => [...copy().querySelectorAll('[aria-hidden="true"]')].map(e => e.textContent!.replace(/\u2011/g, '-'));
  const spoken = () => [...copy().querySelectorAll('.visually-hidden')].map(e => e.textContent);
  const strip = (name: string) => [...screen.getByRole('list', { name }).querySelectorAll('li')]
    .map(li => `${li.querySelector('.stroke-arrow')!.textContent}${li.className === 'stroke-on' ? '!' : ''}`).join(' ');
  return { next, copy, written, spoken, strip };
}

afterEach(() => { drawn.length = 0; });

describe('the four rhythm lessons', () => {
  it.each(IDS)('%s has six steps in both languages, each with something to see and to hear, and ends on the guitar', id => {
    for (const language of ['pt', 'en'] as const) {
      const { next } = open(id, language);
      const titles: string[] = [];
      for (let i = 0; i < 6; i++) {
        titles.push(screen.getByRole('heading', { level: 2 }).textContent!);
        expect(document.querySelectorAll('main .lesson-visual [role="img"]').length, titles[i]).toBeGreaterThan(0);
        expect(document.querySelectorAll('main .lesson-visual .hear-button').length, titles[i]).toBeGreaterThan(0);
        expect(document.querySelector('main .lesson-text')!.textContent, titles[i]).not.toMatch(/—|undefined/);
        if (i < 5) next();
      }
      expect(new Set(titles).size).toBe(6);
      expect(titles[5]).toBe(language === 'pt' ? 'No seu instrumento' : 'On your guitar');
      expect(document.querySelector('main .lesson-text')!.textContent).toMatch(language === 'pt' ? /\dª corda, casa \d/ : /string \d, fret \d/);
      expect(screen.getByRole('button', { name: language === 'pt' ? 'Praticar' : 'Practice' })).toBeDefined();
      cleanup();
    }
  });
});

describe('the Counting Sixteenths lesson', () => {
  it('adds two syllables to the count, and says each as its language does', () => {
    const { written, spoken } = open('semicolcheias', 'pt');
    expect(written()).toEqual(['1-i-e-a', '1-i-e-a 2 3-i-e-a 4']);
    expect(spoken()[0]).toBe('1, i do 1, e do 1, a do 1');
  });

  it('tells the eighth first from the eighth last by the second beam, and counts through the rests', () => {
    const { next, written, copy } = open('semicolcheias', 'en', 1);
    expect(written()).toEqual(['1-&-a', '1-e-&']);
    expect(copy().textContent).toContain('the second joins only the two sixteenths');
    next();
    expect(written()).toEqual(['(1)-e-&-a 2 (3)-&-a 4']);
  });

  it('picks every "&" down in sixteenths, passing over the string through a held note and a rest', () => {
    const { strip, copy } = open('semicolcheias', 'en', 3);
    expect(strip('Alternate picking')).toBe('↓! ↑ ↓! ↑! ↓ ↑! ↓! ↑');
    expect(copy().textContent).toContain('down on 1, down on the “&” of 1, up on the “a” of 1, up on the “e” of 2, down on the “&” of 2');
    expect(screen.getByRole('list').textContent).toContain('e of 1: up, passing over');
  });

  it('ends with a gallop on the low strings, a repeated place named once', () => {
    const { copy, written } = open('semicolcheias', 'pt', 5);
    expect(copy().textContent).toContain('6ª corda solta (3 vezes) – 6ª corda, casa 3 (3 vezes) – 5ª corda solta (2 vezes) – 5ª corda, casa 2 – 6ª corda solta');
    expect(written()).toEqual(['1-e-a 2-e-a 3-i-e 4']);
  });
});

describe('the Dotted Eighths and Syncopation lesson', () => {
  it('counts the pair both ways round', () => {
    const { next, written } = open('colcheia-pontuada', 'en');
    expect(written()).toEqual(['1-a 2 3-a 4']);
    next();
    expect(written()).toEqual(['1-e']);
  });

  it('picks sixteenth, eighth, sixteenth down, up, up', () => {
    const { strip, written } = open('colcheia-pontuada', 'pt', 2);
    expect(written()).toEqual(['1-i-a', '1-i-a 2-a']);
    expect(strip('Palhetada alternada')).toBe('↓! ↑! ↓ ↑! ↓! ↑ ↓ ↑!');
  });

  it('shows the same attacks with the long notes held and cut short', () => {
    open('colcheia-pontuada', 'en', 3);
    const [held, cut] = drawn.slice(-2);
    const picked = (line: RhythmLine) => handStrokes(line, 12).filter(s => s.plays).map(s => s.onset);
    expect(picked(held)).toEqual([0, 36, 48, 60, 84]);
    expect(picked(cut)).toEqual(picked(held));
    expect(cut.measures[0].filter(e => e.rest)).toHaveLength(2);
  });

  it('ties a note into the beat, with its tab', () => {
    const { copy, written } = open('colcheia-pontuada', 'en', 4);
    expect(screen.getByRole('img', { name: /^Staff with tab below.*the tied note is in parentheses/ }).textContent).toBe('Measure with tab counted');
    expect(written()).toEqual(['1 2-a 3 4']);
    expect(copy().textContent).toContain('you count the 3 anyway');
  });
});

describe('the Triplets lesson', () => {
  it('sets three even notes beside two and beside an uneven three', () => {
    const { written } = open('tercinas', 'en', 1);
    expect(written()).toEqual(['1-trip-let', '1-&-a']);
    expect(['Two eighths', 'Eighth-note triplet', 'Eighth and two sixteenths'].map(caption => screen.getByText(caption).tagName)).toEqual(Array(3).fill('FIGCAPTION'));
    expect(screen.getAllByRole('button', { name: /^Listen: / })).toHaveLength(3);
  });

  it('places quarter triplets on every other note of six', () => {
    const { next, written } = open('tercinas', 'pt', 2);
    expect(written()).toEqual(['1-pla 2-tri 3-(tri)-pla 4']);
    next();
    expect(written()).toEqual(['1-pla 2-tri 3 4']);
    const [six, three] = drawn.slice(-2);
    const starts = (line: RhythmLine) => handStrokes(line, 16).filter(s => s.plays).map(s => s.onset);
    expect(starts(three).slice(0, 3)).toEqual(starts(six).filter((_, i) => i % 2 === 0).slice(0, 3));
  });

  it('picks them two ways: alternating, where the next beat starts up, and down on every beat', () => {
    const { strip } = open('tercinas', 'en', 4);
    expect(strip('Always alternating')).toBe('↓! ↑! ↓! ↑! ↓! ↑!');
    expect(strip('Down, up, down on every beat')).toBe('↓! ↑! ↓! ↓! ↑! ↓!');
  });
});

describe('the Swing and Shuffle lesson', () => {
  it('writes the pair and what is played, which sound the same', () => {
    const { next, copy } = open('swing', 'en');
    expect(drawn[drawn.length - 1].swing).toBe(true);
    expect(screen.getByRole('button', { name: /Listen without swing/ })).toBeDefined();
    next();
    const [marked, spelled] = drawn.slice(-2);
    expect([marked.swing, spelled.swing]).toEqual([true, undefined]);
    expect(copy().textContent).toContain('instead of halfway through the beat, it falls where “let” would be');
  });

  it('says that two to one is a rule of thumb, and what is snappier', () => {
    const { copy } = open('swing', 'en', 3);
    expect(copy().textContent).toContain('is a rule of thumb');
    expect(copy().textContent).toContain('the faster the tempo, the more even');
    expect(copy().textContent).toContain('three to one');
  });

  it('shows a shuffle on two strings in tab, and plays both strings long and short', () => {
    const { copy } = open('swing', 'pt', 4);
    expect(copy().textContent).toContain('a 5ª corda solta com a 4ª corda na casa 2');
    expect(copy().textContent).toContain('“Shuffle” ou “Swing”, sem desenho');
    expect(screen.getByRole('img', { name: 'Shuffle nas cordas 5 e 4, em tablatura' })).toBeDefined();
    expect(placeBars(SHUFFLE).map(e => e.notes.map(n => `${n.string + 1}/${n.fret}`).join('+'))).toEqual(['5/0+4/2', '5/0+4/2', '5/0+4/4', '5/0+4/4', '5/0+4/2', '5/0+4/2', '5/0+4/4', '5/0+4/4']);
    const { notes, clicks, duration } = timingInSeconds(patternSound(SHUFFLE, 60));
    // A measure of clicks, then twice through: two strings at every attack, the short one on the last third.
    expect(duration).toBe(12);
    expect(clicks).toHaveLength(12);
    expect(notes).toHaveLength(2 * 2 * 8);
    expect(notes.slice(0, 6).map(n => [n.midi, Math.round(n.start * 3)])).toEqual([[45, 12], [52, 12], [45, 14], [52, 14], [45, 15], [54, 15]]);
  });
});

describe('the strokes of the picking hand', () => {
  it('does not pick a tied note again', () => {
    const line = rhythmLine({ rhythm: '8d 16~ 8 8', meter: '2/4', pitches: 'g4 a4 b4' });
    expect(handStrokes(line, 12).filter(s => s.plays).map(s => [s.onset, s.down])).toEqual([[0, true], [36, false], [72, true]]);
  });
});
