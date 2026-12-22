import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { useMicrophonePitch } from './hooks/useMicrophonePitch';
import { setShellHidden } from './hooks/usePageHidden';
import { SettingsProvider } from './SettingsContext';
import { Tuner } from './Tuner';

// The real sound module plays into a stand-in for Web Audio that records each
// pluck's start and stop, so the test checks what is heard. The module makes
// its context on the first sound, after this is installed.
interface Pluck { started?: number; stopped?: number }
const plucks: Pluck[] = [];
const param = () => ({ setValueAtTime() {}, exponentialRampToValueAtTime() {}, linearRampToValueAtTime() {}, setTargetAtTime() {}, cancelScheduledValues() {} });
class FakeContext {
  currentTime = 1;
  sampleRate = 8000;
  state = 'running';
  destination = {};
  createBuffer(_channels: number, length: number) { return { length, getChannelData: () => new Float32Array(length) }; }
  createGain() { return { gain: param(), connect: (target: unknown) => target }; }
  createBufferSource() {
    const pluck: Pluck = {};
    plucks.push(pluck);
    return {
      buffer: null,
      connect: (target: unknown) => target,
      start(at: number) { pluck.started = at; },
      stop(at: number) { pluck.stopped = at; },
    };
  }
}
(window as unknown as { AudioContext: unknown }).AudioContext = FakeContext;
// The real hook runs; a test can replace what it reports to show a reading.
const heard = vi.hoisted(() => ({ value: null as null | Partial<ReturnType<typeof useMicrophonePitch>> }));
vi.mock('./hooks/useMicrophonePitch', async importOriginal => {
  const actual = await importOriginal<typeof import('./hooks/useMicrophonePitch')>();
  return { useMicrophonePitch: () => ({ ...actual.useMicrophonePitch(), ...heard.value }) };
});

const renderTuner = () => render(<SettingsProvider><Tuner onBack={() => {}} /></SettingsProvider>);

describe('tuner', () => {
  beforeEach(() => {
    localStorage.setItem('musicgame.settings', JSON.stringify({ language: 'en', notation: 'letter' }));
    plucks.length = 0;
  });
  afterEach(() => {
    heard.value = null;
    vi.unstubAllGlobals();
    Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true });
  });

  it('plays each open string as a reference tone', () => {
    renderTuner();
    fireEvent.click(screen.getByRole('button', { name: 'Hear string 6 (E)' }));
    fireEvent.click(screen.getByRole('button', { name: 'Hear string 3 (G)' }));
    // Reference tones ring on together: the second does not stop the first, as a new Listen would.
    expect(plucks).toHaveLength(2);
    expect(plucks.every(p => p.started !== undefined)).toBe(true);
    expect(plucks.map(p => p.stopped)).toEqual([undefined, undefined]);
  });

  it('keeps the readout hidden with one line until a note is heard', () => {
    renderTuner();
    expect(screen.getByText('Turn on the microphone and play an open string.')).toBeDefined();
    expect(screen.queryByRole('meter')).toBeNull();
    expect(screen.getByRole('button', { name: 'Turn on microphone' }).className).toContain('btn-primary');
    expect(document.querySelector('.tuner-string-button.heard')).toBeNull();
  });

  it('shows the string, the direction to turn and the distance in cents', () => {
    // A2 is 110 Hz; 12 cents flat is 109.24 Hz.
    heard.value = { status: 'listening', frequency: 109.24 };
    renderTuner();
    expect(screen.getByText('String 5')).toBeDefined();
    expect(screen.getByText('Too low: tighten the string')).toBeDefined();
    const meter = screen.getByRole('meter', { name: 'Distance from the target note, in cents' });
    expect(meter.getAttribute('aria-valuenow')).toBe('-12');
    expect(meter.getAttribute('aria-valuetext')).toBe('−12 cents');
    expect(screen.getByText('Hearing A2 · 109.2 Hz')).toBeDefined();
    // The button of the string being heard is lit; it is not a switch that is on.
    const heardButton = screen.getByRole('button', { name: 'Hear string 5 (A)' });
    expect(heardButton.className).toContain('heard');
    expect(heardButton.hasAttribute('aria-pressed')).toBe(false);
    expect(screen.getByRole('button', { name: 'Turn off microphone' }).className).toContain('btn-secondary');
    expect(screen.queryByText('Listening… play an open string.')).toBeNull();
  });

  it('explains when the browser cannot use the microphone', () => {
    renderTuner();
    fireEvent.click(screen.getByRole('button', { name: 'Turn on microphone' }));
    expect(screen.getByRole('alert').textContent).toContain('secure (HTTPS) connection');
  });

  it('explains when microphone access is denied', async () => {
    vi.stubGlobal('AudioContext', class {});
    const getUserMedia = vi.fn().mockRejectedValue(new DOMException('Permission denied', 'NotAllowedError'));
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    renderTuner();
    fireEvent.click(screen.getByRole('button', { name: 'Turn on microphone' }));
    expect((await screen.findByRole('alert')).textContent).toContain('Microphone access was denied');
    expect(getUserMedia).toHaveBeenCalledWith({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
    });
  });

  describe('with a working microphone', () => {
    const track = Object.assign(new EventTarget(), { stop: vi.fn() });
    const listening = async () => {
      track.stop.mockClear();
      vi.stubGlobal('AudioContext', class {
        sampleRate = 8000;
        createAnalyser() { return { fftSize: 0, getFloatTimeDomainData() {} }; }
        createMediaStreamSource() { return { connect() {} }; }
        async close() {}
      });
      const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [track] });
      Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
      renderTuner();
      fireEvent.click(screen.getByRole('button', { name: 'Turn on microphone' }));
      await screen.findByRole('button', { name: 'Turn off microphone' });
    };

    it('lets go of it when the window goes to the tray or the tab to the background', async () => {
      await listening();
      act(() => setShellHidden(true));
      expect(track.stop).toHaveBeenCalledTimes(1);
      act(() => setShellHidden(false));
      expect(screen.getByRole('button', { name: 'Turn on microphone' })).toBeDefined();
      expect(screen.queryByRole('alert')).toBeNull();
    });

    it('says so when it is unplugged', async () => {
      await listening();
      act(() => { track.dispatchEvent(new Event('ended')); });
      expect(screen.getByRole('alert').textContent).toContain('microphone');
      expect(screen.getByRole('button', { name: 'Turn on microphone' })).toBeDefined();
    });
  });

  it('announces the string and what to do, not every number', () => {
    heard.value = { status: 'listening', frequency: 80 };
    const { rerender } = renderTuner();
    const said = () => screen.getByRole('status').textContent;
    const first = said();
    expect(first).toMatch(/^String 6, E: /);
    // A few cents later the announcement is the same, so nothing is read out again.
    heard.value = { status: 'listening', frequency: 80.2 };
    rerender(<SettingsProvider><Tuner onBack={() => {}} /></SettingsProvider>);
    expect(said()).toBe(first);
  });

  it('releases the microphone when audio setup fails', async () => {
    vi.stubGlobal('AudioContext', class { constructor() { throw new DOMException('No audio', 'NotSupportedError'); } });
    const stop = vi.fn();
    const getUserMedia = vi.fn().mockResolvedValue({ getTracks: () => [{ stop }] });
    Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia }, configurable: true });
    renderTuner();
    fireEvent.click(screen.getByRole('button', { name: 'Turn on microphone' }));
    await screen.findByRole('alert');
    expect(stop).toHaveBeenCalledTimes(1);
  });
});

