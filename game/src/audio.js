// All sound is synthesised in WebAudio — no audio files, no network.
// Bubbles rise, the sonar pings, kelp chimes when cut, the anglerfish
// screeches, and a low drone hums under the abyss. M toggles mute.
export function createAudio() {
  let ctx = null;
  let master = null;
  let muted = false;
  let drone = null;

  function ensure() {
    if (ctx) return true;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      ctx = new AC();
      master = ctx.createGain();
      master.gain.value = 0.5;
      master.connect(ctx.destination);
    } catch {
      return false;
    }
    return true;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Audio is decoration: never let it break the game.
    }
  }

  function noise(dur, vol, filterFreq) {
    if (!ensure() || muted) return;
    try {
      const t0 = ctx.currentTime;
      const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
      const buf = ctx.createBuffer(1, len, ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = ctx.createBufferSource();
      src.buffer = buf;
      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = filterFreq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(master);
      src.start(t0);
    } catch {
      // Audio is decoration.
    }
  }

  return {
    resume() {
      if (ensure() && ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    toggleMute() {
      muted = !muted;
      if (master) master.gain.value = muted ? 0 : 0.5;
      return muted;
    },
    isMuted() {
      return muted;
    },
    startDrone() {
      if (!ensure() || muted || drone) return;
      try {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 48;
        gain.gain.value = 0.05;
        const lfo = ctx.createOscillator();
        const lfoGain = ctx.createGain();
        lfo.frequency.value = 0.07;
        lfoGain.gain.value = 0.02;
        lfo.connect(lfoGain);
        lfoGain.connect(gain.gain);
        osc.connect(gain);
        gain.connect(master);
        osc.start();
        lfo.start();
        drone = { osc, lfo, gain };
      } catch {
        // Decoration only.
      }
    },
    bubble() {
      tone(300 + Math.random() * 500, 0.12, 'sine', 0.06, 900);
    },
    ping() {
      tone(880, 0.5, 'sine', 0.08, 880);
      tone(1320, 0.35, 'sine', 0.04, 1320);
    },
    harvest() {
      tone(660, 0.12, 'triangle', 0.12, 990);
      setTimeout(() => tone(990, 0.14, 'triangle', 0.1, 1320), 70);
    },
    craft() {
      tone(440, 0.1, 'square', 0.06, 440);
      setTimeout(() => tone(587, 0.12, 'square', 0.06, 587), 80);
      setTimeout(() => tone(880, 0.16, 'square', 0.05, 880), 160);
    },
    hurt() {
      tone(160, 0.25, 'sawtooth', 0.14, 70);
      noise(0.2, 0.1, 500);
    },
    screech() {
      tone(1400, 0.4, 'sawtooth', 0.07, 500);
    },
    flare() {
      noise(0.25, 0.12, 2400);
      tone(1200, 0.2, 'sine', 0.06, 2400);
    },
    dive() {
      tone(392, 0.3, 'triangle', 0.1, 392);
      setTimeout(() => tone(523, 0.3, 'triangle', 0.1, 523), 140);
      setTimeout(() => tone(784, 0.5, 'triangle', 0.1, 784), 280);
    },
    win() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.4, 'triangle', 0.1, f), i * 160));
    },
    lose() {
      [392, 330, 262, 196].forEach((f, i) => setTimeout(() => tone(f, 0.5, 'sine', 0.09, f * 0.9), i * 200));
    },
  };
}
