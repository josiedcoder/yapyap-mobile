import {
  RecordingPresets,
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  useAudioRecorderState,
  type RecordingOptions,
} from 'expo-audio';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Platform, Pressable, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { Icon } from '@/components/icon';
import { Txt } from '@/components/ui';
import { upload } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { makeStyles, useColors } from '@/lib/theme';
import { radius } from '@/theme';

/** Voice notes are short: AAC in mono keeps a minute to about half a megabyte. */
const VOICE: RecordingOptions = { ...RecordingPresets.HIGH_QUALITY, numberOfChannels: 1, bitRate: 64000 };
export const MAX_VOICE_SECONDS = 300;

const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/**
 * The composer while recording: a pulsing dot, the time, cancel and send. `onSend` gets the
 * uploaded key and the length in seconds.
 */
export function useVoiceRecorder() {
  const recorder = useAudioRecorder(VOICE);
  const state = useAudioRecorderState(recorder, 250);
  const [on, setOn] = useState(false);
  const start = async () => {
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Microphone', 'Allow microphone access in Settings to record a voice note.', [
        { text: 'Not now', style: 'cancel' },
        { text: 'Settings', onPress: () => void Linking.openSettings() },
      ]);
      return false;
    }
    await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
    await recorder.prepareToRecordAsync();
    recorder.record();
    haptics.press();
    setOn(true);
    return true;
  };
  /** Stops and returns the file and its length, or null when it's too short to keep. */
  const stop = async () => {
    const seconds = Math.round(state.durationMillis / 1000);
    await recorder.stop();
    setOn(false);
    // Back to the loudspeaker: recording mode sends sound to the earpiece on iPhone.
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    const uri = recorder.uri;
    if (!uri || seconds < 1) return null;
    return { uri, seconds: Math.min(seconds, MAX_VOICE_SECONDS) };
  };
  return { on, seconds: Math.floor(state.durationMillis / 1000), start, stop };
}

/** Uploads a recording made with useVoiceRecorder. */
export async function uploadVoice(uri: string) {
  const type = Platform.OS === 'web' ? 'audio/webm' : 'audio/mp4';
  return upload('voice', uri, type);
}

/** The recording bar that takes the composer's place. */
export function VoiceRecordingBar({ seconds, busy, onCancel, onSend }: { seconds: number; busy: boolean; onCancel: () => void; onSend: () => void }) {
  const colors = useColors();
  const styles = useStyles();
  const pulse = useSharedValue(1);
  useEffect(() => {
    pulse.value = withRepeat(withTiming(0.3, { duration: 650 }), -1, true);
  }, [pulse]);
  const dot = useAnimatedStyle(() => ({ opacity: pulse.value }));
  // Stop by itself at the limit.
  const sent = useRef(false);
  useEffect(() => {
    if (seconds >= MAX_VOICE_SECONDS && !sent.current) {
      sent.current = true;
      onSend();
    }
  }, [seconds, onSend]);
  return (
    <View style={styles.recording}>
      <Pressable accessibilityRole="button" accessibilityLabel="Cancel voice note" onPress={onCancel} hitSlop={8} style={styles.round}>
        <Icon name="trash" size={20} color={colors.muted} />
      </Pressable>
      <View style={styles.recordingMid}>
        <Animated.View style={[styles.recDot, dot]} />
        <Txt weight="bold" style={{ fontVariant: ['tabular-nums'] }}>
          {clock(seconds)}
        </Txt>
        <Txt size={13} color={colors.muted} numberOfLines={1} style={{ flexShrink: 1 }}>
          Recording…
        </Txt>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Send voice note" onPress={onSend} disabled={busy} style={[styles.round, { backgroundColor: colors.yellow }]}>
        {busy ? <ActivityIndicator color={colors.onYellow} /> : <Icon name="send" size={20} color={colors.onYellow} />}
      </Pressable>
    </View>
  );
}

/** Bars of a made-up waveform, the same every time for the same note. */
function bars(seed: string, n = 28) {
  let h = 0;
  for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return Array.from({ length: n }, (_, i) => {
    h = (h * 1103515245 + 12345) >>> 0;
    const wave = Math.sin((i / n) * Math.PI);
    return 0.25 + 0.75 * (0.45 * wave + 0.55 * ((h >>> 8) % 100) / 100);
  });
}

/** A voice note in a chat: play/pause, progress over the waveform, and the time. */
export function VoiceBubble({ id, uri, seconds, mine }: { id: string; uri: string | null; seconds: number; mine: boolean }) {
  const colors = useColors();
  const styles = useStyles();
  const player = useAudioPlayer(uri ? { uri } : null, { updateInterval: 200 });
  const status = useAudioPlayerStatus(player);
  const total = status.duration > 0 ? status.duration : seconds;
  const progress = total > 0 ? Math.min(1, status.currentTime / total) : 0;
  const ended = status.didJustFinish || (total > 0 && status.currentTime >= total - 0.05 && !status.playing);
  const toggle = async () => {
    haptics.tap();
    if (status.playing) return player.pause();
    await setAudioModeAsync({ allowsRecording: false, playsInSilentMode: true });
    if (ended) await player.seekTo(0);
    player.play();
  };
  const fg = mine ? colors.bg : colors.text;
  const dim = mine ? 'rgba(0,0,0,0.25)' : colors.line;
  const shape = bars(id);
  return (
    <View style={[styles.bubble, mine && { backgroundColor: colors.text }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={status.playing ? 'Pause voice note' : 'Play voice note'} onPress={() => void toggle()} hitSlop={6} style={[styles.play, { backgroundColor: mine ? colors.bg : colors.yellow }]}>
        {!status.isLoaded && uri ? (
          <ActivityIndicator size="small" color={mine ? colors.text : colors.onYellow} />
        ) : (
          <Icon name={status.playing ? 'pause' : 'play'} size={16} color={mine ? colors.text : colors.onYellow} filled />
        )}
      </Pressable>
      <View style={styles.wave}>
        {shape.map((v, i) => (
          <View key={i} style={[styles.bar, { height: 4 + v * 22, backgroundColor: i / shape.length <= progress && progress > 0 ? fg : dim }]} />
        ))}
      </View>
      <Txt size={12} weight="semibold" color={fg} style={{ fontVariant: ['tabular-nums'], minWidth: 34, textAlign: 'right' }}>
        {clock(status.playing || (progress > 0 && !ended) ? status.currentTime : total)}
      </Txt>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  recording: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 8 },
  recordingMid: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, height: 44, paddingHorizontal: 16, borderRadius: radius.pill, backgroundColor: colors.surface },
  recDot: { width: 10, height: 10, borderRadius: 5, backgroundColor: colors.live },
  round: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.surface },
  bubble: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8, paddingLeft: 8, paddingRight: 12, borderRadius: 20, backgroundColor: colors.surface, width: 240 },
  play: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  wave: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 2, height: 28 },
  bar: { flex: 1, borderRadius: 2 },
}));
