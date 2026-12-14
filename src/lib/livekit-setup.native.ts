import { registerGlobals } from '@livekit/react-native';

// LiveKit needs WebRTC's globals before any room connects.
registerGlobals();
