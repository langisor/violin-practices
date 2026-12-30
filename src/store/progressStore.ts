import { TRACKER_BPMS } from '../data/exercises';
import type { PracticeTake, ProgressState, Temperament, TrackerColumn } from '../types/music';

const STORAGE_KEY = 'arco_studio_violin_progress_v1';

export function createInitialProgress(): ProgressState {
  const tracker: ProgressState['tracker'] = {};
  for (const bpm of TRACKER_BPMS) {
    tracker[bpm] = {};
  }
  return {
    tracker,
    exercises: {},
    history: [],
    totalPracticeMinutes: 0,
    a4Reference: 440,
    temperament: 'equal',
    centsTolerance: 12,
    sensitivityRms: 0.012,
    reverbWet: 0.16,
    micBandpass: true,
    tuning: 'standard',
  };
}

export function loadProgress(): ProgressState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialProgress();
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    const base = createInitialProgress();
    return {
      ...base,
      ...parsed,
      tuning: parsed.tuning === 'arabic' ? 'arabic' : 'standard',
      tracker: { ...base.tracker, ...(parsed.tracker || {}) },
      exercises: { ...(parsed.exercises || {}) },
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 200) : [],
    };
  } catch {
    return createInitialProgress();
  }
}

export function saveProgress(state: ProgressState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore storage quota errors gracefully
  }
}

export function findClosestTrackerBpm(bpm: number): number {
  let closest: number = TRACKER_BPMS[0];
  let bestDiff = Infinity;
  for (const t of TRACKER_BPMS) {
    const d = Math.abs(t - bpm);
    if (d < bestDiff) {
      bestDiff = d;
      closest = t;
    }
  }
  return closest;
}

export function recordPracticeTake(
  state: ProgressState,
  take: PracticeTake,
  trackerColumn?: TrackerColumn,
  markMatrixIfClean = true
): ProgressState {
  const prevEx = state.exercises[take.exerciseId] || {
    exerciseId: take.exerciseId,
    completedCount: 0,
    bestBpm: 0,
    bestAccuracyPct: 0,
    lastPracticedAt: null,
    note: '',
  };

  const nextEx = {
    ...prevEx,
    completedCount: prevEx.completedCount + 1,
    bestBpm: Math.max(prevEx.bestBpm, take.bpm),
    bestAccuracyPct: Math.max(prevEx.bestAccuracyPct, take.accuracyPct),
    lastPracticedAt: take.timestamp,
  };

  const nextTracker = { ...state.tracker };
  if (trackerColumn && markMatrixIfClean && (take.notesEvaluated === 0 || take.accuracyPct >= 70)) {
    const rowBpm = findClosestTrackerBpm(take.bpm);
    nextTracker[rowBpm] = {
      ...(nextTracker[rowBpm] || {}),
      [trackerColumn]: true,
    };
  }

  return {
    ...state,
    tracker: nextTracker,
    exercises: {
      ...state.exercises,
      [take.exerciseId]: nextEx,
    },
    history: [take, ...state.history].slice(0, 200),
    totalPracticeMinutes: Number((state.totalPracticeMinutes + take.durationSec / 60).toFixed(1)),
  };
}

export function toggleTrackerCell(
  state: ProgressState,
  bpm: number,
  col: TrackerColumn
): ProgressState {
  const row = { ...(state.tracker[bpm] || {}) };
  row[col] = !row[col];
  return {
    ...state,
    tracker: {
      ...state.tracker,
      [bpm]: row,
    },
  };
}

export function updateCalibration(
  state: ProgressState,
  patch: Partial<{
    a4Reference: number;
    temperament: Temperament;
    centsTolerance: number;
    sensitivityRms: number;
    reverbWet: number;
    micBandpass: boolean;
  }>
): ProgressState {
  return { ...state, ...patch };
}

export function updateExerciseNote(state: ProgressState, exerciseId: string, note: string): ProgressState {
  const prevEx = state.exercises[exerciseId] || {
    exerciseId,
    completedCount: 0,
    bestBpm: 0,
    bestAccuracyPct: 0,
    lastPracticedAt: null,
    note: '',
  };
  return {
    ...state,
    exercises: {
      ...state.exercises,
      [exerciseId]: { ...prevEx, note },
    },
  };
}

export function exportProgressJson(state: ProgressState): string {
  return JSON.stringify(state, null, 2);
}

export function importProgressJson(raw: string): ProgressState | null {
  try {
    const parsed = JSON.parse(raw) as Partial<ProgressState>;
    if (!parsed || typeof parsed !== 'object') return null;
    const base = createInitialProgress();
    return {
      ...base,
      ...parsed,
      tuning: parsed.tuning === 'arabic' ? 'arabic' : 'standard',
      tracker: { ...base.tracker, ...(parsed.tracker || {}) },
      exercises: { ...(parsed.exercises || {}) },
      history: Array.isArray(parsed.history) ? parsed.history.slice(0, 200) : [],
    };
  } catch {
    return null;
  }
}
