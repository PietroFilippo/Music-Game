import { useI18n } from '../hooks/useI18n';
import { useMediaQuery } from '../hooks/useMediaQuery';
import { writtenVexKey, type FretPosition } from '../music/guitar';
import { drawnIn, type KeyId } from '../music/keys';
import { describeStaffNote } from '../music/staff-place';
import { GuitarTab } from './GuitarTab';
import { Staff } from './Staff';

// One fretboard position as tablature and as written guitar notation, side by
// side even on phones. Drawn narrower on phones and in the narrowest
// two-pane column; wider layouts scale the pair up with --notation-scale.
// Under a `signature` the note has a sign only where the signature does not give it.
export function PositionNotation({ position, flat = false, signature }: { position: FretPosition; flat?: boolean; signature?: KeyId }) {
  const { t, lang } = useI18n();
  const narrow = useMediaQuery('(max-width: 480px), (min-width: 1000px) and (max-width: 1299px)');
  const width = narrow ? 156 : 200;
  const real = writtenVexKey(position, flat ? 'b' : '#');
  const vexKey = signature ? drawnIn(signature, real) : real;
  return (
    <div className="notation-pair">
      <figure>
        <GuitarTab positions={[position]} width={width} />
        <figcaption>{t('common.tab')}</figcaption>
      </figure>
      <figure>
        <Staff noteVexKey={vexKey} signature={signature} width={width} height={170} label={describeStaffNote(vexKey, lang, { signature })} />
        <figcaption>{t('notation.written')}</figcaption>
      </figure>
    </div>
  );
}
