import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ErrorBoundary } from './ErrorBoundary';

function Broken({ broken }: { broken: boolean }) {
  if (broken) throw new Error('This screen is broken');
  return <p>All good</p>;
}

describe('a screen that fails', () => {
  // React and jsdom both report the error the screen throws; it is expected here.
  const expected = (e: ErrorEvent) => e.preventDefault();
  beforeEach(() => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    window.addEventListener('error', expected);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    window.removeEventListener('error', expected);
  });

  it('shows a message in the saved language and a way back, and recovers on another screen', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'pt' }));
    const onHome = vi.fn();
    const view = render(<ErrorBoundary screen="pulso-compasso" onHome={onHome}><Broken broken /></ErrorBoundary>);
    expect(screen.getByRole('alert').textContent).toContain('Algo deu errado');
    expect(screen.getByRole('button', { name: 'Recarregar' })).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Voltar ao curso' }));
    expect(onHome).toHaveBeenCalledTimes(1);
    view.rerender(<ErrorBoundary screen="menu" onHome={onHome}><Broken broken={false} /></ErrorBoundary>);
    expect(screen.getByText('All good')).toBeDefined();
  });

  it('offers only a reload where there is nowhere to go back to', () => {
    render(<ErrorBoundary><Broken broken /></ErrorBoundary>);
    expect(screen.getAllByRole('button').map(b => b.textContent)).toEqual(['Reload']);
  });
});
