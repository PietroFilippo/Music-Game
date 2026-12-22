import { lazy, Suspense, useEffect, useReducer } from 'react';
import { SettingsProvider } from './SettingsContext';
import { DesktopBridge, type DesktopRoute } from './desktop/DesktopBridge';
import { DesktopChrome } from './desktop/DesktopChrome';
import { ErrorBoundary } from './components/ErrorBoundary';
import { QuizNavContext, type QuizNav } from './components/QuizNav';
import { askedTestLoaded, ATTEMPTS_KEY, setAskedTest } from './store/attempts';
import { PRACTICE_KEY } from './store/practice';
import { SCORES_KEY } from './store/scores';
import { PROGRESS_CHANGED } from './store/storage';
import { Menu, recommendTopic } from './Menu';
import { GAMES } from './games';
import { LESSONS } from './lessons';
import { useI18n } from './hooks/useI18n';
import { useRoute } from './hooks/useRoute';
import type { PracticeId } from './practice/ids';
import type { GameId } from './types';

const Stats = lazy(() => import('./Stats').then(m => ({ default: m.Stats })));
const Tuner = lazy(() => import('./Tuner').then(m => ({ default: m.Tuner })));
const Reference = lazy(() => import('./reference/Reference').then(m => ({ default: m.Reference })));
const Practice = lazy(() => import('./practice/Practice').then(m => ({ default: m.Practice })));
const ExercisePage = lazy(() => import('./practice/ExercisePage').then(m => ({ default: m.ExercisePage })));
const SessionPage = lazy(() => import('./practice/SessionPage').then(m => ({ default: m.SessionPage })));
const ReviewSession = lazy(() => import('./review/ReviewSession').then(m => ({ default: m.ReviewSession })));

function Loading() {
  const { t } = useI18n();
  return <p role="status" style={{ padding: 40, textAlign: 'center' }}>{t('common.loading')}</p>;
}

export default function App() {
  const [route, from, setRoute] = useRoute();
  const back = () => setRoute('menu');
  // Screens read progress when they render; an import asks them to read it again.
  const [, progressChanged] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    window.addEventListener(PROGRESS_CHANGED, progressChanged);
    return () => window.removeEventListener(PROGRESS_CHANGED, progressChanged);
  }, []);
  // Loads the test of which questions this build asks, so review counts leave
  // out stored answers to dropped ones (see src/store/attempts.ts). Home holds
  // back review counts until then. If the question banks do not load in time,
  // it tries twice more, then shows counts unfiltered for this page; a review
  // session still skips questions it cannot show.
  useEffect(() => {
    if (askedTestLoaded()) return;
    let cancelled = false;
    let timer = 0;
    let failures = 0;
    const load = (delay: number) => {
      timer = window.setTimeout(() => {
        const deadline = new Promise<never>((_, reject) => window.setTimeout(() => reject(new Error('timeout')), 15_000));
        Promise.race([import('./review/eligibility'), deadline]).then(m => {
          if (cancelled) return;
          m.prepareAskedTest();
          setAskedTest(m.isAsked);
          progressChanged();
        }).catch(() => {
          if (cancelled) return;
          failures += 1;
          if (failures < 3) {
            load(2000 * failures);
          } else {
            setAskedTest(() => true, { fallback: true });
            progressChanged();
          }
        });
      }, delay);
    };
    load(0);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, []);
  // Another tab answered, imported or reset: read progress again.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === null || event.key === ATTEMPTS_KEY || event.key === SCORES_KEY || event.key === PRACTICE_KEY) progressChanged();
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);
  // The tray menu opens the tuner or the recommended topic.
  const openFromTray = (to: DesktopRoute) => setRoute(to === 'tuner' ? 'tuner' : recommendTopic().id);

  let lesson = null;
  if (route.startsWith('learn:')) {
    const gameId = route.slice('learn:'.length) as GameId;
    const Lesson = LESSONS[gameId];
    if (Lesson) lesson = <Lesson key={route} onExit={back} onPractice={() => setRoute(gameId)} />;
  }
  const Game = route in GAMES ? GAMES[route as GameId] : null;
  // A topic's results offer its lesson and, after a perfect score, the
  // recommended topic: its lesson when it has not been played yet.
  const nav: QuizNav = Game ? {
    learn: LESSONS[route as GameId] ? () => setRoute(`learn:${route as GameId}`) : undefined,
    upNext: () => {
      const pick = recommendTopic();
      if (pick.id === route) return null;
      const lesson = pick.kind === 'next' && !!LESSONS[pick.id];
      return { id: pick.id, lesson, open: () => setRoute(lesson ? `learn:${pick.id}` : pick.id) };
    },
  } : {};
  const reviewModule = route.startsWith('review:') ? route.slice('review:'.length) : null;
  const exerciseIn = (r: string | null) => (r?.startsWith('practice:') ? r.slice('practice:'.length) as PracticeId : null);
  const exercise = exerciseIn(route);

  return (
    <SettingsProvider>
      <DesktopBridge onNavigate={openFromTray} screen={route} busy={!!Game || !!reviewModule || !!exercise || route === 'session'} />
      <ErrorBoundary screen={route} onHome={route === 'menu' ? undefined : back}>
        <Suspense fallback={<Loading />}>
          {route === 'menu' && (
            <Menu
              from={from}
              onPlay={setRoute}
              onLearn={id => setRoute(`learn:${id}`)}
              onReview={moduleId => setRoute(`review:${moduleId}`)}
              onNavigate={setRoute}
            />
          )}
          {route === 'stats' && <Stats onBack={back} onStart={id => setRoute(`learn:${id}`)} onOpenExercise={id => setRoute(`practice:${id}`)} />}
          {route === 'tuner' && <Tuner onBack={back} />}
          {route === 'reference' && <Reference onBack={back} />}
          {route === 'practice' && <Practice from={exerciseIn(from)} session={from === 'session'} onBack={back} onOpen={id => setRoute(`practice:${id}`)} onSession={() => setRoute('session')} />}
          {route === 'session' && <SessionPage going={from === 'practice'} onExit={() => setRoute('practice')} />}
          {exercise && <ExercisePage key={route} id={exercise} onExit={() => setRoute(from === 'stats' ? 'stats' : 'practice')} onList={() => setRoute('practice')} onOpen={id => setRoute(`practice:${id}`)} />}
          {Game && <QuizNavContext.Provider value={nav}><Game key={route} onExit={back} /></QuizNavContext.Provider>}
          {reviewModule && <ReviewSession key={route} moduleId={reviewModule} onExit={back} />}
          {lesson}
        </Suspense>
      </ErrorBoundary>
      <DesktopChrome />
    </SettingsProvider>
  );
}
