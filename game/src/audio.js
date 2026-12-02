// Sound, synthesised in the browser with WebAudio — no audio files, no
// network. A beep for the countdown, a higher beep for GO, and an engine hum
// whose pitch follows the player's speed. Everything is guarded so a browser
// that blocks audio simply stays silent.
export function createAudio() {
  let context = null;
  let engine = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (context) return context;
    try {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      if (!AudioContext) return null;
      context = new AudioContext();
    } catch {
      return null;
    }
    return context;
  }

  function beep(freq, seconds) {
    if (muted) return;
    const ctx = ensure();
    if (!ctx) return;
    try {
      if (ctx.state === 'suspended') void ctx.resume();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = freq;
      osc.type = 'square';
      gain.gain.setValueAtTime(0.12, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + seconds);
      osc.connect(gain).connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + seconds);
    } catch {
      // Sound is garnish; a failure here must never stop the game.
    }
  }

  function startEngine() {
    const ctx = ensure();
    if (!ctx || engine) return;
    try {
      engine = ctx.createOscillator();
      engineGain = ctx.createGain();
      engine.type = 'sawtooth';
      engine.frequency.value = 60;
      engineGain.gain.value = 0.0;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 420;
      engine.connect(filter).connect(engineGain).connect(ctx.destination);
      engine.start();
    } catch {
      engine = null;
    }
  }

  function setEngine(speed, topSpeed) {
    if (!engine || !engineGain || muted) {
      if (engineGain) engineGain.gain.value = 0;
      return;
    }
    const ratio = Math.max(0, Math.min(1, speed / topSpeed));
    engine.frequency.value = 55 + ratio * 165;
    engineGain.gain.value = 0.035 + ratio * 0.03;
  }

  function toggleMute() {
    muted = !muted;
    if (muted && engineGain) engineGain.gain.value = 0;
    return muted;
  }

  return { beep, startEngine, setEngine, toggleMute, get muted() { return muted; } };
}
