// audio.js — suara synth WebAudio (tanpa file eksternal): mesin, boost, hit, fanfare.

export function createAudio() {
  let ctx = null, engineOsc = null, engineGain = null, muted = false;

  // Mulai konteks audio setelah gestur pengguna pertama.
  function ensure() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return true; }
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass'; filter.frequency.value = 900;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch { return false; }
  }

  // Nada pendek sederhana untuk efek.
  function tone(freq, dur, type = 'square', vol = 0.12, slideTo = null, delay = 0) {
    if (!ctx || muted) return;
    const t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), gain = ctx.createGain();
    osc.type = type; osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    gain.gain.setValueAtTime(vol, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t0); osc.stop(t0 + dur + 0.02);
  }

  return {
    ensure,
    toggleMute() { muted = !muted; if (engineGain) engineGain.gain.value = 0; return muted; },
    isMuted: () => muted,
    // Suara mesin mengikuti kecepatan & boost pemain.
    engine(speedRatio, boosting, racing) {
      if (!ctx || muted) return;
      engineOsc.frequency.value = 70 + speedRatio * 210 + (boosting ? 60 : 0);
      engineGain.gain.value = racing ? 0.035 + speedRatio * 0.03 : 0;
    },
    countBeep(final) { tone(final ? 880 : 440, final ? 0.5 : 0.18, 'square', 0.14); },
    itemGet() { tone(660, 0.1); tone(990, 0.14, 'square', 0.12, null, 0.09); },
    boost() { tone(220, 0.45, 'sawtooth', 0.14, 880); },
    driftBoost() { tone(330, 0.35, 'sawtooth', 0.12, 990); },
    spin() { tone(700, 0.55, 'triangle', 0.16, 140); },
    explosion() { tone(160, 0.4, 'sawtooth', 0.2, 40); tone(90, 0.5, 'square', 0.16, 30, 0.03); },
    shield() { tone(520, 0.25, 'sine', 0.14, 780); },
    scrape() { tone(1200, 0.08, 'square', 0.05, 700); },
    fanfare() { [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.32, 'square', 0.13, null, i * 0.16)); },
  };
}
