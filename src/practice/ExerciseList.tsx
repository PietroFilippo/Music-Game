import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { Icon } from '../components/Icon';
import { focusIfLost } from '../hooks/screen';
import { useI18n } from '../hooks/useI18n';
import { TWO_PANE, useMediaQuery } from '../hooks/useMediaQuery';
import { useSettings } from '../SettingsContext';
import { allPractice, lastPracticed, practiceRecord, resetExercises } from '../store/practice';
import type { Language } from '../types';
import type { PracticeId } from './ids';
import { Labels } from './Labels';
import { EXERCISE_COUNT, EXERCISES, LEVELS, SECTION_IDS, SECTIONS, sectionOf, STYLES, type Exercise } from './library';
import { AREAS, hasWords, matches, NO_FILTERS, pickExercise, PLAYED_WITH, TIMES, type Filters } from './pick';
import { loadPrefs, savePrefs } from './prefs';
import { prose, type Text } from './text';
import { needsWork } from './weak';

const DAY = 24 * 60 * 60 * 1000;
/** "today", "yesterday", "3 days ago", by the calendar. */
export function daysAgo(at: string, language: Language, now = new Date()): string {
  const midnight = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const days = Math.max(0, (midnight(now) - midnight(new Date(at))) / DAY);
  return new Intl.RelativeTimeFormat(language, { numeric: days < 2 ? 'auto' : 'always' }).format(-days, 'day');
}

// The last search, kept while an exercise is open to go back to its results.
let lastSearch = '';

