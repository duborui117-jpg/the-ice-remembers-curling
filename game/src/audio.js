// Procedural WebAudio synthesizer for THE ICE REMEMBERS.
// Zero external audio assets: synthesizes speed-tied granite stone rumble, crisp granite
// collision clacks, rhythmic broom sweeping swish, frost-edge scrapes, warm crowd swells,
// and gentle club end chimes. Starts cleanly on first user interaction.

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

export class AudioEngine {
  constructor(initialMuted = false) {
    this.ctx = null;
    this.masterGain = null;
    this.noiseBuffer = null;
    this.muted = Boolean(initialMuted);
    this.unlocked = false;

    // Continuous stone rumble nodes.
    this.rumbleSource = null;
    this.rumbleFilter = null;
    this.rumbleGain = null;

    // Continuous broom swish nodes.
    this.sweepSource = null;
    this.sweepFilter = null;
    this.sweepGain = null;
    this.sweepPhase = 0;
  }

  unlock() {
    if (this.unlocked && this.ctx) {
      if (this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    try {
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.72;
      this.masterGain.connect(this.ctx.destination);

      // Build a reusable 2-second filtered pink-ish noise buffer.
      const sampleRate = this.ctx.sampleRate;
      const length = sampleRate * 2;
      const buf = this.ctx.createBuffer(1, length, sampleRate);
      const data = buf.getChannelData(0);
      let b0 = 0;
      let b1 = 0;
      let b2 = 0;
      for (let i = 0; i < length; i += 1) {
        const white = Math.random() * 2 - 1;
        b0 = 0.997 * b0 + white * 0.029;
        b1 = 0.985 * b1 + white * 0.032;
        b2 = 0.950 * b2 + white * 0.048;
        data[i] = clamp((b0 + b1 + b2 + white * 0.14) * 1.4, -1, 1);
      }
      this.noiseBuffer = buf;

      // Setup continuous stone-on-pebble rumble channel.
      this.rumbleSource = this.ctx.createBufferSource();
      this.rumbleSource.buffer = this.noiseBuffer;
      this.rumbleSource.loop = true;

      this.rumbleFilter = this.ctx.createBiquadFilter();
      this.rumbleFilter.type = 'bandpass';
      this.rumbleFilter.frequency.value = 180;
      this.rumbleFilter.Q.value = 1.4;

      this.rumbleGain = this.ctx.createGain();
      this.rumbleGain.gain.value = 0;

      this.rumbleSource.connect(this.rumbleFilter);
      this.rumbleFilter.connect(this.rumbleGain);
      this.rumbleGain.connect(this.masterGain);
      this.rumbleSource.start();

      // Setup continuous rhythmic broom sweeping channel.
      this.sweepSource = this.ctx.createBufferSource();
      this.sweepSource.buffer = this.noiseBuffer;
      this.sweepSource.loop = true;

      this.sweepFilter = this.ctx.createBiquadFilter();
      this.sweepFilter.type = 'bandpass';
      this.sweepFilter.frequency.value = 1650;
      this.sweepFilter.Q.value = 2.1;

      this.sweepGain = this.ctx.createGain();
      this.sweepGain.gain.value = 0;

      this.sweepSource.connect(this.sweepFilter);
      this.sweepFilter.connect(this.sweepGain);
      this.sweepGain.connect(this.masterGain);
      this.sweepSource.start();

      this.unlocked = true;
    } catch {
      // Audio unavailable in headless or restricted context.
    }
  }

  setMuted(muted) {
    this.muted = Boolean(muted);
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.muted ? 0 : 0.72, this.ctx.currentTime, 0.04);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  // Update continuous stone slide rumble & rhythmic broom swish every frame.
  updateMotion(maxStoneSpeed, isSweeping, dt) {
    if (!this.unlocked || !this.ctx || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;

    // Stone granite rumble scaled smoothly by velocity.
    const speedNorm = clamp((maxStoneSpeed - 8) / 480, 0, 1);
    const targetRumbleGain = speedNorm > 0.01 ? 0.04 + speedNorm * 0.20 : 0;
    const targetRumbleFreq = 125 + speedNorm * 230;
    this.rumbleGain.gain.setTargetAtTime(targetRumbleGain, now, 0.05);
    this.rumbleFilter.frequency.setTargetAtTime(targetRumbleFreq, now, 0.05);

    // Broom swish rhythmic pulse when sweeping.
    if (isSweeping && speedNorm > 0.02) {
      this.sweepPhase += dt * 24;
      const stroke = 0.55 + 0.45 * Math.abs(Math.sin(this.sweepPhase));
      this.sweepGain.gain.setTargetAtTime(0.14 * stroke, now, 0.025);
      this.sweepFilter.frequency.setTargetAtTime(1400 + stroke * 950, now, 0.03);
    } else {
      this.sweepGain.gain.setTargetAtTime(0, now, 0.05);
    }
  }

  // Crisp granite-on-granite collision clack (modal resonance + transient pop).
  playCollision(impulse) {
    if (!this.unlocked || !this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const strength = clamp(impulse / 360, 0.14, 1.0);

    // Modal granite ping (dual woody-mineral partials).
    const freqs = [1180 + strength * 220, 2140 + strength * 310];
    for (let i = 0; i < freqs.length; i += 1) {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freqs[i], now);
      osc.frequency.exponentialRampToValueAtTime(freqs[i] * 0.72, now + 0.065);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime((i === 0 ? 0.24 : 0.12) * strength, now + 0.003);
      gain.gain.exponentialRampToValueAtTime(0.0008, now + 0.075);

      osc.connect(gain);
      gain.connect(this.masterGain);
      osc.start(now);
      osc.stop(now + 0.085);
    }

    // Crisp filtered noise click transient.
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const flt = this.ctx.createBiquadFilter();
      flt.type = 'bandpass';
      flt.frequency.value = 2400;
      flt.Q.value = 2.6;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.28 * strength, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

      src.connect(flt);
      flt.connect(g);
      g.connect(this.masterGain);
      src.start(now, Math.random() * 0.8, 0.06);
    }
  }

  // Subtle crystalline frost hiss when a stone clips a scraped lane ridge.
  playEdgeKick() {
    if (!this.unlocked || !this.ctx || this.muted || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'highpass';
    flt.frequency.value = 2600;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.085, now + 0.03);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.6, 0.24);
  }

  // Soft warm release whoosh when stone leaves the hack.
  playRelease() {
    if (!this.unlocked || !this.ctx || this.muted || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const flt = this.ctx.createBiquadFilter();
    flt.type = 'lowpass';
    flt.frequency.setValueAtTime(520, now);
    flt.frequency.exponentialRampToValueAtTime(180, now + 0.18);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.12, now + 0.025);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.20);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    src.start(now, 0, 0.22);
  }

