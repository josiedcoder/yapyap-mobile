import { Alert } from 'react-native';
import { api, errorMessage } from './api';
import { haptics } from './haptics';
import { pickAndUpload } from './pick';
import { queryClient } from './session';

/** Choose a photo or video (or take one) and post it as a story. */
export function postStory() {
  Alert.alert('Add to your story', undefined, [
    { text: 'Take a photo', onPress: () => void go(true) },
    { text: 'Choose from library', onPress: () => void go(false) },
    { text: 'Cancel', style: 'cancel' },
  ]);
}

async function go(camera: boolean) {
  try {
    const file = await pickAndUpload('story', { camera, video: true });
    if (!file) return;
    await api('/stories', { method: 'POST', body: { media: file.key } });
    haptics.success();
    void queryClient.invalidateQueries({ queryKey: ['discover'] });
    void queryClient.invalidateQueries({ queryKey: ['stories'] });
    void queryClient.invalidateQueries({ queryKey: ['profile'] });
    Alert.alert('Posted', 'Your story is up for 24 hours.');
  } catch (e) {
    Alert.alert('Story', errorMessage(e));
  }
}
