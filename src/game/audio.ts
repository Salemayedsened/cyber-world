const MUTE_KEY = 'cw_muted_v1';

class CyberAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private noiseBuf: AudioBuffer | null = null;
  private muted = false;
  private lastShoot = 0;

  constructor() {
    try {
      this.muted = localStorage.getItem(MUTE_KEY) === 'true';
    } catch {
      this.muted = false;
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(val: boolean): void {
    this.muted = val;
    try {
      localStorage.setItem(MUTE_KEY, String(val));
    } catch {
      // ignore
    }
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(val ? 0 : 0.3, this.ctx.currentTime, 0.02);
    }
  }

  public toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  public unlock(): void {
    if (!this.ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.3;
      this.master.connect(this.ctx.destination);

      const len = this.ctx.sampleRate * 0.5;
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }
      this.noiseBuf = buf;
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private ready(): boolean {
    if (this.muted || !this.ctx || !this.master) return false;
    if (this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx.state === 'running';
  }

  public playJump(doubleJump = false): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = doubleJump ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(doubleJump ? 340 : 210, t);
    osc.frequency.exponentialRampToValueAtTime(doubleJump ? 760 : 480, t + 0.13);
    g.gain.setValueAtTime(0.22, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playDash(): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(1600, t);
      filter.frequency.exponentialRampToValueAtTime(280, t + 0.18);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.26, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + 0.2);
    }
  }

  public playShoot(weapon: 'blaster' | 'scatter' | 'railgun'): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const now = performance.now();
    if (now - this.lastShoot < 55) return;
    this.lastShoot = now;

    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    if (weapon === 'railgun') {
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(1240, t);
      osc.frequency.exponentialRampToValueAtTime(160, t + 0.18);
      g.gain.setValueAtTime(0.2, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.19);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.2);
    } else if (weapon === 'scatter') {
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(340, t);
      osc.frequency.exponentialRampToValueAtTime(90, t + 0.12);
      g.gain.setValueAtTime(0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.13);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.14);
    } else {
      osc.type = 'square';
      const jitter = 0.94 + Math.random() * 0.12;
      osc.frequency.setValueAtTime(760 * jitter, t);
      osc.frequency.exponentialRampToValueAtTime(210 * jitter, t + 0.07);
      g.gain.setValueAtTime(0.11, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      osc.connect(g);
      g.connect(this.master);
      osc.start(t);
      osc.stop(t + 0.085);
    }
  }

  public playEmpNova(): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.38);
    g.gain.setValueAtTime(0.35, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.4);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.41);
  }

  public playHit(): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(95, t + 0.05);
    g.gain.setValueAtTime(0.16, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.06);
  }

  public playExplosion(boss = false): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const dur = boss ? 0.48 : 0.24;
    if (this.noiseBuf) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuf;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(boss ? 950 : 1200, t);
      filter.frequency.exponentialRampToValueAtTime(80, t + dur);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(boss ? 0.38 : 0.24, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(t);
      src.stop(t + dur + 0.02);
    }
  }

  public playPickup(kind: 'scrap' | 'battery' | 'tech'): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const notes =
      kind === 'tech'
        ? [587.33, 880, 1174.66]
        : kind === 'battery'
        ? [523.25, 659.25]
        : [440, 587.33];
    notes.forEach((f, idx) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + idx * 0.045;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.16, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.14);
      osc.connect(g);
      g.connect(this.master);
      osc.start(st);
      osc.stop(st + 0.15);
    });
  }

  public playCraft(): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    [440, 554.37, 659.25, 880].forEach((f, i) => {
      if (!this.ctx || !this.master) return;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'triangle';
      const st = t + i * 0.06;
      osc.frequency.setValueAtTime(f, st);
      g.gain.setValueAtTime(0.2, st);
      g.gain.exponentialRampToValueAtTime(0.001, st + 0.22);
      osc.connect(g);
      g.connect(this.master);
      osc.start(st);
      osc.stop(st + 0.24);
    });
  }

  public playHurt(): void {
    if (!this.ready() || !this.ctx || !this.master) return;
    const t = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.linearRampToValueAtTime(75, t + 0.2);
    g.gain.setValueAtTime(0.26, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.22);
    osc.connect(g);
    g.connect(this.master);
    osc.start(t);
    osc.stop(t + 0.23);
  }
}

export const cyberAudio = new CyberAudio();
