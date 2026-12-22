import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { COURSE_MODULES } from '../curriculum';
import { GAME_IDS, type GameId } from '../types';
import { pageScroll, scrollPage } from './screen';

export type Route = 'menu' | 'stats' | 'tuner' | 'reference' | GameId | `learn:${GameId}` | `review:${string}`;

const SCREENS: readonly string[] = ['menu', 'stats', 'tuner', 'reference'];
const isGame = (id: string) => (GAME_IDS as readonly string[]).includes(id);

// A history entry outlives the build that wrote it, so only screens this one has are followed.
function isRoute(value: unknown): value is Route {
  if (typeof value !== 'string') return false;
  if (value.startsWith('learn:')) return isGame(value.slice('learn:'.length));
  if (value.startsWith('review:')) return COURSE_MODULES.some(m => m.id === value.slice('review:'.length));
  return SCREENS.includes(value) || isGame(value);
}

/** The screen a history entry stands for; Home has none of its own. */
const routeOf = (state: unknown): Route => {
  const route = (state as { route?: unknown } | null)?.route;
  return isRoute(route) ? route : 'menu';
};

// Dialogs open over a screen, the newest last: Back closes the top one instead of leaving the screen.
const dialogs: (() => void)[] = [];
// Over Home, the first entry, an open dialog gets an entry of its own for Back to leave.
const DIALOG = { dialog: true };
const onDialogEntry = () => (window.history.state as { dialog?: unknown } | null)?.dialog === true;
let home: { dialogOpened: () => void; dialogsClosed: () => void } | null = null;

/** Lets Back close a dialog; returns a function to call when it has closed. */
export function closeOnBack(close: () => void): () => void {
  dialogs.push(close);
  if (dialogs.length === 1) home?.dialogOpened();
  return () => {
    const i = dialogs.lastIndexOf(close);
    if (i < 0) return;
    dialogs.splice(i, 1);
    if (dialogs.length === 0) home?.dialogsClosed();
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
  // Set while the browser is on its way back to Home's entry, with the entry
  // to add once it gets there, if a screen or a dialog was opened meanwhile.
  const leaving = useRef<{ then: object | null } | null>(null);

  useEffect(() => {
    // The browser would scroll a screen to where the one before it was.
    window.history.scrollRestoration = 'manual';
    const onPop = (event: PopStateEvent) => {
      const left = leaving.current;
      leaving.current = null;
      if (left) {
        if (left.then) window.history.pushState(left.then, '');
        return;
      }
      const dialog = dialogs[dialogs.length - 1];
      if (dialog) {
        // The browser has already gone back: put the entry of the screen, or of a dialog still open, on top again.
        if (shown.current !== 'menu') window.history.pushState({ route: shown.current }, '');
        else if (dialogs.length > 1) window.history.pushState(DIALOG, '');
        dialog();
        return;
      }
      const to = routeOf(event.state);
      if (to !== shown.current) show(to);
    };
    home = {
      dialogOpened: () => {
        if (shown.current !== 'menu') return;
        if (leaving.current) leaving.current.then = DIALOG;
        else window.history.pushState(DIALOG, '');
      },
      dialogsClosed: () => {
        if (leaving.current?.then === DIALOG) {
          leaving.current.then = null;
        } else if (!leaving.current && onDialogEntry()) {
          leaving.current = { then: null };
          window.history.back();
        }
      },
    };
    window.addEventListener('popstate', onPop);
    return () => {
      home = null;
      window.removeEventListener('popstate', onPop);
    };
  }, []);

  const go = useCallback((to: Route) => {
    const left = shown.current;
    if (to === left) return;
    show(to);
    if (leaving.current) {
      leaving.current.then = to === 'menu' ? null : { route: to };
    } else if (to === 'menu') {
      leaving.current = { then: null };
      window.history.back();
    } else if (left === 'menu' && !onDialogEntry()) {
      window.history.pushState({ route: to }, '');
    } else {
      window.history.replaceState({ route: to }, '');
    }
  }, []);

  return [route, from, go];
}
