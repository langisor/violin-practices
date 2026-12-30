// Music Theory & Pitch Math utilities tailored for Violin (G3 - G6)

export const NOTE_NAMES = ['C', 'C#', 'D', 'Eb', 'E', 'F', 'F#', 'G', 'Ab', 'A', 'Bb', 'B'] as const;

const SEMITONE_MAP: Record<string, number> = {
  C: 0, 'C#': 1, Db: 1,
  D: 2, 'D#': 3, Eb: 3,
  E: 4,
  F: 5, 'F#': 6, Gb: 6,
  G: 7, 'G#': 8, Ab: 8,
  A: 9, 'A#': 10, Bb: 10,
  B: 11,
};

// Just Intonation ratios relative to G (G Major scale + chromatic neighbors)
// Classic resonant violin tuning: pure 5th D (3/2), pure major 3rd B (5/4),
// pure 4th C (4/3), pure major 6th E (5/3), pure leading tone F# (15/8)
const JUST_RATIOS_FROM_G: Record<number, number> = {
  0: 1 / 1,     // G
  1: 16 / 15,   // G#/Ab
  2: 9 / 8,     // A (major whole tone)
  3: 6 / 5,     // Bb
  4: 5 / 4,     // B (pure major 3rd)
  5: 4 / 3,     // C (pure 4th)
  6: 45 / 32,   // C#
  7: 3 / 2,     // D (pure 5th)
  8: 8 / 5,     // Eb
  9: 5 / 3,     // E (pure major 6th)
  10: 16 / 9,   // F
  11: 15 / 8,   // F# (pure major 7th)
};

// Friendly enharmonic display preferring G Major sharp spelling
const G_MAJOR_NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function pitchToMidi(pitch: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(pitch.trim());
  if (!m) return 67; // default G4
  const letter = m[1] + (m[2] || '');
  const oct = parseInt(m[3], 10);
  const semitone = SEMITONE_MAP[letter] ?? 7;
  return (oct + 1) * 12 + semitone;
}

export function midiToNoteName(midi: number): string {
  const rounded = Math.round(midi);
  const semitone = ((rounded % 12) + 12) % 12;
  const octave = Math.floor(rounded / 12) - 1;
  return `${G_MAJOR_NOTE_NAMES[semitone]}${octave}`;
}

export function midiToFreqEqual(midi: number, a4 = 440): number {
  return a4 * Math.pow(2, (midi - 69) / 12);
}

export function midiToFreqJustG(midi: number, a4 = 440): number {
  // Anchor open G3 based on resonant pure-fifth tuning downward from A4?
  // For practical violin ensemble reference, keep G3 at standard equal-tempered or pure-fifth below D4 (293.33 Hz)
  // Using pure fifths from A4: D4 = A4 * 2/3, G3 = D4 * 2/3 = A4 * 4/9 (~195.56 Hz at A4=440)
  // Most violinists tune D4 slightly lower (or equal G3). Let's anchor G3 = equal G3 (196.0 Hz)
  // and build G major pure intervals cleanly above G3 so open G3 matches equal tuner reference!
  const g3Freq = midiToFreqEqual(55, a4); // 55 = G3
  const diffFromG3 = Math.round(midi) - 55;
  const octaves = Math.floor(diffFromG3 / 12);
  const degree = ((diffFromG3 % 12) + 12) % 12;
  const ratio = JUST_RATIOS_FROM_G[degree] ?? 1;
  return g3Freq * Math.pow(2, octaves) * ratio;
}

export function freqToMidiFloat(freq: number, a4 = 440): number {
  return 69 + 12 * Math.log2(freq / a4);
}

export function centsBetween(freq: number, targetFreq: number): number {
  if (freq <= 0 || targetFreq <= 0) return 0;
  return 1200 * Math.log2(freq / targetFreq);
}

export function pitchToFreq(pitch: string, temperament: 'equal' | 'just' = 'equal', a4 = 440): number {
  const midi = pitchToMidi(pitch);
  return temperament === 'just' ? midiToFreqJustG(midi, a4) : midiToFreqEqual(midi, a4);
}

// G-major diatonic scale degrees (semitones from C): G(7), A(9), B(11), C(0), D(2), E(4), F#(6)
const G_MAJOR_UPPER_SEMITONE_STEP: Record<number, number> = {
  7: 2,  // G -> A
  9: 2,  // A -> B
  11: 1, // B -> C
  0: 2,  // C -> D
  2: 2,  // D -> E
  4: 2,  // E -> F#
  6: 1,  // F# -> G
};

export function getGMajorTrillUpperPitch(pitch: string): string {
  const midi = pitchToMidi(pitch);
  const semitone = ((midi % 12) + 12) % 12;
  const step = G_MAJOR_UPPER_SEMITONE_STEP[semitone] ?? 2;
  return midiToNoteName(midi + step);
}

