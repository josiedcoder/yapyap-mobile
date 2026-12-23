import { Canvas, Fill, ImageShader, Shader, Skia, useVideo } from '@shopify/react-native-skia';
import { useEffect, useRef } from 'react';
import { StyleSheet, useWindowDimensions } from 'react-native';
import { useAnimatedReaction } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

/**
 * Plays a big gift's video over the live. Each frame holds the picture on the left
 * half and its transparency (white = solid) on the right; the shader joins the two,
 * so the live shows through around the art. Fitted inside the screen, centred.
 */

const effect = Skia.RuntimeEffect.Make(`
uniform shader frame;
uniform float2 origin;
uniform float scale;
uniform float2 art;

half4 main(float2 xy) {
  float2 v = (xy - origin) / scale;
  if (v.x < 0 || v.y < 0 || v.x >= art.x || v.y >= art.y) return half4(0);
  half3 c = frame.eval(v).rgb;
  half a = clamp(frame.eval(float2(v.x + art.x, v.y)).g, 0.0, 1.0);
  return half4(c * a, a);
}
`);

/** Gives up if the clip hasn't started within this time, or runs past the longest gift. */
const START_MS = 2500;
const MAX_MS = 12_000;

export function GiftVideo({ uri, muted, onEnd, onFail }: { uri: string; muted: boolean; onEnd: () => void; onFail: () => void }) {
  const { width: W, height: H } = useWindowDimensions();
  const { currentFrame, currentTime, duration, size } = useVideo(uri, { looping: false, volume: muted ? 0 : 1 });
  const cb = useRef({ onEnd, onFail });
  useEffect(() => {
    cb.current = { onEnd, onFail };
  });

  const started = size.width > 0;
  useEffect(() => {
    const t = setTimeout(() => (started ? cb.current.onEnd() : cb.current.onFail()), started ? MAX_MS : START_MS);
    return () => clearTimeout(t);
  }, [started]);

  const finish = () => cb.current.onEnd();
  useAnimatedReaction(
    () => duration > 0 && currentTime.value >= duration - 40,
    (end, was) => {
      if (end && !was) scheduleOnRN(finish);
    },
  );

  if (!effect || !started) return null;
  const art = { x: size.width / 2, y: size.height };
  const scale = Math.min(W / art.x, H / art.y);
  const origin = { x: (W - art.x * scale) / 2, y: (H - art.y * scale) / 2 };
  return (
    <Canvas style={StyleSheet.absoluteFill} pointerEvents="none">
      <Fill>
        <Shader source={effect} uniforms={{ origin: [origin.x, origin.y], scale, art: [art.x, art.y] }}>
          <ImageShader image={currentFrame} />
        </Shader>
      </Fill>
    </Canvas>
  );
}
