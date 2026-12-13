import { AudioSettings } from './types';

class AamozaWebAudio {
  private ctx: AudioContext | null = null;
  private bgAudio: HTMLAudioElement | null = null;
  private settings: AudioSettings = {
    musicEnabled: true,
    musicVolume: 0.38,
    sfxEnabled: true,
    sfxVolume: 0.7,
    sfxPitch: 1.0,
    hapticsEnabled: true,
    boardMode: 'ROWS',
  };

  private ensureContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => undefined);
    }
    return this.ctx;
  }

  private ensureBgAudio(): HTMLAudioElement | null {
    if (typeof window === 'undefined' || typeof Audio === 'undefined') return null;
    if (!this.bgAudio) {
      const audio = new Audio('./game-assets/audio/aamoza_bg_playlist.ogg');
      audio.loop = true;
      audio.preload = 'none';
      audio.volume = Math.max(0, Math.min(1, this.settings.musicVolume));
      this.bgAudio = audio;
    }
    return this.bgAudio;
  }

  public updateSettings(next: AudioSettings): void {
    this.settings = next;
    if (!next.musicEnabled) {
      this.stopMusic();
    } else if (this.bgAudio) {
      this.bgAudio.volume = Math.max(0, Math.min(1, next.musicVolume));
    }
  }

  public unlockAndStartMusic(): void {
    if (!this.settings.musicEnabled) return;
    const audio = this.ensureBgAudio();
    if (!audio) return;
    audio.volume = Math.max(0, Math.min(1, this.settings.musicVolume));
    if (audio.paused) {
      void audio.play().catch(() => undefined);
    }
  }

  public stopMusic(): void {
    if (this.bgAudio && !this.bgAudio.paused) {
      this.bgAudio.pause();
    }
  }

  private playTone(freqHz: number, durationSec: number, type: OscillatorType = 'sine', gainScale = 1): void {
    if (!this.settings.sfxEnabled) return;
    const ctx = this.ensureContext();
    if (!ctx) return;

    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    const actualFreq = freqHz * (this.settings.sfxPitch ?? 1);
    osc.frequency.setValueAtTime(actualFreq, now);

    const amp = Math.max(0.01, Math.min(0.45, this.settings.sfxVolume * 0.25 * gainScale));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(amp, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.02);
  }

  public playSelect(stepIndex: number): void {
    const notes = [330, 370, 415, 466, 523, 587, 659];
    this.playTone(notes[stepIndex % notes.length], 0.09, 'sine', 0.85);
    this.vibrate(10);
  }

  public playCoinTick(): void {
    this.playTone(1318.5, 0.07, 'sine', 0.55);
    window.setTimeout(() => this.playTone(1760, 0.09, 'triangle', 0.45), 35);
  }

  public playWordFound(): void {
    this.playTone(523.25, 0.16, 'triangle', 1.0);
    window.setTimeout(() => this.playTone(659.25, 0.20, 'triangle', 1.05), 65);
    window.setTimeout(() => this.playTone(783.99, 0.26, 'sine', 1.0), 130);
    window.setTimeout(() => {
      this.playTone(1046.5, 0.34, 'sine', 0.85);
      this.playTone(523.25, 0.32, 'sine', 0.45);
    }, 195);
    this.vibrate([25, 40, 30]);
  }

  public playBonusWord(): void {
    this.playTone(587.33, 0.14, 'sine', 0.95);
    window.setTimeout(() => this.playTone(739.99, 0.18, 'triangle', 1.0), 65);
    window.setTimeout(() => this.playTone(880, 0.24, 'triangle', 0.95), 130);
    window.setTimeout(() => this.playTone(1174.66, 0.28, 'sine', 0.8), 195);
    this.vibrate([20, 30, 20]);
  }

  public playQuestComplete(): void {
    const notes = [587.33, 739.99, 880, 1174.66, 1479.98];
    notes.forEach((hz, idx) => {
      window.setTimeout(() => this.playTone(hz, 0.24, 'triangle', 0.95), idx * 65);
    });
    this.vibrate([20, 30, 40]);
  }

  public playWheelTick(speedRatio = 0.5): void {
    const clamped = Math.max(0, Math.min(1, speedRatio));
    const freq = 520 + clamped * 340;
    this.playTone(freq, 0.042, 'triangle', 0.55 + clamped * 0.2);
    this.vibrate(6);
  }

  public playWheelWin(isJackpot = false): void {
    const arpeggio = isJackpot
      ? [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98, 2093.0]
      : [523.25, 659.25, 783.99, 1046.5, 1318.5];
    arpeggio.forEach((hz, idx) => {
      window.setTimeout(() => {
        this.playTone(hz, idx === arpeggio.length - 1 ? 0.42 : 0.22, 'triangle', 1.05);
        if (idx === arpeggio.length - 1) {
          this.playTone(hz * 0.5, 0.42, 'sine', 0.65);
        }
      }, idx * 65);
    });
    this.vibrate(isJackpot ? [30, 40, 30, 60] : [25, 35, 35]);
  }

  public playHint(): void {
    this.playTone(698.46, 0.14, 'sine', 0.9);
    window.setTimeout(() => this.playTone(932.33, 0.22, 'sine', 0.8), 90);
    this.vibrate(15);
  }

  public playShuffle(): void {
    this.playTone(440, 0.07, 'triangle', 0.6);
    window.setTimeout(() => this.playTone(523.25, 0.08, 'triangle', 0.6), 55);
  }

  public playInvalid(): void {
    this.playTone(196, 0.14, 'sawtooth', 0.35);
    this.vibrate(35);
  }

  public playLevelComplete(): void {
    const fanfare = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    fanfare.forEach((hz, idx) => {
      window.setTimeout(() => {
        this.playTone(hz, 0.34, 'triangle', 1.1);
        if (idx === 0 || idx === 3 || idx === 5) {
          this.playTone(hz * 0.5, 0.42, 'sine', 0.65);
        }
      }, idx * 80);
    });
    this.vibrate([35, 50, 40, 70]);
  }

  private vibrate(pattern: number | number[]): void {
    if (!this.settings.hapticsEnabled) return;
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      try {
        navigator.vibrate(pattern);
      } catch {
        // Ignore on unsupported browsers
      }
    }
  }
}

export const soundEngine = new AamozaWebAudio();