export const TUNINGS = {
  standard: { label: 'Standard G D A E', pitches: ['G3', 'D4', 'A4', 'E5'] },
  arabic: { label: 'Arabic G D G D', pitches: ['G3', 'D4', 'G4', 'D5'] },
} as const;

export type TuningId = keyof typeof TUNINGS;

export function getOpenStrings(tuning: TuningId = 'standard') {
  const pitches: readonly string[] = (TUNINGS[tuning] ?? TUNINGS.standard).pitches;
  return pitches.map((pitch, stringIndex) => ({
    pitch,
    label: `${pitch[0]} String`,
    midi: pitchToMidi(pitch),
    stringIndex,
  }));
}

export interface FingerboardPosition {
  stringIndex: number; // 0=G, 1=D, 2=A, 3=E
  stringName: string;
  semitonesFromOpen: number;
  fingerLabel: string;
  positionLabel: string;
}

// Compute natural violin fingerboard placement for a given MIDI note, optional string/position hint
export function resolveFingerboardPosition(
  pitch: string,
  fingerHint?: string,
  posHint?: string,
  strHint?: string,
  tuning: TuningId = 'standard'
): FingerboardPosition {
  const midi = pitchToMidi(pitch);
  const open = getOpenStrings(tuning);
  const openMidis = open.map((o) => o.midi);
  const names = open.map((o) => o.pitch[0]);

  // Exercise hints are written for standard tuning. On retuned strings (upper two)
  // the printed finger, position and A/E string hints no longer apply.
  if (tuning !== 'standard') {
    const h = strHint?.toLowerCase();
    const lowerHint = h && (h.includes('sul g') || /^[gd]( |$)/.test(h)) ? (h.includes('g') ? 0 : 1) : -1;
    let idx = lowerHint;
    if (idx < 0 || midi < openMidis[idx]) {
      idx = 0;
      openMidis.forEach((o, i) => { if (midi >= o) idx = i; });
    }
    const semi = Math.max(0, midi - openMidis[idx]);
    const keepHints = idx === lowerHint;
    return {
      stringIndex: idx,
      stringName: names[idx],
      semitonesFromOpen: semi,
      fingerLabel: (keepHints && fingerHint) || estimateFinger(semi),
      positionLabel: (keepHints && posHint) || (semi <= 7 ? 'I' : semi <= 11 ? 'III' : 'VI'),
    };
  }

  let stringIndex = 0;

  if (strHint) {
    const lower = strHint.toLowerCase();
    if (lower.includes('sul g') || lower === 'g' || lower.startsWith('g ')) stringIndex = 0;
    else if (lower === 'd' || lower.startsWith('d ')) stringIndex = 1;
    else if (lower === 'a' || lower.startsWith('a ')) stringIndex = 2;
    else if (lower === 'e' || lower.startsWith('e ')) stringIndex = 3;
    else {
      // fallback
      stringIndex = chooseDefaultString(midi, posHint);
    }
  } else {
    stringIndex = chooseDefaultString(midi, posHint);
  }

  // Ensure valid non-negative semitone distance
  while (stringIndex > 0 && midi < openMidis[stringIndex]) {
    stringIndex--;
  }

  const semitonesFromOpen = Math.max(0, midi - openMidis[stringIndex]);

  const estimatedFinger = fingerHint || estimateFinger(semitonesFromOpen);

  return {
    stringIndex,
    stringName: names[stringIndex],
    semitonesFromOpen,
    fingerLabel: estimatedFinger,
    positionLabel: posHint || (semitonesFromOpen <= 7 ? 'I' : semitonesFromOpen <= 11 ? 'III' : 'VI'),
  };
}

function estimateFinger(semi: number): string {
  return semi === 0 ? '0' : semi <= 2 ? '1' : semi <= 4 ? '2' : semi === 5 ? '3' : '4';
}

function chooseDefaultString(midi: number, posHint?: string): number {
  if (posHint === 'IV' && midi <= 67) return 0; // sul G
  if (posHint === 'III' && midi >= 71 && midi <= 81) return midi >= 78 ? 3 : 2;
  if (posHint === 'VI') return 3;
  if (midi < 62) return 0; // G3..C#4 -> G
  if (midi < 69) return 1; // D4..G#4 -> D
  if (midi < 76) return 2; // A4..D#5 -> A
  return 3; // E5+ -> E
}

export function formatCents(cents: number): string {
  const rounded = Math.round(cents);
  if (rounded === 0) return '0¢';
  return `${rounded > 0 ? '+' : ''}${rounded}¢`;
}

export function classifyCents(
  cents: number,
  tolerance = 12
): { status: 'in-tune' | 'close' | 'off'; label: string } {
  const abs = Math.abs(cents);
  if (abs <= tolerance) {
    return { status: 'in-tune', label: 'In Tune' };
  }
  if (abs <= tolerance * 2.1) {
    return { status: 'close', label: cents < 0 ? 'Slightly Flat' : 'Slightly Sharp' };
  }
  return { status: 'off', label: cents < 0 ? 'Flat' : 'Sharp' };
}
