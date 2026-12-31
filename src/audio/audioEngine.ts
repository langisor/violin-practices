import * as Tone from 'tone';
import { pitchToFreq } from './musicTheory';
import type { Temperament } from '../types/music';

/**
 * Tone.js-powered conservatory audio engine for Violin Practices Studio:
 * - Bowed-violin PolySynth routed through spruce-body Filter, EQ3, Vibrato, and Chamber Reverb
 * - Dedicated zero-collision percussion/clave voices for razor-tight metronome & 4-beat count-in
 * - Three-harmonic sympathetic open-string Drone (G3, D4, A4, E5) with click-free pitch ramping
 * - Master Limiter to prevent clipping when combining drone + metronome + play-along
 */
export class ViolinAudioEngine {
  private initialized = false;

  // Master output & ambience bus
  private limiter: Tone.Limiter | null = null;
  private reverb: Tone.Reverb | null = null;
  private violinFilter: Tone.Filter | null = null;
  private violinEq: Tone.EQ3 | null = null;
  private violinVibrato: Tone.Vibrato | null = null;

  // Violin voices
  private violinSynth: Tone.PolySynth<Tone.Synth> | null = null;
  private violinVibSynth: Tone.PolySynth<Tone.Synth> | null = null;

  // Dedicated metronome voices (zero voice-stealing even at 144 BPM 16ths)
  private accentSynth: Tone.MembraneSynth | null = null;
  private beatSynth: Tone.Synth | null = null;
  private subSynth: Tone.Synth | null = null;
  private countInAccentSynth: Tone.Synth | null = null;
  private countInSynth: Tone.Synth | null = null;

  // Continuous sympathetic drone voices
  private droneGain: Tone.Gain | null = null;
  private droneFilter: Tone.Filter | null = null;
  private droneOscSaw: Tone.Oscillator | null = null;
  private droneOscTri: Tone.Oscillator | null = null;
  private droneOscOct: Tone.Oscillator | null = null;
  private activeDronePitch: string | null = null;
  private reverbWet = 0.16;

