export class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxEnabled = true;
  private musicEnabled = true;
  private musicInterval: number | null = null;
  private musicStep = 0;

  public configure(sfx: boolean, music: boolean): void {
    this.sfxEnabled = sfx;
    this.musicEnabled = music;
    if (!music) {
      this.stopMusic();
    }
  }

  public unlock(): void {
    try {
      if (!this.ctx) {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (AudioCtx) {
          this.ctx = new AudioCtx();
        }
      }
      if (this.ctx && this.ctx.state === 'suspended') {
        void this.ctx.resume();
      }
    } catch {
      // Headless or audio-restricted browser fallback
    }
  }

  private pitchJitter(base: number): number {
    return base * (0.93 + Math.random() * 0.14);
  }

  public playPunch(comboStep: 1 | 2 | 3, weapon: boolean): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = weapon ? 'sawtooth' : comboStep === 3 ? 'triangle' : 'sine';
    const startFreq = weapon ? 240 : comboStep === 3 ? 190 : 145 + comboStep * 22;
    osc.frequency.setValueAtTime(this.pitchJitter(startFreq), now);
    osc.frequency.exponentialRampToValueAtTime(42, now + (comboStep === 3 ? 0.14 : 0.09));

    gain.gain.setValueAtTime(comboStep === 3 || weapon ? 0.24 : 0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + (comboStep === 3 ? 0.15 : 0.1));

    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.16);

    // Crisp cartoon slap transient
    this.playNoiseBurst(comboStep === 3 ? 0.09 : 0.05, comboStep === 3 ? 0.14 : 0.08, 1200);
  }

  public playSwing(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    this.playNoiseBurst(0.08, 0.06, 750);
  }

  public playDodge(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(220, now);
    osc.frequency.exponentialRampToValueAtTime(520, now + 0.12);
    gain.gain.setValueAtTime(0.11, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.15);
  }

  public playCounter(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    this.playToneSequence([523, 784, 1046], 0.055, 'triangle', 0.15);
  }

  public playSpecial(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(260, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.38);
    gain.gain.setValueAtTime(0.26, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.44);
    this.playNoiseBurst(0.24, 0.16, 650);
  }

  public playCoin(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    this.playToneSequence([this.pitchJitter(880), this.pitchJitter(1320)], 0.06, 'sine', 0.12);
  }

  public playPickup(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    this.playToneSequence([440, 660, 880], 0.06, 'triangle', 0.13);
  }

  public playHurt(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.18);
    gain.gain.setValueAtTime(0.16, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.2);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.21);
  }

  public playTelegraph(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(480, now);
    osc.frequency.linearRampToValueAtTime(720, now + 0.16);
    gain.gain.setValueAtTime(0.08, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.19);
  }

  public playKO(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    this.playToneSequence([320, 480, 640], 0.055, 'triangle', 0.14);
  }

  public playBossIntro(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    this.playToneSequence([130, 130, 175, 116], 0.14, 'sawtooth', 0.16);
  }

  public playVictory(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    this.playToneSequence([523, 659, 784, 1046], 0.11, 'triangle', 0.16);
  }

  public playDefeat(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    this.playToneSequence([349, 311, 261, 196], 0.14, 'sawtooth', 0.12);
  }

  public playBoost(): void {
    if (!this.sfxEnabled) return;
    this.unlock();
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.25);
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.3);
    osc.connect(gain);
    gain.connect(this.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.31);
  }

  public startMusic(intense = false): void {
    this.stopMusic();
    if (!this.musicEnabled) return;
    this.unlock();
    const tempoMs = intense ? 165 : 210;
    const bassLine = intense
      ? [110, 110, 130.8, 146.8, 110, 98, 130.8, 164.8]
      : [130.8, 0, 164.8, 146.8, 130.8, 0, 196, 174.6];
    this.musicStep = 0;
    this.musicInterval = window.setInterval(() => {
      if (!this.musicEnabled || !this.ctx || this.ctx.state !== 'running') return;
      const freq = bassLine[this.musicStep % bassLine.length];
      this.musicStep++;
      if (freq > 0) {
        const now = this.ctx.currentTime;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(freq, now);
        gain.gain.setValueAtTime(0.045, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start(now);
        osc.stop(now + 0.15);
      }
    }, tempoMs);
  }

  public stopMusic(): void {
    if (this.musicInterval !== null) {
      window.clearInterval(this.musicInterval);
      this.musicInterval = null;
    }
  }

  private playToneSequence(freqs: number[], stepSec: number, type: OscillatorType, volume: number): void {
    if (!this.ctx) return;
    const base = this.ctx.currentTime;
    freqs.forEach((f, idx) => {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(f, base + idx * stepSec);
      gain.gain.setValueAtTime(volume, base + idx * stepSec);
      gain.gain.exponentialRampToValueAtTime(0.001, base + (idx + 1) * stepSec + 0.03);
      osc.connect(gain);
      gain.connect(this.ctx.destination);
      osc.start(base + idx * stepSec);
      osc.stop(base + (idx + 1) * stepSec + 0.04);
    });
  }

  private playNoiseBurst(durationSec: number, volume: number, cutoffHz: number): void {
    if (!this.ctx) return;
    const sampleCount = Math.max(1, Math.floor(this.ctx.sampleRate * durationSec));
    const buffer = this.ctx.createBuffer(1, sampleCount, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoffHz;

    const gain = this.ctx.createGain();
    gain.gain.value = volume;

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ctx.destination);
    src.start();
  }

  public dispose(): void {
    this.stopMusic();
    if (this.ctx) {
      void this.ctx.close();
      this.ctx = null;
    }
  }
}
