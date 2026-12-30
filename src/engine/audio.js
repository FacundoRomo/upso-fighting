// Procedural Web Audio API retro arcade synthesizer (zero external dependencies)

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.bgmEnabled = true;
    this.sfxVolume = 0.55;
    this.bgmVolume = 0.24;
    this.bgmTimer = null;
    this.bgmMode = null; // 'menu' | 'fight' | null
    this.bgmStep = 0;
  }

  unlock() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
  }

  setMuted(muted) {
    this.muted = muted;
    if (muted) {
      this.stopBgm(true);
    } else if (this.bgmMode && this.bgmEnabled) {
      this.startBgm(this.bgmMode);
    }
  }

  toggleMute() {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setBgmEnabled(enabled) {
    this.bgmEnabled = enabled;
    if (!enabled) {
      this.stopBgm(true);
    } else if (this.bgmMode && !this.muted) {
      this.startBgm(this.bgmMode);
    }
  }

  _canPlay() {
    return this.ctx && !this.muted && this.ctx.state === 'running';
  }

  _tone(freq, endFreq, duration, type = 'square', gainPeak = 0.2, delay = 0) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(Math.max(30, freq), now);
    if (endFreq && endFreq !== freq) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), now + duration);
    }
    const peak = Math.max(0.001, gainPeak * this.sfxVolume);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  _noise(duration, filterFreq = 1200, gainPeak = 0.25, delay = 0) {
    if (!this._canPlay()) return;
    const now = this.ctx.currentTime + delay;
    const bufferSize = Math.max(1, Math.floor(this.ctx.sampleRate * duration));
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, now);
    filter.Q.setValueAtTime(1.2, now);

    const gain = this.ctx.createGain();
    const peak = Math.max(0.001, gainPeak * this.sfxVolume);
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start(now);
  }

  menuMove() {
    this._tone(520, 680, 0.06, 'square', 0.14);
  }

  menuConfirm() {
    this._tone(440, 660, 0.07, 'square', 0.18, 0);
    this._tone(660, 880, 0.11, 'triangle', 0.2, 0.06);
  }

  menuBack() {
    this._tone(420, 240, 0.1, 'square', 0.15);
  }

  whoosh() {
    this._noise(0.09, 1800, 0.12);
    this._tone(260, 110, 0.08, 'triangle', 0.08);
  }

  punchLight() {
    this._noise(0.08, 1100, 0.3);
    this._tone(220, 75, 0.09, 'sawtooth', 0.26);
  }

  kickHeavy() {
    this._noise(0.14, 700, 0.42);
    this._tone(160, 48, 0.16, 'sawtooth', 0.36);
    this._tone(90, 40, 0.18, 'triangle', 0.3);
  }

  block() {
    this._tone(620, 380, 0.07, 'square', 0.2);
    this._noise(0.06, 2600, 0.16);
  }

  jump() {
    this._tone(190, 480, 0.11, 'square', 0.12);
  }

  land() {
    this._tone(120, 52, 0.07, 'triangle', 0.14);
  }

  projectile() {
    this._tone(680, 290, 0.16, 'sawtooth', 0.18);
    this._tone(960, 420, 0.12, 'square', 0.1, 0.02);
  }

  superActivate() {
    // Classic fighting-game dramatic flash chime + bass drop
    this._tone(180, 45, 0.45, 'sawtooth', 0.42, 0);
    this._tone(523.25, 1046.5, 0.18, 'square', 0.22, 0.02);
    this._tone(659.25, 1318.5, 0.18, 'square', 0.22, 0.08);
    this._tone(783.99, 1567.98, 0.32, 'triangle', 0.28, 0.14);
    this._noise(0.28, 1600, 0.22, 0.05);
  }

  roundBell() {
    this._tone(880, 870, 0.35, 'triangle', 0.26, 0);
    this._tone(1320, 1300, 0.28, 'sine', 0.18, 0);
    this._tone(1760, 1740, 0.2, 'sine', 0.12, 0.01);
  }

  koExplosion() {
    this._noise(0.55, 420, 0.52, 0);
    this._tone(180, 32, 0.55, 'sawtooth', 0.45, 0);
    this._tone(120, 28, 0.65, 'triangle', 0.36, 0.06);
    this._tone(440, 160, 0.4, 'square', 0.16, 0.04);
  }

  victoryFanfare() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((n, i) => {
      this._tone(n, n, i === 3 ? 0.38 : 0.14, 'square', 0.18, i * 0.12);
    });
  }

  explosion() {
    // Electrolytic capacitor pop + punchy low boom + electric crackle
    this._noise(0.38, 380, 0.52, 0);
    this._tone(160, 34, 0.36, 'sawtooth', 0.42, 0);
    this._noise(0.18, 2800, 0.28, 0.02);
    this._tone(920, 180, 0.12, 'square', 0.16, 0.03);
  }

  slurpHeal() {
    // Playful bubbly mate sip + rising heal chime
    this._noise(0.12, 1600, 0.14, 0);
    this._tone(340, 520, 0.11, 'sine', 0.16, 0.02);
    this._tone(523.25, 783.99, 0.12, 'triangle', 0.2, 0.14);
    this._tone(783.99, 1046.5, 0.18, 'triangle', 0.2, 0.24);
  }

  macClang() {
    // Crisp aluminum MacBook slap/clang
    this._tone(980, 420, 0.11, 'square', 0.22, 0);
    this._tone(1420, 860, 0.16, 'triangle', 0.2, 0.01);
    this._noise(0.08, 3200, 0.22, 0);
  }

  beardWhip() {
    // Heavy whip-crack rumble for Franco's beard lash
    this._noise(0.18, 1200, 0.32, 0);
    this._tone(280, 72, 0.22, 'sawtooth', 0.28, 0.03);
    this._tone(680, 160, 0.09, 'square', 0.16, 0.12);
  }

  vapePuff() {
    // Airy inhale + hazy cloud exhale
    this._noise(0.28, 520, 0.22, 0);
    this._noise(0.55, 340, 0.28, 0.18);
    this._tone(180, 95, 0.45, 'triangle', 0.1, 0.18);
  }

  mowerRoar() {
    // Sputtering 2-stroke gas lawnmower engine roar!
    for (let i = 0; i < 6; i++) {
      this._tone(72 + (i % 2) * 18, 58, 0.09, 'sawtooth', 0.24, i * 0.08);
      this._noise(0.08, 460, 0.18, i * 0.08);
    }
  }

  electricShock() {
    // High-voltage 220V buzzing zap!
    this._tone(120, 92, 0.18, 'sawtooth', 0.28, 0);
    this._tone(640, 1480, 0.08, 'square', 0.18, 0.02);
    this._noise(0.14, 3400, 0.24, 0.01);
  }

  paperWhoosh() {
    // Crisp fluttering stack of papers
    this._noise(0.1, 2400, 0.18, 0);
    this._noise(0.09, 1800, 0.14, 0.05);
  }

  bsodCrash() {
    // Retro Windows critical error buzz + glitch stutter + crash tone
    this._tone(110, 62, 0.42, 'sawtooth', 0.34, 0);
    this._tone(880, 440, 0.12, 'square', 0.22, 0.02);
    this._tone(620, 210, 0.16, 'square', 0.22, 0.12);
    this._noise(0.16, 1800, 0.26, 0.06);
    this._tone(74, 48, 0.48, 'triangle', 0.3, 0.22);
  }

  keystroke() {
    // Crisp mechanical keyboard click
    this._noise(0.025, 4200, 0.14);
    this._tone(1400, 900, 0.03, 'square', 0.08);
  }

  cordPull() {
    // Ratcheting mower starter cord yank (piola)
    for (let i = 0; i < 3; i++) {
      this._tone(240 + i * 95, 360 + i * 110, 0.055, 'square', 0.14, i * 0.055);
    }
    this._noise(0.18, 2200, 0.2, 0.01);
  }

  stampSlam() {
    // Heavy authoritative desk stamp thud
    this._tone(140, 45, 0.22, 'triangle', 0.38, 0);
    this._noise(0.12, 950, 0.32, 0);
    this._tone(520, 390, 0.14, 'square', 0.16, 0.02);
  }

  cableCrack() {
    // Sharp high-voltage whip snap
    this._noise(0.09, 3600, 0.32, 0);
    this._tone(900, 1800, 0.12, 'sawtooth', 0.24, 0.01);
    this._tone(320, 140, 0.08, 'square', 0.16, 0.03);
  }

  macSlam() {
    // Deep metallic bass crater slam
    this._tone(130, 32, 0.42, 'sawtooth', 0.44, 0);
    this._tone(1200, 520, 0.22, 'triangle', 0.26, 0.01);
    this._noise(0.28, 720, 0.4, 0);
  }

  startBgm(mode) {
    this.bgmMode = mode;
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (!this.bgmEnabled || this.muted || !mode) return;

    this.bgmStep = 0;
    const tempoMs = mode === 'fight' ? 148 : 220;

    // 16-step arcade chiptune patterns (Hz, 0 = rest)
    const menuBass = [110, 0, 110, 0, 130.8, 0, 146.8, 0, 98, 0, 98, 0, 123.5, 0, 130.8, 0];
    const menuLead = [440, 0, 523.25, 587.3, 659.25, 0, 587.3, 523.25, 392, 0, 440, 523.25, 587.3, 0, 493.9, 0];

    const fightBass = [110, 110, 0, 110, 130.8, 130.8, 0, 146.8, 98, 98, 0, 98, 123.5, 110, 98, 82.4];
    const fightLead = [440, 0, 523.25, 0, 659.25, 587.3, 523.25, 0, 392, 0, 440, 523.25, 659.25, 0, 784, 659.25];

    const bass = mode === 'fight' ? fightBass : menuBass;
    const lead = mode === 'fight' ? fightLead : menuLead;

    this.bgmTimer = setInterval(() => {
      if (!this._canPlay() || !this.bgmEnabled || !this.bgmMode) return;
      const step = this.bgmStep % 16;
      const b = bass[step];
      const l = lead[step];
      const vol = this.bgmVolume;
      if (b > 0) {
        this._bgmNote(b, (tempoMs / 1000) * 0.78, 'sawtooth', 0.14 * vol);
      }
      if (l > 0) {
        this._bgmNote(l, (tempoMs / 1000) * 0.65, 'square', 0.08 * vol);
      }
      if (mode === 'fight' && step % 2 === 0) {
        // Light chiptune hi-hat pulse
        this._bgmHat(step % 4 === 0 ? 0.07 * vol : 0.035 * vol);
      }
      this.bgmStep++;
    }, tempoMs);
  }

  _bgmNote(freq, duration, type, peak) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    gain.gain.setValueAtTime(Math.max(0.001, peak), now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.01);
  }

  _bgmHat(peak) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.03);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'highpass';
    f.frequency.value = 6000;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(Math.max(0.001, peak), now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.03);
    src.connect(f);
    f.connect(g);
    g.connect(this.ctx.destination);
    src.start(now);
  }

  stopBgm(keepMode = false) {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
    if (!keepMode) {
      this.bgmMode = null;
    }
  }
}

export const audio = new SoundEngine();
