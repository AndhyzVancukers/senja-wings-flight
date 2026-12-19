// Synthesized sound: a little radial engine, wind over the wings,
// and lantern chimes. No audio files — WebAudio oscillators only,
// started on the first key press so browsers stay happy.

export function createSound() {
  let ctx = null;
  let engineOsc = null;
  let engineGain = null;
  let windGain = null;
  let muted = false;

  function ensure() {
    if (ctx) {
      if (ctx.state === "suspended") ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    ctx = new AC();

    engineOsc = ctx.createOscillator();
    engineOsc.type = "sawtooth";
    engineOsc.frequency.value = 55;
    const engineFilter = ctx.createBiquadFilter();
    engineFilter.type = "lowpass";
    engineFilter.frequency.value = 420;
    engineGain = ctx.createGain();
    engineGain.gain.value = 0;
    engineOsc.connect(engineFilter).connect(engineGain).connect(ctx.destination);
    engineOsc.start();

    // Wind: filtered noise whose gain follows airspeed.
    const noise = ctx.createBufferSource();
    const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buffer;
    noise.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = "bandpass";
    windFilter.frequency.value = 900;
    windGain = ctx.createGain();
    windGain.gain.value = 0;
    noise.connect(windFilter).connect(windGain).connect(ctx.destination);
    noise.start();
    return true;
  }

  function tone(freq, at, dur, gain, type = "sine") {
    if (!ctx || muted) return;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    g.gain.setValueAtTime(0, at);
    g.gain.linearRampToValueAtTime(gain, at + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }

  return {
    unlock() { ensure(); },
    get muted() { return muted; },
    toggleMute() {
      muted = !muted;
      if (muted && engineGain) engineGain.gain.value = 0;
      if (muted && windGain) windGain.gain.value = 0;
      return muted;
    },
    // Called every frame with the plane's state.
    engine(throttle, speed, airborne) {
      if (!ctx || muted) return;
      const t = ctx.currentTime;
      engineOsc.frequency.setTargetAtTime(48 + throttle * 95 + speed * 0.25, t, 0.08);
      engineGain.gain.setTargetAtTime(0.015 + throttle * 0.05, t, 0.1);
      windGain.gain.setTargetAtTime(airborne ? Math.min(0.06, speed / 2200) : 0, t, 0.15);
    },
    ring() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone(880, t, 0.5, 0.12);
      tone(1318, t + 0.09, 0.6, 0.1);
    },
    beacon() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      tone(659, t, 0.4, 0.11, "triangle");
      tone(988, t + 0.1, 0.55, 0.1, "triangle");
    },
    thud() {
      if (!ensure()) return;
      tone(70, ctx.currentTime, 0.35, 0.22, "sine");
    },
    fanfare() {
      if (!ensure()) return;
      const t = ctx.currentTime;
      [523, 659, 784, 1046].forEach((f, i) => tone(f, t + i * 0.14, 0.7, 0.12, "triangle"));
    },
    stallHorn(on) {
      if (!ctx || muted || !on) return;
      tone(440, ctx.currentTime, 0.16, 0.045, "square");
    },
  };
}
