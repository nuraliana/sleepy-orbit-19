// Orbit Sling — every sound is synthesized with WebAudio: no audio files,
// no network, just oscillators and filtered noise started on first input.
export function createAudio() {
  let context = null;
  let master = null;

  /** Create the context on the first user gesture; silent until then. */
  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext ?? window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.16;
      master.connect(context.destination);
    } catch {
      context = null;
    }
    return context;
  }

  function tone(freqStart, freqEnd, seconds, type, gainValue, when = 0) {
    const ctx = ensure();
    if (!ctx || !master) return;
    const start = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, start);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), start + seconds);
    gain.gain.setValueAtTime(gainValue, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(master);
    osc.start(start);
    osc.stop(start + seconds + 0.02);
  }

  function noise(seconds, gainValue, filterFreq) {
    const ctx = ensure();
    if (!ctx || !master) return;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / length);
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = ctx.createGain();
    gain.gain.value = gainValue;
    source.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    source.start();
  }

  return {
    /** Call from any key or pointer handler so sound is allowed. */
    unlock() {
      const ctx = ensure();
      if (ctx && ctx.state === 'suspended') void ctx.resume();
    },
    /** Star shard collected; pitch climbs with the combo. */
    pickup(combo) {
      const base = 620 + Math.min(combo, 8) * 70;
      tone(base, base * 1.5, 0.12, 'sine', 0.5);
      tone(base * 2, base * 2.4, 0.09, 'triangle', 0.22, 0.04);
    },
    /** Sling released: a rising whoosh. */
    sling() {
      tone(180, 720, 0.22, 'sawtooth', 0.16);
      noise(0.18, 0.12, 2400);
    },
    /** Crash into a planet or a mine. */
    crash() {
      noise(0.4, 0.6, 900);
      tone(160, 40, 0.35, 'square', 0.3);
    },
    /** Wave cleared: a short rising arpeggio. */
    waveClear() {
      [523, 659, 784, 1047].forEach((freq, i) => tone(freq, freq, 0.16, 'triangle', 0.32, i * 0.09));
    },
    /** Game over: a low falling phrase. */
    gameOver() {
      [392, 311, 233, 175].forEach((freq, i) => tone(freq, freq * 0.94, 0.28, 'sine', 0.3, i * 0.16));
    },
    /** Near miss past a mine. */
    nearMiss() {
      tone(980, 1400, 0.08, 'sine', 0.18);
    },
  };
}
