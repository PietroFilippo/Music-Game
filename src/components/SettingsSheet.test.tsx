import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { loadSettings, SettingsProvider } from '../SettingsContext';
import { SettingsSheet } from './SettingsSheet';

describe('settings sheet', () => {
  it('changes settings, saves them and closes with Escape', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', advanceMode: 'manual' }));
    const onClose = vi.fn();
    render(<SettingsProvider><SettingsSheet onClose={onClose} /></SettingsProvider>);
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(document.activeElement).toBe(dialog);

    fireEvent.click(screen.getByRole('button', { name: '4 s' }));
    fireEvent.click(screen.getByRole('button', { name: 'Solfege' }));
    const sound = screen.getByRole('switch', { name: 'Sounds' });
    fireEvent.click(sound);
    expect(sound.getAttribute('aria-checked')).toBe('false');
    expect(screen.queryByRole('slider')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Automatic' }));
    expect(screen.getByRole('slider', { name: 'Wait' })).toBeDefined();
    expect(loadSettings()).toMatchObject({ difficulty: 'hard', notation: 'solfege', sound: false, advanceMode: 'auto' });

    fireEvent.keyDown(dialog, { key: 'Escape' });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it('keeps Tab inside, past the hidden file input behind Import', () => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en' }));
    render(<SettingsProvider><SettingsSheet onClose={() => {}} /></SettingsProvider>);
    const dialog = screen.getByRole('dialog', { name: 'Settings' });
    expect(dialog.querySelector('input[type="file"]')!.hasAttribute('hidden')).toBe(true);
    const stops = [...dialog.querySelectorAll<HTMLElement>('button, input:not([hidden])')];
    stops[stops.length - 1].focus();
    fireEvent.keyDown(document.activeElement!, { key: 'Tab' });
    expect(document.activeElement).toBe(stops[0]);
    fireEvent.keyDown(document.activeElement!, { key: 'Tab', shiftKey: true });
    expect(document.activeElement).toBe(stops[stops.length - 1]);
  });
});
