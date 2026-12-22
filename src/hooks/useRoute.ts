import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { COURSE_MODULES } from '../curriculum';
import { isPracticeId, type PracticeId } from '../practice/ids';
import { GAME_IDS, type GameId } from '../types';
import { pageScroll, scrollPage } from './screen';

export type Route = 'menu' | 'stats' | 'tuner' | 'reference' | 'practice' | 'session' | GameId | `learn:${GameId}` | `review:${string}` | `practice:${PracticeId}`;

const SCREENS: readonly string[] = ['menu', 'stats', 'tuner', 'reference', 'practice', 'session'];
const isGame = (id: string) => (GAME_IDS as readonly string[]).includes(id);

// A history entry outlives the build that wrote it, so only screens this one has are followed.
function isRoute(value: unknown): value is Route {
  if (typeof value !== 'string') return false;
  if (value.startsWith('learn:')) return isGame(value.slice('learn:'.length));
  if (value.startsWith('review:')) return COURSE_MODULES.some(m => m.id === value.slice('review:'.length));
  if (value.startsWith('practice:')) return isPracticeId(value.slice('practice:'.length));
  return SCREENS.includes(value) || isGame(value);
}

// What the app writes in a history entry. Home, the first one, is left as it was found.
interface Entry { route?: unknown; dialog?: unknown }
const entryAt = () => window.history.state as Entry | null;
const isOurs = (entry: Entry | null) => typeof entry?.route === 'string' || entry?.dialog === true;

/** The screen a history entry stands for; Home has none of its own. */
const routeOf = (state: unknown): Route => {
  const route = (state as Entry | null)?.route;
  return isRoute(route) ? route : 'menu';
};

// Dialogs open over a screen, the newest last: Back closes the top one instead of leaving the screen.
// An exercise or a timed session counts as one too: it opens over the practice section.
// Over Home, the first entry, an open dialog gets an entry of its own for Back to leave.
const dialogs: (() => void)[] = [];
let settleHistory: (() => void) | null = null;

/** Lets Back close a dialog; returns a function to call when it has closed. */
export function closeOnBack(close: () => void): () => void {
  dialogs.push(close);
  settleHistory?.();
  return () => {
    const i = dialogs.lastIndexOf(close);
    if (i < 0) return;
    dialogs.splice(i, 1);
    settleHistory?.();
  };
}

/**
 * The screen on show, kept in the browser's history so its Back button (or a
 * phone's back gesture) returns to Home instead of leaving the app. Home is one
 * entry and any other screen a second one on top: going from a quiz to its
 * lesson replaces that entry, so Back always means Home, as the app's own back
 * arrow does. A reload, or a phone bringing back a tab it had dropped, opens
 * the same screen from its start. A screen opens at its top, and Home where it
 * was left. Returns the screen, the one before it, and a way to open another.
 */
export function useRoute(): [Route, Route | null, (to: Route) => void] {
  const [{ route, from }, setScreen] = useState<{ route: Route; from: Route | null }>(() => ({ route: routeOf(window.history.state), from: null }));
  const shown = useRef(route);
  const homeScroll = useRef(0);
  const show = useCallback((to: Route) => {
    if (shown.current === 'menu') homeScroll.current = pageScroll();
    shown.current = to;
    setScreen(screen => ({ route: to, from: screen.route }));
  }, []);
  useLayoutEffect(() => {
    if (from !== null) scrollPage(route === 'menu' ? homeScroll.current : 0);
  }, [route]);
  // Set while the browser moves between the two entries, which it does later: until it arrives, nothing is written.
  const moving = useRef(false);

  // Brings the entry the browser is on in line with what is shown: the first one for Home, or the second one, for
  // another screen or for `open` dialogs over Home. `ahead` says that a second entry is already there to go on to.
  // Going on to it matters after the browser's Back: Chrome skips an entry that adds another without a tap or a
  // key press in between, so one added there would make the next Back leave the app.
  const settle = useCallback((open = dialogs.length, ahead = false) => {
    if (moving.current) return;
    const at = entryAt();
    const wanted: Entry | null = shown.current !== 'menu' ? { route: shown.current } : open > 0 ? { dialog: true } : null;
    if (!wanted) {
      if (!isOurs(at)) return;
      moving.current = true;
      window.history.back();
    } else if (isOurs(at)) {
      if (at!.route !== wanted.route || at!.dialog !== wanted.dialog) window.history.replaceState(wanted, '');
    } else if (ahead) {
      moving.current = true;
      window.history.forward();
    } else {
      window.history.pushState(wanted, '');
    }
  }, []);

  useEffect(() => {
    // The browser would scroll a screen to where the one before it was.
    window.history.scrollRestoration = 'manual';
    const onPop = (event: PopStateEvent) => {
      const ahead = !isOurs(entryAt());
      if (moving.current) {
        moving.current = false;
        settle(dialogs.length, ahead);
        return;
      }
      const dialog = dialogs[dialogs.length - 1];
      if (dialog) {
        // The browser has already gone back: return to the entry of the screen, or of a dialog still open.
        settle(dialogs.length - 1, ahead);
        dialog();
        return;
      }
      const to = routeOf(event.state);
      if (to !== shown.current) show(to);
      settle(0, ahead);
    };
    settleHistory = settle;
    window.addEventListener('popstate', onPop);
    return () => {
      settleHistory = null;
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  const go = useCallback((to: Route) => {
    if (to === shown.current) return;
    show(to);
    settle();
  }, []);

  return [route, from, go];
}
