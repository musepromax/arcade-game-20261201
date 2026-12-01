// NEON VOID — synthesised WebAudio sound effects.
// No audio files: every sound is a short oscillator/noise burst built at
// runtime. All methods are safe to call before any user gesture and in
// environments without AudioContext (headless runs): they simply no-op.

export class Sfx {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
  }

  // Create the context on first user gesture (browsers require it).
  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.22;
      this.master.connect(this.ctx.destination);
    } catch {
      this.ctx = null;
    }
  }

  _tone(freq, endFreq, duration, type, volume, when = 0) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (endFreq !== freq) osc.frequency.exponentialRampToValueAtTime(Math.max(1, endFreq), t0 + duration);
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  _noise(duration, volume, filterFreq) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(volume, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t0);
  }

  shoot() {
    this._tone(880, 220, 0.09, 'square', 0.12);
  }
  enemyDie() {
    this._tone(320, 60, 0.18, 'sawtooth', 0.18);
    this._noise(0.12, 0.12, 1800);
  }
  shard() {
    this._tone(1320, 1760, 0.07, 'sine', 0.14);
  }
  hit() {
    this._tone(160, 40, 0.35, 'sawtooth', 0.3);
    this._noise(0.3, 0.25, 900);
  }
  shieldBreak() {
    this._tone(520, 180, 0.25, 'triangle', 0.25);
  }
  pickup() {
    this._tone(660, 660, 0.08, 'sine', 0.16);
    this._tone(990, 990, 0.1, 'sine', 0.16, 0.08);
  }
  nova() {
    this._tone(220, 1760, 0.5, 'sawtooth', 0.2);
    this._noise(0.5, 0.2, 3200);
  }
  waveClear() {
    this._tone(523, 523, 0.1, 'sine', 0.18);
    this._tone(659, 659, 0.1, 'sine', 0.18, 0.1);
    this._tone(784, 784, 0.16, 'sine', 0.18, 0.2);
  }
  gameOver() {
    this._tone(392, 392, 0.2, 'triangle', 0.2);
    this._tone(311, 311, 0.2, 'triangle', 0.2, 0.2);
    this._tone(233, 180, 0.45, 'triangle', 0.22, 0.4);
  }
  start() {
    this._tone(440, 880, 0.18, 'sine', 0.18);
  }
}
