class SoundEngine {
  private ctx: AudioContext | null = null;
  private bgmTimer: number | null = null;
  private bgmStep = 0;
  public bgmEnabled = true;
  public sfxEnabled = true;

  private ensureCtx(): AudioContext | null {
    if (typeof window === "undefined") return null;
    if (!this.ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    this.ensureCtx();
    if (this.bgmEnabled && this.bgmTimer === null) {
      this.startBgm();
    }
  }

  public setBgm(on: boolean) {
    this.bgmEnabled = on;
    if (on) {
      this.startBgm();
    } else {
      this.stopBgm();
    }
  }

  public setSfx(on: boolean) {
    this.sfxEnabled = on;
  }

  private playTone(freq: number, dur: number, type: OscillatorType = "triangle", vol = 0.08, delay = 0, slideTo?: number) {
    try {
      this.playToneUnsafe(freq, dur, type, vol, delay, slideTo);
    } catch {
      // Audio is optional; an audio error must never interrupt the game.
    }
  }

  private playToneUnsafe(freq: number, dur: number, type: OscillatorType = "triangle", vol = 0.08, delay = 0, slideTo?: number) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + dur);
    }
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(vol, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
  }

  public startBgm() {
    if (!this.bgmEnabled || this.bgmTimer !== null) return;
    // Playful pentatonic fantasy marimba loop
    const melody = [523.25, 659.25, 783.99, 659.25, 880.0, 783.99, 659.25, 587.33, 523.25, 587.33, 659.25, 783.99, 659.25, 587.33, 523.25, 392.0];
    const bass = [261.63, 196.0, 220.0, 174.61];
    this.bgmTimer = window.setInterval(() => {
      if (!this.bgmEnabled || !this.ctx || this.ctx.state !== "running") return;
      const note = melody[this.bgmStep % melody.length];
      this.playTone(note, 0.22, "sine", 0.028);
      if (this.bgmStep % 4 === 0) {
        const b = bass[(this.bgmStep / 4) % bass.length];
        this.playTone(b, 0.45, "triangle", 0.024);
      }
      this.bgmStep++;
    }, 320);
  }

  public stopBgm() {
    if (this.bgmTimer !== null) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }

  public play(sfx: "click" | "card" | "hit" | "crit" | "shield" | "heal" | "buff" | "debuff" | "egg" | "win" | "lose") {
    if (!this.sfxEnabled) return;
    switch (sfx) {
      case "click":
        this.playTone(620, 0.06, "sine", 0.07, 0, 760);
        break;
      case "card":
        this.playTone(480, 0.08, "triangle", 0.09, 0, 820);
        break;
      case "hit":
        this.playTone(190, 0.14, "sawtooth", 0.11, 0, 70);
        this.playTone(320, 0.08, "square", 0.06, 0.02, 110);
        break;
      case "crit":
        this.playTone(260, 0.18, "sawtooth", 0.14, 0, 90);
        this.playTone(880, 0.16, "triangle", 0.1, 0.04, 1320);
        break;
      case "shield":
        this.playTone(440, 0.15, "sine", 0.09, 0, 660);
        this.playTone(660, 0.18, "triangle", 0.07, 0.06, 880);
        break;
      case "heal":
        this.playTone(523, 0.12, "sine", 0.08, 0);
        this.playTone(659, 0.12, "sine", 0.08, 0.08);
        this.playTone(784, 0.18, "sine", 0.08, 0.16);
        break;
      case "buff":
        this.playTone(587, 0.1, "triangle", 0.08, 0, 880);
        break;
      case "debuff":
        this.playTone(380, 0.14, "sawtooth", 0.07, 0, 180);
        break;
      case "egg":
        this.playTone(440, 0.09, "triangle", 0.09, 0);
        this.playTone(554, 0.09, "triangle", 0.09, 0.1);
        this.playTone(659, 0.12, "triangle", 0.1, 0.2);
        this.playTone(880, 0.28, "sine", 0.12, 0.32);
        break;
      case "win":
        [523.25, 659.25, 783.99, 1046.5].forEach((n, i) =>
          this.playTone(n, 0.24, "triangle", 0.1, i * 0.11)
        );
        break;
      case "lose":
        [392.0, 349.23, 311.13, 261.63].forEach((n, i) =>
          this.playTone(n, 0.26, "sine", 0.09, i * 0.13)
        );
        break;
    }
  }
}

export const sound = new SoundEngine();
