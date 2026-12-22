import { useEffect, useRef } from 'react';
import { Stave } from 'vexflow/bravura';
import type { KeyId } from '../music/keys';
import { drawNotes, drawOttava, fitDrawing, inkNote, startDrawing, styleStave } from './notation';
import { usePaletteVersion } from '../theme/useTheme';

interface Props {
  /** 'treble8' is the treble clef with a small 8 below, as guitar music sometimes writes it. */
  clef?: 'treble' | 'alto' | 'bass' | 'treble8';
  noteVexKey?: string;
  /** An 8va bracket over the note. */
  ottava?: boolean;
  /** A key signature after the clef. The note is drawn as `noteVexKey` says: give it a sign only where it needs one. */
  signature?: KeyId;
  /** Draws the note in the accent colour. */
  highlight?: boolean;
  width?: number;
  height?: number;
  /** Names the drawing for screen readers. */
  label?: string;
}

export function Staff({ clef = 'treble', noteVexKey, ottava = false, signature, highlight = false, width = 280, height = 140, label }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // startDrawing copies the colour behind the drawing, so draw again after a theme change.
  const palette = usePaletteVersion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ctx = startDrawing(el, width, height);
    // The 8 under the clef changes nothing about where notes sit on the staff.
    const noteClef = clef === 'treble8' ? 'treble' : clef;
    const stave = clef === 'treble8'
      ? new Stave(10, 20, width - 30).addClef('treble', 'default', '8vb')
      : new Stave(10, 20, width - 30).addClef(clef);
    if (signature) stave.addKeySignature(signature);
    styleStave(stave).setContext(ctx).draw();
    if (noteVexKey) {
      const note = inkNote(noteClef, noteVexKey, highlight);
      drawNotes(ctx, stave, [note]);
      if (ottava) drawOttava(ctx, stave, [note], stave.getX() + stave.getWidth() - 12);
    }
    fitDrawing(el, width, height);
  }, [clef, noteVexKey, ottava, signature, highlight, width, height, palette]);

  return label
    ? <div className="vex-stave vex-staff" role="img" aria-label={label} ref={ref} />
    : <div className="vex-stave vex-staff" ref={ref} />;
}
