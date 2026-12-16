import { SafeAreaView } from 'react-native-safe-area-context';

import { HousesBrowser } from '@/components/houses-browser';
import { useTabBarSpace } from '@/components/tab-bar-space';
import { useColors } from '@/lib/theme';

export default function HousesScreen() {
  const colors = useColors();
  const space = useTabBarSpace();
  return (
    <SafeAreaView edges={['top']} style={{ flex: 1, backgroundColor: colors.bg }}>
      <HousesBrowser title bottom={space} />
    </SafeAreaView>
  );
}
