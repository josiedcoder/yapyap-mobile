import { AudioSession, isTrackReference, LiveKitRoom, RoomContext, useLocalParticipant, useTracks, VideoTrack } from '@livekit/react-native';
import { mediaDevices, RTCView } from '@livekit/react-native-webrtc';
import { RoomEvent, Track, type Participant } from 'livekit-client';
import { useContext, useEffect, useState, type ReactNode } from 'react';
import { Platform, type ViewStyle } from 'react-native';
import type { MediaGrant } from '@/lib/types';

// The media side of a live: one LiveKit room. Hosts publish their camera and mic. Guests on
// stage may too, but start with both off and turn them on themselves. Viewers only receive.
// Seats render ParticipantVideo by identity and fall back to a photo while there's no video yet.

const FILL = { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 } as const;

export const liveMediaSupported = true;

export function LiveMedia({
  grant,
  publish,
  onDisconnected,
  nested,
  startOff,
  children,
}: {
  grant: MediaGrant | null;
  publish: boolean;
  /** May publish, but mic and camera start off until the person turns them on (guests on stage). */
  startOff?: boolean;
  onDisconnected?: () => void;
  /** A second room inside a live (the PK opponent): the outer room owns the audio session. */
  nested?: boolean;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!grant || nested) return;
    void AudioSession.configureAudio({
      android: { audioTypeOptions: publish ? AndroidAudioPresets.communication : AndroidAudioPresets.media },
      ios: { defaultOutput: 'speaker' },
    }).then(() => AudioSession.startAudioSession());
    return () => void AudioSession.stopAudioSession();
  }, [grant, publish, nested]);
  if (!grant) return <>{children}</>;
  // A new token means new rights (a viewer going on stage, or back off it) and a new identity.
  // A connected room ignores a changed token, so start a fresh room for it.
  return (
    <LiveKitRoom
      key={grant.token}
      serverUrl={grant.url}
      token={grant.token}
      connect
      audio={publish && !startOff}
      video={publish && !startOff ? CAMERA : false}
      options={{ adaptiveStream: true, dynacast: true, videoCaptureDefaults: CAMERA }}
      onDisconnected={onDisconnected}>
      {children}
    </LiveKitRoom>
  );
}

const CAMERA = { facingMode: 'user', resolution: { width: 720, height: 1280, frameRate: 24 } } as const;

const AndroidAudioPresets = {
  communication: { manageAudioFocus: true, audioMode: 'inCommunication', audioFocusMode: 'gain', audioStreamType: 'voiceCall', audioAttributesUsageType: 'voiceCommunication', audioAttributesContentType: 'speech' },
  media: { manageAudioFocus: true, audioMode: 'normal', audioFocusMode: 'gain', audioStreamType: 'music', audioAttributesUsageType: 'media', audioAttributesContentType: 'unknown' },
} as const;

type VideoProps = {
  identity: string;
  fallback: ReactNode;
  style?: ViewStyle;
  mirror?: boolean;
  /** The live being watched: iOS keeps it playing in picture in picture when the app goes to the background. */
  pip?: boolean;
};

/** Someone's camera, or the fallback (their photo) until it arrives. */
export function ParticipantVideo(props: VideoProps) {
  const room = useContext(RoomContext);
  if (!room) return <>{props.fallback}</>;
  return <InRoomVideo {...props} />;
}

const PIP = { enabled: true, startAutomatically: true, preferredSize: { width: 9, height: 16 } };

function InRoomVideo({ identity, fallback, style, mirror, pip }: VideoProps) {
  const tracks = useTracks([Track.Source.Camera], { onlySubscribed: false });
  const ref = tracks.find((t) => t.participant.identity === identity);
  if (!ref || !isTrackReference(ref) || ref.publication.isMuted || !ref.publication.track) return <>{fallback}</>;
  // Android shrinks the whole app instead (see usePictureInPicture).
  return <VideoTrack trackRef={ref} style={style ?? FILL} objectFit="cover" mirror={mirror} iosPIP={pip && Platform.OS === 'ios' ? { ...PIP, fallbackView: fallback } : undefined} />;
}

/** Inside a connected media room (useLocalControls needs one). */
export function useInMediaRoom() {
  return !!useContext(RoomContext);
}

/** The host's or a guest's own controls: mic, camera, flip. */
export function useLocalControls() {
  const room = useContext(RoomContext);
  const { localParticipant, isMicrophoneEnabled, isCameraEnabled } = useLocalParticipant({ room: room ?? undefined });
  const [front, setFront] = useState(true);
  return {
    ready: !!room,
    micOn: isMicrophoneEnabled,
    camOn: isCameraEnabled,
    front,
    toggleMic: () => void localParticipant.setMicrophoneEnabled(!isMicrophoneEnabled),
    toggleCamera: () => void localParticipant.setCameraEnabled(!isCameraEnabled),
    flip: async () => {
      const pub = localParticipant.getTrackPublication(Track.Source.Camera);
      const track = pub?.videoTrack;
      if (!track) return;
      await track.restartTrack({ facingMode: front ? 'environment' : 'user' });
      setFront((f) => !f);
    },
  };
}

/** The camera before going live (no room yet). Stops the camera when it unmounts. */
export function CameraPreview({ front, fallback }: { front: boolean; fallback: ReactNode }) {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    let stream: MediaStream | null = null;
    let cancelled = false;
    void mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: front ? 'user' : 'environment', width: 720, height: 1280, frameRate: 24 } })
      .then((s) => {
        if (cancelled) return s.getTracks().forEach((t) => t.stop());
        stream = s as unknown as MediaStream;
        setUrl((s as unknown as { toURL: () => string }).toURL());
      })
      .catch(() => setUrl(null));
    return () => {
      cancelled = true;
      stream?.getTracks().forEach((t) => t.stop());
      setUrl(null);
    };
  }, [front]);
  if (!url) return <>{fallback}</>;
  return <RTCView streamURL={url} style={FILL} objectFit="cover" mirror={front} />;
}

/** Who's talking in the live right now (their identities), for a ring round their tile. */
export function useSpeakingIds() {
  const room = useContext(RoomContext);
  const [ids, setIds] = useState<string[]>([]);
  useEffect(() => {
    if (!room) return;
    const on = (speakers: Participant[]) => setIds(speakers.map((p) => p.identity));
    room.on(RoomEvent.ActiveSpeakersChanged, on);
    return () => {
      room.off(RoomEvent.ActiveSpeakersChanged, on);
    };
  }, [room]);
  return ids;
}

/** Turns the live's sound off or on for this viewer: everyone they hear, including people who join later. */
export function RemoteSound({ muted }: { muted: boolean }) {
  const room = useContext(RoomContext);
  useEffect(() => {
    if (!room) return;
    const apply = () => room.remoteParticipants.forEach((p) => p.setVolume(muted ? 0 : 1));
    apply();
    room.on(RoomEvent.TrackSubscribed, apply);
    return () => {
      room.off(RoomEvent.TrackSubscribed, apply);
    };
  }, [room, muted]);
  return null;
}
