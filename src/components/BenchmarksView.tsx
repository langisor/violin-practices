import React from 'react';
import { ArrowRight, Printer } from 'lucide-react';
import { DAILY_ROUTINE, EXAM_BENCHMARKS } from '../data/exercises';

interface BenchmarksViewProps {
  onLaunchExercise: (exerciseId: string, bpm: number) => void;
}

export const BenchmarksView: React.FC<BenchmarksViewProps> = ({ onLaunchExercise }) => {
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-semibold text-[#141821]">
            Method Targets &amp; Daily Routine
          </h1>
          <p className="text-sm text-[#525D70] mt-1">
            Suzuki, Kreutzer, Flesch, ABRSM, and RCM benchmarks straight from the G3 Major practice sheet
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D7DEEA] bg-white text-xs font-semibold text-[#141821] hover:border-[#94A3B8] cursor-pointer whitespace-nowrap no-print"
        >
          <Printer className="w-3.5 h-3.5" />
          <span>Print Reference</span>
        </button>
      </div>

      {/* Daily 15-Minute Routine */}
      <section className="bg-white rounded-xl border border-[#DFE4EC] p-6">
        <div className="mb-4">
          <h2 className="font-display text-lg font-semibold text-[#141821]">
            Daily 15-Minute Violin Metronome Routine
          </h2>
          <p className="text-xs text-[#525D70] mt-0.5">
            Click any drill below to launch it directly in Practice mode at the recommended starting tempo
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {DAILY_ROUTINE.map((step) => (
            <div
              key={step.block}
              className="rounded-lg border border-[#DFE4EC] bg-[#FAFBFD] p-4 flex flex-col justify-between"
            >
              <div>
                <div className="font-mono text-[11px] font-semibold text-[#1D4ED8] tabular-nums">
                  {step.block}
                </div>
                <h3 className="text-sm font-semibold text-[#141821] mt-1">{step.title}</h3>
                <p className="text-xs text-[#525D70] mt-1 leading-relaxed">{step.summary}</p>
              </div>
              <div className="mt-4 pt-3 border-t border-[#E2E8F0] flex flex-wrap gap-1.5">
                {step.exercises.map((ex) => (
                  <button
                    key={ex.id + ex.bpm}
                    type="button"
                    onClick={() => onLaunchExercise(ex.id, ex.bpm)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-white border border-[#D7DEEA] text-[11px] font-mono font-semibold text-[#141821] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <span>{ex.label}</span>
                    <ArrowRight className="w-3 h-3" />
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Violin Method & Exam Targets Table */}
      <section className="bg-white rounded-xl border border-[#DFE4EC] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#ECEFF4]">
          <h2 className="font-display text-lg font-semibold text-[#141821]">
            Violin Method &amp; Exam BPM Targets
          </h2>
          <p className="text-xs text-[#525D70] mt-0.5">
            Never exceed the tempo where pitch, tone, bow speed, and duration stay 100% even. Step up by +2 to +4 BPM only when clean.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-sm">
            <thead>
              <tr className="bg-[#F8FAFC] border-b border-[#DFE4EC] text-xs">
                <th className="py-3 px-6 text-left font-semibold text-[#141821]">Standard / Level</th>
                <th className="py-3 px-4 text-left font-semibold text-[#141821]">Application</th>
                <th className="py-3 px-4 text-center font-semibold text-[#141821]">Target BPM</th>
                <th className="py-3 px-6 text-right font-semibold text-[#141821] no-print">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#ECEFF4]">
              {EXAM_BENCHMARKS.map((row) => (
                <tr key={row.standard} className="hover:bg-[#FAFBFD]">
                  <td className="py-3.5 px-6 font-semibold text-[#141821]">{row.standard}</td>
                  <td className="py-3.5 px-4 text-[#525D70]">{row.application}</td>
                  <td className="py-3.5 px-4 text-center font-mono text-xs font-semibold text-[#141821] tabular-nums whitespace-nowrap">
                    {row.targetBpm}
                  </td>
                  <td className="py-3.5 px-6 text-right no-print">
                    <button
                      type="button"
                      onClick={() => onLaunchExercise(row.suggestedExerciseId, row.suggestedBpm)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      <span>Practice @ {row.suggestedBpm}</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Core Principles Strip from Page 1 */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-white rounded-xl border border-[#DFE4EC] p-5">
          <h3 className="text-xs font-semibold text-[#1D4ED8]">1. Clean Before Fast</h3>
          <p className="text-xs text-[#525D70] mt-1.5 leading-relaxed">
            Never exceed the tempo where pitch, tone, bow speed, and duration stay 100% even. If a note smudges, drop tempo by 4–8 BPM.
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#DFE4EC] p-5">
          <h3 className="text-xs font-semibold text-[#1D4ED8]">2. Galamian Subdivision</h3>
          <p className="text-xs text-[#525D70] mt-1.5 leading-relaxed">
            Hold <strong className="text-[#141821]">60 BPM</strong> steady across Quarters → Eighths → Triplets → Sixteenths. Step up by +2 to +4 BPM only when clean.
          </p>
        </div>
        <div className="bg-white rounded-xl border border-[#DFE4EC] p-5">
          <h3 className="text-xs font-semibold text-[#1D4ED8]">3. Violin Finger Pattern</h3>
          <p className="text-xs text-[#525D70] mt-1.5 leading-relaxed">
            <strong className="text-[#141821]">1st Oct:</strong> High 2nd on G &amp; D (B–C, F♯–G half steps). <strong className="text-[#141821]">2nd Oct:</strong> Low 2nd (↓2) on A, Low 1st &amp; 2nd (↓1, ↓2) on E.
          </p>
        </div>
      </section>
    </div>
  );
};
