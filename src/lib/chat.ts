import { router } from 'expo-router';
import { Alert } from 'react-native';

import { api, errorMessage } from './api';

/** Opens (or starts) a chat with someone. `gift` opens the gift tray first. */
export async function openChat(userId: string, gift = false) {
  try {
    const { id } = await api<{ id: string }>('/conversations', { method: 'POST', body: { to: userId } });
    router.push({ pathname: '/chat/[id]', params: gift ? { id, gift: '1' } : { id } });
  } catch (e) {
    Alert.alert('Message', errorMessage(e));
  }
}
