export type NoteDuration = 'w' | 'hd' | 'h' | 'q' | '8' | '16' | '8t' | 'dot8' | 'dot16';

export type RestType = 'w' | 'h' | 'q';

export interface VibratoSpec {
  cycles: number;
  label?: string;
}

export interface TrillSpec {
  w?: number;
  label?: string;
}

export interface ScoreNote {
  p?: string; // e.g., "G3", "F#4", "C5"
  rest?: RestType;
  cue?: string;
  f?: string; // fingering: "0", "1", "2", "↓2", "↓1", "2♦"
  pos?: string; // "I", "III", "IV", "VI"
  bow?: 'down' | 'up';
  str?: string; // "G str", "D", "sul G", "Octave"
  dur?: 'w' | 'h' | 'hd' | 'q';
  dot?: boolean;
  drone?: string; // open string drone note
  ghost?: boolean; // diamond guide-finger slide note
  shiftLine?: boolean;
  acc?: boolean; // accent >
  vib?: VibratoSpec;
  trill?: TrillSpec;
}

export interface ScoreBeamGroup {
  beam: 8 | 16 | 'dot-stub-right' | 'dot-stub-left';
  tuplet?: boolean;
  notes: ScoreNote[];
}

export type ScoreItem = ScoreNote | ScoreBeamGroup;

export function isBeamGroup(item: ScoreItem): item is ScoreBeamGroup {
  return 'notes' in item && Array.isArray((item as ScoreBeamGroup).notes);
}

export interface ScoreMeasure {
  weight?: number;
  zone?: string;
  zoneColor?: string;
  barline?: 'single' | 'repeat-end' | 'final';
  items: ScoreItem[];
}

export interface ScoreSlur {
  from: number; // note index across the system (0-based, excludes rests)
  to: number;
  place?: 'above' | 'below';
  label?: string;
}

export interface ScoreSystem {
  id: string;
  timeSig?: [string, string] | null;
  tempo?: { bpm: number | string; label?: string };
  topPad?: number;
  bottomPad?: number;
  measures: ScoreMeasure[];
  slurs?: ScoreSlur[];
}

export type ExerciseCategory =
  | 'staircase'
  | 'beginner'
  | 'range'
  | 'shifting'
  | 'rhythm'
  | 'slurs'
  | 'mastery';

export type TrackerColumn =
  | 'subdivision'
  | 'beginner'
  | 'intermediate'
  | 'rhythmSlurs'
  | 'toneVib'
  | 'trillsDetache'
  | 'orchestra';

export interface ExerciseDefinition {
  id: string;
  code: string; // e.g., "1A", "B1", "I1", "4E-1", "V2"
  title: string;
  shortTitle: string;
  page: number;
  category: ExerciseCategory;
  levelLabel: string; // "Foundation", "Beginner", "Intermediate", "Advanced", "Mastery"
  levelTone: 'accent' | 'green' | 'amber' | 'purple';
  cue: string;
  description: string;
  defaultBpm: number;
  minBpm: number;
  maxBpm: number;
  targetBpmRange: string;
  defaultSubdivision: 1 | 2 | 3 | 4;
  defaultDrone?: 'G3' | 'D4' | 'A4' | 'E5' | null;
  supportsSubdivisionStaircase?: boolean;
  isVibratoExercise?: boolean;
  isOrchestraRestExercise?: boolean;
  trackerColumn: TrackerColumn;
  systems: ScoreSystem[];
  // Timing note sequence for playback & pitch tracking (automatically compiled or explicit)
}

export interface CompiledNoteEvent {
  flatIndex: number; // global index across exercise systems (excluding rests)
  systemIndex: number;
  systemNoteIndex: number; // index within that system's note list (excluding rests)
  measureIndex: number;
  pitch?: string;
  midi?: number;
  freqEqual?: number;
  freqJust?: number;
  drone?: string;
  startBeat: number; // in quarter-note beats from start of exercise
  durationBeats: number;
  isRest: boolean;
  isGhost: boolean;
  cue?: string;
  f?: string;
  pos?: string;
  bow?: 'down' | 'up';
  str?: string;
  hasTrill?: boolean;
  hasVibrato?: boolean;
  vibCycles?: number;
  acc?: boolean;
}

export type IntonationStatus = 'in-tune' | 'close' | 'off' | 'pending' | 'skipped';

export interface NoteEvaluation {
  flatIndex: number;
  pitch: string;
  avgCents: number;
  samples: number;
  status: IntonationStatus;
  bestCents?: number;
}

export interface PitchReading {
  frequency: number;
  confidence: number; // 0..1
  rms: number;
  dbFs?: number;
  midi: number;
  noteName: string; // e.g., "G3"
  noteLetter: string; // "G"
  octave: number;
  centsEqual: number;
  centsJust: number;
  targetFreqEqual: number;
  targetFreqJust: number;
  timestamp: number;
  vibratoHz?: number;
  vibratoWidthCents?: number;
}

export type Temperament = 'equal' | 'just';

export interface PracticeTake {
  id: string;
  exerciseId: string;
  exerciseCode: string;
  exerciseTitle: string;
  timestamp: number;
  bpm: number;
  durationSec: number;
  notesEvaluated: number;
  notesInTune: number;
  accuracyPct: number;
  avgAbsCents: number;
  temperament: Temperament;
  mode: 'metronome' | 'wait' | 'free';
}

export interface ExerciseProgress {
  exerciseId: string;
  completedCount: number;
  bestBpm: number;
  bestAccuracyPct: number;
  lastPracticedAt: number | null;
  note: string;
}

export interface ProgressState {
  // Exact replica matrix: tracker[bpm][column] = boolean
  tracker: Record<number, Partial<Record<TrackerColumn, boolean>>>;
  exercises: Record<string, ExerciseProgress>;
  history: PracticeTake[];
  totalPracticeMinutes: number;
  a4Reference: number;
  temperament: Temperament;
  centsTolerance: number; // default 12 cents for "in tune"
  sensitivityRms: number; // default 0.012
  reverbWet: number; // default 0.16 (Tone.Reverb chamber ambience)
  micBandpass: boolean; // default true (150Hz–2100Hz Tone.Filter violin isolation)
  tuning: 'standard' | 'arabic';
}
