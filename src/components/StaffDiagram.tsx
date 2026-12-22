import { useEffect, useRef } from 'react';
import { Stave } from 'vexflow/bravura';
import type { KeyId } from '../music/keys';
import { drawNotes, fitDrawing, INK, inkNote, READOUT_FONT, startDrawing, styleStave, TEXT_FONT } from './notation';
import { usePaletteVersion } from '../theme/useTheme';

export interface DiagramNote {
  vexKey: string;
  label?: string;
  highlight?: boolean;
  /** A VexFlow duration such as "q" or "hr" (a half rest); a whole note by default. */
  duration?: string;
}

interface Props {
  clef?: 'treble' | 'alto' | 'bass' | 'none';
  /** A key signature after the clef. Notes are drawn as given: with a sign only where their key says so. */
  signature?: KeyId;
  notes?: DiagramNote[];
  /** Numbers the staff lines from the bottom: all five, or only the ones listed. */
  numberLines?: boolean | number[];
  numberSpaces?: boolean;
  width?: number;
  height?: number;
  /** A name for screen readers; without one the diagram is decorative and the text around it explains it. */
  label?: string;
  /** Where the staff starts; VexFlow leaves 40 units above its top line. A lower value crops that room. */
  staveY?: number;
  /** Centres a single note or rest on the staff, as a whole-measure rest is. */
  centered?: boolean;
}

export function StaffDiagram({
  clef = 'none',
  signature,
  notes = [],
  numberLines = false,
  numberSpaces = false,
  width = 320,
  height = 150,
  label,
  staveY = 20,
  centered = false,
}: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // Inline lesson arrays must not trigger another VexFlow render.
  const content = JSON.stringify(notes);
  const numbered = Array.isArray(numberLines) ? numberLines.join(',') : numberLines ? '1,2,3,4,5' : '';

  // startDrawing copies the colour behind the drawing, so draw again after a theme change.
  const palette = usePaletteVersion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const items: DiagramNote[] = JSON.parse(content);
    const ctx = startDrawing(el, width, height);

    const staveX = numbered ? 28 : 10;
    const staveW = width - staveX - (numberSpaces ? 30 : 20);
    const stave = new Stave(staveX, staveY, staveW);
    if (clef !== 'none') stave.addClef(clef);
    if (signature) stave.addKeySignature(signature);
    styleStave(stave).setContext(ctx).draw();

    const positionClef = clef === 'none' ? 'treble' : clef;
    const staveNotes = items.map(n => inkNote(positionClef, n.vexKey, n.highlight, n.duration).setCenterAlignment(centered));
    if (staveNotes.length > 0) drawNotes(ctx, stave, staveNotes, items.map(n => !!n.highlight));

    // Line and space numbers are smaller than the 10-unit gap between lines,
    // so neighbouring numbers never touch.
    ctx.setFont(READOUT_FONT, 8.5, 700);
    ctx.setFillStyle(INK.muted);
    if (numbered) {
      const lines = numbered.split(',').map(Number);
      for (const n of lines) ctx.fillText(String(n), staveX - 15, stave.getYForLine(5 - n) + 3.5);
    }
    if (numberSpaces) {
      for (let n = 1; n <= 4; n++) {
        const y = (stave.getYForLine(5 - n) + stave.getYForLine(4 - n)) / 2;
        ctx.fillText(String(n), staveX + staveW + 10, y + 3.5);
      }
    }
    // Labels share one row below the staff, lowered if ledger-line notes reach
    // it, each centred under its notehead.
    const lowestNote = Math.max(0, ...staveNotes.flatMap(n => n.getYs()));
    const labelY = Math.max(stave.getYForLine(4) + 34, lowestNote + 26);
    items.forEach((n, i) => {
      if (!n.label) return;
      ctx.setFont(TEXT_FONT, 13, n.highlight ? 700 : 500);
      ctx.setFillStyle(n.highlight ? INK.highlight : INK.label);
      const note = staveNotes[i];
      const x = (note.getNoteHeadBeginX() + note.getNoteHeadEndX()) / 2;
      // Centred under the notehead, but kept inside the drawing.
      const labelWidth = ctx.measureText(n.label).width;
      ctx.fillText(n.label, Math.min(width - labelWidth - 2, Math.max(2, x - labelWidth / 2)), labelY);
    });
    fitDrawing(el, width, height);
  }, [clef, signature, content, numbered, numberSpaces, width, height, staveY, centered, palette]);

  return <div className="vex-stave vex-diagram" ref={ref} {...(label ? { role: 'img', 'aria-label': label } : {})} />;
}
