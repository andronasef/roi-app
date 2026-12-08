import {
  AudioQuality,
  IOSOutputFormat,
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
  type AudioMetadata,
  type RecordingOptions,
} from 'expo-audio';
import { Directory, File, Paths } from 'expo-file-system';
import { useCallback, useEffect, useRef } from 'react';

import { onlyWhenFinished } from './models';
import { MEMORIZE_STRINGS } from './strings';

export const MEMORIZE_VOICES_DIR = 'memorize_voices';
export const MAX_RECORDING_DURATION_SEC = 120;

/** Guidance when OS microphone permission is denied (06-UI-SPEC.md). */
export const MIC_PERMISSION_DENIED_COPY = MEMORIZE_STRINGS.micPermissionDenied;

/** Low-bitrate AAC mono preset (~480 KB max for a 120s clip) for fast Drive sync. */
export const MEMORIZE_RECORDING_PRESET: RecordingOptions = {
  ...RecordingPresets.LOW_QUALITY,
  extension: '.m4a',
  sampleRate: 22050,
  numberOfChannels: 1,
  bitRate: 32000,
  android: {
    outputFormat: 'mpeg4',
    audioEncoder: 'aac',
  },
  ios: {
    ...RecordingPresets.LOW_QUALITY.ios,
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.LOW,
  },
};

export type MicPermissionResult =
  | { granted: true }
  | { granted: false; message: string };

/** Request microphone permission only when the user explicitly taps Record (T-06-04). */
export async function requestMicPermission(): Promise<MicPermissionResult> {
  const { granted } = await requestRecordingPermissionsAsync();
  if (!granted) {
    return { granted: false, message: MIC_PERMISSION_DENIED_COPY };
  }
  return { granted: true };
}

/** Ensure app-private `documentDirectory/memorize_voices/` directory exists. */
export function ensureVoicesDirectory(): Directory {
  const dir = new Directory(Paths.document, MEMORIZE_VOICES_DIR);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

/** Build the destination URI for a recorded recitation clip. */
export function buildVoiceClipUri(memVerseId: string, timestamp = Date.now()): string {
  const safeId = memVerseId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const dir = ensureVoicesDirectory();
  return new File(dir, `${safeId}_${timestamp}.m4a`).uri;
}

/** Move a finished temporary recording into `documentDirectory/memorize_voices/`. */
export function saveRecordedClip(
  sourceUri: string,
  memVerseId: string,
  timestamp = Date.now(),
): string {
  const safeId = memVerseId.replace(/[^a-zA-Z0-9_-]/g, '_');
  const dir = ensureVoicesDirectory();
  const dest = new File(dir, `${safeId}_${timestamp}.m4a`);
  const source = new File(sourceUri);
  source.move(dest);
  return dest.uri;
}

/** Delete a local voice recording file if it exists. */
export function deleteVoiceClip(uri: string): void {
  try {
    const file = new File(uri);
    if (file.exists) {
      file.delete();
    }
  } catch {
    // Best-effort cleanup; ignore missing/already-deleted files.
  }
}

export async function configureRecordingAudioMode(): Promise<void> {
  await setAudioModeAsync({
    allowsRecording: true,
    playsInSilentMode: true,
  });
}

export async function configurePlaybackAudioMode(): Promise<void> {
  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
  });
}

/**
 * Playback that keeps going with the phone locked or the app backgrounded.
 * doNotMix is required for the OS to attach lock-screen controls. Each
 * setAudioModeAsync call replaces the whole mode, so the next
 * configurePlaybackAudioMode call returns to foreground-only playback.
 */
export async function configureBackgroundPlaybackAudioMode(): Promise<void> {
  await setAudioModeAsync({
    allowsRecording: false,
    playsInSilentMode: true,
    shouldPlayInBackground: true,
    interruptionMode: 'doNotMix',
  });
}

export interface StartRecordingResult {
  ok: true;
}

export interface StartRecordingDenied {
  ok: false;
  message: string;
}

export interface StoppedRecording {
  uri: string | null;
  durationSec: number;
}

/**
 * React hook wrapping `expo-audio` recorder with Arabic permission check,
 * low-bitrate AAC mono preset, and automatic 120s max duration cap.
 */
