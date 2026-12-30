import React from 'react';
import { centsBetween, classifyCents, formatCents, pitchToFreq } from '../audio/musicTheory';
import type { PitchReading, Temperament } from '../types/music';
import { Check, ArrowDown, ArrowUp, Mic, MicOff } from 'lucide-react';

interface PitchGaugeProps {
  reading: PitchReading | null;
  targetPitch?: string | null;
  isListening: boolean;
  rmsLevel: number;
  dbFs?: number | null;
  temperament: Temperament;
  a4: number;
  tolerance: number;
  compact?: boolean;
  onToggleMic?: () => void;
  showVibrato?: boolean;
  autoFollow?: boolean;
}

export const PitchGauge: React.FC<PitchGaugeProps> = ({
  reading,
  targetPitch,
  isListening,
  rmsLevel,
  dbFs,
  temperament,
  a4,
  tolerance,
  compact = false,
  onToggleMic,
  showVibrato = false,
  autoFollow = false,
}) => {
  const hasReading = Boolean(reading && reading.confidence >= 0.72);

  // If a targetPitch is active and we have a reading, show deviation from target (clamped +/-50 for meter)
  let displayedCents = 0;
  let effectiveFreqTarget = 0;
  let octaveDiffLabel: string | null = null;

  if (reading) {
    if (targetPitch) {
      effectiveFreqTarget = pitchToFreq(targetPitch, temperament, a4);
      const rawDiff = centsBetween(reading.frequency, effectiveFreqTarget);
      displayedCents = rawDiff;
      if (rawDiff > 650) octaveDiffLabel = 'Octave high';
      else if (rawDiff < -650) octaveDiffLabel = 'Octave low';
    } else {
      displayedCents = temperament === 'just' ? reading.centsJust : reading.centsEqual;
      effectiveFreqTarget = temperament === 'just' ? reading.targetFreqJust : reading.targetFreqEqual;
    }
  }

  const clampedMeterCents = Math.max(-50, Math.min(50, displayedCents));
  const meterPercent = ((clampedMeterCents + 50) / 100) * 100;

  const statusInfo = hasReading ? classifyCents(displayedCents, tolerance) : null;

  const accentHex =
    statusInfo?.status === 'in-tune'
      ? '#047857'
      : statusInfo?.status === 'close'
      ? '#B45309'
      : statusInfo?.status === 'off'
      ? '#B91C1C'
      : '#525D70';

  const statusBg =
    statusInfo?.status === 'in-tune'
      ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
      : statusInfo?.status === 'close'
      ? 'bg-amber-50 text-amber-800 border-amber-200'
      : statusInfo?.status === 'off'
      ? 'bg-red-50 text-red-800 border-red-200'
      : 'bg-slate-50 text-[#525D70] border-[#DFE4EC]';

  // Tolerance zone visual width on the -50..+50 scale
  const tolLeft = ((50 - tolerance) / 100) * 100;
  const tolWidth = ((tolerance * 2) / 100) * 100;

  return (
    <div className={compact ? 'p-4' : 'p-6'}>
      <div className="flex items-start justify-between gap-3 mb-3">
        <div>
          <div className="text-xs font-medium text-[#525D70]">
            {targetPitch
              ? `Target Pitch${autoFollow ? ' · Auto-follow' : ''} · ${temperament === 'just' ? 'Just (G Maj)' : 'Equal'}`
              : `Live Tuner · A4 = ${a4} Hz`}
          </div>
          <div className="flex items-baseline gap-2.5 mt-0.5">
            <span
              className={`font-display font-semibold tracking-tight tabular-nums ${compact ? 'text-4xl' : 'text-6xl'}`}
              style={{ color: hasReading ? accentHex : '#141821' }}
            >
              {hasReading && reading ? reading.noteName : '—'}
            </span>
            {targetPitch && (
              <span className="text-xs font-mono text-[#525D70] tabular-nums">
                target <strong className="text-[#141821]">{targetPitch}</strong>
              </span>
            )}
          </div>
        </div>

        <div className="text-right">
          <div className="font-mono text-xs text-[#525D70] tabular-nums">
            {hasReading && reading ? `${reading.frequency.toFixed(1)} Hz` : isListening ? 'Listening…' : 'Mic off'}
          </div>
          <div className="font-mono text-sm font-semibold tabular-nums mt-0.5" style={{ color: hasReading ? accentHex : '#525D70' }}>
            {hasReading ? formatCents(displayedCents) : '0¢'}
          </div>
        </div>
      </div>

      {/* Linear high-precision cents meter */}
      <div className="relative pt-2 pb-1">
        <div className="relative h-7 rounded-md bg-[#F1F4F8] border border-[#DFE4EC] overflow-hidden">
          {/* In-tune tolerance zone */}
          <div
            className="absolute top-0 bottom-0 bg-emerald-100/80 border-x border-emerald-300/70"
            style={{ left: `${tolLeft}%`, width: `${tolWidth}%` }}
          />
          {/* Tick marks */}
          {[-40, -30, -20, -10, 0, 10, 20, 30, 40].map((tick) => {
            const left = ((tick + 50) / 100) * 100;
            return (
              <div
                key={tick}
                className={tick === 0 ? 'absolute top-0 bottom-0 w-px bg-[#141821]/70' : 'absolute bottom-0 h-2 w-px bg-[#94A3B8]/60'}
                style={{ left: `${left}%` }}
              />
            );
          })}

          {/* Moving pitch indicator needle */}
          {hasReading && (
            <div
              className="absolute top-0 bottom-0 w-1 -translate-x-1/2 rounded-full transition-transform duration-75"
              style={{
                left: `${meterPercent}%`,
                backgroundColor: accentHex,
              }}
            />
          )}
        </div>

        <div className="flex justify-between mt-1 font-mono text-[10px] text-[#525D70] tabular-nums">
          <span>-50¢ ♭</span>
          <span>-{tolerance}¢</span>
          <span className="font-semibold text-[#141821]">0¢</span>
          <span>+{tolerance}¢</span>
          <span>+50¢ ♯</span>
        </div>
      </div>

      {/* Explicit semantic status indicator (never color alone) */}
      <div className="flex items-center justify-between gap-2 mt-3">
        <div className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${statusBg}`}>
          {!isListening ? (
            <>
              <MicOff className="w-3.5 h-3.5" />
              <span>Microphone paused</span>
            </>
          ) : !hasReading ? (
            <>
              <Mic className="w-3.5 h-3.5" />
              <span>Play a note to measure pitch</span>
            </>
          ) : statusInfo?.status === 'in-tune' ? (
            <>
              <Check className="w-3.5 h-3.5" />
              <span>{octaveDiffLabel || statusInfo.label}</span>
            </>
          ) : displayedCents < 0 ? (
            <>
              <ArrowDown className="w-3.5 h-3.5" />
              <span>{octaveDiffLabel || statusInfo?.label || 'Flat'}</span>
            </>
          ) : (
            <>
              <ArrowUp className="w-3.5 h-3.5" />
              <span>{octaveDiffLabel || statusInfo?.label || 'Sharp'}</span>
            </>
          )}
        </div>

        {onToggleMic && !isListening && (
          <button
            type="button"
            onClick={onToggleMic}
            className="text-xs font-semibold text-[#1D4ED8] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
          >
            Enable Mic
          </button>
        )}
      </div>

      {/* Signal level & optional live vibrato speed */}
      <div className="mt-3 pt-2.5 border-t border-[#ECEFF4] flex items-center justify-between gap-4">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <span className="text-[11px] text-[#525D70] whitespace-nowrap">Signal</span>
          <div className="flex-1 h-1.5 bg-[#E6EAF2] rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-75"
              style={{
                width: `${Math.min(100, Math.round(rmsLevel * 100))}%`,
                backgroundColor: hasReading ? accentHex : '#64748B',
              }}
            />
          </div>
          {isListening && typeof dbFs === 'number' && (
            <span className="font-mono text-[10px] text-[#525D70] tabular-nums whitespace-nowrap">
              {dbFs.toFixed(0)} dB
            </span>
          )}
        </div>
        {(showVibrato || reading?.vibratoHz) && (
          <div className="text-[11px] font-mono tabular-nums text-[#6D28D9] whitespace-nowrap">
            Vib: <strong>{reading?.vibratoHz ? `${reading.vibratoHz.toFixed(1)} Hz` : '—'}</strong>
            {reading?.vibratoWidthCents ? ` (${Math.round(reading.vibratoWidthCents)}¢)` : ''}
          </div>
        )}
      </div>
    </div>
  );
};