/** Every exercise by section, with a search, filters by label and one picked at random. */
export function ExerciseList({ from, onOpen }: { from: PracticeId | null; onOpen: (id: PracticeId) => void }) {
  const { t, lang } = useI18n();
  const { settings } = useSettings();
  const say = (text: Text) => prose(text, lang, settings.notation);
  const [filters, setFilters] = useState(() => loadPrefs().filters);
  const [search, setSearch] = useState(() => (lastSearch = from ? lastSearch : ''));
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [picked, setPicked] = useState<PracticeId[]>([]);
  const wide = useMediaQuery(TWO_PANE);

  // Back from an exercise, the list goes on from its place in it.
  useEffect(() => {
    const row = from && document.getElementById(`exercise-${from}`);
    if (!row) return;
    row.scrollIntoView?.({ block: 'center' });
    row.focus({ preventScroll: true });
  }, []);

  // An exercise brings the code that draws staves, which is large: it is loaded while the list is being read.
  useEffect(() => {
    const load = () => { for (const part of [import('./ExercisePage'), import('./PatternStaff')]) part.catch(() => { /* Loaded when it is needed. */ }); };
    if (!('requestIdleCallback' in window)) return;
    const idle = window.requestIdleCallback(load, { timeout: 4000 });
    return () => window.cancelIdleCallback(idle);
  }, []);

  const change = (patch: Partial<Filters>) => {
    const to = { ...filters, ...patch };
    setFilters(to);
    savePrefs({ filters: to });
    setPicked([]);
  };
  const find = (words: string) => { setSearch(words); setPicked([]); lastSearch = words; };
  const field = useRef<HTMLInputElement>(null);
  // A search looks at everything written on an exercise's row, and at its title in the other language too.
  const wordsOf = (e: Exercise) => [
    e.title.pt, e.title.en, say(e.purpose), t(`practice.technique.${e.technique}`),
    t(`practice.level.${e.level}`), t(`practice.hands.${e.hands}`), t('practice.minutes', { n: e.minutes }), e.warmup ? t('practice.warmup') : '', ...e.styles.map(style => t(`practice.style.${style}`)),
  ].join(' ');
  const shown = EXERCISES.filter(e => matches(e, filters) && hasWords(wordsOf(e), search));
  const on = Object.values(filters).filter(Boolean).length;
  const narrowed = on > 0 || search.trim() !== '';
  const suggestion = EXERCISES.find(e => e.id === picked.at(-1));
  const pick = () => {
    const found = pickExercise(shown, lastPracticed, picked, Date.now(), Math.random, needsWork);
    if (found) setPicked([...picked, found.id]);
  };
  // With one exercise to pick from, the button that picks gives way to the one that opens it.
  const openButton = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (picked.length) focusIfLost(openButton.current); }, [picked]);

  const select = (name: 'level' | 'style' | 'time' | 'hands', values: readonly string[], text: (value: string) => string) => (
    <Choice label={t(`practice.filter.${name}`)} value={filters[name]} onChange={value => change({ [name]: value })}>
      <option value="">{t('practice.filter.any')}</option>
      {values.map(value => <option key={value} value={value}>{text(value)}</option>)}
    </Choice>
  );
  const filterFields = (
    <div className="practice-filters" id="practice-filters">
      <Choice label={t('practice.filter.area')} value={filters.area} onChange={value => change({ area: AREAS.find(a => a === value) ?? null })}>
        <option value="">{t('practice.filter.any')}</option>
        {SECTION_IDS.map(id => (
          <optgroup key={id} label={t(`practice.section.${id}`)}>
            <option value={id}>{t('practice.filter.whole', { section: t(`practice.section.${id}`) })}</option>
            {SECTIONS[id].map(technique => <option key={technique} value={technique}>{t(`practice.technique.${technique}`)}</option>)}
          </optgroup>
        ))}
      </Choice>
      {select('level', LEVELS, v => t(`practice.level.${v}`))}
      {select('style', STYLES, v => t(`practice.style.${v}`))}
      {select('time', TIMES, v => t(`practice.time.${v}`))}
      {select('hands', PLAYED_WITH, v => t(`practice.with.${v}`))}
      <button type="button" className="toggle-chip practice-warmups" aria-pressed={filters.warmup} onClick={() => change({ warmup: !filters.warmup })}>
        {t('practice.filter.warmup')}
      </button>
    </div>
  );

  return (
    <>
      <section className="card hero practice-pick" aria-labelledby="practice-pick">
        <div className="practice-pick-text" role="status">
          {suggestion && <p className="label">{t('practice.pick.label')}</p>}
          <h2 id="practice-pick">{suggestion ? say(suggestion.title) : t('practice.pick.title')}</h2>
          <p>{suggestion ? say(suggestion.purpose) : t(narrowed ? 'practice.pick.textFiltered' : 'practice.pick.text')}</p>
          {suggestion && needsWork(suggestion.id) && <p className="practice-pick-why">{t('practice.pick.why')}</p>}
          {suggestion && <Labels exercise={suggestion} />}
        </div>
        <div className="practice-pick-actions">
          {suggestion && (
            <button ref={openButton} type="button" className="btn btn-primary" onClick={() => onOpen(suggestion.id)}>
              {t('practice.pick.open')} <Icon name="arrowRight" size={18} />
            </button>
          )}
          {/* The same button before and after, so the keyboard stays on it. */}
          {!(suggestion && shown.length < 2) && (
            <button type="button" className={`btn ${suggestion ? 'btn-secondary' : 'btn-primary'}`} disabled={!shown.length} onClick={pick}>
              <Icon name="dice" size={18} /> {t(suggestion ? 'practice.pick.another' : 'practice.pick.do')}
            </button>
          )}
        </div>
      </section>

      <div className="practice-filter-bar">
        <input ref={field} type="search" className="practice-search" value={search} aria-label={t('practice.search')} placeholder={t('practice.searchHint')}
          enterKeyHint="search" onChange={e => find(e.target.value)} />
        {!wide && (
          <button type="button" className="btn btn-secondary sm" aria-expanded={filtersOpen} aria-controls="practice-filters" onClick={() => setFiltersOpen(!filtersOpen)}>
            <Icon name="filter" size={18} /> {on > 0 ? t('practice.filters.on', { n: on }) : t('practice.filters')}
          </button>
        )}
        {wide && filterFields}
        {narrowed && <button type="button" className="btn btn-ghost sm" onClick={() => { find(''); change(NO_FILTERS); field.current?.focus(); }}>{t('practice.filter.clear')}</button>}
        <p className="label practice-shown" role="status">{narrowed && t('practice.filter.shown', { n: shown.length, total: EXERCISE_COUNT })}</p>
      </div>
      {!wide && filtersOpen && filterFields}

      {shown.length === 0 && <p className="muted">{t('practice.filter.none')}</p>}
      <div className="practice-sections">
        {SECTION_IDS.map(section => {
          const inside = shown.filter(e => sectionOf(e.technique) === section);
          if (!inside.length) return null;
          return (
            <section key={section} className="card practice-section" aria-labelledby={`section-${section}`}>
              <h2 id={`section-${section}`}>{t(`practice.section.${section}`)}</h2>
              <ul>
                {inside.map(e => <li key={e.id}><Row exercise={e} title={say(e.title)} purpose={say(e.purpose)} onOpen={() => onOpen(e.id)} /></li>)}
              </ul>
            </section>
          );
        })}
      </div>
      {Object.keys(allPractice().exercises).length > 0 && (
        <button type="button" className="btn btn-ghost sm practice-reset" onClick={() => setResetting(true)}>{t('practice.reset')}</button>
      )}
      {resetting && (
        <ConfirmDialog title={t('practice.resetTitle')} note={t('practice.resetNote')} cancelLabel={t('practice.cancel')} confirmLabel={t('practice.delete')}
          onCancel={() => setResetting(false)} onConfirm={() => { resetExercises(); setResetting(false); }} />
      )}
    </>
  );
}

function Choice({ label, value, onChange, children }: { label: string; value: string | null; onChange: (value: string | null) => void; children: ReactNode }) {
  return (
    <label className={`practice-choice${value ? ' on' : ''}`}>
      <span className="label">{label}</span>
      <select value={value ?? ''} onChange={e => onChange(e.target.value || null)}>{children}</select>
    </label>
  );
}

function Row({ exercise, title, purpose, onOpen }: { exercise: Exercise; title: string; purpose: string; onOpen: () => void }) {
  const { t, lang } = useI18n();
  const { id, parts, count } = exercise;
  const record = practiceRecord(id);
  const last = lastPracticed(id);
  const done = parts.filter(p => (record?.parts[p.id]?.best ?? 0) >= (count?.goal ?? p.tempo.goal)).length;
  return (
    <button type="button" id={`exercise-${id}`} className="practice-row" aria-labelledby={`title-${id}`} aria-describedby={`about-${id}`} onClick={onOpen}>
      <span className="practice-row-title" id={`title-${id}`}>{title}</span>
      <span className="practice-row-about" id={`about-${id}`}>
        <span className="practice-row-purpose">{purpose}</span>
        <Labels exercise={exercise} />
        {last && (
          <span className="practice-row-last">
            {daysAgo(last, lang)}{done > 0 && ` · ${t('practice.partsDone', { done, total: parts.length })}`}
          </span>
        )}
      </span>
      <Icon name="chevronRight" size={18} />
    </button>
  );
}
