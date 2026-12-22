import { useI18n } from '../hooks/useI18n';
import { Fretboard } from './Fretboard';
import { Staff } from './Staff';

/** What the course teaches, on a first visit: a note on the staff and the same note on the neck (C, string 2, fret 1). */
export function WelcomePicture() {
  const { t } = useI18n();
  return (
    <div className="home-picture" role="img" aria-label={t('home.welcome.picture')}>
      <Staff noteVexKey="c/5" highlight width={150} height={130} />
      <Fretboard markers={[{ string: 1, fret: 1, tone: 'accent' }]} frets={5} stringLabels="none" />
    </div>
  );
}
