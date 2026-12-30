import {
  isBeamGroup,
  type CompiledNoteEvent,
  type ExerciseCategory,
  type ExerciseDefinition,
  type ScoreNote,
  type TrackerColumn,
} from '../types/music';
import { midiToFreqEqual, midiToFreqJustG, pitchToMidi } from '../audio/musicTheory';

export const CATEGORY_META: Array<{ id: ExerciseCategory; label: string; page: string }> = [
  { id: 'staircase', label: 'Subdivision Staircase', page: 'Page 1' },
  { id: 'beginner', label: 'Beginner Foundations', page: 'Page 2' },
  { id: 'range', label: 'Broken 3rds & Range', page: 'Page 3' },
  { id: 'shifting', label: 'Intermediate Shifting', page: 'Page 4' },
  { id: 'rhythm', label: 'Rhythmic Variations', page: 'Page 5' },
  { id: 'slurs', label: 'Extended Bow Slurs', page: 'Page 6' },
  { id: 'mastery', label: 'Tone, Vibrato & Mastery', page: 'Page 7' },
];

export const TRACKER_BPMS = [44, 50, 56, 60, 64, 68, 72, 76, 80, 84, 88, 92, 96, 100, 108, 120] as const;

export const TRACKER_COLUMNS: Array<{ key: TrackerColumn; label: string; fullTitle: string }> = [
  { key: 'subdivision', label: '♩–♬', fullTitle: 'Subdivision Staircase (1A–1D)' },
  { key: 'beginner', label: 'B1–5', fullTitle: 'Beginner Foundations (B1–B5)' },
  { key: 'intermediate', label: 'I1–2', fullTitle: 'Intermediate Shifting (I1–I2, 3B)' },
  { key: 'rhythmSlurs', label: '4D/E', fullTitle: 'Rhythms & Slurs (4A–4E)' },
  { key: 'toneVib', label: 'V1–2', fullTitle: 'Long Tones & Vibrato (V1–V2)' },
  { key: 'trillsDetache', label: 'V3–4', fullTitle: 'Trills & Détaché (V3–V4)' },
  { key: 'orchestra', label: 'V5', fullTitle: 'Orchestra Entrances (V5)' },
];

export const EXAM_BENCHMARKS = [
  { standard: 'Suzuki Book 1–3', application: 'Quarter-note scales', targetBpm: '60 – 72 BPM', suggestedExerciseId: 'ex1a', suggestedBpm: 66 },
  { standard: 'Intermediate (Suz. 4–6 / Kreutzer)', application: 'Galamian accel. → 16ths', targetBpm: '60 – 80 BPM', suggestedExerciseId: 'ex1d', suggestedBpm: 72 },
  { standard: 'Advanced (Flesch / Concert)', application: 'Galamian accel. → 16ths', targetBpm: '80 – 108 BPM', suggestedExerciseId: 'ex2', suggestedBpm: 88 },
  { standard: 'Professional Audition', application: '3-oct scales in 16ths', targetBpm: '108 – 144 BPM', suggestedExerciseId: 'ex3a', suggestedBpm: 108 },
  { standard: 'ABRSM Grade 1 / Grade 3', application: 'Eighth notes (2/beat)', targetBpm: '60–80 / 80–100', suggestedExerciseId: 'ex1b', suggestedBpm: 80 },
  { standard: 'ABRSM Grade 5 / Grade 8', application: '8ths / 16ths (4/beat)', targetBpm: '100–120 / 120+', suggestedExerciseId: 'ex1d', suggestedBpm: 108 },
  { standard: 'RCM Level 1–2 / Level 5–6', application: '8ths / 16ths', targetBpm: '60–72 / 88–108', suggestedExerciseId: 'ex1b', suggestedBpm: 72 },
  { standard: 'RCM Level 9–10 / ARCT', application: 'Sixteenths (4/beat)', targetBpm: '108–132 / 132–144', suggestedExerciseId: 'ex3a', suggestedBpm: 116 },
] as const;

export const DAILY_ROUTINE = [
  {
    block: '1–3 min',
    title: 'Tone & Bow Balance',
    summary: 'V1 (Long Tones 40–50) + B4 (Bow Thirds 60 BPM)',
    exercises: [
      { id: 'exv1', label: 'V1 · 44 BPM', bpm: 44 },
      { id: 'exb4', label: 'B4 · 60 BPM', bpm: 60 },
    ],
  },
  {
    block: '4–7 min',
    title: 'Intonation & Subdivision',
    summary: 'B1/B2/B5 or 1A–1D Staircase (+2 to +4 BPM steps)',
    exercises: [
      { id: 'exb1', label: 'B1 · 56 BPM', bpm: 56 },
      { id: 'ex1a', label: '1A · 60 BPM', bpm: 60 },
      { id: 'ex1d', label: '1D · 60 BPM', bpm: 60 },
    ],
  },
  {
    block: '8–11 min',
    title: 'Left-Hand Control',
    summary: 'V2 (Vibrato 2→5/beat) + V3 (Trills) or I1/I2 (Shifting)',
    exercises: [
      { id: 'exv2', label: 'V2 · 60 BPM', bpm: 60 },
      { id: 'exv3', label: 'V3 · 60 BPM', bpm: 60 },
      { id: 'exi2', label: 'I2 · 54 BPM', bpm: 54 },
    ],
  },
  {
    block: '12–15 min',
    title: 'Bow Articulation & Slurs',
    summary: 'V4 (80 BPM Détaché), 4D (♩ ♫), or 4E (2/4/8 Slurs)',
    exercises: [
      { id: 'exv4', label: 'V4 · 80 BPM', bpm: 80 },
      { id: 'ex4d', label: '4D · 68 BPM', bpm: 68 },
      { id: 'ex4e-1', label: '4E-1 · 60 BPM', bpm: 60 },
    ],
  },
] as const;

