import React, { useRef, useState } from 'react';
import { Check, Download, Upload, RotateCcw, Play } from 'lucide-react';
import { EXERCISES, TRACKER_BPMS, TRACKER_COLUMNS } from '../data/exercises';
import type { ProgressState, TrackerColumn } from '../types/music';

interface ProgressViewProps {
  progress: ProgressState;
  onToggleCell: (bpm: number, col: TrackerColumn) => void;
  onLaunchExercise: (exerciseId: string, bpm?: number) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => boolean;
  onResetAll: () => void;
}

export const ProgressView: React.FC<ProgressViewProps> = ({
  progress,
  onToggleCell,
  onLaunchExercise,
  onExportJson,
  onImportJson,
  onResetAll,
}) => {
  const fileRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  const totalCells = TRACKER_BPMS.length * TRACKER_COLUMNS.length;
  let checkedCells = 0;
  for (const bpm of TRACKER_BPMS) {
    for (const col of TRACKER_COLUMNS) {
      if (progress.tracker[bpm]?.[col.key]) checkedCells++;
    }
  }
  const completionPct = Math.round((checkedCells / totalCells) * 100);

  const practicedExercises = Object.values(progress.exercises).filter((e) => e.completedCount > 0).length;

  const avgAccuracy =
    progress.history.length > 0
      ? Math.round(
          progress.history
            .filter((h) => h.notesEvaluated > 0)
            .reduce((acc, h, _, arr) => acc + h.accuracyPct / arr.length, 0) || 0
        )
      : 0;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result || ''));
      setStatusMsg(ok ? 'Progress backup imported.' : 'Invalid JSON backup file.');
      setTimeout(() => setStatusMsg(null), 3500);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      {/* Header + Action Strip */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#141821]">
            Progress Log &amp; Tempo Climb
          </h1>
          <p className="text-sm text-[#525D70] mt-1">
            Interactive replica of the +2 / +4 BPM practice sheet tracker · Saved automatically in your browser
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={fileRef}
            type="file"
            accept="application/json"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D7DEEA] bg-white text-xs font-semibold text-[#141821] hover:border-[#94A3B8] cursor-pointer whitespace-nowrap"
          >
            <Upload className="w-3.5 h-3.5" />
            <span>Import JSON</span>
          </button>
          <button
            type="button"
            onClick={onExportJson}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D7DEEA] bg-white text-xs font-semibold text-[#141821] hover:border-[#94A3B8] cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export JSON</span>
          </button>
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D7DEEA] bg-white text-xs font-semibold text-[#525D70] hover:text-[#B91C1C] hover:border-red-200 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reset</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => {
                onResetAll();
                setConfirmReset(false);
                setStatusMsg('Progress reset.');
                setTimeout(() => setStatusMsg(null), 3000);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#B91C1C] text-white text-xs font-semibold hover:bg-red-800 cursor-pointer whitespace-nowrap"
            >
              <span>Confirm Reset</span>
            </button>
          )}
        </div>
      </div>

      {statusMsg && (
        <div className="px-4 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800">
          {statusMsg}
        </div>
      )}

      {/* 4-column Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-[#DFE4EC] p-5">
          <div className="text-xs font-medium text-[#525D70]">Matrix Mastery</div>
          <div className="mt-1 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-semibold text-[#141821] tabular-nums">
              {checkedCells}/{totalCells}
            </span>
            <span className="text-xs font-mono text-[#1D4ED8] tabular-nums">{completionPct}%</span>
          </div>
          <div className="mt-2 h-1.5 rounded-full bg-[#ECEFF4] overflow-hidden">
            <div className="h-full bg-[#1D4ED8] rounded-full transition-all" style={{ width: `${completionPct}%` }} />
          </div>
        </div>

        <div className="bg-white rounded-xl border border-[#DFE4EC] p-5">
          <div className="text-xs font-medium text-[#525D70]">Exercises Practiced</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#141821] tabular-nums">
            {practicedExercises} <span className="text-sm font-normal text-[#525D70]">/ {EXERCISES.length}</span>
          </div>
          <div className="mt-1 text-xs text-[#525D70]">Across 7 sheet pages</div>
        </div>

        <div className="bg-white rounded-xl border border-[#DFE4EC] p-5">
          <div className="text-xs font-medium text-[#525D70]">Avg Pitch Accuracy</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#141821] tabular-nums">
            {avgAccuracy > 0 ? `${avgAccuracy}%` : '—'}
          </div>
          <div className="mt-1 text-xs text-[#525D70]">Within ±{progress.centsTolerance}¢ target window</div>
        </div>

        <div className="bg-white rounded-xl border border-[#DFE4EC] p-5">
          <div className="text-xs font-medium text-[#525D70]">Logged Time</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-[#141821] tabular-nums">
            {progress.totalPracticeMinutes.toFixed(1)} <span className="text-sm font-normal text-[#525D70]">min</span>
          </div>
          <div className="mt-1 text-xs text-[#525D70]">{progress.history.length} saved runs</div>
        </div>
      </div>

      {/* Main 2-column Grid: Matrix + Recent Takes */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Exact BPM Tracker Matrix */}
        <div className="xl:col-span-7 bg-white rounded-xl border border-[#DFE4EC] overflow-hidden">
          <div className="px-6 py-4 border-b border-[#ECEFF4]">
            <h2 className="font-display text-lg font-semibold text-[#141821]">
              +2 / +4 BPM Climb Matrix
            </h2>
            <p className="text-xs text-[#525D70] mt-0.5">
              Click any checkbox when clean at that tempo, or complete a take in Practice mode (≥70% in-tune) to auto-check.
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-[#F8FAFC] border-b border-[#DFE4EC]">
                  <th className="py-2.5 px-3 text-left font-semibold text-[#141821] font-mono">BPM</th>
                  {TRACKER_COLUMNS.map((col) => (
                    <th
                      key={col.key}
                      title={col.fullTitle}
                      className="py-2.5 px-2 text-center font-semibold text-[#141821] whitespace-nowrap"
                    >
                      {col.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {TRACKER_BPMS.map((bpm) => (
                  <tr key={bpm} className="border-b border-[#ECEFF4] last:border-b-0 hover:bg-[#FAFBFD]">
                    <td className="py-2 px-3 font-mono font-semibold text-[#141821] tabular-nums">
                      {bpm}
                    </td>
                    {TRACKER_COLUMNS.map((col) => {
                      const checked = Boolean(progress.tracker[bpm]?.[col.key]);
                      return (
                        <td key={col.key} className="py-1.5 px-2 text-center">
                          <button
                            type="button"
                            onClick={() => onToggleCell(bpm, col.key)}
                            aria-label={`${col.fullTitle} at ${bpm} BPM — ${checked ? 'completed' : 'not completed'}`}
                            className={`inline-flex items-center justify-center w-6 h-6 rounded border transition-colors cursor-pointer ${
                              checked
                                ? 'bg-[#047857] border-[#047857] text-white'
                                : 'bg-white border-[#CBD5E1] hover:border-[#1D4ED8]'
                            }`}
                          >
                            {checked && <Check className="w-3.5 h-3.5 stroke-[2.5]" />}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Recent History + Per-Exercise Best */}
        <div className="xl:col-span-5 space-y-6">
          <div className="bg-white rounded-xl border border-[#DFE4EC] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ECEFF4]">
              <h2 className="font-display text-lg font-semibold text-[#141821]">
                Recent Practice Runs
              </h2>
            </div>
            {progress.history.length === 0 ? (
              <div className="px-6 py-10 text-center text-sm text-[#525D70]">
                No saved runs yet. Play through an exercise in Practice mode and click Save Take to log your BPM and intonation accuracy.
              </div>
            ) : (
              <div className="divide-y divide-[#ECEFF4] max-h-80 overflow-y-auto">
                {progress.history.slice(0, 20).map((take) => (
                  <div key={take.id} className="px-5 py-3 flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#141821] truncate">
                        Ex. {take.exerciseCode} — {take.exerciseTitle}
                      </div>
                      <div className="text-[11px] text-[#525D70] font-mono tabular-nums mt-0.5">
                        {new Date(take.timestamp).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
                        {' · '}
                        {take.bpm} BPM
                        {' · '}
                        {take.temperament === 'just' ? 'Just' : 'ET'}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`font-mono text-xs font-semibold tabular-nums ${
                          take.notesEvaluated === 0
                            ? 'text-[#525D70]'
                            : take.accuracyPct >= 80
                            ? 'text-[#047857]'
                            : take.accuracyPct >= 60
                            ? 'text-[#B45309]'
                            : 'text-[#B91C1C]'
                        }`}
                      >
                        {take.notesEvaluated > 0 ? `${take.accuracyPct}% in tune` : 'Logged'}
                      </div>
                      {take.notesEvaluated > 0 && (
                        <div className="font-mono text-[10px] text-[#525D70] tabular-nums">
                          ±{take.avgAbsCents.toFixed(1)}¢ avg
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Exercise Mastery Snapshot */}
          <div className="bg-white rounded-xl border border-[#DFE4EC] overflow-hidden">
            <div className="px-6 py-4 border-b border-[#ECEFF4]">
              <h2 className="font-display text-lg font-semibold text-[#141821]">
                Exercise Best Tempos
              </h2>
            </div>
            <div className="divide-y divide-[#ECEFF4] max-h-80 overflow-y-auto">
              {EXERCISES.map((ex) => {
                const ep = progress.exercises[ex.id];
                return (
                  <div key={ex.id} className="px-5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#FAFBFD]">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-[#141821] truncate">
                        {ex.code}. {ex.shortTitle}
                      </div>
                      <div className="text-[11px] text-[#525D70]">
                        {ep && ep.completedCount > 0
                          ? `Best ${ep.bestBpm} BPM · ${ep.bestAccuracyPct > 0 ? `${ep.bestAccuracyPct}% acc` : `${ep.completedCount}× done`}`
                          : `Target ${ex.targetBpmRange}`}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onLaunchExercise(ex.id, ep?.bestBpm ? Math.min(ex.maxBpm, ep.bestBpm + 2) : ex.defaultBpm)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-[#D7DEEA] bg-white text-[11px] font-semibold text-[#1D4ED8] hover:border-[#1D4ED8] cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Play className="w-3 h-3" />
                      <span>Practice</span>
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
