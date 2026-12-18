import { useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, FlatList, Pressable, View } from 'react-native';
import { KeyboardAwareScrollView } from 'react-native-keyboard-controller';
import { SafeAreaView } from 'react-native-safe-area-context';

import { CountryField } from '@/components/discovery';
import { Icon, type IconName } from '@/components/icon';
import { Button, Field, Header, ListRow, Sheet, Txt } from '@/components/ui';
import { accountDigits, banksByCountry } from '@/data/banks';
import { api, errorMessage } from '@/lib/api';
import { haptics } from '@/lib/haptics';
import { useSession } from '@/lib/session';
import { makeStyles, useColors } from '@/lib/theme';
import type { PayoutInfo, PayoutMethod } from '@/lib/types';
import { gutter, radius } from '@/theme';

type Kind = PayoutMethod['type'];

const KINDS: { key: Kind; icon: IconName; label: string; note: string }[] = [
  { key: 'bank', icon: 'bank', label: 'Bank transfer', note: 'To your bank account' },
  { key: 'crypto', icon: 'bolt', label: 'Crypto', note: 'USDT to your wallet' },
  { key: 'paypal', icon: 'mail', label: 'PayPal', note: 'To your PayPal email' },
];

const NETWORKS: { key: NonNullable<PayoutMethod['network']>; label: string; note: string }[] = [
  { key: 'TRC20', label: 'TRC20', note: 'Tron · lowest fees' },
  { key: 'BEP20', label: 'BEP20', note: 'BNB Smart Chain' },
  { key: 'ERC20', label: 'ERC20', note: 'Ethereum' },
];

/** Where your Gold is paid: pick a type, then the details for it. */
export default function PayoutMethodScreen() {
  const colors = useColors();
  const styles = useStyles();
  const qc = useQueryClient();
  const { me } = useSession();
  const info = useQuery({ queryKey: ['payout'], queryFn: () => api<PayoutInfo>('/wallet/payout') });
  const saved = info.data?.method;

  const [kind, setKind] = useState<Kind | null>(null);
  const type = kind ?? saved?.type ?? 'bank';
  const [country, setCountry] = useState<string | null>(null);
  const bankCountry = country ?? saved?.country ?? me?.country ?? 'NG';
  const [bankName, setBankName] = useState<string | null>(null);
  const bank = bankName ?? (saved?.country === bankCountry ? (saved?.bankName ?? '') : '');
  const [accountNumber, setAccountNumber] = useState<string | null>(null);
  const number = accountNumber ?? (saved?.type === 'bank' ? (saved.accountNumber ?? '') : '');
  const [accountName, setAccountName] = useState<string | null>(null);
  const holder = accountName ?? (saved?.type === 'bank' ? (saved.accountName ?? '') : (me?.name ?? ''));
  const [network, setNetwork] = useState<PayoutMethod['network']>(null);
  const net = network ?? saved?.network ?? 'TRC20';
  const [address, setAddress] = useState<string | null>(null);
  const wallet = address ?? (saved?.type === 'crypto' ? (saved.address ?? '') : '');
  const [email, setEmail] = useState<string | null>(null);
  const paypal = email ?? (saved?.type === 'paypal' ? (saved.email ?? '') : (me?.email ?? ''));
  const [saving, setSaving] = useState(false);

  const listed = banksByCountry[bankCountry];
  const digits = accountDigits(bankCountry);
  const ready =
    type === 'bank'
      ? !!bank.trim() && (digits ? new RegExp(`^\\d{${digits}}$`).test(number) : number.trim().length >= 6) && holder.trim().length >= 2
      : type === 'crypto'
        ? wallet.trim().length >= 30
        : /^\S+@\S+\.\S+$/.test(paypal.trim());

  const save = async () => {
    setSaving(true);
    try {
      const body =
        type === 'bank'
          ? { type, country: bankCountry, bankName: bank.trim(), accountNumber: number.trim(), accountName: holder.trim() }
          : type === 'crypto'
            ? { type, network: net, address: wallet.trim() }
            : { type, email: paypal.trim() };
      const updated = await api<PayoutInfo>('/wallet/payout-method', { method: 'PUT', body });
      qc.setQueryData(['payout'], updated);
      haptics.success();
      router.back();
    } catch (e) {
      Alert.alert('Payout details', errorMessage(e));
    } finally {
      setSaving(false);
    }
  };

  return (
    <SafeAreaView edges={['top', 'bottom']} style={styles.screen}>
      <Header title="Where to send your money" />
      <KeyboardAwareScrollView bottomOffset={90} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
        <View style={styles.kinds}>
          {KINDS.map((k) => {
            const on = k.key === type;
            return (
              <Pressable
                key={k.key}
                accessibilityRole="radio"
                accessibilityState={{ selected: on }}
                onPress={() => (haptics.select(), setKind(k.key))}
                style={[styles.kind, on && { borderColor: colors.text }]}>
                <Icon name={k.icon} size={24} color={on ? colors.text : colors.muted} strokeWidth={1.8} />
                <Txt size={13} weight="bold" style={{ textAlign: 'center' }}>
                  {k.label}
                </Txt>
                <Txt size={11} color={colors.muted} style={{ textAlign: 'center' }}>
                  {k.note}
                </Txt>
              </Pressable>
            );
          })}
        </View>

        {type === 'bank' && (
          <>
            <CountryField
              label="Bank’s country"
              value={bankCountry}
              onChange={(c) => {
                setCountry(c);
                setBankName('');
              }}
            />
            {listed ? (
              <BankField banks={listed} value={bank} onChange={setBankName} />
            ) : (
              <Field label="Bank" value={bank} onChangeText={setBankName} placeholder="Your bank’s name" maxLength={80} />
            )}
            <Field
              label="Account number"
              value={number}
              onChangeText={(v) => setAccountNumber(digits ? v.replace(/\D/g, '') : v.replace(/\s/g, ''))}
              keyboardType={digits ? 'number-pad' : 'default'}
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={digits ?? 34}
              placeholder={digits ? `${digits} digits` : 'Account number or IBAN'}
              hint={digits ? `${number.length}/${digits}` : undefined}
            />
            <Field label="Name on the account" value={holder} onChangeText={setAccountName} placeholder="As your bank has it" maxLength={80} autoCapitalize="words" />
            <Note text="The name must match your bank account, or the transfer bounces back." />
          </>
        )}

        {type === 'crypto' && (
          <>
            <View style={{ gap: 6 }}>
              <Txt size={12} weight="semibold" color={colors.muted}>
                USDT network
              </Txt>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {NETWORKS.map((n) => {
                  const on = n.key === net;
                  return (
                    <Pressable key={n.key} accessibilityRole="radio" accessibilityState={{ selected: on }} onPress={() => (haptics.select(), setNetwork(n.key))} style={[styles.net, on && { borderColor: colors.text }]}>
                      <Txt weight="bold">{n.label}</Txt>
                      <Txt size={11} color={colors.muted}>
                        {n.note}
                      </Txt>
                    </Pressable>
                  );
                })}
              </View>
            </View>
            <Field label="Wallet address" value={wallet} onChangeText={setAddress} placeholder={net === 'TRC20' ? 'Starts with T' : 'Starts with 0x'} autoCapitalize="none" autoCorrect={false} maxLength={80} />
            <Note text={`Only a USDT address on ${net}. Sending to another network loses the money for good.`} warn />
          </>
        )}

        {type === 'paypal' && (
          <>
            <Field label="PayPal email" value={paypal} onChangeText={setEmail} placeholder="you@example.com" keyboardType="email-address" autoCapitalize="none" autoCorrect={false} maxLength={120} />
            <Note text="The email your PayPal account uses. PayPal may charge a small fee." />
          </>
        )}
      </KeyboardAwareScrollView>
      <View style={styles.footer}>
        <Button label={saving ? 'Saving…' : 'Save'} size="lg" block disabled={!ready || saving} onPress={() => void save()} />
      </View>
    </SafeAreaView>
  );
}

