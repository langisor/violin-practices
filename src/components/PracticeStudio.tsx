import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  Square,
  RotateCcw,
  Repeat,
  Volume2,
  VolumeX,
  Check,
  Printer,
  ChevronLeft,
  ChevronRight,
  Save,
  Music,
  Headphones,
  Maximize,
  Minimize,
} from 'lucide-react';
import {
  CATEGORY_META,
  EXERCISES,
  compileExercise,
} from '../data/exercises';
import { audioEngine } from '../audio/audioEngine';
import { centsBetween, classifyCents, getGMajorTrillUpperPitch, pitchToFreq } from '../audio/musicTheory';
import { ScoreRenderer } from './ScoreRenderer';
import { TUNINGS } from '../audio/musicTheory';
import { ViolinFingerboard } from './ViolinFingerboard';
import { PitchGauge } from './PitchGauge';
import type {
  ExerciseCategory,
  ExerciseDefinition,
  NoteEvaluation,
  PitchReading,
  PracticeTake,
  ProgressState,
  ScoreNote,
} from '../types/music';

interface PracticeStudioProps {
  exercise: ExerciseDefinition;
  initialBpm?: number;
  progress: ProgressState;
  isListening: boolean;
  micError: string | null;
  reading: PitchReading | null;
  rmsLevel: number;
  dbFs: number | null;
  activeDrone: string | null;
  onSelectExercise: (id: string, bpm?: number) => void;
  onToggleMic: () => void;
  onToggleDrone: (pitch: string | null) => void;
  onTuningChange: (tuning: ProgressState['tuning']) => void;
  onSaveTake: (take: PracticeTake, exercise: ExerciseDefinition, markMatrix: boolean) => void;
  onUpdateNote: (exerciseId: string, note: string) => void;
}

type PracticeMode = 'metronome' | 'wait';

