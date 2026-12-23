import { useQuery } from '@tanstack/react-query';
import { Directory, File, Paths } from 'expo-file-system';
import { useEffect } from 'react';

import { api } from './api';

/**
 * Video art for big gifts. The server lists one clip per gift (MP4, colour on the
 * left half, transparency on the right), so new art needs no app update. Clips are
 * saved on the phone ahead of time, so a gift plays the moment it lands; a gift
 * whose clip isn't saved yet plays its drawn animation instead.
 */

export type GiftClip = { url: string; layout: 'side'; version: number };

const ready = new Map<string, string>();
const busy = new Set<string>();

const dir = () => new Directory(Paths.cache, 'gift-fx');
const fileFor = (id: string, clip: GiftClip) => new File(dir(), `${id}-${clip.version}.mp4`);

/** The saved clip for a gift, or null. */
export function giftClip(id: string): string | null {
  return ready.get(id) ?? null;
}

async function save(id: string, clip: GiftClip) {
  const key = `${id}-${clip.version}`;
  if (busy.has(key)) return;
  busy.add(key);
  try {
    const folder = dir();
    if (!folder.exists) folder.create({ intermediates: true, idempotent: true });
    const file = fileFor(id, clip);
    if (!file.exists) {
      const part = new File(folder, `${key}.part`);
      if (part.exists) part.delete();
      await File.downloadFileAsync(clip.url, part);
      part.move(file);
    }
    ready.set(id, file.uri);
    // Old versions of this gift's clip.
    for (const item of folder.list()) {
      if (item instanceof File && item.name.startsWith(`${id}-`) && item.name !== file.name) item.delete();
    }
  } catch {
    // Try again next time the list loads.
  } finally {
    busy.delete(key);
  }
}

/** Loads the clip list and saves any clip that isn't on the phone yet. Mount once. */
export function usePrefetchGiftClips() {
  const { data } = useQuery({
    queryKey: ['gift-fx'],
    queryFn: () => api<{ fx: Record<string, GiftClip> }>('/app/gift-fx'),
    staleTime: 60 * 60_000,
  });
  useEffect(() => {
    const fx = data?.fx;
    if (!fx) return;
    for (const id of [...ready.keys()]) if (!fx[id]) ready.delete(id);
    for (const [id, clip] of Object.entries(fx)) {
      if (clip.layout === 'side' && /^https?:\/\//.test(clip.url)) void save(id, clip);
    }
  }, [data]);
}
