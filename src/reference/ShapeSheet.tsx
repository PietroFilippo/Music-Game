import { useRef, useState } from 'react';
import { ChordDiagram, type DiagramDot } from '../components/ChordDiagram';
import { Fretboard, type MarkerTone } from '../components/Fretboard';
import { HearButton } from '../components/HearButton';
import { createCopy, noteKey } from '../games/fretboard/model';
import { useI18n } from '../hooks/useI18n';
import { TWO_PANE, useMediaQuery } from '../hooks/useMediaQuery';
import { chordSymbol, SEVENTHS, spellChordTone, TRIADS, type ChordQuality } from '../music/chords';
import { soundingMidi } from '../music/guitar';
import {
  CAGED_SHAPES, HANDOUT_ROOTS, HANDOUT_SEVENTH_ORDER, HANDOUT_TRIADS, SEVENTH_FORMATIONS, seventhVoicing, triadArpeggio,
  type HandoutDot, type HandoutShape,
} from '../music/handouts';
import { spell, spelledPitchClass, type SpelledNote } from '../music/notes';
import { useSettings } from '../SettingsContext';

export type SheetKind = 'triads' | 'sevenths';
export type LabelMode = 'degrees' | 'notes' | 'dots';
export const LABEL_MODES: readonly LabelMode[] = ['degrees', 'notes', 'dots'];

interface Entry {
  /** Stays the same when the root changes, so the selection follows the shape. */
  key: string;
  /** The card's title: the shape name for triads, the chord symbol for sevenths. */
  title: string;
  symbol: string;
  quality: ChordQuality;
  shape: HandoutShape;
  /** Whether the shape is a chord to strum rather than an arpeggio. */
  chord: boolean;
}

interface Row {
  key: string;
  heading: string;
  note?: string;
  entries: Entry[];
}

interface Props {
  kind: SheetKind;
  root: SpelledNote;
  labels: LabelMode;
  onRoot: (root: SpelledNote) => void;
  onLabels: (labels: LabelMode) => void;
}

