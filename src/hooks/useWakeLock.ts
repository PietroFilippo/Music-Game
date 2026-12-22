import { useEffect } from 'react';

/** Keeps a phone's screen on while `active`: the hands are on the guitar, not on the screen. Does nothing where it is not supported. */
export function useWakeLock(active: boolean): void {
  useEffect(() => {
    if (!active || !('wakeLock' in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    // The browser lets go of it when the page is hidden, so it is asked for again when it comes back.
    const ask = () => {
      if (document.hidden || (lock && !lock.released)) return;
      navigator.wakeLock.request('screen').then(got => {
        if (over || (lock && !lock.released)) void got.release().catch(() => {});
        else lock = got;
      }, () => { /* Refused, for example to save battery. */ });
    };
    ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      over = true;
      document.removeEventListener('visibilitychange', ask);
      void lock?.release().catch(() => {});
    };
  }, [active]);
}