export function useMemorizeRecorder(onAutoStop?: (result: StoppedRecording) => void) {
  const recorder = useAudioRecorder(MEMORIZE_RECORDING_PRESET);
  const state = useAudioRecorderState(recorder, 250);
  const stoppingRef = useRef(false);
  const onAutoStopRef = useRef(onAutoStop);
  onAutoStopRef.current = onAutoStop;

  const durationMillisRef = useRef(0);
  durationMillisRef.current = state.durationMillis ?? 0;

  const durationSec = Math.floor(durationMillisRef.current / 1000);

  const stopRecording = useCallback(async (): Promise<StoppedRecording> => {
    if (stoppingRef.current) {
      return { uri: null, durationSec: 0 };
    }
    stoppingRef.current = true;
    try {
      const capturedDuration = Math.max(
        1,
        Math.round(durationMillisRef.current / 1000),
      );
      await recorder.stop();
      await configurePlaybackAudioMode().catch(() => undefined);
      return { uri: recorder.uri, durationSec: capturedDuration };
    } finally {
      stoppingRef.current = false;
    }
  }, [recorder]);

  useEffect(() => {
    if (
      state.isRecording &&
      durationSec >= MAX_RECORDING_DURATION_SEC &&
      !stoppingRef.current
    ) {
      void stopRecording().then((result) => {
        onAutoStopRef.current?.(result);
      });
    }
  }, [durationSec, state.isRecording, stopRecording]);

  const startRecording = useCallback(async (): Promise<
    StartRecordingResult | StartRecordingDenied
  > => {
    const perm = await requestMicPermission();
    if (!perm.granted) {
      return { ok: false, message: perm.message };
    }
    await configureRecordingAudioMode();
    await recorder.prepareToRecordAsync();
    recorder.record({ forDuration: MAX_RECORDING_DURATION_SEC });
    return { ok: true };
  }, [recorder]);

  return {
    isRecording: state.isRecording,
    durationSec,
    maxDurationSec: MAX_RECORDING_DURATION_SEC,
    startRecording,
    stopRecording,
  };
}

/**
 * React hook wrapping `expo-audio` player for recitation playback.
 *
 * Passing `metadata` to `playUri` switches this player to background playback
 * with lock-screen / media-notification controls; without it, playback stays
 * foreground-only as before.
 */
export function useMemorizePlayer(initialUri: string | null = null) {
  const player = useAudioPlayer(initialUri, { updateInterval: 250 });
  const status = useAudioPlayerStatus(player);
  // Metadata of the current lock-screen session; null = foreground-only.
  const lockScreenMetaRef = useRef<AudioMetadata | null>(null);

  const playUri = useCallback(
    async (uri: string, metadata?: AudioMetadata) => {
      if (!metadata) {
        await configurePlaybackAudioMode().catch(() => undefined);
        player.replace(uri);
        player.play();
        return;
      }
      const wasActive = lockScreenMetaRef.current !== null;
      lockScreenMetaRef.current = metadata;
      player.replace(uri);
      // Activate once: re-activating rebuilds the Android media session and
      // restarts its foreground service, which Android 12+ denies while the
      // app is in the background (e.g. auto-advancing with the phone locked).
      if (wasActive) {
        player.updateLockScreenMetadata(metadata);
      } else {
        await configureBackgroundPlaybackAudioMode().catch(() => undefined);
        player.setActiveForLockScreen(true, metadata);
      }
      player.play();
    },
    [player],
  );

  const togglePlayPause = useCallback(() => {
    if (status.playing) {
      player.pause();
    } else {
      // A finished clip sits at its end; play() there does nothing, so rewind first.
      const atEnd = status.duration > 0 && status.currentTime >= status.duration - 0.25;
      if (atEnd) {
        void player.seekTo(0).then(() => player.play());
      } else {
        player.play();
      }
    }
  }, [player, status.playing, status.duration, status.currentTime]);

  /** Remove the lock-screen entry / media notification. */
  const stopLockScreen = useCallback(() => {
    if (lockScreenMetaRef.current === null) return;
    lockScreenMetaRef.current = null;
    try {
      player.clearLockScreenControls();
    } catch {
      // The player may already be released on unmount.
    }
  }, [player]);

  useEffect(() => stopLockScreen, [stopLockScreen]);

  const pause = useCallback(() => {
    player.pause();
  }, [player]);

  const seekTo = useCallback(
    async (seconds: number) => {
      await player.seekTo(seconds);
    },
    [player],
  );

  /** Subscribe to clip-finished events (didJustFinish only, never a pause). */
  const onFinish = useCallback(
    (listener: () => void) =>
      player.addListener('playbackStatusUpdate', onlyWhenFinished(listener)),
    [player],
  );

  return {
    isPlaying: status.playing,
    isLoaded: status.isLoaded,
    currentTimeSec: status.currentTime ?? 0,
    durationSec: status.duration ?? 0,
    didJustFinish: status.didJustFinish ?? false,
    playUri,
    togglePlayPause,
    pause,
    seekTo,
    onFinish,
    stopLockScreen,
  };
}
