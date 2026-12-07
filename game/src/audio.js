// Sound made from oscillators and filtered noise — no audio files, so
// the game stays a handful of text files. Whistles, kicks, a rising
// crowd, and a goal roar that follows the ball over the line.

export function createAudio() {
  let ctx = null;
  let master = null;
  let crowdGain = null;
  let muted = false;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = muted ? 0 : 0.5;
      master.connect(ctx.destination);
      startCrowdBed();
      return true;
    } catch {
      return false;
    }
  }

  function noiseBuffer(seconds) {
    const buffer = ctx.createBuffer(1, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    return buffer;
  }

  // A low, restless crowd bed that swells when the play heats up.
  function startCrowdBed() {
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(2.5);
    source.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 620;
    filter.Q.value = 0.55;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.035;
    source.connect(filter).connect(crowdGain).connect(master);
    source.start();
  }

  function tone(freq, dur, type, volume, slideTo) {
    if (!ensure() || muted) return;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, ctx.currentTime);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, ctx.currentTime + dur);
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    osc.connect(gain).connect(master);
    osc.start();
    osc.stop(ctx.currentTime + dur + 0.02);
  }

  function burst(dur, freq, volume) {
    if (!ensure() || muted) return;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(dur);
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = freq;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + dur);
    source.connect(filter).connect(gain).connect(master);
    source.start();
  }

  return {
    unlock() {
      if (ensure() && ctx.state === 'suspended') ctx.resume();
    },
    setMuted(value) {
      muted = value;
      if (master) master.gain.value = muted ? 0 : 0.5;
    },
    isMuted() {
      return muted;
    },
    kick(power) {
      burst(0.09, 480 + power * 500, 0.16 + power * 0.14);
      tone(120 + power * 60, 0.08, 'sine', 0.1, 60);
    },
    pass() {
      burst(0.06, 900, 0.08);
    },
    tackle() {
      burst(0.12, 380, 0.14);
    },
    post() {
      tone(880, 0.35, 'triangle', 0.16, 660);
      tone(1320, 0.22, 'sine', 0.08, 990);
    },
    whistle(times) {
      for (let i = 0; i < times; i++) {
        setTimeout(() => tone(2350, 0.16, 'square', 0.045, 2250), i * 210);
      }
    },
    crowdSwell(level) {
      if (!ctx || !crowdGain) return;
      crowdGain.gain.setTargetAtTime(0.035 + level * 0.11, ctx.currentTime, 0.35);
    },
    goal() {
      if (!ensure() || muted) return;
      burst(1.5, 1400, 0.3);
      tone(392, 0.5, 'sawtooth', 0.05, 523);
      tone(523, 0.7, 'sawtooth', 0.05, 659);
      tone(659, 0.9, 'sawtooth', 0.045, 784);
      if (crowdGain) {
        crowdGain.gain.setTargetAtTime(0.24, ctx.currentTime, 0.12);
        crowdGain.gain.setTargetAtTime(0.05, ctx.currentTime + 2.4, 0.8);
      }
    },
    save() {
      burst(0.5, 1100, 0.16);
      tone(300, 0.25, 'triangle', 0.07, 420);
    },
    uiClick() {
      tone(660, 0.06, 'triangle', 0.07, 880);
    },
  };
}
