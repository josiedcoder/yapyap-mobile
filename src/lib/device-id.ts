import AsyncStorage from '@react-native-async-storage/async-storage';
import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';

// A random id for this phone, sent when collecting daily rewards so one phone can't collect
// them for a string of new accounts. Kept in the keychain on iPhone, which outlives a reinstall.
// Nothing about the phone itself goes into it.

const KEY = 'yapliveDeviceId';
let cached: string | null = null;

const store = {
  get: () => (Platform.OS === 'web' ? AsyncStorage.getItem(KEY) : SecureStore.getItemAsync(KEY)),
  set: (v: string) => (Platform.OS === 'web' ? AsyncStorage.setItem(KEY, v) : SecureStore.setItemAsync(KEY, v)),
};

function fresh() {
  const hex = () => Math.floor(Math.random() * 0x100000000).toString(16).padStart(8, '0');
  return `${hex()}${hex()}-${hex()}${hex()}`;
}

export async function deviceId() {
  if (cached) return cached;
  let id = await store.get().catch(() => null);
  if (!id) {
    id = fresh();
    await store.set(id).catch(() => {});
  }
  cached = id;
  return id;
}
