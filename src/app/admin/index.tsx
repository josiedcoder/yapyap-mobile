import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Empty, Group, Header, ListRow, Txt } from '@/components/ui';
import { api } from '@/lib/api';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import { gutter } from '@/theme';

type AdminSummary = { pendingVerifications: number; openSupport?: number };

/** Every admin tool in one place. Tools for one person are also in the ⋯ menu on their profile. */
export default function AdminScreen() {
  const colors = useColors();
  const styles = useStyles();
  const { me } = useSession();
  const summary = useQuery({ queryKey: ['admin-summary'], enabled: !!me?.isAdmin, queryFn: () => api<AdminSummary>('/admin/summary') });
  const pending = summary.data?.pendingVerifications ?? 0;
  const support = summary.data?.openSupport ?? 0;

  if (!me?.isAdmin) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header title="Admin" />
        <Empty icon="lock" title="Admins only" />
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Admin" subtitle="Tools for the YapLive team" />
      <ScrollView contentContainerStyle={{ padding: gutter, gap: 18, paddingBottom: 40 }}>
        <Group title="Support">
          <ListRow
            icon="chat"
            label="Support inbox"
            sub="Complaints, suggestions and questions. Reply as YapLive Support."
            note={support ? `${support} open` : undefined}
            onPress={() => router.push('/admin/support')}
          />
          <ListRow icon="link" label="Contact and social links" sub="The email and pages shown at the end of everyone’s profile" onPress={() => router.push('/admin/contact')} last />
        </Group>

        <Group title="Verification">
          <ListRow
            icon="verified"
            label="Blue tick requests"
            sub="Check face videos and IDs, then approve or decline"
            note={pending ? `${pending} waiting` : undefined}
            onPress={() => router.push('/admin/verifications')}
          />
          <ListRow icon="check" label="Approved" sub="Requests given the blue tick" onPress={() => router.push({ pathname: '/admin/verifications', params: { status: 'approved' } })} />
          <ListRow icon="x" label="Declined" sub="Requests turned down, and why" onPress={() => router.push({ pathname: '/admin/verifications', params: { status: 'rejected' } })} last />
        </Group>

        <Group title="People">
          <ListRow icon="search" label="Find someone" sub="Then use ⋯ on their profile" onPress={() => router.push('/search')} last />
        </Group>

        <View style={styles.help}>
          <Txt size={13} weight="bold">
            On anyone’s profile, under ⋯
          </Txt>
          <Txt size={13} color={colors.muted} style={{ lineHeight: 19 }}>
            Give or remove the blue tick, and hide two accounts from each other.
          </Txt>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  help: { gap: 4, padding: 14, borderRadius: 14, backgroundColor: colors.surface },
}));
