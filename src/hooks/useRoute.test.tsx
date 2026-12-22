import { act, fireEvent, render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useRoute } from './useRoute';

let backs: number;
beforeEach(() => { backs = 0; });

const Confirm = () => <ConfirmDialog title="Sure?" note="" cancelLabel="No" confirmLabel="Yes" onCancel={() => { backs++; }} onConfirm={() => {}} />;

function Screens({ dialog = false, nested = false }: { dialog?: boolean; nested?: boolean }) {
  const [route, , go] = useRoute();
  return (
    <>
      <output>{route}</output>
      {(['menu', 'pulso-compasso', 'learn:pulso-compasso', 'stats'] as const).map(to => <button key={to} onClick={() => go(to)}>{to}</button>)}
      {dialog && <Confirm />}
      {nested && <Confirm />}
    </>
  );
}
const shown = () => screen.getByRole('status').textContent;
const go = (to: string) => fireEvent.click(screen.getByText(to, { selector: 'button' }));
/** Runs a history traversal, which the browser finishes later, and waits for its popstate. */
const traverse = (move: () => void) => act(() => new Promise<void>(resolve => {
  window.addEventListener('popstate', () => resolve(), { once: true });
  move();
}));
/** Time for traversals to finish: several waits in a row, since one long one can end first on a busy machine. */
const settled = () => act(async () => { for (let i = 0; i < 8; i++) await new Promise(resolve => setTimeout(resolve, 10)); });

describe('the screen in the browser history', () => {
  it('goes back to Home from any screen in one step', async () => {
    render(<Screens />);
    expect(shown()).toBe('menu');
    const entries = window.history.length;
    go('learn:pulso-compasso');
    // From a lesson to its quiz: still one step from Home.
    go('pulso-compasso');
    expect(shown()).toBe('pulso-compasso');
    expect(window.history.length).toBe(entries + 1);
    await traverse(() => window.history.back());
    expect(shown()).toBe('menu');
    await traverse(() => window.history.forward());
    expect(shown()).toBe('pulso-compasso');
  });

  it('leaves no entry behind when the app itself goes Home', async () => {
    render(<Screens />);
    go('stats');
    await traverse(() => go('menu'));
    expect(shown()).toBe('menu');
    expect(window.history.state).toBeNull();
  });

  it('keeps a screen picked while the browser is still on its way back', async () => {
    render(<Screens />);
    go('stats');
    go('menu');
    go('pulso-compasso');
    await settled();
    expect(shown()).toBe('pulso-compasso');
    expect(window.history.state).toEqual({ route: 'pulso-compasso' });
    await traverse(() => window.history.back());
    expect(shown()).toBe('menu');
  });

  it('opens the screen of the entry after a reload, and Home for one it does not know', () => {
    for (const route of ['learn:pulso-compasso', 'practice', 'practice:sweep-three']) {
      window.history.replaceState({ route }, '');
      const first = render(<Screens />);
      expect(shown()).toBe(route);
      first.unmount();
    }
    for (const state of [{ route: 'learn:dropped-topic' }, { route: 'practice:dropped-exercise' }, { route: 'review:nothing' }, { route: 3 }, 'pulso-compasso']) {
      window.history.replaceState(state, '');
      const next = render(<Screens />);
      expect(shown(), JSON.stringify(state)).toBe('menu');
      next.unmount();
    }
  });

  it('closes an open dialog instead of leaving the screen', async () => {
    const view = render(<Screens />);
    go('pulso-compasso');
    view.rerender(<Screens dialog />);
    const push = vi.spyOn(window.history, 'pushState');
    await traverse(() => window.history.back());
    expect(backs).toBe(1);
    expect(shown()).toBe('pulso-compasso');
    view.rerender(<Screens />);
    await settled();
    expect(window.history.state).toEqual({ route: 'pulso-compasso' });
    // Chrome would skip Home's entry on the next Back if this one had been added again.
    expect(push).not.toHaveBeenCalled();
    await traverse(() => window.history.back());
    expect(shown()).toBe('menu');
  });

  it('closes a dialog over Home instead of leaving the app, one at a time', async () => {
    window.history.replaceState({ first: true }, '');
    const view = render(<Screens />);
    view.rerender(<Screens dialog />);
    view.rerender(<Screens dialog nested />);
    await traverse(() => window.history.back());
    expect(backs).toBe(1);
    view.rerender(<Screens dialog />);
    await settled();
    expect(window.history.state).toEqual({ dialog: true });
    await traverse(() => window.history.back());
    expect(backs).toBe(2);
    view.rerender(<Screens />);
    await settled();
    expect(window.history.state).toEqual({ first: true });
    expect(shown()).toBe('menu');
  });

  it('follows a screen picked while the browser returns to the entry of a closed dialog', async () => {
    const view = render(<Screens />);
    go('pulso-compasso');
    view.rerender(<Screens dialog />);
    await traverse(() => window.history.back());
    view.rerender(<Screens />);
    go('stats');
    await settled();
    expect(shown()).toBe('stats');
    expect(window.history.state).toEqual({ route: 'stats' });
    go('menu');
    await settled();
    expect(shown()).toBe('menu');
    expect(window.history.state).toBeNull();
  });

  it('does not stay on the entry of a dialog that is no longer open', async () => {
    window.history.replaceState({ first: true }, '');
    const view = render(<Screens />);
    view.rerender(<Screens dialog />);
    await traverse(() => window.history.back());
    view.rerender(<Screens />);
    await traverse(() => window.history.forward());
    await settled();
    expect(shown()).toBe('menu');
    expect(window.history.state).toEqual({ first: true });
  });

  it('leaves no entry behind when a dialog over Home is closed in the app', async () => {
    window.history.replaceState({ first: true }, '');
    const view = render(<Screens />);
    view.rerender(<Screens dialog />);
    view.rerender(<Screens />);
    await settled();
    expect(window.history.state).toEqual({ first: true });
    // Opened again while the browser is on its way back, then left for a screen.
    view.rerender(<Screens dialog />);
    view.rerender(<Screens />);
    view.rerender(<Screens dialog />);
    await settled();
    expect(window.history.state).toEqual({ dialog: true });
    go('pulso-compasso');
    view.rerender(<Screens />);
    await settled();
    expect(shown()).toBe('pulso-compasso');
    expect(window.history.state).toEqual({ route: 'pulso-compasso' });
    await traverse(() => window.history.back());
    expect(window.history.state).toEqual({ first: true });
    expect(shown()).toBe('menu');
    expect(backs).toBe(0);
  });
});
