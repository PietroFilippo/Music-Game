import { useEffect, useRef } from 'react';
import { Beam, Formatter, Stave, TabNote, TabStave, Voice } from 'vexflow/bravura';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { writtenVexKey } from '../music/guitar';
import type { MeasureNote } from '../music/measure';
import {
  drawHalo, drawLoco, drawOttava, drawStrings, fitDrawing, hideTabLines, INK, inkNote, STAFF_ONLY_HEIGHT, startDrawing,
  STRING_NAMES_WIDTH, styleStave, TAB_FONT,
} from './notation';
import { useStringNames } from './useStringNames';
import { usePaletteVersion } from '../theme/useTheme';

interface Props {
  notes: MeasureNote[];
  label: string;
  /** A note to point at: ringed on the staff, its number and string lit in the tab. */
  highlightIndex?: number;
  /** False draws the staff alone, shorter, when a tab would give the answer away. */
  tab?: boolean;
  /** Notes `from`–`to` under an 8va bracket; a note after it is marked "loco". */
  ottava?: { from: number; to: number };
}

const HEIGHT = 310;

/** A complete 4/4 measure, with matching rhythmic tab below written guitar notation. */
export function MeasureNotation({ notes, label, highlightIndex, tab: withTab = true, ottava }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  const width = useMediaQuery('(max-width: 480px)') ? 320 : 500;
  const height = withTab ? HEIGHT : STAFF_ONLY_HEIGHT;
  const names = useStringNames().join('|');
  // Timers and inline lesson arrays must not trigger another VexFlow render.
  const content = JSON.stringify(notes);

  // startDrawing copies the colour behind the drawing, so draw again after a theme change.
  const palette = usePaletteVersion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items: MeasureNote[] = JSON.parse(content);
    const ctx = startDrawing(el, width, height);
    // Without a tab there are no string names to make room for.
    const left = withTab ? STRING_NAMES_WIDTH : 10;
    const staff = new Stave(left, 25, width - left - 10).addClef('treble').addTimeSignature('4/4');
    const tab = withTab ? new TabStave(left, 180, width - left - 10).addClef('tab').addTimeSignature('4/4') : null;
    const start = Math.max(staff.getNoteStartX(), tab?.getNoteStartX() ?? 0);
    styleStave(staff);
    staff.setNoteStartX(start).setContext(ctx).draw();
    if (tab) {
      styleStave(tab);
      hideTabLines(tab);
      tab.setNoteStartX(start).setContext(ctx).draw();
      const marked = highlightIndex === undefined ? undefined : items[highlightIndex];
      drawStrings(ctx, tab, names.split('|'), marked?.position.string);
    }

    const staffNotes = items.map(({ position, duration }, i) =>
      inkNote('treble', writtenVexKey(position), i === highlightIndex, duration));
    const tabNotes = tab ? items.map(({ position, duration }, i) => {
      const note = new TabNote({ positions: [{ str: position.string + 1, fret: position.fret }], duration }, duration !== 'w');
      note.render_options.font = TAB_FONT;
      const color = i === highlightIndex ? INK.highlight : INK.glyph;
      note.setStyle({ fillStyle: color, strokeStyle: color });
      return note;
    }) : [];
    const beams = [...Beam.generateBeams(staffNotes), ...(tab ? Beam.generateBeams(tabNotes, { stem_direction: 1 }) : [])];
    beams.forEach(beam => beam.setStyle({ fillStyle: INK.glyph, strokeStyle: INK.glyph }));
    const staffVoice = new Voice({ num_beats: 4, beat_value: 4 }).addTickables(staffNotes);
    const tabVoice = tab ? new Voice({ num_beats: 4, beat_value: 4 }).addTickables(tabNotes) : null;
    const formatter = new Formatter().joinVoices([staffVoice]);
    if (tabVoice) formatter.joinVoices([tabVoice]);
    formatter.format(tabVoice ? [staffVoice, tabVoice] : [staffVoice], width - start - 30);
    // The ring goes behind the notehead, so it is drawn before the notes.
    if (highlightIndex !== undefined) {
      staffVoice.setStave(staff);
      staffNotes.forEach(note => note.setStave(staff));
      drawHalo(ctx, staffNotes[highlightIndex]);
    }
    staffVoice.draw(ctx, staff);
    if (tab && tabVoice) tabVoice.draw(ctx, tab);
    beams.forEach(beam => beam.setContext(ctx).draw());
    if (ottava) {
      const last = staffNotes[ottava.to];
      drawOttava(ctx, staff, staffNotes.slice(ottava.from, ottava.to + 1), last.getNoteHeadEndX() + 6);
      if (staffNotes[ottava.to + 1]) drawLoco(ctx, staff, staffNotes[ottava.to + 1]);
    }
    fitDrawing(el, width, height);
  }, [content, width, height, withTab, highlightIndex, names, palette, ottava?.from, ottava?.to]);

  return <div className="vex-stave vex-measure" role="img" aria-label={label} ref={ref} />;
}
