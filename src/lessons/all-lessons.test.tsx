import { fireEvent, render, screen } from '@testing-library/react';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { MODULE_FIVE_IDS } from '../games/module-five/questions';
import { MODULE_FOUR_IDS } from '../games/module-four/questions';
import { MODULE_ONE_IDS } from '../games/module-one/questions';
import { STAFF_GAME_IDS } from '../games/module-one/staff';
import { MODULE_THREE_IDS } from '../games/module-three/questions';
import { MODULE_TWO_IDS } from '../games/module-two/questions';
import { TWO_PANE } from '../hooks/useMediaQuery';
import { SettingsProvider } from '../SettingsContext';
import { ClaveSolLesson } from './clave-sol';
import { ClavesLesson } from './claves';
import { LESSONS, type LessonProps } from './index';
import { ModuleFiveLesson } from './module-five';
import { ModuleFourLesson } from './module-four';
import { ModuleOneLesson } from './module-one';
import { ModuleThreeLesson } from './module-three';
import { ModuleTwoLesson } from './module-two';
import { PautaILesson } from './pauta-i';
import { PautaIILesson } from './pauta-ii';

// VexFlow needs a real layout engine; the notation is checked in the browser.
vi.mock('../components/StaffDiagram', () => ({ StaffDiagram: () => <div>Staff diagram</div> }));
vi.mock('../components/Staff', () => ({ Staff: () => <div>Staff</div> }));
vi.mock('../components/MeasureNotation', () => ({ MeasureNotation: () => <div>Measure</div> }));
vi.mock('../components/PositionNotation', () => ({ PositionNotation: () => <div>Tab and staff</div> }));
vi.mock('../components/GuitarTab', () => ({ GuitarTab: () => <div>Tab</div> }));

type Lesson = (props: LessonProps) => ReactElement;
const ALL: [string, Lesson][] = [
  ['pauta-i', p => <PautaILesson {...p} />],
  ['pauta-ii', p => <PautaIILesson {...p} />],
  ['claves', p => <ClavesLesson {...p} />],
  ['clave-sol', p => <ClaveSolLesson {...p} />],
  ...MODULE_ONE_IDS.map((id): [string, Lesson] => [id, p => <ModuleOneLesson id={id} {...p} />]),
  ...MODULE_TWO_IDS.map((id): [string, Lesson] => [id, p => <ModuleTwoLesson id={id} {...p} />]),
  ...MODULE_THREE_IDS.map((id): [string, Lesson] => [id, p => <ModuleThreeLesson id={id} {...p} />]),
  ...MODULE_FOUR_IDS.map((id): [string, Lesson] => [id, p => <ModuleFourLesson id={id} {...p} />]),
  ...MODULE_FIVE_IDS.map((id): [string, Lesson] => [id, p => <ModuleFiveLesson id={id} {...p} />]),
];

function setLayout(wide: boolean) {
  window.matchMedia = ((query: string) => ({
    matches: wide && query === TWO_PANE, media: query,
    addEventListener: () => {}, removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}

// The heading, copy and visual of every step, as text, in one layout.
function readSteps(lesson: Lesson, wide: boolean, next: string): string[] {
  setLayout(wide);
  const { unmount } = render(<SettingsProvider>{lesson({ onExit: () => {}, onPractice: () => {} })}</SettingsProvider>);
  const texts: string[] = [];
  for (;;) {
    const heading = document.querySelector('main h2')?.textContent ?? '';
    const copy = document.querySelector('main .lesson-text')?.textContent ?? '';
    const visual = document.querySelector(wide ? 'main .lesson-panel' : 'main .lesson-visual');
    expect(heading.length, 'heading').toBeGreaterThan(0);
    expect(copy.length, `copy of "${heading}"`).toBeGreaterThan(40);
    expect(visual, `visual of "${heading}"`).not.toBeNull();
    texts.push(`${heading}\n${copy}\n${visual!.textContent}\n${visual!.querySelectorAll('svg, button').length}`);
    const button = screen.queryByRole('button', { name: next });
    if (!button) break;
    fireEvent.click(button);
  }
  unmount();
  return texts;
}

afterEach(() => {
  delete (window as { matchMedia?: unknown }).matchMedia;
});

describe('every lesson in both layouts', () => {
  it('covers every topic', () => {
    expect(ALL.map(([id]) => id).sort()).toEqual(Object.keys(LESSONS).sort());
  });

  it.each(ALL)('%s shows the same steps, copy and visuals in one column and in two panes', (_, lesson) => {
    for (const language of ['en', 'pt'] as const) {
      localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation: 'both' }));
      const next = language === 'pt' ? 'Próxima' : 'Next';
      const narrow = readSteps(lesson, false, next);
      const wide = readSteps(lesson, true, next);
      expect(narrow.length).toBe(6);
      expect(wide).toEqual(narrow);
    }
  });

  // Their copy is written in one kind of note name and follows the setting; the lesson on both kinds shows both.
  const FOLLOWING = ALL.filter(([id]) => id !== 'notacao-alfabetica' && [...STAFF_GAME_IDS, ...MODULE_ONE_IDS, ...MODULE_TWO_IDS].includes(id as never));
  it.each(FOLLOWING)('%s names the notes as the setting asks', (_, lesson) => {
    const copy = (language: 'pt' | 'en', notation: string) => {
      localStorage.setItem('musicgame.settings', JSON.stringify({ language, notation }));
      return readSteps(lesson, false, language === 'pt' ? 'Próxima' : 'Next')
        .map(step => step.split('\n').slice(0, 2).join('\n')).join('\n')
        // The names of clefs stay.
        .replace(/clave de (Sol|Fá|Dó)/gi, '').replace(/[GFC] clef/g, '');
    };
    expect(copy('pt', 'letter')).not.toMatch(/(^|\P{L})(Dó|Ré|Mi|Fá|Sol|Lá|Si)(?!\p{L})/u);
    // A lone letter left in English is the article "A".
    for (const [, before, letter, after] of copy('en', 'solfege').matchAll(/(.{0,2})\b([A-G])\b(.{0,2})/gs)) {
      expect(`${before}|${letter}|${after}`).toMatch(/^(|\n|.*[.:?!“(] ?|.*\n)\|A\| [a-z0-9]$/s);
    }
  });
});
