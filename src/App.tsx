import React, { useCallback, useEffect, useState } from 'react';
import { Mic, MicOff } from 'lucide-react';
import { audioEngine } from './audio/audioEngine';
import { getExerciseById } from './data/exercises';
import { useMicrophonePitch } from './hooks/useMicrophonePitch';
import {
  createInitialProgress,
  exportProgressJson,
  importProgressJson,
  loadProgress,
  recordPracticeTake,
  saveProgress,
  toggleTrackerCell,
  updateCalibration,
  updateExerciseNote,
} from './store/progressStore';
import { PracticeStudio } from './components/PracticeStudio';
import { TunerView } from './components/TunerView';
import { ProgressView } from './components/ProgressView';
import { BenchmarksView } from './components/BenchmarksView';
import type { ExerciseDefinition, PracticeTake, ProgressState, TrackerColumn } from './types/music';

type AppTab = 'practice' | 'tuner' | 'progress' | 'benchmarks';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('practice');
  const [selectedExerciseId, setSelectedExerciseId] = useState<string>('ex1a');
  const [jumpBpm, setJumpBpm] = useState<number | undefined>(undefined);
  const [progress, setProgress] = useState<ProgressState>(() => loadProgress());
  const [activeDrone, setActiveDrone] = useState<string | null>(null);

  // Persist progress changes to localStorage
  useEffect(() => {
    saveProgress(progress);
  }, [progress]);

  // Keep drone tuning synchronized with calibration changes
  useEffect(() => {
    if (activeDrone) {
      audioEngine.updateDroneParams(activeDrone, progress.temperament, progress.a4Reference, 0.14);
    }
  }, [activeDrone, progress.temperament, progress.a4Reference]);

  // Keep Tone.Reverb chamber mix synced
  useEffect(() => {
    audioEngine.setReverbWet(progress.reverbWet ?? 0.16);
  }, [progress.reverbWet]);

  useEffect(() => {
    return () => {
      audioEngine.stopDrone();
    };
  }, []);

  const mic = useMicrophonePitch({
    a4: progress.a4Reference,
    rmsGate: progress.sensitivityRms,
    bandpassEnabled: progress.micBandpass ?? true,
  });

  const handleToggleDrone = useCallback(
    (pitch: string | null) => {
      if (!pitch) {
        audioEngine.stopDrone();
        setActiveDrone(null);
      } else if (activeDrone === pitch) {
        audioEngine.stopDrone();
        setActiveDrone(null);
      } else {
        audioEngine.startDrone(pitch, progress.temperament, progress.a4Reference, 0.14);
        setActiveDrone(pitch);
      }
    },
    [activeDrone, progress.temperament, progress.a4Reference]
  );

  const handleTuningChange = useCallback((tuning: ProgressState['tuning']) => {
    audioEngine.stopDrone();
    setActiveDrone(null);
    setProgress((prev) => ({ ...prev, tuning }));
  }, []);

  const handleSelectExercise = useCallback((id: string, bpm?: number) => {
    setSelectedExerciseId(id);
    setJumpBpm(bpm);
    setActiveTab('practice');
  }, []);

  const handleSaveTake = useCallback(
    (take: PracticeTake, exercise: ExerciseDefinition, markMatrix: boolean) => {
      setProgress((prev) => recordPracticeTake(prev, take, exercise.trackerColumn, markMatrix));
    },
    []
  );

  const handleToggleTrackerCell = useCallback((bpm: number, col: TrackerColumn) => {
    setProgress((prev) => toggleTrackerCell(prev, bpm, col));
  }, []);

  const handleExportJson = useCallback(() => {
    const json = exportProgressJson(progress);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `arco-studio-progress-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, [progress]);

  const handleImportJson = useCallback((raw: string) => {
    const imported = importProgressJson(raw);
    if (!imported) return false;
    setProgress(imported);
    return true;
  }, []);

  const handleResetAll = useCallback(() => {
    setProgress(createInitialProgress());
  }, []);

  const activeExercise = getExerciseById(selectedExerciseId);

  const navItems: Array<{ id: AppTab; label: string }> = [
    { id: 'practice', label: 'Practice' },
    { id: 'tuner', label: 'Tuner' },
    { id: 'progress', label: 'Progress' },
    { id: 'benchmarks', label: 'Benchmarks' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-[#F5F6F8] text-[#141821]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#DFE4EC] no-print">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line brand wordmark */}
          <a
            href="#practice"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('practice');
            }}
            className="font-display text-lg sm:text-xl font-semibold tracking-tight text-[#141821] whitespace-nowrap shrink-0"
          >
            Violin Practice Studio
          </a>

          {/* Zone 2: 4 clean single-line navigation links */}
          <nav className="flex items-center gap-5 sm:gap-7 h-full overflow-x-auto" aria-label="Primary navigation">
            {navItems.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`relative h-full inline-flex items-center text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active ? 'text-[#141821] font-semibold' : 'text-[#525D70] hover:text-[#141821]'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute left-0 right-0 bottom-0 h-[2px] bg-[#1D4ED8] rounded-full" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Single primary action */}
          <button
            type="button"
            onClick={() => void mic.toggle()}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              mic.isListening
                ? 'bg-[#141821] text-white hover:bg-[#232A38]'
                : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
            }`}
          >
            {mic.isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
            <span>{mic.isListening ? 'Stop Mic' : 'Start Mic'}</span>
          </button>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1360px] w-full mx-auto px-4 sm:px-6 py-6 sm:py-7">
        
        {activeTab === 'practice' && (
          <PracticeStudio
            exercise={activeExercise}
            initialBpm={jumpBpm}
            progress={progress}
            isListening={mic.isListening}
            micError={mic.error}
            reading={mic.reading}
            rmsLevel={mic.rmsLevel}
            dbFs={mic.dbFs}
            activeDrone={activeDrone}
            onSelectExercise={handleSelectExercise}
            onToggleMic={() => void mic.toggle()}
            onToggleDrone={handleToggleDrone}
            onTuningChange={handleTuningChange}
            onSaveTake={handleSaveTake}
            onUpdateNote={(exId, note) => setProgress((prev) => updateExerciseNote(prev, exId, note))}
          />
        )}

        {activeTab === 'tuner' && (
          <TunerView
            reading={mic.reading}
            isListening={mic.isListening}
            micError={mic.error}
            rmsLevel={mic.rmsLevel}
            dbFs={mic.dbFs}
            a4={progress.a4Reference}
            temperament={progress.temperament}
            tolerance={progress.centsTolerance}
            rmsGate={progress.sensitivityRms}
            reverbWet={progress.reverbWet ?? 0.16}
            micBandpass={progress.micBandpass ?? true}
            activeDrone={activeDrone}
            tuning={progress.tuning}
            onTuningChange={handleTuningChange}
            onToggleMic={() => void mic.toggle()}
            onToggleDrone={(pitch) => handleToggleDrone(pitch)}
            onPlayStringPreview={(pitch) =>
              audioEngine.playNotePreview(pitch, progress.temperament, progress.a4Reference)
            }
            onCalibrationChange={(patch) => setProgress((prev) => updateCalibration(prev, patch))}
          />
        )}

        {activeTab === 'progress' && (
          <ProgressView
            progress={progress}
            onToggleCell={handleToggleTrackerCell}
            onLaunchExercise={handleSelectExercise}
            onExportJson={handleExportJson}
            onImportJson={handleImportJson}
            onResetAll={handleResetAll}
          />
        )}

        {activeTab === 'benchmarks' && (
          <BenchmarksView onLaunchExercise={handleSelectExercise} />
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-[#DFE4EC] bg-white no-print">
        <div className="max-w-[1360px] mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3 text-xs text-[#525D70]">
          <span>Violin Practices Studio · Key of G Major (G3–G6) Violin Practice</span>
          <span>Local-first storage · Microphone audio stays in your browser</span>
        </div>
      </footer>
    </div>
  );
}
