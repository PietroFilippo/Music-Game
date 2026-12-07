import { useState } from 'react';
import { Fretboard, type FretMarker } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { PositionNotation } from '../components/PositionNotation';
import { useI18n } from '../hooks/useI18n';
import { naturalAt, pitchClassAt, samePosition, soundingMidi, STRING_COUNT, type FretPosition } from '../music/guitar';
import { naturalForPitchClass, pitchClassLabel, spell, spelledLabel } from '../music/notes';
import { useSettings } from '../SettingsContext';

export type NoteFilter = 'all' | 'naturals';
export type Spelling = '#' | 'b';

const FRETS = 12;
const PITCH_CLASSES = Array.from({ length: 12 }, (_, pc) => pc);
const POSITIONS: FretPosition[] = Array.from({ length: STRING_COUNT }, (_, string) =>
  Array.from({ length: FRETS + 1 }, (_, fret) => ({ string, fret }))).flat();

interface Props {
  filter: NoteFilter;
  spelling: Spelling;
  onFilter: (filter: NoteFilter) => void;
  onSpelling: (spelling: Spelling) => void;
}

// Every note on the neck, frets 0–12, to find your way around: tap a position
// or a note name to light up every place that note is played.
export function NeckMap({ filter, spelling, onFilter, onSpelling }: Props) {
  const { t } = useI18n();
  const { settings } = useSettings();
  const [selected, setSelected] = useState<FretPosition | null>(null);
  const [highlight, setHighlight] = useState<number | null>(null);
  const short = (pc: number) => spelledLabel(spell(pc, spelling), settings.notation === 'solfege' ? 'solfege' : 'letter', settings.language);

  const shown = (p: FretPosition) => filter === 'all' || naturalAt(p) !== null || pitchClassAt(p) === highlight;
  const markers: FretMarker[] = POSITIONS.flatMap((p): FretMarker[] => {
    const pc = pitchClassAt(p);
    const natural = naturalAt(p) !== null;
    if (!shown(p)) return [];
    const tone = selected && samePosition(p, selected) ? 'accent' : pc === highlight ? 'root' : natural ? 'plain' : 'quiet';
    return [{ ...p, label: short(pc), tone }];
  });

  const pick = (pc: number) => {
    setSelected(null);
    setHighlight(current => (current === pc ? null : pc));
  };
  const choose = (p: FretPosition) => {
    setSelected(p);
    setHighlight(pitchClassAt(p));
  };
  const count = highlight === null ? 0 : POSITIONS.filter(p => pitchClassAt(p) === highlight).length;

  return (
    <div className="ref-notes">
      <p className="ref-intro">{t('reference.notes.intro')}</p>
      <div className="ref-controls">
        <div className="ref-control">
          <span className="setting-label" id="ref-show">{t('reference.notes.show')}</span>
          <div className="segmented" role="group" aria-labelledby="ref-show">
            {(['all', 'naturals'] as const).map(value => (
              <button key={value} type="button" aria-pressed={filter === value} onClick={() => onFilter(value)}>
                {t(`reference.notes.${value}`)}
              </button>
            ))}
          </div>
        </div>
        <div className="ref-control">
          <span className="setting-label" id="ref-spelling">{t('reference.notes.spelling')}</span>
          <div className="segmented" role="group" aria-labelledby="ref-spelling">
            {(['#', 'b'] as const).map(value => (
              <button key={value} type="button" aria-pressed={spelling === value} onClick={() => onSpelling(value)}
                aria-label={t(value === '#' ? 'reference.notes.sharps' : 'reference.notes.flats')}>
                {value === '#' ? '♯' : '♭'}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="ref-control">
        <span className="setting-label" id="ref-find">{t('reference.notes.find')}</span>
        <div className="ref-roots" role="group" aria-labelledby="ref-find">
          {PITCH_CLASSES.map(pc => (
            <button key={pc} type="button" className="toggle-chip ref-root" aria-pressed={highlight === pc} onClick={() => pick(pc)}>
              {short(pc)}
            </button>
          ))}
        </div>
      </div>
      <Fretboard frets={FRETS} markers={markers} stringLabels="both" showFretNumbers onSelect={choose}
        describeCell={p => (shown(p) ? short(pitchClassAt(p)) : undefined)} label={t('reference.notes.label')} />
      <div className="explorer-detail">
        <div className="explorer-readout" aria-live="polite">
          {highlight !== null ? (
            <>
              <strong>{pitchClassLabel(highlight, settings.notation, settings.language)}</strong>
              {selected && (selected.fret === 0
                ? t('explorer.openPosition', { string: selected.string + 1 })
                : t('explorer.position', { string: selected.string + 1, fret: selected.fret }))}
              <p className="ref-count">{t('reference.notes.count', { n: count })}</p>
              {filter === 'naturals' && naturalForPitchClass(highlight) === null && (
                <p className="explorer-hint">{t('reference.notes.highlightKept')}</p>
              )}
              {!selected && <p className="explorer-hint">{t('reference.notes.pickPosition')}</p>}
            </>
          ) : <p className="explorer-hint">{t('explorer.hint')}</p>}
        </div>
        {selected && (
          <>
            <PositionNotation position={selected} flat={spelling === 'b'} />
            <HearButton notes={[soundingMidi(selected)]} />
          </>
        )}
      </div>
      <p className="ref-footnote">{t('reference.notes.repeat')}</p>
    </div>
  );
}
