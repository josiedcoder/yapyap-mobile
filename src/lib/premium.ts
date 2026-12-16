import { router } from 'expo-router';
import { Alert } from 'react-native';

/** Explains that something is a Premium perk and offers the Premium screen. */
export function askPremium(what: string) {
  Alert.alert('YapLive Premium', `${what} is part of Premium.`, [
    { text: 'Not now', style: 'cancel' },
    { text: 'See Premium', onPress: () => router.push('/premium') },
  ]);
}
