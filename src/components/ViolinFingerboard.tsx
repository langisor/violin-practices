import React from 'react';
import { resolveFingerboardPosition, getOpenStrings, TUNINGS, midiToNoteName, type TuningId, pitchToMidi } from '../audio/musicTheory';
import type { CompiledNoteEvent, PitchReading } from '../types/music';

interface ViolinFingerboardProps {
  targetNote: CompiledNoteEvent | null;
  livePitch: PitchReading | null;
  activeDrone: string | null;
  compact?: boolean;
  reverseStrings?: boolean;
  showHigherPositions?: boolean;
  onStringClick?: (pitch: string) => void;
  tuning: TuningId;
  onTuningChange: (tuning: TuningId) => void;
}

const STRING_COLORS = ['#64748B', '#475569', '#334155', '#1E293B'];
const STRING_THICKNESS = [2.6, 2.0, 1.5, 1.1]; // G thicker -> E thinner

export const ViolinFingerboard: React.FC<ViolinFingerboardProps> = ({
  targetNote,
  livePitch,
  activeDrone,
  compact = false,
  reverseStrings = false,
  showHigherPositions = false,
  onStringClick,
  tuning,
  onTuningChange,
}) => {
  const [showNotes, setShowNotes] = React.useState(true);
  const openStrings = getOpenStrings(tuning);
  const openMidis = openStrings.map((s) => s.midi);
  const maxSemitones = showHigherPositions ? (tuning === 'standard' ? 15 : 17) : 8; // 1st pos up to 8 semitones; 3-oct up to 15 (G6 on E)
  const width = 760;
  const height = 172;
  const nutX = 68;
  const endX = width - 26;
  const usableW = endX - nutX;

  // Approximate acoustic logarithmic spacing for violin fingerboard (nut -> bridge)
  const semiToX = (semi: number) => {
    const ratio = 1 - Math.pow(2, -semi / 12);
    const maxRatio = 1 - Math.pow(2, -maxSemitones / 12);
    return nutX + (ratio / maxRatio) * usableW;
  };

  // String Y coordinates (G bottom, E top — matching standard player tab view)
  const stringY = (idx: number) => reverseStrings ? 26 + idx * 34 : 128 - idx * 34;

  const targetPos =
    targetNote && targetNote.pitch
      ? resolveFingerboardPosition(targetNote.pitch, targetNote.f, targetNote.pos, targetNote.str, tuning)
      : null;

  if (compact) {
    const targetX = targetPos && targetPos.semitonesFromOpen > 0
      ? 12 + ((1 - Math.pow(2, -targetPos.semitonesFromOpen / 12)) /
          (1 - Math.pow(2, -maxSemitones / 12))) * 136
      : 12;
    const targetY = targetPos
      ? reverseStrings
        ? 10 + targetPos.stringIndex * 11.5
        : 44.5 - targetPos.stringIndex * 11.5
      : 0;

    return (
      <svg
        viewBox="0 0 160 56"
        className="block h-auto w-full rounded-md"
        role="img"
        aria-label={`Fingerboard target ${targetNote?.pitch ?? 'none'}`}
      >
        <rect x={3} y={3} width={154} height={50} rx={5} fill="#1E2430" />
        {[10, 21.5, 33, 44.5].map((y) => (
          <line key={`string-${y}`} x1={6} y1={y} x2={154} y2={y} stroke="#D6DCE8" strokeOpacity={0.55} strokeWidth={0.7} />
        ))}
        {[2, 4, 5, 7].map((semitone) => {
          const x = 12 + ((1 - Math.pow(2, -semitone / 12)) /
            (1 - Math.pow(2, -maxSemitones / 12))) * 136;
          return (
            <line
              key={`position-${semitone}`}
              x1={x}
              y1={5}
              x2={x}
              y2={51}
              stroke="#FFFFFF"
              strokeOpacity={0.2}
              strokeWidth={0.7}
            />
          );
        })}
        {targetPos && targetPos.semitonesFromOpen <= maxSemitones && (
          <circle
            cx={targetX}
            cy={targetY}
            r={5}
            fill={targetNote?.isGhost ? '#FFFFFF' : '#1D4ED8'}
            stroke={targetNote?.isGhost ? '#60A5FA' : '#FFFFFF'}
            strokeWidth={1.5}
          />
        )}
      </svg>
    );
  }

  // Show live pitch dot on the matching string (prefer target string if within range)
  let liveMarker: { x: number; y: number; noteName: string } | null = null;
  if (livePitch) {
    let sIdx = 0;
    if (
      targetPos &&
      livePitch.midi >= openMidis[targetPos.stringIndex] &&
      livePitch.midi - openMidis[targetPos.stringIndex] <= maxSemitones
    ) {
      sIdx = targetPos.stringIndex;
    } else {
      openMidis.forEach((o, i) => { if (livePitch.midi >= o) sIdx = i; });
    }

    const floatSemi = Math.max(
      0,
      Math.min(maxSemitones + 0.3, livePitch.midi + livePitch.centsEqual / 100 - openMidis[sIdx])
    );
    liveMarker = {
      x: floatSemi <= 0.05 ? nutX - 10 : semiToX(floatSemi),
      y: stringY(sIdx),
      noteName: livePitch.noteName,
    };
  }

  // Subtle position tape guides (1st pos: 2 = 1st finger, 4 = High 2nd, 5 = 3rd, 7 = 4th/Octave)
  const tapes = showHigherPositions
    ? [
        { semi: 2, label: 'I (1)' },
        { semi: 5, label: '3' },
        { semi: 7, label: 'III (1)' },
        { semi: 10, label: 'VI (1)' },
        { semi: 12, label: 'Oct' },
      ]
    : [
        { semi: 1, label: '↓1' },
        { semi: 2, label: '1' },
        { semi: 3, label: '↓2' },
        { semi: 4, label: '↑2' },
        { semi: 5, label: '3' },
        { semi: 7, label: '4' },
      ];

  const isTargetG_Major = (midi: number) => {
    const deg = ((midi - 55) % 12 + 12) % 12;
    return [0, 2, 4, 5, 7, 9, 11].includes(deg);
  };

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-1.5 px-1">
        <div className="text-xs font-medium text-[#525D70] flex items-center gap-2">
          <span className="font-semibold text-[#141821]">Fingerboard Map</span>
          <span aria-hidden="true">·</span>
          <span>
            {targetPos
              ? `${targetPos.stringName} String · Pos ${targetPos.positionLabel} · Finger ${targetPos.fingerLabel}`
              : 'Select or play a note to inspect placement'}
          </span>
        </div>
        <div className="flex items-center gap-2 text-[11px]">
          <select
            aria-label="Violin tuning"
            value={tuning}
            onChange={(e) => onTuningChange(e.target.value as TuningId)}
            className="border border-[#D7DEEA] rounded-md bg-white text-[#141821] px-2 py-1 cursor-pointer"
          >
            {Object.entries(TUNINGS).map(([id, t]) => (
              <option key={id} value={id}>{t.label}</option>
            ))}
          </select>
          <button
            type="button"
            aria-pressed={showNotes}
            onClick={() => setShowNotes((v) => !v)}
            className="border border-[#D7DEEA] rounded-md bg-white text-[#141821] px-2 py-1 cursor-pointer"
          >
            {showNotes ? 'Hide notes' : 'Show notes'}
          </button>
        </div>
        <div className="hidden sm:flex items-center gap-3 text-[11px] text-[#525D70]">
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#1D4ED8]" /> Target
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block w-2.5 h-2.5 rounded-full bg-[#047857]" /> Live Pitch
          </span>
        </div>
      </div>

      {tuning !== 'standard' && (
        <p className="text-[11px] text-[#92400E] mb-1.5 px-1">
          Exercises keep their sounding pitches. Fingering on this map is recalculated; fingerings printed on the score are for standard tuning.
        </p>
      )}

      <div className="overflow-x-auto">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full min-w-[600px] h-auto block rounded-lg border border-[#DFE4EC] bg-[#FAFBFD]"
        role="group"
        aria-label={`Violin fingerboard strings tuned ${openStrings.map((s) => s.pitch).join(', ')}`}
      >
        {/* Subtle ebony-tinted fingerboard plane */}
        <rect x={nutX} y={12} width={endX - nutX + 12} height={142} rx={4} fill="#1E2430" opacity={0.94} />

        {/* Position guide markers (inlay lines) */}
        {tapes.map((t) => {
          const tx = semiToX(t.semi);
          return (
            <g key={t.semi}>
              <line
                x1={tx}
                y1={14}
                x2={tx}
                y2={152}
                stroke="rgba(255,255,255,0.16)"
                strokeWidth={1}
                strokeDasharray={t.semi === 7 || t.semi === 12 ? undefined : '2,3'}
              />
              <text
                x={tx}
                y={167}
                fontSize={9.5}
                fontFamily="IBM Plex Mono, monospace"
                fontWeight={500}
                textAnchor="middle"
                fill="#525D70"
              >
                {t.label}
              </text>
            </g>
          );
        })}

        {/* Nut */}
        <rect x={nutX - 4} y={12} width={5} height={142} rx={1} fill="#E5E7EB" />

        {/* 4 Strings */}
        {openStrings.map((s) => {
          const y = stringY(s.stringIndex);
          const isDrone = activeDrone === s.pitch;
          return (
            <g key={s.pitch}>
              {/* Open string clickable label */}
              <g
                onClick={() => onStringClick?.(s.pitch)}
                className={onStringClick ? 'cursor-pointer' : undefined}
              >
                <rect x={8} y={y - 10} width={44} height={20} rx={4} fill={isDrone ? '#EFF6FF' : '#FFFFFF'} stroke={isDrone ? '#1D4ED8' : '#D7DEEA'} strokeWidth={1} />
                <text
                  x={30}
                  y={y + 3.8}
                  fontSize={10.5}
                  fontFamily="IBM Plex Mono, monospace"
                  fontWeight={600}
                  textAnchor="middle"
                  fill={isDrone ? '#1D4ED8' : '#141821'}
                >
                  {s.pitch}
                </text>
              </g>

              {/* String wire */}
              <line
                x1={nutX}
                y1={y}
                x2={endX + 12}
                y2={y}
                stroke={isDrone ? '#93C5FD' : '#D6DCE8'}
                strokeOpacity={isDrone ? 1 : 0.72}
                strokeWidth={STRING_THICKNESS[s.stringIndex]}
              />

              {/* Every semitone: click to hear; G major notes are brighter */}
              {Array.from({ length: maxSemitones }).map((_, i) => {
                const midi = s.midi + i + 1;
                const name = midiToNoteName(midi);
                const inKey = isTargetG_Major(midi);
                const samePitch = !!targetNote?.pitch && midi === pitchToMidi(targetNote.pitch);
                const cx = semiToX(i + 1);
                return (
                  <g key={i} onClick={() => onStringClick?.(name)} className="cursor-pointer">
                    <title>{`${name} on ${s.label}`}</title>
                    <circle cx={cx} cy={y} r={9} fill="transparent" />
                    {(showNotes || samePitch) && (
                      <>
                        <circle cx={cx} cy={y} r={showHigherPositions ? 7.5 : 9}
                          fill={inKey ? '#E2E8F0' : '#334155'}
                          stroke={samePitch ? '#60A5FA' : 'none'} strokeWidth={2.5} />
                        <text x={cx} y={y + 2.8} fontSize={showHigherPositions ? 7 : 8} fontWeight={600}
                          textAnchor="middle" fill={inKey ? '#141821' : '#CBD5E1'}>
                          {name.replace(/-?\d$/, '')}
                        </text>
                      </>
                    )}
                    {!showNotes && !samePitch && inKey && <circle cx={cx} cy={y} r={2.1} fill="rgba(255,255,255,0.3)" />}
                  </g>
                );
              })}
            </g>
          );
        })}

        {/* Open-string note marker when target is open string */}
        {targetPos && targetPos.semitonesFromOpen === 0 && (
          <g>
            <circle
              cx={nutX - 10}
              cy={stringY(targetPos.stringIndex)}
              r={8.5}
              fill="#1D4ED8"
              stroke="#FFFFFF"
              strokeWidth={1.6}
            />
            <text
              x={nutX - 10}
              y={stringY(targetPos.stringIndex) + 3.2}
              fontSize={9}
              fontWeight={700}
              textAnchor="middle"
              fill="#FFFFFF"
            >
              0
            </text>
          </g>
        )}

        {/* Stopped target note marker */}
        {targetPos && targetPos.semitonesFromOpen > 0 && targetPos.semitonesFromOpen <= maxSemitones && (
          <g>
            <circle
              cx={semiToX(targetPos.semitonesFromOpen)}
              cy={stringY(targetPos.stringIndex)}
              r={9.5}
              fill={targetNote?.isGhost ? '#FFFFFF' : '#1D4ED8'}
              stroke={targetNote?.isGhost ? '#60A5FA' : '#FFFFFF'}
              strokeWidth={1.8}
            />
            <text
              x={semiToX(targetPos.semitonesFromOpen)}
              y={stringY(targetPos.stringIndex) + 3.4}
              fontSize={9}
              fontWeight={700}
              textAnchor="middle"
              fill={targetNote?.isGhost ? '#1D4ED8' : '#FFFFFF'}
            >
              {targetPos.fingerLabel.replace('♦', '')}
            </text>
          </g>
        )}

        {/* Drone note overlay from exercise (e.g. B1) */}
        {targetNote?.drone && (() => {
          const openIdx = openStrings.findIndex((s) => s.pitch === targetNote.drone);
          if (openIdx === -1) return null;
          return (
            <circle
              cx={nutX - 10}
              cy={stringY(openIdx)}
              r={7}
              fill="none"
              stroke="#60A5FA"
              strokeWidth={2}
            />
          );
        })()}

        {/* Live detected violin pitch indicator */}
        {liveMarker && (
          <g className="transition-transform duration-75">
            <circle
              cx={liveMarker.x}
              cy={liveMarker.y}
              r={6.5}
              fill="#10B981"
              fillOpacity={0.92}
              stroke="#FFFFFF"
              strokeWidth={1.5}
            />
            <title>{`Detected: ${liveMarker.noteName}`}</title>
          </g>
        )}
      </svg>
      </div>
    </div>
  );
};

// Keep STRING_COLORS referenced cleanly for potential future use or export
export { STRING_COLORS, midiToNoteName };
