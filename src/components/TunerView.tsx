import React, { useEffect, useState } from 'react';
import { Volume2, VolumeX, Mic, MicOff } from 'lucide-react';
import { getOpenStrings, TUNINGS, pitchToFreq, type TuningId } from '../audio/musicTheory';
import { PitchGauge } from './PitchGauge';
import type { PitchReading, Temperament } from '../types/music';

interface TunerViewProps {
  reading: PitchReading | null;
  isListening: boolean;
  micError: string | null;
  rmsLevel: number;
  dbFs: number | null;
  a4: number;
  temperament: Temperament;
  tolerance: number;
  rmsGate: number;
  reverbWet: number;
  micBandpass: boolean;
  activeDrone: string | null;
  tuning: TuningId;
  onTuningChange: (tuning: TuningId) => void;
  onToggleMic: () => void;
  onToggleDrone: (pitch: string) => void;
  onPlayStringPreview: (pitch: string) => void;
  onCalibrationChange: (
    patch: Partial<{
      a4Reference: number;
      temperament: Temperament;
      centsTolerance: number;
      sensitivityRms: number;
      reverbWet: number;
      micBandpass: boolean;
    }>
  ) => void;
}

export const TunerView: React.FC<TunerViewProps> = ({
  reading,
  isListening,
  micError,
  rmsLevel,
  dbFs,
  a4,
  temperament,
  tolerance,
  rmsGate,
  reverbWet,
  micBandpass,
  activeDrone,
  tuning,
  onTuningChange,
  onToggleMic,
  onToggleDrone,
  onPlayStringPreview,
  onCalibrationChange,
}) => {
  const [selectedString, setSelectedString] = useState<string | null>(null);
  const [trace, setTrace] = useState<Array<{ cents: number; ok: boolean }>>([]);

  useEffect(() => {
    if (!reading) return;
    const c = temperament === 'just' ? reading.centsJust : reading.centsEqual;
    const clamped = Math.max(-50, Math.min(50, c));
    setTrace((prev) => {
      const next = [...prev, { cents: clamped, ok: Math.abs(c) <= tolerance }];
      return next.length > 90 ? next.slice(next.length - 90) : next;
    });
  }, [reading, temperament, tolerance]);

  const polylinePoints = trace
    .map((pt, i) => {
      const x = (i / Math.max(1, 89)) * 680;
      const y = 70 - (pt.cents / 50) * 56;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Main Tuner Stage */}
      <div className="lg:col-span-8 space-y-6">
        <div className="bg-white rounded-xl border border-[#DFE4EC] overflow-hidden">
          <div className="px-6 pt-5 pb-3 border-b border-[#ECEFF4] flex flex-wrap items-center justify-between gap-3">
            <div>
              <h1 className="font-display text-2xl font-semibold text-[#141821]">
                Violin Tuner &amp; Intonation Scope
              </h1>
              <p className="text-xs text-[#525D70] mt-0.5">
                YIN pitch tracking tuned for G3–G6 · Live vibrato &amp; pitch-stability contour
              </p>
            </div>
            <button
              type="button"
              onClick={onToggleMic}
              className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isListening
                  ? 'bg-[#141821] text-white hover:bg-[#232A38]'
                  : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
              }`}
            >
              {isListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
              <span>{isListening ? 'Stop Microphone' : 'Start Microphone'}</span>
            </button>
          </div>

          {micError && (
            <div className="mx-6 mt-4 px-3.5 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
              {micError}
            </div>
          )}

          <PitchGauge
            reading={reading}
            targetPitch={selectedString}
            isListening={isListening}
            rmsLevel={rmsLevel}
            dbFs={dbFs}
            temperament={temperament}
            a4={a4}
            tolerance={tolerance}
            showVibrato
          />

          {/* Rolling Pitch Trace SVG */}
          <div className="px-6 pb-6">
            <div className="flex items-center justify-between mb-1.5">
              <span className="text-xs font-medium text-[#525D70]">
                Rolling Pitch Contour (last ~3 seconds)
              </span>
              {trace.length > 0 && (
                <button
                  type="button"
                  onClick={() => setTrace([])}
                  className="text-xs text-[#525D70] hover:text-[#141821] cursor-pointer"
                >
                  Clear trace
                </button>
              )}
            </div>
            <svg
              viewBox="0 0 680 140"
              className="w-full h-36 rounded-lg border border-[#DFE4EC] bg-[#FAFBFD]"
              role="img"
              aria-label="Live pitch cents deviation history over time"
            >
              {/* In-tune band */}
              <rect
                x={0}
                y={70 - (tolerance / 50) * 56}
                width={680}
                height={(tolerance / 50) * 112}
                fill="rgba(4, 120, 87, 0.08)"
              />
              {/* Reference lines */}
              <line x1={0} y1={14} x2={680} y2={14} stroke="#E2E8F0" strokeDasharray="3,3" />
              <line x1={0} y1={70} x2={680} y2={70} stroke="#64748B" strokeWidth={1} strokeOpacity={0.6} />
              <line x1={0} y1={126} x2={680} y2={126} stroke="#E2E8F0" strokeDasharray="3,3" />

              <text x={8} y={24} fontSize={9.5} fontFamily="IBM Plex Mono, monospace" fill="#525D70">
                +50¢
              </text>
              <text x={8} y={66} fontSize={9.5} fontFamily="IBM Plex Mono, monospace" fill="#047857">
                0¢
              </text>
              <text x={8} y={122} fontSize={9.5} fontFamily="IBM Plex Mono, monospace" fill="#525D70">
                -50¢
              </text>

              {trace.length > 1 ? (
                <polyline
                  fill="none"
                  stroke="#1D4ED8"
                  strokeWidth={2}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                  points={polylinePoints}
                />
              ) : (
                <text
                  x={340}
                  y={74}
                  fontSize={12}
                  textAnchor="middle"
                  fill="#64748B"
                >
                  {isListening ? 'Draw a steady bow to see your pitch contour & vibrato waves' : 'Start microphone to monitor pitch stability'}
                </text>
              )}
            </svg>
          </div>
        </div>

        {/* Open-String Tuning Deck */}
        <div className="bg-white rounded-xl border border-[#DFE4EC] p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#141821]">
                Open Strings &amp; Reference Drones
              </h2>
              <p className="text-xs text-[#525D70] mt-0.5">
                Lock target string or sustain a pure resonant drone while tuning pegs and fine tuners
              </p>
            </div>
            {selectedString && (
              <button
                type="button"
                onClick={() => setSelectedString(null)}
                className="text-xs font-medium text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Auto-detect note
              </button>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs font-medium text-[#525D70]">
            Tuning
            <select
              value={tuning}
              onChange={(e) => {
                setSelectedString(null);
                onTuningChange(e.target.value as TuningId);
              }}
              className="border border-[#D7DEEA] rounded-md bg-white text-[#141821] px-2 py-1 cursor-pointer"
            >
              {Object.entries(TUNINGS).map(([id, t]) => (
                <option key={id} value={id}>{t.label}</option>
              ))}
            </select>
          </label>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {getOpenStrings(tuning).map((str) => {
              const freq = pitchToFreq(str.pitch, temperament, a4);
              const isLocked = selectedString === str.pitch;
              const isDroning = activeDrone === str.pitch;
              return (
                <div
                  key={str.pitch}
                  className={`rounded-lg border p-4 transition-colors ${
                    isLocked ? 'border-[#1D4ED8] bg-[#EFF6FF]/60' : 'border-[#DFE4EC] bg-[#FAFBFD]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedString(isLocked ? null : str.pitch);
                      onPlayStringPreview(str.pitch);
                    }}
                    className="w-full text-left cursor-pointer"
                  >
                    <div className="font-display text-2xl font-semibold text-[#141821]">
                      {str.pitch}
                    </div>
                    <div className="text-xs font-mono text-[#525D70] tabular-nums mt-0.5">
                      {freq.toFixed(1)} Hz
                    </div>
                  </button>
                  <div className="mt-3 pt-2.5 border-t border-[#E2E8F0] flex items-center justify-between">
                    <span className="text-[11px] text-[#525D70]">{str.label}</span>
                    <button
                      type="button"
                      onClick={() => onToggleDrone(str.pitch)}
                      className={`inline-flex items-center gap-1 px-2 py-1 rounded text-[11px] font-semibold transition-colors cursor-pointer ${
                        isDroning
                          ? 'bg-[#1D4ED8] text-white'
                          : 'bg-white border border-[#D7DEEA] text-[#141821] hover:border-[#1D4ED8]'
                      }`}
                    >
                      {isDroning ? <Volume2 className="w-3 h-3" /> : <VolumeX className="w-3 h-3" />}
                      <span>{isDroning ? 'On' : 'Drone'}</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Calibration Panel */}
      <aside className="lg:col-span-4 bg-white rounded-xl border border-[#DFE4EC] p-6 space-y-5">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#141821]">
            DSP Calibration
          </h2>
          <p className="text-xs text-[#525D70] mt-0.5">
            Adjust orchestra tuning pitch, scale temperament, and mic sensitivity
          </p>
        </div>

        <div className="space-y-4">
          {/* A4 reference */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="a4-slider" className="text-xs font-semibold text-[#141821]">
                Concert Pitch A4
              </label>
              <span className="font-mono text-xs font-semibold text-[#1D4ED8] tabular-nums">
                {a4} Hz
              </span>
            </div>
            <input
              id="a4-slider"
              type="range"
              min={432}
              max={446}
              step={1}
              value={a4}
              onChange={(e) => onCalibrationChange({ a4Reference: Number(e.target.value) })}
              className="studio-slider w-full"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#525D70] mt-1">
              <span>432 Hz</span>
              <button
                type="button"
                onClick={() => onCalibrationChange({ a4Reference: 440 })}
                className="text-[#1D4ED8] hover:underline cursor-pointer"
              >
                Reset 440 Hz
              </button>
              <span>446 Hz</span>
            </div>
          </div>

          {/* Temperament */}
          <div>
            <div className="text-xs font-semibold text-[#141821] mb-1.5">
              Intonation System
            </div>
            <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-[#F1F4F8] border border-[#DFE4EC]">
              <button
                type="button"
                onClick={() => onCalibrationChange({ temperament: 'equal' })}
                className={`py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  temperament === 'equal'
                    ? 'bg-white text-[#141821] shadow-sm'
                    : 'text-[#525D70] hover:text-[#141821]'
                }`}
              >
                Equal (ET)
              </button>
              <button
                type="button"
                onClick={() => onCalibrationChange({ temperament: 'just' })}
                className={`py-1.5 px-2.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                  temperament === 'just'
                    ? 'bg-white text-[#141821] shadow-sm'
                    : 'text-[#525D70] hover:text-[#141821]'
                }`}
              >
                Just (G Maj)
              </button>
            </div>
            <p className="text-[11px] text-[#525D70] mt-1.5 leading-relaxed">
              {temperament === 'just'
                ? 'Just Intonation aligns B (5/4), D (3/2), E (5/3), and F♯ (15/8) for beatless open-string resonance in G major.'
                : 'Equal Temperament divides each octave into 12 equal semitones (matching piano accompaniment).'}
            </p>
          </div>

          {/* In-tune tolerance */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="tol-slider" className="text-xs font-semibold text-[#141821]">
                In-Tune Window
              </label>
              <span className="font-mono text-xs font-semibold text-[#141821] tabular-nums">
                ±{tolerance}¢
              </span>
            </div>
            <input
              id="tol-slider"
              type="range"
              min={5}
              max={22}
              step={1}
              value={tolerance}
              onChange={(e) => onCalibrationChange({ centsTolerance: Number(e.target.value) })}
              className="studio-slider w-full"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#525D70] mt-1">
              <span>±5¢ Strict</span>
              <span>±12¢ Standard</span>
              <span>±22¢ Beginner</span>
            </div>
          </div>

          {/* Noise gate */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="gate-slider" className="text-xs font-semibold text-[#141821]">
                Microphone Gate
              </label>
              <span className="font-mono text-xs font-semibold text-[#141821] tabular-nums">
                {(rmsGate * 1000).toFixed(0)} mV
              </span>
            </div>
            <input
              id="gate-slider"
              type="range"
              min={0.004}
              max={0.04}
              step={0.002}
              value={rmsGate}
              onChange={(e) => onCalibrationChange({ sensitivityRms: Number(e.target.value) })}
              className="studio-slider w-full"
            />
            <p className="text-[11px] text-[#525D70] mt-1">
              Raise slightly if background fan or metronome clicks trigger false notes.
            </p>
          </div>

          {/* Tone.js Violin Isolation Filter */}
          <div className="pt-3 border-t border-[#ECEFF4]">
            <div className="flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-semibold text-[#141821]">
                  Violin Bandpass Filter
                </div>
                <p className="text-[11px] text-[#525D70] mt-0.5">
                  Isolates 150 Hz–2.15 kHz via Tone.Filter to cut rumble and bow hiss.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onCalibrationChange({ micBandpass: !micBandpass })}
                className={`px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  micBandpass
                    ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                    : 'bg-white border-[#D7DEEA] text-[#525D70]'
                }`}
              >
                {micBandpass ? 'On' : 'Bypass'}
              </button>
            </div>
          </div>

          {/* Tone.js Chamber Reverb */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="reverb-slider" className="text-xs font-semibold text-[#141821]">
                Chamber Reverb (Synth &amp; Drone)
              </label>
              <span className="font-mono text-xs font-semibold text-[#141821] tabular-nums">
                {Math.round(reverbWet * 100)}%
              </span>
            </div>
            <input
              id="reverb-slider"
              type="range"
              min={0}
              max={0.45}
              step={0.01}
              value={reverbWet}
              onChange={(e) => onCalibrationChange({ reverbWet: Number(e.target.value) })}
              className="studio-slider w-full"
            />
            <div className="flex justify-between text-[10px] font-mono text-[#525D70] mt-1">
              <span>Dry</span>
              <span>Recital Hall</span>
            </div>
          </div>
        </div>
      </aside>
    </div>
  );
};