export const PracticeStudio: React.FC<PracticeStudioProps> = ({
  exercise,
  initialBpm,
  progress,
  isListening,
  micError,
  reading,
  rmsLevel,
  dbFs,
  activeDrone,
  onSelectExercise,
  onToggleMic,
  onToggleDrone,
  onTuningChange,
  onSaveTake,
  onUpdateNote,
}) => {
  const studioRef = useRef<HTMLDivElement>(null);
  const [isMaximized, setIsMaximized] = useState(false);
  const [reverseStrings, setReverseStrings] = useState(false);
  const [fullscreenError, setFullscreenError] = useState<string | null>(null);
  const [bpm, setBpm] = useState(initialBpm ?? exercise.defaultBpm);
  const [subdivision, setSubdivision] = useState<1 | 2 | 3 | 4>(exercise.defaultSubdivision);
  const [mode, setMode] = useState<PracticeMode>('metronome');
  const [clickEnabled, setClickEnabled] = useState(true);
  const [synthEnabled, setSynthEnabled] = useState(false);
  const [countInEnabled, setCountInEnabled] = useState(true);
  const [loopEnabled, setLoopEnabled] = useState(true);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isDemoPlaying, setIsDemoPlaying] = useState(false);
  const [isCountingIn, setIsCountingIn] = useState(false);
  const [loopNumber, setLoopNumber] = useState<number>(1);
  const [currentBeatInBar, setCurrentBeatInBar] = useState<number>(0); // 1..4
  const [activeFlatIndex, setActiveFlatIndex] = useState<number | null>(null);
  const [selectedFlatIndex, setSelectedFlatIndex] = useState<number | null>(0);
  const [autoTargetPitch, setAutoTargetPitch] = useState<string | null>(null);
  const [evaluations, setEvaluations] = useState<Record<number, NoteEvaluation>>({});
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [selectedCategory, setSelectedCategory] = useState<ExerciseCategory>(exercise.category);

  const compiled = useMemo(() => compileExercise(exercise, progress.a4Reference), [exercise, progress.a4Reference]);

  // Reset state when switching exercise
  useEffect(() => {
    stopTransport();
    setBpm(initialBpm ?? exercise.defaultBpm);
    setSubdivision(exercise.defaultSubdivision);
    setSelectedCategory(exercise.category);
    setSelectedFlatIndex(0);
    setActiveFlatIndex(null);
    setAutoTargetPitch(null);
    setEvaluations({});
    setSavedNotice(null);
    // Reset pitch accumulators
    evalSamplesRef.current = {};
    waitHoldMsRef.current = 0;
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exercise.id]);

  // Sync external initialBpm jump (e.g. from Routine or Progress)
  useEffect(() => {
    if (typeof initialBpm === 'number') {
      setBpm(Math.max(exercise.minBpm, Math.min(exercise.maxBpm, initialBpm)));
    }
  }, [initialBpm, exercise.minBpm, exercise.maxBpm]);

  // Scheduling & live pitch refs
  const timerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const startTimeRef = useRef<number>(0);
  const nextClickTimeRef = useRef<number>(0);
  const clickIndexRef = useRef<number>(0);
  const scheduledNoteIdxRef = useRef<number>(0);
  const sessionStartMsRef = useRef<number>(0);
  const prevCycleEndRef = useRef<number>(0);
  const currentCountInBeatsRef = useRef<number>(0);
  const loopNumberRef = useRef<number>(1);

  const bpmRef = useRef(bpm);
  const subRef = useRef(subdivision);
  const clickEnabledRef = useRef(clickEnabled);
  const synthEnabledRef = useRef(synthEnabled);
  const loopEnabledRef = useRef(loopEnabled);
  const countInRef = useRef(countInEnabled);
  const compiledRef = useRef(compiled);
  const activeFlatRef = useRef<number | null>(activeFlatIndex);
  const modeRef = useRef(mode);
  const isPlayingRef = useRef(isPlaying);
  const isDemoPlayingRef = useRef(isDemoPlaying);
  const isCountingInRef = useRef(isCountingIn);
  const progressRef = useRef(progress);

  const evalSamplesRef = useRef<Record<number, number[]>>({});
  const waitHoldMsRef = useRef<number>(0);
  const lastPitchTsRef = useRef<number>(0);

  useEffect(() => { bpmRef.current = bpm; }, [bpm]);
  useEffect(() => { subRef.current = subdivision; }, [subdivision]);
  useEffect(() => { clickEnabledRef.current = clickEnabled; }, [clickEnabled]);
  useEffect(() => { synthEnabledRef.current = synthEnabled; }, [synthEnabled]);
  useEffect(() => { loopEnabledRef.current = loopEnabled; }, [loopEnabled]);
  useEffect(() => { countInRef.current = countInEnabled; }, [countInEnabled]);
  useEffect(() => { compiledRef.current = compiled; }, [compiled]);
  useEffect(() => { activeFlatRef.current = activeFlatIndex; }, [activeFlatIndex]);
  useEffect(() => { modeRef.current = mode; }, [mode]);
  useEffect(() => { isPlayingRef.current = isPlaying; }, [isPlaying]);
  useEffect(() => { isDemoPlayingRef.current = isDemoPlaying; }, [isDemoPlaying]);
  useEffect(() => { isCountingInRef.current = isCountingIn; }, [isCountingIn]);
  useEffect(() => { progressRef.current = progress; }, [progress]);

  // Cumulative flat note start index for each SVG system
  const systemStartIndices = useMemo(() => {
    const starts: number[] = [];
    let running = 0;
    exercise.systems.forEach((_, sIdx) => {
      starts.push(running);
      const count = compiled.playableNotes.filter((n) => n.systemIndex === sIdx).length;
      running += count;
    });
    return starts;
  }, [exercise.systems, compiled.playableNotes]);

  const stopTransport = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    isPlayingRef.current = false;
    isDemoPlayingRef.current = false;
    isCountingInRef.current = false;
    prevCycleEndRef.current = 0;
    currentCountInBeatsRef.current = 0;
    loopNumberRef.current = 1;
    setIsPlaying(false);
    setIsDemoPlaying(false);
    setIsCountingIn(false);
    setLoopNumber(1);
    setCurrentBeatInBar(0);
    setActiveFlatIndex(null);
    waitHoldMsRef.current = 0;
  }, []);

  const scheduleExerciseEvent = useCallback(
    (
      evt: (typeof compiled.events)[number],
      noteStartTime: number,
      durSec: number,
      volume = 0.65
    ) => {
      if (evt.isRest || !evt.pitch) return;
      const a4 = progressRef.current.a4Reference;
      const temperament = progressRef.current.temperament;

      if (evt.hasTrill) {
        const upperPitch = getGMajorTrillUpperPitch(evt.pitch);
        audioEngine.scheduleTrill(evt.pitch, upperPitch, noteStartTime, durSec, {
          a4,
          temperament,
          volume: volume * 0.95,
          rateHz: 8,
        });
      } else {
        audioEngine.scheduleViolinNote(evt.pitch, noteStartTime, durSec, {
          a4,
          temperament,
          volume,
          vibrato: evt.hasVibrato,
          accent: evt.acc,
        });
      }

      if (evt.drone) {
        audioEngine.scheduleViolinNote(evt.drone, noteStartTime, durSec, {
          a4,
          temperament,
          volume: volume * 0.52,
          vibrato: false,
        });
      }
    },
    []
  );

  useEffect(() => {
    return () => stopTransport();
  }, [stopTransport]);

  // Evaluate live pitch against active target note
  useEffect(() => {
    if (!reading || reading.confidence < 0.72) {
      waitHoldMsRef.current = 0;
      return;
    }

    const now = reading.timestamp;
    const dt = lastPitchTsRef.current > 0 ? Math.min(80, now - lastPitchTsRef.current) : 32;
    lastPitchTsRef.current = now;

    // When neither Tempo nor Listen playback is active, auto-alternate target pitch whenever mic pitch is within -50:+50 cents
    if (!isPlaying && !isDemoPlaying) {
      const detectedCents =
        progress.temperament === 'just' ? reading.centsJust : reading.centsEqual;

      if (Math.abs(detectedCents) <= 50) {
        const matchingNotes = compiled.playableNotes.filter(
          (n) => !n.isGhost && n.midi === reading.midi
        );

        if (matchingNotes.length > 0) {
          const refIdx = selectedFlatIndex ?? 0;
          let bestNote = matchingNotes[0];
          let bestDist = Math.abs(bestNote.flatIndex - refIdx);
          for (let i = 1; i < matchingNotes.length; i++) {
            const dist = Math.abs(matchingNotes[i].flatIndex - refIdx);
            if (dist < bestDist) {
              bestDist = dist;
              bestNote = matchingNotes[i];
            }
          }
          if (bestNote.pitch && bestNote.pitch !== autoTargetPitch) {
            setAutoTargetPitch(bestNote.pitch);
          }
          if (bestNote.flatIndex !== selectedFlatIndex) {
            setSelectedFlatIndex(bestNote.flatIndex);
          }
        } else if (reading.noteName !== autoTargetPitch) {
          setAutoTargetPitch(reading.noteName);
        }
      }
      return;
    }

    const currentIdx =
      mode === 'wait'
        ? selectedFlatIndex ?? 0
        : isPlaying && !isCountingIn
        ? activeFlatIndex
        : null;

    if (currentIdx === null) return;
    const target = compiled.playableNotes[currentIdx];
    if (!target || !target.pitch || target.isGhost) return;

    const targetFreq = pitchToFreq(target.pitch, progress.temperament, progress.a4Reference);
    const diffCents = centsBetween(reading.frequency, targetFreq);

    // Only collect samples within a plausible 1.5-semitone window for tempo scoring,
    // or always collect if waiting so player sees flat/sharp feedback
    const isClosePitch = Math.abs(diffCents) <= 120;
    if (isClosePitch || mode === 'wait') {
      const bucket = evalSamplesRef.current[currentIdx] || [];
      bucket.push(Math.max(-99, Math.min(99, diffCents)));
      if (bucket.length > 40) bucket.shift();
      evalSamplesRef.current[currentIdx] = bucket;

      const avg = bucket.reduce((a, b) => a + b, 0) / bucket.length;
      const cls = classifyCents(avg, progress.centsTolerance);
      setEvaluations((prev) => ({
        ...prev,
        [currentIdx]: {
          flatIndex: currentIdx,
          pitch: target.pitch!,
          avgCents: avg,
          samples: bucket.length,
          status: cls.status,
        },
      }));
    }

    // In Wait-for-Pitch mode, automatically advance once player holds the note in tune for >= 240ms
    if (mode === 'wait' && Math.abs(diffCents) <= Math.max(12, progress.centsTolerance + 4)) {
      waitHoldMsRef.current += dt;
      if (waitHoldMsRef.current >= 240) {
        waitHoldMsRef.current = 0;
        const nextIdx = currentIdx + 1;
        if (nextIdx < compiled.playableNotes.length) {
          setSelectedFlatIndex(nextIdx);
          setActiveFlatIndex(nextIdx);
        } else {
          // Completed the whole exercise in Wait mode!
          handleSaveTakeInternal(true);
          setSelectedFlatIndex(0);
          setActiveFlatIndex(0);
        }
      }
    } else if (mode === 'wait') {
      waitHoldMsRef.current = Math.max(0, waitHoldMsRef.current - dt * 0.5);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reading, activeFlatIndex, selectedFlatIndex, autoTargetPitch, mode, isPlaying, isDemoPlaying, isCountingIn, compiled, progress.temperament, progress.a4Reference, progress.centsTolerance]);

  const startTransport = useCallback(async () => {
    stopTransport();
    await audioEngine.start();
    setAutoTargetPitch(null);

    if (modeRef.current === 'wait') {
      // In Wait mode, just activate step cursor & mic reminder
      setEvaluations({});
      evalSamplesRef.current = {};
      waitHoldMsRef.current = 0;
      setSelectedFlatIndex(0);
      setActiveFlatIndex(0);
      sessionStartMsRef.current = Date.now();
      setIsPlaying(true);
      if (!isListening) {
        void onToggleMic();
      }
      return;
    }

    // Clear any previous timer before starting a fresh run
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }

    // Lookahead scheduler synced to Tone.js master Web Audio clock
    const now = audioEngine.getCurrentTime() + 0.08;
    const countInBeats = countInRef.current ? 4 : 0;
    const secondsPerBeat = 60 / bpmRef.current;

    currentCountInBeatsRef.current = countInBeats;
    prevCycleEndRef.current = 0;
    loopNumberRef.current = 1;
    startTimeRef.current = now + countInBeats * secondsPerBeat;
    nextClickTimeRef.current = now;
    clickIndexRef.current = -countInBeats * subRef.current;
    scheduledNoteIdxRef.current = 0;
    sessionStartMsRef.current = Date.now();
    evalSamplesRef.current = {};
    setEvaluations({});
    setSavedNotice(null);
    setSelectedFlatIndex(0);
    setActiveFlatIndex(null);
    setLoopNumber(1);
    setCurrentBeatInBar(countInBeats > 0 ? 1 : 0);

    // Sync refs immediately so the first requestAnimationFrame doesn't exit early
    isPlayingRef.current = true;
    isCountingInRef.current = countInBeats > 0;
    setIsPlaying(true);
    setIsCountingIn(countInBeats > 0);

    const scheduleAheadTime = 0.12;

    timerRef.current = window.setInterval(() => {
      const currentBpm = bpmRef.current;
      const spb = 60 / currentBpm;
      const sub = subRef.current;
      const currentTime = audioEngine.getCurrentTime();
      const comp = compiledRef.current;

      // Schedule metronome clicks
      while (nextClickTimeRef.current < currentTime + scheduleAheadTime) {
        const idx = clickIndexRef.current;
        const clickTime = nextClickTimeRef.current;

        if (idx < 0) {
          // Always play 4 clear quarter-note count-in beats before the exercise/loop starts
          const beatMod = Math.abs(idx) % sub;
          if (beatMod === 0) {
            const isFirstCountInBeat = idx === -currentCountInBeatsRef.current * sub;
            audioEngine.scheduleClick(
              clickTime,
              isFirstCountInBeat ? 'countin-accent' : 'countin',
              0.82
            );
          }
        } else {
          const isMainBeat = idx % sub === 0;
          const beatNumber = Math.floor(idx / sub);
          const isDownbeat = isMainBeat && beatNumber % 4 === 0;

          // Loop wrap handling: append a 4-beat count-in before every new loop if Count-In is toggled on
          if (beatNumber >= comp.totalBeats) {
            if (loopEnabledRef.current) {
              const loopCountInBeats = countInRef.current ? 4 : 0;
              currentCountInBeatsRef.current = loopCountInBeats;
              prevCycleEndRef.current = clickTime;
              startTimeRef.current = clickTime + loopCountInBeats * spb;
              scheduledNoteIdxRef.current = 0;
              loopNumberRef.current += 1;

              if (loopCountInBeats > 0) {
                clickIndexRef.current = -loopCountInBeats * sub;
                audioEngine.scheduleClick(clickTime, 'countin-accent', 0.82);
              } else {
                clickIndexRef.current = 0;
                if (clickEnabledRef.current) {
                  audioEngine.scheduleClick(clickTime, 'accent', 0.8);
                }
              }
            } else {
              stopTransport();
              return;
            }
          } else if (clickEnabledRef.current) {
            audioEngine.scheduleClick(
              clickTime,
              isDownbeat ? 'accent' : isMainBeat ? 'beat' : 'sub',
              isMainBeat ? 0.75 : 0.45
            );
          }
        }

        clickIndexRef.current++;
        nextClickTimeRef.current += spb / sub;
      }

      // Schedule play-along synth notes
      if (synthEnabledRef.current) {
        while (scheduledNoteIdxRef.current < comp.events.length) {
          const evt = comp.events[scheduledNoteIdxRef.current];
          const noteStartTime = startTimeRef.current + evt.startBeat * spb;
          if (noteStartTime > currentTime + scheduleAheadTime) break;

          if (!evt.isRest && evt.pitch && noteStartTime >= currentTime - 0.05) {
            const durSec = Math.max(0.08, evt.durationBeats * spb * 0.92);
            scheduleExerciseEvent(evt, noteStartTime, durSec, 0.65);
          }
          scheduledNoteIdxRef.current++;
        }
      }
    }, 25);

    // UI Animation Frame Loop for smooth playhead highlight
    const updateUi = () => {
      if (!isPlayingRef.current) return;
      const curTime = audioEngine.getCurrentTime();
      const spb = 60 / bpmRef.current;

      // Hold the final note of the previous loop until the scheduled loop boundary arrives
      if (prevCycleEndRef.current > 0 && curTime < prevCycleEndRef.current) {
        isCountingInRef.current = false;
        setIsCountingIn(false);
        rafRef.current = requestAnimationFrame(updateUi);
        return;
      }
      if (prevCycleEndRef.current > 0 && curTime >= prevCycleEndRef.current) {
        prevCycleEndRef.current = 0;
        setLoopNumber(loopNumberRef.current);
      }

      const elapsedBeats = (curTime - startTimeRef.current) / spb;
      const comp = compiledRef.current;

      if (elapsedBeats < 0) {
        isCountingInRef.current = true;
        setIsCountingIn(true);
        const countBeat = Math.min(4, Math.max(1, 4 + Math.floor(elapsedBeats + 0.02) + 1));
        setCurrentBeatInBar(countBeat);
        setActiveFlatIndex(null);
      } else {
        isCountingInRef.current = false;
        setIsCountingIn(false);
        const beatPos = elapsedBeats % Math.max(1, comp.totalBeats);
        setCurrentBeatInBar((Math.floor(beatPos) % 4) + 1);

        let foundFlat: number | null = null;
        for (let i = comp.events.length - 1; i >= 0; i--) {
          const evt = comp.events[i];
          if (beatPos >= evt.startBeat && beatPos < evt.startBeat + evt.durationBeats) {
            foundFlat = evt.isRest ? null : evt.flatIndex;
            break;
          }
        }
        setActiveFlatIndex(foundFlat);
        if (foundFlat !== null) {
          setSelectedFlatIndex(foundFlat);
        }
      }

      rafRef.current = requestAnimationFrame(updateUi);
    };

    rafRef.current = requestAnimationFrame(updateUi);
  }, [isListening, onToggleMic, scheduleExerciseEvent, stopTransport]);

  const startDemoPlayback = useCallback(async () => {
    stopTransport();
    await audioEngine.start();
    setAutoTargetPitch(null);
    setSavedNotice(null);

    const now = audioEngine.getCurrentTime() + 0.06;
    const countInBeats = countInRef.current ? 4 : 0;
    const secondsPerBeat = 60 / bpmRef.current;

    currentCountInBeatsRef.current = countInBeats;
    prevCycleEndRef.current = 0;
    loopNumberRef.current = 1;
    startTimeRef.current = now + countInBeats * secondsPerBeat;
    nextClickTimeRef.current = now;
    clickIndexRef.current = -countInBeats;
    scheduledNoteIdxRef.current = 0;
    setLoopNumber(1);
    setCurrentBeatInBar(countInBeats > 0 ? 1 : 0);

    isCountingInRef.current = countInBeats > 0;
    setIsCountingIn(countInBeats > 0);
    isDemoPlayingRef.current = true;
    setIsDemoPlaying(true);

    const scheduleAheadTime = 0.12;

    timerRef.current = window.setInterval(() => {
      if (!isDemoPlayingRef.current) return;
      const spb = 60 / bpmRef.current;
      const currentTime = audioEngine.getCurrentTime();
      const comp = compiledRef.current;
      const cycleBeats = Math.max(1, comp.totalBeats);
      const cycleEndTime = startTimeRef.current + cycleBeats * spb;

      // Schedule crisp quarter-note count-in ticks when Count-In is active
      while (clickIndexRef.current < 0 && nextClickTimeRef.current < currentTime + scheduleAheadTime) {
        const isFirst = clickIndexRef.current === -currentCountInBeatsRef.current;
        audioEngine.scheduleClick(
          nextClickTimeRef.current,
          isFirst ? 'countin-accent' : 'countin',
          0.82
        );
        clickIndexRef.current++;
        nextClickTimeRef.current += spb;
      }

      while (scheduledNoteIdxRef.current < comp.events.length) {
        const evt = comp.events[scheduledNoteIdxRef.current];
        const noteStartTime = startTimeRef.current + evt.startBeat * spb;
        if (noteStartTime > currentTime + scheduleAheadTime) break;

        if (!evt.isRest && evt.pitch && noteStartTime >= currentTime - 0.05) {
          const durSec = Math.max(0.08, evt.durationBeats * spb * 0.94);
          scheduleExerciseEvent(evt, noteStartTime, durSec, 0.72);
        }
        scheduledNoteIdxRef.current++;
      }

      if (scheduledNoteIdxRef.current >= comp.events.length) {
        if (loopEnabledRef.current && currentTime + scheduleAheadTime >= cycleEndTime) {
          const loopCountInBeats = countInRef.current ? 4 : 0;
          currentCountInBeatsRef.current = loopCountInBeats;
          prevCycleEndRef.current = cycleEndTime;
          startTimeRef.current = cycleEndTime + loopCountInBeats * spb;
          scheduledNoteIdxRef.current = 0;
          loopNumberRef.current += 1;

          if (loopCountInBeats > 0) {
            nextClickTimeRef.current = cycleEndTime;
            clickIndexRef.current = -loopCountInBeats;
            audioEngine.scheduleClick(nextClickTimeRef.current, 'countin-accent', 0.82);
            clickIndexRef.current++;
            nextClickTimeRef.current += spb;
          } else {
            clickIndexRef.current = 0;
          }
        } else if (!loopEnabledRef.current && currentTime >= cycleEndTime + 0.08) {
          stopTransport();
        }
      }
    }, 25);

    const updateDemoUi = () => {
      if (!isDemoPlayingRef.current) return;
      const curTime = audioEngine.getCurrentTime();
      const spb = 60 / bpmRef.current;

      if (prevCycleEndRef.current > 0 && curTime < prevCycleEndRef.current) {
        isCountingInRef.current = false;
        setIsCountingIn(false);
        rafRef.current = requestAnimationFrame(updateDemoUi);
        return;
      }
      if (prevCycleEndRef.current > 0 && curTime >= prevCycleEndRef.current) {
        prevCycleEndRef.current = 0;
        setLoopNumber(loopNumberRef.current);
      }

      const elapsedBeats = (curTime - startTimeRef.current) / spb;
      const comp = compiledRef.current;
      const cycleBeats = Math.max(1, comp.totalBeats);

      if (elapsedBeats < 0) {
        isCountingInRef.current = true;
        setIsCountingIn(true);
        const countBeat = Math.min(4, Math.max(1, 4 + Math.floor(elapsedBeats + 0.02) + 1));
        setCurrentBeatInBar(countBeat);
        setActiveFlatIndex(null);
      } else {
        isCountingInRef.current = false;
        setIsCountingIn(false);
        const beatPos = loopEnabledRef.current
          ? elapsedBeats % cycleBeats
          : Math.min(elapsedBeats, cycleBeats);
        setCurrentBeatInBar((Math.floor(beatPos) % 4) + 1);

        let foundFlat: number | null = null;
        for (let i = comp.events.length - 1; i >= 0; i--) {
          const evt = comp.events[i];
          if (beatPos >= evt.startBeat && beatPos < evt.startBeat + evt.durationBeats) {
            foundFlat = evt.isRest ? null : evt.flatIndex;
            break;
          }
        }
        setActiveFlatIndex(foundFlat);
        if (foundFlat !== null) {
          setSelectedFlatIndex(foundFlat);
        }
      }

      rafRef.current = requestAnimationFrame(updateDemoUi);
    };

    rafRef.current = requestAnimationFrame(updateDemoUi);
  }, [scheduleExerciseEvent, stopTransport]);

  const handleToggleDemo = () => {
    if (isDemoPlaying) {
      stopTransport();
    } else {
      void startDemoPlayback();
    }
  };

  const handleTogglePlay = () => {
    if (isPlaying) {
      stopTransport();
    } else {
      void startTransport();
    }
  };

  const handleToggleTempoPlay = () => {
    if (isPlaying) {
      stopTransport();
      return;
    }
    if (modeRef.current === 'wait') {
      modeRef.current = 'metronome';
      setMode('metronome');
    }
    void startTransport();
  };

  // Compute live run stats
  const evalList = Object.values(evaluations).filter((e) => e.status !== 'pending' && e.status !== 'skipped');
  const inTuneCount = evalList.filter((e) => e.status === 'in-tune').length;
  const accuracyPct = evalList.length > 0 ? Math.round((inTuneCount / evalList.length) * 100) : 0;
  const avgAbsCents =
    evalList.length > 0
      ? evalList.reduce((acc, e) => acc + Math.abs(e.avgCents), 0) / evalList.length
      : 0;

  const handleSaveTakeInternal = (auto = false) => {
    const durationSec = Math.max(
      10,
      sessionStartMsRef.current > 0 ? Math.round((Date.now() - sessionStartMsRef.current) / 1000) : 30
    );
    const take: PracticeTake = {
      id: `${exercise.id}-${Date.now()}`,
      exerciseId: exercise.id,
      exerciseCode: exercise.code,
      exerciseTitle: exercise.shortTitle,
      timestamp: Date.now(),
      bpm,
      durationSec,
      notesEvaluated: evalList.length,
      notesInTune: inTuneCount,
      accuracyPct,
      avgAbsCents,
      temperament: progress.temperament,
      mode,
    };
    onSaveTake(take, exercise, true);
    setSavedNotice(
      auto
        ? `Run completed & logged at ${bpm} BPM (${accuracyPct}% in tune).`
        : `Saved take at ${bpm} BPM${evalList.length > 0 ? ` · ${accuracyPct}% in tune` : ''}.`
    );
    setTimeout(() => setSavedNotice(null), 4000);
  };

  const handleNoteClick = (note: ScoreNote, flatIndex: number) => {
    if (!note.p) return;
    setAutoTargetPitch(null);
    setSelectedFlatIndex(flatIndex);
    audioEngine.playNotePreview(note.p, progress.temperament, progress.a4Reference);
  };

  const stepBpm = (delta: number) => {
    setBpm((prev) => Math.max(exercise.minBpm, Math.min(exercise.maxBpm, prev + delta)));
  };

  useEffect(() => {
    const handleFullscreenChange = () => {
      if (document.fullscreenElement !== null) {
        setIsMaximized(document.fullscreenElement === studioRef.current);
      } else {
        setIsMaximized(false);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => document.removeEventListener('fullscreenchange', handleFullscreenChange);
  }, []);

  const toggleMaximized = async () => {
    setFullscreenError(null);
    if (isMaximized) {
      setIsMaximized(false);
      if (document.fullscreenElement === studioRef.current) {
        try {
          await document.exitFullscreen();
        } catch {
          setFullscreenError('Could not exit browser fullscreen. Press Escape to leave fullscreen.');
        }
      }
      return;
    }

    setIsMaximized(true);
    if (!studioRef.current?.requestFullscreen) {
      setFullscreenError('Browser fullscreen is unavailable; using expanded view instead.');
      return;
    }
    try {
      await studioRef.current.requestFullscreen();
    } catch {
      setFullscreenError('Could not enter browser fullscreen; using expanded view instead.');
    }
  };

  // Current exercise navigation
  const currentExercisePos = EXERCISES.findIndex((e) => e.id === exercise.id);
  const prevExercise = currentExercisePos > 0 ? EXERCISES[currentExercisePos - 1] : null;
  const nextExercise = currentExercisePos < EXERCISES.length - 1 ? EXERCISES[currentExercisePos + 1] : null;

  const categoryExercises = EXERCISES.filter((e) => e.category === selectedCategory);
  const currentTargetNote =
    activeFlatIndex !== null
      ? compiled.playableNotes[activeFlatIndex] || null
      : selectedFlatIndex !== null
      ? compiled.playableNotes[selectedFlatIndex] || null
      : compiled.playableNotes[0] || null;
  const gaugeTargetPitch =
    !isPlaying && !isDemoPlaying && autoTargetPitch
      ? autoTargetPitch
      : currentTargetNote?.pitch ?? null;

  const exProg = progress.exercises[exercise.id];
  const levelColorClass =
    exercise.levelTone === 'green'
      ? 'text-[#047857]'
      : exercise.levelTone === 'amber'
      ? 'text-[#B45309]'
      : exercise.levelTone === 'purple'
      ? 'text-[#6D28D9]'
      : 'text-[#1D4ED8]';

  return (
    <div
      ref={studioRef}
      className={
        isMaximized
          ? 'fixed inset-0 z-[60] flex h-screen w-screen flex-col gap-3 overflow-hidden bg-[#F5F6F8] p-3 sm:p-5'
          : 'space-y-5'
      }
    >
      {isMaximized && (
        <button
          type="button"
          onClick={() => void toggleMaximized()}
          aria-label="Exit fullscreen"
          title="Exit fullscreen"
          className="absolute right-3 top-3 z-30 rounded-lg border border-[#DFE4EC] bg-white p-2 text-[#141821] shadow-sm hover:border-[#94A3B8] sm:right-5 sm:top-5 cursor-pointer"
        >
          <Minimize className="h-4 w-4" />
        </button>
      )}
      {fullscreenError && (
        <div role="alert" className="absolute left-3 top-3 z-30 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 shadow-sm">
          {fullscreenError}
        </div>
      )}
      {/* Compact Category & Exercise Strip */}
      {!isMaximized && <div className="bg-white rounded-xl border border-[#DFE4EC] p-3.5 space-y-2.5 no-print">
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
          {CATEGORY_META.map((cat) => {
            const active = selectedCategory === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#141821] text-white'
                    : 'text-[#525D70] hover:text-[#141821] hover:bg-[#F1F4F8]'
                }`}
              >
                {cat.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2 overflow-x-auto pt-2 border-t border-[#ECEFF4]">
          {categoryExercises.map((ex) => {
            const active = ex.id === exercise.id;
            const done = (progress.exercises[ex.id]?.completedCount ?? 0) > 0;
            return (
              <button
                key={ex.id}
                type="button"
                onClick={() => onSelectExercise(ex.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8] font-semibold'
                    : 'bg-[#FAFBFD] border-[#DFE4EC] text-[#141821] hover:border-[#94A3B8]'
                }`}
              >
                <span className="font-mono text-[11px] opacity-80">{ex.code}</span>
                <span>{ex.shortTitle}</span>
                {done && <Check className="w-3 h-3 text-[#047857]" />}
              </button>
            );
          })}
        </div>
      </div>}

      {/* Main Two-Zone Practice Stage */}
      <div className={isMaximized ? 'flex min-h-0 flex-1' : 'grid grid-cols-1 lg:grid-cols-12 gap-6 items-start'}>
        {/* Left/Main Stage (8 cols): Score + Fingerboard + Cue */}
        <div className={isMaximized ? 'h-full min-h-0 w-full' : 'lg:col-span-8 space-y-5'}>
          <div className={isMaximized
            ? 'relative flex h-full min-h-0 flex-col rounded-xl border border-[#DFE4EC] bg-white p-3 shadow-sm sm:p-5 print-sheet'
            : 'bg-white rounded-xl border border-[#DFE4EC] p-5 sm:p-6 print-sheet'}>
            {/* Exercise Header */}
            {!isMaximized && <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#ECEFF4]">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2 text-xs text-[#525D70]">
                  <span className={`font-semibold ${levelColorClass}`}>Ex. {exercise.code}</span>
                  <span aria-hidden="true">·</span>
                  <span>{exercise.levelLabel}</span>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums">Target {exercise.targetBpmRange}</span>
                  {exProg && exProg.bestBpm > 0 && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-[#047857] font-mono tabular-nums">
                        Best {exProg.bestBpm} BPM
                      </span>
                    </>
                  )}
                </div>
                <h1 className="font-display text-xl sm:text-2xl font-semibold text-[#141821] mt-1">
                  {exercise.title}
                </h1>
                <p className="text-xs text-[#525D70] italic mt-1">{exercise.cue}</p>
              </div>

              <div className="flex items-center gap-1.5 no-print shrink-0">
                <button
                  type="button"
                  disabled={!prevExercise}
                  onClick={() => prevExercise && onSelectExercise(prevExercise.id)}
                  aria-label="Previous exercise"
                  className="p-2 rounded-lg border border-[#DFE4EC] bg-white text-[#141821] hover:border-[#94A3B8] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={!nextExercise}
                  onClick={() => nextExercise && onSelectExercise(nextExercise.id)}
                  aria-label="Next exercise"
                  className="p-2 rounded-lg border border-[#DFE4EC] bg-white text-[#141821] hover:border-[#94A3B8] disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  title="Print Sheet"
                  className="p-2 rounded-lg border border-[#DFE4EC] bg-white text-[#141821] hover:border-[#94A3B8] cursor-pointer"
                >
                  <Printer className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => void toggleMaximized()}
                  aria-label="Maximize practice studio"
                  title="Maximize practice studio"
                  className="p-2 rounded-lg border border-[#DFE4EC] bg-white text-[#141821] hover:border-[#94A3B8] cursor-pointer"
                >
                  <Maximize className="w-4 h-4" />
                </button>
              </div>
            </div>}

            {!isMaximized && savedNotice && (
              <div className="mt-4 px-3.5 py-2 rounded-lg bg-emerald-50 border border-emerald-200 text-xs font-medium text-emerald-800 flex items-center gap-2 no-print">
                <Check className="w-3.5 h-3.5 shrink-0" />
                <span>{savedNotice}</span>
              </div>
            )}

            {/* Mode Switcher + Listen Playback + Quick Stats Line */}
            <div className={isMaximized
              ? 'flex shrink-0 flex-col items-center justify-center gap-2 pb-2 no-print'
              : 'mt-4 flex flex-wrap items-center justify-between gap-3 no-print'}>
              {isMaximized ? (
                <>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={handleToggleDemo}
                      className={`inline-flex items-center gap-1.5 rounded-lg border px-4 py-2 text-sm font-semibold transition-colors cursor-pointer ${
                        isDemoPlaying
                          ? 'bg-[#141821] border-[#141821] text-white hover:bg-[#232A38]'
                          : 'bg-white border-[#D7DEEA] text-[#141821] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                      }`}
                    >
                      {isDemoPlaying ? <Square className="h-4 w-4 fill-current" /> : <Headphones className="h-4 w-4" />}
                      <span>{isDemoPlaying ? 'Stop Listening' : 'Listen'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleToggleTempoPlay}
                      className={`inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-semibold text-white transition-colors cursor-pointer ${
                        isPlaying ? 'bg-[#141821] hover:bg-[#232A38]' : 'bg-[#1D4ED8] hover:bg-[#1E40AF]'
                      }`}
                    >
                      {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
                      <span>{isPlaying ? 'Pause Tempo' : 'Tempo Plays'}</span>
                    </button>
                  </div>
                  <p className="max-w-3xl px-4 text-center text-sm leading-relaxed text-[#525D70]">
                    {exercise.description}
                  </p>
                </>
              ) : (
                <>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center p-0.5 rounded-lg bg-[#F1F4F8] border border-[#DFE4EC]">
                  <button
                    type="button"
                    onClick={() => {
                      stopTransport();
                      setMode('metronome');
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'metronome' ? 'bg-white text-[#141821] shadow-sm' : 'text-[#525D70] hover:text-[#141821]'
                    }`}
                  >
                    Tempo Run
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      stopTransport();
                      setMode('wait');
                    }}
                    className={`px-3 py-1 rounded-md text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                      mode === 'wait' ? 'bg-white text-[#141821] shadow-sm' : 'text-[#525D70] hover:text-[#141821]'
                    }`}
                  >
                    Wait for Pitch
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleToggleDemo}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    isDemoPlaying
                      ? 'bg-[#141821] border-[#141821] text-white hover:bg-[#232A38]'
                      : 'bg-white border-[#D7DEEA] text-[#141821] hover:border-[#1D4ED8] hover:text-[#1D4ED8]'
                  }`}
                >
                  {isDemoPlaying ? <Square className="w-3 h-3 fill-current" /> : <Headphones className="w-3.5 h-3.5" />}
                  <span>{isDemoPlaying ? 'Stop' : 'Listen'}</span>
                </button>

                <button
                  type="button"
                  aria-pressed={loopEnabled}
                  onClick={() => setLoopEnabled((v) => !v)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    loopEnabled
                      ? 'bg-[#EFF6FF] border-[#93C5FD] text-[#1D4ED8]'
                      : 'bg-white border-[#D7DEEA] text-[#525D70] hover:text-[#141821]'
                  }`}
                >
                  <Repeat className="w-3.5 h-3.5" />
                  <span>{loopEnabled ? 'Loop: On' : 'Loop: Off'}</span>
                </button>
              </div>

              <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-[#525D70]">
                <span>
                  Played <strong className="text-[#141821]">{evalList.length}/{compiled.playableNotes.length}</strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  In tune{' '}
                  <strong className={evalList.length > 0 ? 'text-[#047857]' : 'text-[#141821]'}>
                    {evalList.length > 0 ? `${accuracyPct}%` : '—'}
                  </strong>
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  Avg err{' '}
                  <strong className="text-[#141821]">
                    {evalList.length > 0 ? `±${avgAbsCents.toFixed(1)}¢` : '—'}
                  </strong>
                </span>
              </div>
                </>
              )}
            </div>

            {/* Eyes-up 4-Beat Count-In Strip above the score (active on start & every loop when toggled on) */}
            {(isMaximized || mode === 'metronome' || isDemoPlaying) && (countInEnabled || isCountingIn) && (
              <div
                className={isMaximized
                  ? 'flex shrink-0 justify-center py-1 no-print'
                  : `mt-3 px-4 py-2.5 rounded-lg border flex flex-wrap items-center justify-between gap-3 transition-colors no-print ${
                      (isPlaying || isDemoPlaying) && isCountingIn
                        ? 'bg-amber-50 border-amber-300'
                        : 'bg-[#FAFBFD] border-[#DFE4EC]'
                    }`}
              >
                {!isMaximized && <div className="flex items-center gap-3 min-w-0">
                  {(isPlaying || isDemoPlaying) && isCountingIn ? (
                    <span className="font-mono text-2xl font-bold leading-none text-amber-700 tabular-nums w-6 text-center">
                      {currentBeatInBar}
                    </span>
                  ) : null}
                  <div className="text-xs">
                    <span
                      className={`font-semibold ${
                        (isPlaying || isDemoPlaying) && isCountingIn ? 'text-amber-950' : 'text-[#141821]'
                      }`}
                    >
                      {(isPlaying || isDemoPlaying) && isCountingIn
                        ? loopNumber > 1
                          ? `Loop ${loopNumber} · Count-in`
                          : 'Count-in — prepare your bow'
                        : isPlaying || isDemoPlaying
                        ? `${isDemoPlaying ? 'Listening' : 'Playing'} · Loop ${loopNumber}`
                        : loopEnabled
                        ? '4-beat count-in before every loop'
                        : '4-beat count-in before start'}
                    </span>
                  </div>
                </div>}

                <div className="flex items-center gap-1.5 font-mono text-xs font-semibold">
                  {[1, 2, 3, 4].map((b) => {
                    const countingActive = (isPlaying || isDemoPlaying) && isCountingIn;
                    const isCurrent = countingActive && currentBeatInBar === b;
                    const isPassed = countingActive && b < currentBeatInBar;
                    return (
                      <span
                        key={b}
                        className={`w-7 h-7 rounded-md flex items-center justify-center transition-colors tabular-nums ${
                          isCurrent
                            ? 'bg-amber-600 text-white shadow-sm'
                            : isPassed
                            ? 'bg-amber-200 text-amber-950'
                            : countingActive
                            ? 'bg-white text-amber-700/70 border border-amber-200'
                            : 'bg-white text-[#64748B] border border-[#DFE4EC]'
                        }`}
                      >
                        {b}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Interactive SVG Score Systems */}
            <div className={isMaximized
              ? 'flex min-h-0 flex-1 flex-col justify-center gap-2 overflow-auto'
              : 'mt-4 space-y-2 overflow-x-auto'}>
              {exercise.systems.map((sys, sIdx) => (
                <div key={sys.id} className={isMaximized ? 'w-full shrink-0' : 'min-w-[680px]'}>
                  
                  <ScoreRenderer
                    system={sys}
                    systemStartFlatIndex={systemStartIndices[sIdx] ?? 0}
                    activeFlatIndex={activeFlatIndex}
                    selectedFlatIndex={selectedFlatIndex}
                    displayTempo={sIdx === 0 ? bpm : undefined}
                    evaluations={evaluations}
                    onNoteClick={handleNoteClick}
                  />
                </div>
              ))}
            </div>

            {/* Compact Score Legend */}
            {!isMaximized && <div className="mt-3 pt-3 border-t border-[#ECEFF4] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#525D70]">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
                <span><strong className="text-[#141821]">0–4:</strong> Fingers</span>
                <span><strong className="text-[#141821]">Π / V:</strong> Down / Up bow</span>
                <span><strong className="text-[#141821]">↓1 / ↓2:</strong> Low finger</span>
                <span className="no-print"><strong className="text-[#1D4ED8]">Tip:</strong> Click any note to hear it</span>
              </div>
              <div className="flex items-center gap-3 font-mono text-[10px]">
                <span className="text-[#047857]">● ≤±{progress.centsTolerance}¢</span>
                <span className="text-[#B45309]">● Close</span>
                <span className="text-[#B91C1C]">● Off</span>
              </div>
            </div>}

            {/* Interactive Violin Fingerboard */}
            <div className={isMaximized
              ? 'fixed bottom-3 right-3 z-20 w-40 rounded-lg border border-[#DFE4EC] bg-white/95 p-1.5 shadow-lg no-print sm:bottom-5 sm:right-5'
              : 'mt-5 pt-4 border-t border-[#ECEFF4] no-print'}>
              <button
                type="button"
                aria-pressed={reverseStrings}
                onClick={() => setReverseStrings((value) => !value)}
                className={`mb-1.5 w-full rounded-md border px-2 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  reverseStrings
                    ? 'border-[#1D4ED8] bg-[#EFF6FF] text-[#1D4ED8]'
                    : 'border-[#D7DEEA] bg-white text-[#525D70] hover:text-[#141821]'
                }`}
              >
                Reverse Strings
              </button>
              <ViolinFingerboard
                targetNote={currentTargetNote}
                livePitch={reading}
                activeDrone={activeDrone}
                tuning={progress.tuning}
                onTuningChange={onTuningChange}
                compact={isMaximized}
                reverseStrings={reverseStrings}
                showHigherPositions={exercise.id === 'ex3a' || exercise.id === 'ex3b' || exercise.id === 'exi1' || exercise.id === 'exi2'}
                onStringClick={(p) => audioEngine.playNotePreview(p, progress.temperament, progress.a4Reference)}
              />
            </div>
          </div>

          {/* Exercise Notes & Coaching Card */}
          {!isMaximized && <div className="bg-white rounded-xl border border-[#DFE4EC] p-5 no-print">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="max-w-xl">
                <h2 className="text-xs font-semibold text-[#141821]">Practice Focus</h2>
                <p className="text-xs text-[#525D70] mt-1 leading-relaxed">{exercise.description}</p>
              </div>
              <div className="w-full sm:w-64">
                <label htmlFor="ex-note" className="block text-[11px] font-semibold text-[#525D70] mb-1">
                  Personal Note
                </label>
                <input
                  id="ex-note"
                  type="text"
                  value={exProg?.note || ''}
                  onChange={(e) => onUpdateNote(exercise.id, e.target.value)}
                  placeholder="e.g., watch C5 low 2 on A string"
                  className="w-full px-3 py-1.5 rounded-lg border border-[#D7DEEA] text-xs text-[#141821] placeholder:text-[#94A3B8] focus:border-[#1D4ED8] focus:outline-none"
                />
              </div>
            </div>
          </div>}
        </div>

        {/* Right Control Deck (4 cols): Pitch Gauge + Metronome Transport */}
        {!isMaximized && <aside className="lg:col-span-4 space-y-5 no-print">
          {/* Live Pitch Gauge */}
          <div className="bg-white rounded-xl border border-[#DFE4EC] overflow-hidden">
            {micError && (
              <div className="mx-4 mt-4 px-3 py-2 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
                {micError}
              </div>
            )}
            <PitchGauge
              reading={reading}
              targetPitch={gaugeTargetPitch}
              isListening={isListening}
              rmsLevel={rmsLevel}
              dbFs={dbFs}
              temperament={progress.temperament}
              a4={progress.a4Reference}
              tolerance={progress.centsTolerance}
              compact
              onToggleMic={onToggleMic}
              showVibrato={exercise.isVibratoExercise}
              autoFollow={!isPlaying && !isDemoPlaying}
            />
          </div>

          {/* Metronome & Transport Card */}
          <div className="bg-white rounded-xl border border-[#DFE4EC] p-5 space-y-5">
            {/* Transport Buttons */}
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className={`flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  isPlaying
                    ? 'bg-[#141821] text-white hover:bg-[#232A38]'
                    : 'bg-[#1D4ED8] text-white hover:bg-[#1E40AF]'
                }`}
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                <span>
                  {isPlaying
                    ? mode === 'wait'
                      ? 'Pause Listening'
                      : isCountingIn
                      ? 'Counting in…'
                      : 'Pause'
                    : mode === 'wait'
                    ? 'Start Step Mode'
                    : 'Start Tempo'}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  stopTransport();
                  setEvaluations({});
                  evalSamplesRef.current = {};
                  setSelectedFlatIndex(0);
                }}
                title="Stop & Clear Marks"
                aria-label="Stop and clear marks"
                className="p-2.5 rounded-lg border border-[#D7DEEA] bg-white text-[#141821] hover:border-[#94A3B8] cursor-pointer"
              >
                <Square className="w-4 h-4" />
              </button>

              <button
                type="button"
                onClick={() => setEvaluations({})}
                title="Reset intonation marks"
                aria-label="Reset intonation marks"
                className="p-2.5 rounded-lg border border-[#D7DEEA] bg-white text-[#525D70] hover:text-[#141821] hover:border-[#94A3B8] cursor-pointer"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
            </div>

            {/* 4-Beat Pulse Bar */}
            {mode === 'metronome' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-medium">
                  <span className={isCountingIn && (isPlaying || isDemoPlaying) ? 'text-amber-800 font-semibold' : isDemoPlaying ? 'text-[#1D4ED8] font-semibold' : 'text-[#525D70]'}>
                    {isPlaying
                      ? isCountingIn
                        ? `${loopNumber > 1 ? `Loop ${loopNumber} · ` : ''}Count-in · Beat ${currentBeatInBar} of 4`
                        : `Loop ${loopNumber} · Beat ${currentBeatInBar} of 4`
                      : isDemoPlaying
                      ? isCountingIn
                        ? `${loopNumber > 1 ? `Loop ${loopNumber} · ` : ''}Count-in · Beat ${currentBeatInBar} of 4`
                        : `Listening · Loop ${loopNumber} · Beat ${currentBeatInBar} of 4`
                      : countInEnabled
                      ? loopEnabled
                        ? '4-beat count-in on every loop'
                        : '4-beat count-in enabled'
                      : 'Immediate start (no count-in)'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  {[1, 2, 3, 4].map((beat) => {
                    const active = (isPlaying || isDemoPlaying) && currentBeatInBar === beat;
                    const passed = (isPlaying || isDemoPlaying) && isCountingIn && beat < currentBeatInBar;
                    return (
                      <div
                        key={beat}
                        className={`flex-1 h-7 rounded-md border flex items-center justify-center font-mono text-xs font-semibold transition-colors ${
                          active
                            ? isCountingIn
                              ? 'bg-amber-500 border-amber-500 text-white'
                              : beat === 1
                              ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                              : 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1D4ED8]'
                            : passed
                            ? 'bg-amber-100 border-amber-300 text-amber-900'
                            : 'bg-[#F8FAFC] border-[#DFE4EC] text-[#94A3B8]'
                        }`}
                      >
                        {beat}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* BPM Readout & Galamian +2/+4 Stepper */}
            <div>
              <div className="flex items-baseline justify-between mb-2">
                <label htmlFor="bpm-slider" className="text-xs font-semibold text-[#525D70]">
                  Tempo (Galamian Climb)
                </label>
                <span className="font-mono text-2xl font-semibold text-[#141821] tabular-nums">
                  {bpm} <span className="text-xs font-normal text-[#525D70]">BPM</span>
                </span>
              </div>
              <input
                id="bpm-slider"
                type="range"
                min={exercise.minBpm}
                max={exercise.maxBpm}
                step={1}
                value={bpm}
                onChange={(e) => setBpm(Number(e.target.value))}
                className="studio-slider w-full"
              />
              <div className="grid grid-cols-4 gap-1.5 mt-2.5">
                {[-4, -2, 2, 4].map((delta) => (
                  <button
                    key={delta}
                    type="button"
                    onClick={() => stepBpm(delta)}
                    className="py-1.5 rounded-md border border-[#D7DEEA] bg-[#FAFBFD] font-mono text-xs font-semibold text-[#141821] hover:border-[#1D4ED8] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                  >
                    {delta > 0 ? `+${delta}` : delta}
                  </button>
                ))}
              </div>
            </div>

            {/* Subdivision Click Selector */}
            <div>
              <div className="text-xs font-semibold text-[#525D70] mb-1.5">Click Subdivision</div>
              <div className="grid grid-cols-4 gap-1 p-1 rounded-lg bg-[#F1F4F8] border border-[#DFE4EC]">
                {([1, 2, 3, 4] as const).map((sub) => (
                  <button
                    key={sub}
                    type="button"
                    onClick={() => setSubdivision(sub)}
                    className={`py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer ${
                      subdivision === sub
                        ? 'bg-white text-[#141821] shadow-sm'
                        : 'text-[#525D70] hover:text-[#141821]'
                    }`}
                  >
                    {sub === 1 ? '♩ 1' : sub === 2 ? '♫ 2' : sub === 3 ? '3 Trip' : '♬ 4'}
                  </button>
                ))}
              </div>
            </div>

            {/* Toggles */}
            <div className="grid grid-cols-2 gap-2 pt-1">
              <button
                type="button"
                onClick={() => setClickEnabled((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  clickEnabled
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                    : 'bg-white border-[#DFE4EC] text-[#525D70]'
                }`}
              >
                {clickEnabled ? <Volume2 className="w-3.5 h-3.5" /> : <VolumeX className="w-3.5 h-3.5" />}
                <span>Click</span>
              </button>

              <button
                type="button"
                onClick={() => setSynthEnabled((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  synthEnabled
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                    : 'bg-white border-[#DFE4EC] text-[#525D70]'
                }`}
              >
                <Music className="w-3.5 h-3.5" />
                <span>Play-Along</span>
              </button>

              <button
                type="button"
                aria-pressed={loopEnabled}
                onClick={() => setLoopEnabled((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  loopEnabled
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                    : 'bg-white border-[#DFE4EC] text-[#525D70]'
                }`}
              >
                <Repeat className="w-3.5 h-3.5" />
                <span>{loopEnabled ? 'Loop: On' : 'Loop: Off'}</span>
              </button>

              <button
                type="button"
                aria-pressed={countInEnabled}
                onClick={() => setCountInEnabled((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-colors ${
                  countInEnabled
                    ? 'bg-[#EFF6FF] border-[#BFDBFE] text-[#1D4ED8]'
                    : 'bg-white border-[#DFE4EC] text-[#525D70]'
                }`}
              >
                <span>{countInEnabled ? 'Count-In: On' : 'Count-In: Off'}</span>
              </button>
            </div>

            {/* Open-String Tuning Drone */}
            <div className="pt-3 border-t border-[#ECEFF4]">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-xs font-semibold text-[#525D70]">Open-String Drone</span>
                {activeDrone && (
                  <button
                    type="button"
                    onClick={() => onToggleDrone(null)}
                    className="text-[11px] font-medium text-[#1D4ED8] hover:underline cursor-pointer"
                  >
                    Silence
                  </button>
                )}
              </div>
              <div className="grid grid-cols-5 gap-1">
                <button
                  type="button"
                  onClick={() => onToggleDrone(null)}
                  className={`py-1.5 rounded-md border text-[11px] font-semibold cursor-pointer ${
                    !activeDrone
                      ? 'bg-[#141821] border-[#141821] text-white'
                      : 'bg-white border-[#DFE4EC] text-[#525D70] hover:border-[#94A3B8]'
                  }`}
                >
                  Off
                </button>
                {TUNINGS[progress.tuning].pitches.map((pitch) => (
                  <button
                    key={pitch}
                    type="button"
                    onClick={() => onToggleDrone(activeDrone === pitch ? null : pitch)}
                    className={`py-1.5 rounded-md border font-mono text-[11px] font-semibold cursor-pointer ${
                      activeDrone === pitch
                        ? 'bg-[#1D4ED8] border-[#1D4ED8] text-white'
                        : 'bg-white border-[#DFE4EC] text-[#141821] hover:border-[#1D4ED8]'
                    }`}
                  >
                    {pitch}
                  </button>
                ))}
              </div>
            </div>

            {/* Save Take Action */}
            <button
              type="button"
              onClick={() => handleSaveTakeInternal(false)}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg border border-[#141821] bg-white text-[#141821] text-xs font-semibold hover:bg-[#141821] hover:text-white transition-colors cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>Save Take &amp; Log {bpm} BPM</span>
            </button>
          </div>
        </aside>}
      </div>
    </div>
  );
};
