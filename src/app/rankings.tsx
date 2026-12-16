import { SafeAreaView } from 'react-native-safe-area-context';

import { RankingsBoard } from '@/components/rankings';
import { Header } from '@/components/ui';
import { makeStyles } from '@/lib/theme';

/** Rankings on their own page (Home and Games show the same boards in a sub-tab). */
export default function RankingsScreen() {
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Rankings" />
      <RankingsBoard />
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
}));
