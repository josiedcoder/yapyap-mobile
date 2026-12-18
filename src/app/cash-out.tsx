import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, TextInput, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon, type IconName } from '@/components/icon';
import { Button, Header, Star, Txt } from '@/components/ui';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { PayoutInfo } from '@/lib/types';
import { fonts, gutter, radius } from '@/theme';

const ICON: Record<string, IconName> = { bank: 'bank', crypto: 'bolt', paypal: 'mail' };
const STATUS = { pending: 'On its way', paid: 'Paid', returned: 'Returned to you' } as const;

/** Turn Gold into money: how much, where to, and what happened to past ones. */
export default function CashOutScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me, refreshMe } = useSession();
  const info = useQuery({ queryKey: ['payout'], queryFn: () => api<PayoutInfo>('/wallet/payout') });
  const [amount, setAmount] = useState('');
  const [sending, setSending] = useState(false);

  const d = info.data;
  const gold = me?.stars ?? 0;
  const asked = Number(amount) || 0;
  const pending = d?.payouts.some((p) => p.status === 'pending');
  const tooLittle = !!d && asked > 0 && asked < d.minGold;
  const tooMuch = asked > gold;
  const ready = !!d?.open && !!d.method && asked > 0 && !tooLittle && !tooMuch && !pending;

  const send = () => {
    if (!d?.method) return;
    Alert.alert('Cash out?', `${asked.toLocaleString()} Gold (≈ ₦${Math.floor(asked * d.goldValue).toLocaleString()}) to ${d.method.label}.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Cash out',
        onPress: async () => {
          setSending(true);
          try {
            const updated = await api<PayoutInfo>('/wallet/cashout', { method: 'POST', body: { gold: asked } });
            qc.setQueryData(['payout'], updated);
            void qc.invalidateQueries({ queryKey: ['wallet'] });
            refreshMe();
            setAmount('');
            haptics.success();
            Alert.alert('On its way', 'We’ll let you know as soon as it’s paid.');
          } catch (e) {
            Alert.alert('Cash out', errorMessage(e));
          } finally {
            setSending(false);
          }
        },
      },
    ]);
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <Header title="Cash out" />
      <KeyboardAwareScrollView bottomOffset={90} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.amountCard}>
          <Txt size={12} weight="semibold" color={colors.muted}>
            How much Gold
          </Txt>
          <View style={styles.amountRow}>
            <Star size={26} />
            <TextInput
              value={amount}
              onChangeText={(v) => setAmount(v.replace(/\D/g, '').slice(0, 9))}
              placeholder="0"
              placeholderTextColor={colors.muted}
              keyboardType="number-pad"
              accessibilityLabel="Gold to cash out"
              style={styles.amountInput}
            />
            <Pressable accessibilityRole="button" onPress={() => (haptics.select(), setAmount(String(gold)))} style={styles.all}>
              <Txt size={13} weight="bold">
                All
              </Txt>
            </Pressable>
          </View>
          <Txt size={13} color={tooLittle || tooMuch ? colors.alert : colors.muted}>
            {tooMuch
              ? `You have ${gold.toLocaleString()} Gold`
              : tooLittle
                ? `The least you can cash out is ${d!.minGold.toLocaleString()} Gold`
                : d
                  ? `≈ ₦${Math.floor(asked * d.goldValue).toLocaleString()} · you have ${gold.toLocaleString()} Gold`
                  : ' '}
          </Txt>
        </View>

        <View style={{ gap: 8 }}>
          <Txt size={12} weight="semibold" color={colors.muted}>
            Send it to
          </Txt>
          {d?.method ? (
            <Pressable accessibilityRole="button" onPress={() => router.push('/payout-method')} style={styles.method}>
              <View style={styles.methodIcon}>
                <Icon name={ICON[d.method.type] ?? 'wallet'} size={18} color={colors.text} />
              </View>
              <View style={{ flex: 1 }}>
                <Txt weight="bold" numberOfLines={1}>
                  {d.method.label}
                </Txt>
                <Txt size={12} color={colors.muted} numberOfLines={1}>
                  {d.method.type === 'bank' ? d.method.accountName : d.method.type === 'crypto' ? 'USDT' : 'PayPal'}
                </Txt>
              </View>
              <Txt size={13} weight="semibold" color={colors.muted}>
                Change
              </Txt>
            </Pressable>
          ) : (
            <Button label="Add where to send it" icon="plus" variant="ghost" size="lg" block onPress={() => router.push('/payout-method')} />
          )}
        </View>

        {!!d?.payouts.length && (
          <View style={{ gap: 8 }}>
            <Txt size={12} weight="semibold" color={colors.muted}>
              Your cash-outs
            </Txt>
            <View style={styles.list}>
              {d.payouts.map((p, i) => (
                <View key={p.id} style={[styles.item, i < d.payouts.length - 1 && styles.line]}>
                  <View style={{ flex: 1 }}>
                    <Txt weight="semibold">₦{p.valueNgn.toLocaleString()}</Txt>
                    <Txt size={12} color={colors.muted} numberOfLines={1}>
                      {p.gold.toLocaleString()} Gold · {p.label} · {p.time}
                    </Txt>
                  </View>
                  <View style={[styles.status, p.status === 'paid' && { backgroundColor: colors.success + '22' }]}>
                    <Txt size={11} weight="bold" color={p.status === 'paid' ? colors.success : colors.muted}>
                      {STATUS[p.status]}
                    </Txt>
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </KeyboardAwareScrollView>

      <View style={styles.footer}>
        <Button
          label={!d ? 'Loading…' : !d.open ? 'Cashing out opens soon' : pending ? 'Your last one is on its way' : sending ? 'Sending…' : 'Cash out'}
          size="lg"
          block
          disabled={!ready || sending}
          onPress={send}
        />
        {!!d && !d.open && (
          <Txt size={12} color={colors.muted} style={{ textAlign: 'center', marginTop: 8 }}>
            Add your details now. Your Gold is safe and keeps adding up.
          </Txt>
        )}
      </View>
    </SafeAreaView>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 20 },
  amountCard: { gap: 8, padding: 16, borderRadius: radius.lg, backgroundColor: colors.surface },
  amountRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  amountInput: { flex: 1, fontSize: 34, fontFamily: fonts.display, color: colors.text, paddingVertical: 4 },
  all: { height: 34, paddingHorizontal: 14, borderRadius: radius.pill, backgroundColor: colors.surface2, justifyContent: 'center' },
  method: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: radius.md, backgroundColor: colors.surface },
  methodIcon: { width: 38, height: 38, borderRadius: 19, backgroundColor: colors.surface2, alignItems: 'center', justifyContent: 'center' },
  list: { borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 14 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
  status: { paddingHorizontal: 8, paddingVertical: 4, borderRadius: radius.pill, backgroundColor: colors.surface2 },
  footer: { paddingHorizontal: gutter, paddingVertical: 10 },
}));
