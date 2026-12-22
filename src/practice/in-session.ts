import { createContext, useContext, useEffect } from 'react';
import { FREE_PLAY } from '../store/practice';
import { isRunning, loadSession } from './session';

/** What a timed session needs to know of the exercise inside it. */
export interface InSession {
  /** What its tries are marked with, so their time is counted once. */
  within: string;
  /** The clock is stopped, so nothing plays. */
  paused: boolean;
  /** Told when a try begins and when it is over, its question included: the session waits for it before it moves on. */
  setBusy: (busy: boolean) => void;
}
export const InSessionContext = createContext<InSession | null>(null);

/** Tells the session around it, if there is one, that something is being played, and stops it with the session. */
export function useInSession(busy: boolean, stop: () => void): void {
  const session = useContext(InSessionContext);
  useEffect(() => session?.setBusy(busy), [busy]);
  useEffect(() => () => session?.setBusy(false), []);
  useEffect(() => { if (session?.paused) stop(); }, [session?.paused]);
}

/** The clock a try is played under now, if any: the session's, or free play's, which goes on while other screens are open. */
export function useWithin(): () => { within?: string } {
  const session = useContext(InSessionContext);
  return () => {
    const within = session?.within ?? (isRunning(loadSession()) ? FREE_PLAY : undefined);
    return within === undefined ? {} : { within };
  };
}