  // Gentle warm crowd murmur swell on big shots (double takeout, button steal, freeze).
  playCrowdSwell(intensity = 0.8) {
    if (!this.unlocked || !this.ctx || this.muted || !this.noiseBuffer || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;

    const flt = this.ctx.createBiquadFilter();
    flt.type = 'bandpass';
    flt.frequency.setValueAtTime(540, now);
    flt.frequency.linearRampToValueAtTime(860, now + 0.45);
    flt.frequency.linearRampToValueAtTime(480, now + 1.35);
    flt.Q.value = 1.6;

    const g = this.ctx.createGain();
    const peak = clamp(0.11 * intensity, 0.04, 0.14);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(peak, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0008, now + 1.45);

    src.connect(flt);
    flt.connect(g);
    g.connect(this.masterGain);
    src.start(now);
    src.stop(now + 1.5);
  }

  // Warm curling club bell chime at end scoring or match win (soft sine partials, never harsh).
  playEndChime(celebrate = true) {
    if (!this.unlocked || !this.ctx || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const notes = celebrate ? [523.25, 659.25, 783.99] : [440.0, 392.0];

    for (let i = 0; i < notes.length; i += 1) {
      const start = now + i * 0.11;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(notes[i], start);

      g.gain.setValueAtTime(0.001, start);
      g.gain.linearRampToValueAtTime(0.095, start + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0008, start + 0.85);

      osc.connect(g);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + 0.9);
    }
  }
}
