import { useCallback, useEffect, useRef, useState } from 'react';
import * as Tone from 'tone';
import { ViolinPitchDetector } from '../audio/pitchDetector';
import type { PitchReading } from '../types/music';

interface UseMicrophonePitchOptions {
  a4: number;
  rmsGate: number;
  bandpassEnabled?: boolean;
  onPitch?: (reading: PitchReading | null) => void;
}

/**
 * Tone.js-enhanced violin microphone pitch hook:
 * - Captures raw un-processed audio (echoCancellation/noiseSuppression/AGC off)
 * - Routes into Tone.js highpass (150 Hz) + lowpass (2150 Hz) DSP isolation filters
 * - Analyzes through Tone.Waveform(4096) for high-res low G3 YIN fundamental tracking
 * - Tracks calibrated dBFS input level via Tone.Meter
 */
export function useMicrophonePitch({
  a4,
  rmsGate,
  bandpassEnabled = true,
  onPitch,
}: UseMicrophonePitchOptions) {
  const [isListening, setIsListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reading, setReading] = useState<PitchReading | null>(null);
  const [rmsLevel, setRmsLevel] = useState(0);
  const [dbFs, setDbFs] = useState<number | null>(null);

  const streamRef = useRef<MediaStream | null>(null);
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const hpFilterRef = useRef<Tone.Filter | null>(null);
  const lpFilterRef = useRef<Tone.Filter | null>(null);
  const waveformRef = useRef<Tone.Waveform | null>(null);
  const meterRef = useRef<Tone.Meter | null>(null);
  const rafRef = useRef<number | null>(null);
  const detectorRef = useRef(new ViolinPitchDetector());

  const a4Ref = useRef(a4);
  const rmsGateRef = useRef(rmsGate);
  const onPitchRef = useRef(onPitch);

  useEffect(() => {
    a4Ref.current = a4;
  }, [a4]);
  useEffect(() => {
    rmsGateRef.current = rmsGate;
  }, [rmsGate]);
  useEffect(() => {
    onPitchRef.current = onPitch;
  }, [onPitch]);

  // Smoothly toggle Tone.js violin bandpass isolation filter (no clicks/restarts)
  useEffect(() => {
    if (hpFilterRef.current && lpFilterRef.current) {
      const now = Tone.now();
      hpFilterRef.current.frequency.rampTo(bandpassEnabled ? 150 : 20, 0.05, now);
      lpFilterRef.current.frequency.rampTo(bandpassEnabled ? 2150 : 20000, 0.05, now);
    }
  }, [bandpassEnabled]);

  const stop = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (sourceNodeRef.current) {
      try {
        sourceNodeRef.current.disconnect();
      } catch {
        // ignore
      }
      sourceNodeRef.current = null;
    }
    if (hpFilterRef.current) {
      hpFilterRef.current.dispose();
      hpFilterRef.current = null;
    }
    if (lpFilterRef.current) {
      lpFilterRef.current.dispose();
      lpFilterRef.current = null;
    }
    if (waveformRef.current) {
      waveformRef.current.dispose();
      waveformRef.current = null;
    }
    if (meterRef.current) {
      meterRef.current.dispose();
      meterRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    detectorRef.current.reset();
    setIsListening(false);
    setReading(null);
    setRmsLevel(0);
    setDbFs(null);
  }, []);

  const start = useCallback(async () => {
    setError(null);
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setError('Microphone access is not supported in this browser.');
      return false;
    }

    try {
      await Tone.start();

      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });
      streamRef.current = stream;

      const rawCtx = Tone.getContext().rawContext as AudioContext;
      const source = rawCtx.createMediaStreamSource(stream);
      sourceNodeRef.current = source;

      // Tone.js Violin Isolation Filter Chain:
      // Highpass cuts HVAC/rumble below G3 (196 Hz); Lowpass cuts rosin hiss above G6 (1568 Hz)
      const hpFilter = new Tone.Filter({
        type: 'highpass',
        frequency: bandpassEnabled ? 150 : 20,
        rolloff: -12,
      });
      const lpFilter = new Tone.Filter({
        type: 'lowpass',
        frequency: bandpassEnabled ? 2150 : 20000,
        rolloff: -12,
      });

      const waveform = new Tone.Waveform(4096);
      const meter = new Tone.Meter({ normalRange: false, smoothing: 0.72 });

      Tone.connect(source, hpFilter);
      hpFilter.connect(lpFilter);
      lpFilter.connect(waveform);
      lpFilter.connect(meter);

      hpFilterRef.current = hpFilter;
      lpFilterRef.current = lpFilter;
      waveformRef.current = waveform;
      meterRef.current = meter;

      detectorRef.current.reset();
      setIsListening(true);

      let lastUiUpdate = 0;

      const loop = (now: number) => {
        if (!waveformRef.current || !meterRef.current) return;

        const buffer = waveformRef.current.getValue();
        const meterVal = meterRef.current.getValue();
        const currentDb = typeof meterVal === 'number' && Number.isFinite(meterVal) ? meterVal : -100;

        const rms = detectorRef.current.computeRms(buffer);
        const detected = detectorRef.current.detect(buffer, Tone.getContext().sampleRate, {
          a4: a4Ref.current,
          rmsGate: rmsGateRef.current,
        });

        const enriched: PitchReading | null = detected ? { ...detected, dbFs: currentDb } : null;

        // Feed real-time callback immediately for note evaluation accuracy
        onPitchRef.current?.(enriched);

        // Throttle React UI state slightly (~30 fps) for smooth needle & low CPU
        if (now - lastUiUpdate >= 32) {
          lastUiUpdate = now;
          setRmsLevel(Math.min(1, rms * 10));
          setDbFs(currentDb > -90 ? currentDb : null);
          setReading(enriched);
        }

        rafRef.current = requestAnimationFrame(loop);
      };

      rafRef.current = requestAnimationFrame(loop);
      return true;
    } catch (err) {
      const msg =
        err instanceof Error && err.name === 'NotAllowedError'
          ? 'Microphone permission denied. Allow mic access to enable live pitch feedback.'
          : 'Unable to access microphone. Check your audio input device and try again.';
      setError(msg);
      stop();
      return false;
    }
  }, [bandpassEnabled, stop]);

  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    isListening,
    error,
    reading,
    rmsLevel,
    dbFs,
    start,
    stop,
    toggle: () => (isListening ? stop() : start()),
  };
}
