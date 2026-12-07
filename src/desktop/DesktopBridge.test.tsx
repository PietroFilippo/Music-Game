import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SettingsProvider } from '../SettingsContext';
import { DesktopBridge } from './DesktopBridge';

const { invoke, handlers } = vi.hoisted(() => ({
  invoke: vi.fn(),
  handlers: new Map<string, (event: { payload: unknown }) => void>(),
}));
vi.mock('./shell', () => ({
  invokeShell: (...args: unknown[]) => invoke(...args),
  listenShell: async (name: string, handler: (payload: unknown) => void) => {
    handlers.set(name, payload => handler(payload.payload));
    return () => handlers.delete(name);
  },
}));

const flush = () => act(() => new Promise(resolve => setTimeout(resolve, 0)));

afterEach(() => {
  delete (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__;
  handlers.clear();
  invoke.mockReset();
});

describe('desktop bridge', () => {
  it('does nothing in a browser', async () => {
    const onNavigate = vi.fn();
    render(<SettingsProvider><DesktopBridge onNavigate={onNavigate} screen="menu" busy={false} /></SettingsProvider>);
    await flush();
    expect(invoke).not.toHaveBeenCalled();
    expect(handlers.size).toBe(0);
  });

  it('opens the pending tray route, follows tray navigation and fills the tray menu', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
    // The shell answers the ready signal with the newest route the tray asked for.
    invoke.mockImplementation(async (command: string) => (command === 'window_ready' ? 'tuner' : undefined));
    const onNavigate = vi.fn();
    render(<SettingsProvider><DesktopBridge onNavigate={onNavigate} screen="menu" busy={false} /></SettingsProvider>);
    await flush();
    // Listening before the signal: a route the tray sends now is not lost.
    expect(handlers.has('navigate')).toBe(true);
    await act(() => new Promise(resolve => setTimeout(resolve, 150)));
    expect(invoke.mock.calls.filter(([command]) => command === 'window_ready')).toHaveLength(1);
    expect(onNavigate).toHaveBeenCalledWith('tuner');
    expect(invoke).toHaveBeenCalledWith('set_tray_state', { update: { language: 'en', continueLabel: 'Up next: Staff I — Lines & Spaces', continueEnabled: true } });
    act(() => handlers.get('navigate')!({ payload: 'continue' }));
    act(() => handlers.get('navigate')!({ payload: 'somewhere-else' }));
    expect(onNavigate.mock.calls).toEqual([['tuner'], ['continue']]);
  });

  it('keeps a tray click that arrives before the answer to the ready signal', async () => {
    (window as unknown as Record<string, unknown>).__TAURI_INTERNALS__ = {};
    let answer: (route: string) => void = () => {};
    invoke.mockImplementation((command: string) => (command === 'window_ready'
      ? new Promise<string>(resolve => { answer = resolve; })
      : Promise.resolve(undefined)));
    const onNavigate = vi.fn();
    render(<SettingsProvider><DesktopBridge onNavigate={onNavigate} screen="menu" busy={false} /></SettingsProvider>);
    await act(() => new Promise(resolve => setTimeout(resolve, 150)));
    // The shell answered Continue, then the player picked the tuner; the event lands first.
    act(() => handlers.get('navigate')!({ payload: 'tuner' }));
    await act(async () => answer('continue'));
    await flush();
    expect(onNavigate.mock.calls).toEqual([['tuner']]);
  });
});