function Note({ text, warn }: { text: string; warn?: boolean }) {
  const colors = useColors();
  return (
    <View style={{ flexDirection: 'row', gap: 8, marginTop: -4 }}>
      <Icon name={warn ? 'info' : 'shield'} size={15} color={warn ? colors.alert : colors.muted} />
      <Txt size={12} color={colors.muted} style={{ flex: 1, lineHeight: 17 }}>
        {text}
      </Txt>
    </View>
  );
}

/** The country's banks: the most used first, searchable. */
function BankField({ banks, value, onChange }: { banks: string[]; value: string; onChange: (bank: string) => void }) {
  const colors = useColors();
  const styles = useStyles();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const q = query.trim().toLowerCase();
  const found = q ? banks.filter((b) => b.toLowerCase().includes(q)) : banks;
  const close = () => {
    setOpen(false);
    setQuery('');
  };
  return (
    <View style={{ gap: 6 }}>
      <Txt size={12} weight="semibold" color={colors.muted}>
        Bank
      </Txt>
      <Pressable accessibilityRole="button" accessibilityLabel={`Bank, ${value || 'not chosen'}`} onPress={() => setOpen(true)} style={styles.select}>
        <Icon name="bank" size={18} color={colors.muted} />
        <Txt size={15} color={value ? colors.text : colors.muted} style={{ flex: 1 }} numberOfLines={1}>
          {value || 'Choose your bank'}
        </Txt>
        <Icon name="chevron" size={16} color={colors.muted} />
      </Pressable>
      <Sheet open={open} onClose={close} title="Your bank">
        <Field label="Search" value={query} onChangeText={setQuery} placeholder="e.g. GTBank" autoCorrect={false} />
        <FlatList
          showsVerticalScrollIndicator={false}
          data={found}
          keyExtractor={(b) => b}
          keyboardShouldPersistTaps="handled"
          style={{ height: 340 }}
          ListHeaderComponent={
            q ? undefined : (
              <Txt size={12} weight="semibold" color={colors.muted} style={{ paddingTop: 6, paddingBottom: 2 }}>
                Most used first
              </Txt>
            )
          }
          ListEmptyComponent={
            <Txt color={colors.muted} style={{ padding: 16 }}>
              No bank matches that.
            </Txt>
          }
          renderItem={({ item, index }) => (
            <ListRow
              label={item}
              last={index === found.length - 1}
              right={item === value ? <Icon name="check" color={colors.text} /> : null}
              onPress={() => {
                haptics.select();
                onChange(item);
                close();
              }}
            />
          )}
        />
      </Sheet>
    </View>
  );
}

const useStyles = makeStyles((colors) => ({
  screen: { flex: 1, backgroundColor: colors.bg },
  body: { padding: gutter, gap: 16 },
  kinds: { flexDirection: 'row', gap: 8 },
  kind: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 16, paddingHorizontal: 6, borderRadius: radius.md, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface },
  net: { flex: 1, gap: 2, padding: 12, borderRadius: radius.md, borderWidth: 2, borderColor: colors.line, backgroundColor: colors.surface },
  select: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, paddingHorizontal: 14, borderRadius: radius.md, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface },
  footer: { paddingHorizontal: gutter, paddingVertical: 10 },
}));
