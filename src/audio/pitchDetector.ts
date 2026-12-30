import {
  centsBetween,
  freqToMidiFloat,
  midiToFreqEqual,
  midiToFreqJustG,
  midiToNoteName,
} from './musicTheory';
import type { PitchReading } from '../types/music';

/**
 * YIN fundamental frequency estimator tuned specifically for bowed Violin (G3 196Hz – G6 1568Hz).
 * Features:
 * - Cumulative Mean Normalized Difference (CMNDF) to prevent octave jumps from strong 2nd harmonics
 * - Parabolic interpolation for sub-cent precision
 * - RMS noise gate & confidence threshold
 * - Rolling vibrato rate (Hz) & width (cents) estimator
 */
export class ViolinPitchDetector {
  private readonly yinThreshold = 0.13;
  private readonly minFreq = 165; // slightly below open G3 (196 Hz)
  private readonly maxFreq = 1850; // headroom above G6 (1568 Hz)
  private readonly diffBuffer = new Float32Array(2048);
  private readonly cmndfBuffer = new Float32Array(2048);

  private smoothedFreq = 0;
  private recentFreqs: number[] = [];
  private centsHistory: Array<{ t: number; c: number }> = [];
  private lastMidi = -1;

  public reset() {
    this.smoothedFreq = 0;
    this.recentFreqs = [];
    this.centsHistory = [];
    this.lastMidi = -1;
  }

  public computeRms(buffer: Float32Array): number {
    let sum = 0;
    for (let i = 0; i < buffer.length; i++) {
      const v = buffer[i];
      sum += v * v;
    }
    return Math.sqrt(sum / buffer.length);
  }

