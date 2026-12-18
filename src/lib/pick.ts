import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { Alert } from 'react-native';
import { upload } from './api';

type Kind = Parameters<typeof upload>[0];

/**
 * Lets the person choose a photo (or a video, for stories), shrinks photos to a
 * sensible size, and uploads it. Returns the key for the API and a local preview,
 * or null if they cancelled.
 */
export async function pickAndUpload(kind: Kind, opts: { camera?: boolean; video?: boolean; videoOnly?: boolean; maxSeconds?: number; square?: boolean; front?: boolean } = {}) {
  const ask = opts.camera ? ImagePicker.requestCameraPermissionsAsync : ImagePicker.requestMediaLibraryPermissionsAsync;
  const perm = await ask();
  if (!perm.granted) {
    Alert.alert('Permission needed', opts.camera ? 'Allow camera access in Settings to take a photo.' : 'Allow photo access in Settings to choose a picture.');
    return null;
  }
  const launch = opts.camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const result = await launch({
    mediaTypes: opts.videoOnly ? ['videos'] : opts.video ? ['images', 'videos'] : ['images'],
    allowsEditing: !!opts.square,
    aspect: opts.square ? [1, 1] : undefined,
    quality: 0.85,
    videoMaxDuration: opts.maxSeconds ?? 30,
    // A short face video only needs to be clear, not huge.
    ...(opts.videoOnly && { videoQuality: ImagePicker.UIImagePickerControllerQualityType.Medium }),
    ...(opts.front && { cameraType: ImagePicker.CameraType.front }),
  });
  if (result.canceled || !result.assets[0]) return null;
  const asset = result.assets[0];
  if (asset.type === 'video') {
    const type = asset.mimeType ?? (asset.uri.endsWith('.mov') ? 'video/quicktime' : 'video/mp4');
    return { key: await upload(kind, asset.uri, type), uri: asset.uri, video: true };
  }
  const small = await manipulateAsync(asset.uri, [{ resize: { width: Math.min(asset.width || 1080, opts.square ? 720 : 1440) } }], {
    compress: 0.82,
    format: SaveFormat.JPEG,
  });
  return { key: await upload(kind, small.uri, 'image/jpeg'), uri: small.uri, video: false };
}

/** Profile videos are kept short. */
export const MAX_CLIP_SECONDS = 15;

type Picked = { key: string; uri: string; video: boolean };

/**
 * Lets the person choose several photos (and, if `videos` is above 0, up to that many short
 * videos) at once, shrinks photos and uploads each one, handing each to `onUploaded` as it
 * lands, so a later failure keeps the earlier ones. Videos over 15 seconds are left out with
 * a note. Returns what uploaded, in the order chosen.
 */
export async function pickManyAndUpload(limit: number, opts: { videos?: number; onUploaded?: (item: Picked, done: number, total: number) => void } = {}) {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) {
    Alert.alert('Permission needed', 'Allow photo access in Settings to choose pictures.');
    return [];
  }
  const videoRoom = opts.videos ?? 0;
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: videoRoom > 0 ? ['images', 'videos'] : ['images'],
    allowsMultipleSelection: limit > 1,
    selectionLimit: limit,
    orderedSelection: true,
    videoMaxDuration: MAX_CLIP_SECONDS,
    quality: 0.85,
  });
  if (result.canceled) return [];
  let videosLeft = videoRoom;
  let tooLong = 0;
  let tooMany = 0;
  const assets = result.assets.slice(0, limit).filter((a) => {
    if (a.type !== 'video') return true;
    // Duration is in milliseconds; allow a little slack for rounding.
    if ((a.duration ?? 0) > MAX_CLIP_SECONDS * 1000 + 500) return (tooLong++, false);
    if (videosLeft <= 0) return (tooMany++, false);
    videosLeft--;
    return true;
  });
  if (tooLong || tooMany) {
    Alert.alert(
      tooLong ? 'Keep videos short' : 'That’s enough videos',
      [tooLong && `Videos can be up to ${MAX_CLIP_SECONDS} seconds, so ${tooLong === 1 ? 'one was' : `${tooLong} were`} left out. Trim it in Photos and try again.`, tooMany && `You can have ${videoRoom === 0 ? 'no more' : `up to ${videoRoom} more`} videos.`]
        .filter(Boolean)
        .join(' '),
    );
  }
  const done: Picked[] = [];
  for (const asset of assets) {
    let item: Picked;
    if (asset.type === 'video') {
      const type = asset.mimeType ?? (asset.uri.toLowerCase().endsWith('.mov') ? 'video/quicktime' : 'video/mp4');
      item = { key: await upload('clip', asset.uri, type), uri: asset.uri, video: true };
    } else {
      const small = await manipulateAsync(asset.uri, [{ resize: { width: Math.min(asset.width || 1080, 1440) } }], { compress: 0.82, format: SaveFormat.JPEG });
      item = { key: await upload('photo', small.uri, 'image/jpeg'), uri: small.uri, video: false };
    }
    done.push(item);
    opts.onUploaded?.(item, done.length, assets.length);
  }
  return done;
}
