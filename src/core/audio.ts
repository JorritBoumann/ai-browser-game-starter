// All sound is synthesised with the Web Audio API: no files to download, no
// licences to track. Swap in recorded or generated audio only when a critic
// names sound as the biggest gap, and log it in ASSETS.md when you do.

export function createAudio() {
  let context: AudioContext | null = null;
  let master: GainNode | null = null;
  let muted = false;
  try { muted = localStorage.getItem('muted') === '1'; } catch { /* storage can be blocked in an iframe */ }

  /** Browsers only allow audio after a user gesture. Call this from the first key or tap. */
  const unlock = (): void => {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume();
  };

  const tone = (frequency: number, seconds: number, type: OscillatorType, delay = 0, slideTo?: number): void => {
    if (!context || !master) return;
    const start = context.currentTime + delay;
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = type;
    oscillator.frequency.setValueAtTime(frequency, start);
    if (slideTo) oscillator.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(0.35, start + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    oscillator.connect(gain).connect(master);
    oscillator.start(start);
    oscillator.stop(start + seconds + 0.02);
  };

  return {
    unlock,
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      try { localStorage.setItem('muted', muted ? '1' : '0'); } catch { /* ignore */ }
    },
    /** Pitch rises with the streak, so a good run sounds like one. */
    beacon(streak: number) {
      const base = 520 * Math.pow(1.122, Math.min(streak - 1, 8));
      tone(base, 0.09, 'triangle');
      tone(base * 1.5, 0.14, 'triangle', 0.06);
    },
    hit() { tone(180, 0.28, 'sawtooth', 0, 60); },
    start() { tone(330, 0.08, 'square'); tone(495, 0.12, 'square', 0.08); },
    won() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.18, 'triangle', i * 0.11)); },
    lost() { [392, 330, 262].forEach((f, i) => tone(f, 0.24, 'sine', i * 0.16)); },
    suspend() { void context?.suspend(); },
    resume() { if (context?.state === 'suspended') void context.resume(); },
  };
}
