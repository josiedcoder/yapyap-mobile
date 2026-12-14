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
export async function pickAndUpload(kind: Kind, opts: { camera?: boolean; video?: boolean; square?: boolean } = {}) {
  const ask = opts.camera ? ImagePicker.requestCameraPermissionsAsync : ImagePicker.requestMediaLibraryPermissionsAsync;
  const perm = await ask();
  if (!perm.granted) {
    Alert.alert('Permission needed', opts.camera ? 'Allow camera access in Settings to take a photo.' : 'Allow photo access in Settings to choose a picture.');
    return null;
  }
  const launch = opts.camera ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const result = await launch({
    mediaTypes: opts.video ? ['images', 'videos'] : ['images'],
    allowsEditing: !!opts.square,
    aspect: opts.square ? [1, 1] : undefined,
    quality: 0.85,
    videoMaxDuration: 30,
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
