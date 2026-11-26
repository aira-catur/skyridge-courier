// A tiny WebAudio voice for the sortie: a low engine hum whose pitch follows the throttle,
// a bright two-note chime when a ring is threaded, and a dull thud for the end. Everything is
// synthesised — no audio files — and every call is guarded so a browser that refuses audio
// simply flies silent.

export function createSound() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;

  function ensure() {
    if (ctx) return true;
    try {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      engineOsc = ctx.createOscillator();
      engineGain = ctx.createGain();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 62;
      engineGain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 320;
      engineOsc.connect(filter).connect(engineGain).connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch {
      return false;
    }
  }

  function setEngine(throttle, flying) {
    if (!ensure()) return;
    const t = ctx.currentTime;
    engineOsc.frequency.setTargetAtTime(52 + throttle * 58, t, 0.12);
    engineGain.gain.setTargetAtTime(flying ? 0.028 + throttle * 0.03 : 0, t, 0.15);
  }

  function blip(freq, at, dur, gain = 0.06) {
    if (!ensure()) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.value = freq;
    g.gain.setValueAtTime(gain, ctx.currentTime + at);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(ctx.currentTime + at);
    osc.stop(ctx.currentTime + at + dur);
  }

  return {
    setEngine,
    ringChime() { blip(880, 0, 0.16); blip(1318, 0.09, 0.22); },
    thud() { blip(74, 0, 0.4, 0.12); },
    fanfare() { blip(523, 0, 0.18); blip(659, 0.13, 0.18); blip(784, 0.26, 0.3); },
  };
}
