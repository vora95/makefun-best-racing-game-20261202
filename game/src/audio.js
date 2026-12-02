// WebAudio synth: engine hum, countdown beeps, boost chime, drift scrape
// and the finish jingle. One file, one job: every sound is generated in
// code — no audio files, no network. Safe to call before any gesture;
// everything is wrapped so a blocked AudioContext never breaks the game.
export function createAudio() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      engineOsc = ctx.createOscillator();
      engineOsc.type = 'sawtooth';
      engineOsc.frequency.value = 60;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 900;
      engineGain = ctx.createGain();
      engineGain.gain.value = 0;
      engineOsc.connect(filter);
      filter.connect(engineGain);
      engineGain.connect(ctx.destination);
      engineOsc.start();
      return true;
    } catch (e) {
      return false;
    }
  }

  function resume() {
    if (ensure() && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
  }

  function beep(freq, dur, vol, when = 0) {
    if (muted || !ensure()) return;
    try {
      const t = ctx.currentTime + when;
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = freq;
      const g = ctx.createGain();
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    } catch (e) {
      // Audio is decoration; never break the game.
    }
  }

  // Countdown beep (low) and the GO beep (high).
  function countBeep(isGo) {
    beep(isGo ? 880 : 440, isGo ? 0.35 : 0.15, 0.12);
  }

  // Boost chime: two quick rising notes.
  function boostChime() {
    beep(660, 0.09, 0.1);
    beep(990, 0.14, 0.1, 0.08);
  }

  // Finish jingle: four ascending notes.
  function finishJingle() {
    const notes = [523, 659, 784, 1047];
    notes.forEach((f, i) => beep(f, 0.22, 0.12, i * 0.13));
  }

  // Drift scrape: short filtered noise burst.
  function driftScrape() {
    if (muted || !ensure()) return;
    try {
      const dur = 0.18;
      const buf = ctx.createBuffer(1, ctx.sampleRate * dur, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < data.length; i++) {
        data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
      }
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = 1200;
      const g = ctx.createGain();
      g.gain.value = 0.08;
      src.connect(filter);
      filter.connect(g);
      g.connect(ctx.destination);
      src.start();
    } catch (e) {
      // Ignore.
    }
  }

  // Engine hum follows speed: call every frame with 0..1 throttle feel.
  function setEngine(speedRatio, racing) {
    if (!ensure()) return;
    try {
      if (ctx.state === 'suspended') return;
      const target = muted || !racing ? 0 : 0.03 + speedRatio * 0.05;
      engineGain.gain.setTargetAtTime(target, ctx.currentTime, 0.1);
      engineOsc.frequency.setTargetAtTime(55 + speedRatio * 190, ctx.currentTime, 0.08);
    } catch (e) {
      // Ignore.
    }
  }

  function toggleMute() {
    muted = !muted;
    if (engineGain && ctx) {
      engineGain.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    }
    return muted;
  }

  function isMuted() {
    return muted;
  }

  return { resume, countBeep, boostChime, finishJingle, driftScrape, setEngine, toggleMute, isMuted };
}