  private ensureGraph() {
    if (this.initialized) return;

    this.limiter = new Tone.Limiter(-2).toDestination();

    // Subtle chamber room reverb for violin & drone (metronome bypasses reverb for crispness)
    this.reverb = new Tone.Reverb({
      decay: 1.45,
      preDelay: 0.018,
      wet: this.reverbWet,
    }).connect(this.limiter);

    // Violin spruce-top body formant chain
    this.violinEq = new Tone.EQ3({
      low: 1.2,
      mid: 1.0,
      high: -2.2,
    }).connect(this.reverb);

    this.violinFilter = new Tone.Filter({
      type: 'lowpass',
      frequency: 2450,
      rolloff: -12,
      Q: 1.0,
    }).connect(this.violinEq);

    this.violinVibrato = new Tone.Vibrato({
      frequency: 5.3,
      depth: 0.11,
      type: 'sine',
    }).connect(this.violinFilter);

    // Expressive bowed-string synth (straight bow)
    this.violinSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: 'fatsawtooth',
        count: 2,
        spread: 6,
      },
      envelope: {
        attack: 0.055,
        decay: 0.12,
        sustain: 0.82,
        release: 0.14,
      },
      volume: -10,
    }).connect(this.violinFilter);

    // Expressive bowed-string synth (measured vibrato for Ex. V2)
    this.violinVibSynth = new Tone.PolySynth(Tone.Synth, {
      oscillator: {
        type: 'fatsawtooth',
        count: 2,
        spread: 7,
      },
      envelope: {
        attack: 0.07,
        decay: 0.12,
        sustain: 0.85,
        release: 0.18,
      },
      volume: -10,
    }).connect(this.violinVibrato);

    // Metronome voices (direct to limiter — tight transient timing, zero reverb wash)
    this.accentSynth = new Tone.MembraneSynth({
      pitchDecay: 0.018,
      octaves: 2.2,
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.001,
        decay: 0.065,
        sustain: 0,
        release: 0.02,
      },
      volume: -4,
    }).connect(this.limiter);

    this.beatSynth = new Tone.Synth({
      oscillator: { type: 'triangle' },
      envelope: {
        attack: 0.001,
        decay: 0.045,
        sustain: 0,
        release: 0.015,
      },
      volume: -7,
    }).connect(this.limiter);

    this.subSynth = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: {
        attack: 0.001,
        decay: 0.024,
        sustain: 0,
        release: 0.01,
      },
      volume: -15,
    }).connect(this.limiter);

    // Crisp clave-like count-in voices so the 4-beat prep stands out unmistakably
    this.countInAccentSynth = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: {
        attack: 0.001,
        decay: 0.065,
        sustain: 0,
        release: 0.02,
      },
      volume: -5,
    }).connect(this.limiter);

    this.countInSynth = new Tone.Synth({
      oscillator: { type: 'sine' },
      envelope: {
        attack: 0.001,
        decay: 0.052,
        sustain: 0,
        release: 0.018,
      },
      volume: -8,
    }).connect(this.limiter);

    // Sympathetic open-string drone bus
    this.droneGain = new Tone.Gain(0).connect(this.reverb);
    this.droneFilter = new Tone.Filter({
      type: 'lowpass',
      frequency: 1450,
      Q: 0.85,
    }).connect(this.droneGain);

    this.initialized = true;
  }

  public async start(): Promise<void> {
    await Tone.start();
    this.ensureGraph();
  }

  public ensureContext(): AudioContext {
    this.ensureGraph();
    if (Tone.getContext().state === 'suspended') {
      void Tone.start();
    }
    return Tone.getContext().rawContext as AudioContext;
  }

  public getCurrentTime(): number {
    this.ensureGraph();
    return Tone.now();
  }

  public getSampleRate(): number {
    return Tone.getContext().sampleRate;
  }

  public setReverbWet(wet: number) {
    this.reverbWet = Math.max(0, Math.min(0.5, wet));
    if (this.reverb) {
      this.reverb.wet.rampTo(this.reverbWet, 0.08);
    }
  }

  /**
   * Schedule a razor-sharp Tone.js metronome click on the shared Web Audio clock.
   */
  public scheduleClick(
    time: number,
    level: 'accent' | 'beat' | 'sub' | 'countin' | 'countin-accent',
    volume = 0.75
  ) {
    this.ensureGraph();
    if (volume <= 0.001) return;
    const safeTime = Math.max(Tone.now() + 0.001, time);
    const vel = Math.max(0.05, Math.min(1, volume));

    try {
      switch (level) {
        case 'accent':
          this.accentSynth?.triggerAttackRelease('C5', 0.05, safeTime, vel * 0.9);
          break;
        case 'countin-accent':
          this.countInAccentSynth?.triggerAttackRelease('E6', 0.05, safeTime, vel);
          break;
        case 'countin':
          this.countInSynth?.triggerAttackRelease('B5', 0.045, safeTime, vel * 0.85);
          break;
        case 'beat':
          this.beatSynth?.triggerAttackRelease('G5', 0.038, safeTime, vel * 0.85);
          break;
        case 'sub':
          this.subSynth?.triggerAttackRelease('D6', 0.02, safeTime, vel * 0.7);
          break;
      }
    } catch {
      // Ignore rare overlapping schedule exceptions when tempo jumps rapidly
    }
  }

  /**
   * Schedule an expressive bowed-string note using Tone.PolySynth.
   */
  public scheduleViolinNote(
    pitch: string,
    startTime: number,
    durationSec: number,
    options: {
      a4?: number;
      temperament?: Temperament;
      volume?: number;
      vibrato?: boolean;
      accent?: boolean;
    } = {}
  ) {
    this.ensureGraph();
    const a4 = options.a4 ?? 440;
    const temperament = options.temperament ?? 'equal';
    const freq = pitchToFreq(pitch, temperament, a4);
    const safeTime = Math.max(Tone.now() + 0.002, startTime);
    const safeDur = Math.max(0.07, durationSec);
    const vel = Math.max(0.1, Math.min(1, (options.volume ?? 0.55) * (options.accent ? 1.28 : 1)));

    const synth = options.vibrato && safeDur > 0.3 ? this.violinVibSynth : this.violinSynth;
    try {
      synth?.triggerAttackRelease(freq, safeDur, safeTime, vel);
    } catch {
      // Ignore scheduling hiccups on sudden tempo shifts
    }
  }

  /**
   * Schedule a rapid alternating bowed-string trill between principal and upper neighbor pitch.
   */
  public scheduleTrill(
    pitch: string,
    upperPitch: string,
    startTime: number,
    durationSec: number,
    options: {
      a4?: number;
      temperament?: Temperament;
      volume?: number;
      rateHz?: number;
    } = {}
  ) {
    this.ensureGraph();
    const rateHz = options.rateHz ?? 8; // 8 notes/sec crisp Kreutzer trill
    const noteDur = Math.max(0.065, 1 / rateHz);
    const steps = Math.max(2, Math.floor(durationSec / noteDur));
    const a4 = options.a4 ?? 440;
    const temperament = options.temperament ?? 'equal';
    const baseVol = options.volume ?? 0.58;

    for (let i = 0; i < steps; i++) {
      const t = startTime + i * noteDur;
      const p = i % 2 === 0 ? pitch : upperPitch;
      this.scheduleViolinNote(p, t, noteDur * 0.96, {
        a4,
        temperament,
        volume: baseVol * (i % 2 === 0 ? 1 : 0.88),
        vibrato: false,
      });
    }
  }

  public playNotePreview(pitch: string, temperament: Temperament = 'equal', a4 = 440) {
    void this.start().then(() => {
      const t = Tone.now() + 0.015;
      this.scheduleViolinNote(pitch, t, 0.78, {
        a4,
        temperament,
        volume: 0.65,
        vibrato: false,
      });
    });
  }

  public startDrone(pitch: string, temperament: Temperament = 'equal', a4 = 440, volume = 0.14) {
    this.ensureGraph();
    if (Tone.getContext().state === 'suspended') {
      void Tone.start();
    }

    const freq = pitchToFreq(pitch, temperament, a4);

    if (this.activeDronePitch && this.droneOscSaw && this.droneOscTri && this.droneOscOct) {
      this.updateDroneParams(pitch, temperament, a4, volume);
      return;
    }

    this.stopDroneImmediate();
    if (!this.droneFilter || !this.droneGain) return;

    this.droneFilter.frequency.value = Math.min(1900, Math.max(680, freq * 3.6));

    // Fundamental sawtooth (subtle woody edge), primary triangle, warm octave shimmer
    this.droneOscSaw = new Tone.Oscillator({ type: 'sawtooth', frequency: freq, volume: -15 }).connect(this.droneFilter);
    this.droneOscTri = new Tone.Oscillator({ type: 'triangle', frequency: freq, volume: -4 }).connect(this.droneFilter);
    this.droneOscOct = new Tone.Oscillator({ type: 'sine', frequency: freq * 2, volume: -16 }).connect(this.droneFilter);

    const now = Tone.now();
    this.droneOscSaw.start(now);
    this.droneOscTri.start(now);
    this.droneOscOct.start(now);

    this.droneGain.gain.cancelScheduledValues(now);
    this.droneGain.gain.setValueAtTime(Math.max(0.0001, this.droneGain.gain.value), now);
    this.droneGain.gain.rampTo(Math.max(0.01, volume), 0.24, now);

    this.activeDronePitch = pitch;
  }

  public updateDroneParams(pitch: string, temperament: Temperament, a4: number, volume = 0.14) {
    if (!this.droneOscSaw || !this.droneOscTri || !this.droneOscOct || !this.droneGain || !this.droneFilter) {
      return;
    }
    const freq = pitchToFreq(pitch, temperament, a4);
    const now = Tone.now();
    this.droneOscSaw.frequency.rampTo(freq, 0.06, now);
    this.droneOscTri.frequency.rampTo(freq, 0.06, now);
    this.droneOscOct.frequency.rampTo(freq * 2, 0.06, now);
    this.droneFilter.frequency.rampTo(Math.min(1900, Math.max(680, freq * 3.6)), 0.08, now);
    this.droneGain.gain.rampTo(Math.max(0.01, volume), 0.1, now);
    this.activeDronePitch = pitch;
  }

  private stopDroneImmediate() {
    try {
      this.droneOscSaw?.stop().dispose();
      this.droneOscTri?.stop().dispose();
      this.droneOscOct?.stop().dispose();
    } catch {
      // ignore disposal race
    }
    this.droneOscSaw = null;
    this.droneOscTri = null;
    this.droneOscOct = null;
    this.activeDronePitch = null;
  }

  public stopDrone() {
    if (!this.activeDronePitch || !this.droneGain) return;
    const now = Tone.now();
    try {
      this.droneGain.gain.cancelScheduledValues(now);
      this.droneGain.gain.rampTo(0, 0.16, now);
    } catch {
      // ignore
    }
    const saw = this.droneOscSaw;
    const tri = this.droneOscTri;
    const oct = this.droneOscOct;
    this.droneOscSaw = null;
    this.droneOscTri = null;
    this.droneOscOct = null;
    this.activeDronePitch = null;

    window.setTimeout(() => {
      try {
        saw?.stop().dispose();
        tri?.stop().dispose();
        oct?.stop().dispose();
      } catch {
        // ignore
      }
    }, 220);
  }

  public dispose() {
    this.stopDroneImmediate();
    try {
      this.violinSynth?.dispose();
      this.violinVibSynth?.dispose();
      this.violinVibrato?.dispose();
      this.violinFilter?.dispose();
      this.violinEq?.dispose();
      this.accentSynth?.dispose();
      this.beatSynth?.dispose();
      this.subSynth?.dispose();
      this.countInAccentSynth?.dispose();
      this.countInSynth?.dispose();
      this.droneFilter?.dispose();
      this.droneGain?.dispose();
      this.reverb?.dispose();
      this.limiter?.dispose();
    } catch {
      // ignore
    }
    this.initialized = false;
  }
}

export const audioEngine = new ViolinAudioEngine();
