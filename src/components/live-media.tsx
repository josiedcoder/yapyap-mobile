import type { ReactNode } from 'react';
import type { ViewStyle } from 'react-native';
import type { MediaGrant } from '@/lib/types';

// Web (previews only): no camera or LiveKit; seats show photos and sample clips.

export const liveMediaSupported = false;

export function LiveMedia({ children }: { grant: MediaGrant | null; publish: boolean; startOff?: boolean; onDisconnected?: () => void; nested?: boolean; children: ReactNode }) {
  return <>{children}</>;
}

export function ParticipantVideo({ fallback }: { identity: string; fallback: ReactNode; style?: ViewStyle; mirror?: boolean; pip?: boolean }) {
  return <>{fallback}</>;
}

export function useInMediaRoom() {
  return false;
}

export function useLocalControls() {
  return { ready: false, micOn: false, camOn: false, front: true, toggleMic: () => {}, toggleCamera: () => {}, flip: async () => {} };
}

export function CameraPreview({ fallback }: { front: boolean; fallback: ReactNode }) {
  return <>{fallback}</>;
}

export function useSpeakingIds(): string[] {
  return [];
}

export function RemoteSound(_: { muted: boolean }) {
  return null;
}

export function WhenMicOff(_: { identity: string; children: ReactNode }) {
  return null;
}
