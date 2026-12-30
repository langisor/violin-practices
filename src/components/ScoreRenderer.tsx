import React, { useMemo } from 'react';
import { resolveFingerboardPosition } from '../audio/musicTheory';
import {
  isBeamGroup,
  type NoteEvaluation,
  type ScoreBeamGroup,
  type ScoreNote,
  type ScoreSlur,
  type ScoreSystem,
} from '../types/music';

const STAFF_STEP = 4.5; // half-space in px (staff height = 36px)
const LETTER_BASE: Record<string, number> = { C: -2, D: -1, E: 0, F: 1, G: 2, A: 3, B: 4 };

function pitchToStep(pitch: string): number {
  const m = /^([A-G])([#b]?)(\d)$/.exec(pitch);
  if (!m) return 0;
  const oct = parseInt(m[3], 10);
  return LETTER_BASE[m[1]] + (oct - 4) * 7;
}

interface ComputedNote extends ScoreNote {
  x: number;
  y: number;
  step: number;
  groupIdx: number | null;
  systemNoteIndex: number;
  flatIndex: number;
  stemUp: boolean;
  stringIndex: number;
  isOpenString: boolean;
  isOctave: boolean;
}

interface ComputedGroup {
  grp: ScoreBeamGroup;
  arr: ComputedNote[];
  stemUp: boolean;
  slope: number;
  b1x: number;
  b1y: number;
  b2x: number;
  b2y: number;
  stemPoints: Array<{ sx: number; by: number; n: ComputedNote }>;
}

interface ComputedRest {
  x: number;
  rest: 'w' | 'h' | 'q';
  cue?: string;
}

interface ComputedMeasure {
  mX: number;
  mW: number;
  barEndX: number;
  zone?: string;
  zoneColor?: string;
  barline: 'single' | 'repeat-end' | 'final';
  notes: ComputedNote[];
  rests: ComputedRest[];
  groups: ComputedGroup[];
}

interface ScoreRendererProps {
  system: ScoreSystem;
  systemStartFlatIndex: number;
  activeFlatIndex: number | null;
  selectedFlatIndex: number | null;
  displayTempo?: number | string;
  evaluations?: Record<number, NoteEvaluation>;
  onNoteClick?: (note: ScoreNote, flatIndex: number) => void;
}

const EVAL_COLOR: Record<string, string> = {
  'in-tune': '#047857',
  close: '#B45309',
  off: '#B91C1C',
};

const STRING_NAMES = ['G', 'D', 'A', 'E'] as const;
const STRING_COLORS = ['#0F766E', '#1D4ED8', '#B45309', '#7C3AED'];
const OCTAVE_COLOR = '#7C3AED';

function getStringHint(str?: string): string | undefined {
  return str?.match(/(?:^|\b)(?:sul\s+)?([gdae])(?:\s+str(?:ing)?)?\b/i)?.[1].toUpperCase();
}

function isVisuallyEncodedStringCue(str?: string): boolean {
  return !!str && (getStringHint(str) !== undefined || /octave|open\s+[gdae]/i.test(str));
}

function getNoteColor(
  note: ComputedNote,
  evaluation: NoteEvaluation | undefined,
  isActive: boolean
): string {
  if (evaluation && evaluation.status !== 'pending' && evaluation.status !== 'skipped') {
    return EVAL_COLOR[evaluation.status] || '#14171f';
  }
  return isActive ? '#1D4ED8' : STRING_COLORS[note.stringIndex] || '#14171f';
}

export const ScoreRenderer: React.FC<ScoreRendererProps> = ({
  system,
  systemStartFlatIndex,
  activeFlatIndex,
  selectedFlatIndex,
  displayTempo,
  evaluations = {},
  onNoteClick,
}) => {
  const layout = useMemo(() => {
    const width = 940;
    const topPad = (system.topPad ?? 52) + 12;
    const bottomPad = (system.bottomPad ?? 44) + 12;
    const staffTop = topPad;
    const height = staffTop + 36 + bottomPad;

    let cursor = 16;
    const clefX = cursor;
    cursor += 32;
    const sharpX = cursor;
    cursor += 15;
    const timeSigX = cursor + 6;
    if (system.timeSig) {
      cursor += 24;
    } else {
      cursor += 8;
    }
    const tempoX = clefX + 5.3;

    const startX = cursor + 14;
    const endX = width - 26;
    const totalAvail = endX - startX;

    const weights = system.measures.map(
      (m) => m.weight || m.items.reduce((acc, it) => acc + (isBeamGroup(it) ? it.notes.length : 1), 0)
    );
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    const allNotes: ComputedNote[] = [];
    const measures: ComputedMeasure[] = [];

    let mX = startX;
    let sysNoteIdx = 0;

    system.measures.forEach((m, mIdx) => {
      const mW = (weights[mIdx] / totalWeight) * totalAvail;
      const barEndX = mX + mW;

      const slots: Array<{ note: ScoreNote; group: ScoreBeamGroup | null; groupIdx: number | null }> = [];
      let localGrpIdx = 0;
      m.items.forEach((item) => {
        if (isBeamGroup(item)) {
          const gi = localGrpIdx++;
          item.notes.forEach((n) => slots.push({ note: n, group: item, groupIdx: gi }));
        } else {
          slots.push({ note: item, group: null, groupIdx: null });
        }
      });

      const padL = 16;
      const padR = 16;
      const usableW = mW - padL - padR;

      const notes: ComputedNote[] = [];
      const rests: ComputedRest[] = [];

      slots.forEach((slot, sIdx) => {
        const nx =
          slots.length === 1
            ? slot.note.rest === 'w'
              ? mX + mW * 0.5
              : mX + mW * 0.38
            : mX + padL + (sIdx / Math.max(1, slots.length - 1)) * usableW;

        if (slot.note.rest) {
          rests.push({ x: nx, rest: slot.note.rest, cue: slot.note.cue });
          return;
        }
        const pitch = slot.note.p || 'G3';
        const step = pitchToStep(pitch);
        const ny = staffTop + (8 - step) * STAFF_STEP;
        const position = resolveFingerboardPosition(pitch, slot.note.f, slot.note.pos, getStringHint(slot.note.str));
        const isOctave =
          /octave/i.test(slot.note.str || '') ||
          (!!slot.note.drone && Math.abs(step - pitchToStep(slot.note.drone)) === 7);
        const octaveString = isOctave && slot.note.drone
          ? resolveFingerboardPosition(slot.note.drone, '0').stringIndex
          : position.stringIndex;
        const ni: ComputedNote = {
          ...slot.note,
          p: pitch,
          x: nx,
          y: ny,
          step,
          groupIdx: slot.groupIdx,
          systemNoteIndex: sysNoteIdx,
          flatIndex: systemStartFlatIndex + sysNoteIdx,
          stemUp: step < 4,
          stringIndex: octaveString,
          isOpenString: slot.note.f === '0' || position.semitonesFromOpen === 0,
          isOctave,
        };
        sysNoteIdx++;
        notes.push(ni);
        allNotes.push(ni);
      });

      const groupBuckets = new Map<number, { grp: ScoreBeamGroup; arr: ComputedNote[] }>();
      notes.forEach((ni) => {
        if (ni.groupIdx !== null) {
          const slot = slots.find((s) => s.groupIdx === ni.groupIdx);
          if (slot && slot.group) {
            if (!groupBuckets.has(ni.groupIdx)) {
              groupBuckets.set(ni.groupIdx, { grp: slot.group, arr: [] });
            }
            groupBuckets.get(ni.groupIdx)!.arr.push(ni);
          }
        }
      });

      const groups: ComputedGroup[] = [];
      groupBuckets.forEach(({ grp, arr }) => {
        const avgStep = arr.reduce((a, b) => a + b.step, 0) / arr.length;
        const stemUp = avgStep < 4;
        arr.forEach((n) => {
          n.stemUp = stemUp;
        });

        const first = arr[0];
        const last = arr[arr.length - 1];
        const dx = Math.max(1, last.x - first.x);
        const rawSlope = (last.y - first.y) / dx;
        const slope = Math.max(-0.22, Math.min(0.22, rawSlope));
        const midX = (first.x + last.x) / 2;
        const avgY = arr.reduce((a, b) => a + b.y, 0) / arr.length;

        let offset = stemUp ? -28 : 28;
        arr.forEach((n) => {
          const beamAtN = avgY + offset + (n.x - midX) * slope;
          if (stemUp && beamAtN > n.y - 24) {
            offset -= beamAtN - (n.y - 24);
          } else if (!stemUp && beamAtN < n.y + 24) {
            offset += n.y + 24 - beamAtN;
          }
        });

        const stemPoints = arr.map((n) => {
          const sx = stemUp ? n.x + 4.8 : n.x - 4.8;
          const by = avgY + offset + (sx - midX) * slope;
          return { sx, by, n };
        });

        const b1 = stemPoints[0];
        const b2 = stemPoints[stemPoints.length - 1];
        groups.push({
          grp,
          arr,
          stemUp,
          slope,
          b1x: b1.sx,
          b1y: b1.by,
          b2x: b2.sx,
          b2y: b2.by,
          stemPoints,
        });
      });

      measures.push({
        mX,
        mW,
        barEndX,
        zone: m.zone,
        zoneColor: m.zoneColor,
        barline: m.barline || 'single',
        notes,
        rests,
        groups,
      });

      mX = barEndX;
    });

    return { width, height, staffTop, clefX, sharpX, timeSigX, tempoX, allNotes, measures };
  }, [system, systemStartFlatIndex]);

  const { width, height, staffTop, clefX, sharpX, timeSigX, tempoX, allNotes, measures } = layout;

  const activeNote = allNotes.find((n) => n.flatIndex === activeFlatIndex) || null;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="score-svg select-none"
      role="img"
      aria-label="Interactive violin music notation"
    >
      {/* Active playback vertical highlight band */}
      {activeNote && (
        <g>
          <rect
            x={activeNote.x - 13}
            y={staffTop - 16}
            width={26}
            height={68}
            rx={6}
            fill="rgba(29, 78, 216, 0.09)"
          />
          <line
            x1={activeNote.x}
            y1={staffTop - 18}
            x2={activeNote.x}
            y2={staffTop + 54}
            stroke="#1D4ED8"
            strokeWidth={1.4}
            strokeDasharray="3,2"
            opacity={0.55}
          />
        </g>
      )}

      {/* 5 Staff lines */}
      {[0, 1, 2, 3, 4].map((i) => (
        <line
          key={i}
          x1={12}
          y1={staffTop + i * 9}
          x2={width - 18}
          y2={staffTop + i * 9}
          stroke="#2b3240"
          strokeWidth={1.05}
        />
      ))}
      <line x1={12} y1={staffTop} x2={12} y2={staffTop + 36} stroke="#14171f" strokeWidth={1.4} />

      {/* Treble clef */}
      <g transform={`translate(${clefX}, ${staffTop})`}>
        <path
          d="M 14.5 29.5 C 10.5 29.5, 9.2 24.5, 11.5 21.5 C 14.2 18.2, 20.5 19.5, 22.0 25.2 C 23.5 31.2, 18.5 36.2, 11.5 36.2 C 4.5 36.2, 1.5 29.5, 3.2 21.5 C 5.2 12.0, 17.5 3.5, 18.5 -8.0 C 19.2 -15.5, 15.8 -19.5, 13.0 -18.5 C 10.2 -17.5, 9.8 -10.5, 11.2 -1.0 L 16.0 41.0 C 16.6 46.8, 13.5 50.5, 9.5 49.5 C 6.8 48.8, 6.2 45.8, 8.2 44.5"
          fill="none"
          stroke="#14171f"
          strokeWidth={2.15}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx={8.8} cy={46.2} r={2.3} fill="#14171f" />
        <path
          d="M 17.8 -12.0 C 18.5 -4.0, 7.5 7.5, 4.5 19.5"
          fill="none"
          stroke="#14171f"
          strokeWidth={1.2}
          strokeLinecap="round"
        />
      </g>

      {/* Key Signature: F# */}
      <g transform={`translate(${sharpX}, ${staffTop})`}>
        <line x1={-2.2} y1={-9.5} x2={-2.2} y2={10.5} stroke="#14171f" strokeWidth={1.25} />
        <line x1={2.2} y1={-10.5} x2={2.2} y2={9.5} stroke="#14171f" strokeWidth={1.25} />
        <line x1={-5} y1={-2.5} x2={5} y2={-5.2} stroke="#14171f" strokeWidth={2.4} />
        <line x1={-5} y1={4.8} x2={5} y2={2.1} stroke="#14171f" strokeWidth={2.4} />
      </g>

      {/* Time Signature */}
      {system.timeSig && (
        <g>
          <text
            x={timeSigX}
            y={staffTop + 16.5}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize={21}
            fontWeight={700}
            textAnchor="middle"
            fill="#14171f"
          >
            {system.timeSig[0]}
          </text>
          <text
            x={timeSigX}
            y={staffTop + 34.5}
            fontFamily="Georgia, 'Times New Roman', serif"
            fontSize={21}
            fontWeight={700}
            textAnchor="middle"
            fill="#14171f"
          >
            {system.timeSig[1]}
          </text>
        </g>
      )}

      {/* Tempo Mark */}
      {system.tempo && (
        <g transform={`translate(${tempoX}, ${staffTop - 42})`}>
          <ellipse cx={0} cy={0} rx={3.8} ry={2.7} transform="rotate(-20)" fill="#14171f" />
          <line x1={3.4} y1={-0.5} x2={3.4} y2={-13} stroke="#14171f" strokeWidth={1.3} />
          <text x={8} y={1.5} fontFamily="IBM Plex Mono, monospace" fontSize={9.5} fontWeight={500} fill="#64748B">
            {`= ${displayTempo ?? system.tempo.bpm}${system.tempo.label ? '  ' + system.tempo.label : ''}`}       
          </text>
        </g>
        

      )}


     
      {/* Measures */}
      {measures.map((m, mIdx) => (
        <g key={mIdx}>
          {/* Zone annotation */}
          {m.zone && (
            <text
              x={m.mX + 10}
              y={staffTop - 44}
              fontSize={9.5}
              fontWeight={700}
              fill={m.zoneColor || '#047857'}
            >
              {m.zone}
            </text>
          )}

          {/* Rests */}
          {m.rests.map((r, rIdx) => (
            <g key={`rest-${rIdx}`}>
              {r.rest === 'w' && <rect x={r.x - 7} y={staffTop + 9} width={14} height={4.8} fill="#14171f" />}
              {r.rest === 'h' && <rect x={r.x - 6.5} y={staffTop + 13.5} width={13} height={4.5} fill="#14171f" />}
              {r.rest === 'q' && (
                <path
                  d={`M ${r.x - 2} ${staffTop + 8} L ${r.x + 3} ${staffTop + 14} L ${r.x - 2.5} ${staffTop + 19} L ${r.x + 2.5} ${staffTop + 24} C ${r.x - 2} ${staffTop + 25}, ${r.x - 3.5} ${staffTop + 29}, ${r.x + 1} ${staffTop + 31}`}
                  fill="none"
                  stroke="#14171f"
                  strokeWidth={2.1}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}
              {r.cue && (
                <text
                  x={r.x}
                  y={staffTop - 11}
                  fontSize={9.3}
                  fontWeight={700}
                  textAnchor="middle"
                  fill="#6d28d9"
                >
                  {r.cue}
                </text>
              )}
            </g>
          ))}

          {/* Beams & beamed stems */}
          {m.groups.map((g, gIdx) => {
            const dir = g.stemUp ? 1 : -1;
            const gap = 6.5 * dir;
            const stubLen = 11;
            return (
              <g key={`grp-${gIdx}`}>
                {g.stemPoints.map((sp, spIdx) => (
                  <line
                    key={spIdx}
                    x1={sp.sx}
                    y1={sp.n.y}
                    x2={sp.sx}
                    y2={sp.by}
                    stroke={getNoteColor(
                      sp.n,
                      evaluations[sp.n.flatIndex],
                      sp.n.flatIndex === activeFlatIndex
                    )}
                    strokeWidth={1.2}
                  />
                ))}
                {/* Primary beam */}
                <polygon
                  points={`${g.b1x},${g.b1y} ${g.b2x},${g.b2y} ${g.b2x},${g.b2y + 4.2 * dir} ${g.b1x},${g.b1y + 4.2 * dir}`}
                  fill="#14171f"
                />
                {/* Secondary beam for 16ths */}
                {g.grp.beam === 16 && (
                  <polygon
                    points={`${g.b1x},${g.b1y + gap} ${g.b2x},${g.b2y + gap} ${g.b2x},${g.b2y + gap + 3.8 * dir} ${g.b1x},${g.b1y + gap + 3.8 * dir}`}
                    fill="#14171f"
                  />
                )}
                {/* Dotted stub right */}
                {g.grp.beam === 'dot-stub-right' && (
                  <polygon
                    points={`${g.b2x - stubLen},${g.b2y - stubLen * g.slope + gap} ${g.b2x},${g.b2y + gap} ${g.b2x},${g.b2y + gap + 3.8 * dir} ${g.b2x - stubLen},${g.b2y - stubLen * g.slope + gap + 3.8 * dir}`}
                    fill="#14171f"
                  />
                )}
                {/* Dotted stub left */}
                {g.grp.beam === 'dot-stub-left' && (
                  <polygon
                    points={`${g.b1x},${g.b1y + gap} ${g.b1x + stubLen},${g.b1y + stubLen * g.slope + gap} ${g.b1x + stubLen},${g.b1y + stubLen * g.slope + gap + 3.8 * dir} ${g.b1x},${g.b1y + gap + 3.8 * dir}`}
                    fill="#14171f"
                  />
                )}
                {/* Tuplet 3 */}
                {g.grp.tuplet && (
                  <text
                    x={(g.b1x + g.b2x) / 2}
                    y={(g.b1y + g.b2y) / 2 + (g.stemUp ? -5 : 13)}
                    fontFamily="Georgia, serif"
                    fontStyle="italic"
                    fontWeight={700}
                    fontSize={11.5}
                    textAnchor="middle"
                    fill="#14171f"
                  >
                    3
                  </text>
                )}
              </g>
            );
          })}

          {/* Notes */}
          {m.notes.map((ni) => {
            const hollow = ni.dur === 'w' || ni.dur === 'h' || ni.dur === 'hd';
            const evalRes = evaluations[ni.flatIndex];
            const isActive = ni.flatIndex === activeFlatIndex;
            const isSelected = ni.flatIndex === selectedFlatIndex;
            const noteColor = getNoteColor(ni, evalRes, isActive);

            let droneY: number | null = null;
            let droneStep: number | null = null;
            let droneColor = '#1D4ED8';
            if (ni.drone) {
              droneStep = pitchToStep(ni.drone);
              droneY = staffTop + (8 - droneStep) * STAFF_STEP;
              const droneString = resolveFingerboardPosition(ni.drone, '0').stringIndex;
              droneColor = STRING_COLORS[droneString] || droneColor;
            }
            const highRefY = droneY !== null ? Math.min(ni.y, droneY) : ni.y;

            const ledgerSteps: number[] = [];
            if (ni.step <= -2) {
              for (let s = -2; s >= ni.step; s -= 2) ledgerSteps.push(s);
            }
            if (ni.step >= 10) {
              for (let s = 10; s <= ni.step; s += 2) ledgerSteps.push(s);
            }
            if (droneStep !== null) {
              if (droneStep <= -2) {
                for (let s = -2; s >= droneStep; s -= 2) {
                  if (!ledgerSteps.includes(s)) ledgerSteps.push(s);
                }
              }
              if (droneStep >= 10) {
                for (let s = 10; s <= droneStep; s += 2) {
                  if (!ledgerSteps.includes(s)) ledgerSteps.push(s);
                }
              }
            }

            const topY = droneY !== null ? Math.min(ni.y, droneY) : ni.y;
            const botY = droneY !== null ? Math.max(ni.y, droneY) : ni.y;
            const stemX = ni.stemUp ? ni.x + 4.8 : ni.x - 4.8;
            const stemStartY = ni.stemUp ? botY : topY;
            const stemEndY = ni.stemUp ? topY - 28 : botY + 28;

            const evalBadgeY = staffTop + 44;

            return (
              <g
                key={ni.flatIndex}
                onClick={() => onNoteClick?.(ni, ni.flatIndex)}
                className={onNoteClick ? 'cursor-pointer' : undefined}
              >
                <title>
                  {`${ni.p} · ${STRING_NAMES[ni.stringIndex]} string${ni.isOpenString ? ' · open string' : ''}${ni.isOctave ? ' · octave' : ''}${ni.f ? ` · Finger ${ni.f}` : ''}${evalRes ? ` · ${evalRes.avgCents > 0 ? '+' : ''}${Math.round(evalRes.avgCents)}¢` : ''} — Click to hear`}
                </title>

                {/* Invisible larger click target */}
                <rect x={ni.x - 10} y={Math.min(staffTop - 12, ni.y - 12)} width={20} height={60} fill="transparent" />

                {/* Selection or active halo around notehead */}
                {(isActive || isSelected) && (
                  <circle
                    cx={ni.x}
                    cy={ni.y}
                    r={9.5}
                    fill={isActive ? 'rgba(29, 78, 216, 0.16)' : 'rgba(20, 24, 33, 0.08)'}
                    stroke={isActive ? '#1D4ED8' : '#64748b'}
                    strokeWidth={1.1}
                  />
                )}
                {ni.isOpenString && (
                  <ellipse
                    cx={ni.x}
                    cy={ni.y}
                    rx={8.6}
                    ry={6.3}
                    fill="none"
                    stroke={STRING_COLORS[ni.stringIndex]}
                    strokeWidth={1.2}
                    strokeDasharray="1.5 1.5"
                  />
                )}
                {ni.isOctave && (
                  <circle
                    cx={ni.x}
                    cy={ni.y}
                    r={10.8}
                    fill="none"
                    stroke={OCTAVE_COLOR}
                    strokeWidth={1.35}
                    strokeDasharray="2 2"
                  />
                )}

                {/* Ledgers */}
                {ledgerSteps.map((ls) => (
                  <line
                    key={ls}
                    x1={ni.x - 8.5}
                    y1={staffTop + (8 - ls) * STAFF_STEP}
                    x2={ni.x + 8.5}
                    y2={staffTop + (8 - ls) * STAFF_STEP}
                    stroke="#14171f"
                    strokeWidth={1.1}
                  />
                ))}

                {/* Drone open-string notehead */}
                {droneY !== null && (
                  <ellipse
                    cx={ni.x}
                    cy={droneY}
                    rx={5.2}
                    ry={3.65}
                    transform={`rotate(-20 ${ni.x} ${droneY})`}
                    fill="#ffffff"
                    stroke={droneColor}
                    strokeWidth={1.8}
                  />
                )}

                {/* Main Notehead or Diamond Guide Shift */}
                {ni.ghost ? (
                  <polygon
                    points={`${ni.x},${ni.y - 4.3} ${ni.x + 5.4},${ni.y} ${ni.x},${ni.y + 4.3} ${ni.x - 5.4},${ni.y}`}
                    fill="#ffffff"
                    stroke={isActive ? '#047857' : '#1d4ed8'}
                    strokeWidth={1.65}
                  />
                ) : (
                  <ellipse
                    cx={ni.x}
                    cy={ni.y}
                    rx={5.2}
                    ry={3.65}
                    transform={`rotate(-20 ${ni.x} ${ni.y})`}
                    fill={ni.isOpenString || hollow ? '#ffffff' : noteColor}
                    stroke={ni.isOpenString ? STRING_COLORS[ni.stringIndex] : noteColor}
                    strokeWidth={ni.isOpenString ? 2.2 : hollow ? 1.85 : 0.6}
                  />
                )}

                {/* Dot */}
                {ni.dot && (
                  <circle
                    cx={ni.x + 8.5}
                    cy={ni.step % 2 === 0 ? ni.y - 2.2 : ni.y}
                    r={1.7}
                    fill={noteColor}
                  />
                )}

                {/* Standalone Stem */}
                {ni.groupIdx === null && ni.dur !== 'w' && (
                  <line
                    x1={stemX}
                    y1={stemStartY}
                    x2={stemX}
                    y2={stemEndY}
                    stroke={noteColor}
                    strokeWidth={1.25}
                  />
                )}

                {/* Position Marker */}
                {ni.pos && (
                  <text
                    x={ni.x}
                    y={Math.min(staffTop - 22, highRefY - 36)}
                    fontSize={10.5}
                    fontWeight={800}
                    textAnchor="middle"
                    fill="#b91c1c"
                  >
                    {ni.pos}
                  </text>
                )}

                {/* Fingering */}
                {ni.f !== undefined && (
                  <text
                    x={ni.x}
                    y={ni.groupIdx !== null ? Math.min(staffTop - 10, highRefY - 16) - 10 : Math.min(staffTop - 10, highRefY - 16)}
                    fontSize={10.5}
                    fontWeight={700}
                    textAnchor="middle"
                    fill={ni.ghost ? '#1d4ed8' : isActive ? '#1D4ED8' : '#1e293b'}
                    style={{ margin: '0 auto' }}
                  >
                    {ni.f}
                  </text>
                )}

                {/* Bowing symbol */}
                {ni.bow === 'down' && (
                  <g transform={`translate(${ni.x}, ${Math.min(staffTop - 24, highRefY - 38)})`}>
                    <line x1={-4} y1={-6} x2={-4} y2={1} stroke="#1d4ed8" strokeWidth={1.3} />
                    <line x1={4} y1={-6} x2={4} y2={1} stroke="#1d4ed8" strokeWidth={1.3} />
                    <line x1={-4.5} y1={-6} x2={4.5} y2={-6} stroke="#1d4ed8" strokeWidth={2.6} />
                  </g>
                )}
                {ni.bow === 'up' && (
                  <path
                    d={`M ${ni.x - 4} ${Math.min(staffTop - 24, highRefY - 38) - 7} L ${ni.x} ${Math.min(staffTop - 24, highRefY - 38) + 1} L ${ni.x + 4} ${Math.min(staffTop - 24, highRefY - 38) - 7}`}
                    fill="none"
                    stroke="#1d4ed8"
                    strokeWidth={1.45}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* Vibrato Wave */}
                {ni.vib && renderVibratoWave(ni.x, staffTop - 23, ni.vib.cycles, ni.vib.label)}

                {/* Trill */}
                {ni.trill && renderTrill(ni.x, staffTop - 23, ni.trill.w || 58, ni.trill.label)}

                {/* Accent */}
                {ni.acc && (
                  <path
                    d={`M ${ni.x - 5} ${(ni.stemUp ? ni.y + 11.5 : ni.y - 11.5) - 3.2} L ${ni.x + 4.5} ${ni.stemUp ? ni.y + 11.5 : ni.y - 11.5} L ${ni.x - 5} ${(ni.stemUp ? ni.y + 11.5 : ni.y - 11.5) + 3.2}`}
                    fill="none"
                    stroke="#dc2626"
                    strokeWidth={1.6}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                )}

                {/* String cue */}
                {ni.str && !isVisuallyEncodedStringCue(ni.str) && (
                  <text x={ni.x} y={staffTop + 60} fontSize={9.5} fontWeight={700} textAnchor="middle" fill="#475569">
                    {ni.str}
                  </text>
                )}

                {/* Real-time cents accuracy readout beneath evaluated notes */}
                {evalRes && evalRes.status !== 'pending' && evalRes.status !== 'skipped' && (
                  <text
                    x={ni.x}
                    y={ni.str ? evalBadgeY + 23 : evalBadgeY + 4}
                    fontSize={8.5}
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight={600}
                    textAnchor="middle"
                    fill={EVAL_COLOR[evalRes.status]}
                  >
                    {`${Math.round(evalRes.avgCents) > 0 ? '+' : ''}${Math.round(evalRes.avgCents)}`}
                  </text>
                )}
              </g>
            );
          })}

          {/* Barline */}
          {m.barline === 'repeat-end' ? (
            <g>
              <line x1={m.barEndX - 5} y1={staffTop} x2={m.barEndX - 5} y2={staffTop + 36} stroke="#14171f" strokeWidth={1.1} />
              <line x1={m.barEndX} y1={staffTop} x2={m.barEndX} y2={staffTop + 36} stroke="#14171f" strokeWidth={3.2} />
              <circle cx={m.barEndX - 10} cy={staffTop + 13.5} r={1.8} fill="#14171f" />
              <circle cx={m.barEndX - 10} cy={staffTop + 22.5} r={1.8} fill="#14171f" />
            </g>
          ) : m.barline === 'final' ? (
            <g>
              <line x1={m.barEndX - 5} y1={staffTop} x2={m.barEndX - 5} y2={staffTop + 36} stroke="#14171f" strokeWidth={1.1} />
              <line x1={m.barEndX} y1={staffTop} x2={m.barEndX} y2={staffTop + 36} stroke="#14171f" strokeWidth={3.2} />
            </g>
          ) : (
            <line x1={m.barEndX} y1={staffTop} x2={m.barEndX} y2={staffTop + 36} stroke="#14171f" strokeWidth={1.1} />
          )}
        </g>
      ))}

      {/* Shift lines */}
      {allNotes.map((ni, idx) => {
        if (!ni.shiftLine || !allNotes[idx + 1]) return null;
        const nxt = allNotes[idx + 1];
        return (
          <line
            key={`shift-${idx}`}
            x1={ni.x + 7}
            y1={ni.y}
            x2={nxt.x - 7}
            y2={nxt.y}
            stroke="#1d4ed8"
            strokeWidth={1.6}
            strokeDasharray="3,2"
          />
        );
      })}

      {/* Slurs */}
      {system.slurs?.map((s, sIdx) => renderSlur(allNotes.slice(s.from, s.to + 1), s, sIdx))}
    </svg>
  );
};

function renderVibratoWave(x: number, y: number, cycles: number, label?: string) {
  const w = 52;
  const step = w / (cycles * 2);
  let d = `M ${x - 6} ${y}`;
  for (let i = 0; i < cycles * 2; i++) {
    const cx = x - 6 + i * step + step * 0.5;
    const ex = x - 6 + (i + 1) * step;
    const cy = y + (i % 2 === 0 ? -3.6 : 3.6);
    d += ` Q ${cx} ${cy} ${ex} ${y}`;
  }
  return (
    <g>
      <path d={d} fill="none" stroke="#6d28d9" strokeWidth={1.55} strokeLinecap="round" />
      {label && (
        <text x={x + w * 0.42} y={y - 7} fontSize={9.2} fontWeight={700} textAnchor="middle" fill="#6d28d9">
          {label}
        </text>
      )}
    </g>
  );
}

function renderTrill(x: number, y: number, width: number, label?: string) {
  const startX = x + 10;
  const cycles = Math.max(3, Math.floor(width / 8));
  const step = (width - 10) / (cycles * 2);
  let d = `M ${startX} ${y - 3}`;
  for (let i = 0; i < cycles * 2; i++) {
    const cx = startX + i * step + step * 0.5;
    const ex = startX + (i + 1) * step;
    const cy = y - 3 + (i % 2 === 0 ? -2.8 : 2.8);
    d += ` Q ${cx} ${cy} ${ex} ${y - 3}`;
  }
  return (
    <g>
      <text
        x={x - 4}
        y={y}
        fontFamily="Georgia, serif"
        fontStyle="italic"
        fontWeight={700}
        fontSize={13}
        fill="#14171f"
      >
        tr
      </text>
      <path d={d} fill="none" stroke="#14171f" strokeWidth={1.2} />
      {label && (
        <text x={x + width * 0.5} y={y - 10} fontSize={9} fontWeight={700} textAnchor="middle" fill="#6d28d9">
          {label}
        </text>
      )}
    </g>
  );
}

function renderSlur(slice: ComputedNote[], slurCfg: ScoreSlur, key: number) {
  if (!slice.length) return null;
  const first = slice[0];
  const last = slice[slice.length - 1];
  const place = slurCfg.place || 'below';
  const x1 = first.x;
  const x2 = last.x;

  if (place === 'below') {
    const clears = slice.map((n) => (n.stemUp ? n.y + 8.5 : n.y + 32));
    const y1 = clears[0];
    const y2 = clears[clears.length - 1];
    const maxBot = Math.max(...clears);
    const apex = maxBot + (slice.length >= 6 ? 15 : 11);
    const cy = 2 * apex - 0.5 * (y1 + y2);
    const cx = (x1 + x2) / 2;

    return (
      <g key={`slur-${key}`}>
        <path d={`M ${x1} ${y1} Q ${cx} ${cy - 0.6} ${x2} ${y2} Q ${cx} ${cy + 2.6} ${x1} ${y1} Z`} fill="#14171f" />
        {slurCfg.label && (
          <text x={cx} y={apex + 13} fontSize={10} fontWeight={700} textAnchor="middle" fill="#1d4ed8">
            {slurCfg.label}
          </text>
        )}
      </g>
    );
  }

  const clears = slice.map((n) => (n.stemUp ? n.y - 32 : n.y - 8.5));
  const y1 = clears[0];
  const y2 = clears[clears.length - 1];
  const minTop = Math.min(...clears);
  const apex = minTop - (slice.length >= 6 ? 15 : 11);
  const cy = 2 * apex - 0.5 * (y1 + y2);
  const cx = (x1 + x2) / 2;

  return (
    <g key={`slur-${key}`}>
      <path d={`M ${x1} ${y1} Q ${cx} ${cy - 2.6} ${x2} ${y2} Q ${cx} ${cy + 0.6} ${x1} ${y1} Z`} fill="#14171f" />
      {slurCfg.label && (
        <text x={cx} y={apex - 5} fontSize={10} fontWeight={700} textAnchor="middle" fill="#1d4ed8">
          {slurCfg.label}
        </text>
      )}
    </g>
  );
}