// One of the teacher's handouts, drawn from any root: rows of small diagrams
// as on the page, and the selected one on the whole neck with its notes.
export function ShapeSheet({ kind, root, labels, onRoot, onLabels }: Props) {
  const { t, lang } = useI18n();
  const { settings } = useSettings();
  const copy = createCopy(lang, settings.notation);
  const wide = useMediaQuery(TWO_PANE);
  // On a phone a whole neck would draw the shape smaller than its thumbnail; the box is shown large instead.
  const compact = useMediaQuery('(max-width: 600px)');
  const detailRef = useRef<HTMLElement>(null);

  const rows: Row[] = kind === 'triads'
    ? HANDOUT_TRIADS.map(quality => ({
      key: quality,
      heading: `${t(`reference.triads.${quality}`)} · ${chordSymbol(root, TRIADS[quality], lang)}`,
      entries: CAGED_SHAPES.map(shape => ({
        key: `${quality}:${shape}`,
        title: t('reference.shape', { shape }),
        symbol: chordSymbol(root, TRIADS[quality], lang),
        quality: TRIADS[quality],
        shape: triadArpeggio(root, quality, shape),
        chord: false,
      })),
    }))
    : SEVENTH_FORMATIONS.map(formation => ({
      key: formation.id,
      heading: t('reference.formation', { formula: formation.formula.join('-'), string: formation.rootString + 1 }),
      note: formation.redrawn ? t('reference.redrawn') : undefined,
      entries: HANDOUT_SEVENTH_ORDER.map(quality => ({
        key: `${formation.id}:${quality}`,
        title: chordSymbol(root, SEVENTHS[quality], lang),
        symbol: chordSymbol(root, SEVENTHS[quality], lang),
        quality: SEVENTHS[quality],
        shape: seventhVoicing(root, formation, quality),
        chord: true,
      })),
    }));
  const entries = rows.flatMap(r => r.entries);
  const [selectedKey, setSelectedKey] = useState(entries[0].key);
  const selected = entries.find(e => e.key === selectedKey) ?? entries[0];
  const selectedRow = rows.find(r => r.entries.includes(selected))!;
  // Diagrams in a row share one frame, so their shapes compare at one scale.
  const columns = (row: Row) => Math.max(4, ...row.entries.map(e => e.shape.frets.to - e.shape.frets.from + 1));

  /** The chord tone's name, spelled from the root; a plain sharp or flat if that would need a double accidental. */
  const noteName = (quality: ChordQuality, toneIndex: number) => spellChordTone(root, quality.tones[toneIndex])
    ?? spell(spelledPitchClass(root) + quality.tones[toneIndex].semitones, root.accidental === 'b' ? 'b' : '#');
  const label = (e: Entry, d: HandoutDot) => labels === 'degrees' ? d.degree
    : labels === 'notes' ? copy.shortSpelled(noteName(e.quality, d.toneIndex)) : undefined;
  const diagramDots = (e: Entry): DiagramDot[] => e.shape.dots.map(d => ({ position: d.position, label: label(e, d), root: d.toneIndex === 0 }));
  const rootDot = (e: Entry) => e.shape.dots.find(d => d.toneIndex === 0 && d.position.string === e.shape.rootString)!;
  const where = (e: Entry) => {
    const p = rootDot(e).position;
    return p.fret === 0 ? t('reference.rootOpen', { string: p.string + 1 }) : t('reference.rootAt', { string: p.string + 1, fret: p.fret });
  };
  // Unlabeled, the neck follows the handouts like the small diagrams: the root hollow, the rest filled.
  const tone = (d: HandoutDot): MarkerTone => labels === 'dots'
    ? (d.toneIndex === 0 ? 'rootRing' : 'solid')
    : (d.toneIndex === 0 ? 'root' : 'plain');
  const describe = (e: Entry) => [e.chord ? '' : e.title, where(e)].filter(Boolean).join(' · ');

  const select = (e: Entry) => {
    setSelectedKey(e.key);
    // In one column the detail is above the sheet; bring it into view.
    if (!wide) detailRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' });
  };

  const pitches = selected.shape.dots.map(d => soundingMidi(d.position));
  const chordTones = selected.quality.tones.map((tone, i) =>
    `${copy.spelled(noteName(selected.quality, i))} (${i === 0 ? 'R' : tone.degree})`);

  return (
    <div className="ref-sheet">
      <div className="ref-controls">
        <div className="ref-control">
          <span className="setting-label" id="ref-root">{t('reference.root')}</span>
          <div className="ref-roots" role="group" aria-labelledby="ref-root">
            {HANDOUT_ROOTS.map(r => (
              <button key={noteKey(r)} type="button" className="toggle-chip ref-root" aria-pressed={noteKey(r) === noteKey(root)}
                onClick={() => onRoot(r)}>
                {copy.shortSpelled(r)}
              </button>
            ))}
          </div>
        </div>
        <div className="ref-control">
          <span className="setting-label" id="ref-labels">{t('reference.labels')}</span>
          <div className="segmented" role="group" aria-labelledby="ref-labels">
            {LABEL_MODES.map(mode => (
              <button key={mode} type="button" aria-pressed={labels === mode} onClick={() => onLabels(mode)}>
                {t(`reference.labels.${mode}`)}
              </button>
            ))}
          </div>
        </div>
      </div>

      <section ref={detailRef} className="card ref-detail" aria-labelledby="ref-detail-title">
        <div className="ref-detail-info">
          <p className="label">{selectedRow.heading}</p>
          <h2 id="ref-detail-title" className="ref-detail-title">
            <span className="readout">{selected.symbol}</span>
            {!selected.chord && <>{' '}<span className="ref-detail-shape">{selected.title}</span></>}
          </h2>
          <p className="ref-detail-name">{selected.quality.name[lang]} · {where(selected)}</p>
          <dl className="ref-facts">
            <div><dt>{t('reference.notesOf')}</dt><dd>{chordTones.join(' · ')}</dd></div>
            <div><dt>{t('reference.order')}</dt><dd>{selected.shape.dots.map(d => d.degree).join(' → ')}</dd></div>
          </dl>
          <div className="ref-listen">
            {selected.chord && <HearButton notes={pitches} spacing={0.03} label={t('reference.listenChord')} />}
            <HearButton
              notes={selected.chord ? pitches : [...pitches, ...pitches.slice(0, -1).reverse()]}
              spacing={selected.chord ? 0.3 : 0.2}
              label={t('reference.listenArpeggio')}
            />
          </div>
        </div>
        {compact ? (
          <div className="ref-detail-box" role="img" aria-label={`${selected.symbol} · ${describe(selected)}`}>
            <ChordDiagram dots={diagramDots(selected)} frets={selected.shape.frets} columns={columns(selectedRow)}
              barre={selected.shape.barre} fretLabel={n => t('reference.fretShort', { n })} />
          </div>
        ) : (
          <Fretboard
            markers={selected.shape.dots.map(d => ({ ...d.position, label: label(selected, d), tone: tone(d) }))}
            showFretNumbers
            label={`${selected.symbol} · ${describe(selected)}`}
          />
        )}
      </section>

      <div className="ref-gallery">
        <div className="ref-gallery-head">
          <h2 className="ref-sheet-title">{t(`reference.${kind}.title`)}</h2>
          <p className="ref-intro">{t(`reference.${kind}.intro`)}</p>
        </div>
        {rows.map(row => (
          <section key={row.key} className="ref-row" aria-labelledby={`ref-row-${row.key}`}>
            <h3 id={`ref-row-${row.key}`} className="ref-row-title">{row.heading}</h3>
            {row.note && <p className="ref-row-note">{row.note}</p>}
            <div className="ref-cards">
              {row.entries.map(e => (
                <button key={e.key} type="button" className="ref-card" aria-pressed={e === selected}
                  aria-label={`${e.symbol}, ${describe(e)}`} onClick={() => select(e)}>
                  <span className="ref-card-title">{e.title}</span>
                  <ChordDiagram dots={diagramDots(e)} frets={e.shape.frets} columns={columns(row)} barre={e.shape.barre}
                    fretLabel={n => t('reference.fretShort', { n })} />
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