  public detect(
    buffer: Float32Array,
    sampleRate: number,
    options: { a4?: number; rmsGate?: number } = {}
  ): PitchReading | null {
    const a4 = options.a4 ?? 440;
    const rmsGate = options.rmsGate ?? 0.012;

    const rms = this.computeRms(buffer);
    if (rms < rmsGate) {
      this.smoothedFreq = 0;
      this.recentFreqs = [];
      return null;
    }

    const halfSize = Math.min(Math.floor(buffer.length / 2), 1024);
    const tauMin = Math.max(2, Math.floor(sampleRate / this.maxFreq));
    const tauMax = Math.min(halfSize - 1, Math.floor(sampleRate / this.minFreq));

    if (tauMax <= tauMin) return null;

    // 1. Difference function d(tau)
    const diff = this.diffBuffer;
    const cmndf = this.cmndfBuffer;
    diff[0] = 0;
    cmndf[0] = 1;

    let runningSum = 0;
    for (let tau = 1; tau <= tauMax; tau++) {
      let sum = 0;
      for (let i = 0; i < halfSize; i++) {
        const delta = buffer[i] - buffer[i + tau];
        sum += delta * delta;
      }
      diff[tau] = sum;
      runningSum += sum;
      cmndf[tau] = runningSum > 0 ? (sum * tau) / runningSum : 1;
    }

    // 2. Absolute threshold search (first local minimum below yinThreshold)
    let tauEstimate = -1;
    let bestTau = tauMin;
    let bestVal = 10;

    for (let tau = tauMin; tau <= tauMax; tau++) {
      const val = cmndf[tau];
      if (val < bestVal) {
        bestVal = val;
        bestTau = tau;
      }
      if (val < this.yinThreshold) {
        while (tau + 1 <= tauMax && cmndf[tau + 1] < cmndf[tau]) {
          tau++;
        }
        tauEstimate = tau;
        break;
      }
    }

    // Fallback to global minimum if strong enough periodicity
    if (tauEstimate === -1) {
      if (bestVal < 0.24) {
        tauEstimate = bestTau;
      } else {
        return null;
      }
    }

    const confidence = Math.max(0, Math.min(1, 1 - cmndf[tauEstimate]));
    if (confidence < 0.72) return null;

    // 3. Parabolic interpolation around tauEstimate
    let betterTau = tauEstimate;
    if (tauEstimate > tauMin && tauEstimate < tauMax) {
      const s0 = cmndf[tauEstimate - 1];
      const s1 = cmndf[tauEstimate];
      const s2 = cmndf[tauEstimate + 1];
      const denom = 2 * (2 * s1 - s2 - s0);
      if (Math.abs(denom) > 1e-6) {
        betterTau = tauEstimate + (s2 - s0) / denom;
      }
    }

    const rawFreq = sampleRate / betterTau;
    if (!Number.isFinite(rawFreq) || rawFreq < this.minFreq || rawFreq > this.maxFreq) {
      return null;
    }

    // 4. Short median filter (3 samples) to kill single-frame glitches/gliss transients
    this.recentFreqs.push(rawFreq);
    if (this.recentFreqs.length > 3) this.recentFreqs.shift();
    const sorted = [...this.recentFreqs].sort((a, b) => a - b);
    const medianFreq = sorted[Math.floor(sorted.length / 2)];

    // Gentle exponential smoothing; reset quickly if player changed note
    if (this.smoothedFreq === 0) {
      this.smoothedFreq = medianFreq;
    } else {
      const jumpCents = Math.abs(centsBetween(medianFreq, this.smoothedFreq));
      const alpha = jumpCents > 45 ? 0.82 : 0.36;
      this.smoothedFreq = this.smoothedFreq * (1 - alpha) + medianFreq * alpha;
    }

    const freq = this.smoothedFreq;
    const midiFloat = freqToMidiFloat(freq, a4);
    const midi = Math.round(midiFloat);
    const noteName = midiToNoteName(midi);
    const match = /^([A-G]#?)(-?\d)$/.exec(noteName);
    const noteLetter = match ? match[1] : noteName;
    const octave = match ? parseInt(match[2], 10) : 4;

    const targetFreqEqual = midiToFreqEqual(midi, a4);
    const targetFreqJust = midiToFreqJustG(midi, a4);
    const centsEqual = centsBetween(freq, targetFreqEqual);
    const centsJust = centsBetween(freq, targetFreqJust);

    const now = performance.now();
    if (midi !== this.lastMidi) {
      this.centsHistory = [];
      this.lastMidi = midi;
    }
    this.centsHistory.push({ t: now, c: centsEqual });
    // Keep last 1.25s for vibrato analysis
    while (this.centsHistory.length > 0 && now - this.centsHistory[0].t > 1250) {
      this.centsHistory.shift();
    }

    const vib = this.estimateVibrato();

    return {
      frequency: freq,
      confidence,
      rms,
      midi,
      noteName,
      noteLetter,
      octave,
      centsEqual,
      centsJust,
      targetFreqEqual,
      targetFreqJust,
      timestamp: now,
      vibratoHz: vib?.hz,
      vibratoWidthCents: vib?.widthCents,
    };
  }

  private estimateVibrato(): { hz: number; widthCents: number } | undefined {
    const data = this.centsHistory;
    if (data.length < 24) return undefined;
    const spanMs = data[data.length - 1].t - data[0].t;
    if (spanMs < 550) return undefined;

    let mean = 0;
    for (let i = 0; i < data.length; i++) mean += data[i].c;
    mean /= data.length;

    let minC = Infinity;
    let maxC = -Infinity;
    let zeroCrossings = 0;
    let prevSign = 0;

    for (let i = 0; i < data.length; i++) {
      const v = data[i].c - mean;
      if (v < minC) minC = v;
      if (v > maxC) maxC = v;
      const sign = v > 2.5 ? 1 : v < -2.5 ? -1 : prevSign;
      if (prevSign !== 0 && sign !== prevSign) {
        zeroCrossings++;
      }
      prevSign = sign;
    }

    const widthCents = maxC - minC;
    if (widthCents < 12 || widthCents > 110 || zeroCrossings < 3) return undefined;

    const hz = zeroCrossings / 2 / (spanMs / 1000);
    if (hz < 1.2 || hz > 9.5) return undefined;

    return { hz, widthCents };
  }
}