export const EXERCISES: ExerciseDefinition[] = [
  // ==================== PAGE 1: SUBDIVISION STAIRCASE ====================
  {
    id: 'ex1a',
    code: '1A',
    title: 'Step 1: Quarter Notes (1 note per beat)',
    shortTitle: 'Quarter Notes',
    page: 1,
    category: 'staircase',
    levelLabel: '1 Octave · G3–G4',
    levelTone: 'accent',
    cue: 'Focus on relaxed bow hold, whole-bow distribution, and ringing open-string resonance.',
    description: 'Hold 60 BPM steady as the anchor step of the Subdivision Staircase. Advance by +2 to +4 BPM only when tone, bow speed, and intonation remain clean.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 132,
    targetBpmRange: '60–72 BPM',
    defaultSubdivision: 1,
    defaultDrone: 'G3',
    supportsSubdivisionStaircase: true,
    trackerColumn: 'subdivision',
    systems: [
      {
        id: 'ex1a-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Step 1: Quarters)' },
        topPad: 50,
        bottomPad: 42,
        measures: [
          {
            items: [
              { p: 'G3', f: '0', bow: 'down', str: 'G str' },
              { p: 'A3', f: '1', bow: 'up' },
              { p: 'B3', f: '2', bow: 'down' },
              { p: 'C4', f: '3', bow: 'up' },
            ],
          },
          {
            items: [
              { p: 'D4', f: '0', bow: 'down', str: 'D str' },
              { p: 'E4', f: '1', bow: 'up' },
              { p: 'F#4', f: '2', bow: 'down' },
              { p: 'G4', f: '3', bow: 'up' },
            ],
          },
          {
            items: [
              { p: 'F#4', f: '2', bow: 'down' },
              { p: 'E4', f: '1', bow: 'up' },
              { p: 'D4', f: '0', bow: 'down' },
              { p: 'C4', f: '3', bow: 'up', str: 'G str' },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { p: 'B3', f: '2', bow: 'down' },
              { p: 'A3', f: '1', bow: 'up' },
              { p: 'G3', f: '0', bow: 'down', dur: 'h' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex1b',
    code: '1B',
    title: 'Step 2: Eighth Notes (2 notes per beat)',
    shortTitle: 'Eighth Notes',
    page: 1,
    category: 'staircase',
    levelLabel: 'Same 60 BPM',
    levelTone: 'accent',
    cue: 'Avoid the "galloping" trap (1st note longer than 2nd). Keep up-bow & down-bow strokes identical.',
    description: 'Double your note rate while keeping the metronome click identical to Step 1.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 132,
    targetBpmRange: '60–100 BPM',
    defaultSubdivision: 2,
    defaultDrone: 'G3',
    supportsSubdivisionStaircase: true,
    trackerColumn: 'subdivision',
    systems: [
      {
        id: 'ex1b-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Step 2: Eighths)' },
        topPad: 50,
        bottomPad: 42,
        measures: [
          {
            items: [
              { beam: 8, notes: [{ p: 'G3', f: '0', bow: 'down' }, { p: 'A3', f: '1' }] },
              { beam: 8, notes: [{ p: 'B3', f: '2', bow: 'up' }, { p: 'C4', f: '3' }] },
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'E4', f: '1' }] },
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'G4', f: '3' }] },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'E4', f: '1' }] },
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'C4', f: '3' }] },
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'A3', f: '1' }] },
              { p: 'G3', f: '0' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex1c',
    code: '1C',
    title: 'Step 3: Triplets (3 notes per beat)',
    shortTitle: 'Triplets',
    page: 1,
    category: 'staircase',
    levelLabel: 'Same 60 BPM',
    levelTone: 'accent',
    cue: 'Subvocalize "trip-a-let" on every click to shift cleanly from binary eighths to ternary pulse.',
    description: 'Smoothly pivot from duple to ternary subdivision without speeding up the underlying quarter-note pulse.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 120,
    targetBpmRange: '60–96 BPM',
    defaultSubdivision: 3,
    defaultDrone: 'G3',
    supportsSubdivisionStaircase: true,
    trackerColumn: 'subdivision',
    systems: [
      {
        id: 'ex1c-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Step 3: Triplets)' },
        topPad: 54,
        bottomPad: 42,
        measures: [
          {
            items: [
              { beam: 8, tuplet: true, notes: [{ p: 'G3', f: '0' }, { p: 'A3', f: '1' }, { p: 'B3', f: '2' }] },
              { beam: 8, tuplet: true, notes: [{ p: 'C4', f: '3' }, { p: 'D4', f: '0' }, { p: 'E4', f: '1' }] },
              { beam: 8, tuplet: true, notes: [{ p: 'F#4', f: '2' }, { p: 'G4', f: '3' }, { p: 'F#4', f: '2' }] },
              { beam: 8, tuplet: true, notes: [{ p: 'E4', f: '1' }, { p: 'D4', f: '0' }, { p: 'C4', f: '3' }] },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 7,
            items: [
              { beam: 8, tuplet: true, notes: [{ p: 'B3', f: '2' }, { p: 'A3', f: '1' }, { p: 'G3', f: '0' }] },
              { p: 'G3', f: '0', dur: 'hd', dot: true },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex1d',
    code: '1D',
    title: 'Step 4: Sixteenth Notes (4 notes per beat)',
    shortTitle: 'Sixteenth Notes',
    page: 1,
    category: 'staircase',
    levelLabel: '4 notes/sec @ 60',
    levelTone: 'accent',
    cue: 'Top G4 repeated on beat 3 so every 4-note beam group lands cleanly on the metronome click.',
    description: 'Complete the Galamian 1-octave staircase at 4 notes per beat. Keep left-hand fingers light and close to the fingerboard.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 144,
    targetBpmRange: '60–120 BPM',
    defaultSubdivision: 4,
    defaultDrone: 'G3',
    supportsSubdivisionStaircase: true,
    trackerColumn: 'subdivision',
    systems: [
      {
        id: 'ex1d-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Step 4: Sixteenths)' },
        topPad: 52,
        bottomPad: 42,
        measures: [
          {
            weight: 16,
            items: [
              { beam: 16, notes: [{ p: 'G3', f: '0' }, { p: 'A3', f: '1' }, { p: 'B3', f: '2' }, { p: 'C4', f: '3' }] },
              { beam: 16, notes: [{ p: 'D4', f: '0' }, { p: 'E4', f: '1' }, { p: 'F#4', f: '2' }, { p: 'G4', f: '3' }] },
              { beam: 16, notes: [{ p: 'G4', f: '3' }, { p: 'F#4', f: '2' }, { p: 'E4', f: '1' }, { p: 'D4', f: '0' }] },
              { beam: 16, notes: [{ p: 'C4', f: '3' }, { p: 'B3', f: '2' }, { p: 'A3', f: '1' }, { p: 'G3', f: '0' }] },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 4,
            items: [{ p: 'G3', f: '0', dur: 'w' }],
          },
        ],
      },
    ],
  },

  // ==================== PAGE 2: BEGINNER FOUNDATIONS ====================
  {
    id: 'exb1',
    code: 'B1',
    title: 'Open-String Drone Intonation',
    shortTitle: 'Drone Intonation',
    page: 2,
    category: 'beginner',
    levelLabel: 'Beginner · 50–60 BPM',
    levelTone: 'green',
    cue: 'Blue notes = open-string drone (D4 or G3). Listen for pure, beatless 5ths, 3rds, and the ending octave.',
    description: 'Try switching the Tuner reference to Just Intonation (G Major) to align your ear with pure sympathetic open-string resonance.',
    defaultBpm: 56,
    minBpm: 40,
    maxBpm: 80,
    targetBpmRange: '50–60 BPM',
    defaultSubdivision: 1,
    defaultDrone: 'D4',
    trackerColumn: 'beginner',
    systems: [
      {
        id: 'exb1-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 56, label: '(Half Notes + Open-String Drone)' },
        topPad: 50,
        bottomPad: 42,
        measures: [
          {
            items: [
              { p: 'G3', drone: 'D4', f: '0', dur: 'h', bow: 'down', str: 'G + open D' },
              { p: 'A3', drone: 'D4', f: '1', dur: 'h', bow: 'up' },
            ],
          },
          {
            items: [
              { p: 'B3', drone: 'D4', f: '2', dur: 'h', bow: 'down' },
              { p: 'C4', drone: 'D4', f: '3', dur: 'h', bow: 'up' },
            ],
          },
          {
            items: [
              { p: 'D4', drone: 'G3', f: '0', dur: 'h', bow: 'down', str: 'D + open G' },
              { p: 'E4', drone: 'G3', f: '1', dur: 'h', bow: 'up' },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { p: 'F#4', drone: 'G3', f: '2', dur: 'h', bow: 'down' },
              { p: 'G4', drone: 'G3', f: '3', dur: 'h', bow: 'up', str: 'Octave' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'exb2',
    code: 'B2',
    title: '"Stop-and-Prepare" String Crossings',
    shortTitle: 'String Crossings',
    page: 2,
    category: 'beginner',
    levelLabel: 'Beginner · 60 BPM',
    levelTone: 'green',
    cue: 'During each half rest, stop bow on the string and pivot right elbow cleanly to the next string level.',
    description: 'Eliminate messy double-stop scratches when moving across all four violin strings by pivoting silently during the half rest.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 92,
    targetBpmRange: '60 BPM',
    defaultSubdivision: 2,
    trackerColumn: 'beginner',
    systems: [
      {
        id: 'exb2-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(4 Eighths + 2-Beat Silent Bow Pivot)' },
        topPad: 52,
        bottomPad: 40,
        measures: [
          {
            weight: 5,
            items: [
              { beam: 8, notes: [{ p: 'G3', f: '0', str: 'G' }, { p: 'A3', f: '1' }, { p: 'B3', f: '2' }, { p: 'C4', f: '3' }] },
              { rest: 'h', cue: 'pivot → D' },
            ],
          },
          {
            weight: 5,
            items: [
              { beam: 8, notes: [{ p: 'D4', f: '0', str: 'D' }, { p: 'E4', f: '1' }, { p: 'F#4', f: '2' }, { p: 'G4', f: '3' }] },
              { rest: 'h', cue: 'pivot → A' },
            ],
          },
          {
            weight: 5,
            items: [
              { beam: 8, notes: [{ p: 'A4', f: '0', str: 'A' }, { p: 'B4', f: '1' }, { p: 'C5', f: '↓2' }, { p: 'D5', f: '3' }] },
              { rest: 'h', cue: 'pivot → E' },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 5,
            items: [
              { beam: 8, notes: [{ p: 'E5', f: '0', str: 'E' }, { p: 'F#5', f: '↓1' }, { p: 'G5', f: '↓2' }, { p: 'F#5', f: '↓1' }] },
              { rest: 'h', cue: 'pivot → G' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'exb3',
    code: 'B3',
    title: '4-Note Finger Pattern (Tetrachord) Loops',
    shortTitle: 'Tetrachord Loops',
    page: 2,
    category: 'beginner',
    levelLabel: 'Beginner · 60–80 BPM',
    levelTone: 'green',
    cue: 'Loop each bar 4× before moving on. Locks in High 2 (G/D), Low 2 (A), and Low 1 & 2 (E) spacing.',
    description: 'Internalize the three distinct left-hand spacing patterns found in a two-octave G major scale.',
    defaultBpm: 60,
    minBpm: 44,
    maxBpm: 100,
    targetBpmRange: '60–80 BPM',
    defaultSubdivision: 2,
    trackerColumn: 'beginner',
    systems: [
      {
        id: 'exb3-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Loop Each Bar 4×)' },
        topPad: 56,
        bottomPad: 42,
        measures: [
          {
            zone: 'G str (High 2)',
            items: [
              { beam: 8, notes: [{ p: 'G3', f: '0' }, { p: 'A3', f: '1' }, { p: 'B3', f: '2' }, { p: 'C4', f: '3' }] },
              { beam: 8, notes: [{ p: 'C4', f: '3' }, { p: 'B3', f: '2' }, { p: 'A3', f: '1' }, { p: 'G3', f: '0' }] },
            ],
          },
          {
            zone: 'D str (High 2)',
            items: [
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'E4', f: '1' }, { p: 'F#4', f: '2' }, { p: 'G4', f: '3' }] },
              { beam: 8, notes: [{ p: 'G4', f: '3' }, { p: 'F#4', f: '2' }, { p: 'E4', f: '1' }, { p: 'D4', f: '0' }] },
            ],
          },
          {
            zone: 'A str (Low 2)',
            items: [
              { beam: 8, notes: [{ p: 'A4', f: '0' }, { p: 'B4', f: '1' }, { p: 'C5', f: '↓2' }, { p: 'D5', f: '3' }] },
              { beam: 8, notes: [{ p: 'D5', f: '3' }, { p: 'C5', f: '↓2' }, { p: 'B4', f: '1' }, { p: 'A4', f: '0' }] },
            ],
          },
          {
            barline: 'repeat-end',
            zone: 'E str (Low 1 & 2)',
            items: [
              { beam: 8, notes: [{ p: 'E5', f: '0' }, { p: 'F#5', f: '↓1' }, { p: 'G5', f: '↓2' }, { p: 'A5', f: '3' }] },
              { beam: 8, notes: [{ p: 'A5', f: '3' }, { p: 'G5', f: '↓2' }, { p: 'F#5', f: '↓1' }, { p: 'E5', f: '0' }] },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'exb4',
    code: 'B4',
    title: 'Bow Division by Thirds (Frog, Middle, Tip & Whole Bow)',
    shortTitle: 'Bow Thirds',
    page: 2,
    category: 'beginner',
    levelLabel: 'Beginner · 60 BPM',
    levelTone: 'green',
    cue: 'Match tone across different leverage points; then repeat the full scale using only one third at a time.',
    description: 'Light wrist at frog, relaxed balance in middle, added index weight at tip, and ringing core on whole bow.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 88,
    targetBpmRange: '60 BPM',
    defaultSubdivision: 1,
    trackerColumn: 'beginner',
    systems: [
      {
        id: 'exb4-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Bow Thirds + Whole Bow)' },
        topPad: 58,
        bottomPad: 40,
        measures: [
          {
            zone: 'Frog 1/3 (Light Wrist)',
            items: [
              { p: 'G3', f: '0', bow: 'down' },
              { p: 'A3', f: '1', bow: 'up' },
              { p: 'B3', f: '2', bow: 'down' },
              { p: 'C4', f: '3', bow: 'up' },
            ],
          },
          {
            zone: 'Middle 1/3 (Balance)',
            items: [
              { p: 'D4', f: '0', bow: 'down' },
              { p: 'E4', f: '1', bow: 'up' },
              { p: 'F#4', f: '2', bow: 'down' },
              { p: 'G4', f: '3', bow: 'up' },
            ],
          },
          {
            zone: 'Tip 1/3 (Index Weight)',
            items: [
              { p: 'F#4', f: '2', bow: 'down' },
              { p: 'E4', f: '1', bow: 'up' },
              { p: 'D4', f: '0', bow: 'down' },
              { p: 'C4', f: '3', bow: 'up' },
            ],
          },
          {
            barline: 'repeat-end',
            zone: 'Whole Bow (Full Core)',
            items: [
              { p: 'B3', f: '2', bow: 'down' },
              { p: 'A3', f: '1', bow: 'up' },
              { p: 'G3', f: '0', bow: 'down', dur: 'h' },
            ],
          },
        ],
      },
    ],
  },

  // ==================== PAGE 3: BROKEN THIRDS & 2/3 OCTAVES ====================
  {
    id: 'exb5',
    code: 'B5',
    title: 'Broken Thirds (1 Octave: G3–G4)',
    shortTitle: 'Broken Thirds',
    page: 3,
    category: 'range',
    levelLabel: 'Beginner · 60 BPM',
    levelTone: 'green',
    cue: 'Leave lower fingers anchored on the string where possible; keep bow crosses calm between G and D.',
    description: 'Strengthen left-hand finger independence and harmonic interval hearing across ascending and descending thirds.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 108,
    targetBpmRange: '60–84 BPM',
    defaultSubdivision: 2,
    trackerColumn: 'beginner',
    systems: [
      {
        id: 'exb5-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Broken Thirds — Anchor Lower Fingers)' },
        topPad: 52,
        bottomPad: 42,
        measures: [
          {
            weight: 8,
            items: [
              { beam: 8, notes: [{ p: 'G3', f: '0', bow: 'down' }, { p: 'B3', f: '2' }] },
              { beam: 8, notes: [{ p: 'A3', f: '1' }, { p: 'C4', f: '3' }] },
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'D4', f: '0' }] },
              { beam: 8, notes: [{ p: 'C4', f: '3' }, { p: 'E4', f: '1' }] },
            ],
          },
          {
            weight: 8,
            items: [
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'F#4', f: '2' }] },
              { beam: 8, notes: [{ p: 'E4', f: '1' }, { p: 'G4', f: '3' }] },
              { beam: 8, notes: [{ p: 'G4', f: '3' }, { p: 'E4', f: '1' }] },
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'D4', f: '0' }] },
            ],
          },
          {
            weight: 8,
            items: [
              { beam: 8, notes: [{ p: 'E4', f: '1' }, { p: 'C4', f: '3' }] },
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'B3', f: '2' }] },
              { beam: 8, notes: [{ p: 'C4', f: '3' }, { p: 'A3', f: '1' }] },
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'G3', f: '0' }] },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 2.2,
            items: [{ p: 'G3', f: '0', dur: 'w' }],
          },
        ],
      },
    ],
  },
  {
    id: 'ex2',
    code: '2',
    title: 'Two-Octave G Major Scale (G3–G5)',
    shortTitle: '2-Octave Scale',
    page: 3,
    category: 'range',
    levelLabel: '1st Pos · 4 Strings',
    levelTone: 'accent',
    cue: 'Run through Quarters → Eighths → Triplets → Sixteenths. Watch the ↓2 (C5) & ↓1/↓2 (F♯5, G5) pattern change.',
    description: 'Drop tempo by 8–12 BPM when expanding from 1 to 2 octaves to keep every string crossing crisp and in tune.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 120,
    targetBpmRange: '60–100 BPM',
    defaultSubdivision: 2,
    defaultDrone: 'G3',
    trackerColumn: 'subdivision',
    systems: [
      {
        id: 'ex2-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(All 4 Subdivisions)' },
        topPad: 56,
        bottomPad: 44,
        measures: [
          {
            items: [
              { beam: 8, notes: [{ p: 'G3', f: '0', str: 'G' }, { p: 'A3', f: '1' }] },
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'C4', f: '3' }] },
              { beam: 8, notes: [{ p: 'D4', f: '0', str: 'D' }, { p: 'E4', f: '1' }] },
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'G4', f: '3' }] },
            ],
          },
          {
            items: [
              { beam: 8, notes: [{ p: 'A4', f: '0', str: 'A' }, { p: 'B4', f: '1' }] },
              { beam: 8, notes: [{ p: 'C5', f: '↓2' }, { p: 'D5', f: '3' }] },
              { beam: 8, notes: [{ p: 'E5', f: '0', str: 'E' }, { p: 'F#5', f: '↓1' }] },
              { beam: 8, notes: [{ p: 'G5', f: '↓2' }, { p: 'F#5', f: '↓1' }] },
            ],
          },
          {
            items: [
              { beam: 8, notes: [{ p: 'E5', f: '0' }, { p: 'D5', f: '3', str: 'A' }] },
              { beam: 8, notes: [{ p: 'C5', f: '↓2' }, { p: 'B4', f: '1' }] },
              { beam: 8, notes: [{ p: 'A4', f: '0' }, { p: 'G4', f: '3', str: 'D' }] },
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'E4', f: '1' }] },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 6,
            items: [
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'C4', f: '3', str: 'G' }] },
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'A3', f: '1' }] },
              { p: 'G3', f: '0', dur: 'h' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex3a',
    code: '3A',
    title: 'Three-Octave G Major Scale (G3–G6)',
    shortTitle: '3-Octave Scale',
    page: 3,
    category: 'range',
    levelLabel: 'Positions I → III → VI',
    levelTone: 'accent',
    cue: 'Apply full Galamian acceleration (Quarters → 8ths → Triplets → 16ths) at 60–80 BPM without changing click.',
    description: 'The complete conservatory 3-octave G major scale spanning positions I, III, and VI. Release thumb pressure during every shift.',
    defaultBpm: 56,
    minBpm: 36,
    maxBpm: 144,
    targetBpmRange: '60–108 BPM',
    defaultSubdivision: 2,
    defaultDrone: 'G3',
    trackerColumn: 'intermediate',
    systems: [
      {
        id: 'ex3a-1',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Galamian 3-Octave Acceleration)' },
        topPad: 82,
        bottomPad: 42,
        measures: [
          {
            items: [
              { beam: 8, notes: [{ p: 'G3', f: '0', pos: 'I', str: 'G' }, { p: 'A3', f: '1' }] },
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'C4', f: '3' }] },
              { beam: 8, notes: [{ p: 'D4', f: '0', str: 'D' }, { p: 'E4', f: '1' }] },
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'G4', f: '3' }] },
            ],
          },
          {
            items: [
              { beam: 8, notes: [{ p: 'A4', f: '4' }, { p: 'B4', f: '1', str: 'A' }] },
              { beam: 8, notes: [{ p: 'C5', f: '2' }, { p: 'D5', f: '1', pos: 'III' }] },
              { beam: 8, notes: [{ p: 'E5', f: '2' }, { p: 'F#5', f: '3' }] },
              { beam: 8, notes: [{ p: 'G5', f: '4' }, { p: 'A5', f: '1', str: 'E' }] },
            ],
          },
          {
            items: [
              { beam: 8, notes: [{ p: 'B5', f: '2' }, { p: 'C6', f: '3' }] },
              { beam: 8, notes: [{ p: 'D6', f: '1', pos: 'VI' }, { p: 'E6', f: '2' }] },
              { beam: 8, notes: [{ p: 'F#6', f: '3' }, { p: 'G6', f: '4' }] },
              { beam: 8, notes: [{ p: 'F#6', f: '3' }, { p: 'E6', f: '2' }] },
            ],
          },
        ],
      },
      {
        id: 'ex3a-2',
        timeSig: null,
        topPad: 68,
        bottomPad: 42,
        measures: [
          {
            items: [
              { beam: 8, notes: [{ p: 'D6', f: '1' }, { p: 'C6', f: '3', pos: 'III' }] },
              { beam: 8, notes: [{ p: 'B5', f: '2' }, { p: 'A5', f: '1' }] },
              { beam: 8, notes: [{ p: 'G5', f: '4', str: 'A' }, { p: 'F#5', f: '3' }] },
              { beam: 8, notes: [{ p: 'E5', f: '2' }, { p: 'D5', f: '1' }] },
            ],
          },
          {
            items: [
              { beam: 8, notes: [{ p: 'C5', f: '2', pos: 'I' }, { p: 'B4', f: '1' }] },
              { beam: 8, notes: [{ p: 'A4', f: '0' }, { p: 'G4', f: '3', str: 'D' }] },
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'E4', f: '1' }] },
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'C4', f: '3', str: 'G' }] },
            ],
          },
          {
            barline: 'final',
            weight: 5,
            items: [
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'A3', f: '1' }] },
              { p: 'G3', f: '0', dur: 'hd', dot: true },
            ],
          },
        ],
      },
    ],
  },

  // ==================== PAGE 4: INTERMEDIATE SHIFTING & 4D ====================
  {
    id: 'exi1',
    code: 'I1',
    title: 'One-String G Major Scale (Sul G: G3–G4)',
    shortTitle: 'Sul G Scale',
    page: 4,
    category: 'shifting',
    levelLabel: 'Intermediate 1 · 56–68 BPM',
    levelTone: 'amber',
    cue: 'Play entirely on G string (I ↔ IV pos). Keeps left thumb relaxed and trains vibrato & fingerboard geography.',
    description: 'Master linear shifting between 1st and 4th position while maintaining a rich, unified vocal tone on the G string.',
    defaultBpm: 56,
    minBpm: 40,
    maxBpm: 88,
    targetBpmRange: '56–68 BPM',
    defaultSubdivision: 1,
    defaultDrone: 'G3',
    trackerColumn: 'intermediate',
    systems: [
      {
        id: 'exi1-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 56, label: '(sul G — Entire Scale on G String)' },
        topPad: 58,
        bottomPad: 44,
        measures: [
          {
            items: [
              { p: 'G3', f: '0', pos: 'I', bow: 'down', str: 'sul G' },
              { p: 'A3', f: '1', bow: 'up' },
              { p: 'B3', f: '2', bow: 'down' },
              { p: 'C4', f: '3', bow: 'up', shiftLine: true },
            ],
          },
          {
            items: [
              { p: 'D4', f: '1', pos: 'IV', bow: 'down' },
              { p: 'E4', f: '2', bow: 'up' },
              { p: 'F#4', f: '3', bow: 'down' },
              { p: 'G4', f: '4', bow: 'up' },
            ],
          },
          {
            items: [
              { p: 'F#4', f: '3', bow: 'down' },
              { p: 'E4', f: '2', bow: 'up' },
              { p: 'D4', f: '1', bow: 'down', shiftLine: true },
              { p: 'C4', f: '3', pos: 'I', bow: 'up' },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { p: 'B3', f: '2', bow: 'down' },
              { p: 'A3', f: '1', bow: 'up' },
              { p: 'G3', f: '0', bow: 'down', dur: 'h' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'exi2',
    code: 'I2',
    title: 'Rhythmic Guide-Finger Shift Drill',
    shortTitle: 'Guide-Finger Shifts',
    page: 4,
    category: 'shifting',
    levelLabel: 'Intermediate 2 · 50–60 BPM',
    levelTone: 'amber',
    cue: 'Play note on Beat 1, slide blue diamond (♦) on "&" of 1, arrive cleanly on Beat 2; Bar 4 = silent shift.',
    description: 'Turns intimidating leaps into calm, rhythmic forearm movements guided by light finger contact.',
    defaultBpm: 54,
    minBpm: 38,
    maxBpm: 80,
    targetBpmRange: '50–60 BPM',
    defaultSubdivision: 2,
    trackerColumn: 'intermediate',
    systems: [
      {
        id: 'exi2-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 54, label: '(Beat 1: Start → \'&\': Slide ♦ → Beat 2: Arrive)' },
        topPad: 62,
        bottomPad: 38,
        measures: [
          {
            zone: '1st-Finger Anchor',
            weight: 4.5,
            items: [
              { p: 'A4', f: '0', pos: 'I', str: 'A' },
              { p: 'B4', f: '1', shiftLine: true },
              { p: 'D5', f: '1', pos: 'III' },
              { p: 'E5', f: '2' },
            ],
          },
          {
            zone: 'Ascend: Beat 1 → \'&\' ♦ → Beat 2',
            weight: 6.5,
            items: [
              { beam: 8, notes: [{ p: 'C5', f: '2', pos: 'I', shiftLine: true }, { p: 'E5', f: '2♦', ghost: true }] },
              { p: 'D5', f: '1', pos: 'III' },
              { beam: 8, notes: [{ p: 'E5', f: '2' }, { p: 'F#5', f: '3' }] },
              { p: 'G5', f: '4' },
            ],
          },
          {
            zone: 'Descend: Beat 1 → \'&\' ♦ → Beat 2',
            weight: 6.5,
            items: [
              { beam: 8, notes: [{ p: 'D5', f: '1', shiftLine: true }, { p: 'B4', f: '1♦', ghost: true }] },
              { p: 'C5', f: '2', pos: 'I' },
              { beam: 8, notes: [{ p: 'B4', f: '1' }, { p: 'A4', f: '0' }] },
              { p: 'G4', f: '3' },
            ],
          },
          {
            barline: 'repeat-end',
            zone: 'Silent Clean Shift',
            weight: 6.5,
            items: [
              { beam: 8, notes: [{ p: 'B4', f: '1' }, { p: 'C5', f: '2', shiftLine: true }] },
              { beam: 8, notes: [{ p: 'D5', f: '1', pos: 'III' }, { p: 'E5', f: '2' }] },
              { beam: 8, notes: [{ p: 'D5', f: '1', shiftLine: true }, { p: 'C5', f: '2', pos: 'I' }] },
              { p: 'B4', f: '1' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex3b',
    code: '3B',
    title: 'Breaking Plateaus: 3-Octave Shift Isolation Drills',
    shortTitle: 'Shift Isolation',
    page: 4,
    category: 'shifting',
    levelLabel: 'Isolate 4–6 Notes',
    levelTone: 'accent',
    cue: 'Extract only the position shift; cycle slowly at 52–60 BPM (Ševčík Op. 8 style at 40–50 BPM for hard shifts).',
    description: 'Loop the two crucial shifts in the 3-octave scale: A-string I ↔ III and E-string III ↔ VI.',
    defaultBpm: 56,
    minBpm: 38,
    maxBpm: 84,
    targetBpmRange: '52–60 BPM',
    defaultSubdivision: 2,
    trackerColumn: 'intermediate',
    systems: [
      {
        id: 'ex3b-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 56, label: '(Spot 1: A-string I↔III   |   Spot 2: E-string III↔VI)' },
        topPad: 72,
        bottomPad: 38,
        measures: [
          {
            items: [
              { beam: 8, notes: [{ p: 'B4', f: '1', pos: 'I', str: 'A' }, { p: 'C5', f: '2' }] },
              { beam: 8, notes: [{ p: 'D5', f: '1', pos: 'III' }, { p: 'E5', f: '2' }] },
              { beam: 8, notes: [{ p: 'D5', f: '1' }, { p: 'C5', f: '2', pos: 'I' }] },
              { p: 'B4', f: '1' },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { beam: 8, notes: [{ p: 'A5', f: '1', pos: 'III', str: 'E' }, { p: 'B5', f: '2' }] },
              { beam: 8, notes: [{ p: 'C6', f: '3' }, { p: 'D6', f: '1', pos: 'VI' }] },
              { beam: 8, notes: [{ p: 'E6', f: '2' }, { p: 'D6', f: '1' }] },
              { beam: 8, notes: [{ p: 'C6', f: '3', pos: 'III' }, { p: 'B5', f: '2' }] },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex4d',
    code: '4D',
    title: 'Alternating Quarter → Two Eighths (4/4)',
    shortTitle: 'Alt Quarter–Eighths',
    page: 4,
    category: 'shifting',
    levelLabel: '♩ ♫ · 60–96 BPM',
    levelTone: 'accent',
    cue: 'Use slow whole-bow on each quarter & quick even half-bows on eighth pairs (also try slurring eighths).',
    description: 'Develop asymmetrical bow speed control so long notes stay full and fast eighth pairs remain feather-light.',
    defaultBpm: 60,
    minBpm: 44,
    maxBpm: 112,
    targetBpmRange: '60–96 BPM',
    defaultSubdivision: 2,
    trackerColumn: 'rhythmSlurs',
    systems: [
      {
        id: 'ex4d-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(4/4 Alternating Quarter → Two Eighths)' },
        topPad: 52,
        bottomPad: 40,
        measures: [
          {
            items: [
              { p: 'G3', f: '0', bow: 'down' },
              { beam: 8, notes: [{ p: 'A3', f: '1', bow: 'up' }, { p: 'B3', f: '2', bow: 'down' }] },
              { p: 'C4', f: '3', bow: 'up' },
              { beam: 8, notes: [{ p: 'D4', f: '0', bow: 'down' }, { p: 'E4', f: '1', bow: 'up' }] },
            ],
          },
          {
            items: [
              { p: 'F#4', f: '2', bow: 'down' },
              { beam: 8, notes: [{ p: 'G4', f: '3', bow: 'up' }, { p: 'F#4', f: '2', bow: 'down' }] },
              { p: 'E4', f: '1', bow: 'up' },
              { beam: 8, notes: [{ p: 'D4', f: '0', bow: 'down' }, { p: 'C4', f: '3', bow: 'up' }] },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 5,
            items: [
              { p: 'B3', f: '2', bow: 'down' },
              { beam: 8, notes: [{ p: 'A3', f: '1', bow: 'up' }, { p: 'G3', f: '0', bow: 'down' }] },
              { p: 'G3', f: '0', bow: 'up', dur: 'h' },
            ],
          },
        ],
      },
    ],
  },

  // ==================== PAGE 5: RHYTHMIC VARIATIONS & 1-OCT SLURS ====================
  {
    id: 'ex4a',
    code: '4A',
    title: 'Dotted Rhythm: Long–Short',
    shortTitle: 'Dotted Long–Short',
    page: 5,
    category: 'rhythm',
    levelLabel: '4/4 Control · 60–88 BPM',
    levelTone: 'accent',
    cue: 'Snaps the 2nd & 4th fingers quickly on the short 16th note; eliminates sluggish string crossings.',
    description: 'Classic Galamian rhythmic equalizer training crisp upward finger articulation.',
    defaultBpm: 60,
    minBpm: 44,
    maxBpm: 100,
    targetBpmRange: '60–88 BPM',
    defaultSubdivision: 4,
    trackerColumn: 'rhythmSlurs',
    systems: [
      {
        id: 'ex4a-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Long–Short)' },
        topPad: 50,
        bottomPad: 38,
        measures: [
          {
            items: [
              { beam: 'dot-stub-right', notes: [{ p: 'G3', f: '0', dot: true }, { p: 'A3', f: '1' }] },
              { beam: 'dot-stub-right', notes: [{ p: 'B3', f: '2', dot: true }, { p: 'C4', f: '3' }] },
              { beam: 'dot-stub-right', notes: [{ p: 'D4', f: '0', dot: true }, { p: 'E4', f: '1' }] },
              { beam: 'dot-stub-right', notes: [{ p: 'F#4', f: '2', dot: true }, { p: 'G4', f: '3' }] },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { beam: 'dot-stub-right', notes: [{ p: 'G4', f: '3', dot: true }, { p: 'F#4', f: '2' }] },
              { beam: 'dot-stub-right', notes: [{ p: 'E4', f: '1', dot: true }, { p: 'D4', f: '0' }] },
              { beam: 'dot-stub-right', notes: [{ p: 'C4', f: '3', dot: true }, { p: 'B3', f: '2' }] },
              { beam: 'dot-stub-right', notes: [{ p: 'A3', f: '1', dot: true }, { p: 'G3', f: '0' }] },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex4b',
    code: '4B',
    title: 'Reverse Dotted Rhythm: Short–Long',
    shortTitle: 'Reverse Short–Long',
    page: 5,
    category: 'rhythm',
    levelLabel: '4/4 Control · 60–88 BPM',
    levelTone: 'accent',
    cue: 'Reverses the snap to the 1st & 3rd fingers to equalize left-hand strength in both directions.',
    description: 'Scottish snap rhythm that uncovers hesitation on downbeats and balances left-hand velocity.',
    defaultBpm: 60,
    minBpm: 44,
    maxBpm: 100,
    targetBpmRange: '60–88 BPM',
    defaultSubdivision: 4,
    trackerColumn: 'rhythmSlurs',
    systems: [
      {
        id: 'ex4b-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Short–Long)' },
        topPad: 50,
        bottomPad: 38,
        measures: [
          {
            items: [
              { beam: 'dot-stub-left', notes: [{ p: 'G3', f: '0' }, { p: 'A3', f: '1', dot: true }] },
              { beam: 'dot-stub-left', notes: [{ p: 'B3', f: '2' }, { p: 'C4', f: '3', dot: true }] },
              { beam: 'dot-stub-left', notes: [{ p: 'D4', f: '0' }, { p: 'E4', f: '1', dot: true }] },
              { beam: 'dot-stub-left', notes: [{ p: 'F#4', f: '2' }, { p: 'G4', f: '3', dot: true }] },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { beam: 'dot-stub-left', notes: [{ p: 'G4', f: '3' }, { p: 'F#4', f: '2', dot: true }] },
              { beam: 'dot-stub-left', notes: [{ p: 'E4', f: '1' }, { p: 'D4', f: '0', dot: true }] },
              { beam: 'dot-stub-left', notes: [{ p: 'C4', f: '3' }, { p: 'B3', f: '2', dot: true }] },
              { beam: 'dot-stub-left', notes: [{ p: 'A3', f: '1' }, { p: 'G3', f: '0', dot: true }] },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex4c',
    code: '4C',
    title: 'Accent Patterns (Polyrhythmic Grouping)',
    shortTitle: 'Accent Patterns',
    page: 5,
    category: 'rhythm',
    levelLabel: 'Sixteenths · 80 BPM',
    levelTone: 'accent',
    cue: 'Bar 1: Accent every 3rd note (3-against-4 feel). Bar 2: Accent every 5th note (5-against-4 feel).',
    description: 'Use a light index-finger bow weight impulse without tension to hear polyrhythmic groupings over steady sixteenths.',
    defaultBpm: 80,
    minBpm: 48,
    maxBpm: 112,
    targetBpmRange: '80 BPM',
    defaultSubdivision: 4,
    trackerColumn: 'rhythmSlurs',
    systems: [
      {
        id: 'ex4c-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 80, label: '(Bar 1: Every 3rd note  |  Bar 2: Every 5th note)' },
        topPad: 50,
        bottomPad: 40,
        measures: [
          {
            items: [
              { beam: 16, notes: [{ p: 'G3', acc: true }, { p: 'A3' }, { p: 'B3' }, { p: 'C4', acc: true }] },
              { beam: 16, notes: [{ p: 'D4' }, { p: 'E4' }, { p: 'F#4', acc: true }, { p: 'G4' }] },
              { beam: 16, notes: [{ p: 'G4' }, { p: 'F#4', acc: true }, { p: 'E4' }, { p: 'D4' }] },
              { beam: 16, notes: [{ p: 'C4', acc: true }, { p: 'B3' }, { p: 'A3' }, { p: 'G3', acc: true }] },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { beam: 16, notes: [{ p: 'G3', acc: true }, { p: 'A3' }, { p: 'B3' }, { p: 'C4' }] },
              { beam: 16, notes: [{ p: 'D4' }, { p: 'E4', acc: true }, { p: 'F#4' }, { p: 'G4' }] },
              { beam: 16, notes: [{ p: 'G4' }, { p: 'F#4' }, { p: 'E4', acc: true }, { p: 'D4' }] },
              { beam: 16, notes: [{ p: 'C4' }, { p: 'B3' }, { p: 'A3' }, { p: 'G3', acc: true }] },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'ex4e-1',
    code: '4E-1',
    title: 'Slurred Quarters: 2 + 4 + 8 Combined (1 Octave)',
    shortTitle: '1-Oct Combined Slurs',
    page: 5,
    category: 'rhythm',
    levelLabel: 'Quarters · 60 BPM',
    levelTone: 'accent',
    cue: 'Divide full bow into halves (2/bow), quarters (4/bow), then eighths (8/bow) at steady tone & contact point.',
    description: 'Bar 1 = 1/2 bow per note; Bar 2 = 1/4 bow per note; Bars 3–4 = 1/8 bow per note on a continuous up-bow.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 92,
    targetBpmRange: '60–84 BPM',
    defaultSubdivision: 1,
    trackerColumn: 'rhythmSlurs',
    systems: [
      {
        id: 'ex4e-1-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Combined 2, 4 & 8 Quarters per Bow)' },
        topPad: 50,
        bottomPad: 58,
        measures: [
          {
            items: [
              { p: 'G3', f: '0', bow: 'down' },
              { p: 'A3', f: '1' },
              { p: 'B3', f: '2', bow: 'up' },
              { p: 'C4', f: '3' },
            ],
          },
          {
            items: [
              { p: 'D4', f: '0', bow: 'down' },
              { p: 'E4', f: '1' },
              { p: 'F#4', f: '2' },
              { p: 'G4', f: '3' },
            ],
          },
          {
            items: [
              { p: 'G4', f: '3', bow: 'up' },
              { p: 'F#4', f: '2' },
              { p: 'E4', f: '1' },
              { p: 'D4', f: '0' },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { p: 'C4', f: '3' },
              { p: 'B3', f: '2' },
              { p: 'A3', f: '1' },
              { p: 'G3', f: '0' },
            ],
          },
        ],
        slurs: [
          { from: 0, to: 1, place: 'below', label: '2 / bow' },
          { from: 2, to: 3, place: 'below', label: '2 / bow' },
          { from: 4, to: 7, place: 'below', label: '4 / bow' },
          { from: 8, to: 15, place: 'below', label: '8 / bow (continuous up-bow)' },
        ],
      },
    ],
  },

  // ==================== PAGE 6: 2-OCTAVE SLURS ====================
  {
    id: 'ex4e-2',
    code: '4E-2',
    title: 'Extended 2-Octave Combined 2 / 4 / 8 Quarter Slurs',
    shortTitle: '2-Oct Combined Slurs',
    page: 6,
    category: 'slurs',
    levelLabel: 'Quarters · 60–84 BPM',
    levelTone: 'accent',
    cue: 'Cross string levels smoothly inside the 8-quarter slurs (Bars 3–4 up-bow, Bars 5–6 down-bow) without tone drop.',
    description: 'Sustain unbroken tone through four-string crossings inside long 8-quarter bow strokes.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 96,
    targetBpmRange: '60–84 BPM',
    defaultSubdivision: 1,
    trackerColumn: 'rhythmSlurs',
    systems: [
      {
        id: 'ex4e-2a',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(2-Octave Combined: 2 → 4 → 8 per Bow)' },
        topPad: 58,
        bottomPad: 58,
        measures: [
          {
            items: [
              { p: 'G3', f: '0', bow: 'down' },
              { p: 'A3', f: '1' },
              { p: 'B3', f: '2', bow: 'up' },
              { p: 'C4', f: '3' },
            ],
          },
          {
            items: [
              { p: 'D4', f: '0', bow: 'down' },
              { p: 'E4', f: '1' },
              { p: 'F#4', f: '2' },
              { p: 'G4', f: '3' },
            ],
          },
          {
            items: [
              { p: 'A4', f: '0', bow: 'up' },
              { p: 'B4', f: '1' },
              { p: 'C5', f: '↓2' },
              { p: 'D5', f: '3' },
            ],
          },
          {
            items: [
              { p: 'E5', f: '0' },
              { p: 'F#5', f: '↓1' },
              { p: 'G5', f: '↓2' },
              { p: 'F#5', f: '↓1' },
            ],
          },
        ],
        slurs: [
          { from: 0, to: 1, place: 'below', label: '2 / bow' },
          { from: 2, to: 3, place: 'below', label: '2 / bow' },
          { from: 4, to: 7, place: 'below', label: '4 / bow' },
          { from: 8, to: 15, place: 'above', label: '8 / bow' },
        ],
      },
      {
        id: 'ex4e-2b',
        timeSig: null,
        topPad: 54,
        bottomPad: 56,
        measures: [
          {
            items: [
              { p: 'E5', f: '0', bow: 'down' },
              { p: 'D5', f: '3' },
              { p: 'C5', f: '↓2' },
              { p: 'B4', f: '1' },
            ],
          },
          {
            items: [
              { p: 'A4', f: '0' },
              { p: 'G4', f: '3' },
              { p: 'F#4', f: '2' },
              { p: 'E4', f: '1' },
            ],
          },
          {
            items: [
              { p: 'D4', f: '0', bow: 'up' },
              { p: 'C4', f: '3' },
              { p: 'B3', f: '2' },
              { p: 'A3', f: '1' },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 2.2,
            items: [{ p: 'G3', f: '0', bow: 'down', dur: 'w' }],
          },
        ],
        slurs: [
          { from: 0, to: 7, place: 'above', label: '8 / bow' },
          { from: 8, to: 11, place: 'below', label: '4 / bow' },
        ],
      },
    ],
  },

  // ==================== PAGE 7: MASTERY DRILLS ====================
  {
    id: 'exv1',
    code: 'V1',
    title: 'Open-String Long Tones (Straight Bow & Resonance)',
    shortTitle: 'Long Tones',
    page: 7,
    category: 'mastery',
    levelLabel: 'Tone · 40–50 BPM',
    levelTone: 'purple',
    cue: 'One full, steady bow per beat (G3, D4, A4, E5). Keep bow parallel to bridge with an unforced, ringing core.',
    description: 'Slow bowed open strings calibrate bow straightness, contact point, and tuning stability across all four strings.',
    defaultBpm: 44,
    minBpm: 30,
    maxBpm: 68,
    targetBpmRange: '40–50 BPM',
    defaultSubdivision: 1,
    trackerColumn: 'toneVib',
    systems: [
      {
        id: 'exv1-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: '40–50', label: '(Whole Bow per Beat — Open Strings)' },
        topPad: 46,
        bottomPad: 36,
        measures: [
          {
            items: [
              { p: 'G3', f: '0', bow: 'down', str: 'G str' },
              { p: 'G3', f: '0', bow: 'up' },
              { p: 'G3', f: '0', bow: 'down' },
              { p: 'G3', f: '0', bow: 'up' },
            ],
          },
          {
            items: [
              { p: 'D4', f: '0', bow: 'down', str: 'D str' },
              { p: 'D4', f: '0', bow: 'up' },
              { p: 'D4', f: '0', bow: 'down' },
              { p: 'D4', f: '0', bow: 'up' },
            ],
          },
          {
            items: [
              { p: 'A4', f: '0', bow: 'down', str: 'A str' },
              { p: 'A4', f: '0', bow: 'up' },
              { p: 'A4', f: '0', bow: 'down' },
              { p: 'A4', f: '0', bow: 'up' },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { p: 'E5', f: '0', bow: 'down', str: 'E str' },
              { p: 'E5', f: '0', bow: 'up' },
              { p: 'E5', f: '0', bow: 'down' },
              { p: 'E5', f: '0', bow: 'up' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'exv2',
    code: 'V2',
    title: 'Measured Vibrato Development (2 → 3 → 4 → 5/beat)',
    shortTitle: 'Measured Vibrato',
    page: 7,
    category: 'mastery',
    levelLabel: 'Vibrato · 60 → 80 BPM',
    levelTone: 'purple',
    cue: 'Stopped notes only (no open strings). Count exact forward–back cycles per click from 2 Hz up to 5–7 Hz.',
    description: 'Watch the live Vibrato Rate readout inside the pitch gauge while rocking smoothly back and forth in tempo.',
    defaultBpm: 60,
    minBpm: 44,
    maxBpm: 92,
    targetBpmRange: '60–80 BPM',
    defaultSubdivision: 2,
    isVibratoExercise: true,
    trackerColumn: 'toneVib',
    systems: [
      {
        id: 'exv2-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(2 → 3 → 4 osc/beat  |  Bar 4: ♩ = 80, 4–5 osc/beat)' },
        topPad: 50,
        bottomPad: 32,
        measures: [
          {
            items: [
              { p: 'B3', f: '2', dur: 'h', vib: { cycles: 4, label: '2 / beat (2 Hz)' } },
              { p: 'C4', f: '3', dur: 'h', vib: { cycles: 4, label: '2 / beat' } },
            ],
          },
          {
            items: [
              { p: 'E4', f: '1', dur: 'h', vib: { cycles: 6, label: '3 / beat (3 Hz)' } },
              { p: 'F#4', f: '2', dur: 'h', vib: { cycles: 6, label: '3 / beat' } },
            ],
          },
          {
            items: [
              { p: 'G4', f: '3', dur: 'h', vib: { cycles: 8, label: '4 / beat (4 Hz)' } },
              { p: 'B4', f: '1', dur: 'h', vib: { cycles: 8, label: '4 / beat' } },
            ],
          },
          {
            barline: 'repeat-end',
            items: [
              { p: 'C5', f: '↓2', dur: 'h', vib: { cycles: 10, label: '♩=80: 4–5/beat' } },
              { p: 'D5', f: '3', dur: 'h', vib: { cycles: 10, label: '5–7 Hz target' } },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'exv3',
    code: 'V3',
    title: 'Metered G Major Trills (Kreutzer No. 2 Style)',
    shortTitle: 'Metered Trills',
    page: 7,
    category: 'mastery',
    levelLabel: 'Trills · 60 BPM',
    levelTone: 'purple',
    cue: 'Bar 1: Strict 4-note (16th) alternations. Bars 2–4: Continuous trills with steady 6–8 notes/beat across strings.',
    description: 'Raise BPM only when finger drop and release feel identical on G, D, A, and E strings.',
    defaultBpm: 60,
    minBpm: 40,
    maxBpm: 96,
    targetBpmRange: '60–80 BPM',
    defaultSubdivision: 4,
    trackerColumn: 'trillsDetache',
    systems: [
      {
        id: 'exv3-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 60, label: '(Bar 1: Strict 4/beat  |  Bars 2–4: Continuous Even Trills)' },
        topPad: 48,
        bottomPad: 32,
        measures: [
          {
            weight: 10,
            items: [
              { beam: 16, notes: [{ p: 'G3', f: '0' }, { p: 'A3', f: '1' }, { p: 'G3' }, { p: 'A3' }] },
              { beam: 16, notes: [{ p: 'B3', f: '2' }, { p: 'C4', f: '3' }, { p: 'B3' }, { p: 'C4' }] },
              { beam: 16, notes: [{ p: 'D4', f: '0' }, { p: 'E4', f: '1' }, { p: 'D4' }, { p: 'E4' }] },
              { beam: 16, notes: [{ p: 'F#4', f: '2' }, { p: 'G4', f: '3' }, { p: 'F#4' }, { p: 'G4' }] },
            ],
          },
          {
            weight: 4.5,
            items: [
              { p: 'A4', f: '0', dur: 'h', trill: { w: 58, label: '(0–1)' } },
              { p: 'C5', f: '↓2', dur: 'h', trill: { w: 58, label: '(2–3)' } },
            ],
          },
          {
            weight: 4.5,
            items: [
              { p: 'E5', f: '0', dur: 'h', trill: { w: 58, label: '(0–↓1)' } },
              { p: 'G5', f: '↓2', dur: 'h', trill: { w: 58, label: '(2–3)' } },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 2.5,
            items: [{ p: 'G4', f: '3', dur: 'w', trill: { w: 72, label: '(3–4)' } }],
          },
        ],
      },
    ],
  },
  {
    id: 'exv4',
    code: 'V4',
    title: 'Even Détaché String Crossings (Kreutzer No. 8 Style)',
    shortTitle: 'Even Détaché',
    page: 7,
    category: 'mastery',
    levelLabel: 'Détaché · 80 BPM',
    levelTone: 'purple',
    cue: 'Middle third of bow: identical bow length, speed, and contact point on every single eighth note.',
    description: 'Bariolage-style pedal crossing drill anchoring open D and A strings against moving scale fingers.',
    defaultBpm: 80,
    minBpm: 50,
    maxBpm: 120,
    targetBpmRange: '80 BPM',
    defaultSubdivision: 2,
    trackerColumn: 'trillsDetache',
    systems: [
      {
        id: 'exv4-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: 80, label: '(Mid 1/3 — Identical Length, Speed & Contact Point)' },
        topPad: 48,
        bottomPad: 32,
        measures: [
          {
            items: [
              { beam: 8, notes: [{ p: 'G3', f: '0', bow: 'down' }, { p: 'D4', f: '0', bow: 'up' }] },
              { beam: 8, notes: [{ p: 'A3', f: '1' }, { p: 'D4', f: '0' }] },
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'D4', f: '0' }] },
              { beam: 8, notes: [{ p: 'C4', f: '3' }, { p: 'D4', f: '0' }] },
            ],
          },
          {
            items: [
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'A4', f: '0' }] },
              { beam: 8, notes: [{ p: 'E4', f: '1' }, { p: 'A4', f: '0' }] },
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'A4', f: '0' }] },
              { beam: 8, notes: [{ p: 'G4', f: '3' }, { p: 'A4', f: '0' }] },
            ],
          },
          {
            items: [
              { beam: 8, notes: [{ p: 'F#4', f: '2' }, { p: 'A4', f: '0' }] },
              { beam: 8, notes: [{ p: 'E4', f: '1' }, { p: 'A4', f: '0' }] },
              { beam: 8, notes: [{ p: 'D4', f: '0' }, { p: 'A4', f: '0' }] },
              { beam: 8, notes: [{ p: 'C4', f: '3' }, { p: 'D4', f: '0' }] },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 7,
            items: [
              { beam: 8, notes: [{ p: 'B3', f: '2' }, { p: 'D4', f: '0' }] },
              { beam: 8, notes: [{ p: 'A3', f: '1' }, { p: 'D4', f: '0' }] },
              { beam: 8, notes: [{ p: 'G3', f: '0' }, { p: 'D4', f: '0' }] },
              { p: 'G3', f: '0' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'exv5',
    code: 'V5',
    title: 'Orchestra Prep: Counting Rests & Precision Entrances',
    shortTitle: 'Orchestra Entrances',
    page: 7,
    category: 'mastery',
    levelLabel: 'Ensemble · 72–96 BPM',
    levelTone: 'purple',
    cue: 'Keep metronome running silently through rests; breathe on the beat before entering cleanly on Beat 3, 2, or 4.',
    description: 'Practice internalizing rest bars and entering with crisp bow preparation right on the subdivision.',
    defaultBpm: 76,
    minBpm: 56,
    maxBpm: 112,
    targetBpmRange: '72–96 BPM',
    defaultSubdivision: 2,
    isOrchestraRestExercise: true,
    trackerColumn: 'orchestra',
    systems: [
      {
        id: 'exv5-sys',
        timeSig: ['4', '4'],
        tempo: { bpm: '72–96', label: '(Count Rests Silently — Clean Beat-3, Beat-2 & Beat-4 Entrances)' },
        topPad: 48,
        bottomPad: 32,
        measures: [
          {
            weight: 2.8,
            items: [{ rest: 'w', cue: 'Count: 1 – 2 – 3 – 4' }],
          },
          {
            weight: 5.5,
            items: [
              { rest: 'h', cue: '1 – 2 (breathe)' },
              { beam: 8, notes: [{ p: 'G3', f: '0', bow: 'down' }, { p: 'A3', f: '1', bow: 'up' }, { p: 'B3', f: '2', bow: 'down' }, { p: 'C4', f: '3', bow: 'up' }] },
            ],
          },
          {
            weight: 6,
            items: [
              { rest: 'q', cue: '1' },
              { beam: 8, notes: [{ p: 'D4', f: '0', bow: 'up' }, { p: 'E4', f: '1', bow: 'down' }] },
              { rest: 'q', cue: '3' },
              { beam: 8, notes: [{ p: 'F#4', f: '2', bow: 'down' }, { p: 'G4', f: '3', bow: 'up' }] },
            ],
          },
          {
            barline: 'repeat-end',
            weight: 4.5,
            items: [
              { p: 'G4', f: '3', bow: 'down' },
              { rest: 'q', cue: '2' },
              { p: 'D4', f: '0', bow: 'up' },
              { p: 'G3', f: '0', bow: 'down' },
            ],
          },
        ],
      },
    ],
  },
];

export function getExerciseById(id: string): ExerciseDefinition {
  return EXERCISES.find((e) => e.id === id) || EXERCISES[0];
}

function getStandaloneNoteBeats(note: ScoreNote): number {
  if (note.dur === 'w' || note.rest === 'w') return 4;
  if (note.dur === 'hd') return 3;
  if (note.dur === 'h' || note.rest === 'h') return 2;
  return 1;
}

export interface CompiledExercise {
  events: CompiledNoteEvent[];
  playableNotes: CompiledNoteEvent[];
  totalBeats: number;
}

/**
 * Compile an ExerciseDefinition into a flat timed sequence of beats, notes, and rests
 * so the lookahead scheduler and live pitch evaluator stay tightly synchronized with the SVG score.
 */
export function compileExercise(exercise: ExerciseDefinition, a4 = 440): CompiledExercise {
  const events: CompiledNoteEvent[] = [];
  const playableNotes: CompiledNoteEvent[] = [];
  let cursorBeat = 0;
  let flatIndex = 0;

  exercise.systems.forEach((sys, systemIndex) => {
    let sysNoteIdx = 0;
    sys.measures.forEach((measure, measureIndex) => {
      measure.items.forEach((item) => {
        if (isBeamGroup(item)) {
          const beam = item.beam;
          const notes = item.notes;
          let durations: number[];

          if (item.tuplet) {
            // triplet 3 notes = 1 beat
            durations = notes.map(() => 1 / 3);
          } else if (beam === 16) {
            durations = notes.map(() => 0.25);
          } else if (beam === 'dot-stub-right') {
            durations = [0.75, 0.25];
          } else if (beam === 'dot-stub-left') {
            durations = [0.25, 0.75];
          } else {
            // beam 8
            durations = notes.map(() => 0.5);
          }

          notes.forEach((n, idx) => {
            const dur = durations[idx] ?? 0.5;
            const isRest = Boolean(n.rest);
            const midi = n.p ? pitchToMidi(n.p) : undefined;
            const evt: CompiledNoteEvent = {
              flatIndex: isRest ? -1 : flatIndex,
              systemIndex,
              systemNoteIndex: isRest ? -1 : sysNoteIdx,
              measureIndex,
              pitch: n.p,
              midi,
              freqEqual: midi !== undefined ? midiToFreqEqual(midi, a4) : undefined,
              freqJust: midi !== undefined ? midiToFreqJustG(midi, a4) : undefined,
              drone: n.drone,
              startBeat: cursorBeat,
              durationBeats: dur,
              isRest,
              isGhost: Boolean(n.ghost),
              cue: n.cue,
              f: n.f,
              pos: n.pos,
              bow: n.bow,
              str: n.str,
              hasTrill: Boolean(n.trill),
              hasVibrato: Boolean(n.vib),
              vibCycles: n.vib?.cycles,
              acc: n.acc,
            };
            events.push(evt);
            if (!isRest) {
              playableNotes.push(evt);
              flatIndex++;
              sysNoteIdx++;
            }
            cursorBeat += dur;
          });
        } else {
          const n = item;
          const dur = getStandaloneNoteBeats(n);
          const isRest = Boolean(n.rest);
          const midi = n.p ? pitchToMidi(n.p) : undefined;
          const evt: CompiledNoteEvent = {
            flatIndex: isRest ? -1 : flatIndex,
            systemIndex,
            systemNoteIndex: isRest ? -1 : sysNoteIdx,
            measureIndex,
            pitch: n.p,
            midi,
            freqEqual: midi !== undefined ? midiToFreqEqual(midi, a4) : undefined,
            freqJust: midi !== undefined ? midiToFreqJustG(midi, a4) : undefined,
            drone: n.drone,
            startBeat: cursorBeat,
            durationBeats: dur,
            isRest,
            isGhost: Boolean(n.ghost),
            cue: n.cue,
            f: n.f,
            pos: n.pos,
            bow: n.bow,
            str: n.str,
            hasTrill: Boolean(n.trill),
            hasVibrato: Boolean(n.vib),
            vibCycles: n.vib?.cycles,
            acc: n.acc,
          };
          events.push(evt);
          if (!isRest) {
            playableNotes.push(evt);
            flatIndex++;
            sysNoteIdx++;
          }
          cursorBeat += dur;
        }
      });
    });
  });

  return {
    events,
    playableNotes,
    totalBeats: cursorBeat,
  };
}
