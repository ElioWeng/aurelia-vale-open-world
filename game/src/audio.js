// Every sound is synthesised with WebAudio — no audio files.
// A soft vale theme (slow plucked chords), footsteps, sword, coins,
// quest chimes and the lighthouse bell. M toggles mute.

export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let musicTimer = 0;
  let chordStep = 0;

  function ensure() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
    return true;
  }

  function tone(freq, dur, { type = 'sine', gain = 0.16, slide = 0, delay = 0 } = {}) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  function noise(dur, { gain = 0.12, freq = 900, delay = 0 } = {}) {
    if (!ensure()) return;
    const t0 = ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.value = gain;
    src.connect(filter).connect(g).connect(master);
    src.start(t0);
  }

  // The vale theme: a slow I–vi–IV–V plucked loop in D major.
  const CHORDS = [
    [146.83, 220, 293.66, 369.99],
    [123.47, 185, 246.94, 293.66],
    [98, 196, 246.94, 293.66],
    [110, 220, 277.18, 329.63],
  ];

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    update(dt, playing) {
      if (!ctx || muted || !playing) return;
      musicTimer -= dt;
      if (musicTimer <= 0) {
        musicTimer = 2.6;
        const chord = CHORDS[chordStep % CHORDS.length];
        chordStep++;
        chord.forEach((f, i) => tone(f, 2.4, { type: 'triangle', gain: 0.045, delay: i * 0.22 }));
        tone(chord[2] * 2, 1.6, { type: 'sine', gain: 0.02, delay: 1.1 });
      }
    },
    step(surface) {
      if (surface === 'water') noise(0.16, { gain: 0.05, freq: 700 });
      else if (surface === 'snow') noise(0.12, { gain: 0.045, freq: 1800 });
      else noise(0.09, { gain: 0.035, freq: 420 });
    },
    swing() { noise(0.14, { gain: 0.1, freq: 2400 }); },
    hit() { tone(160, 0.12, { type: 'square', gain: 0.08, slide: -70 }); noise(0.08, { gain: 0.07, freq: 900 }); },
    hurt() { tone(220, 0.22, { type: 'sawtooth', gain: 0.09, slide: -110 }); },
    coin() { tone(1318, 0.14, { gain: 0.07 }); tone(1760, 0.22, { gain: 0.06, delay: 0.06 }); },
    pickup() { tone(784, 0.16, { type: 'triangle', gain: 0.1 }); tone(1175, 0.26, { type: 'triangle', gain: 0.09, delay: 0.09 }); },
    quest() { [587, 740, 880, 1175].forEach((f, i) => tone(f, 0.5, { type: 'triangle', gain: 0.1, delay: i * 0.13 })); },
    levelUp() { [440, 554, 659, 880, 1109].forEach((f, i) => tone(f, 0.55, { type: 'triangle', gain: 0.1, delay: i * 0.1 })); },
    bell() { tone(523, 1.8, { gain: 0.14 }); tone(784, 1.4, { gain: 0.06, delay: 0.02 }); tone(1047, 1.0, { gain: 0.04, delay: 0.04 }); },
    talk() { tone(660, 0.09, { type: 'triangle', gain: 0.05 }); },
    mount() { tone(392, 0.18, { type: 'triangle', gain: 0.09 }); tone(587, 0.24, { type: 'triangle', gain: 0.08, delay: 0.1 }); },
    splash() { noise(0.3, { gain: 0.09, freq: 600 }); },
    victory() { [587, 740, 880, 1175, 880, 1175, 1480].forEach((f, i) => tone(f, 0.8, { type: 'triangle', gain: 0.11, delay: i * 0.17 })); },
  };
}
