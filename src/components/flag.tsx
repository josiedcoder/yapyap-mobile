import { Image } from 'expo-image';

import { flagImages } from '@/data/flags';

/** A country's flag as a small circle; nothing if the code is unknown. */
export function Flag({ code, size = 16 }: { code: string | null | undefined; size?: number }) {
  const src = code ? flagImages[code.toUpperCase()] : undefined;
  if (!src) return null;
  return <Image source={src} accessibilityIgnoresInvertColors style={{ width: size, height: size, borderRadius: size / 2 }} contentFit="cover" />;
}
