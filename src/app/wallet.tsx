import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Platform, Pressable, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Icon } from '@/components/icon';
import { BonusCoin } from '@/components/level-badge';
import { Button, Coin, Header, SectionHeader, Star, STAR_COLOR, Txt, UnderlineTabs } from '@/components/ui';
import { WalletSkeleton } from '@/components/skeleton';
import { PullRefresh } from '@/components/pull-refresh';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { buy as storeBuy, storeAvailable, storeProducts } from '@/lib/purchases';
import { makeStyles, useColors } from '@/lib/theme';
import type { Me, Wallet } from '@/lib/types';
import { gutter, radius } from '@/theme';

const tabs = ['Coins', 'Earnings'] as const;
type Tab = (typeof tabs)[number];
const periods = [
  { key: 'today', label: 'Today' },
  { key: 'week', label: '7 days' },
  { key: 'month', label: '30 days' },
  { key: 'all', label: 'All time' },
] as const;

const dur = (s: number) => (s >= 3600 ? `${Math.floor(s / 3600)}h ${Math.floor((s % 3600) / 60)}m` : `${Math.max(1, Math.floor(s / 60))}m`);

export default function WalletScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const params = useLocalSearchParams<{ tab?: string }>();
  const [tab, setTab] = useState<Tab>(params.tab === 'Earnings' ? 'Earnings' : 'Coins');
  const [pack, setPack] = useState(3);
  const [buying, setBuying] = useState(false);
  const query = useQuery({ queryKey: ['wallet'], queryFn: () => api<Wallet>('/wallet') });
  const w = query.data;
  const selling = storeAvailable && !!w?.store?.on;
  const productIds = (w?.packs ?? []).map((p) => p.product).filter((id): id is string => !!id);
  const products = useQuery({
    queryKey: ['store-products', productIds],
    enabled: selling && productIds.length > 0,
    staleTime: 10 * 60_000,
    queryFn: () => storeProducts(productIds, 'coins'),
  });
  const productFor = (p: Wallet['packs'][number]) => (p.product ? products.data?.[p.product] : undefined);

  const buyFromStore = async () => {
    if (!w) return;
    const chosen = w.packs[pack]!;
    const product = productFor(chosen);
    if (!product) return Alert.alert('Top up', 'This pack isn’t available right now. Try again in a moment.');
    const before = w.coins;
    const amount = chosen.coins + (chosen.bonus ?? 0);
    setBuying(true);
    try {
      const res = await storeBuy(product, (r) => r.coins >= before + amount);
      if (!res.ok) {
        if (!res.cancelled) Alert.alert('Top up', res.message ?? 'The purchase didn’t go through.');
        return;
      }
      haptics.success();
      qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, coins: res.coins } : old));
      void query.refetch();
      if (res.coins >= before + amount) Alert.alert('Coins added', `You now have ${res.coins.toLocaleString()} coins.`);
      else Alert.alert('Thanks for your purchase', 'Your coins will show up in a minute.');
    } catch (e) {
      Alert.alert('Top up', errorMessage(e));
    } finally {
      setBuying(false);
    }
  };

  const buy = async () => {
    if (!w) return;
    if (selling) return buyFromStore();
    const chosen = w.packs[pack]!;
    setBuying(true);
    try {
      const res = await api<{ coins: number }>('/wallet/topup', { method: 'POST', body: { pack: chosen.id } });
      haptics.success();
      qc.setQueryData<Me>(['me'], (old) => (old ? { ...old, coins: res.coins } : old));
      void query.refetch();
      Alert.alert('Coins added', `You now have ${res.coins.toLocaleString()} coins.`);
    } catch (e) {
      Alert.alert('Top up', errorMessage(e));
    } finally {
      setBuying(false);
    }
  };

  if (!w) {
    return (
      <SafeAreaView style={styles.screen}>
        <Header title="Wallet" />
        {query.isError ? (
          <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
            <Txt color={colors.muted}>{errorMessage(query.error)}</Txt>
          </View>
        ) : (
          <WalletSkeleton />
        )}
      </SafeAreaView>
    );
  }
  const chosen = w.packs[pack] ?? w.packs[0]!;
  const coinsHistory = w.history.filter((h) => h.currency === 'coins' || h.currency === 'bonus');
  const starsHistory = w.history.filter((h) => h.currency === 'stars');
  const maxSource = Math.max(1, ...w.earnings.sources.map((s) => s.stars));

  return (
    <SafeAreaView style={styles.screen}>
      <Header title="Wallet" />
      <UnderlineTabs options={tabs} value={tab} onChange={setTab} />
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 32 }} refreshControl={<PullRefresh onRefresh={() => query.refetch()} />}>
        {tab === 'Coins' ? (
          <>
            <View style={styles.balance}>
              <Txt size={12} weight="semibold" color={colors.muted}>
                Coin balance
              </Txt>
              <View style={styles.row}>
                <Coin size={28} />
                <Txt size={34} weight="display">
                  {w.coins.toLocaleString()}
                </Txt>
              </View>
              <Txt size={12} color={colors.muted}>
                Use coins for gifts, tickets, paid houses and messaging creators.
              </Txt>
              <Pressable accessibilityRole="button" onPress={() => router.push('/rewards')} style={styles.bonusRow}>
                <BonusCoin size={18} />
                <Txt size={13} weight="bold">
                  {`${(w.bonusCoins ?? 0).toLocaleString()} bonus coins`}
                </Txt>
                <Txt size={12} color={colors.muted} style={{ flex: 1 }} numberOfLines={1}>
                  From daily rewards · used first for gifts
                </Txt>
                <Icon name="chevron" size={14} color={colors.muted} />
              </Pressable>
            </View>

            <SectionHeader title="Top up" />
            <View style={styles.packs}>
              {w.packs.map((p, i) => {
                const on = i === pack;
                return (
                  <Pressable
                    key={p.id}
                    accessibilityRole="radio"
                    accessibilityState={{ selected: on }}
                    onPress={() => (haptics.select(), setPack(i))}
                    style={[styles.pack, on && { borderColor: colors.yellow, backgroundColor: colors.surface2 }]}>
                    {p.popular && (
                      <View style={styles.popular}>
                        <Txt size={10} weight="bold" color={colors.onYellow}>
                          POPULAR
                        </Txt>
                      </View>
                    )}
                    <View style={styles.row}>
                      <Coin size={18} />
                      <Txt size={18} weight="display">
                        {p.coins.toLocaleString()}
                      </Txt>
                    </View>
                    {!!p.bonus && (
                      <Txt size={11} weight="semibold" color={colors.success}>
                        +{p.bonus} extra
                      </Txt>
                    )}
                    <Txt size={13} color={colors.muted}>
                      {(selling && productFor(p)?.priceString) || p.price}
                    </Txt>
                  </Pressable>
                );
              })}
            </View>
            <View style={{ paddingHorizontal: gutter, gap: 8, marginTop: 12 }}>
              {selling ? (
                <>
                  <Button
                    label={buying ? 'Buying…' : `Buy ${chosen.coins.toLocaleString()} coins`}
                    size="lg"
                    block
                    disabled={buying || !productFor(chosen)}
                    onPress={buy}
                  />
                  <Txt size={11} color={colors.muted} style={{ textAlign: 'center', lineHeight: 16 }}>
                    {Platform.OS === 'ios' ? 'Paid with your Apple Account.' : 'Paid with Google Play.'} Coins don’t expire and can’t be exchanged for money.
                  </Txt>
                </>
              ) : w.testTopup ? (
                <>
                  <Button label={buying ? 'Adding…' : `Add ${chosen.coins.toLocaleString()} coins (free in test)`} size="lg" block disabled={buying} onPress={buy} />
                  <Txt size={11} color={colors.muted} style={{ textAlign: 'center', lineHeight: 16 }}>
                    This is a test build: coins are free. Buying with the App Store and Google Play comes next.
                  </Txt>
                </>
              ) : (
                <Button label="Buying coins opens soon" size="lg" block disabled />
              )}
            </View>

            <SectionHeader title="History" />
            <History items={coinsHistory} unit="coins" />
          </>
        ) : (
          <>
            <View style={[styles.balance, { borderColor: STAR_COLOR, borderWidth: 1 }]}>
              <Txt size={12} weight="semibold" color={colors.muted}>
                Gold to cash out
              </Txt>
              <View style={styles.row}>
                <Star size={28} />
                <Txt size={34} weight="display">
                  {w.stars.toLocaleString()}
                </Txt>
              </View>
              <Txt size={13} color={colors.muted}>
                ≈ ₦{Math.round(w.stars * w.starValue).toLocaleString()} · {w.starsTotal.toLocaleString()} Gold earned all time
              </Txt>
              <Button label="Cash out" size="md" style={{ marginTop: 8, alignSelf: 'flex-start' }} onPress={() => router.push('/cash-out')} />
            </View>
            <Txt size={12} color={colors.muted} style={{ paddingHorizontal: gutter, marginTop: 10, lineHeight: 17 }}>
              Every coin someone spends on you earns you 1 Gold. You keep {Math.round((w.creatorShare ?? 0.7) * 100)}% of what gifts are worth, about ₦{w.starValue.toFixed(2)} per Gold.
            </Txt>

            <SectionHeader title="What you’ve earned" />
            <View style={styles.periods}>
              {periods.map((p) => (
                <View key={p.key} style={styles.period}>
                  <Txt size={12} color={colors.muted}>
                    {p.label}
                  </Txt>
                  <View style={[styles.row, { gap: 5 }]}>
                    <Star size={16} />
                    <Txt size={18} weight="display">
                      {w.earnings[p.key].toLocaleString()}
                    </Txt>
                  </View>
                </View>
              ))}
            </View>
            <Txt size={12} color={colors.muted} style={{ paddingHorizontal: gutter, marginTop: 8 }}>
              {w.earnings.gifters} {w.earnings.gifters === 1 ? 'person' : 'people'} sent you gifts in the last 30 days.
            </Txt>

            <SectionHeader title="Where it came from · 30 days" />
            <View style={{ paddingHorizontal: gutter, gap: 12 }}>
              {w.earnings.sources.map((s) => (
                <View key={s.key} style={{ gap: 6 }}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
                    <Txt weight="semibold">{s.label}</Txt>
                    <Txt weight="bold">{s.stars.toLocaleString()}</Txt>
                  </View>
                  <View style={styles.track}>
                    <View style={[styles.fill, { width: `${Math.max(2, (s.stars / maxSource) * 100)}%` }]} />
                  </View>
                </View>
              ))}
            </View>

            {w.lives.length > 0 && (
              <>
                <SectionHeader title="Your recent lives" />
                <View style={styles.list}>
                  {w.lives.map((l, i) => (
                    <View key={l.id} style={[styles.item, i < w.lives.length - 1 && styles.line]}>
                      <View style={{ flex: 1 }}>
                        <Txt weight="semibold" numberOfLines={1}>
                          {l.title ?? 'Live'}
                        </Txt>
                        <Txt size={12} color={colors.muted}>
                          {new Date(l.startedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · {dur(l.seconds)} · {l.peakViewers} viewers
                        </Txt>
                      </View>
                      <Star size={15} />
                      <Txt weight="bold">{l.stars.toLocaleString()}</Txt>
                    </View>
                  ))}
                </View>
              </>
            )}

            <SectionHeader title="Recent earnings" />
            <History items={starsHistory} unit="stars" />
          </>
        )}
      </ScrollView>

    </SafeAreaView>
  );
}

function History({ items, unit }: { items: Wallet['history']; unit: 'coins' | 'stars' }) {
  const colors = useColors();
  const styles = useStyles();
  if (!items.length) {
    return (
      <Txt color={colors.muted} style={{ paddingHorizontal: gutter }}>
        Nothing yet.
      </Txt>
    );
  }
  return (
    <View style={styles.list}>
      {items.map((t, i) => (
        <View key={t.id} style={[styles.item, i < items.length - 1 && styles.line]}>
          <View style={{ flex: 1 }}>
            <Txt weight="semibold" numberOfLines={1}>
              {t.label}
            </Txt>
            <Txt size={12} color={colors.muted}>
              {t.time}
            </Txt>
          </View>
          {t.currency === 'bonus' ? <BonusCoin size={15} /> : unit === 'coins' ? <Coin size={15} /> : <Star size={15} />}
          <Txt weight="bold" color={t.amount > 0 ? colors.success : colors.text}>
            {t.amount > 0 ? '+' : ''}
            {t.amount.toLocaleString()}
          </Txt>
        </View>
      ))}
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  bonusRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 6, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.line },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  balance: { margin: gutter, padding: 18, gap: 6, borderRadius: radius.lg, backgroundColor: colors.surface },
  packs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: gutter },
  pack: { width: '31.5%', flexGrow: 1, padding: 12, gap: 4, borderRadius: radius.md, backgroundColor: colors.surface, borderWidth: 2, borderColor: 'transparent' },
  popular: { position: 'absolute', top: -8, right: 8, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6, backgroundColor: colors.yellow },
  periods: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingHorizontal: gutter },
  period: { width: '48%', flexGrow: 1, padding: 14, gap: 4, borderRadius: radius.md, backgroundColor: colors.surface },
  track: { height: 8, borderRadius: 4, backgroundColor: colors.surface2, overflow: 'hidden' },
  fill: { height: 8, borderRadius: 4, backgroundColor: STAR_COLOR },
  list: { marginHorizontal: gutter, borderRadius: radius.md, backgroundColor: colors.surface, overflow: 'hidden' },
  item: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14, paddingVertical: 12 },
  line: { borderBottomWidth: 1, borderBottomColor: colors.line },
}));
